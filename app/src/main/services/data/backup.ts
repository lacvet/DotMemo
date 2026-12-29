/** v5 백업 파일 만들기와 검사. DB 연결을 따로 열므로 worker에서 실행해도 안전하다. */
import { copyFileSync, existsSync, mkdirSync, rmSync } from 'node:fs'
import { rm, stat } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import { backup } from 'node:sqlite'
import type { BackupInfo } from '../../../shared/types'
import { applyPragmas, migrate, readV5Version, V5_SCHEMA } from '../../db/migrate'
import { Sqlite } from '../../db/sqlite'
import { DB_NAME, ensureSpace, formatSize, layout, listFiles, makeWorkDir, moveFile, type ProgressFn, subProgress, syncFile } from './files'
import { sealStream } from './seal'
import { splitFile } from './split'
import { gatherVideos } from './videos'
import { targetPath, writeZip, type ZipFileRecord, ZipReader, type ZipSource } from './zip'
import { tr } from '../../../shared/i18n'

export const MANIFEST_NAME = 'snotion-backup.json'
export interface BackupManifest {
  format: 'snotion-backup'
  version: number
  appVersion: string
  createdAt: string
  kind: BackupInfo['kind']
  /** false면 DB·설정만 있다. 복원할 때 현재 첨부를 그대로 둔다. */
  includesAttachments: boolean
  /** 손상된 DB를 있는 그대로 보관한 백업 */
  damaged?: boolean
  counts: Record<string, number>
  files: ZipFileRecord[]
}
const VERSION = 1

export interface BackupArgs {
  dataDir: string
  target: string
  kind: BackupInfo['kind']
  appVersion: string
  includeAttachments: boolean
  /** 이 크기를 넘으면 구버전과 같은 방식으로 나눈다 */
  splitBytes?: number
  /** 현재 DB가 손상되어 있어도 파일을 그대로 보관한다 (복원 직전 안전 백업) */
  allowDamaged?: boolean
  /** 주면 파일을 이 암호로 잠근다. 어디에도 적어 두지 않는다 */
  password?: string
}
export interface BackupResult {
  files: string[]
  size: number
  createdAt: string
  counts: Record<string, number>
  /** 읽지 못해 넣지 못한 동영상 프로젝트의 수 */
  missedVideos: number
}

/** 검색 색인(FTS)만의 문제는 재구성으로 해결되므로 데이터 손상으로 보지 않는다 */
export function integrityProblems(db: Sqlite, check: 'integrity_check' | 'quick_check' = 'integrity_check'): { data: string[]; fts: string[] } {
  const rows = db.all(`PRAGMA ${check}`).map((r) => String(r[check])).filter((m) => m !== 'ok')
  return { data: rows.filter((m) => !/entries_fts/i.test(m)), fts: rows.filter((m) => /entries_fts/i.test(m)) }
}

/** SQLite가 파일이 깨졌다고 알린 오류인지 (SQLITE_CORRUPT, SQLITE_NOTADB). 잠김이나 권한 문제와 구분한다 */
export const isDamaged = (e: unknown): boolean => [11, 26].includes(Number((e as { errcode?: number } | null)?.errcode) & 0xff)

/** 앱을 켠 뒤 한 번 하는 빠른 검사. 문제가 없으면 null */
export function quickCheck(path: string): string | null {
  const db = new Sqlite(path, { readOnly: true })
  try {
    db.exec('PRAGMA busy_timeout = 5000')
    return integrityProblems(db, 'quick_check').data[0] ?? null
  } catch (e) {
    if (isDamaged(e)) return (e as Error).message
    throw e
  } finally {
    db.close()
  }
}

export function tableCounts(db: Sqlite): Record<string, number> {
  const tables = db.all<{ name: string }>("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE 'entries_fts%' ORDER BY name")
  return Object.fromEntries(tables.map((t) => [t.name, db.get<{ n: number }>(`SELECT COUNT(*) AS n FROM "${t.name}"`)!.n]))
}

/** WAL에만 있는 내용까지 포함한 DB 사본. 단일 파일로 완결되도록 저널 모드를 되돌린다. */
export async function snapshotDb(source: string, dest: string, progress: ProgressFn = () => {}): Promise<Record<string, number>> {
  const src = new Sqlite(source, { readOnly: true })
  try {
    src.exec('PRAGMA busy_timeout = 10000')
    // 다른 연결이 저장하면 처음부터 다시 복사하므로 읽는 시점을 고정한다. 저장은 막지 않는다. 닫을 때도 풀린다
    src.exec('BEGIN')
    src.get('SELECT COUNT(*) AS n FROM sqlite_master')
    await backup(src.raw, dest, { rate: 5000, progress: ({ totalPages, remainingPages }) => progress(totalPages ? Math.round((100 * (totalPages - remainingPages)) / totalPages) : 0, tr('데이터베이스 복사 중')) })
  } finally {
    if (src.raw.isTransaction) src.exec('COMMIT')
    src.close()
  }
  const copy = new Sqlite(dest)
  try {
    copy.exec('PRAGMA journal_mode = DELETE')
    const bad = integrityProblems(copy)
    if (bad.data.length) throw new DamagedDbError(bad.data[0]!)
    return tableCounts(copy)
  } catch (e) {
    throw isDamaged(e) ? new DamagedDbError((e as Error).message) : e
  } finally {
    copy.close()
  }
}
export class DamagedDbError extends Error {
  constructor(detail: string) {
    super(tr('데이터베이스에서 손상이 발견되어 백업을 만들지 않았습니다. 이전 백업은 그대로 있습니다. ({detail})', { detail }))
  }
}

/** 만드는 중인 파일. worker와 메인은 pid가 같아 중단한 뒤 메인이 찾아 지울 수 있다. */
export const tmpOf = (target: string): string => join(dirname(target), `.${basename(target)}.${process.pid}.tmp`)

export async function createBackup(a: BackupArgs, progress: ProgressFn = () => {}): Promise<BackupResult> {
  const from = layout(a.dataDir)
  const work = await makeWorkDir(a.dataDir)
  mkdirSync(dirname(a.target), { recursive: true })
  const tmp = tmpOf(a.target)
  try {
    const dbCopy = join(work, DB_NAME)
    const items: ZipSource[] = [{ name: `data/${DB_NAME}`, file: dbCopy }]
    let counts: Record<string, number> = {}
    let damaged = false
    try {
      counts = await snapshotDb(from.db, dbCopy, subProgress(progress, 0, 20))
    } catch (e) {
      if (!a.allowDamaged) throw e
      damaged = true
      rmSync(dbCopy, { force: true })
      copyFileSync(from.db, dbCopy)
      if (existsSync(`${from.db}-wal`)) {
        copyFileSync(`${from.db}-wal`, `${dbCopy}-wal`)
        items.push({ name: `data/${DB_NAME}-wal`, file: `${dbCopy}-wal` })
      }
    }
    for (const f of [from.snippets, from.encryption]) if (existsSync(f)) items.push({ name: `data/${basename(f)}`, file: f })
    if (a.includeAttachments) for (const f of await listFiles(from.attachments)) items.push({ name: `data/attachments/${f.rel}`, file: f.path })
    // 작아서 기록만 담는 안전 백업에도 넣는다
    const videos = await gatherVideos(a.dataDir, work)
    items.push(...videos.items)

    let total = 0
    for (const i of items) total += (await stat(i.file!)).size
    await ensureSpace(dirname(a.target), total)
    const now = new Date()
    const createdAt = now.toISOString()
    let done = 0
    const step = (p: ProgressFn, msg: string) => (n: number): void => {
      done += n
      p(Math.round((100 * done) / Math.max(1, total)), msg)
    }
    await writeZip(tmp, items, (files) => ({
      name: MANIFEST_NAME,
      data: JSON.stringify({ format: 'snotion-backup', version: VERSION, appVersion: a.appVersion, createdAt, kind: a.kind, includesAttachments: a.includeAttachments, ...(damaged && { damaged }), counts, files } satisfies BackupManifest, null, 2)
    }), step(subProgress(progress, 20, 70), tr('백업 파일 쓰는 중')), a.password === undefined ? undefined : await sealStream(a.password, now))
    await syncFile(tmp)
    // 쓴 파일을 다시 읽어 해시까지 확인한 뒤에만 최종 이름을 준다
    done = 0
    const zip = await ZipReader.open(tmp, a.password)
    try {
      await verifyFiles(zip, await readManifest(zip), null, step(subProgress(progress, 70, 98), tr('백업 파일 검사 중')))
    } finally {
      zip.close()
    }
    const size = (await stat(tmp)).size
    let files = [a.target]
    if (a.splitBytes && size > a.splitBytes) files = await splitFile(tmp, a.target, a.splitBytes)
    else await moveFile(tmp, a.target)
    progress(100, tr('백업 완료 ({formatSize})', { formatSize: formatSize(size) }))
    return { files, size, createdAt, counts, missedVideos: videos.missed }
  } finally {
    // 백신이 잠깐 잡고 있어 지우지 못해도 다 만든 백업을 실패로 알리지 않는다. 남은 작업 폴더는 앱을 켤 때 지운다
    await rm(tmp, { force: true, maxRetries: 5, retryDelay: 100 }).catch(console.error)
    await rm(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }).catch(console.error)
  }
}

export async function readManifest(zip: ZipReader): Promise<BackupManifest> {
  const e = zip.find(MANIFEST_NAME)
  if (!e) throw new Error(tr('DotMemo 백업 파일이 아닙니다.'))
  let m: BackupManifest
  try {
    m = JSON.parse((await zip.read(e)).toString('utf8')) as BackupManifest
  } catch (err) {
    throw new Error(tr('백업 목록을 읽을 수 없습니다. 파일이 손상되었습니다.'), { cause: err })
  }
  if (m.format !== 'snotion-backup' || !Array.isArray(m.files)) throw new Error(tr('백업 목록의 형식이 올바르지 않습니다.'))
  if (m.version > VERSION) throw new Error(tr('더 새로운 버전의 DotMemo에서 만든 백업입니다. 앱을 업데이트한 뒤 다시 시도하세요.'))
  return m
}

/** 목록에 있는 모든 파일의 존재, 크기, 해시를 확인한다. dest를 주면 확인하면서 푼다. */
export async function verifyFiles(zip: ZipReader, m: BackupManifest, dest: string | null, onBytes?: (n: number) => void): Promise<void> {
  if (!m.files.some((f) => f.path === `data/${DB_NAME}`)) throw new Error(tr('백업 파일에 데이터베이스가 없습니다.'))
  await verifyEach(zip, m.files, dest, onBytes)
}
/** 이 파일들만 확인하며 푼다 */
export async function verifyEach(zip: ZipReader, files: BackupManifest['files'], dest: string | null, onBytes?: (n: number) => void): Promise<void> {
  const byName = new Map(zip.entries.map((e) => [e.name, e]))
  if (byName.size !== zip.entries.length) throw new Error(tr('백업 파일에 이름이 같은 항목이 있어 열지 않았습니다.'))
  for (const f of files) {
    const e = byName.get(f.path)
    if (!e || !f.path.startsWith('data/')) throw new Error(tr('백업이 손상되었습니다. 빠진 파일: {path}', { path: f.path }))
    if (e.size !== f.size || (await zip.hash(e, dest ? targetPath(dest, f.path.slice(5)) : undefined, onBytes)) !== f.sha256)
      throw new Error(tr('백업이 손상되었습니다. 내용이 다른 파일: {path}', { path: f.path }))
  }
}

/** 검증하면서 stageDir에 풀고, 그 DB를 현재 스키마로 열 수 있는지까지 확인한다. 현재 데이터는 건드리지 않는다. */
export async function extractBackup(zipPath: string, stageDir: string, progress: ProgressFn = () => {}, password?: string): Promise<BackupManifest> {
  const zip = await ZipReader.open(zipPath, password)
  let m: BackupManifest
  try {
    m = await readManifest(zip)
    await ensureSpace(dirname(stageDir), zip.totalSize)
    mkdirSync(stageDir, { recursive: true })
    let done = 0
    await verifyFiles(zip, m, stageDir, (n) => {
      done += n
      progress(Math.round((95 * done) / Math.max(1, zip.totalSize)), tr('백업 파일 검사 중'))
    })
  } finally {
    zip.close()
  }
  prepareDb(layout(stageDir).db)
  progress(100, tr('백업 파일 검사 완료'))
  return m
}

/** 교체할 DB 파일을 미리 열어 검사하고 스키마를 맞춘다. 끝나면 WAL 없이 파일 하나로 남는다. */
export function prepareDb(path: string): void {
  const db = new Sqlite(path)
  try {
    try {
      db.get('SELECT COUNT(*) AS n FROM sqlite_master')
    } catch (e) {
      throw new Error(tr('데이터베이스 파일을 열 수 없습니다. 손상되었거나 DotMemo 데이터가 아닙니다.'), { cause: e })
    }
    if (!db.hasTable('entries')) throw new Error(tr('DotMemo 데이터베이스가 아닙니다.'))
    if (readV5Version(db) > V5_SCHEMA) throw new Error(tr('더 새로운 버전의 DotMemo에서 만든 데이터입니다. 앱을 업데이트한 뒤 다시 시도하세요.'))
    const bad = integrityProblems(db)
    if (bad.data.length) throw new Error(tr('데이터베이스가 손상되어 있습니다. ({data})', { data: bad.data[0]! }))
    applyPragmas(db)
    migrate(db)
    if (bad.fts.length) db.exec("INSERT INTO entries_fts(entries_fts) VALUES('rebuild')")
    db.exec('PRAGMA wal_checkpoint(TRUNCATE); PRAGMA journal_mode = DELETE;')
  } finally {
    db.close()
  }
}
