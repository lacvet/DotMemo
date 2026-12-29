/**
 * 폴더에서 어느 컴퓨터도 쓰지 않게 된 첨부 파일을 치운다. 고친 첨부를 보낼 때마다 폴더에 예전 파일이 남기 때문이다.
 *
 * 다른 컴퓨터는 이미 폴더에 있는 파일을 올리지 않으므로, 이 자리의 파일을 다른 컴퓨터의 첨부가 쓸 수 있다. 그래서 모든 컴퓨터의 목록을 보고 정한다.
 */
import { stampAt } from './edited'
import { Latest, type Wire } from './folder'
import { REFILLS } from './items'
import type { Fields } from './merge'
import { fileOf, listed, type SyncPort, waitingFor } from './port'

const DAY = 86_400_000
/** 쓰지 않게 된 파일을 두는 기간. 첨부 휴지통과 같다 */
const SPARE = 30 * DAY
/** 이보다 오래 맞추지 않았으면, 켠 뒤 폴더에 새 모습이 도착할 때까지 기다렸다가 치운다 */
const AWAY = 3 * DAY
export const SETTLE = 60 * 60_000

/**
 * 하루 한 번 하는 일 가운데 지금 할 것. 오래 꺼 두었으면 폴더가 아직 예전 모습일 수 있어 치우기는 켠 뒤 한 시간을 기다린다.
 * 없어진 파일을 다시 올리는 것(refill)은 기다리지 않는다. 잠깐씩만 켜는 컴퓨터가 영영 하지 못하면, 그 파일을 기다리는 컴퓨터도 영영 기다린다
 */
export function dueOf({ store, now }: SyncPort): 'none' | 'refill' | 'tidy' {
  const today = now()
  const since = (t: string): number => Date.parse(today) - Date.parse(t)
  const last = store.meta('tidied')
  if (last?.slice(0, 10) === today.slice(0, 10)) return 'none'
  if (!last || Math.abs(since(last)) < AWAY) return 'tidy'
  const waited = since(store.meta('back') ?? '')
  if (waited >= SETTLE && waited < AWAY) return 'tidy'
  if (waited >= 0 && waited < AWAY) return 'none'
  store.setMeta('back', today)
  return 'refill'
}

/**
 * 폴더에 이미 있어 올리지 않았던 파일이 없어진 컴퓨터의 것이었을 수 있다. 그런 첨부는 파일과 함께 다시 올린다.
 * calm: 날마다 볼 때. 고치지 않은 파일만 본다. 고친 파일은 새 첨부로 바뀌면서 올라간다
 */
export async function refill({ core: { db }, store, folder, locate }: Pick<SyncPort, 'core' | 'store' | 'folder' | 'locate'>, calm = false): Promise<void> {
  const mine = db.all<{ id: string; fields: string }>("SELECT id, fields FROM sync_state WHERE kind = 'attachment' AND batch > 0 AND fields IS NOT NULL")
    .map((r) => ({ id: r.id, fields: JSON.parse(r.fields) as Fields }))
    .flatMap(({ id, fields }) => ({ ...fileOf(fields)!, id, bare: fields['path'] === null }))
    .filter((r) => r.sha)
  const lacking = await folder.lacking(mine)
  const isSame = (id: string): boolean => {
    const file = locate(id)
    return !!file && store.fileMark(id) === stampAt(file)
  }
  db.tx(() => {
    for (const r of mine) {
      // 파일이 없다고 알린 뒤에 파일이 돌아왔다
      if (r.bare && calm && isSame(r.id)) store.mark('attachment', r.id)
      else if (lacking.has(r.sha) && (!calm || isSame(r.id))) store.resend("kind = 'attachment' AND id = ?", r.id)
    }
  })
}

/**
 * 모든 컴퓨터의 목록을 합쳤을 때 남는 첨부의 파일. 새로 잇는 컴퓨터가 받을 것이다. 덜 도착해 읽지 못하는 것이 있으면 null.
 * 아직 목록에 오르지 않은 첨부의 파일도 둔다. 올리다 고장 난 컴퓨터를 뺄 때 그것까지 넘겨받는다
 */
async function needed(port: SyncPort): Promise<Set<string> | null> {
  if (!(await port.folder.head())) return null
  const latest = new Latest<Pick<Wire, 'kind' | 'id' | 'version' | 'fields'>>()
  const extra: Pick<Wire, 'fields'>[] = []
  for await (const { wires, late } of listed(port)) {
    if (!wires) return null
    for (const { kind, id, version, fields } of wires) {
      if (kind !== 'attachment') continue
      if (late) extra.push({ fields })
      else latest.add({ kind, id, version, fields })
    }
  }
  return new Set([...latest.all(), ...extra, ...waitingFor(port).map((x) => x.w)].flatMap((x) => fileOf(x.fields)?.sha ?? []))
}

/** 쓰지 않게 된 지 오래된 파일을 이 컴퓨터의 자리에서 지운다 */
export async function tidy(port: SyncPort): Promise<void> {
  const { core, store, folder } = port
  const now = port.now()
  store.setMeta('tidied', now)
  const names = await folder.filesOf(folder.device)
  // 올리다 꺼져 남은 조각. 지금은 올리는 것이 없다
  for (const n of names) if (n.endsWith('.tmp')) await folder.dropFile(n).catch(() => {})
  const files = new Set(names.filter((n) => !n.endsWith('.tmp')))
  const gone = store.metas('gone/')
  for (const sha of gone.keys()) if (!files.has(sha)) store.dropMeta(`gone/${sha}`)
  const rows = core.db.all<{ fields: string }>("SELECT fields FROM sync_state WHERE kind = 'attachment' AND fields IS NOT NULL")
  const own = new Set(rows.map((r) => (JSON.parse(r.fields) as Fields)['sha']))
  const spare = [...files].filter((sha) => !own.has(sha))
  const used = spare.length ? await needed(port) : new Set<string>()
  // 읽지 못하는 목록이 있으면 다음 날 다시 본다
  if (!used) return
  const old: string[] = []
  core.db.tx(() => {
    for (const sha of files) {
      const at = gone.get(sha)
      if (own.has(sha) || used.has(sha)) {
        if (at) store.dropMeta(`gone/${sha}`)
      } else if (!at || at > now) store.setMeta(`gone/${sha}`, now)
      else if (Date.parse(now) - Date.parse(at) >= SPARE) old.push(sha)
    }
  })
  // 이 파일을 믿고 자기 파일을 올리지 않은 컴퓨터가 있을 수 있다. 그 컴퓨터가 스스로 다시 올릴 줄 알 때만 지운다
  if (!old.length || (await folder.peers()).list.some((p) => p.head.knows < REFILLS)) return
  for (const sha of old) {
    // 적어 둔 날부터 지운다. 지우고 나서 꺼지면, 같은 파일을 다시 올렸을 때 예전 날짜로 센다
    store.dropMeta(`gone/${sha}`)
    await folder.dropFile(sha).catch(() => store.setMeta(`gone/${sha}`, gone.get(sha)!))
    await port.breathe()
  }
}

/**
 * 폴더에 이미 있는 파일(found)을 믿고 따로 올리지 않아도 되는지. 이 컴퓨터가 처음 알리는 첨부인데 그 파일을 쓰는 다른 첨부가 없으면,
 * 곧 치울 예전 것일 수 있으므로 믿지 않는다
 */
export function isSafe({ core, store, folder }: Pick<SyncPort, 'core' | 'store' | 'folder'>, found: string, sha: string, id: string): boolean {
  if (folder.isOwn(found) || store.get('attachment', id)?.shared || store.wasSent(id)) return true
  return !!core.db.get("SELECT 1 AS x FROM sync_state WHERE kind = 'attachment' AND id <> ? AND batch IS NULL AND instr(fields, ?) > 0", [id, sha])
}
