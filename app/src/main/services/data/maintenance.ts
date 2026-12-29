/** 데이터베이스와 첨부 점검. 자체 연결을 쓰므로 worker에서 실행한다. */
import { existsSync } from 'node:fs'
import { applyPragmas } from '../../db/migrate'
import { Sqlite } from '../../db/sqlite'
import { folderUsed } from '../../repos/attachments'
import { integrityProblems } from './backup'
import { ensureSpace, formatSize, layout, listFiles, type ProgressFn } from './files'
import { resolver } from './source'
import { sentences, tr } from '../../../shared/i18n'

export interface MaintenanceStep {
  step: string
  ok: boolean
  message: string
}
/** '0'이 아니면 색인의 rowid가 본문과 어긋났을 수 있다. 앱을 시작할 때 확인한다. */
export const FTS_FLAG = 'v5_fts_stale'
const setFlag = (db: Sqlite, v: string): void => void db.run('INSERT OR REPLACE INTO app_settings(key,value) VALUES(?,?)', [FTS_FLAG, v])

/** entries는 INTEGER PRIMARY KEY가 없어 VACUUM이 rowid를 바꿀 수 있다. 색인은 rowid로 이어지므로 항상 뒤에 다시 만든다. */
export function rebuildFts(db: Sqlite): void {
  db.exec("INSERT INTO entries_fts(entries_fts) VALUES('rebuild')")
  setFlag(db, '0')
}

export async function runMaintenance(a: { dataDir: string }, progress: ProgressFn = () => {}): Promise<MaintenanceStep[]> {
  const l = layout(a.dataDir)
  const out: MaintenanceStep[] = []
  const step = async (percent: number, name: string, fn: () => string | { ok: boolean; message: string } | Promise<string | { ok: boolean; message: string }>): Promise<boolean> => {
    progress(percent, name)
    try {
      const r = await fn()
      out.push({ step: name, ...(typeof r === 'string' ? { ok: true, message: r } : r) })
    } catch (e) {
      out.push({ step: name, ok: false, message: e instanceof Error ? e.message : String(e) })
    }
    return out.at(-1)!.ok
  }
  const db = new Sqlite(l.db)
  try {
    applyPragmas(db)
    db.exec('PRAGMA busy_timeout = 15000')
    const healthy = await step(5, tr('데이터베이스 무결성 검사'), () => {
      const bad = integrityProblems(db)
      return bad.data.length ? { ok: false, message: tr('손상이 발견되었습니다. 최근 백업에서 복원하는 것을 권합니다. ({data})', { data: bad.data.slice(0, 3).join(' / ') }) } : tr('이상이 없습니다.')
    })
    await step(25, tr('연결 정보 검사'), () => {
      const n = db.all('PRAGMA foreign_key_check').length
      return n ? { ok: false, message: tr('대상이 없는 연결이 {n}건 있습니다. 기록 내용에는 영향이 없습니다.', { n }) } : tr('이상이 없습니다.')
    })
    await step(35, tr('첨부 파일 확인'), () => checkAttachments(db, l.attachments))
    if (healthy)
      await step(55, tr('저장 공간 최적화'), async () => {
        const size = (): number => Number(db.get<{ n: number }>('SELECT page_count * page_size AS n FROM pragma_page_count, pragma_page_size')!.n)
        const before = size()
        await ensureSpace(l.dir, before * 2)
        setFlag(db, '1')
        db.exec('VACUUM; ANALYZE;')
        return `${formatSize(before)} → ${formatSize(size())}`
      })
    else out.push({ step: tr('저장 공간 최적화'), ok: false, message: tr('데이터 손상이 있어 건너뛰었습니다.') })
    await step(80, tr('검색 색인 다시 만들기'), () => {
      rebuildFts(db)
      db.exec("INSERT INTO entries_fts(entries_fts, rank) VALUES('integrity-check', 1)")
      const { n } = db.get<{ n: number }>('SELECT COUNT(*) AS n FROM entries')!
      return tr('기록 {n}건을 다시 색인했습니다.', { n })
    })
    db.exec('PRAGMA wal_checkpoint(TRUNCATE)')
  } finally {
    db.close()
  }
  progress(100, tr('점검 완료'))
  return out
}

async function checkAttachments(db: Sqlite, root: string): Promise<{ ok: boolean; message: string }> {
  const repo = resolver(root)
  const rows = db.all('SELECT entry_id, file_path FROM attachments')
  const found = rows.map((r) => repo.resolvePath(r['file_path'], r['entry_id']))
  const missing = found.filter((f) => !f).length
  const ids = new Set(db.all('SELECT id FROM entries').map((r) => r['id']))
  const files = existsSync(root) ? await listFiles(root) : []
  // 본문에 직접 붙인 이미지처럼 목록에 없는 파일도 가리키는 곳이 있으면 쓰이는 파일이다
  const orphanDirs = new Map<string, number>()
  for (const f of files) {
    const dir = f.rel.split('/')[0]!
    if (f.rel.includes('/') && !ids.has(dir)) orphanDirs.set(dir, (orphanDirs.get(dir) ?? 0) + f.size)
  }
  for (const dir of [...orphanDirs.keys()]) if (folderUsed(db, dir)) orphanDirs.delete(dir)
  const parts = [tr('파일 {n}개, 목록 {n2}건.', { n: files.length, n2: rows.length })]
  if (missing) parts.push(tr('파일을 찾을 수 없는 첨부가 {missing}건 있습니다.', { missing }))
  if (orphanDirs.size) parts.push(tr('기록이 없는 첨부 폴더가 {n}개({formatSize}) 있습니다. 자동으로 지우지 않았습니다.', { n: orphanDirs.size, formatSize: formatSize([...orphanDirs.values()].reduce((a, b) => a + b, 0)) }))
  return { ok: !missing, message: sentences(...parts) }
}
