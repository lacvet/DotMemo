/**
 * 빼려는 컴퓨터의 자리를 읽어, 넘겨받을 것과 끝내 오지 않을 것을 가려낸다. 여기서는 DB도 첨부도 폴더도 바꾸지 않는다.
 *
 * 첨부를 고치면 '예전 것을 지워라'와 '새 첨부' 둘로 알린다(edited.ts). 자리를 모두 읽지 못했으면 '지워라'가 정말 지운 것인지 고친 것의 앞부분인지
 * 알 수 없다. 그래서 고친 것이 함께 왔을 때만 믿고, 아니면 첨부를 남긴다. 되살아나는 것이 사라지는 것보다 낫다.
 */
import { tr } from '../../../shared/i18n'
import type { SyncLoss } from '../../../shared/types'
import { isLocked } from '../../locked'
import { sha256File } from '../data/files'
import { copyId, heirOf, isEdited, outranks } from './edited'
import { type Head, Latest, type Wire } from './folder'
import { compare, type Fields } from './merge'
import { fileOf, listed, type SyncPort, type Waiting, waitingFor } from './port'

export interface Survey {
  /** 넘겨받을 것. 믿을 수 있는 것만 들어 있고, 첨부의 파일은 폴더에 있다 */
  take: Wire[]
  /** 받을 수 없어 버려야 하는 것 */
  loss: SyncLoss
  /** 그 컴퓨터가 올리다 멈췄는지. 그 컴퓨터에만 남은 것이 있을 수 있다 */
  stopped: boolean
  /** 그 자리에서 읽은 가장 뒤의 묶음 번호 */
  top: number
  /** 그 컴퓨터가 알리고 있는 첨부의 id */
  told: Set<string>
}
interface Slot {
  /** 이 컴퓨터가 아직 모르는 것 */
  fresh: Wire[]
  /** 그 컴퓨터가 알린 적이 있는 첨부 파일. 그 자리에 있거나 뒤늦게 올 수 있다 */
  shas: Set<string>
  told: Set<string>
  /** 모두 읽었는지. 아니면 '지워라'를 그대로 믿을 수 없다 */
  whole: boolean
  stopped: boolean
  batches: number
  more: boolean
  keys: string[]
  top: number
}
interface Attached { id: string; fields: Fields | null }
/** 사용자가 버리기로 한 첨부인지 견주는 값 */
export const keyOf = (x: Attached): string => `첨부 ${x.id} ${String(x.fields?.['sha'])}`

const CHUNK = 100
/** 받은 적이 있거나 이 컴퓨터가 더 새 내용을 가진 것인지 */
export function isKnown({ store }: SyncPort, w: Pick<Wire, 'kind' | 'id' | 'version'>): boolean {
  const st = store.get(w.kind, w.id)
  return !!st && ['newer', 'same'].includes(compare(st.version, w.version))
}

/** 자리에 있는 묶음을 읽는다. 온전한 자리면 목록에 있는 것만, 아니면 목록에 없는 것과 아직 지우지 않은 예전 것까지 읽는다 */
async function readSlot(port: SyncPort, device: string, head: Head | null): Promise<Slot> {
  const { core, store, folder } = port
  const cursor = core.db.get<{ cursor: number }>('SELECT cursor FROM sync_peers WHERE device = ?', [device])?.cursor ?? 0
  /** 이 번호까지는 받았다. 지금 없거나 읽지 못해도 그 내용은 이 컴퓨터에 있다 */
  const had = Math.max(cursor, Number(store.meta(`taken/${device}`)))
  const live = head?.live ?? []
  const here = [...(await folder.batches(device))].sort((a, b) => a - b)
  const last = Math.max(0, ...live)
  const extra = here.filter((n) => n > last)
  const latest = new Latest<Wire>()
  for (const { w } of waitingFor(port).filter((x) => x.device === device && !isKnown(port, x.w))) latest.add(w)
  const out: Slot = {
    fresh: [], shas: new Set(), told: new Set(), whole: !!head && !extra.length, stopped: extra.some((n) => n > had),
    batches: 0, more: false, keys: [], top: Math.max(last, had)
  }
  // 사이가 빈 번호는 오지 않은 묶음일 수도, 쓰지 않은 번호일 수도 있다
  for (const n of extra) {
    if (n > out.top + 1) {
      out.keys.push(`묶음 ${out.top + 1}-${n - 1}`)
      out.more = true
    }
    out.top = Math.max(out.top, n)
  }
  const read = async (seq: number): Promise<boolean> => {
    const wires = await folder.readBatch(device, seq)
    for (const w of wires ?? []) {
      for (const f of w.kind === 'attachment' ? [w.fields, w.base?.fields] : []) if (fileOf(f)) out.shas.add(fileOf(f)!.sha)
      if (w.kind === 'attachment' && w.fields) out.told.add(w.id)
      if (!isKnown(port, w)) latest.add(w)
    }
    await port.breathe()
    return !!wires
  }
  for (const seq of [...live, ...extra]) {
    if (await read(seq)) continue
    out.whole = false
    if (seq <= had) continue
    out.batches++
    out.keys.push(`묶음 ${seq}`)
  }
  // 뒤의 묶음이 오지 않았으면, 거기로 옮겨 실은 것의 앞 판이 예전 묶음에 남아 있을 수 있다
  if (!out.whole) for (const seq of here.filter((n) => n < last && !live.includes(n))) await read(seq)
  out.fresh = latest.all()
  out.stopped ||= out.batches > 0 || out.more
  return out
}

/** 폴더에 온전한 파일이 없는지. 덜 도착한 파일은 크기가 같아도 내용이 다를 수 있다 */
async function isMissing({ folder }: SyncPort, fields: Fields | null): Promise<boolean> {
  const f = fileOf(fields)
  if (!f) return false
  const found = await folder.findFile(f.sha, f.size)
  if (!found) return true
  try {
    return (await sha256File(found)) !== f.sha
  } catch (e) {
    return !isLocked(e)
  }
}
/** 이 컴퓨터에 그 내용의 파일이 이미 있는지 */
const isHere = ({ store, locate }: SyncPort, { id, fields }: Attached): boolean =>
  !!fileOf(fields) && store.get('attachment', id)?.fields?.['sha'] === fileOf(fields)!.sha && !!locate(id)

/** 이 컴퓨터가 대신 알려야 하는데 파일이 이 컴퓨터에도 폴더에도 없는 첨부 */
async function fileless(port: SyncPort, device: string): Promise<Attached[]> {
  const rows = port.core.db.all<{ id: string; fields: string }>(
    "SELECT id, fields FROM sync_state WHERE kind = 'attachment' AND source = ? AND (batch IS NULL OR batch = 0) AND fields IS NOT NULL", [device])
  const out: Attached[] = []
  for (const [i, r] of rows.entries()) {
    const fields = JSON.parse(r.fields) as Fields
    if (typeof fields['path'] === 'string' && !port.locate(r.id) && (await isMissing(port, fields))) out.push({ id: r.id, fields })
    if (i % CHUNK === CHUNK - 1) await port.breathe()
  }
  return out
}

/** 다른 컴퓨터도 알리고 있는 것을 뺀다. 그 컴퓨터가 올린 것을 받으면 된다 */
async function notElsewhere(port: SyncPort, device: string, late: Wire[]): Promise<Wire[]> {
  if (!late.length) return late
  const kept = new Set<string>()
  for await (const { wires } of listed(port, new Set([device, port.folder.device]))) {
    for (const w of wires ?? []) {
      const mine = w.kind === 'attachment' && late.find((x) => x.id === w.id)
      if (mine && ['newer', 'same'].includes(compare(w.version, mine.version))) kept.add(w.id)
    }
  }
  return late.filter((w) => !kept.has(w.id))
}

/**
 * 다 읽지 못한 자리의 '지워라'를 믿어도 되는지. 그 첨부를 나중에 고친 것이나 충돌 사본이 list에 함께 있어야 한다. 같은 횟수만큼 고친 다른 첨부를 아는데
 * 충돌 사본이 없으면 믿지 않는다. 나중에 고친 것은 그 다른 첨부를 고친 것이고, 이 첨부는 오지 않은 사본으로 옮겨졌을 수 있다
 */
export function isReplaced({ core }: Pick<SyncPort, 'core'>, id: string, sha: unknown, list: Attached[], erased: Attached[] = list): boolean {
  const isHeir = heirOf(id)
  const copy = typeof sha === 'string' ? copyId(id, sha) : null
  if (list.some((x) => x.fields && x.id === copy)) return true
  if (!list.some((x) => x.fields && isHeir(x.id))) return false
  const turn = id.slice(0, 18)
  return !isEdited(id) || !([...list, ...erased].some((x) => x.id !== id && x.id.startsWith(turn)) ||
    core.db.get("SELECT 1 AS x FROM sync_state WHERE kind = 'attachment' AND id > ? AND id < ? AND id <> ?", [`${turn}-`, `${turn}.`, id]))
}
/** 이 컴퓨터에 없는 첨부를 지우라고 할 때, 지우기 전의 첨부. 폴더에 파일이 없거나 기록이 없으면 null */
export async function former(port: SyncPort, w: Wire, parents = new Map<string, boolean>()): Promise<Wire | null> {
  const was = w.base?.fields
  const entry = String(was?.['entry'])
  if (!w.base || !fileOf(was) || typeof was!['path'] !== 'string') return null
  if (!(parents.get(entry) ?? !!port.core.db.get('SELECT 1 AS x FROM entries WHERE id = ?', [entry]))) return null
  const old: Wire = { kind: w.kind, id: w.id, version: w.base.version, fields: w.base.fields, at: w.at, created: w.created }
  return isKnown(port, old) || !port.canPlace(old) || (await isMissing(port, old.fields)) ? null : old
}

/**
 * '지워라' 가운데 믿을 것과, 믿지 못해 되살릴 첨부를 고른다. 믿지 못하는 것은 돌려주지 않는다. 알리지도 않게 된다.
 * lost: 고친 파일이 오지 않은 첨부. adds: 받을 첨부
 */
async function sift(port: SyncPort, slot: Slot, adds: Wire[], lost: Wire[]): Promise<Wire[]> {
  const { attachments } = port.core
  const out: Wire[] = []
  const kept: Attached[] = [...adds]
  const erased = slot.fresh.filter((w) => w.kind === 'attachment' && !w.fields)
  const parents = new Map(slot.fresh.filter((w) => w.kind === 'entry').map((w) => [w.id, !!w.fields]))
  // 지운 첨부가 한 기록에 많을 수 있다. 기록마다 한 번만 읽는다
  const seen = new Map<string, Attached[]>()
  const listOf = (entry: unknown): Attached[] => {
    if (typeof entry !== 'string') return []
    if (!seen.has(entry)) seen.set(entry, attachments.list(entry).map((a) => ({ id: a.id, fields: {} })))
    return seen.get(entry)!
  }
  // 나중에 고친 것부터 본다. 하나를 남기거나 되살리면 그 앞의 것을 지우라는 말은 믿을 수 있다
  for (const [i, w] of [...erased].sort((a, b) => (outranks(a.id, a.id, b.id, b.id) ? -1 : 1)).entries()) {
    // 첨부가 많은 기록이면 하나에 0.5 ms쯤 걸린다
    if (i % 20 === 19) await port.breathe()
    const mine = attachments.get(w.id)
    const isHeir = heirOf(w.id)
    const known = port.core.db.get<{ sha: string | null }>(
      "SELECT json_extract(fields, '$.sha') AS sha FROM sync_state WHERE kind = 'attachment' AND id = ?", [w.id],
    )
    const sha = known?.sha ?? w.base?.fields?.['sha']
    const near = [...kept, ...listOf(mine?.entryId ?? w.base?.fields?.['entry'])]
    if ((slot.whole && !lost.some((x) => isHeir(x.id))) || isReplaced(port, w.id, sha, near, erased)) {
      out.push(w)
      continue
    }
    if (!mine) {
      const old = await former(port, w, parents)
      if (!old) continue
      out.push(old)
    }
    kept.push({ id: w.id, fields: {} })
  }
  return out
}

/** 목록을 적은 뒤에 온 첨부 파일이 있는데 어느 묶음에도 없는지. 파일을 올리고 묶음을 쓰기 전에 멈췄다 */
async function hasStray({ core, folder }: SyncPort, device: string, shas: Set<string>): Promise<boolean> {
  const names = (await folder.newFiles(device)).filter((n) => !shas.has(n))
  if (!names.length) return false
  const rows = core.db.all<{ sha: string | null }>(
    "SELECT json_extract(fields, '$.sha') AS sha FROM sync_state WHERE kind = 'attachment' AND fields IS NOT NULL",
  )
  const known = new Set(rows.map((r) => r.sha))
  return names.some((n) => !known.has(n))
}

/** 첨부의 이름과 기록. 기록을 아직 받지 않았으면 그 자리에 있는 제목을 쓴다 */
export function namesOf({ core }: SyncPort, list: Attached[], fresh: Wire[] = []): string[] {
  return list.map(({ id, fields }) => {
    const a = core.attachments.get(id)
    const entry = String(fields?.['entry'] ?? a?.entryId)
    const title = fresh.find((w) => w.kind === 'entry' && w.id === entry)?.fields?.['title'] ??
      core.db.get<{ title: string }>('SELECT title FROM entries WHERE id = ?', [entry])?.title
    return `${String(fields?.['name'] ?? a?.fileName ?? tr('이름을 모르는 첨부'))}${title ? ` (${String(title)})` : ''}`
  }).sort((a, b) => a.localeCompare(b, 'ko', { numeric: true }))
}

/** 그 자리에서 무엇을 넘겨받고 무엇을 버리게 되는지 */
export async function survey(port: SyncPort, device: string, head: Head | null): Promise<Survey> {
  const slot = await readSlot(port, device, head)
  const adds: Wire[] = []
  const missing: Wire[] = []
  /** 적힌 자리가 올바르지 않아 어느 컴퓨터도 받지 못하는 첨부 */
  const stuck: Wire[] = []
  for (const w of slot.fresh) {
    if (w.kind !== 'attachment' || !w.fields) continue
    const needs = !!fileOf(w.fields) && typeof w.fields['path'] === 'string' && !isHere(port, w)
    if (needs && !port.canPlace(w)) stuck.push(w)
    else if (needs && (await isMissing(port, w.fields))) missing.push(w)
    else adds.push(w)
  }
  const erased = await sift(port, slot, adds, [...missing, ...stuck])
  const late = await notElsewhere(port, device, missing)
  // 다른 컴퓨터의 첨부라도 그 자리에서 올 수 있는 파일이면 버리는 것이다
  const others: Waiting[] = []
  for (const x of waitingFor(port)) {
    if (x.device !== device && slot.shas.has(fileOf(x.w.fields)?.sha ?? '') && (await isMissing(port, x.w.fields))) others.push(x)
  }
  const files = [...late, ...others.map((x) => x.w).filter((w) => !late.some((x) => x.id === w.id)), ...(await fileless(port, device))]
  return {
    take: [...slot.fresh.filter((w) => w.kind !== 'attachment'), ...erased, ...adds],
    loss: {
      files: namesOf(port, files, slot.fresh), stuck: namesOf(port, stuck, slot.fresh), batches: slot.batches, more: slot.more,
      keys: [...[...files, ...stuck].map(keyOf), ...slot.keys]
    },
    // 목록이 없는데 받은 적이 있으면 자리를 지우다 만 것이다. 예전 파일이 남아 있어도 이상하지 않다
    stopped: slot.stopped || ((!!head || !slot.top) && (await hasStray(port, device, slot.shas))),
    top: slot.top, told: slot.told
  }
}
