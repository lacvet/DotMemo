/** 원본 파일. 창에는 번호와 이름만 알리고 자리는 여기에만 둔다. 읽기만 하고, 고치거나 지우지 않는다. Electron을 모른다 */
import { createHash, randomUUID } from 'node:crypto'
import { type FileHandle, open, realpath, stat } from 'node:fs/promises'
import { basename, dirname, extname, isAbsolute, join, relative, sep } from 'node:path'
import { type Bytes, type Given, IMAGE_FILES, SOUND_FILES, type SourceKind, type SourceState, VIDEO_FILES } from '../../../shared/tools/video'
import { why } from '../common/said'
import { readAt } from './read-at'
import { tr } from '../../../shared/i18n'

/** 앞과 뒤에서 이만큼 읽어 같은 파일인지 본다. 큰 파일을 다 읽지 않는다 */
const PRINT = 1024 * 1024

/** 프로젝트 파일에 적는 원본의 자리 */
export interface Spot {
  path: string
  /** 데이터 폴더 안의 파일이면 그 안의 자리('/'로 나눈다). 데이터 폴더를 옮기면 path는 옛 폴더를 가리킨다 */
  inside?: string
  bytes: number
  /** 고친 때 */
  at: number
  print: string
}
const KINDS: readonly (readonly [SourceKind, readonly string[]])[] = [['video', VIDEO_FILES], ['sound', SOUND_FILES], ['image', IMAGE_FILES]]
export const kindOf = (path: string): SourceKind | null => {
  const ext = extname(path).slice(1).toLowerCase()
  return KINDS.find(([, all]) => all.includes(ext))?.[0] ?? null
}
async function printOf(path: string): Promise<{ bytes: number; at: number; print: string }> {
  const file = await open(path, 'r')
  try {
    const s = await file.stat()
    if (!s.isFile()) throw new Error(tr('파일이 아닙니다.'))
    const hash = createHash('sha256').update(String(s.size)).update(await readAt(file, 0, Math.min(PRINT, s.size)))
    if (s.size > PRINT) hash.update(await readAt(file, Math.max(PRINT, s.size - PRINT), s.size))
    return { bytes: s.size, at: s.mtimeMs, print: hash.digest('hex') }
  } finally {
    await file.close()
  }
}
interface Known extends Spot {
  /** 읽는 동안 열어 둔다 */
  file: Promise<FileHandle> | null
  /** 같은 자리에 있지만 내용이 바뀌었다. 지문은 바뀌기 전의 것이다 */
  changed?: boolean
}

export class Sources {
  private readonly all = new Map<string, Known>()
  /** 여는 중이라 아직 번호가 없는 것 */
  private readonly opening = new Set<{ path: string }>()

  /** root: 지금의 데이터 폴더 */
  constructor(private root: () => string) {}

  /** 원본을 찾을 자리. 지금의 데이터 폴더를 먼저 본다 */
  private spotsOf = (x: Pick<Spot, 'path' | 'inside'>): string[] => [...new Set([...(x.inside ? [join(this.root(), ...x.inside.split('/'))] : []), x.path])]
  private async insideOf(real: string): Promise<{ inside?: string }> {
    const at = relative(await realpath(this.root()).catch(() => this.root()), real)
    return at && !isAbsolute(at) && at.split(sep)[0] !== '..' ? { inside: at.split(sep).join('/') } : {}
  }
  private known = async (real: string, made: Omit<Spot, 'path' | 'inside'>): Promise<Known> => ({ path: real, ...(await this.insideOf(real)), ...made, file: null })
  /** 열지 않고 있는지만 본다 */
  async has(spot: Spot): Promise<boolean> {
    for (const path of this.spotsOf(spot)) if (await stat(path).then((s) => s.isFile(), () => false)) return true
    return false
  }
  /** 있던 폴더는 열리는데 파일이 없다. 폴더가 없으면 잠깐 빼 둔 디스크나 공유 폴더일 수 있다 */
  async isGone(spot: Spot): Promise<boolean> {
    if (await this.has(spot)) return false
    for (const path of this.spotsOf(spot)) if (await stat(dirname(path)).then((s) => s.isDirectory(), () => false)) return true
    return false
  }
  /** 연 원본과 여는 중인 것의 자리. 여기에 있는 녹화는 지우지 않는다 */
  paths = (): string[] => [...this.all.values(), ...this.opening].map((x) => x.path)
  /** 지문을 만들고 번호를 줄 때까지 그 파일을 지우지 못하게 한다 */
  private async holding<T>(path: string, work: () => Promise<T>): Promise<T> {
    const mine = { path }
    this.opening.add(mine)
    try {
      return await work()
    } finally {
      this.opening.delete(mine)
    }
  }

  /** 파일을 처음 연다. 같은 파일을 다시 열면 같은 번호다 */
  async take(path: string): Promise<Given> {
    const name = basename(path)
    try {
      if (!kindOf(path)) throw new Error(tr('열 수 있는 영상, 소리, 그림이 아닙니다.'))
      const real = await realpath(path)
      return await this.holding(real, async () => {
        const made = await printOf(real)
        if (!made.bytes) throw new Error(tr('빈 파일입니다.'))
        // 지문을 만드는 사이에 놓았을 수 있으므로 지금 있는 것에서 찾는다
        const old = [...this.all].find(([, x]) => x.path === real && x.print === made.print)
        if (old) return this.given(old[0])
        const id = `s${randomUUID()}`
        this.all.set(id, await this.known(real, made))
        return this.given(id)
      })
    } catch (e) {
      throw new Error(tr('‘{name}’을 열지 못했습니다. {why}', { name, why: why(e) }))
    }
  }
  private get(id: string): Known {
    const x = this.all.get(id)
    if (!x) throw new Error(tr('열려 있지 않은 원본입니다.'))
    return x
  }
  given(id: string): Given {
    const x = this.get(id)
    const name = basename(x.path)
    return { source: id, name, kind: kindOf(x.path) ?? 'video', bytes: x.bytes, ours: /^record_.*\.mp4$/i.test(name) }
  }
  spot(id: string): Spot | null {
    const x = this.all.get(id)
    return x ? { path: x.path, ...(x.inside && { inside: x.inside }), bytes: x.bytes, at: x.at, print: x.print } : null
  }
  /** 영상이 지문을 만든 때의 모습 그대로면 그 지문. 바뀌었거나 없으면 null */
  async sameAs(id: string): Promise<string | null> {
    const x = this.get(id)
    if (x.changed || kindOf(x.path) !== 'video') return null
    const now = await stat(x.path).catch(() => null)
    return now?.size === x.bytes && now.mtimeMs === x.at ? x.print : null
  }
  prints = (): string[] => [...this.all.values()].map((x) => x.print)
  async read(id: string, from: number, to: number): Promise<Bytes> {
    const x = this.get(id)
    const file = (x.file ??= open(x.path, 'r'))
    try {
      return await readAt(await file, from, to)
    } catch (e) {
      // 다음에는 새로 연다. 닫지 않으면 윈도우에서 그 파일을 옮기거나 지우지 못한다
      if (x.file === file) x.file = null
      void file.then((f) => f.close()).catch(() => {})
      throw new Error(tr('‘{basename}’을 읽지 못했습니다. {why}', { basename: basename(x.path), why: why(e) }))
    }
  }
  /** 프로젝트에 적힌 원본을 다시 연다. 없거나 바뀌었어도 번호는 살려 둔다 */
  async restore(id: string, spot: Spot): Promise<SourceState> {
    await this.shut(id)
    const x: Known = { path: spot.path, ...(spot.inside && { inside: spot.inside }), bytes: spot.bytes, at: spot.at, print: spot.print, file: null }
    this.all.set(id, x)
    let changed: { path: string; bytes: number } | null = null
    for (const path of this.spotsOf(spot)) {
      const now = await stat(path).catch(() => null)
      if (!now?.isFile()) continue
      if (now.size === x.bytes && now.mtimeMs === x.at) return await this.found(x, path, {})
      const made = await printOf(path).catch(() => null)
      if (made?.print === x.print) return await this.found(x, path, made)
      if (made) changed ??= { path, bytes: made.bytes }
    }
    // 바뀐 것은 적어 둔 값을 그대로 둔다. 다음에 열 때도 바뀌었다고 알린다
    if (changed) Object.assign(x, changed, { changed: true })
    return changed ? 'changed' : 'lost'
  }
  private async found(x: Known, path: string, made: Partial<Spot>): Promise<'ok'> {
    Object.assign(x, made, { path: await realpath(path).catch(() => path) })
    return 'ok'
  }
  /** 옮겨진 원본을 새 자리로 잇는다. 다른 파일이면 새 번호를 주고 앞의 것은 그대로 둔다. 화면이 열어 본 뒤에 바꾼다 */
  async relink(id: string, path: string): Promise<{ given: Given; same: boolean }> {
    const old = this.get(id)
    if (kindOf(path) !== kindOf(old.path)) throw new Error(tr('원본과 갈래가 다른 파일입니다.'))
    const real = await realpath(path)
    return this.holding(real, async () => {
      const made = await printOf(real).catch((e: unknown) => { throw new Error(tr('‘{basename}’을 열지 못했습니다. {why}', { basename: basename(path), why: why(e) })) })
      if (made.print !== old.print) return { given: await this.take(path), same: false }
      await this.shut(id)
      this.all.set(id, await this.known(real, made))
      return { given: this.given(id), same: true }
    })
  }
  /** 하나를 찾은 폴더에 다른 것도 함께 옮겨져 있으면 그것도 잇는다. 이름과 내용이 모두 같을 때만 */
  async nearby(dir: string, lost: readonly string[]): Promise<Given[]> {
    const out: Given[] = []
    for (const id of lost) {
      const x = this.all.get(id)
      if (!x || (await stat(x.path).catch(() => null))) continue
      const path = join(dir, basename(x.path))
      const made = await printOf(path).catch(() => null)
      if (made?.print !== x.print) continue
      this.all.set(id, await this.known(await realpath(path), made))
      out.push(this.given(id))
    }
    return out
  }
  /** 내용이 바뀐 원본을 지금 모습으로 다시 연다. 새 번호를 준다 */
  renew = (id: string): Promise<Given> => this.take(this.get(id).path)
  folderOf = (id: string): string => dirname(this.get(id).path)
  ids = (): string[] => [...this.all.keys()]
  /** 이 자리에 쓰면 원본이 없어지는지. 이름을 달리 적어도 같은 파일이면 그렇다 */
  async isSource(path: string): Promise<boolean> {
    const mine = await stat(path, { bigint: true }).catch(() => null)
    if (!mine) return false
    for (const x of this.all.values()) {
      const s = await stat(x.path, { bigint: true }).catch(() => null)
      if (s && s.dev === mine.dev && s.ino === mine.ino) return true
    }
    return false
  }
  private async shut(id: string): Promise<void> {
    const x = this.all.get(id)
    if (x) await this.close(x)
  }
  private async close(x: Known): Promise<void> {
    const file = await x.file?.catch(() => null)
    x.file = null
    await file?.close().catch(() => {})
  }
  /** 쓰지 않는 원본을 놓는다. 놓지 않으면 윈도우에서 그 파일을 옮기거나 지우지 못한다 */
  async clear(keep: readonly string[] = []): Promise<void> {
    const gone = [...this.all].filter(([id]) => !keep.includes(id))
    // 먼저 뺀다. 느린 공유 폴더에서 늦게 닫히는 사이에 같은 번호로 다시 연 것을 빼지 않게 한다
    for (const [id] of gone) this.all.delete(id)
    await Promise.all(gone.map(([, x]) => this.close(x)))
  }
}
