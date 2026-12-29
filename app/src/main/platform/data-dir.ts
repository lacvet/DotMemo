/**
 * 데이터 폴더 변경: 복사 → 검증 → 전환. Electron에 의존하지 않는다.
 * 대상 폴더 안의 임시 폴더에 모두 복사하고 검증이 끝난 뒤에만 제자리로 옮긴다.
 * 실패하면 임시 폴더만 지우므로 원래 폴더와 대상 폴더의 기존 파일은 그대로다.
 */
import { constants } from 'node:fs'
import { copyFile, lstat, mkdir, readdir, realpath, rm, rmdir, stat, statfs, writeFile } from 'node:fs/promises'
import { basename, dirname, isAbsolute, join, relative, resolve } from 'node:path'
import { backup, DatabaseSync } from 'node:sqlite'
import { isInside, type DataPaths } from '../db/paths'
import { moveFile } from '../services/data/files'
import { EXISTING_DATA, SHARED_FOLDER, type DataDirMode, type ExistingData } from './info'
import { sharedFolder } from './shared-folder'
import { tr } from '../../shared/i18n'

const DB = 'snotion.db'
/** 옮기지 않는 최상위 항목: DB는 따로 복사하고, 설정 파일과 Chromium 프로필, 그림 편집의 이어 하기 파일, 첨부에서 뽑은 글은 위치가 고정이다 */
const SKIP = /^(snotion\.db(-wal|-shm|-journal)?|\.snotion-in-use\.json(\.tmp)?|datapath\.config|\.profile|\.DS_Store|Thumbs\.db|\.snotion-move-.*|Replaced_.*|PictureDrafts|SearchText)$/i
/** 대상 폴더에서 DotMemo가 쓰는 이름. 교체할 때 함께 치운다 */
const OWNED = [DB, `${DB}-wal`, `${DB}-shm`, 'attachments', 'AttachmentTrash', 'ImageLayers', 'media', 'snippets.json', 'encryption.dat', 'AutoBackups', 'backups']
const COUNTED = ['entries', 'projects', 'tags', 'attachments', 'snapshots', 'templates']

const exists = (p: string): Promise<boolean> => lstat(p).then(() => true, () => false)
/** 심볼릭 링크를 푼 경로. 아직 없는 폴더는 존재하는 상위 폴더까지만 푼다 */
async function real(p: string): Promise<string> {
  const abs = resolve(p)
  return realpath(abs).catch(async () => (dirname(abs) === abs ? abs : join(await real(dirname(abs)), basename(abs))))
}

export interface MoveRequest {
  paths: DataPaths
  /** 사용자가 고른 폴더. 기본 폴더로 되돌릴 때는 paths.defaultDir */
  picked: string
  mode?: DataDirMode
  /** 동기화·네트워크 폴더인 것을 알고도 쓰기로 했다 */
  allowShared?: boolean
  /** DB를 닫은 상태에서 fn을 실행한다 */
  withClosedDb<R>(fn: () => Promise<R>): Promise<R>
  /** DB를 복사하기 직전에 편집 중인 내용을 저장한다 */
  flush(): Promise<void>
  progress?(percent: number, message: string): void
  now?: Date
  /** 시험용: 동기화 폴더 판정을 바꾼다 */
  shared?(dir: string): Promise<string | null>
  /** 시험용: 복사 실패를 흉내 낸다 */
  copy?(from: string, to: string): Promise<void>
}

/** 고른 폴더에 다른 파일이 섞여 있으면 그 안에 SNotion 폴더를 만든다 */
async function resolveTarget(paths: DataPaths, picked: string): Promise<string> {
  if (!isAbsolute(picked)) throw new Error(tr('폴더 경로가 올바르지 않습니다.'))
  const dir = resolve(picked)
  if ((await real(dir)) === (await real(paths.defaultDir))) return paths.defaultDir
  if (!(await exists(dir)) || (await exists(join(dir, DB)))) return dir
  const others = (await readdir(dir)).filter((n) => !/^(\.DS_Store|Thumbs\.db|desktop\.ini|\.localized)$/i.test(n))
  return others.length && basename(dir) !== 'SNotion' ? join(dir, 'SNotion') : dir
}

/** 폴더에 DotMemo 데이터가 있으면 요약을, 없으면 null */
export async function inspectData(dir: string): Promise<ExistingData | null> {
  const file = join(dir, DB)
  if (!(await exists(file))) return null
  const db = new DatabaseSync(file, { readOnly: true })
  try {
    const has = db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='entries'").get()
    if (!has) return { dir, entries: 0, updatedAt: null }
    const r = db.prepare('SELECT COUNT(*) AS n, MAX(updated_at) AS at FROM entries').get()!
    return { dir, entries: Number(r['n']), updatedAt: (r['at'] as string | null) ?? null }
  } finally {
    db.close()
  }
}

type Files = Map<string, { size: number; mtime: number }>
async function listFiles(root: string): Promise<Files> {
  const out: Files = new Map()
  const walk = async (dir: string): Promise<void> => {
    for (const e of await readdir(dir, { withFileTypes: true })) {
      if (dir === root && SKIP.test(e.name)) continue
      const p = join(dir, e.name)
      if (e.isDirectory()) await walk(p)
      else if (e.isFile()) {
        const s = await stat(p)
        out.set(relative(root, p), { size: s.size, mtime: s.mtimeMs })
      }
    }
  }
  await walk(root)
  return out
}

function counts(file: string, readOnly = true): string {
  const db = new DatabaseSync(file, { readOnly })
  try {
    const ok = Object.values(db.prepare('PRAGMA quick_check').get() ?? {})[0]
    if (ok !== 'ok') throw new Error(tr('복사한 데이터베이스가 손상되었습니다.'))
    return COUNTED.map((t) => `${t}:${db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(t) ? String(db.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get()!['n']) : '-'}`).join(' ')
  } finally {
    db.close()
  }
}

export async function changeDataDir(r: MoveRequest): Promise<string> {
  const { paths } = r
  const from = paths.dataDir
  const dir = await resolveTarget(paths, r.picked)
  if ((await real(dir)) === (await real(from))) throw new Error(tr('이미 사용 중인 폴더입니다.'))
  if (isInside(await real(from), await real(dir))) throw new Error(tr('지금 쓰는 데이터 폴더 안으로는 옮길 수 없습니다. 다른 폴더를 고르세요.'))

  const shared = r.allowShared || dir === paths.defaultDir ? null : await (r.shared ?? sharedFolder)(dir)
  if (shared) throw new Error(SHARED_FOLDER + JSON.stringify({ dir, service: shared }))

  const existing = await inspectData(dir).catch(() => {
    throw new Error(tr('고른 폴더의 snotion.db를 읽을 수 없습니다. 다른 폴더를 고르세요.'))
  })
  if (existing && !r.mode) throw new Error(EXISTING_DATA + JSON.stringify(existing))

  /** 전환한 뒤에는 새 폴더가 실제 데이터다. 그 뒤의 실패로 새 폴더를 지우면 안 된다 */
  let committed = false
  const switchTo = (): void => {
    if (dir === paths.defaultDir) paths.clearCustom()
    else paths.writeCustom(dir)
    committed = true
  }
  if (existing && r.mode === 'use') {
    counts(join(dir, DB))
    await r.flush()
    switchTo()
    return dir
  }

  const created = !(await exists(dir))
  const stamp = (r.now ?? new Date()).toISOString().replace(/[-:]/g, '').replace('T', '_').slice(0, 15)
  const stage = join(dir, `.snotion-move-${stamp}`)
  try {
    await mkdir(stage, { recursive: true })
    await writeFile(join(stage, '.write-test'), 'ok')
    await rm(join(stage, '.write-test'))
  } catch (e) {
    if (created) await rm(dir, { recursive: true, force: true })
    throw new Error(tr('고른 폴더에 쓸 수 없습니다. 권한을 확인하거나 다른 폴더를 고르세요. ({code})', { code: (e as NodeJS.ErrnoException).code ?? String(e) }))
  }

  const copyOne = r.copy ?? ((a: string, b: string) => copyFile(a, b, constants.COPYFILE_FICLONE))
  const copyInto = async (files: Files, names: string[], report?: (bytes: number) => void): Promise<void> => {
    for (const rel of names) {
      const to = join(stage, rel)
      await mkdir(dirname(to), { recursive: true })
      await copyOne(join(from, rel), to)
      report?.(files.get(rel)!.size)
    }
  }

  try {
    const first = await listFiles(from)
    const total = [...first.values()].reduce((n, f) => n + f.size, 0) + (await stat(paths.db)).size
    const fs = await statfs(stage)
    const free = fs.bavail * fs.bsize
    if (free < total * 1.05) throw new Error(tr('고른 폴더의 남은 공간이 부족합니다. {n}MB가 필요합니다.', { n: Math.ceil(total / 1048576) }))

    let done = 0
    r.progress?.(0, tr('파일을 복사하는 중'))
    await copyInto(first, [...first.keys()], (n) => {
      done += n
      r.progress?.(Math.min(90, Math.round((done / Math.max(1, total)) * 90)), tr('파일을 복사하는 중'))
    })

    await r.flush()
    await r.withClosedDb(async () => {
      // 복사하는 동안 바뀐 파일만 다시 맞춘다
      const last = await listFiles(from)
      await copyInto(last, [...last].filter(([rel, f]) => { const p = first.get(rel); return !p || p.size !== f.size || p.mtime !== f.mtime }).map(([rel]) => rel))
      for (const rel of first.keys()) if (!last.has(rel)) await rm(join(stage, rel), { force: true })

      const src = new DatabaseSync(paths.db, { readOnly: true })
      try {
        await backup(src, join(stage, DB))
      } finally {
        src.close()
      }

      r.progress?.(92, tr('복사한 내용을 확인하는 중'))
      for (const [rel, f] of last) {
        const s = await stat(join(stage, rel)).catch(() => null)
        if (s?.size !== f.size) throw new Error(tr('파일이 제대로 복사되지 않았습니다: {rel}', { rel }))
      }
      // 쓰기로 열어야 닫을 때 -wal, -shm이 정리된다
      if (counts(join(stage, DB), false) !== counts(paths.db)) throw new Error(tr('복사한 데이터베이스의 내용이 원본과 다릅니다.'))

      r.progress?.(98, tr('새 폴더로 바꾸는 중'))
      await promote(stage, dir, existing ? join(dir, `Replaced_${stamp}`) : null, switchTo)
    })
    await rm(stage, { recursive: true, force: true }).catch(() => {})
    return dir
  } catch (e) {
    await rm(stage, { recursive: true, force: true }).catch(() => {})
    if (created && !committed) await rm(dir, { recursive: true, force: true }).catch(() => {})
    throw e
  }
}

/** 임시 폴더의 내용을 제자리로 옮긴다. 도중에 실패하면 옮긴 순서의 반대로 되돌린다 */
async function promote(stage: string, dir: string, archive: string | null, commit: () => void): Promise<void> {
  const moved: [string, string][] = []
  const mv = async (a: string, b: string): Promise<void> => {
    await moveFile(a, b)
    moved.push([a, b])
  }
  try {
    const incoming = await readdir(stage)
    const clash = [...new Set([...OWNED, ...incoming])]
    for (const n of clash) {
      if (!(await exists(join(dir, n)))) continue
      const to = archive ?? join(dir, `Replaced_${Date.now()}`)
      archive = to
      await mkdir(to, { recursive: true })
      await mv(join(dir, n), join(to, n))
    }
    for (const n of incoming) await mv(join(stage, n), join(dir, n))
    commit()
  } catch (e) {
    for (const [a, b] of moved.reverse()) await moveFile(b, a).catch(() => {})
    if (archive) await rmdir(archive).catch(() => {})
    throw e
  }
}
