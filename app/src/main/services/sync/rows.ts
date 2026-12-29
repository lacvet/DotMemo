/** DB에 적힌 첨부의 줄 */
import { basename } from 'node:path'
import type { Attachment } from '../../../shared/types'
import type { Core } from '../../core'
import type { Disk } from './disk'
import { editedRange, isEdited, outranks, sameFamily, stampAt, statOf } from './edited'
import type { Wire } from './folder'
import { itemOf, type Items } from './items'
import type { Report } from './report'
import type { SyncStore } from './store'
import type { Versions } from './versions'

export interface RowsPort {
  core: Core
  store: SyncStore
  items: Pick<Items, 'shas' | 'writeAttachment'>
  disk: Pick<Disk, 'fileOf'>
  versions: Pick<Versions, 'commitOne'>
  report: Pick<Report, 'result' | 'touch'>
}
export class Rows {
  constructor(private readonly port: RowsPort) {}

  /** 같은 첨부에서 갈라져 나와 이 기록에 있는 첨부. 더 여러 번 고친 것부터 */
  relatives(id: string, entry: string): string[] {
    const { db } = this.port.core
    // 처음 첨부끼리는 갈래가 같을 수 없으므로 고친 첨부의 범위만 보면 된다
    const near = db.all<{ id: string }>('SELECT id FROM attachments WHERE id > ? AND id < ? AND entry_id = ? AND id <> ?', [...editedRange(id), entry, id])
    const first = isEdited(id)
      ? db.all<{ id: string }>('SELECT id FROM attachments WHERE entry_id = ? AND id <> ?', [entry, id]).filter((r) => !isEdited(r.id) && sameFamily(r.id, id))
      : []
    return [...near, ...first].map((r) => r.id).sort((a, b) => (outranks(a, a, b, b) ? -1 : 1))
  }
  insert(w: Wire, file: string | null): void {
    const { store, items, report } = this.port
    const f = w.fields!
    items.shas.set(w.id, (f['sha'] as string | null) ?? null)
    items.writeAttachment(w.id, itemOf(w)!, file)
    if (file && f['sha']) store.setFileMark(w.id, stampAt(file))
    report.touch('attachment', String(f['entry']))
    report.result.received++
  }
  /** 같은 첨부를 다른 id로 하나 더 적는다. moved: 파일을 다른 자리에 두었다 */
  copyRow(a: Attachment, id: string, sha: string, file: string, moved: boolean): void {
    const { core, store, items, disk, versions, report } = this.port
    if (disk.fileOf(id)) return
    core.db.run('INSERT OR REPLACE INTO attachments (id,entry_id,file_name,file_path,mime_type,file_size,created_at) VALUES (?,?,?,?,?,?,?)', [
      id, a.entryId, moved ? basename(file) : a.fileName, moved ? file : a.filePath, a.mimeType, statOf(file)?.size ?? a.fileSize, a.createdAt
    ])
    items.shas.set(id, sha)
    store.setFileMark(id, stampAt(file))
    if (moved) store.setRaw(id, store.isRaw(a.id))
    versions.commitOne('attachment', id)
    report.touch('attachment', a.entryId)
  }
  dropRow(id: string): void {
    const { core, versions } = this.port
    core.db.run('DELETE FROM attachments WHERE id = ?', [id])
    versions.commitOne('attachment', id)
  }
  write(run: () => void): void {
    const { db } = this.port.core
    db.exec('PRAGMA foreign_keys = OFF')
    try {
      db.tx(run)
    } finally {
      db.exec('PRAGMA foreign_keys = ON')
    }
  }
}
