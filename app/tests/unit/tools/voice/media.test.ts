/** 소리만 있는 파일을 옮기고, 적어 둔 시각을 다시 읽는다. 진짜 디스크에 쓴다 */
import { mkdtemp, readFile, rm, truncate } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { CustomSource, EncodedPacketSink, Input, MP4 } from 'mediabunny'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { MediaFiles } from '../../../../src/main/tools/common/media-files'
import { readTagText } from '../../../../src/main/tools/voice/tag-file'
import { copyMedia, type MediaPort, openSound } from '../../../../src/renderer/src/features/tools/common/media'
import { readTag, writeTag } from '../../../../src/shared/tools/voice-tag'
import type { VoiceMark } from '../../../../src/shared/voice-lines'
import { BLOCK, makeSound } from './sound'

const me = {}
let root = ''
let files: MediaFiles
let port: MediaPort
let writes: Promise<void>[] = []
beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'snotion-sound-'))
  files = new MediaFiles(join(root, 'media'))
  writes = []
  port = { get: (f, a, b) => files.read(f, me, a, b), put: (f, at, bytes) => { const w = files.write(f, me, at, bytes); writes.push(w); return w } }
})
afterEach(async () => {
  await files.closeAll(me)
  await rm(root, { recursive: true, force: true })
})
async function record(seconds: number, cut = false): Promise<string> {
  const { id, part } = await files.create('voice.m4a', me)
  await makeSound(port, id, seconds, cut)
  // 끝맺지 않으면 쓰기가 아직 가는 중일 수 있다. 다 닿기 전에 닫으면 빈 파일로 보고 치운다
  for (let n = -1; n !== writes.length;) {
    n = writes.length
    await Promise.all(writes)
    await new Promise((done) => setTimeout(done))
  }
  await files.closeAll(me)
  return part
}
async function copy(from: string, notes?: string): Promise<{ name: string; long: number }> {
  const src = await files.open(from, me)
  const to = await files.create('voice.m4a', me, true)
  const long = await copyMedia(port, { from: { file: src.id, bytes: src.bytes }, to: to.id, ...(notes && { notes }) })
  await files.close(src.id, me)
  return { name: await files.finish(to.id, me), long }
}
async function numbers(name: string): Promise<number[]> {
  const bytes = await readFile(files.path(name))
  const input = new Input({ formats: [MP4], source: new CustomSource({ getSize: () => bytes.length, read: (a, b) => bytes.subarray(a, b) }) })
  const out: number[] = []
  for await (const p of new EncodedPacketSink((await input.getPrimaryAudioTrack())!).packets()) out.push(new DataView(p.data.buffer, p.data.byteOffset).getUint32(0))
  input.dispose()
  return out
}
const marks: VoiceMark[] = [{ at: 1000, kind: 'line', line: 3, hash: 2 ** 52 + 1 }, { at: 1500, kind: 'flag', line: null, hash: null }]
const tag = { startedAt: 1_766_600_000_000, duration: 30_000, body: 2 ** 53 - 1, levels: Uint8Array.from({ length: 300 }, (_, i) => i & 255), marks }

it('소리를 한 묶음도 빠뜨리지 않고 옮기고, 시각을 넣어 다시 읽는다', async () => {
  const { name, long } = await copy(await record(30), writeTag(tag))
  expect(long).toBeCloseTo(30, 1)
  expect(await numbers(name)).toEqual(Array.from({ length: 30 / BLOCK }, (_, i) => i))
  const f = await files.open(name, me)
  const { duration, notes } = await openSound(port, f.id, f.bytes)
  expect(duration).toBeCloseTo(30, 1)
  expect(readTag(notes)).toEqual(tag)
  // 메인은 라이브러리 없이 같은 글을 읽는다
  expect(readTag(await readTagText(files.path(name)))).toEqual(tag)
  expect((await readFile(files.path(name))).includes('moof')).toBe(false)
})
it('쓰다가 꺼진 녹음도 마지막 2초 앞까지 살린다', async () => {
  const part = await record(20, true)
  const path = join(files.dir, part)
  const { length } = await readFile(path)
  await truncate(path, length - 200)
  const { name, long } = await copy(part)
  expect(long).toBeGreaterThan(18)
  const all = await numbers(name)
  expect(all).toEqual(Array.from({ length: all.length }, (_, i) => i))
  expect(await readTagText(files.path(name))).toBeNull()
})
it('소리가 없는 파일은 까닭을 말한다', async () => {
  const { id } = await files.create('voice.m4a', me)
  await port.put(id, 0, new Uint8Array(500))
  await expect(openSound(port, id, 500)).rejects.toThrow()
})
it('종류가 다른 파일은 서로의 목록에 섞이지 않는다', async () => {
  const part = await record(1, true)
  const { id, part: movie } = await files.create('record.mp4', me)
  await port.put(id, 0, new Uint8Array(10))
  await files.closeAll(me)
  expect((await files.unfinished()).map((f) => f.name)).toEqual([movie])
  expect((await files.unfinished('.m4a')).map((f) => f.name)).toEqual([part])
  await files.rescue(part)
  expect((await files.list()).map((f) => f.name)).toEqual([])
  expect((await files.list('.m4a')).map((f) => f.name)).toEqual(['voice.m4a'])
})
