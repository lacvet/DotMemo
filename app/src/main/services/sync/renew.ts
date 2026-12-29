/** 다른 컴퓨터에 아직 알리지 않은 첨부의 id를 바꾼다 */
import type { Core } from '../../core'
import { stableId } from '../data/files'
import type { Disk } from './disk'
import { editedId, isWhole, outranks, statOf } from './edited'
import { DELETED, type Items, SWAPS } from './items'
import type { OpenedFiles } from './opened'
import type { Rows } from './rows'
import type { SyncStore } from './store'

export interface RenewalPort {
  core: Core
  store: SyncStore
  items: Pick<Items, 'shas'>
  disk: Pick<Disk, 'fileOf'>
  opened: Pick<OpenedFiles, 'follow' | 'isStale'>
  rows: Pick<Rows, 'relatives'>
  now(): string
}
export class Renewal {
  constructor(private readonly port: RenewalPort) {}

  /** 백업에서 가져오거나 실행 취소로 돌아온 예전 첨부인지. 그사이 고친 첨부가 이미 있다. 예전 버전의 컴퓨터가 있으면 새 id를 만들지 않는다. 그 컴퓨터에서 본문의 링크가 끊어질 수 있다 */
  hasHeir(id: string): boolean {
    const { core, store, rows } = this.port
    if (core.db.get(
      "SELECT 1 AS x FROM sync_peers p LEFT JOIN sync_meta m ON m.key = 'knows:' || p.device WHERE CAST(COALESCE(m.value, '0') AS INTEGER) < ?", [SWAPS]
    )) return false
    const known = (x: string): boolean => (store.get('attachment', x)?.hash ?? DELETED) !== DELETED
    return rows.relatives(id, core.attachments.get(id)!.entryId).some((x) => known(x) || outranks(x, x, id, id))
  }
  /** 돌아온 예전 첨부를 따로 붙인 첨부로 만든다. 그대로 알리면 고친 첨부와 부딪혀 어느 하나가 사본이 된다. 새 id는 어느 컴퓨터에서나 같다 */
  renew(id: string, sha: string, file: string): string {
    const { core, now } = this.port
    const next = stableId('revived', id, sha)
    return this.rename(id, core.attachments.get(next) ? stableId('revived', id, sha, now()) : next, file)
  }
  /** 새로 잇기 전에 고치고 보내지 못한 첨부를 고친 첨부로 바꾼다. 그래야 다른 컴퓨터의 예전 파일을 이긴다 */
  async renewEdited(): Promise<void> {
    const { core, store, items, disk, opened } = this.port
    for (const { key, value } of core.db.all<{ key: string; value: string }>("SELECT key, value FROM sync_meta WHERE key LIKE 'was/%'")) {
      const id = key.slice(4)
      const sha = items.shas.get(id)
      const file = disk.fileOf(id)
      if (!sha || !file || sha === value || !statOf(file)?.size || opened.isStale(file, id) || !(await isWhole(file).catch(() => false))) continue
      const mark = store.fileMark(id)
      const next = this.rename(id, editedId(id, sha), file)
      if (next === id) continue
      items.shas.set(next, sha)
      store.setFileMark(id, null)
      if (mark && !mark.startsWith('- ')) store.setFileMark(next, mark)
    }
  }
  /** 아직 알리지 않은 첨부의 id를 바꾼다 */
  private rename(id: string, next: string, file: string): string {
    const { core, store, opened } = this.port
    const { db } = core
    if (core.attachments.get(next)) return id
    db.tx(() => {
      db.run('UPDATE attachments SET id = ? WHERE id = ?', [next, id])
      store.mark('attachment', id)
      store.mark('attachment', next)
    })
    opened.follow(file, id, next)
    return next
  }
}
