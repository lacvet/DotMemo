/** 녹화의 흐름 가운데 창과 상관없는 것: 끝내기 전에 마저 쓰기, 최근 작업, 첫 단추, 저장. 창과 운영체제는 가짜다 */
import { EventEmitter } from 'node:events'
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import type { BrowserWindow } from 'electron'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Locking, Rest, Work } from '../../../../src/main/tools/common/host'
import type { ToolFrom } from '../../../../src/shared/tools/alone'

vi.mock('electron', () => ({ shell: { trashItem: vi.fn(async () => {}) } }))
const { MediaFiles } = await import('../../../../src/main/tools/common/media-files')
const { RecordService } = await import('../../../../src/main/tools/record/service')

const RAW = '.쓰는중-record_1.mp4'
let dir: string
let settings: Map<string, string>
let works: Work[]
let saved: string[]
let quit: (why?: Parameters<Rest>[0]) => Promise<string | null>
let lock: Locking
let moving: boolean
let locked: boolean
let taken: number
let work: string | null
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'snotion-service-'))
  mkdirSync(join(dir, 'media'))
  settings = new Map()
  works = []
  saved = []
  work = null
  moving = false
  locked = false
  taken = 0
})
afterEach(() => {
  vi.useRealTimers()
  rmSync(dir, { recursive: true, force: true })
})

/** 부르는 것을 모두 받아 주는 창 */
function win(): BrowserWindow {
  const e = new EventEmitter()
  let gone = false
  const own: Record<string, unknown> = {
    webContents: { on: () => {}, send: () => {} }, isDestroyed: () => gone, getBounds: () => ({ x: 0, y: 0, width: 10, height: 10 }),
    destroy: () => { if (!gone) { gone = true; e.emit('closed') } }, on: (...a: Parameters<EventEmitter['on']>) => e.on(...a), once: (...a: Parameters<EventEmitter['once']>) => e.once(...a)
  }
  return new Proxy(own, { get: (t, k) => t[k as string] ?? (() => {}) }) as unknown as BrowserWindow
}
const monitor = { id: '0', bounds: { x: 0, y: 0, width: 900, height: 600 }, workArea: { x: 0, y: 0, width: 900, height: 600 }, width: 900, height: 600 }
function service(): InstanceType<typeof RecordService> {
  const host = {
    core: { settings: { get: (k: string) => settings.get(k), setMany: (x: Record<string, string>) => { for (const [k, v] of Object.entries(x)) settings.set(k, v) } } },
    isLocked: () => locked, isOff: () => false, isQuitting: () => false, onLock: (f: typeof lock) => { lock = f }, isMoving: () => moving, onQuit: (f: Rest) => { quit = (why = 'quit') => f(why) }, openWindow: win, hideWindows: () => null, showMain: () => {},
    received: () => {
      taken++
      return { files: [], work, pictures: [] }
    },
    async saveFile(name: string, write: (part: string) => Promise<void>) {
      const to = join(dir, `저장한-${name}`)
      await write(to)
      saved.push(to)
      return to
    },
    keepWork: (w: Work) => void works.push(w), dropWork: (key: string) => { works = works.filter((w) => w.key !== key) }, openFile: () => false
  }
  const eye = { granted: () => true, monitors: () => [monitor], cursor: () => ({ x: 1, y: 1 }), soundOk: false, unseen: true }
  return new RecordService(host as never, eye as never, new MediaFiles(join(dir, 'media')), { quiet: true, loopback: false, room: () => 1e12 })
}
const start = async (from?: ToolFrom): Promise<InstanceType<typeof RecordService>> => {
  const s = service()
  await s.start('again', from)
  return s
}

it('찍는 중이면 끝내기 전에 마저 쓰고, 오래 걸리면 까닭을 돌려준다', async () => {
  const s = await start('alone')
  expect(await quit()).toBeNull()
  s.tell('live')
  const done = quit()
  expect(s.state().stop).toBe(true)
  s.tell('finishing')
  s.tell('done')
  expect(await done).toBeNull()

  s.tell('finishing')
  vi.useFakeTimers()
  const late = quit()
  await vi.advanceTimersByTimeAsync(4400)
  await expect(Promise.race([late, Promise.resolve('아직')])).resolves.toBe('아직')
  await vi.advanceTimersByTimeAsync(200)
  expect(await late).toMatch(/다음에 켤 때 이어서 마무리합니다/)
})
it('잠글 때는 찍던 것을 끊지 않고, 고르는 중이면 막대만 닫는다', async () => {
  const s = await start('alone')
  s.tell('live')
  lock(false)
  lock(true)
  expect(s.state()).toMatchObject({ phase: 'live', stop: false })
  s.tell('done')
  const next = await start('alone')
  next.tell('pick')
  lock(false)
  lock(true)
  await expect(next.make()).rejects.toThrow('녹화 창이 닫혔습니다')
})
it('잠긴 동안에는 다시 열 작업을 가져가지 않는다. 잠금을 풀면 앱이 다시 켠다', async () => {
  work = 'record_1.mp4'
  writeFileSync(join(dir, 'media', work), 'x')
  locked = true
  await service().start('again', 'work')
  expect(taken).toBe(0)
})
it('데이터 폴더를 옮길 때는 찍던 것을 끊지 않고 까닭을 돌려준다. 옮기는 동안에는 새로 찍지 않는다', async () => {
  const s = await start('alone')
  expect(await quit('move')).toBeNull()
  s.tell('live')
  expect(await quit('move')).toMatch(/녹화하는 중/)
  expect(s.state()).toMatchObject({ phase: 'live', stop: false })
  s.tell('done')
  const { file, name } = await s.make()
  expect(await quit('move')).toMatch(/영상을 만드는 중/)
  moving = true
  await expect(s.make()).rejects.toThrow('옮기는 중')
  // 찍던 것을 마무리하는 파일은 만들 수 있다
  await s.shut((await s.make(name)).file)
  await s.shut(file)
  expect(await quit('move')).toBeNull()
  await expect(s.start('again')).rejects.toThrow('옮기는 중')
})
it('찍던 창이 닫히면 끝내기가 기다리지 않는다', async () => {
  const s = await start('alone')
  s.tell('live')
  const done = quit()
  s.close()
  expect(await done).toBeNull()
})
it('만든 녹화는 최근 작업에 적고, 파일로 저장하면 저장한 것만 남긴다. 저장한 자리를 묻지 않는다', async () => {
  const s = await start('alone')
  const { file, name } = await s.make()
  await s.put(file, 0, new Uint8Array([1, 2, 3]))
  await s.shut(file)
  expect(settings.get('v5_tool_record_open')).toBe(name)
  const clip = await s.keepRaw(name)
  expect(works.map((w) => w.key)).toEqual([clip.name])
  expect(settings.get('v5_tool_record_open')).toBe('')
  expect(await s.save(clip.name)).toEqual({ file: basename(saved[0]!), folder: basename(dir) })
  expect(works).toEqual([])
  expect(readdirSync(join(dir, 'media'))).toEqual([clip.name])
  await expect(s.save('../밖.mp4')).rejects.toThrow('올바르지 않습니다')
})
it('동영상 프로젝트가 쓰는 녹화는 끝 카드에서 바로 지우지 않고 이름을 알린다. 다시 확인하면 보낸다', async () => {
  const name = 'record_1.mp4'
  writeFileSync(join(dir, 'media', name), 'x')
  const at = join(dir, 'media', 'video', 'a')
  mkdirSync(at, { recursive: true })
  writeFileSync(join(at, 'project.json'), JSON.stringify({ project: JSON.stringify({ v: 1, name: '비품 신청' }), places: { s1: { path: `C:\\자료\\media\\${name}` } } }))
  const s = await start('alone')
  await expect(s.toss(name)).rejects.toThrow('‘비품 신청’에서 쓰는 녹화')
  expect(await s.inUse(name)).toEqual({ projects: ['비품 신청'], unsure: false })
  // 묻는 사이에 다른 프로젝트가 생겼으면 다시 묻게 한다
  await expect(s.toss(name, { projects: [], unsure: false })).rejects.toThrow('그사이 동영상 프로젝트 ‘비품 신청’')
  await s.toss(name, { projects: ['비품 신청'], unsure: false })
  writeFileSync(join(at, 'project.json'), '상함')
  await expect(s.toss(name, { projects: [], unsure: false })).rejects.toThrow('알 수 없습니다')
  await s.toss(name, { projects: [], unsure: true })
  await expect(s.toss(name)).rejects.toThrow('알 수 없습니다')
  await expect(s.toss('../밖.mp4', { projects: [], unsure: true })).rejects.toThrow('올바르지 않습니다')
})
it('끝내지 못한 것이 둘이면 하나를 살린 뒤 남은 것을 다음에 보인다', async () => {
  for (const n of ['1', '2']) writeFileSync(join(dir, 'media', `.쓰는중-record_${n}.mp4`), 'x')
  settings.set('v5_tool_record_open', RAW)
  const s = await start('alone')
  const { left, phase } = s.state()
  expect(phase).toBe('finishing')
  await s.keepRaw(left!.name)
  const [rest] = readdirSync(join(dir, 'media')).filter((f) => f.normalize('NFC').startsWith('.쓰는중-'))
  expect(settings.get('v5_tool_record_open')).toBe(rest!.normalize('NFC'))
})
it('찍는 중에 최근 작업을 열면 녹화를 끝내지 않고 까닭을 알린다', async () => {
  writeFileSync(join(dir, 'media', 'record_1.mp4'), 'x')
  const s = await start('alone')
  s.tell('live')
  work = 'record_1.mp4'
  await expect(s.start('again', 'work')).rejects.toThrow('녹화하는 중입니다')
  expect(s.state()).toMatchObject({ phase: 'live', stop: false, shown: null })
  s.tell('done')
  await s.start('again', 'work')
  expect(s.state()).toMatchObject({ phase: 'done', from: 'alone', shown: { name: 'record_1.mp4' } })
})
it('첫 단추는 켠 길마다 마지막에 고른 것이다', async () => {
  const first = async (from?: ToolFrom): Promise<string> => (await start(from)).state().first
  expect([await first(), await first('key'), await first('alone')]).toEqual(['journal', 'file', 'file'])
  ;(await start('key')).chose('journal')
  expect([await first(), await first('key'), await first('alone')]).toEqual(['journal', 'journal', 'file'])
})
