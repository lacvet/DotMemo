/**
 * 암호를 건 백업 파일. 백업 ZIP 전체를 조각으로 나눠 AES-256-GCM으로 잠근다.
 * 암호와 열쇠는 어디에도 저장하지 않으므로 암호를 잃으면 열 방법이 없다.
 *
 * 머리글 80바이트: 표시 8 · 판 1 · scrypt log2N 1 · r 1 · p 1 · 조각 크기 4 · 만든 시각 8 · 솔트 16 · 예비 8 · 확인값 32
 * 조각: 암호문(마지막만 짧을 수 있다) + 인증값 16
 *
 * 열쇠는 파일마다 새로 만들므로(솔트) nonce는 조각 번호만으로 겹치지 않는다. nonce 끝의 한 바이트로 마지막 조각을
 * 표시해, 뒤가 잘렸거나 순서가 바뀐 파일도 알아본다. 머리글은 모든 조각의 인증에 함께 들어간다.
 */
import { createCipheriv, createDecipheriv, createHmac, randomBytes, type ScryptOptions, scrypt, timingSafeEqual } from 'node:crypto'
import { type FileHandle, open } from 'node:fs/promises'
import { Readable, Transform } from 'node:stream'
import yauzl from 'yauzl'
import { MIN_BACKUP_PASSWORD, NEED_PASSWORD, WRONG_PASSWORD } from '../../../shared/backup-password'
import { findParts, isSplitPath } from './split'
import { tr } from '../../../shared/i18n'

const MAGIC = Buffer.from('SNBACKUP', 'latin1')
const VERSION = 1
const HEADER = 80
const SIGNED = 48
const TAG = 16
const CHUNK = 256 * 1024
const COST = { logN: 17, r: 8, p: 1 }

const damaged = (cause?: unknown): Error => new Error(tr('백업 파일이 손상되었습니다. 끝까지 복사되지 않았거나 내용이 바뀌었습니다.'), { cause })

/** macOS와 Windows에서 같은 글자가 다른 바이트가 되지 않도록 완성형(NFC)으로 맞춘다 */
function derive(password: string, header: Buffer): Promise<{ key: Buffer; check: Buffer }> {
  const o: ScryptOptions = { N: 2 ** header[9]!, r: header[10]!, p: header[11]!, maxmem: 1024 ** 3 }
  return new Promise((res, rej) =>
    scrypt(Buffer.from(password.normalize('NFC'), 'utf8'), header.subarray(24, 40), 64, o, (e, k) => (e ? rej(e) : res({ key: k.subarray(0, 32), check: createHmac('sha256', k.subarray(32)).update(header.subarray(0, SIGNED)).digest() })))
  )
}
function nonce(index: number, last: boolean): Buffer {
  const n = Buffer.alloc(12)
  n.writeUInt32BE(index, 7)
  n[11] = last ? 1 : 0
  return n
}

/** 지나가는 내용을 잠그는 스트림 */
export async function sealStream(password: string, createdAt: Date): Promise<Transform> {
  if (password.normalize('NFC').length < MIN_BACKUP_PASSWORD) throw new Error(tr('백업 암호는 {MIN_BACKUP_PAS}자 이상으로 정하세요.', { MIN_BACKUP_PAS: MIN_BACKUP_PASSWORD }))
  const header = Buffer.alloc(HEADER)
  MAGIC.copy(header)
  header.set([VERSION, COST.logN, COST.r, COST.p], 8)
  header.writeUInt32LE(CHUNK, 12)
  header.writeBigUInt64LE(BigInt(createdAt.getTime()), 16)
  randomBytes(16).copy(header, 24)
  const { key, check } = await derive(password, header)
  check.copy(header, SIGNED)

  let index = 0
  let rest: Buffer[] = []
  let size = 0
  const lock = (data: Buffer, last: boolean): Buffer => {
    const c = createCipheriv('aes-256-gcm', key, nonce(index++, last), { authTagLength: TAG }).setAAD(header)
    return Buffer.concat([c.update(data), c.final(), c.getAuthTag()])
  }
  const out = new Transform({
    transform(chunk: Buffer, _e, next) {
      rest.push(chunk)
      size += chunk.length
      // 마지막 조각은 따로 표시해야 하므로 다음 내용이 온 뒤에만 내보낸다
      if (size > CHUNK) {
        const all = Buffer.concat(rest)
        let at = 0
        for (; all.length - at > CHUNK; at += CHUNK) this.push(lock(all.subarray(at, at + CHUNK), false))
        rest = [all.subarray(at)]
        size = all.length - at
      }
      next()
    },
    flush(next) {
      next(null, lock(Buffer.concat(rest), true))
    }
  })
  out.push(header)
  return out
}

/** 암호를 건 백업이면 머리글. 분할 백업은 첫 조각에 있다 */
export async function sealedHeader(path: string): Promise<{ createdAt: string } | null> {
  const f = await open(isSplitPath(path) ? (await findParts(path)).parts[0]! : path, 'r')
  try {
    const h = await readHeader(f)
    return h && { createdAt: new Date(Number(h.readBigUInt64LE(16))).toISOString() }
  } finally {
    await f.close()
  }
}
async function readHeader(f: FileHandle): Promise<Buffer | null> {
  const h = Buffer.alloc(HEADER)
  const { bytesRead } = await f.read(h, 0, HEADER, 0)
  if (!h.subarray(0, 8).equals(MAGIC)) return null
  if (bytesRead < HEADER) throw damaged()
  if (h[8]! > VERSION) throw new Error(tr('더 새로운 버전의 DotMemo에서 만든 백업입니다. 앱을 업데이트한 뒤 다시 시도하세요.'))
  // 꾸며 낸 파일이 메모리를 지나치게 쓰지 못하게 한다
  const chunk = h.readUInt32LE(12)
  if (h[9]! < 14 || h[9]! > 19 || h[10] !== 8 || h[11] !== 1 || chunk < 1024 || chunk > 16 * 1024 ** 2) throw damaged()
  return h
}

export interface Unsealed {
  reader: yauzl.RandomAccessReader
  size: number
  close(): Promise<void>
}
/** 암호를 건 백업이 아니면 null. 푼 내용은 디스크에 쓰지 않고 필요한 곳만 그때그때 푼다 */
export async function unseal(path: string, password: string | undefined): Promise<Unsealed | null> {
  const f = await open(path, 'r')
  try {
    const header = await readHeader(f)
    if (!header) {
      await f.close()
      return null
    }
    if (!password) throw new Error(tr(NEED_PASSWORD))
    const { key, check } = await derive(password, header)
    if (!timingSafeEqual(check, header.subarray(SIGNED))) throw new Error(tr(WRONG_PASSWORD))
    const reader = new SealedReader(f, key, header, (await f.stat()).size - HEADER)
    return { reader, size: reader.size, close: () => f.close() }
  } catch (e) {
    await f.close()
    throw e
  }
}

class SealedReader extends yauzl.RandomAccessReader {
  readonly size: number
  private readonly chunk: number
  private readonly count: number
  /** 작은 파일이 이어지면 같은 조각을 되풀이해 읽는다 */
  private recent: { index: number; data: Promise<Buffer> } | null = null

  constructor(private file: FileHandle, private key: Buffer, private header: Buffer, private body: number) {
    super()
    this.chunk = header.readUInt32LE(12)
    this.count = Math.ceil(body / (this.chunk + TAG))
    this.size = body - this.count * TAG
    if (this.count < 1 || body - (this.count - 1) * (this.chunk + TAG) < TAG) throw damaged()
  }

  private open(index: number): Promise<Buffer> {
    if (this.recent?.index !== index) this.recent = { index, data: this.decrypt(index) }
    return this.recent.data
  }
  private async decrypt(index: number): Promise<Buffer> {
    const at = index * (this.chunk + TAG)
    const raw = Buffer.alloc(Math.min(this.chunk + TAG, this.body - at))
    for (let n = 0; n < raw.length; ) {
      const { bytesRead } = await this.file.read(raw, n, raw.length - n, HEADER + at + n)
      if (!bytesRead) throw damaged()
      n += bytesRead
    }
    const d = createDecipheriv('aes-256-gcm', this.key, nonce(index, index === this.count - 1), { authTagLength: TAG }).setAAD(this.header).setAuthTag(raw.subarray(raw.length - TAG))
    try {
      return Buffer.concat([d.update(raw.subarray(0, raw.length - TAG)), d.final()])
    } catch (e) {
      throw damaged(e)
    }
  }
  private async *range(start: number, end: number): AsyncGenerator<Buffer> {
    for (let at = start; at < end; ) {
      const index = Math.floor(at / this.chunk)
      const from = at - index * this.chunk
      const part = (await this.open(index)).subarray(from, Math.min(this.chunk, from + end - at))
      if (!part.length) throw damaged()
      yield part
      at += part.length
    }
  }
  override _readStreamForRange(start: number, end: number): Readable {
    return Readable.from(this.range(start, end), { objectMode: false })
  }
  override read(buffer: Buffer, offset: number, length: number, position: number, callback: (err: Error | null) => void): void {
    void (async () => {
      let n = offset
      for await (const part of this.range(position, position + length)) n += part.copy(buffer, n)
    })().then(() => callback(null), callback)
  }
}
