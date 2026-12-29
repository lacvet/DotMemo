/** 작업자에서 보고서를 만든다. 고른 기간의 본문을 모두 읽고 해석하므로 앱의 주 프로세스에서 하지 않는다 */
import type { ReportOptions } from '../../../shared/types'
import { Sqlite } from '../../db/sqlite'
import { layout } from '../data/files'
import { resolver } from '../data/source'
import type { NoteFiles } from './note-body'
import { report } from './report'

export interface ReportArgs {
  dataDir: string
  kind: 'weekly' | 'monthly'
  anchor: string
  options?: ReportOptions
  /** AI로 보내지 않기로 한 기록 */
  hide?: string[]
}

export function reportOf({ dataDir, kind, anchor, options, hide }: ReportArgs): string {
  const paths = layout(dataDir)
  const repo = resolver(paths.attachments)
  const db = new Sqlite(paths.db, { readOnly: true })
  const files = (entryId: string): NoteFiles => ({
    names: new Set(db.all<{ file_name: string }>('SELECT file_name FROM attachments WHERE entry_id = ?', [entryId]).map((r) => r.file_name)),
    ref: (dest) => {
      const file = repo.resolvePath(dest, entryId)
      return file && repo.toRef(file)
    }
  })
  try {
    return report(db, kind, anchor, options, undefined, hide && new Set(hide), files)
  } finally {
    db.close()
  }
}
