/**
 * 그림 편집의 이어 하기 파일. 저장하지 않은 그림을 덧붙이기만 하며 적어 두고, 도중에 꺼져 끝이 잘렸으면 마지막으로 온전한 때로 되살린다.
 * 기록 하나는 [내용의 길이 4][종류 1][해시 32][내용]이다. 타일의 내용은 번호(4)와 줄인 그림이고, 타일을 모두 적은 뒤에 그것을 가리키는 문서를 적는다.
 * 여기에는 가리기 전의 그림이 들어 있다. 저장하거나 버리면 지우고, 남은 것도 7일 뒤에 지운다. 백업, 맞추기, 데이터 폴더 옮기기에 넣지 않는다
 */
import { createHash, randomUUID } from 'node:crypto'
import { access, type FileHandle, mkdir, open, readdir, readFile, rename, rm, rmdir, stat, statfs, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tr } from '../../shared/i18n'

type Bytes = Uint8Array<ArrayBuffer>
const MAGIC = Buffer.from('SND1')
const [NAME, TILE, STATE] = [0, 1, 2]
const FRONT = 4 + 1 + 32
const EXT = '.draft'
/** 첫 화면에 보일 작은 그림. 파일과 함께 생기고 함께 지운다 */
const SMALL = '.png'
const ID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/
/** 이 폴더에 앱이 만드는 이름. 다른 파일은 남의 것이다 */
const isOurName = (name: string): boolean => ID.test(name.slice(0, 36)) && [EXT, SMALL, `${EXT}.tmp`].includes(name.slice(36))
const DAY = 86_400_000
export const KEEP_DAYS = 7
/** 이만큼은 남겨 둔다. 디스크가 가득 차면 기록도 저장하지 못한다 */
const SPARE = 500 * 1024 * 1024
/** 이만큼 적을 때마다 남은 공간을 본다 */
const LOOK = 32 * 1024 * 1024

export interface DraftItem {
  id: string
  /** 화면이 적어 둔 것. 이름과 저장할 자리 */
  head: string
  /** 마지막으로 적은 때 */
  at: number
}
interface Spot {
  at: number
  size: number
}
interface Draft {
  path: string
  file: FileHandle
  head: string
  size: number
  tiles: Map<number, Spot>
  state: Spot | null
  /** 앞의 일이 끝난 뒤에 하나씩 한다 */
  tail: Promise<unknown>
  /** 남은 공간을 다음에 볼 크기 */
  look: number
}
const sumOf = (kind: number, body: Uint8Array): Buffer => createHash('sha256').update(Uint8Array.of(kind)).update(body).digest()
const text = (b: Uint8Array): string => Buffer.from(b.buffer, b.byteOffset, b.byteLength).toString('utf8')

/** 다 쓰거나 던진다 */
async function put(file: FileHandle, at: number, ...parts: Uint8Array[]): Promise<number> {
  const { bytesWritten } = await file.writev(parts, at)
  const all = parts.reduce((n, p) => n + p.byteLength, 0)
  if (bytesWritten !== all) throw new Error(tr('디스크에 다 적지 못했습니다.'))
  return all
}
async function get(file: FileHandle, at: number, size: number): Promise<Bytes | null> {
  const out = new Uint8Array(size)
  return (await file.read(out, 0, size, at)).bytesRead === size ? out : null
}
/** at에 있는 기록의 종류와 자리. 끝이 잘렸으면 null */
async function peek(file: FileHandle, at: number, end: number): Promise<{ kind: number; body: Spot; next: number } | null> {
  const front = at + FRONT <= end ? await get(file, at, FRONT) : null
  if (!front) return null
  const size = new DataView(front.buffer).getUint32(0)
  const next = at + FRONT + size
  return next > end ? null : { kind: front[4]!, body: { at: at + FRONT, size }, next }
}
const isOurs = async (file: FileHandle): Promise<boolean> => MAGIC.equals((await get(file, 0, MAGIC.length)) ?? new Uint8Array())

/** 적은 모양이 달라도 같은 폴더인지 */
async function isSame(a: string, b: string): Promise<boolean> {
  const [x, y] = await Promise.all([a, b].map((p) => stat(p, { bigint: true }).catch(() => null)))
  return !!x && !!y && x.dev === y.dev && x.ino === y.ino
}

export class PictureDrafts {
  private readonly using = new Map<string, Draft>()
  /** 만들거나 여는 중인 것. 만드는 중에는 아직 돌아올 때가 없어 되살릴 것이 없는 파일처럼 보인다 */
  private readonly making = new Set<string>()
  /** 치우는 일. 치우는 사이에 열면 읽던 파일이 사라지므로 끝나기를 기다린다 */
  private sweeping: Promise<void> = Promise.resolve()

  /** old: 예전 버전이 데이터 폴더를 옮기면서 함께 복사했을 수 있는 자리 */
  constructor(private dir: () => string, private old: () => string | null = () => null) {}

  private pathOf(id: string): string {
    if (!ID.test(id)) throw new Error(tr('이어 하기 파일의 번호가 맞지 않습니다.'))
    return join(this.dir(), id + EXT)
  }
  private smallOf(id: string): string {
    return this.pathOf(id).slice(0, -EXT.length) + SMALL
  }
  private of(id: string): Draft {
    const d = this.using.get(id)
    if (!d) throw new Error(tr('이어 하기 파일이 열려 있지 않습니다.'))
    return d
  }
  private isBusy(id: string): boolean {
    return this.using.has(id) || this.making.has(id)
  }
  private queue<R>(d: Draft, work: () => Promise<R>): Promise<R> {
    const next = d.tail.then(work)
    d.tail = next.catch(() => {})
    return next
  }

  // ── 적기 ──
  async start(head: string): Promise<string> {
    await mkdir(this.dir(), { recursive: true })
    const id = randomUUID()
    const path = this.pathOf(id)
    this.making.add(id)
    try {
      const file = await open(path, 'wx+')
      const d: Draft = { path, file, head, size: MAGIC.length, tiles: new Map(), state: null, tail: Promise.resolve(), look: 0 }
      try {
        await put(file, 0, MAGIC)
        await this.write(d, NAME, Buffer.from(head))
      } catch (e) {
        await file.close()
        await rm(path, { force: true })
        throw e
      }
      this.using.set(id, d)
      return id
    } finally {
      this.making.delete(id)
    }
  }
  /** 줄여 둔 타일 하나 */
  async tile(id: string, n: number, bytes: Uint8Array): Promise<void> {
    const d = this.of(id)
    const number = Buffer.alloc(4)
    number.writeUInt32BE(n)
    await this.queue(d, async () => { d.tiles.set(n, await this.write(d, TILE, Buffer.concat([number, bytes]))) })
  }
  /** 앞서 적은 타일로 이루어진 문서. 여기까지 적히면 이때로 돌아올 수 있다 */
  async state(id: string, json: string): Promise<void> {
    const d = this.of(id)
    await this.queue(d, async () => {
      d.state = await this.write(d, STATE, Buffer.from(json))
      await d.file.datasync()
    })
  }
  private async write(d: Draft, kind: number, body: Uint8Array): Promise<Spot> {
    if (d.size >= d.look) {
      const { bavail, bsize } = await statfs(this.dir())
      if (bavail * bsize < SPARE + body.byteLength) throw new Error(tr('디스크의 남은 공간이 모자랍니다.'))
      d.look = d.size + LOOK
    }
    const front = Buffer.alloc(5)
    front.writeUInt32BE(body.byteLength)
    front[4] = kind
    const at = d.size
    try {
      d.size += await put(d.file, at, front, sumOf(kind, body), body)
    } catch (e) {
      // 쓰다 만 것이 남으면 그 뒤에 적는 것을 읽지 못한다
      await d.file.truncate(at).catch(() => {})
      throw e
    }
    return { at: at + FRONT, size: body.byteLength }
  }
  /** 첫 화면에 보일 작은 그림. 지우는 일과 겹쳐 파일만 남지 않게 차례를 지킨다 */
  async draw(id: string, png: Uint8Array): Promise<void> {
    const d = this.of(id)
    await this.queue(d, () => writeFile(this.smallOf(id), png))
  }
  picture(id: string): Promise<Bytes | null> {
    return readFile(this.smallOf(id)).then((b) => new Uint8Array(b), () => null)
  }
  has(id: string): Promise<boolean> {
    return access(this.pathOf(id)).then(() => true, () => false)
  }
  /** 적어 둔 타일을 도로 읽는다 */
  async read(id: string, n: number): Promise<Bytes> {
    const d = this.of(id)
    const spot = d.tiles.get(n)
    const body = spot && (await this.queue(d, () => this.whole(d.file, d.tiles.get(n)!, TILE)))
    if (!body) throw new Error(tr('이어 하기 파일에서 그림의 조각을 읽지 못했습니다.'))
    return body.slice(4)
  }
  private async whole(file: FileHandle, { at, size }: Spot, kind: number): Promise<Bytes | null> {
    const all = await get(file, at - 32, 32 + size)
    if (!all) return null
    const body = all.subarray(32)
    return sumOf(kind, body).equals(all.subarray(0, 32)) ? body : null
  }
  /** 되돌리기 목록에서도 사라진 타일을 뺀 새 파일로 바꾼다 */
  async tidy(id: string, keep: readonly number[]): Promise<void> {
    const d = this.of(id)
    await this.queue(d, async () => {
      const path = `${d.path}.tmp`
      const next: Draft = { ...d, file: await open(path, 'w+'), size: MAGIC.length, tiles: new Map(), state: null, look: 0 }
      try {
        await put(next.file, 0, MAGIC)
        await this.write(next, NAME, Buffer.from(d.head))
        for (const n of keep) {
          const spot = d.tiles.get(n)
          const body = spot && (await this.whole(d.file, spot, TILE))
          if (spot && !body) throw new Error(tr('이어 하기 파일이 깨졌습니다.'))
          if (body) next.tiles.set(n, await this.write(next, TILE, body))
        }
        const state = d.state && (await this.whole(d.file, d.state, STATE))
        if (state) next.state = await this.write(next, STATE, state)
        await next.file.datasync()
      } catch (e) {
        await next.file.close()
        await rm(path, { force: true })
        throw e
      }
      // 윈도우에서는 열어 둔 파일의 자리에 옮길 수 없다
      await next.file.close()
      await d.file.close()
      try {
        await rename(path, d.path)
        Object.assign(d, { size: next.size, tiles: next.tiles, state: next.state, look: next.look })
      } finally {
        d.file = await open(d.path, 'r+')
      }
    })
  }

  // ── 이어서 하기 ──
  /** 남은 것. 되살릴 것이 없는 파일은 지운다 */
  async list(): Promise<DraftItem[]> {
    await this.sweeping
    const out: DraftItem[] = []
    for (const name of await this.names(this.dir())) {
      const id = name.slice(0, -EXT.length)
      if (!name.endsWith(EXT) || !ID.test(id) || this.isBusy(id)) continue
      const path = this.pathOf(id)
      try {
        const head = await this.headOf(path)
        if (head === null) await this.away(id)
        else out.push({ id, head, at: (await stat(path)).mtimeMs })
      } catch (e) {
        console.error('이어 하기 파일을 읽지 못했습니다', e)
      }
    }
    return out.sort((a, b) => b.at - a.at)
  }
  /** 내용은 읽지 않고 건너뛰며 돌아올 때가 있는지만 본다 */
  private async headOf(path: string): Promise<string | null> {
    const file = await open(path, 'r')
    try {
      const { size } = await file.stat()
      if (!(await isOurs(file))) return null
      let head: string | null = null
      for (let r = await peek(file, MAGIC.length, size); r; r = await peek(file, r.next, size)) {
        if (r.kind === NAME) head = text((await get(file, r.body.at, r.body.size))!)
        if (r.kind === STATE && head !== null) return head
      }
      return null
    } finally {
      await file.close()
    }
  }
  /** 남은 것을 연다. 모두 읽어 온전한 데까지만 쓴다. 이어서 적을 수도 있다 */
  async open(id: string): Promise<{ head: string; state: string }> {
    const path = this.pathOf(id)
    await this.sweeping
    if (this.isBusy(id)) throw new Error(tr('이미 이어서 하고 있는 그림입니다.'))
    this.making.add(id)
    try {
      return await this.load(id, path)
    } finally {
      this.making.delete(id)
    }
  }
  private async load(id: string, path: string): Promise<{ head: string; state: string }> {
    const file = await open(path, 'r+').catch(() => {
      throw new Error(tr('이어서 할 그림을 찾지 못했습니다.'))
    })
    try {
      const { size } = await file.stat()
      const d: Draft = { path, file, head: '', size: MAGIC.length, tiles: new Map(), state: null, tail: Promise.resolve(), look: 0 }
      let state: string | null = null
      for (let r = (await isOurs(file)) ? await peek(file, d.size, size) : null; r; r = await peek(file, r.next, size)) {
        const body = await this.whole(file, r.body, r.kind)
        if (!body) break
        if (r.kind === NAME) d.head = text(body)
        else if (r.kind === TILE) d.tiles.set(new DataView(body.buffer, body.byteOffset).getUint32(0), r.body)
        else if (r.kind === STATE) [d.state, state] = [r.body, text(body)]
        d.size = r.next
      }
      if (state === null) throw new Error(tr('파일이 깨져 이어서 할 수 없습니다.'))
      // 쓰다 만 끝을 잘라 낸다
      if (d.size < size) await file.truncate(d.size)
      this.using.set(id, d)
      return { head: d.head, state }
    } catch (e) {
      await file.close()
      throw e
    }
  }

  // ── 치우기 ──
  /** 지우지 못하면 던진다. 가리기 전의 그림이 남았다는 뜻이다 */
  async drop(id: string): Promise<void> {
    this.pathOf(id)
    await this.leave(id)
    await this.away(id)
  }
  private async away(id: string): Promise<void> {
    const path = this.pathOf(id)
    for (const p of [this.smallOf(id), `${path}.tmp`, path]) await rm(p, { force: true, maxRetries: 3 })
  }
  /** 파일은 두고 손만 뗀다 */
  async leave(id: string): Promise<void> {
    const d = this.using.get(id)
    if (!d) return
    this.using.delete(id)
    await d.tail
    await d.file.close().catch(() => {})
  }
  /** 창을 닫았다 */
  async letGo(): Promise<void> {
    await Promise.all([...this.using.keys()].map((id) => this.leave(id)))
  }
  /** 하루에 한 번 부른다. 하나를 지우지 못해도 나머지는 지운다 */
  sweep(now: Date): Promise<void> {
    const done = this.sweeping.then(() => this.clean(now))
    this.sweeping = done.catch(() => {})
    return done
  }
  /** 옮긴 폴더에 남은 것. 사용자가 고른 폴더 안이므로 앱이 만든 파일만 지우고, 다른 것이 있으면 폴더를 둔다 */
  private async cleanOld(): Promise<void> {
    const old = this.old()
    if (!old || (await isSame(old, this.dir()))) return
    for (const name of (await this.names(old)).filter(isOurName)) await rm(join(old, name), { force: true, maxRetries: 3 })
    await rmdir(old).catch((e: NodeJS.ErrnoException) => {
      // 비어 있지 않다. 운영체제마다 다르게 답한다
      if (!['ENOENT', 'ENOTEMPTY', 'EEXIST', 'ENOTDIR'].includes(e.code ?? '')) throw e
    })
  }
  private async clean(now: Date): Promise<void> {
    await this.cleanOld().catch((e: unknown) => console.error('옮긴 폴더의 이어 하기 파일을 지우지 못했습니다', e))
    for (const name of (await this.names(this.dir())).filter(isOurName)) {
      const id = name.slice(0, 36)
      if (this.isBusy(id)) continue
      const path = join(this.dir(), name)
      try {
        const late = name.endsWith(EXT) && now.getTime() - (await stat(path)).mtimeMs > KEEP_DAYS * DAY
        if (late) await this.away(id)
        else if (name.endsWith('.tmp') || (name.endsWith(SMALL) && !(await this.has(id)))) await rm(path, { force: true, maxRetries: 3 })
      } catch (e) {
        console.error('오래된 이어 하기 파일을 지우지 못했습니다', e)
      }
    }
  }
  private names(dir: string): Promise<string[]> {
    return readdir(dir).catch((e: NodeJS.ErrnoException) => {
      if (e.code === 'ENOENT') return []
      throw e
    })
  }
}
