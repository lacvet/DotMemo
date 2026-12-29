/** 큰 파일 쓰기. 도중에 꺼져도 남고, 있는 파일은 덮지 않아야 한다 */
import { rmSync } from 'node:fs'
import { mkdtemp, readdir, readFile, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MediaFiles } from '../../../../src/main/tools/common/media-files'

/** 윈도우에서 다른 곳이 파일을 쥐고 있는 때 */
const stuck = vi.hoisted(() => ({ on: false }))
vi.mock('node:fs/promises', async (load) => {
  const real = await load<typeof import('node:fs/promises')>()
  const rm: typeof real.rm = async (...a) => {
    if (stuck.on) throw Object.assign(new Error('쥐고 있음'), { code: 'EBUSY' })
    return real.rm(...a)
  }
  return { ...real, rm }
})
const me = { win: 1 }
const other = { win: 2 }
const bytes = (...n: number[]): Uint8Array => new Uint8Array(n)
let root = ''
let dir = ''
let files: MediaFiles
beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'snotion-media-'))
  dir = join(root, 'media')
  files = new MediaFiles(dir)
})
// 바깥 폴더까지 지운다. 위에서 바꿔 끼운 rm은 쓰지 않는다
afterEach(async () => {
  await Promise.all([files.closeAll(me), files.closeAll(other)])
  rmSync(root, { recursive: true, force: true })
})

describe('큰 파일 쓰기', () => {
  it('자리를 옮겨 가며 쓰고, 다 쓰면 제 이름이 된다', async () => {
    const { id, part } = await files.create('녹화.mp4', me)
    expect(await readdir(dir)).toEqual([part])
    await files.write(id, me, 4, bytes(5, 6))
    await files.write(id, me, 0, bytes(1, 2, 3, 4))
    expect(await files.finish(id, me)).toBe('녹화.mp4')
    expect([...(await readFile(join(dir, '녹화.mp4')))]).toEqual([1, 2, 3, 4, 5, 6])
    expect(await readdir(dir)).toHaveLength(1)
  })
  it('같은 이름이 있으면 번호를 붙이고 앞의 것은 그대로 둔다', async () => {
    for (const n of [1, 2, 3]) {
      const { id } = await files.create('녹화.mp4', me)
      await files.write(id, me, 0, bytes(n))
      await files.finish(id, me)
    }
    expect((await files.list()).map((f) => f.name).sort()).toEqual(['녹화 (2).mp4', '녹화 (3).mp4', '녹화.mp4'])
    expect([...(await readFile(join(dir, '녹화.mp4')))]).toEqual([1])
  })
  it('다른 창은 번호를 알아도 쓰고 읽지 못한다', async () => {
    const { id } = await files.create('녹화.mp4', me)
    await expect(files.write(id, other, 0, bytes(1))).rejects.toThrow('열려 있지 않은')
    await expect(files.read(id, other, 0, 1)).rejects.toThrow('열려 있지 않은')
    await expect(files.finish(id, other)).rejects.toThrow('열려 있지 않은')
  })
  it('폴더 밖과 다른 형식은 가리키지 못한다', async () => {
    for (const name of ['../밖.mp4', 'a/b.mp4', 'a\\b.mp4', '/etc/x.mp4', '녹화.exe', '', '..'])
      await expect(files.create(name, me), name).rejects.toThrow('이름')
    await expect(files.open('../../snotion.db', me)).rejects.toThrow('이름')
    await expect(files.rescue('녹화.mp4')).rejects.toThrow('되살릴')
    await expect(files.abandon('녹화.mp4')).rejects.toThrow('되살릴')
    await expect(files.rescue('.쓰는중-../밖.mp4')).rejects.toThrow()
  })
  it('이상한 자리에는 쓰지 않고, 너무 많이 읽지 않는다', async () => {
    const { id } = await files.create('녹화.mp4', me)
    for (const at of [-1, 0.5, Number.NaN, Number.MAX_VALUE]) await expect(files.write(id, me, at, bytes(1))).rejects.toThrow('쓸 자리')
    await files.write(id, me, 0, bytes(1, 2, 3))
    await expect(files.read(id, me, 0, 2 ** 40)).rejects.toThrow('읽을 자리')
    expect([...(await files.read(id, me, 1, 10))]).toEqual([2, 3])
  })
})

describe('끝내지 못한 파일', () => {
  it('창이 닫히면 쓴 데까지 남고, 되살리면 제 이름이 된다', async () => {
    const { id, part } = await files.create('녹화.mp4', me)
    await files.write(id, me, 0, bytes(1, 2))
    expect(await files.unfinished()).toEqual([])
    await files.closeAll(me)
    const left = await files.unfinished()
    expect(left.map((f) => [f.name, f.bytes])).toEqual([[part, 2]])
    expect(await files.list()).toEqual([])
    const again = await files.open(part, other)
    expect([...(await files.read(again.id, other, 0, again.bytes))]).toEqual([1, 2])
    await files.close(again.id, other)
    expect(await files.rescue(part)).toBe('녹화.mp4')
    expect(await files.unfinished()).toEqual([])
  })
  it('미리 보기가 쥐고 있어 지우지 못해도 하나만 남기고, 놓으면 지운다', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout'] })
    try {
      const { id, part } = await files.create('녹화.mp4', me)
      await files.write(id, me, 0, bytes(1, 2, 3))
      stuck.on = true
      expect(await files.finish(id, me)).toBe('녹화.mp4')
      expect((await readdir(dir)).map((n) => n.normalize('NFC')).sort()).toEqual([part, '녹화.mp4'].sort())
      // 다 옮긴 것이라 되살리겠다고 하지 않는다
      expect(await files.unfinished()).toEqual([])
      stuck.on = false
      await vi.advanceTimersByTimeAsync(2000)
    } finally {
      stuck.on = false
      vi.useRealTimers()
    }
    await vi.waitFor(async () => expect(await readdir(dir)).toHaveLength(1))
  })
  it('옮긴 뒤 바로 지우지 못해도 실패로 보지 않고, 그 이름을 새 파일에 쓰지 않는다', async () => {
    const make = async (): Promise<string> => {
      const { id } = await files.create('자름.mp4', me)
      await files.write(id, me, 0, bytes(1))
      return files.finish(id, me)
    }
    expect(await make()).toBe('자름.mp4')
    vi.useFakeTimers({ toFake: ['setTimeout'] })
    try {
      stuck.on = true
      await files.remove('자름.mp4')
      expect(await files.list()).toEqual([])
      stuck.on = false
      expect(await make()).toBe('자름 (2).mp4')
      await vi.advanceTimersByTimeAsync(2000)
    } finally {
      stuck.on = false
      vi.useRealTimers()
    }
    await vi.waitFor(async () => expect((await readdir(dir)).map((n) => n.normalize('NFC'))).toEqual(['자름 (2).mp4']))
    expect(await make()).toBe('자름.mp4')
  })
  it('아무것도 쓰지 않은 것은 남기지 않는다', async () => {
    await files.create('녹화.mp4', me)
    await files.closeAll(me)
    expect(await readdir(dir)).toEqual([])
  })
  it('다른 파일로 만들던 것은 되살리지 않고 치운다', async () => {
    const a = await files.create('자름.mp4', me, true)
    await files.write(a.id, me, 0, bytes(1))
    await files.closeAll(me)
    expect(await readdir(dir)).toEqual([])
    await writeFile(join(dir, '.만드는중-죽음.mp4'), 'x')
    const b = await files.create('자름.mp4', me, true)
    await files.sweep()
    expect(await readdir(dir)).toEqual([b.part])
    expect(await files.unfinished()).toEqual([])
  })
  it('폴더의 다른 파일은 보이지도 지우지도 않는다', async () => {
    await files.create('가.mp4', me)
    await writeFile(join(dir, '메모.txt'), 'x')
    await writeFile(join(dir, '.숨김.mp4'), 'x')
    expect(await files.list()).toEqual([])
    expect((await stat(join(dir, '메모.txt'))).size).toBe(1)
  })
  it('폴더가 없어도 남은 자리를 잰다', async () => {
    expect(await files.room()).toBeGreaterThan(0)
  })
})
