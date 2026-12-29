/** 해시를 남기는 ZIP 쓰기와, 신뢰할 수 없는 ZIP을 안전하게 읽는 도구 */
import { createHash } from 'node:crypto'
import { createReadStream, createWriteStream, mkdirSync } from 'node:fs'
import { stat } from 'node:fs/promises'
import { dirname, extname, join } from 'node:path'
import { Readable, Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { crc32 } from 'node:zlib'
import yauzl from 'yauzl'
import { ZipFile } from 'yazl'
import { isInside } from '../../db/paths'
import { safeFileName } from '../../repos/attachments'
import { unseal } from './seal'
import { tr } from '../../../shared/i18n'

export interface ZipSource {
  name: string
  /** 파일 경로 또는 내용 */
  file?: string
  data?: string | Buffer
}
export interface ZipFileRecord {
  path: string
  size: number
  sha256: string
}
// 이미 압축된 형식은 다시 압축해도 줄지 않고 시간만 든다
const STORED = new Set(['.jpg', '.jpeg', '.png', '.gif', '.webp', '.avif', '.zip', '.7z', '.gz', '.docx', '.xlsx', '.pptx', '.mp4', '.mov', '.webm', '.mp3', '.m4a', '.pdf'])

/** items를 순서대로 쓰고, 실제로 읽은 바이트의 해시 목록을 마지막 항목(last)으로 덧붙인다. seal을 주면 잠가서 쓴다 */
export async function writeZip(target: string, items: ZipSource[], last: ((files: ZipFileRecord[]) => ZipSource) | null, onBytes: (n: number) => void = () => {}, seal?: Transform): Promise<ZipFileRecord[]> {
  mkdirSync(dirname(target), { recursive: true })
  const zip = new ZipFile()
  const records: ZipFileRecord[] = []
  const out = createWriteStream(target)
  zip.on('error', (e: Error) => out.destroy(e))
  const done = pipeline([zip.outputStream, ...(seal ? [seal] : []), out])
  done.catch(() => {}) // 아래 stat이 먼저 실패해도 처리되지 않은 거부가 남지 않게 한다
  try {
    for (const it of items) {
      const st = it.file ? await stat(it.file) : null
      const size = st ? st.size : Buffer.byteLength(it.data!)
      zip.addReadStreamLazy(it.name, { size, compress: !STORED.has(extname(it.name).toLowerCase()), ...(st && { mtime: st.mtime }) }, (cb) => {
        const hash = createHash('sha256')
        const tap = new Transform({
          transform(chunk: Buffer, _e, next) {
            hash.update(chunk)
            onBytes(chunk.length)
            next(null, chunk)
          },
          flush(next) {
            records.push({ path: it.name, size, sha256: hash.digest('hex') })
            next()
          }
        })
        const src = it.file ? createReadStream(it.file, { highWaterMark: 1 << 18 }) : Readable.from([Buffer.from(it.data!)])
        src.on('error', (e: Error) => tap.destroy(e))
        cb(null, src.pipe(tap))
      })
    }
    if (last) zip.addReadStreamLazy(last([]).name, (cb) => cb(null, Readable.from([Buffer.from(last(records).data!)])))
    zip.end()
  } catch (e) {
    out.destroy(e as Error)
  }
  await done
  return records
}

const MAX_ENTRIES = 500_000
const MAX_FILE = 8 * 1024 ** 3
const MAX_TOTAL = 500 * 1024 ** 3
const MAX_RATIO = 500
const MAX_TEXT = 64 * 1024 ** 2

export interface ZipEntryInfo {
  name: string
  size: number
  raw: yauzl.Entry
}

/** 탐색기가 만든 옛 ZIP은 파일명을 CP949로 기록하고 UTF-8 표시를 남기지 않는다 */
function decodeName(raw: Buffer, utf8Flag: boolean): string {
  if (utf8Flag) return raw.toString('utf8')
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(raw)
  } catch {
    return new TextDecoder('euc-kr').decode(raw)
  }
}

export class ZipReader {
  private constructor(
    private zip: yauzl.ZipFile,
    readonly entries: ZipEntryInfo[],
    readonly totalSize: number,
    private closed: () => void
  ) {}

  /** 모든 항목의 이름과 크기를 먼저 검사한다. 하나라도 위험하면 아무것도 풀지 않는다. 암호를 건 백업이면 password로 연다 */
  static async open(path: string, password?: string): Promise<ZipReader> {
    const options = { lazyEntries: true, autoClose: false, decodeStrings: false, validateEntrySizes: true }
    const sealed = await unseal(path, password)
    const close = (): void => void sealed?.close().catch(() => {})
    const zip = await new Promise<yauzl.ZipFile>((res, rej) => {
      const done = (e: Error | null, z: yauzl.ZipFile): void => (e ? rej(new Error(sealed ? tr('백업 파일이 손상되었습니다. 끝까지 복사되지 않았거나 내용이 바뀌었습니다.') : tr('ZIP 파일이 손상되었거나 ZIP 형식이 아닙니다.'), { cause: e })) : res(z))
      if (sealed) yauzl.fromRandomAccessReader(sealed.reader, sealed.size, options, done)
      else yauzl.open(path, options, done)
    }).catch((e: unknown) => { close(); throw e })
    try {
      if (zip.entryCount > MAX_ENTRIES) throw new Error(tr('ZIP 안의 파일이 비정상적으로 많아 열지 않았습니다.'))
      const entries: ZipEntryInfo[] = []
      let total = 0
      await new Promise<void>((res, rej) => {
        zip.on('error', (e: Error) => rej(new Error(tr('ZIP 파일이 손상되었습니다.'), { cause: e })))
        zip.on('end', res)
        zip.on('entry', (raw: yauzl.Entry) => {
          try {
            const name = decodeName(raw.fileName as unknown as Buffer, (raw.generalPurposeBitFlag & 0x800) !== 0).replaceAll('\\', '/')
            const mode = (raw.externalFileAttributes >>> 16) & 0o170000
            if (yauzl.validateFileName(name) || name.includes('\u0000') || mode === 0o120000) throw new Error(tr('안전하지 않은 경로가 들어 있는 ZIP이라 열지 않았습니다: {name}', { name }))
            if (raw.generalPurposeBitFlag & 1) throw new Error(tr('암호가 걸린 ZIP은 지원하지 않습니다.'))
            const { uncompressedSize: size, compressedSize: packed } = raw
            total += size
            if (size > MAX_FILE || total > MAX_TOTAL || (size > 50 * 1024 ** 2 && size / Math.max(1, packed) > MAX_RATIO))
              throw new Error(tr('비정상적으로 큰 파일이 들어 있는 ZIP이라 열지 않았습니다: {name}', { name }))
            if (!name.endsWith('/')) entries.push({ name, size, raw })
            zip.readEntry()
          } catch (e) {
            rej(e as Error)
          }
        })
        zip.readEntry()
      })
      return new ZipReader(zip, entries, total, close)
    } catch (e) {
      zip.close()
      close()
      throw e
    }
  }

  find(name: string): ZipEntryInfo | undefined {
    return this.entries.find((e) => e.name === name)
  }

  stream(e: ZipEntryInfo): Promise<Readable> {
    return new Promise((res, rej) => this.zip.openReadStream(e.raw, (err, s) => (err ? rej(err) : res(s))))
  }

  async read(e: ZipEntryInfo): Promise<Buffer> {
    if (e.size > MAX_TEXT) throw new Error(tr('본문 파일이 비정상적으로 큽니다: {name}', { name: e.name }))
    const parts: Buffer[] = []
    try {
      for await (const c of await this.stream(e)) parts.push(c as Buffer)
    } catch (err) {
      throw korean(e, err)
    }
    const data = Buffer.concat(parts)
    if (crc32(data) !== e.raw.crc32) throw damaged(e)
    return data
  }

  /** 내용을 끝까지 읽어 해시를 구한다. dest를 주면 그 파일로 푼다. yauzl은 크기만 확인하므로 CRC는 여기서 검사한다. */
  async hash(e: ZipEntryInfo, dest?: string, onBytes: (n: number) => void = () => {}): Promise<string> {
    const h = createHash('sha256')
    let crc = 0
    const tap = new Transform({
      transform(chunk: Buffer, _enc, next) {
        h.update(chunk)
        crc = crc32(chunk, crc)
        onBytes(chunk.length)
        next(null, chunk)
      }
    })
    if (dest) mkdirSync(dirname(dest), { recursive: true })
    else tap.resume()
    try {
      if (dest) await pipeline(await this.stream(e), tap, createWriteStream(dest, { flags: 'wx' }))
      else await pipeline(await this.stream(e), tap)
    } catch (err) {
      throw korean(e, err)
    }
    if (crc !== e.raw.crc32) throw damaged(e)
    return h.digest('hex')
  }

  close(): void {
    this.zip.close()
    this.closed()
  }
}

const damaged = (e: ZipEntryInfo, cause?: unknown): Error => new Error(tr('ZIP 안의 파일이 손상되었습니다: {name}', { name: e.name }), { cause })
/** 압축을 풀다 난 오류는 파일이 깨진 것이다. 디스크에 쓰다 난 오류는 그대로 둔다 */
const korean = (e: ZipEntryInfo, err: unknown): unknown => ((err as NodeJS.ErrnoException).syscall ? err : damaged(e, err))

/** ZIP 안의 이름을 root 아래 경로로 바꾼다. Windows에서 만들 수 없는 이름은 안전한 이름으로 바꾼다. */
export function targetPath(root: string, rel: string): string {
  const segs = rel.split('/').filter(Boolean)
  const p = join(root, ...(process.platform === 'win32' ? segs.map(safeFileName) : segs))
  if (!isInside(root, p) || p === root) throw new Error(tr('안전하지 않은 경로입니다: {rel}', { rel }))
  return p
}
