/**
 * 미리 보기에만 쓰는 540p 파일. 그래픽 카드가 없는 컴퓨터에서 원본 대신 풀어 메모리를 줄인다.
 * 원본에서 언제든 다시 만들 수 있으므로 데이터 폴더에 두지 않는다. 그래서 백업에도, 폴더 옮기기에도 들어가지 않는다.
 * 한도를 넘으면 오래 쓰지 않은 것부터 지운다. 이름은 원본의 지문이라, 원본을 옮기거나 다른 프로젝트에서 열어도 다시 쓴다. Electron을 모른다
 */
import { type FileHandle, mkdir, open, readdir, rename, rm, stat, statfs, utimes } from 'node:fs/promises'
import { join } from 'node:path'
import type { Bytes, Light } from '../../../shared/tools/video'
import { readAt } from './read-at'
import { tr } from '../../../shared/i18n'

const GB = 1024 ** 3
const MOST = 4 * GB
/** 디스크에 이만큼은 남긴다 */
const ROOM = 3 * GB
/** 만드는 법을 바꾸면 올린다. 앞의 것은 쓰지 않고 치운다 */
const MADE = 1
const PRINT = /^[0-9a-f]{64}$/
const ID = /^light-([0-9a-f]{64})$/
const FILE = /^\d+-[0-9a-f]{64}\.mp4(\.part)?$/

export class Lights {
  /** 읽느라 열어 둔 것. 여기에 있는 것은 지우지 않는다 */
  private readonly opened = new Map<string, Promise<FileHandle>>()
  /** 만드는 중인 것 */
  private readonly making = new Set<string>()

  constructor(readonly dir: string, private most = MOST, private room = ROOM, private now: () => number = Date.now) {}

  private path = (print: string): string => join(this.dir, `${MADE}-${print}.mp4`)
  /** 만들어 둔 것이 있으면 번호와 크기를 준다. 방금 쓴 것으로 적어 늦게 지워지게 한다 */
  async find(print: string): Promise<Light | null> {
    if (!PRINT.test(print)) return null
    const path = this.path(print)
    const s = await stat(path).catch(() => null)
    if (!s?.isFile() || !s.size) return null
    const at = new Date(this.now())
    await utimes(path, at, at).catch(() => {})
    return { id: `light-${print}`, bytes: s.size }
  }
  static is = (id: unknown): id is string => typeof id === 'string' && ID.test(id)
  async read(id: string, from: number, to: number): Promise<Bytes> {
    const print = ID.exec(id)?.[1]
    if (!print) throw new Error(tr('열려 있지 않은 파일입니다.'))
    let file = this.opened.get(print)
    if (!file) {
      file = open(this.path(print), 'r')
      this.opened.set(print, file)
      file.catch(() => this.opened.delete(print))
    }
    return readAt(await file, from, to)
  }
  /** 쓸 자리. 이미 만드는 중이거나 디스크에 자리가 모자라면 null. 없어도 원본으로 볼 수 있다 */
  async begin(print: string): Promise<{ part: string; done(): Promise<void>; stop(): void } | null> {
    if (!PRINT.test(print) || this.making.has(print)) return null
    this.making.add(print)
    try {
      await mkdir(this.dir, { recursive: true })
      const s = await statfs(this.dir)
      if (s.bavail * s.bsize >= this.room) {
        const part = `${this.path(print)}.part`
        return {
          part,
          done: async () => {
            await this.shut(print)
            await rename(part, this.path(print))
            this.making.delete(print)
            await this.trim()
          },
          stop: () => void this.making.delete(print)
        }
      }
    } catch (e) {
      console.warn('미리 보기 파일의 자리를 마련하지 못했습니다', e)
    }
    this.making.delete(print)
    return null
  }
  private async shut(print: string): Promise<void> {
    const file = this.opened.get(print)
    this.opened.delete(print)
    await file?.then((f) => f.close()).catch(() => {})
  }
  /** 연 것을 모두 놓는다 */
  release = async (): Promise<void> => void (await Promise.all([...this.opened.keys()].map((p) => this.shut(p))))
  /** 열리지 않거나 상한 것 */
  async toss(print: string): Promise<void> {
    if (!PRINT.test(print)) return
    await this.shut(print)
    await rm(this.path(print), { force: true }).catch(() => {})
  }
  /** 이 폴더에서 우리가 만든 것만 */
  private names = async (): Promise<string[]> => (await readdir(this.dir).catch(() => [] as string[])).filter((n) => FILE.test(n))
  private busy = (name: string): boolean => [...this.opened.keys(), ...this.making].some((p) => name.includes(p))
  /** 한도 안에 들 때까지 오래 쓰지 않은 것부터 지운다 */
  async trim(): Promise<void> {
    const all = await Promise.all((await this.names()).map(async (name) => ({ name, s: await stat(join(this.dir, name)).catch(() => null) })))
    let sum = all.reduce((n, x) => n + (x.s?.size ?? 0), 0)
    for (const { name, s } of all.toSorted((a, b) => (a.s?.mtimeMs ?? 0) - (b.s?.mtimeMs ?? 0))) {
      if (sum <= this.most) return
      if (!s || this.busy(name)) continue
      if (await rm(join(this.dir, name), { force: true }).then(() => true, () => false)) sum -= s.size
    }
  }
  /** 쓰는 프로젝트가 없는 것, 만들다 만 것, 옛 방법으로 만든 것을 치운다 */
  async sweep(used: ReadonlySet<string>): Promise<void> {
    // 지운 프로젝트를 보느라 열어 둔 채일 수 있다
    for (const p of [...this.opened.keys()]) if (!used.has(p)) await this.shut(p)
    const mine = new Set([...used].map((p) => `${MADE}-${p}.mp4`))
    for (const name of await this.names()) if (!mine.has(name) && !this.busy(name)) await rm(join(this.dir, name), { force: true }).catch(() => {})
    await this.trim()
  }
}
