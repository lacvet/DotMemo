/**
 * 더는 쓰지 않는 컴퓨터의 자리를 폴더에서 지운다. 그 자리에만 있는 것을 모두 이 컴퓨터가 넘겨받은 뒤에만 지운다.
 * 그 컴퓨터가 다시 맞추면 자기 자리가 없어진 것을 알고 모두 다시 올린다.
 *
 * 빼는 컴퓨터는 버리는 것이거나 고장 난 것이 많다. 그래서 올리다 만 것도 읽을 수 있는 만큼 받는다. 끝내 오지 않는 것이 있으면 먼저 무엇인지 알리고
 * (slot.ts), 사용자가 버리기로 한 뒤에야 받기 시작한다. 묻기 전에는 DB도 첨부도 폴더도 바꾸지 않는다.
 */
import type { SyncLoss } from '../../../shared/types'
import { Latest, type Wire } from './folder'
import { KNOWS } from './items'
import type { Fields } from './merge'
import { arrived, fileOf, listed, type SyncPort, wait, type Waiting, waitingFor } from './port'
import { former, isKnown, isReplaced, keyOf, namesOf, survey } from './slot'
import { refill } from './tidy'
import { tr, trLater } from '../../../shared/i18n'

export interface ReleasePort extends SyncPort {
  /** 믿을 수 있는 것으로 가려낸 것을 맞출 때와 똑같이 받는다. 미뤄 둔 것도 함께 받는다 */
  receive(wires: Wire[], device: string): Promise<void>
  /** 올려야 하는 것을 모두 올린다 */
  publish(): Promise<void>
  /** 이번에 받거나 보내지 못한 첨부가 있으면 그 까닭 */
  reason(): string | null
  /** 아직 목록을 올리지 않아 버전을 모르는 다른 컴퓨터가 있는지. 있으면 다르게 고친 첨부를 나누지 못한다 */
  isUnsure(): boolean
}
/** 뺐으면 null. 그 컴퓨터가 올리다 멈춰 더 올릴 것이 있었을 수 있으면 stopped다. 지금 뺄 수 없으면 까닭(why), 버려야 뺄 수 있으면 버릴 것(loss) */
export type Released = { why: string } | { loss: SyncLoss } | { stopped: true } | null

const TOO_NEW = trLater('그 컴퓨터의 DotMemo가 더 새 버전입니다. 이 컴퓨터의 앱을 업데이트한 뒤에 빼세요.')
const BUSY = trLater('그 컴퓨터가 지금 올리고 있습니다. 끝난 뒤에 다시 하세요. 더는 쓰지 않으면 먼저 그 컴퓨터에서 맞추기를 끄세요.')
const NOT_ERASED = trLater('받은 것은 모두 넘겨받았지만, 폴더에서 그 컴퓨터의 자리를 다 지우지 못했습니다. 동기화 프로그램이 쓰고 있을 수 있습니다. 잠시 뒤에 다시 빼세요.')
const UNSURE = trLater('아직 맞추기를 끝내지 않은 다른 컴퓨터가 있습니다. 그 컴퓨터를 먼저 빼거나, 그 컴퓨터에서 맞추기를 끝내세요.')
const OPEN = trLater('그 파일을 쓰는 프로그램이 있으면 닫고, 잠시 뒤에 다시 하세요.')

/** 이 번호까지는 받았다고 적는다. 자리를 지우다 말았거나 그 컴퓨터가 다시 올리다 멈췄을 때, 이미 받은 묶음을 없어졌다고 하지 않는다 */
function noteTaken({ core, store }: SyncPort, list = core.db.all<{ device: string; cursor: number }>('SELECT device, cursor FROM sync_peers')): void {
  for (const { device, cursor } of list) if (cursor > Number(store.meta(`taken/${device}`))) store.setMeta(`taken/${device}`, String(cursor))
}
/** 미뤄 둔 것을 버린다. 다른 컴퓨터도 같은 것을 알리고 있을 수 있으므로, 다음에 모든 목록을 처음부터 다시 읽는다. 이미 아는 것은 건너뛴다 */
function forget(port: SyncPort, rows: Waiting[]): void {
  if (!rows.length) return
  for (const x of rows) arrived(port, x.w)
  noteTaken(port)
  port.core.db.run('UPDATE sync_peers SET cursor = 0')
}

/**
 * 폴더에서 자리가 없어진 컴퓨터를 정리한다. 다른 컴퓨터에서 뺐거나 손으로 지운 것이다. 그 컴퓨터가 올렸던 것은 이 컴퓨터가 대신 올린다.
 * 미뤄 둔 첨부는 파일이 폴더에 있는 것만 둔다. '지워라'는 고친 것이 함께 있을 때만 둔다. 정말 지운 것이었으면 그것을 아는 다른 컴퓨터가 다시 알린다.
 * 돌려주는 값: 미뤄 둔 것을 이제 믿어도 되는 컴퓨터
 */
export async function forsake(port: SyncPort, present: Set<string>): Promise<Set<string>> {
  const { core, folder } = port
  const { db } = core
  const gone = db.all<{ device: string }>('SELECT device FROM sync_peers').filter((r) => !present.has(r.device))
  if (gone.length) {
    await refill(port)
    db.tx(() => {
      noteTaken(port)
      for (const { device } of gone) {
        db.run('UPDATE sync_state SET batch = 0 WHERE source = ? AND batch IS NULL', [device])
        db.run('DELETE FROM sync_peers WHERE device = ?', [device])
      }
    })
  }
  const away = waitingFor(port).filter((x) => !present.has(x.device))
  const lost: Waiting[] = []
  const back: Waiting[] = []
  const adds: Wire[] = []
  for (const x of away.filter((v) => v.w.fields)) {
    const f = fileOf(x.w.fields)
    if (!f || (await folder.findFile(f.sha, f.size))) adds.push(x.w)
    else lost.push(x)
  }
  const erased = away.map((x) => x.w).filter((w) => !w.fields)
  for (const x of away.filter((v) => !v.w.fields)) {
    if (x.w.kind !== 'attachment') {
      lost.push(x)
      continue
    }
    const mine = core.attachments.get(x.w.id)
    const was = x.w.base?.fields
    const here = core.attachments.list(mine?.entryId ?? String(was?.['entry'])).map((a) => ({ id: a.id, fields: {} }))
    if (isReplaced(port, x.w.id, port.store.get('attachment', x.w.id)?.fields?.['sha'] ?? was?.['sha'], [...adds, ...here], erased)) continue
    lost.push(x)
    // 이 컴퓨터가 받은 적이 없으면, 고치기 전 파일이 폴더에 있을 때 그것이라도 받는다
    const old = mine ? null : await former(port, x.w)
    if (old) back.push({ w: old, device: x.device })
  }
  db.tx(() => {
    forget(port, lost)
    for (const x of back) wait(port, x)
  })
  return new Set(away.map((x) => x.device))
}

/**
 * 기다리던 첨부를 그 컴퓨터가 빠진 뒤에 받았다. 다른 컴퓨터는 아직 모를 수 있으므로 이 컴퓨터가 대신 올린다. 받자마자 부른다.
 * '예전 것을 지워라'가 고친 것보다 늦게 나가면, 그사이 맞춘 컴퓨터에 충돌 사본이 생긴다
 */
export function adoptLate({ core: { db }, folder }: SyncPort, present: Set<string>): void {
  const late = "kind = 'attachment' AND batch IS NULL"
  for (const { source } of db.all<{ source: string }>(`SELECT DISTINCT source FROM sync_state WHERE ${late}`)) {
    if (source !== folder.device && !present.has(source)) db.run(`UPDATE sync_state SET batch = 0 WHERE ${late} AND source = ?`, [source])
  }
}

/** 그 자리에만 있는 파일 가운데 남은 컴퓨터가 쓰는 것을 이 컴퓨터의 자리로 옮겨 온다. 읽지 못하는 목록이 있으면 무엇을 쓰는지 몰라 모두 옮긴다 */
async function inheritFiles(port: SyncPort, device: string): Promise<void> {
  const { core, folder } = port
  const latest = new Latest<Pick<Wire, 'kind' | 'id' | 'version' | 'fields'>>()
  const extra: Wire['fields'][] = []
  let all = false
  for await (const { wires, late } of listed(port, new Set([device]))) {
    if (!wires) all = true
    for (const { kind, id, version, fields } of wires ?? []) {
      if (kind !== 'attachment') continue
      if (late) extra.push(fields)
      else latest.add({ kind, id, version, fields })
    }
  }
  const rows = core.db.all<{ fields: string }>("SELECT fields FROM sync_state WHERE kind = 'attachment' AND fields IS NOT NULL")
  const used = [...latest.all().map((x) => x.fields), ...extra, ...waitingFor(port).map((x) => x.w.fields), ...rows.map((r) => JSON.parse(r.fields) as Fields)]
  const shas = new Set(used.map((f) => fileOf(f)?.sha))
  for (const sha of await folder.filesOf(device)) {
    if (sha.endsWith('.tmp') || !(all || shas.has(sha))) continue
    const file = await folder.fileIn(device, sha)
    if (file && !(await folder.findFile(sha, file.size, device))) await folder.putFile(sha, file.path)
    await port.breathe()
  }
}

/** 그 컴퓨터가 알리던 것을 이 컴퓨터가 대신 알린다. 아직 올리지 못한 것이 있으면 false. told: 그 컴퓨터가 알리고 있는 첨부 */
async function takeOver(port: ReleasePort, device: string, told: Set<string>): Promise<boolean> {
  const { db } = port.core
  const nameOf = (r: { kind: string; id: string }): string => `${r.kind}\n${r.id}`
  // 올리면 누가 알렸는지가 이 컴퓨터로 바뀌므로 미리 적어 둔다. 전에 빼려다 올리지 못한 첨부는 이미 바뀌어 있어 told로 안다
  const theirs = new Set(db.all<{ kind: string; id: string }>('SELECT kind, id FROM sync_state WHERE source = ? AND batch IS NULL', [device]).map(nameOf))
  db.run('UPDATE sync_state SET batch = 0 WHERE source = ? AND batch IS NULL', [device])
  await port.publish()
  const left = db.all<{ kind: string; id: string }>('SELECT kind, id FROM sync_state WHERE batch = 0')
  return !left.some((r) => theirs.has(nameOf(r)) || (r.kind === 'attachment' && told.has(r.id)))
}

/** 넘겨받을 것을 받는다. 다 받지 못했으면 그 까닭이나, 받을 수 없는 것으로 드러난 첨부 */
async function receive(port: ReleasePort, device: string, take: Wire[]): Promise<{ why: string } | { stuck: Wire[] } | null> {
  const { core: { db }, store } = port
  const same = (x: Wire, w: Wire): boolean => x.kind === w.kind && x.id === w.id && !x.fields === !w.fields
  db.tx(() => {
    if (take.length) {
      // 목록을 올린 적이 없는 컴퓨터여도 적어 둔다. 빼다가 꺼진 뒤 그 자리가 없어지면, 받은 것을 이 컴퓨터가 이어서 알린다
      db.run("INSERT OR IGNORE INTO sync_peers (device,name,platform,cursor,at) VALUES (?,'','',0,'')", [device])
      if (store.meta(`knows:${device}`) === null) store.setMeta(`knows:${device}`, String(KNOWS))
    }
    // 믿을 수 없거나 버리기로 한 것은 미뤄 두지도 않는다. 그러지 않으면 다음에 맞출 때나 자리가 없어진 뒤에 실행된다
    forget(port, waitingFor(port).filter((x) => x.device === device && !take.some((w) => same(x.w, w))))
  })
  if (take.length) await port.receive(take, device)
  const left = waitingFor(port)
  const stuck = take.filter((w) => w.kind === 'attachment' && w.fields && !isKnown(port, w) && !left.some((x) => x.w.id === w.id))
  if (stuck.length) return { stuck }
  const rest = left.filter((x) => x.device === device).map((x) => x.w)
  if (!rest.length) return null
  // 고친 첨부는 예전 것을 지우라는 말과 둘이 함께 남는다. 하나로 센다
  const adds = rest.filter((w) => w.fields)
  const files = adds.length ? adds : rest.filter((w) => w.kind === 'attachment').map((w) => ({ id: w.id, fields: w.base?.fields ?? null }))
  const [first, ...more] = namesOf(port, files)
  const n = more.length
  const what = !first ? tr('다른 컴퓨터에서 지운 기록을 아직 이 컴퓨터에서 지우지 못해 빼지 않았습니다.') : adds.length
    ? n ? tr('첨부 ‘{first}’ 외 {n}개를 아직 이 컴퓨터에 받지 못해 빼지 않았습니다.', { first, n }) : tr('첨부 ‘{first}’를 아직 이 컴퓨터에 받지 못해 빼지 않았습니다.', { first })
    : n ? tr('첨부 ‘{first}’ 외 {n}개를 아직 이 컴퓨터에서 지우지 못해 빼지 않았습니다.', { first, n }) : tr('첨부 ‘{first}’를 아직 이 컴퓨터에서 지우지 못해 빼지 않았습니다.', { first })
  return { why: `${what} ${port.reason() ?? tr(port.isUnsure() ? UNSURE : OPEN)}` }
}

/** 맞춘 뒤에 부른다. agreed: 사용자가 버리기로 한 것(SyncLoss.keys) */
export async function release(port: ReleasePort, device: string, agreed: string[] = []): Promise<Released> {
  const { folder } = port
  const look = async (): Promise<string> => JSON.stringify([(await folder.head(device))?.live, [...(await folder.batches(device))].sort((a, b) => a - b)])
  const before = await look()
  const head = await folder.head(device)
  if (head && head.knows > KNOWS) return { why: tr(TOO_NEW) }
  const { take, loss, stopped, top, told } = await survey(port, device, head)
  if (loss.keys.some((k) => !agreed.includes(k))) return { loss }

  const failed = await receive(port, device, take)
  if (failed && 'why' in failed) return failed
  if (failed) {
    const keys = failed.stuck.map(keyOf)
    const stuck = [...loss.stuck, ...namesOf(port, failed.stuck)]
    if (keys.some((k) => !agreed.includes(k))) return { loss: { ...loss, stuck, keys: [...loss.keys, ...keys] } }
  }
  await inheritFiles(port, device)
  if (!(await takeOver(port, device, told))) return { why: tr('넘겨받은 첨부 가운데 아직 올리지 못한 것이 있어 빼지 않았습니다. {reason}', { reason: port.reason() ?? tr('열어 둔 파일을 닫고, 잠시 뒤에 다시 하세요.') }) }
  // 넘겨받는 동안 그 컴퓨터가 또 올렸다
  if ((await look()) !== before) return { why: tr(BUSY) }
  noteTaken(port, [{ device, cursor: top }])
  try {
    await folder.retire(device)
  } catch {
    return { why: tr(NOT_ERASED) }
  }
  return stopped ? { stopped: true } : null
}
