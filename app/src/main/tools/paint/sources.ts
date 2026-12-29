/** 켤 때 받은 파일과, 방금 만든 파일. 화면에는 번호와 이름만 알리고 자리는 여기에만 둔다. Electron에 의존하지 않는다 */
import { randomUUID } from 'node:crypto'
import { open, realpath, readFile, rename, rm, stat } from 'node:fs/promises'
import { basename, dirname, extname, join } from 'node:path'
import type { Bytes, PictureFormat, Spot } from '../../../shared/tools/paint'
import { isMoving } from '../../services/image-edit'
import { why } from '../common/said'
import { tr } from '../../../shared/i18n'

/** 여는 파일의 크기. 압축하지 않은 5천만 점의 그림이 들어간다 */
const MOST = 250 * 1024 * 1024
const FORMATS: Record<string, PictureFormat> = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' }
const formatOf = (path: string): PictureFormat | null => FORMATS[extname(path).toLowerCase()] ?? null

interface Source {
  path: string
  /** 마지막으로 읽거나 쓴 뒤에 파일이 바뀌었는지 보는 값 */
  stamp: string
  made: boolean
  /** 움직이는 그림. 덮어쓰면 첫 장만 남으므로 바꾸지 않는다 */
  moving: boolean
}
async function stampOf(path: string): Promise<string> {
  const { mtimeNs, size } = await stat(path, { bigint: true })
  return `${mtimeNs}-${size}`
}

export class Sources {
  private readonly all = new Map<number, Source>()
  private seq = 0
  /** 쓰는 중인 일. 앱을 끝내기 전에 기다린다 */
  private readonly writing = new Set<Promise<unknown>>()

  private put(x: Source): Spot {
    const id = ++this.seq
    this.all.set(id, x)
    return this.spotOf(id, x)
  }
  private spotOf(id: number, x: Source): Spot {
    return { id, name: basename(x.path), made: x.made, writable: !x.moving && formatOf(x.path) !== null }
  }
  async read(path: string): Promise<{ spot: Spot; bytes: Bytes; moving: boolean }> {
    try {
      const { size } = await stat(path)
      if (size > MOST) throw new Error(tr('파일이 너무 큽니다.'))
      // 읽는 사이에 바뀌면 다음에 덮어쓰지 않게 값을 먼저 읽는다
      const stamp = await stampOf(path)
      const bytes = new Uint8Array(await readFile(path))
      const moving = isMoving(bytes)
      return { spot: this.put({ path, stamp, made: false, moving }), bytes, moving }
    } catch (e) {
      throw new Error(tr('‘{basename}’을 열지 못했습니다. {why}', { basename: basename(path), why: why(e) }))
    }
  }
  /** 저장 폴더나 고른 자리에 새로 만든 파일 */
  async made(path: string): Promise<Spot> {
    const stamp = await stampOf(path)
    // 연 파일의 자리를 골라 저장했으면 그 파일이다. 원래 파일이 따로 남아 있다고 말하지 않는다
    const old = [...this.all].find(([, x]) => x.path === path)
    if (!old) return this.put({ path, stamp, made: true, moving: false })
    Object.assign(old[1], { stamp, moving: false })
    return this.spotOf(...old)
  }
  pathOf(id: number): string {
    const x = this.all.get(id)
    if (!x) throw new Error(tr('어느 파일인지 알 수 없습니다. 다른 이름으로 저장하세요.'))
    return x.path
  }
  /** 있던 자리에 덮어쓴다. 사람이 골랐을 때만 부른다. 임시 자리에 다 쓴 뒤 이름을 바꾸므로 도중에 꺼져도 앞의 파일이 남는다 */
  async write(id: number, bytes: Bytes, format: PictureFormat): Promise<void> {
    const x = this.all.get(id)
    const name = basename(this.pathOf(id))
    if (!x || formatOf(x.path) !== format) throw new Error(tr('‘{name}’의 형식으로는 저장할 수 없습니다. 다른 이름으로 저장하세요.', { name }))
    const work = this.replace(x, bytes)
    this.writing.add(work)
    try {
      await work
    } catch (e) {
      throw new Error(tr('‘{name}’에 저장하지 못했습니다. 그 파일은 그대로 있습니다. {why}', { name, why: why(e) }))
    } finally {
      this.writing.delete(work)
    }
  }
  private async replace(x: Source, bytes: Bytes): Promise<void> {
    // 바로가기(심볼릭 링크)를 파일로 바꿔 놓지 않는다
    const path = await realpath(x.path)
    const part = join(dirname(path), `.${randomUUID()}.part`)
    try {
      const { mode } = await stat(path)
      const file = await open(part, 'wx', mode)
      try {
        await file.writeFile(bytes)
        await file.sync()
      } finally {
        await file.close()
      }
      if ((await stampOf(path)) !== x.stamp) throw new Error(tr('그사이 다른 프로그램이 파일을 바꿨습니다. 고친 것은 그대로이니 다른 이름으로 저장하세요.'))
      await rename(part, path)
    } catch (e) {
      await rm(part, { force: true })
      throw e
    }
    // 이미 바꿨다. 값을 읽지 못하면 다음에 덮어쓰기 전에 멈춘다
    x.stamp = await stampOf(path).catch(() => '')
  }
  /** 쓰던 것을 다 쓸 때까지 기다린다 */
  async rest(): Promise<void> {
    await Promise.allSettled(this.writing)
  }
  clear(): void {
    this.all.clear()
  }
}
