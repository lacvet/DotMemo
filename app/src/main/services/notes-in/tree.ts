/** 폴더, ZIP, JEX(tar)를 같은 모양으로 읽는다. 원본에는 아무것도 쓰지 않는다 */
import { createReadStream } from 'node:fs'
import { mkdir, mkdtemp, open, readdir, realpath, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, extname, join } from 'node:path'
import { tr } from '../../../shared/i18n'
import { safeFileName } from '../../repos/attachments'
import { ZipReader } from '../data/zip'

export interface TreeFile {
  /** 맨 위에서부터의 자리. 늘 '/'로 나눈다 */
  path: string
  size: number
  /** 내용으로 만든 이름. 자리로 가려낼 수 없을 때만 있다 */
  key?: string
  /** 마지막으로 고친 때 */
  at: Date | null
  read(): Promise<Buffer>
  /** 이 컴퓨터의 파일로 만든 자리. 첨부로 베낄 때 쓴다 */
  real(): Promise<string>
}
export interface Tree {
  /** 고른 폴더나 파일의 이름 */
  name: string
  files: TreeFile[]
  /** 숨은 폴더의 이름. 어느 앱의 것인지 알아낼 때만 본다 */
  hidden: Set<string>
  close(): Promise<void>
}

const MOST_FILES = 200_000
const MOST_TEXT = 20 * 1024 ** 2
const SKIP = /^(?:\.|__MACOSX$|node_modules$|Thumbs\.db$|desktop\.ini$)/i
export const readText = async (f: TreeFile): Promise<Buffer> => {
  if (f.size > MOST_TEXT) throw new Error(tr('20MB보다 큰 텍스트 파일은 가져올 수 없습니다.'))
  return f.read()
}

/** 압축을 푼 파일을 잠깐 두는 곳. 이름이 길거나 겹쳐도 되도록 파일마다 폴더를 따로 쓴다 */
export class Shelf {
  private dir: Promise<string> | null = null
  private n = 0
  async spot(name: string): Promise<string> {
    this.dir ??= mkdtemp(join(tmpdir(), 'snotion-in-'))
    const at = join(await this.dir, String(++this.n))
    await mkdir(at)
    return join(at, safeFileName(basename(name)))
  }
  async put(name: string, data: Buffer): Promise<string> {
    const at = await this.spot(name)
    await writeFile(at, data)
    return at
  }
  async clear(): Promise<void> {
    if (this.dir) await rm(await this.dir, { recursive: true, force: true })
    this.dir = null
  }
}

export async function openTree(path: string, shelf: Shelf): Promise<Tree> {
  const info = await stat(path)
  if (info.isDirectory()) return folder(path)
  const ext = extname(path).toLowerCase()
  if (ext === '.jex' || ext === '.tar') return tar(path, shelf)
  if (ext === '.zip') return trim(await zip(path, shelf))
  const name = basename(path).normalize('NFC')
  return { name, files: [{ path: name, size: info.size, at: info.mtime, read: () => whole(path), real: async () => path }], hidden: new Set(), close: async () => {} }
}
const whole = async (path: string): Promise<Buffer> => {
  const parts: Buffer[] = []
  for await (const c of createReadStream(path)) parts.push(c as Buffer)
  return Buffer.concat(parts)
}

/** 바로 가기(심볼릭 링크)는 따라가지 않는다. 폴더 밖의 파일을 읽지 않는다 */
async function folder(root: string): Promise<Tree> {
  const top = await realpath(root)
  const out: Tree = { name: basename(top).normalize('NFC'), files: [], hidden: new Set(), close: async () => {} }
  const walk = async (dir: string, rel: string): Promise<void> => {
    for (const d of await readdir(dir, { withFileTypes: true })) {
      const at = join(dir, d.name)
      if (SKIP.test(d.name)) {
        if (d.isDirectory()) out.hidden.add(d.name)
        continue
      }
      if (d.isDirectory()) await walk(at, `${rel}${d.name}/`)
      else if (d.isFile()) {
        const s = await stat(at)
        // 옮기거나 베끼면 만든 때나 고친 때 하나만 새것이 된다. 앞선 것이 진짜에 가깝다
        const born = s.birthtimeMs > 0 && s.birthtimeMs < s.mtimeMs ? s.birthtime : s.mtime
        out.files.push({ path: `${rel}${d.name}`.normalize('NFC'), size: s.size, at: born, read: () => whole(at), real: async () => at })
        if (out.files.length > MOST_FILES) throw new Error(tr('파일이 너무 많습니다. 기록이 든 폴더만 고르세요.'))
      }
    }
  }
  await walk(top, '')
  return out
}

/** Notion은 큰 자료를 ZIP 안의 ZIP(…-Part-1.zip)으로 준다 */
async function zip(path: string, shelf: Shelf, depth = 0): Promise<Tree> {
  const z = await ZipReader.open(path)
  const out: Tree = { name: basename(path, extname(path)).normalize('NFC'), files: [], hidden: new Set(), close: async () => z.close() }
  try {
    for (const e of z.entries) {
      const segs = e.name.split('/')
      for (const s of segs.slice(0, -1)) if (SKIP.test(s)) out.hidden.add(s)
      if (segs.some((s) => SKIP.test(s))) continue
      if (/\.zip$/i.test(e.name) && depth < 2 && (z.entries.length < 20 || /part-\d+\.zip$/i.test(e.name))) {
        const at = await shelf.spot(e.name)
        await z.hash(e, at)
        const inner = await zip(at, shelf, depth + 1)
        out.files.push(...inner.files)
        for (const h of inner.hidden) out.hidden.add(h)
        const before = out.close
        out.close = async () => { await inner.close(); await before() }
        continue
      }
      let made: Promise<string> | null = null
      out.files.push({
        path: e.name.normalize('NFC'), size: e.size, at: e.raw.getLastModDate(), read: () => z.read(e),
        real: () => (made ??= shelf.spot(e.name).then(async (at) => { await z.hash(e, at); return at }))
      })
    }
    return out
  } catch (e) {
    await out.close()
    throw e
  }
}
/** 모든 것이 폴더 하나에 들어 있으면 그 폴더를 벗긴다. 안의 첫 폴더가 프로젝트가 된다 */
function trim(t: Tree): Tree {
  const first = t.files[0]?.path.split('/')
  if (!first || first.length < 2 || !t.files.every((f) => f.path.startsWith(`${first[0]}/`))) return t
  return { ...t, name: first[0]!, files: t.files.map((f) => ({ ...f, path: f.path.slice(first[0]!.length + 1) })) }
}

const text = (b: Buffer): string => b.toString('utf8').replace(/\0[\s\S]*$/, '')
/** Joplin이 쓰는 tar. 머리 512바이트와 내용이 번갈아 온다 */
async function tar(path: string, shelf: Shelf): Promise<Tree> {
  const file = await open(path, 'r')
  const out: Tree = { name: basename(path, extname(path)).normalize('NFC'), files: [], hidden: new Set(), close: () => file.close() }
  const take = async (at: number, size: number): Promise<Buffer> => {
    const b = Buffer.alloc(size)
    const { bytesRead } = await file.read(b, 0, size, at)
    if (bytesRead < size) throw new Error(tr('파일이 손상되었습니다. 끝까지 복사되지 않았거나 다른 파일입니다.'))
    return b
  }
  try {
    const { size: end } = await file.stat()
    let long = ''
    for (let at = 0; at + 512 <= end; ) {
      const h = await take(at, 512)
      if (h.every((x) => x === 0)) break
      const size = Number.parseInt(text(h.subarray(124, 136)).trim() || '0', 8)
      if (text(h.subarray(257, 262)) !== 'ustar' || !Number.isFinite(size) || size < 0) throw new Error(tr('파일이 손상되었습니다. 끝까지 복사되지 않았거나 다른 파일입니다.'))
      const kind = String.fromCharCode(h[156]!)
      const from = at + 512
      const prefix = text(h.subarray(345, 500))
      const name = (long || (prefix ? `${prefix}/` : '') + text(h.subarray(0, 100))).replace(/^\.\//, '')
      long = kind === 'L' ? text(await take(from, size)) : ''
      if ((kind === '0' || kind === '\0') && name) {
        const read = (): Promise<Buffer> => take(from, size)
        let made: Promise<string> | null = null
        out.files.push({ path: name.normalize('NFC'), size, at: null, read, real: () => (made ??= read().then((d) => shelf.put(name, d))) })
        if (out.files.length > MOST_FILES) throw new Error(tr('파일이 너무 많습니다. 기록이 든 폴더만 고르세요.'))
      }
      at = from + Math.ceil(size / 512) * 512
    }
    return out
  } catch (e) {
    await file.close()
    throw e
  }
}
