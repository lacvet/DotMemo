/** 5.18.1과 5.18.2의 src/main/tools/video/projects.ts 그대로(가져오는 자리만 바꿈). 새 판의 프로젝트를 예전 버전이 열 때만 쓴다. 고치지 않는다 */
/**
 * 프로젝트 파일. 프로젝트마다 폴더 하나를 두고, 고칠 때마다 임시 파일에 다 쓴 뒤 이름을 바꾼다. 도중에 꺼져도 앞의 것이나 뒤의 것이 온전하다.
 * 5분마다 한 벌을 따로 남겨, 파일이 상하면 그것으로 연다. 원본 영상은 여기에 없고 자리만 적는다. Electron을 모른다.
 */
import { randomUUID } from 'node:crypto'
import { copyFile, type FileHandle, mkdir, open, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { NewerProject, readProject } from './video-project-5.18'
import { PROJECT_COPY as COPY, PROJECT_FILE as FILE, PROJECT_ID as ID } from '../../../../../src/main/tools/common/media-uses'
import type { Spot } from '../../../../../src/main/tools/video/sources'

const PICTURE = 'picture.jpg'
const COPY_EVERY = 5 * 60_000
const COPIES = 10
/** 백신이나 백업이 잠깐 쥐고 있으면 조금 뒤에 다시 해 본다 (ms) */
const HELD = [100, 200, 400, 800]
/** 기다려도 달라지지 않는 까닭 */
const HOPELESS: readonly unknown[] = ['ENOENT', 'ENOSPC', 'EDQUOT', 'EROFS']

/** 파일에 적는 것. 창이 준 프로젝트와, 주 프로세스만 아는 원본의 자리 */
export interface Stored {
  project: string
  long: number
  places: Record<string, Spot>
}
export interface Found {
  id: string
  at: number
  /** newer: 더 새로운 앱이 만들어 이름만 안다 · broken: 남겨 둔 벌까지 읽지 못했다. 그때만 stored가 null이다 */
  state: 'ok' | 'newer' | 'broken'
  stored: Stored | null
}
const codeOf = (e: unknown): string | undefined => (e as NodeJS.ErrnoException).code
/** 없거나 자리가 모자란 것은 바로 던지고, 다른 까닭이면 몇 번 다시 해 본다 */
async function patient<T>(work: () => Promise<T>): Promise<T> {
  for (const ms of HELD) {
    try {
      return await work()
    } catch (e) {
      if (HOPELESS.includes(codeOf(e))) throw e
      await new Promise((r) => setTimeout(r, ms))
    }
  }
  return work()
}
const isSpot = (x: unknown): x is Spot => {
  const s = x as Partial<Spot> | null
  return typeof s === 'object' && s !== null && typeof s.path === 'string' && (s.inside === undefined || typeof s.inside === 'string') && typeof s.print === 'string' && Number.isFinite(s.bytes) && Number.isFinite(s.at)
}
/** 읽을 수 없으면 던진다. 프로젝트의 모양까지 확인한다 */
function parse(text: string): Stored {
  let x: Partial<Stored> | null
  try {
    x = JSON.parse(text) as Partial<Stored> | null
  } catch {
    throw new Error('프로젝트 파일이 상했습니다.')
  }
  if (typeof x?.project !== 'string' || typeof x.places !== 'object' || x.places === null || !Object.values(x.places).every(isSpot)) throw new Error('프로젝트 파일이 상했습니다.')
  readProject(x.project)
  return { project: x.project, long: Number(x.long) || 0, places: x.places }
}
async function written(file: FileHandle, text: string): Promise<void> {
  try {
    await file.writeFile(text)
    // 이름을 바꾼 뒤에 전원이 끊겨도 빈 파일이 남지 않게 먼저 디스크에 내린다
    await file.sync()
  } finally {
    await file.close()
  }
}

export class Projects {
  /** 프로젝트마다 앞의 일이 끝난 뒤에 하나씩 쓴다 */
  private readonly tails = new Map<string, Promise<unknown>>()
  /** 마지막으로 한 벌을 남긴 때 */
  private readonly copied = new Map<string, number>()

  constructor(private dir: () => string, private now: () => number = Date.now) {}

  folder(id: string): string {
    if (typeof id !== 'string' || !ID.test(id)) throw new Error('프로젝트의 번호가 맞지 않습니다.')
    return join(this.dir(), id)
  }
  /** 폴더는 처음 저장할 때 만든다. 열기만 하고 닫으면 남는 것이 없다 */
  begin = (): string => randomUUID()

  private queue<R>(id: string, work: () => Promise<R>): Promise<R> {
    const next = (this.tails.get(id) ?? Promise.resolve()).then(work)
    const tail = next.catch(() => {})
    this.tails.set(id, tail)
    void tail.then(() => { if (this.tails.get(id) === tail) this.tails.delete(id) })
    return next
  }
  /** 상한 것으로 덮어쓰지 않게 읽어 본 뒤에 쓴다 */
  save(id: string, stored: Stored): Promise<void> {
    const dir = this.folder(id)
    const text = JSON.stringify(stored)
    parse(text)
    return this.queue(id, async () => {
      await mkdir(dir, { recursive: true })
      await this.copy(id, dir)
      const part = join(dir, `${FILE}.part`)
      await written(await patient(() => open(part, 'w')), text)
      await patient(() => rename(part, join(dir, FILE)))
    })
  }
  /** 지금 있는 것을 한 벌 남긴다. 남기지 못해도 저장은 한다 */
  private async copy(id: string, dir: string): Promise<void> {
    try {
      const names = (await readdir(dir)).filter((n) => COPY.test(n)).sort((a, b) => timeOf(b) - timeOf(a))
      const last = this.copied.get(id) ?? (names[0] ? timeOf(names[0]) : 0)
      if (this.now() - last < COPY_EVERY) return
      // 처음 저장할 때는 남길 것이 없다. 상한 것은 남기지 않는다
      const good = await readFile(join(dir, FILE), 'utf8').then((t) => parse(t) && true, () => false)
      if (!good) return void this.copied.set(id, this.now())
      await copyFile(join(dir, FILE), join(dir, `copy-${this.now()}.json`))
      this.copied.set(id, this.now())
      for (const n of names.slice(COPIES - 1)) await rm(join(dir, n), { force: true })
    } catch (e) {
      console.error('프로젝트를 한 벌 남기지 못했습니다', e)
    }
  }
  /** 남겨 둔 벌의 이름. 새것부터 */
  private copies = async (id: string): Promise<string[]> =>
    (await readdir(this.folder(id)).catch(() => [] as string[])).filter((n) => COPY.test(n)).sort((a, b) => timeOf(b) - timeOf(a))
  /** at: 상해서 앞서 남긴 것으로 열었으면 그것을 남긴 때 */
  async open(id: string): Promise<{ stored: Stored; at: number | null }> {
    const dir = this.folder(id)
    await this.tails.get(id)
    const path = join(dir, FILE)
    let why: unknown
    // 읽지 못한 것은 상한 것이 아니다. 앞의 것으로 열면 새로 고친 것을 덮어쓴다
    const text = await patient(() => readFile(path, 'utf8')).catch((e: unknown) => {
      if (codeOf(e) !== 'ENOENT') throw e
      why = e
      return null
    })
    if (text !== null) {
      try {
        return { stored: parse(text), at: null }
      } catch (e) {
        why = e
      }
    }
    // 더 새로운 앱이 만든 것은 상한 것이 아니다. 예전 것으로 열면 새로 고친 것을 잃는다
    if (why instanceof NewerProject) throw why
    for (const n of await this.copies(id)) {
      const stored = await readFile(join(dir, n), 'utf8').then(parse).catch(() => null)
      if (!stored) continue
      // 상한 것도 지우지 않는다. 옮기지 못하면 다음 저장이 덮어쓰므로 열지 않는다
      if (text !== null) await patient(() => rename(path, join(dir, `broken-${this.now()}.json`)))
      return { stored, at: timeOf(n) }
    }
    if (codeOf(why) === 'ENOENT') throw new Error('프로젝트를 찾지 못했습니다. 지웠거나 옮긴 것 같습니다.')
    throw why
  }
  async has(id: string): Promise<boolean> {
    return (await readdir(this.folder(id)).catch(() => [] as string[])).some((n) => n === FILE || COPY.test(n))
  }
  /** 새것부터. 읽을 수 없는 것도 알려야 찾아서 치울 수 있다 */
  async list(): Promise<Found[]> {
    const names = await readdir(this.dir()).catch(() => [] as string[])
    const out = await Promise.all(names.filter((n) => ID.test(n)).map(async (id): Promise<Found[]> => {
      try {
        return [{ id, ...(await this.peek(id)) }]
      } catch (e) {
        if (codeOf(e) === 'ENOENT' && !(await this.has(id))) return []
        console.error('프로젝트를 읽지 못했습니다', e)
        const at = await stat(this.folder(id)).then((x) => x.mtimeMs, () => 0)
        return [{ id, at, state: 'broken', stored: null }]
      }
    }))
    return out.flat().sort((a, b) => b.at - a.at)
  }
  count = async (): Promise<number> => (await readdir(this.dir()).catch(() => [] as string[])).filter((n) => ID.test(n)).length
  /** 목록에 보일 것만 읽는다. 상한 것은 열 때 되살린다 */
  private async peek(id: string): Promise<Omit<Found, 'id'>> {
    const path = join(this.folder(id), FILE)
    try {
      const text = await readFile(path, 'utf8')
      const { mtimeMs: at } = await stat(path)
      try {
        return { stored: parse(text), at, state: 'ok' }
      } catch (e) {
        if (e instanceof NewerProject) return { stored: JSON.parse(text) as Stored, at, state: 'newer' }
        throw e
      }
    } catch (e) {
      for (const n of await this.copies(id)) {
        const stored = await readFile(join(this.folder(id), n), 'utf8').then(parse).catch(() => null)
        if (stored) return { stored, at: timeOf(n), state: 'ok' }
      }
      throw e
    }
  }
  /** 프로젝트가 있을 때만 적는다. 지운 뒤에 그림만 남지 않게 차례를 지킨다 */
  draw = (id: string, picture: Uint8Array): Promise<void> => this.queue(id, async () => {
    if (await this.has(id)) await writeFile(join(this.folder(id), PICTURE), picture)
  })
  picture = (id: string): Promise<Buffer | null> => readFile(join(this.folder(id), PICTURE)).catch(() => null)
  /** 쓰던 것이 끝난 뒤에 치운다. bin: 컴퓨터의 휴지통으로 보낸다 */
  toss = (id: string, bin: (path: string) => Promise<void>): Promise<void> => this.queue(id, () => bin(this.folder(id)))
  /** 쓰던 것을 다 쓸 때까지 기다린다 */
  async rest(): Promise<void> {
    await Promise.all(this.tails.values())
  }
}
const timeOf = (name: string): number => Number(COPY.exec(name)?.[1] ?? 0)
