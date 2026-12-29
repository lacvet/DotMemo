/** 데이터 폴더의 구성과 파일 다루기 공통 함수. Electron에 의존하지 않는다. */
import { createHash } from 'node:crypto'
import { createReadStream, existsSync, mkdirSync, rmSync, type Stats } from 'node:fs'
import { lstat, mkdtemp, open, readdir, rename, statfs } from 'node:fs/promises'
import { join } from 'node:path'
import { localDate } from '../../../shared/text'
import { tr } from '../../../shared/i18n'

export const DB_NAME = 'snotion.db'
/** 복원·이전 작업용 임시 폴더. 이름 변경만으로 교체하려면 데이터 폴더와 같은 볼륨에 있어야 한다. */
export const WORK_DIR = '.snotion-work'

export interface Layout {
  dir: string
  db: string
  attachments: string
  snippets: string
  encryption: string
}
export const layout = (dir: string): Layout => ({
  dir, db: join(dir, DB_NAME), attachments: join(dir, 'attachments'), snippets: join(dir, 'snippets.json'), encryption: join(dir, 'encryption.dat')
})

/** yyyyMMdd_HHmmss (로컬 시간). 구버전 백업 파일명과 같은 형식 */
export function stamp(d = new Date()): string {
  const p = (n: number): string => String(n).padStart(2, '0')
  return `${localDate(d).replaceAll('-', '')}_${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`
}

export async function makeWorkDir(dataDir: string): Promise<string> {
  const root = join(dataDir, WORK_DIR)
  mkdirSync(root, { recursive: true })
  return mkdtemp(join(root, 'job-'))
}
export function clearWorkDirs(dataDir: string): void {
  rmSync(join(dataDir, WORK_DIR), { recursive: true, force: true })
}

const JUNK = new Set(['.ds_store', 'thumbs.db', 'desktop.ini'])
/** 오피스가 문서를 여는 동안 옆에 두는 ‘~$이름.xlsx’도 뺀다. 닫으면 사라져 백업이 도중에 실패할 수 있다 */
const isJunk = (name: string): boolean => name.startsWith('~$') || JUNK.has(name.toLowerCase())
export interface FoundFile {
  /** root 기준 '/' 구분 상대 경로 */
  rel: string
  path: string
  size: number
}
/** 하위 파일 전부. 심볼릭 링크는 따라가지 않는다(폴더 밖 파일이 섞이는 것을 막는다). */
export async function listFiles(root: string): Promise<FoundFile[]> {
  const out: FoundFile[] = []
  const walk = async (dir: string, rel: string): Promise<void> => {
    for (const d of await readdir(dir, { withFileTypes: true })) {
      const path = join(dir, d.name)
      const r = rel ? `${rel}/${d.name}` : d.name
      if (d.isDirectory()) await walk(path, r)
      else if (d.isFile() && !isJunk(d.name)) out.push({ rel: r, path, size: (await lstat(path)).size })
    }
  }
  if (existsSync(root)) await walk(root, '')
  return out.sort((a, b) => (a.rel < b.rel ? -1 : a.rel > b.rel ? 1 : 0))
}

export async function sha256File(path: string): Promise<string> {
  const h = createHash('sha256')
  for await (const c of createReadStream(path, { highWaterMark: 1 << 20 })) h.update(c as Buffer)
  return h.digest('hex')
}

export async function syncFile(path: string): Promise<void> {
  const f = await open(path, 'r+')
  try {
    await f.sync()
  } finally {
    await f.close()
  }
}

/** 백신·탐색기가 잠깐 잡고 있는 파일 때문에 Windows에서 rename이 실패하는 경우 다시 시도한다 */
export async function moveFile(from: string, to: string): Promise<void> {
  for (let i = 0; ; i++) {
    try {
      return await rename(from, to)
    } catch (e) {
      if (i >= 10 || !['EPERM', 'EACCES', 'EBUSY'].includes((e as NodeJS.ErrnoException).code ?? '')) throw e
      await new Promise((r) => setTimeout(r, 100 * (i + 1)))
    }
  }
}

export async function ensureSpace(dir: string, need: number): Promise<void> {
  const s = await statfs(dir)
  const free = s.bavail * s.bsize
  if (free < need * 1.05 + 50 * 1024 * 1024)
    throw new Error(tr('디스크 공간이 부족합니다. {formatSize} 이상이 필요하지만 {formatSize2}만 남아 있습니다.', { formatSize: formatSize(need), formatSize2: formatSize(free) }))
}

export function formatSize(n: number): string {
  if (n < 1024) return `${n} B`
  if (n < 1024 ** 2) return `${(n / 1024).toFixed(1)} KB`
  if (n < 1024 ** 3) return `${(n / 1024 ** 2).toFixed(1)} MB`
  return `${(n / 1024 ** 3).toFixed(2)} GB`
}

/** 같은 입력에서 늘 같은 id. 원본에 id가 없는 항목을 다시 가져와도 중복되지 않게 한다. */
export function stableId(...parts: string[]): string {
  const h = createHash('sha256').update(parts.join('\u0000')).digest('hex')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`
}
/** 같은 입력으로 다시 만들 수 있는 id인지. 새로 뽑은 id는 두 번 나오지 않는다 */
export const isStable = (id: string): boolean => id[14] === '5'
export const sameFileStamp = (a: Stats, b: Stats): boolean => a.size === b.size && a.mtimeMs === b.mtimeMs

export type ProgressFn = (percent: number, message: string) => void
/** 전체 진행률의 일부 구간에 대응시킨다 */
export const subProgress = (p: ProgressFn, from: number, to: number): ProgressFn => (n, m) => p(Math.round(from + ((to - from) * n) / 100), m)
