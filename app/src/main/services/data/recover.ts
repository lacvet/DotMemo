/** 백업 파일을 들여다보는 도구와, DB를 열 수 없을 때 쓸 백업을 찾아 되돌리는 일. 앱의 DB 연결을 쓰지 않는다 */
import { existsSync, mkdirSync, readdirSync, renameSync, statSync } from 'node:fs'
import { rm } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import type { BackupPreview } from '../../../shared/types'
import { Sqlite } from '../../db/sqlite'
import { MANIFEST_NAME, prepareDb, readManifest, tableCounts, verifyEach, verifyFiles } from './backup'
import { DB_NAME, ensureSpace, layout, listFiles, makeWorkDir, type ProgressFn, stamp } from './files'
import { sealedHeader } from './seal'
import { copyDb, inspectSource } from './source'
import { isSplitPath, joinParts } from './split'
import { renameRetry } from './swap'
import { addVideos, isVideo, videosDir } from './videos'
import { targetPath, ZipReader } from './zip'
import { tr } from '../../../shared/i18n'

/** 파일명의 yyyyMMdd_HHmmss. 복사하면 수정 시각이 바뀌므로 파일명을 먼저 믿는다. */
export function timeOf(name: string): number | null {
  const m = /(\d{4})(\d{2})(\d{2})_(\d{2})(\d{2})(\d{2})/.exec(name)
  return m ? new Date(+m[1]!, +m[2]! - 1, +m[3]!, +m[4]!, +m[5]!, +m[6]!).getTime() : null
}
/** 자동 백업 폴더 안에 컴퓨터마다 두는 하위 폴더: 이름_식별자 여섯 자 */
export const COMPUTER_DIR = /^(.+)_[0-9a-f]{6}$/

export async function openZip(path: string, work: string, password?: string): Promise<ZipReader> {
  if (!isSplitPath(path)) return ZipReader.open(path, password)
  const zip = join(work, 'joined.zip')
  await joinParts(path, zip, () => {})
  return ZipReader.open(zip, password)
}
function dbCounts(path: string): Record<string, number> {
  prepareDb(path)
  const db = new Sqlite(path, { readOnly: true })
  try {
    return tableCounts(db)
  } finally {
    db.close()
  }
}

/** 백업에 든 기록 수. 복원하기 전에 보여 준다 */
export async function previewBackup(a: { path: string; work: string; password?: string }): Promise<BackupPreview['backup']> {
  if (!/\.db$/i.test(a.path)) {
    const zip = await openZip(a.path, a.work, a.password)
    try {
      if (zip.find(MANIFEST_NAME)) {
        const m = await readManifest(zip)
        const videos = m.files.filter((f) => isVideo(f.path)).length
        return { entries: m.counts['entries'] ?? 0, attachments: m.files.filter((f) => f.path.startsWith('data/attachments/')).length, includesAttachments: m.includesAttachments, merges: false, ...(videos && { videos }) }
      }
    } finally {
      zip.close()
    }
  }
  const s = await inspectSource(a.path, a.work, a.password)
  if (!s) throw new Error(tr('DotMemo 백업 파일이 아닙니다.'))
  return { entries: s.entries, attachments: s.attachments, includesAttachments: s.kind !== 'database-file', merges: s.kind !== 'database-file' }
}

/** 백업을 끝까지 읽어 본다. 문제가 있으면 이유를 던진다 */
export async function checkBackup(a: { path: string; work: string; password?: string }, progress: ProgressFn = () => {}): Promise<void> {
  if (/\.db$/i.test(a.path)) {
    const copy = join(a.work, 'check.db')
    await copyDb(a.path, copy)
    prepareDb(copy)
    return
  }
  const zip = await openZip(a.path, a.work, a.password)
  try {
    let done = 0
    const onBytes = (n: number): void => {
      done += n
      progress(Math.round((100 * done) / Math.max(1, zip.totalSize)), tr('백업 파일 검사 중'))
    }
    if (!zip.find(MANIFEST_NAME)) {
      for (const e of zip.entries) await zip.hash(e, undefined, onBytes)
      return
    }
    const m = await readManifest(zip)
    if (m.damaged) throw new Error(tr('데이터베이스가 손상된 상태를 그대로 보관한 백업이라 복원할 수 없습니다.'))
    await verifyFiles(zip, m, null, onBytes)
  } finally {
    zip.close()
  }
}

/** 파일이 없는 첨부. 첨부가 빠진 백업을 복원한 뒤 알린다 */
export function missingAttachments(a: { dataDir: string }, resolvePath: (ref: string, entryId: string) => string | null): { count: number; titles: string[] } {
  const db = new Sqlite(layout(a.dataDir).db, { readOnly: true })
  try {
    const rows = db.all('SELECT a.file_path, a.entry_id, e.title FROM attachments a JOIN entries e ON e.id = a.entry_id').filter((r) => !resolvePath(r['file_path'], r['entry_id']))
    return { count: rows.length, titles: [...new Set(rows.map((r) => String(r['title'] || tr('제목 없음'))))] }
  } finally {
    db.close()
  }
}

// ── DB를 열 수 없을 때 ──
export interface Rescue {
  path: string
  createdAt: string
  entries: number
}
const names = (dir: string): string[] => {
  try {
    return readdirSync(dir)
  } catch {
    return []
  }
}
/** 백업이 있을 만한 폴더 */
function backupDirs(dataDir: string, extra: string[]): string[] {
  const roots = [...new Set([join(dataDir, 'AutoBackups'), ...extra])]
  return [...roots, ...roots.flatMap((r) => names(r).filter((n) => COMPUTER_DIR.test(n) || /^(Safety|Sync|Migration)$/.test(n)).map((n) => join(r, n))), join(dataDir, 'backups')]
}
/** 백업이 있을 만한 곳의 파일. 최신 순이며, 복원 직전에 남긴 것은 사용자가 버리기로 한 상태라 맨 뒤에 둔다 */
export function rescueFiles(dataDir: string, extra: string[] = []): { path: string; time: number }[] {
  const found = new Map<string, { path: string; time: number; late: boolean }>()
  for (const dir of backupDirs(dataDir, extra))
    for (const n of names(dir)) {
      if (!/^(AutoBackup_|Safety_|PreRestore_|SNotion_Backup_).*\.zip$/i.test(n) && !/\.db$/i.test(n)) continue
      const path = join(dir, n)
      const s = statSync(path, { throwIfNoEntry: false })
      if (s?.isFile() && s.size) found.set(path, { path, time: (!n.startsWith('pre_v5_') && timeOf(n)) || s.mtimeMs, late: n.startsWith('PreRestore_') })
    }
  return [...found.values()].sort((a, b) => Number(a.late) - Number(b.late) || b.time - a.time)
}

/** 사용자가 직접 만든 백업. 암호를 건 것은 앱이 스스로 열 수 없으므로 있는 곳만 알린다. 최신 순 */
export async function manualBackups(dataDir: string, extra: string[] = []): Promise<{ path: string; createdAt: string; sealed: boolean }[]> {
  const out: { path: string; createdAt: string; sealed: boolean }[] = []
  for (const dir of new Set([dataDir, ...backupDirs(dataDir, extra)]))
    for (const n of names(dir)) {
      if (!/\.snbackup(\.part001)?$/i.test(n) && !/^SNotion_Backup_.*\.zip(\.part001)?$/i.test(n)) continue
      const path = join(dir, n)
      const s = statSync(path, { throwIfNoEntry: false })
      if (!s?.isFile() || !s.size) continue
      // 조각이 모자라거나 덜 복사된 파일은 백업 창에서 이유를 알린다
      const head = await sealedHeader(path).catch(() => null)
      out.push({ path, createdAt: head?.createdAt ?? new Date(timeOf(n) ?? s.mtimeMs).toISOString(), sealed: !!head })
    }
  return out.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

/** 최근 것부터 실제로 읽어 보고, 쓸 수 있는 첫 백업을 돌려준다. 기록이 하나도 없는 백업은 다른 것이 없을 때만 고른다 */
export async function findRescue(a: { dataDir: string; extra: string[]; skip: string[] }): Promise<Rescue | null> {
  let empty: Rescue | null = null
  const work = await makeWorkDir(a.dataDir)
  try {
    for (const f of rescueFiles(a.dataDir, a.extra)) {
      if (a.skip.includes(f.path)) continue
      const r = await readRescue(f.path, work).catch(() => null)
      if (!r) continue
      const hit = { path: f.path, createdAt: r.createdAt ?? new Date(f.time).toISOString(), entries: r.entries }
      if (hit.entries) return hit
      empty ??= hit
    }
    return empty
  } finally {
    await rm(work, { recursive: true, force: true }).catch(() => {})
  }
}
/** 첨부까지 모두 읽으면 오래 걸리므로 데이터베이스만 확인한다 */
async function readRescue(path: string, work: string): Promise<{ createdAt: string | null; entries: number }> {
  if (/\.db$/i.test(path)) {
    const copy = join(work, 'rescue.db')
    await copyDb(path, copy)
    return { createdAt: null, entries: dbCounts(copy)['entries'] ?? 0 }
  }
  const zip = await ZipReader.open(path)
  try {
    const m = await readManifest(zip)
    if (m.damaged) throw new Error(tr('손상된 상태를 보관한 백업입니다.'))
    await verifyFiles(zip, { ...m, files: m.files.filter((f) => f.path === `data/${DB_NAME}`) }, null)
    return { createdAt: m.createdAt, entries: m.counts['entries'] ?? 0 }
  } finally {
    zip.close()
  }
}

const DB_FILES = [DB_NAME, `${DB_NAME}-wal`, `${DB_NAME}-shm`, `${DB_NAME}-journal`]
/** 열 수 없는 DB 파일을 지우지 않고 AutoBackups/Damaged_날짜로 옮긴다. 옮긴 폴더, 옮길 것이 없으면 null */
export function setAside(dataDir: string, now = new Date()): string | null {
  const files = DB_FILES.filter((n) => existsSync(join(dataDir, n)))
  if (!files.some((n) => statSync(join(dataDir, n)).size)) return null
  let dir = join(dataDir, 'AutoBackups', `Damaged_${stamp(now)}`)
  while (existsSync(dir)) dir += '_1'
  mkdirSync(dir, { recursive: true })
  const moved: string[] = []
  try {
    for (const n of files) {
      renameRetry(join(dataDir, n), join(dir, n))
      moved.push(n)
    }
  } catch (e) {
    for (const n of moved) renameRetry(join(dir, n), join(dataDir, n))
    throw e
  }
  return dir
}

/**
 * 백업의 DB로 다시 시작할 수 있게 한다. 앱이 DB를 열기 전에만 부른다.
 * 동영상 프로젝트도 더한다. 지금 있는 것은 고치지 않는다.
 * 첨부는 앱이 덮어쓰지 않으므로 지금 것을 그대로 두고 없는 파일만 백업에서 채운다. 잠금 비밀번호는 건드리지 않는다.
 */
export async function rescue(a: { dataDir: string; path: string }): Promise<{ aside: string | null }> {
  const to = layout(a.dataDir)
  const work = await makeWorkDir(a.dataDir)
  try {
    const stage = layout(join(work, 'stage'))
    mkdirSync(stage.dir, { recursive: true })
    if (/\.db$/i.test(a.path)) await copyDb(a.path, stage.db)
    else {
      const zip = await ZipReader.open(a.path)
      try {
        const m = await readManifest(zip)
        const have = new Set((await listFiles(to.attachments)).map((f) => f.rel.normalize('NFC')))
        const files = m.files.filter((f) => {
          if (f.path === `data/${DB_NAME}`) return true
          if (f.path === 'data/snippets.json') return !existsSync(to.snippets)
          return f.path.startsWith('data/attachments/') && !have.has(f.path.slice('data/attachments/'.length).normalize('NFC'))
        })
        await ensureSpace(a.dataDir, files.reduce((n, f) => n + f.size, 0))
        await verifyFiles(zip, { ...m, files }, stage.dir)
        // 동영상 프로젝트를 읽지 못해도 기록은 되살린다
        for (const f of m.files.filter((x) => isVideo(x.path)))
          await verifyEach(zip, [f], stage.dir).catch(async (e: unknown) => {
            console.error('백업의 동영상 프로젝트를 읽지 못했습니다', e)
            await rm(targetPath(stage.dir, f.path.slice('data/'.length)), { force: true })
          })
      } finally {
        zip.close()
      }
    }
    prepareDb(stage.db)
    for (const f of await listFiles(stage.attachments)) {
      const dest = targetPath(to.attachments, f.rel)
      if (existsSync(dest)) continue
      mkdirSync(dirname(dest), { recursive: true })
      renameSync(f.path, dest)
    }
    if (existsSync(stage.snippets)) renameSync(stage.snippets, to.snippets)
    const aside = setAside(a.dataDir)
    // 0바이트짜리는 옮기지 않았으므로 자리를 비운다
    for (const n of DB_FILES) await rm(join(a.dataDir, n), { force: true })
    try {
      renameRetry(stage.db, to.db)
    } catch (e) {
      if (aside) for (const n of names(aside)) renameRetry(join(aside, n), join(a.dataDir, n))
      throw e
    }
    await addVideos(videosDir(stage.dir), a.dataDir)
    return { aside: aside && basename(aside) }
  } finally {
    await rm(work, { recursive: true, force: true }).catch(() => {})
  }
}
