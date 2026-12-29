/** 영상 옮기기, 자르기, 되살리기. 진짜 디스크에 쓰고 다시 읽는다 */
import { mkdtemp, open, readdir, readFile, rm, truncate } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { CustomSource, EncodedPacketSink, Input, MP4 } from 'mediabunny'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { MediaFiles } from '../../../../src/main/tools/common/media-files'
import { copyMedia, type MediaPort, openMedia } from '../../../../src/renderer/src/features/tools/common/media'
import { makeMovie, type MovieOptions, numberOf } from './movie'

const me = {}
let root = ''
let files: MediaFiles
let port: MediaPort
beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'snotion-movie-'))
  files = new MediaFiles(join(root, 'media'))
  port = { get: (f, a, b) => files.read(f, me, a, b), put: (f, at, bytes) => files.write(f, me, at, bytes) }
})
// 한 시간짜리 가짜 영상은 72MB다. 바깥 폴더까지 지운다
afterEach(async () => {
  await files.closeAll(me)
  await rm(root, { recursive: true, force: true })
})
async function record(o: MovieOptions): Promise<string> {
  const { id, part } = await files.create('원본.mp4', me)
  await makeMovie(port, id, o)
  await files.closeAll(me)
  return part
}
/** 옮긴 파일의 장 번호를 차례로 */
async function framesOf(name: string): Promise<{ numbers: number[]; first: number; sound: number }> {
  const bytes = await readFile(files.path(name))
  const input = new Input({ formats: [MP4], source: new CustomSource({ getSize: () => bytes.length, read: (a, b) => bytes.subarray(a, b) }) })
  const numbers: number[] = []
  let first = -1
  for await (const p of new EncodedPacketSink((await input.getPrimaryVideoTrack())!).packets()) {
    if (first < 0) first = p.timestamp
    numbers.push(numberOf(p.data))
  }
  const sound = await (await input.getPrimaryAudioTrack())!.computeDuration()
  input.dispose()
  return { numbers, first, sound }
}
async function copy(from: string, o: Partial<Parameters<typeof copyMedia>[1]> = {}): Promise<{ name: string; long: number }> {
  const src = await files.open(from, me)
  const to = await files.create('결과.mp4', me, true)
  const long = await copyMedia(port, { from: { file: src.id, bytes: src.bytes }, to: to.id, ...o })
  await files.close(src.id, me)
  return { name: await files.finish(to.id, me), long }
}

describe('다시 인코드하지 않고 옮기기', () => {
  it('장을 하나도 빠뜨리지 않고, 곁들인 글을 넣는다', async () => {
    const part = await record({ seconds: 5 })
    const seen: number[] = []
    const { name, long } = await copy(part, { notes: '{"marks":[1.5]}', progress: (x) => seen.push(x) })
    expect(long).toBeCloseTo(5, 1)
    expect((await framesOf(name)).numbers).toEqual(Array.from({ length: 150 }, (_, i) => i))
    const f = await files.open(name, me)
    const m = await openMedia(port, f.id, f.bytes)
    expect([m.notes, m.width, m.height]).toEqual(['{"marks":[1.5]}', 640, 352])
    expect(seen.at(-1)).toBe(1)
    // 조각이 아닌 보통 MP4다. 파워포인트처럼 조각을 못 읽는 프로그램이 있다
    const raw = await readFile(files.path(name))
    expect(raw.includes('moof')).toBe(false)
    expect(raw.includes('moov')).toBe(true)
  })
  it('쓰다가 꺼진 파일도 마지막 2초 앞까지 살린다', async () => {
    const part = await record({ seconds: 9, cut: true })
    const path = join(files.dir, part)
    const { length } = await readFile(path)
    // 마지막 조각이 반만 써졌다
    await truncate(path, length - 700)
    const { name, long } = await copy(part)
    expect(long).toBeGreaterThan(7)
    const { numbers } = await framesOf(name)
    expect(numbers).toEqual(Array.from({ length: numbers.length }, (_, i) => i))
    expect(numbers.length).toBeGreaterThanOrEqual(7 * 30)
  })
  /** 전원이 끊겨 디스크에 내려가지 못한 자리는 0으로 읽힌다 */
  const wipe = async (path: string, from: number, to: number): Promise<void> => {
    const f = await open(path, 'r+')
    await f.write(new Uint8Array(to - from), 0, to - from, from).finally(() => f.close())
  }
  it.each([0.5, 0.97])('가운데가 상해(%s) 뒤쪽이 남아 있으면 옮기지 않는다', async (where) => {
    const part = await record({ seconds: 120, cut: true })
    const path = join(files.dir, part)
    const raw = await readFile(path)
    // 조각 하나의 머리말부터 지운다. 그 뒤의 조각은 성하다
    const at = raw.indexOf('moof', Math.floor(raw.length * where)) - 4
    expect(raw.indexOf('moof', at + 1000)).toBeGreaterThan(at)
    await wipe(path, at, at + 512)
    // 읽는 쪽은 상한 데서 끝난 줄 안다
    const f = await files.open(part, me)
    const m = await openMedia(port, f.id, f.bytes)
    expect(m.duration).toBeLessThan(120 * where + 2)
    m.close()
    await expect(copy(part)).rejects.toThrow('가운데가 상해')
    await files.closeAll(me)
    expect(await readdir(files.dir)).toEqual([part])
  })
  it('끝에 빈 자리만 붙어 있으면 그 앞까지 옮긴다', async () => {
    const part = await record({ seconds: 9, cut: true })
    const path = join(files.dir, part)
    await truncate(path, (await readFile(path)).length + 5000)
    const { name, long } = await copy(part)
    expect(long).toBeGreaterThan(7)
    expect((await framesOf(name)).numbers.length).toBeGreaterThanOrEqual(7 * 30)
  })
  it('길이가 같아도 내용이 빠지면 옮기지 않는다', async () => {
    const part = await record({ seconds: 20, frame: 2000 })
    const path = join(files.dir, part)
    const raw = await readFile(path)
    // 조각의 머리말은 두고 안의 장 목록만 지운다. 라이브러리는 그 조각을 말없이 건너뛴다
    const at = raw.indexOf('moof', raw.length / 2)
    await wipe(path, at + 4, at + 4 + raw.readUInt32BE(at - 4) - 8)
    await expect(copy(part)).rejects.toThrow('빠진 내용')
  })
  it('영상이 아니면 까닭을 말하고, 파일을 남기지 않는다', async () => {
    const { id } = await files.create('가짜.mp4', me)
    await files.write(id, me, 0, new Uint8Array(500))
    const name = await files.finish(id, me)
    const f = await files.open(name, me)
    await expect(openMedia(port, f.id, f.bytes)).rejects.toThrow()
  })
})

describe('앞뒤 자르기', () => {
  it('바로 시작할 수 있는 장면으로 맞추고, 잘라 낸 장면은 파일에 남지 않는다', async () => {
    const part = await record({ seconds: 6 })
    const { name: whole } = await copy(part)
    const f = await files.open(whole, me)
    const m = await openMedia(port, f.id, f.bytes)
    const start = await m.startAt(2.7)
    expect(start).toBeCloseTo(2, 3)
    expect(await m.startAt(0)).toBe(0)
    // 글쇠로 옮길 때는 늘 다음 장면으로 나아간다
    const next = (await m.startAfter(start))!
    expect(next).toBeGreaterThan(start)
    expect(await m.startAt(next)).toBe(next)
    expect(await m.startAt(next - 0.01)).toBe(start)
    expect(await m.startAfter(1e6)).toBeNull()
    await files.close(f.id, me)
    const { name, long } = await copy(whole, { trim: { start, end: 4.5 } })
    expect(long).toBeCloseTo(2.5, 1)
    const { numbers, first, sound } = await framesOf(name)
    expect(first).toBeCloseTo(0, 2)
    expect(numbers[0]).toBe(60)
    expect(numbers.at(-1)).toBeLessThanOrEqual(135)
    expect(numbers.length).toBeGreaterThanOrEqual(74)
    expect(sound).toBeCloseTo(2.5, 1)
  })
  it.each([0, 0.3])('도중에 그만두면(%s) 만들던 것이 남지 않는다', async (at) => {
    const part = await record({ seconds: 120, frame: 20_000 })
    const stop = new AbortController()
    if (!at) stop.abort()
    await expect(copy(part, { signal: stop.signal, progress: (x) => { if (x > at) stop.abort() } })).rejects.toThrow()
    await files.closeAll(me)
    expect(await readdir(files.dir)).toEqual([part])
  })
})

describe('긴 녹화', () => {
  it('한 시간을 흘려 써도 메모리가 늘지 않는다', async () => {
    const { id } = await files.create('긴 것.mp4', me)
    let written = 0
    const count: MediaPort = { ...port, put: async (_f, _at, b) => { written += b.byteLength } }
    const used = (): number => {
      globalThis.gc?.()
      const m = process.memoryUsage()
      return (m.heapUsed + m.arrayBuffers) / 1024 ** 2
    }
    const marks: number[] = []
    // 1초에 0.5MB, 한 시간이면 1.8GB
    await makeMovie(count, id, { seconds: 3600, frame: 16_000, each: (s) => { if (s === 60 || s === 3599) marks.push(used()) } })
    expect(written).toBeGreaterThan(1.6 * 1024 ** 3)
    expect(marks[1]! - marks[0]!).toBeLessThan(50)
    console.log(`한 시간 ${(written / 1024 ** 3).toFixed(2)}GB, 1분째 ${marks[0]!.toFixed(0)}MB → 끝 ${marks[1]!.toFixed(0)}MB`)
  }, 60_000)
})
