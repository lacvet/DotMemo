/**
 * 가져올 원본(데이터 폴더, DB 파일, ZIP, 분할 ZIP)을 알아보고, 작업 폴더에 읽기용 사본을 만든다.
 * 원본에는 아무것도 쓰지 않는다. SQLite는 읽기만 해도 -shm 파일을 만들 수 있으므로 DB는 반드시 복사해서 연다.
 */
import { constants, existsSync, mkdirSync, readFileSync, statSync } from 'node:fs'
import { copyFile, open, rm, stat } from 'node:fs/promises'
import { basename, dirname, isAbsolute, join } from 'node:path'
import type { LegacySource } from '../../../shared/types'
import type { AppContext } from '../../context'
import { applyPragmas, } from '../../db/migrate'
import { Sqlite } from '../../db/sqlite'
import { AttachmentRepo, mimeOf } from '../../repos/attachments'
import { indexBlocks } from '../../repos/blocks'
import { syncTasks } from '../../repos/tasks'
import { extractBackup, MANIFEST_NAME, prepareDb, readManifest } from './backup'
import { DB_NAME, ensureSpace, layout, listFiles, type ProgressFn, sameFileStamp, stableId, subProgress } from './files'
import { isLegacyZip, legacyZipToDb, readLegacyMeta } from './legacy-zip'
import { sealedHeader } from './seal'
import { isSplitPath, joinParts } from './split'
import { videosDir } from './videos'
import { targetPath, ZipReader } from './zip'
import { tr } from '../../../shared/i18n'

type Located =
  | { type: 'folder'; path: string; dir: string; configured: string | null }
  | { type: 'db'; path: string; attachments: string | null }
  | { type: 'zip'; path: string }

async function sniff(path: string): Promise<'zip' | 'db' | null> {
  const f = await open(path, 'r')
  try {
    const b = Buffer.alloc(16)
    await f.read(b, 0, 16, 0)
    if (b.toString('latin1').startsWith('SQLite format 3\u0000')) return 'db'
    return b.readUInt32LE(0) === 0x04034b50 || b.readUInt32LE(0) === 0x06054b50 ? 'zip' : null
  } finally {
    await f.close()
  }
}

/** datapath.config의 CustomDataDir 원문. 이 컴퓨터에 없는 경로일 수도 있다. */
export function customDirOf(folder: string): string | null {
  try {
    const cfg = JSON.parse(readFileSync(join(folder, 'datapath.config'), 'utf8').replace(/^\uFEFF/, '')) as { CustomDataDir?: string }
    return cfg.CustomDataDir || null
  } catch {
    return null
  }
}

export async function locate(path: string): Promise<Located | null> {
  if (isSplitPath(path)) return { type: 'zip', path }
  if (!existsSync(path)) return null
  if (statSync(path).isDirectory()) {
    for (const dir of [path, join(path, 'SNotion')]) {
      // 구버전 앱은 사용자 지정 폴더가 있으면 그쪽을 쓴다. 기본 폴더에는 옮기기 전의 옛 DB가 남아 있을 수 있다.
      const custom = customDirOf(dir)
      if (custom && isAbsolute(custom) && existsSync(join(custom, DB_NAME))) return { type: 'folder', path: custom, dir: custom, configured: null }
      if (existsSync(join(dir, DB_NAME))) return { type: 'folder', path: dir, dir, configured: custom }
    }
    return null
  }
  const kind = (await sealedHeader(path)) ? 'zip' : await sniff(path)
  if (kind === 'zip') return { type: 'zip', path }
  if (kind !== 'db') return null
  // 구버전의 backups/*.db, v5의 AutoBackups/Migration/*.db는 첨부가 상위 데이터 폴더에 있다
  const here = dirname(path)
  const near = [here, ...(/^(backups|autobackups)$/i.test(basename(here)) ? [dirname(here)] : []), ...(/^migration$/i.test(basename(here)) ? [dirname(dirname(here))] : [])]
  return { type: 'db', path, attachments: near.map((d) => join(d, 'attachments')).find((d) => existsSync(d)) ?? null }
}

/** 실행 중인 구버전 앱이 쓰는 도중의 사본을 잡지 않도록, 복사 전후로 파일이 바뀌지 않았는지 확인한다 */
export async function copyDb(source: string, dest: string): Promise<void> {
  const files = [source, `${source}-wal`, `${source}-journal`]
  const stamps = async (): Promise<(Awaited<ReturnType<typeof stat>> | null)[]> => Promise.all(files.map((f) => stat(f).catch(() => null)))
  for (let i = 0; i < 5; i++) {
    const before = await stamps()
    await ensureSpace(dirname(dest), before.reduce((n, s) => n + Number(s?.size ?? 0), 0))
    for (const [k, f] of files.entries()) {
      const to = dest + f.slice(source.length)
      await rm(to, { force: true })
      if (before[k]) await copyFile(f, to, constants.COPYFILE_FICLONE)
    }
    const after = await stamps()
    if (before.every((b, k) => (b && after[k] ? sameFileStamp(b as never, after[k] as never) : !b && !after[k]))) return
    await new Promise((r) => setTimeout(r, 400))
  }
  throw new Error(tr('원본 데이터가 계속 바뀌고 있습니다. S-Notion(예전 이름)을 완전히 종료한 뒤 다시 시도하세요.'))
}

export interface StagedSource {
  origin: 'legacy-zip' | 'db' | 'v5-backup'
  db: string
  /** 첨부 폴더. 원본 폴더를 가리킬 수 있으므로 읽기만 한다. */
  attachments: string | null
  snippets: string | null
  encryption: string | null
  /** 동영상 프로젝트가 든 폴더. 읽기만 한다 */
  videos: string | null
  /** 원본에 실제로 있던 템플릿 id. 스키마를 맞출 때 추가된 기본 템플릿과 구분한다. null이면 모두 원본의 것 */
  templateIds: string[] | null
  warnings: string[]
}

const orNull = (p: string): string | null => (existsSync(p) ? p : null)

/** 읽을 수 있는 사본을 work 폴더에 준비한다 */
export async function stageSource(path: string, work: string, progress: ProgressFn = () => {}, password?: string): Promise<StagedSource | null> {
  const loc = await locate(path)
  if (!loc) return null
  const db = join(work, 'source.db')
  if (loc.type !== 'zip') {
    progress(5, tr('원본 데이터베이스 복사 중'))
    await copyDb(loc.type === 'folder' ? layout(loc.dir).db : loc.path, db)
    const from = loc.type === 'folder' ? layout(loc.dir) : null
    const warnings: string[] = []
    if (loc.type === 'folder' && loc.configured) warnings.push(tr('이 폴더에는 데이터 위치가 다른 곳({configured})으로 지정되어 있습니다. 그곳의 데이터가 더 최신일 수 있으니 확인하세요.', { configured: loc.configured }))
    const s: StagedSource = {
      origin: 'db', db, attachments: from ? orNull(from.attachments) : loc.type === 'db' ? loc.attachments : null,
      snippets: from && orNull(from.snippets), encryption: from && orNull(from.encryption), videos: from && orNull(videosDir(from.dir)), templateIds: templatesIn(db), warnings
    }
    finishDb(s, progress)
    return s
  }

  let zipPath = loc.path
  if (isSplitPath(zipPath)) {
    zipPath = join(work, 'joined.zip')
    await joinParts(loc.path, zipPath, subProgress(progress, 0, 20))
  }
  const zip = await ZipReader.open(zipPath, password)
  try {
    if (zip.find(MANIFEST_NAME)) {
      const dir = join(work, 'v5')
      const m = await extractBackup(zipPath, dir, subProgress(progress, 20, 90), password)
      const l = layout(dir)
      return { origin: 'v5-backup', db: l.db, attachments: orNull(l.attachments), snippets: orNull(l.snippets), encryption: orNull(l.encryption), videos: orNull(videosDir(dir)), templateIds: null, warnings: m.includesAttachments ? [] : [tr('이 백업에는 첨부 파일이 들어 있지 않습니다.')] }
    }
    await ensureSpace(work, zip.totalSize)
    const files = join(work, 'files')
    // 데이터 폴더를 탐색기로 통째로 압축한 ZIP
    const inner = zip.entries.filter((e) => basename(e.name).toLowerCase() === DB_NAME).sort((a, b) => a.name.length - b.name.length)[0]
    if (inner) {
      const prefix = inner.name.slice(0, -DB_NAME.length)
      const wanted = zip.entries.filter((e) => e.name.startsWith(prefix) && /^(snotion\.db(-wal|-journal)?|snippets\.json|encryption\.dat|attachments\/.+|media\/video\/[^/]+\/(project|copy-\d+)\.json)$/i.test(e.name.slice(prefix.length)))
      for (const [i, e] of wanted.entries()) {
        progress(20 + Math.round((60 * i) / wanted.length), tr('ZIP 푸는 중'))
        await zip.hash(e, targetPath(files, e.name.slice(prefix.length)))
      }
      return await stageSource(files, work, subProgress(progress, 80, 100))
    }
    if (!isLegacyZip(zip)) return null
    const warnings = await legacyZipToDb(zip, db, (i, n) => progress(20 + Math.round((50 * i) / Math.max(1, n)), tr('기록 읽는 중 {i}/{n}', { i, n })))
    mkdirSync(join(files, 'attachments'), { recursive: true })
    const atts = zip.entries.filter((e) => /^attachments\/[^/]+\/.+/i.test(e.name))
    for (const [i, e] of atts.entries()) {
      progress(70 + Math.round((20 * i) / atts.length), tr('첨부 푸는 중'))
      await zip.hash(e, targetPath(files, e.name))
    }
    const s: StagedSource = { origin: 'legacy-zip', db, attachments: join(files, 'attachments'), snippets: null, encryption: null, videos: null, templateIds: null, warnings }
    await registerFiles(s)
    finishDb(s, progress)
    return s
  } finally {
    zip.close()
  }
}

function templatesIn(path: string): string[] {
  const db = new Sqlite(path)
  try {
    return db.hasTable('templates') ? db.all<{ id: string }>('SELECT id FROM templates').map((r) => r.id) : []
  } catch {
    return [] // 손상된 DB는 뒤이은 prepareDb가 알맞은 문구로 알린다
  } finally {
    db.close()
  }
}

/** 스키마를 맞추고, 본문에서 계산하는 표(할 일·블록)를 미리 채워 실제 DB를 잠그는 시간을 줄인다 */
function finishDb(s: StagedSource, progress: ProgressFn): void {
  prepareDb(s.db)
  progress(92, tr('본문 색인 중'))
  const db = new Sqlite(s.db)
  try {
    db.exec('PRAGMA synchronous = OFF')
    db.tx(() => {
      for (const r of db.all<{ id: string }>('SELECT id FROM entries')) {
        const content = db.get<{ content: string }>('SELECT content FROM entries WHERE id = ?', [r.id])!.content
        syncTasks(db, r.id, content)
        indexBlocks(db, r.id, content)
      }
    })
  } finally {
    db.close()
  }
}

/** 첨부 파일은 있는데 DB 행이 없는 경우(ZIP 백업, 구버전 ZIP 복원 결과) 목록에 보이도록 행을 만든다 */
export async function registerFiles(s: { db: string; attachments: string | null }): Promise<number> {
  if (!s.attachments) return 0
  const files = await listFiles(s.attachments)
  const db = new Sqlite(s.db)
  try {
    applyPragmas(db)
    const repo = resolver(s.attachments)
    const known = new Set(db.all('SELECT entry_id, file_path FROM attachments').map((r) => repo.resolvePath(r['file_path'], r['entry_id'])).filter(Boolean))
    const ids = new Set(db.all('SELECT id FROM entries').map((r) => r['id']))
    let n = 0
    db.tx(() => {
      for (const f of files) {
        const [entryId, ...rest] = f.rel.split('/')
        if (!rest.length || !ids.has(entryId) || known.has(f.path)) continue
        n += db.run('INSERT OR IGNORE INTO attachments (id,entry_id,file_name,file_path,mime_type,file_size) VALUES (?,?,?,?,?,?)', [stableId('attachment', f.rel), entryId!, basename(f.path), f.rel, mimeOf(f.path), f.size])
      }
    })
    return n
  } finally {
    db.close()
  }
}

/** 저장소의 경로 해석 규칙(Windows 절대 경로, NFC/NFD 차이)을 임의의 첨부 폴더에 적용한다 */
export const resolver = (attachments: string): AttachmentRepo => new AttachmentRepo({ paths: { attachments } } as unknown as AppContext)

export async function inspectSource(path: string, work: string, password?: string): Promise<LegacySource | null> {
  const loc = await locate(path)
  if (!loc) return null
  if (loc.type !== 'zip') {
    const db = join(work, 'inspect.db')
    await copyDb(loc.type === 'folder' ? layout(loc.dir).db : loc.path, db)
    const c = countDb(db)
    if (!c) return null
    return { kind: loc.type === 'folder' ? 'data-folder' : 'database-file', path: loc.path, ...c, hasLock: loc.type === 'folder' && existsSync(layout(loc.dir).encryption) }
  }
  let zipPath = loc.path
  if (isSplitPath(zipPath)) {
    zipPath = join(work, 'joined.zip')
    await joinParts(loc.path, zipPath, () => {})
  }
  const zip = await ZipReader.open(zipPath, password)
  try {
    const base = { kind: 'backup-zip' as const, path: loc.path }
    if (zip.find(MANIFEST_NAME)) {
      const m = await readManifest(zip)
      return { ...base, entries: m.counts['entries'] ?? 0, projects: m.counts['projects'] ?? 0, tags: m.counts['tags'] ?? 0, attachments: m.files.filter((f) => f.path.startsWith('data/attachments/')).length, hasLock: m.files.some((f) => f.path === 'data/encryption.dat'), lastUpdatedAt: m.createdAt }
    }
    if (zip.entries.some((e) => basename(e.name).toLowerCase() === DB_NAME)) {
      const s = await stageSource(zipPath, work)
      const c = s && countDb(s.db)
      return c ? { ...base, ...c, hasLock: !!s.encryption } : null
    }
    if (!isLegacyZip(zip)) return null
    const meta = await readLegacyMeta(zip)
    return {
      ...base, entries: zip.entries.filter((e) => /^projects\/.+\.md$/i.test(e.name)).length, projects: meta.projects.length, tags: meta.tags.length,
      attachments: zip.entries.filter((e) => /^attachments\/[^/]+\/.+/i.test(e.name)).length, hasLock: false, lastUpdatedAt: meta.exportedAt
    }
  } finally {
    zip.close()
  }
}

function countDb(path: string): Pick<LegacySource, 'entries' | 'projects' | 'tags' | 'attachments' | 'lastUpdatedAt'> | null {
  const db = new Sqlite(path)
  try {
    if (!db.hasTable('entries')) return null
    const n = (t: string): number => (db.hasTable(t) ? db.get<{ n: number }>(`SELECT COUNT(*) AS n FROM ${t}`)!.n : 0)
    return { entries: n('entries'), projects: n('projects'), tags: n('tags'), attachments: n('attachments'), lastUpdatedAt: db.get<{ m: string | null }>('SELECT MAX(updated_at) AS m FROM entries')!.m }
  } catch (e) {
    throw new Error(tr('데이터베이스를 읽을 수 없습니다. 파일이 손상되었을 수 있습니다.'), { cause: e })
  } finally {
    db.close()
  }
}

export { seedTemplates } from '../../db/seeds'
