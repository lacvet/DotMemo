/** 만드는 영상의 파일. 임시 이름으로 쓰다가 다 되면 제 이름을 붙인다. 그만두거나 창이 죽으면 남기지 않는다 */
import { rmSync } from 'node:fs'
import { type FileHandle, open, rm } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import type { Bytes, Made } from '../../../shared/tools/video'
import { capturing } from '../common/busy'
import type { MediaFiles } from '../common/media-files'
import { said } from '../common/said'
import type { Leftovers } from './leftovers'
import type { Lights } from './lights'
import { readAt } from './read-at'
import { tr, } from '../../../shared/i18n'

/** 쓰는 길 하나 */
interface Out {
  /** 임시 자리 */
  part: string
  write(at: number, bytes: Uint8Array): Promise<void>
  read(from: number, to: number): Promise<Bytes>
  /** 제 이름을 붙이고 그 자리를 준다. bytes: 파일의 크기. 도중에 처음부터 다시 만들었으면 그 뒤에 앞의 것이 남아 있어 잘라 낸다 */
  keep(bytes: number): Promise<Done>
  stop(): Promise<void>
  /** 뒤에서 저절로 만드는 것이다. 앱을 끝내거나 폴더를 옮기려고 할 때 묻지 않는다 */
  quiet?: boolean
}
/** 다 만든 것. name이 있으면 녹화 폴더에 있는 것이다 */
export interface Done {
  path: string
  name: string | null
}
const GONE = Symbol('gone')
const overFile = (file: FileHandle): Pick<Out, 'write' | 'read'> => ({
  async write(at, bytes) {
    for (let done = 0; done < bytes.byteLength;) done += (await file.write(bytes, done, bytes.byteLength - done, at + done)).bytesWritten
  },
  read: (from, to) => readAt(file, from, to)
})

/** save: 임시 자리를 주면 거기에 다 쓸 때까지 기다렸다가 이름을 붙이는 쪽(ToolHost.saveFile, saveAs) */
async function overHost(save: (writing: (part: string) => Promise<void>) => Promise<string | null>, left: Leftovers): Promise<Out | null> {
  const opened = Promise.withResolvers<{ file: FileHandle; part: string } | null>()
  const over = Promise.withResolvers<void>()
  const saved = save(async (part) => {
    await left.add(part)
    const file = await open(part, 'w+')
    opened.resolve({ file, part })
    try {
      await over.promise
      await file.sync()
    } finally {
      await file.close()
    }
  })
  saved.then(() => opened.resolve(null), (e: unknown) => opened.reject(e))
  over.promise.catch(() => {})
  const got = await opened.promise
  if (!got) return null
  const { file, part } = got
  // 이름이 붙었거나 치워졌다
  void saved.catch(() => {}).then(() => left.drop(part))
  return {
    part, ...overFile(file),
    async keep(bytes) {
      await file.truncate(bytes)
      over.resolve()
      const path = await saved
      if (path === null) throw new Error(tr('파일을 저장하지 못했습니다.'))
      return { path, name: null }
    },
    async stop() {
      over.reject(GONE)
      await saved.catch((e: unknown) => { if (e !== GONE) console.error('만들던 파일을 치우지 못했습니다', e) })
    }
  }
}
/** 기록에 붙일 것은 녹화 폴더에 만든다. 크면 거기에 두고 링크로 넣는다 */
async function overMedia(files: MediaFiles, name: string): Promise<Out> {
  const owner = {}
  const { id, part } = await files.create(name, owner, true)
  return {
    part: join(files.dir, part),
    write: (at, bytes) => files.write(id, owner, at, bytes),
    read: (from, to) => files.read(id, owner, from, to),
    async keep(bytes) {
      const made = await files.finish(id, owner, bytes)
      return { path: files.path(made), name: made }
    },
    stop: () => files.closeAll(owner)
  }
}

/** 미리 보기에만 쓰는 작은 파일 */
async function overLight(lights: Lights, print: string): Promise<Out | null> {
  const spot = await lights.begin(print)
  if (!spot) return null
  const { part, done, stop } = spot
  const drop = async (file?: FileHandle): Promise<void> => {
    await file?.close().catch(() => {})
    await rm(part, { force: true }).catch(() => {})
    stop()
  }
  const file = await open(part, 'w+').catch(async (e: unknown) => {
    await drop()
    throw e
  })
  return {
    part, quiet: true, ...overFile(file),
    async keep(bytes) {
      try {
        await file.truncate(bytes)
        await file.sync()
        await file.close()
        await done()
      } catch (e) {
        await drop(file)
        throw e
      }
      return { path: part, name: null }
    },
    stop: () => drop(file)
  }
}

export class Outs {
  private readonly open = new Map<number, Out>()
  private readonly done = new Map<number, Done>()
  private seq = 0
  /** 사용자가 만들라고 한 것을 만드는 동안에는 받아쓰기를 끈다 */
  private readonly making = capturing.flag('video')

  constructor(private left: Leftovers) {}

  /** 사용자가 만들라고 한 것을 만드는 중이다 */
  get busy(): boolean {
    return [...this.open.values()].some((x) => !x.quiet)
  }
  private add(out: Out): number {
    const id = ++this.seq
    this.open.set(id, out)
    this.making(this.busy)
    return id
  }
  async toHost(save: Parameters<typeof overHost>[0]): Promise<number | null> {
    const out = await overHost(save, this.left)
    return out && this.add(out)
  }
  toMedia = async (files: MediaFiles, name: string): Promise<number> => this.add(await overMedia(files, name))
  async toLight(lights: Lights, print: string): Promise<number | null> {
    const out = await overLight(lights, print)
    return out && this.add(out)
  }
  private get(id: number): Out {
    const out = this.open.get(id)
    if (!out) throw new Error(tr('만들고 있는 파일이 아닙니다.'))
    return out
  }
  async write(id: number, at: number, bytes: unknown): Promise<void> {
    if (!Number.isSafeInteger(at) || at < 0 || !(bytes instanceof Uint8Array)) throw new Error(tr('쓸 자리가 올바르지 않습니다.'))
    await said(this.get(id).write(at, bytes))
  }
  async check(id: number, from: number, to: number): Promise<Bytes> {
    return said(this.get(id).read(from, to))
  }
  async keep(id: number, bytes: number): Promise<Made> {
    const out = this.get(id)
    if (!Number.isSafeInteger(bytes) || bytes <= 0) throw new Error(tr('파일의 크기가 올바르지 않습니다.'))
    this.open.delete(id)
    const made = await said(out.keep(bytes)).finally(() => this.making(this.busy))
    return this.made(made, id)
  }
  /** 이미 다 쓴 작은 파일 */
  made(x: Done, id = ++this.seq): Made {
    this.done.set(id, x)
    return { id, file: basename(x.path), folder: basename(dirname(x.path)) }
  }
  of(id: number): Done {
    const x = this.done.get(id)
    if (!x) throw new Error(tr('만든 파일을 찾지 못했습니다.'))
    return x
  }
  async stop(id: number): Promise<void> {
    const out = this.open.get(id)
    this.open.delete(id)
    this.making(this.busy)
    await out?.stop()
  }
  async stopAll(): Promise<void> {
    await Promise.all([...this.open.keys()].map((id) => this.stop(id)))
  }
  /** 앱이 끝나고 있어 기다릴 수 없다. 지금 치운다. 못 치운 것은 다음에 켤 때 치운다 */
  dropNow(): void {
    for (const { part } of this.open.values()) {
      try {
        rmSync(part, { force: true })
      } catch (e) {
        console.error('만들던 파일을 치우지 못했습니다', e)
      }
    }
  }
}
