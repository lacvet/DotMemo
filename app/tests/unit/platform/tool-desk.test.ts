/** 켜고 끝내는 길. 창과 운영체제는 가짜로 바꾼다 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PictureJob } from '../../../src/main/tools/common/host'
import type { ToolDef } from '../../../src/shared/tools/registry'

const seen = vi.hoisted(() => ({ quit: 0, calls: [] as unknown[][], start: (async () => {}) as (...a: unknown[]) => Promise<unknown> }))
vi.mock('electron', () => ({ app: { quit: () => void seen.quit++ } }))
vi.mock('../../../src/main/platform/log', () => ({ logError: () => {} }))
vi.mock('../../../src/main/tools', () => ({
  toolApi: () => ({ capture: { start: (...a: unknown[]) => { seen.calls.push(a); return seen.start(...a) } } })
}))
const { ToolDesk, flushTools } = await import('../../../src/main/platform/tool-desk')
const { TOOL_TABLE } = await import('../../../src/shared/tools/registry')

const tool: ToolDef = TOOL_TABLE.capture
const turn = (): Promise<void> => new Promise((r) => setImmediate(() => setImmediate(r)))
const windowOf = () => {
  let closed = (): void => {}
  return { win: { on: (_: string, f: () => void) => { closed = f } } as never, close: () => closed() }
}
const state = { locked: false, why: null as string | null, stays: false }
const picture = (n: number, done?: (a: null) => void): PictureJob => ({ png: Uint8Array.of(n), layers: null, into: done ? { place: { id: 'e', title: '' }, done } : null })
/** 도구가 가져간 그림의 번호 */
const taken = (d: { received(t: ToolDef): { pictures: PictureJob[] } }): number[] => d.received(tool).pictures.map((p) => p.png[0]!)
const tell = vi.fn()
const showLock = vi.fn()
const desk = () => new ToolDesk({ isLocked: () => state.locked, blocked: () => state.why, makeHost: () => ({}) as never, showLock, tell, stays: () => state.stays })

beforeEach(() => {
  Object.assign(seen, { quit: 0, calls: [], start: async () => {} })
  Object.assign(state, { locked: false, why: null, stays: false })
  vi.clearAllMocks()
})

// 앞 시험이 끝낼지 보는 일이 뒤 시험으로 넘어가지 않게 한다
afterEach(turn)

describe('켜기', () => {
  it('어디서 켰는지를 마지막 인자로 건넨다', async () => {
    state.stays = true
    const d = desk()
    d.run('capture')
    d.run('capture', 'key')
    d.run('capture_region', 'alone')
    d.open(tool, 'file', { files: ['/a.png'] })
    expect(seen.calls).toEqual([['palette'], ['palette', 'key'], ['region', 'alone'], ['palette', 'file']])
    d.open(tool, 'file', { files: ['/a.png', '/b.png'] })
    expect(d.received(tool)).toEqual({ files: ['/a.png', '/b.png'], work: null, pictures: [] })
    expect(d.received(tool).files).toEqual([])
  })
  it('바로 할 일은 함께 온 파일의 것이다. 빈손으로 또 켜면 남고, 다른 파일이 오면 그 일로 바뀐다', () => {
    state.stays = true
    const d = desk()
    d.open(tool, 'file', { files: ['/a.png'], job: 'hide' })
    d.open(tool, 'alone')
    expect(d.received(tool)).toMatchObject({ files: ['/a.png'], job: 'hide' })
    d.open(tool, 'file', { files: ['/a.png'], job: 'hide' })
    d.open(tool, 'file', { files: ['/b.png'] })
    expect(d.received(tool).job).toBeUndefined()
  })
  it('회사가 껐으면 부르지 않고 까닭을 알린 뒤 끝난다. 넘긴 그림을 기다리는 본문에도 알린다', async () => {
    state.why = '회사 정책으로 쓸 수 없습니다.'
    const done = vi.fn()
    desk().open(tool, 'picture', { pictures: [picture(1, done), picture(2, done)] })
    await turn()
    expect([seen.calls, tell.mock.calls[0]![1], done.mock.calls, seen.quit]).toEqual([[], state.why, [[null], [null]], 1])
  })
  it('도구가 알리려는 것은 파일 이름이 들어 있을 수 있어, 잠겼으면 풀린 뒤에 알린다', () => {
    const d = desk()
    // 잠그기 전에 적는 동안 뜬 알림도 잠긴 뒤까지 남는다
    d.locking = true
    d.tell(tool, '‘비밀.png’을 열지 못했습니다.')
    d.locking = false
    state.locked = true
    d.tell(tool, '‘둘째.png’을 열지 못했습니다.')
    expect(tell).not.toHaveBeenCalled()
    state.locked = false
    d.unlocked()
    d.unlocked()
    expect(tell.mock.calls).toEqual([[tool, '‘비밀.png’을 열지 못했습니다.'], [tool, '‘둘째.png’을 열지 못했습니다.']])
  })
  it('켜지 못하면 까닭을 알린다', async () => {
    seen.start = async () => { throw new Error('화면을 읽지 못했습니다.') }
    desk().open(tool, 'alone')
    await turn()
    expect(tell).toHaveBeenCalledWith(tool, '화면을 읽지 못했습니다.')
  })
})
describe('잠금', () => {
  it('잠겨 있으면 켜지 않고, 풀면 한 번만 켠다', async () => {
    state.locked = true
    const d = desk()
    d.open(tool, 'alone')
    d.open(tool, 'file', { files: ['/a.png'], job: 'hide' })
    expect([seen.calls, showLock.mock.calls.length, d.wanted]).toEqual([[], 2, true])
    state.locked = false
    d.unlocked()
    d.settle()
    await turn()
    expect(seen.calls).toEqual([['palette', 'file']])
    expect(d.received(tool)).toMatchObject({ files: ['/a.png'], job: 'hide' })
  })
  it('잠금 화면을 닫으면 나중에 풀어도 갑자기 뜨지 않는다', async () => {
    state.locked = true
    const d = desk()
    d.open(tool, 'alone')
    d.forget()
    state.locked = false
    d.unlocked()
    await turn()
    expect([seen.calls, d.wanted]).toEqual([[], false])
  })
  it('넘긴 것이 없으면, 켜는 사이에 잠겼어도 풀었을 때 저절로 켜지 않는다', async () => {
    state.stays = true
    const d = desk()
    d.open(tool, 'alone')
    await turn()
    state.locked = true
    d.run('capture', 'key')
    await turn()
    expect(d.wanted).toBe(false)
    state.locked = false
    d.unlocked()
    await turn()
    expect(seen.calls).toEqual([['palette', 'alone'], ['palette', 'key']])
  })
  it('단축키는 잠긴 동안에도 도구가 받는다', () => {
    state.locked = true
    desk().run('capture', 'key')
    expect(seen.calls).toEqual([['palette', 'key']])
  })
})
describe('넘긴 그림', () => {
  const left = (n: number): string => `넘긴 그림 ${n}장을 아직 열지 못했습니다.`
  it('켜는 사이에 잇달아 와도 넘긴 차례대로 모두 건넨다', () => {
    state.stays = true
    const done = vi.fn()
    const d = desk()
    for (const n of [1, 2, 3]) d.open(tool, 'picture', { pictures: [picture(n, done)] })
    expect(taken(d)).toEqual([1, 2, 3])
    expect(taken(d)).toEqual([])
    expect(done).not.toHaveBeenCalled()
  })
  it('켜는 사이에 잠기면 풀고 나서 다시 켠다. 잠금 화면을 닫아도 버리지 않는다', async () => {
    const { promise, resolve } = Promise.withResolvers<void>()
    seen.start = () => promise
    const d = desk()
    d.open(tool, 'picture', { pictures: [picture(1)] })
    d.open(tool, 'picture', { pictures: [picture(2)] })
    // 도구는 잠긴 것을 보고 가져가지 않는다
    state.locked = true
    resolve()
    await turn()
    d.open(tool, 'picture', { pictures: [picture(3)] })
    expect([seen.calls.length, seen.quit, d.wanted, await d.rest()]).toEqual([2, 0, true, left(3)])
    d.forget()
    expect([d.wanted, await d.rest()]).toEqual([true, left(3)])
    state.locked = false
    d.unlocked()
    await turn()
    expect(seen.calls.length).toBe(3)
    expect(taken(d)).toEqual([1, 2, 3])
    expect(await d.rest()).toBeNull()
  })
  it('켜는 사이에 앱을 끝내면, 도구가 받은 뒤에 그 도구에게 마저 쓰게 한다', async () => {
    const { promise, resolve } = Promise.withResolvers<void>()
    const d = desk()
    const all: (() => Promise<string | null>)[] = []
    seen.start = async () => {
      await promise
      expect(taken(d)).toEqual([1])
      all.push(async () => '그림 편집이 적지 못했습니다.')
    }
    d.open(tool, 'picture', { pictures: [picture(1)] })
    const flushed = d.flush(() => all, 500)
    await turn()
    resolve()
    expect(await flushed).toBe('그림 편집이 적지 못했습니다.')
  })
  it('켜는 데 오래 걸리면 끝내기를 마냥 붙잡지 않고 까닭을 알린다', async () => {
    seen.start = () => new Promise(() => {})
    const d = desk()
    d.open(tool, 'picture', { pictures: [picture(1)] })
    expect(await d.flush(() => [], 20)).toContain('저장하지 못했습니다')
  })
  it('켜지 못했으면 끝내기 전에 까닭을 알리고, 끝내지 않기로 하면 다시 켠다', async () => {
    seen.start = async () => { throw new Error('코드를 읽지 못했습니다.') }
    const d = desk()
    d.open(tool, 'picture', { pictures: [picture(1)] })
    await turn()
    expect([tell.mock.calls.length, seen.quit, await d.rest()]).toEqual([1, 1, left(1)])
    seen.start = async () => {}
    d.stayed()
    expect(seen.calls.at(-1)).toEqual(['palette', 'picture'])
    expect(taken(d)).toEqual([1])
    await turn()
  })
})
describe('끝내기', () => {
  it('켜는 일이 끝나고 마지막 창이 닫힐 때 끝난다', async () => {
    const { promise, resolve } = Promise.withResolvers<void>()
    seen.start = () => promise
    const d = desk()
    d.open(tool, 'alone')
    d.settle()
    await turn()
    expect(seen.quit).toBe(0)
    const a = windowOf()
    d.watch(a.win)
    resolve()
    await turn()
    expect([seen.quit, d.hasWindows]).toEqual([0, true])
    a.close()
    d.settle()
    await turn()
    expect([seen.quit, d.hasWindows]).toEqual([1, false])
  })
  it('창을 닫았어도 파일을 다 쓴 뒤에 끝난다', async () => {
    const { promise, resolve } = Promise.withResolvers<string>()
    const d = desk()
    const saving = d.write(promise)
    d.settle()
    await turn()
    let rested = false
    const rest = d.rest().then(() => { rested = true })
    await turn()
    expect([seen.quit, rested]).toEqual([0, false])
    resolve('/a.png')
    expect(await saving).toBe('/a.png')
    await rest
    await turn()
    expect([seen.quit, rested]).toEqual([1, true])
  })
  it('쓰던 파일을 쓰지 못하면 까닭을 돌려준다', async () => {
    state.stays = true
    const d = desk()
    expect(await d.rest()).toBeNull()
    const { promise, reject } = Promise.withResolvers<string>()
    const saving = d.write(promise).catch((e: Error) => e.message)
    const rest = d.rest()
    reject(new Error('디스크가 가득 찼습니다.'))
    expect([await saving, await rest]).toEqual(['디스크가 가득 찼습니다.', '디스크가 가득 찼습니다.'])
  })
  it('남는 설정이면 끝나지 않는다', async () => {
    state.stays = true
    desk().open(tool, 'alone')
    await turn()
    expect(seen.quit).toBe(0)
  })
  it('끝내기 전에 도구마다 마저 쓰게 하고, 못 쓴 까닭을 모은다', async () => {
    expect(await flushTools([], 50)).toBeNull()
    expect(await flushTools([async () => null, async () => '디스크가 가득 찼습니다.'], 50)).toBe('디스크가 가득 찼습니다.')
    expect(await flushTools([async () => { throw new Error('깨짐') }], 50)).toBe('깨짐')
    expect(await flushTools([() => new Promise(() => {})], 20)).toContain('저장하지 못했습니다')
  })
})
