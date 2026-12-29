/**
 * 녹화와 영상, 회의 녹음의 큰 파일. 통째로 메모리에 올리지 않고 조금씩 읽고 쓴다.
 * 다 쓰기 전에는 이름이 '.'으로 시작한다. 도중에 꺼지면 그 파일이 남아 되살릴 수 있다. Electron을 모른다.
 */
import { tr } from '../../../shared/i18n'
import { constants } from 'node:fs'
import { copyFile, type FileHandle, link, mkdir, open, readdir, rename, rm, stat, statfs } from 'node:fs/promises'
import { basename, extname, join, parse } from 'node:path'
import { capturing } from './busy'

/** 한 번에 읽을 수 있는 크기. 화면이 큰 수를 적어 메모리를 다 쓰지 못하게 한다 */
const MOST = 16 * 1024 * 1024
/** 전원이 끊겨도 잃는 것이 적도록 이만큼마다 디스크에 내린다 */
const SYNC_EVERY = 5000
/** 지우지 못한 파일을 다시 지우는 간격과 횟수 */
const DROP_EVERY = 2000
const DROP_TRIES = 150
/** 영상은 mp4, 소리는 m4a. 도구는 제 것만 본다 */
export type MediaKind = '.mp4' | '.m4a'
const PART = /^\.쓰는중-(.+\.(?:mp4|m4a))$/
/** 다른 파일로 다시 만들 수 있는 것. 되살리지 않고 치운다 */
const SPARE = /^\.만드는중-(.+\.(?:mp4|m4a))$/

/** 디스크에 다 내려가면 true. 복사한 직후에는 메모리에만 있을 수 있어, 앞의 것을 지우기 전에 부른다 */
export async function flushed(path: string): Promise<boolean> {
  try {
    const f = await open(path, 'r+')
    await f.sync().finally(() => f.close())
    return true
  } catch {
    return false
  }
}
export interface MediaFile {
  name: string
  bytes: number
  /** 만든 때 */
  at: Date
}
interface Open {
  handle: FileHandle
  path: string
  /** 새로 쓰는 파일이면 다 쓴 뒤의 이름 */
  final: string | null
  owner: unknown
  synced: number
}

/** 같은 파일로 볼 이름. 윈도우와 맥은 대소문자를 가리지 않는다. 가리는 디스크에서는 덜 지울 뿐이다 */
export const alike = (name: string): string => name.normalize('NFC').toLowerCase()

export class MediaFiles {
  private readonly opened = new Map<number, Open>()
  /** 다 옮겼지만 아직 지우지 못한 것 */
  private readonly spent = new Set<string>()
  private seq = 0
  /** 치우기는 켠 뒤 한 번만 한다. 새로 만드는 것은 그 뒤에 만든다 */
  private swept: Promise<void> | null = null
  private readonly holders: (() => readonly string[])[] = []
  /** 새 영상 파일을 쓰는 동안에는 받아쓰기를 끈다 */
  private readonly making = capturing.flag('video')

  constructor(readonly dir: string, private now: () => number = Date.now) {}

  /** 폴더 안의 파일만 가리킨다 */
  path(name: string): string {
    if (typeof name !== 'string' || basename(name) !== name || !/\.(?:mp4|m4a)$/i.test(name) || /[\\/\0]/.test(name)) throw new Error(tr('파일 이름이 올바르지 않습니다.'))
    return join(this.dir, name)
  }
  /** 이 폴더의 파일을 원본으로 열어 둔 도구가 그 자리를 알린다. 알린 것은 지우지 않는다 */
  hold(paths: () => readonly string[]): void {
    this.holders.push(paths)
  }
  private readonly after: (() => void)[] = []
  /** 녹화를 휴지통으로 보낸 뒤 할 일. 도구가 켜져 있을 때만 듣는다 */
  onToss(fn: () => void): void {
    this.after.push(fn)
  }
  tossed(): void {
    for (const fn of this.after) fn()
  }
  isHeld(name: string): boolean {
    return this.holders.some((f) => f().some((p) => alike(basename(p)) === alike(name)))
  }
  private get(id: number, owner: unknown): Open {
    const f = this.opened.get(id)
    if (!f || f.owner !== owner) throw new Error(tr('열려 있지 않은 파일입니다.'))
    return f
  }

  // ── 쓰기 ──
  /** 다 쓰지 않은 새 파일이 있다 */
  writes = (kind: MediaKind = '.mp4'): boolean => [...this.opened.values()].some((f) => f.final !== null && extname(f.final).toLowerCase() === kind)
  /** owner: 이 파일을 쓸 창. 다른 창은 번호를 알아도 쓰지 못한다 · spare: 있는 파일로 만드는 것이라 남길 까닭이 없다 */
  async create(name: string, owner: unknown, spare = false): Promise<{ id: number; part: string }> {
    this.path(name)
    await this.swept
    await mkdir(this.dir, { recursive: true })
    const part = `.${spare ? '만드는중' : '쓰는중'}-${name}`
    const path = join(this.dir, part)
    const handle = await open(path, 'wx+')
    const id = ++this.seq
    this.opened.set(id, { handle, path, final: name, owner, synced: this.now() })
    this.making(this.writes())
    return { id, part }
  }
  async write(id: number, owner: unknown, at: number, bytes: Uint8Array): Promise<void> {
    const f = this.get(id, owner)
    if (!f.final) throw new Error(tr('읽기만 하는 파일입니다.'))
    if (!Number.isSafeInteger(at) || at < 0 || !(bytes instanceof Uint8Array)) throw new Error(tr('쓸 자리가 올바르지 않습니다.'))
    for (let done = 0; done < bytes.byteLength;) done += (await f.handle.write(bytes, done, bytes.byteLength - done, at + done)).bytesWritten
    if (this.now() - f.synced < SYNC_EVERY) return
    f.synced = this.now()
    await f.handle.datasync()
  }
  /** 이 폴더 밖의 파일. 자리는 앱이 정하고 화면에는 번호만 준다. fresh: 새로 쓴다. 다 쓰면 finish가 아니라 done을 부른다 */
  async openAt(path: string, owner: unknown, fresh = false): Promise<{ id: number; bytes: number }> {
    const handle = await open(path, fresh ? 'w+' : 'r')
    const id = ++this.seq
    this.opened.set(id, { handle, path, final: fresh ? basename(path) : null, owner, synced: this.now() })
    return { id, bytes: (await handle.stat()).size }
  }
  /** 이름을 바꾸지 않고 다 썼다고 한다 */
  async done(id: number, owner: unknown): Promise<void> {
    const f = this.get(id, owner)
    this.opened.delete(id)
    this.making(this.writes())
    await f.handle.sync().finally(() => f.handle.close())
  }
  /** 다 썼다. 같은 이름이 있으면 번호를 붙인다. bytes를 주면 그 뒤를 잘라 낸다 */
  async finish(id: number, owner: unknown, bytes?: number): Promise<string> {
    const f = this.get(id, owner)
    if (!f.final) throw new Error(tr('읽기만 하는 파일입니다.'))
    if (bytes !== undefined) await f.handle.truncate(bytes)
    await f.handle.sync()
    this.opened.delete(id)
    this.making(this.writes())
    await f.handle.close()
    return this.settle(f.path, f.final)
  }
  /** 이미 있는 파일은 덮어쓰지 않는다 */
  private async settle(from: string, name: string): Promise<string> {
    const { name: base, ext } = parse(name)
    for (let i = 1; ; i++) {
      const to = i === 1 ? name : `${base} (${i})${ext}`
      // 곧 지울 이름을 다시 쓰면 새 파일이 지워진다
      if (this.spent.has(to)) continue
      if (await this.take(from, join(this.dir, to))) return to
    }
  }
  private async take(from: string, to: string): Promise<boolean> {
    try {
      // 이름만 하나 더 붙인다. 그 이름이 있으면 실패하므로 덮어쓸 일이 없다
      await link(from, to)
    } catch (e) {
      const { code } = e as NodeJS.ErrnoException
      if (code === 'EEXIST') return false
      // 이름을 더 붙일 수 없는 디스크(exFAT, 공유 폴더)
      if (await stat(to).then(() => true, () => false)) return false
      await rename(from, to)
      return true
    }
    await this.drop(from)
    return true
  }
  /**
   * 다른 곳에 남은 것이 확실한 파일을 치운다. 윈도우는 미리 보기가 쥐고 있는 파일을 지우지 못하므로 놓을 때까지 다시 한다.
   * 끝내 못 지우면 다음에 켰을 때 다시 보일 뿐이고 잃는 것은 없다.
   */
  private async drop(path: string, tries = 0): Promise<void> {
    // 기다리는 사이에 편집기가 원본으로 열었을 수도 있다
    if (this.isHeld(basename(path))) return void this.spent.delete(basename(path))
    try {
      await rm(path, { force: true })
      this.spent.delete(basename(path))
    } catch {
      this.spent.add(basename(path))
      if (tries < DROP_TRIES) setTimeout(() => void this.drop(path, tries + 1), DROP_EVERY).unref()
    }
  }

  // ── 읽기 ──
  async open(name: string, owner: unknown): Promise<{ id: number; bytes: number }> {
    const path = PART.test(name) ? join(this.dir, basename(name)) : this.path(name)
    const handle = await open(path, 'r')
    const id = ++this.seq
    this.opened.set(id, { handle, path, final: null, owner, synced: 0 })
    return { id, bytes: (await handle.stat()).size }
  }
  async read(id: number, owner: unknown, from: number, to: number): Promise<Uint8Array<ArrayBuffer>> {
    const f = this.get(id, owner)
    if (!Number.isSafeInteger(from) || !Number.isSafeInteger(to) || from < 0 || to < from || to - from > MOST) throw new Error(tr('읽을 자리가 올바르지 않습니다.'))
    const out = new Uint8Array(to - from)
    let done = 0
    while (done < out.byteLength) {
      const { bytesRead } = await f.handle.read(out, done, out.byteLength - done, from + done)
      if (!bytesRead) break
      done += bytesRead
    }
    return done === out.byteLength ? out : out.slice(0, done)
  }
  async close(id: number, owner: unknown): Promise<void> {
    const f = this.get(id, owner)
    this.opened.delete(id)
    this.making(this.writes())
    const empty = !!f.final && !(await f.handle.stat()).size
    await f.handle.close()
    // 시작하지 않고 그만둔 것과, 다시 만들 수 있는 것은 남기지 않는다
    if (f.final && (empty || SPARE.test(basename(f.path)))) await rm(f.path, { force: true })
  }
  /** 창이 닫혔다. 쓰던 파일은 끝내지 못한 것으로 남는다 */
  async closeAll(owner: unknown): Promise<void> {
    for (const [id, f] of [...this.opened]) if (f.owner === owner) await this.close(id, owner).catch(() => {})
  }

  // ── 폴더 ──
  private async files(want: (name: string) => boolean): Promise<MediaFile[]> {
    const names = await readdir(this.dir).catch(() => [] as string[])
    const out: MediaFile[] = []
    for (const n of names.filter(want)) {
      const s = await stat(join(this.dir, n)).catch(() => null)
      if (s?.isFile()) out.push({ name: n.normalize('NFC'), bytes: s.size, at: s.birthtimeMs ? s.birthtime : s.mtime })
    }
    return out.sort((a, b) => b.at.getTime() - a.at.getTime())
  }
  list = (kind: MediaKind = '.mp4'): Promise<MediaFile[]> => this.files((n) => !n.startsWith('.') && extname(n).toLowerCase() === kind && !this.spent.has(n.normalize('NFC')))
  /** 끝내지 못한 것. 지금 쓰고 있는 것은 뺀다 */
  async unfinished(kind: MediaKind = '.mp4'): Promise<MediaFile[]> {
    const busy = new Set([...this.opened.values()].map((f) => basename(f.path).normalize('NFC')))
    const all = await this.files((n) => PART.test(n.normalize('NFC')) && extname(n).toLowerCase() === kind && !busy.has(n.normalize('NFC')))
    return all.filter((f) => f.bytes > 0 && !this.spent.has(f.name))
  }
  /** 끝내지 못한 파일에 제 이름을 붙인다 */
  async rescue(part: string): Promise<string> {
    const m = PART.exec(part)
    if (!m) throw new Error(tr('되살릴 파일이 아닙니다.'))
    return this.settle(join(this.dir, part), m[1]!)
  }
  /** 끝내지 못한 파일을 버린다. 되살린 뒤에 남은 것이나 사용자가 버리겠다고 한 것만 */
  async abandon(part: string): Promise<void> {
    if (!PART.test(part)) throw new Error(tr('되살릴 파일이 아닙니다.'))
    await this.drop(join(this.dir, part))
  }
  /** 앞서 켰을 때 만들다 만 것을 치운다 */
  sweep = (): Promise<void> => (this.swept ??= this.clean())
  private async clean(): Promise<void> {
    const busy = new Set([...this.opened.values()].map((f) => basename(f.path)))
    for (const n of await readdir(this.dir).catch(() => [] as string[])) {
      if (SPARE.test(n.normalize('NFC')) && !busy.has(n)) await rm(join(this.dir, n), { force: true }).catch(() => {})
    }
  }
  /** 다른 자리에 같은 것이 있는 파일을 지운다. 바로 지우지 못해도 실패로 보지 않는다. 옮기는 일은 이미 끝났다 */
  async remove(name: string): Promise<void> {
    await this.drop(this.path(name))
  }
  /** 남은 자리(바이트) */
  async room(): Promise<number> {
    await mkdir(this.dir, { recursive: true })
    const s = await statfs(this.dir)
    return s.bavail * s.bsize
  }
  /** to: 부르는 쪽이 마련한 임시 자리 */
  copyTo = (name: string, to: string): Promise<void> => copyFile(this.path(name), to, constants.COPYFILE_FICLONE)
}
const known = new Map<string, MediaFiles>()
/** 같은 폴더를 쓰는 도구는 하나를 함께 쓴다. 따로 만들면 다른 도구가 쓰고 있는 파일인지 모르고 치운다 */
export function mediaFilesIn(dir: string): MediaFiles {
  const files = known.get(dir) ?? new MediaFiles(dir)
  known.set(dir, files)
  return files
}
