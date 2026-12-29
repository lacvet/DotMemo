/** 덮는 창을 미리 만들어 두는 일. 창과 화면은 가짜다 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { CaptureAdapter, Monitor } from '../../../../src/main/tools/capture/adapter'
import { CaptureService } from '../../../../src/main/tools/capture/service'
import { KEEP } from '../../../../src/main/tools/capture/spares'
import type { ToolHost } from '../../../../src/main/tools/common/host'
import { windowOf } from '../steps/rig'

const heard = vi.hoisted(() => new Map<string, () => void>())
vi.mock('electron', () => ({
  ipcMain: { on() {}, handle() {} },
  screen: { on: (e: string, f: () => void) => { heard.set(e, f) }, off() {} }
}))
beforeEach(() => { vi.useFakeTimers() })
afterEach(() => { vi.useRealTimers() })

const monitor = (id: string, x: number): Monitor => ({ id, width: 100, height: 60, bounds: { x, y: 0, width: 100, height: 60 }, workArea: { x, y: 0, width: 100, height: 60 } })
type Win = ReturnType<typeof windowOf> & { options: { aside?: true }; asked?: Promise<unknown> }

function rig(o: { ahead?: boolean; key?: string; ready?: string; slow?: boolean } = {}) {
  const state = { monitors: [monitor('a', 0), monitor('b', 100)], key: o.key, locked: false, off: false }
  const kept: Record<string, string> = { ...(o.ready && { v5_tool_capture_ready: o.ready }), ...(o.slow && { v5_tool_capture_slow: 'true' }) }
  const made: Win[] = []
  const watched: unknown[] = []
  const hooks: { lock?: (now: boolean) => unknown; settings?: () => void } = {}
  let read: () => void = () => {}
  const eye = {
    granted: () => true, monitors: () => state.monitors, cursor: () => ({ monitor: 'a', x: 1, y: 1 }),
    grab: (ms: Monitor[], got: (id: string, p: unknown) => void) => new Promise<void>((done) => {
      read = () => { for (const m of ms) got(m.id, { width: m.width, height: m.height, data: new Uint8Array(4) }); done() }
    })
  }
  const host = {
    core: { settings: { get: (k: string, d?: string) => (k === 'v5_tool_capture_key' ? (state.key ?? d) : (kept[k] ?? d)), setMany: (v: Record<string, string>) => void Object.assign(kept, v) } },
    isLocked: () => state.locked, isQuitting: () => false, isOff: () => state.off, onQuit() {},
    onLock: (f: (now: boolean) => unknown) => { hooks.lock = f }, onSettings: (f: () => void) => { hooks.settings = f },
    hideWindows: () => null, showMain() {},
    watchWindow: (w: unknown) => void watched.push(w),
    openWindow: (_page: string, options: Win['options']) => {
      const win = windowOf() as Win
      Object.assign(win, { options, getMediaSourceId: () => 'window:1:0' })
      Object.assign(win.webContents, { isCrashed: () => false })
      made.push(win)
      return win
    }
  }
  const service = new CaptureService(host as unknown as ToolHost, eye as unknown as CaptureAdapter, { quiet: true, limit: 60_000, longest: 1000, settle: 0, ahead: o.ahead ?? true })
  /** 방금 찍은 것처럼 만들게 한다 */
  const prepare = async (): Promise<void> => {
    service['spares']?.used()
    await vi.advanceTimersByTimeAsync(1000)
  }
  const start = async (): Promise<void> => {
    void service.start('palette', 'key', false)
    await vi.advanceTimersByTimeAsync(0)
  }
  return { service, state, kept, made, watched, hooks, prepare, start, read: () => read() }
}
const alive = (list: Win[]): number => list.filter((w) => !w.gone).length

it('모니터마다 하나씩 숨긴 채 만들고, 앱을 살려 두는 창으로 세지 않는다', async () => {
  const r = rig()
  await r.prepare()
  expect(r.made).toHaveLength(2)
  expect(r.made.map((w) => [w.options.aside, w.visible])).toEqual([[true, false], [true, false]])
  await r.prepare()
  expect(r.made).toHaveLength(2)
})
it('찍으면 만들어 둔 창을 쓰고, 그만두면 없애고, 새 창을 만든다', async () => {
  const r = rig()
  await r.prepare()
  const [a, b] = r.made as [Win, Win]
  // 창의 화면이 먼저 그림을 청해 두었다. 쓰기 전에는 답하지 않는다
  let answered: unknown = null
  void r.service.frame(a.webContents as never).then((f) => { answered = f })
  await vi.advanceTimersByTimeAsync(100)
  expect(answered).toBeNull()
  await r.start()
  expect(r.made).toHaveLength(2)
  expect(r.watched).toEqual([a, b])
  r.read()
  await vi.advanceTimersByTimeAsync(0)
  expect(answered).toMatchObject({ width: 100, active: true })
  r.service.painted(a.webContents as never)
  expect(a.visible).toBe(true)
  r.service.cancel(a.webContents as never)
  await vi.advanceTimersByTimeAsync(0)
  expect([a.gone, b.gone]).toEqual([true, true])
  await vi.advanceTimersByTimeAsync(3000)
  expect(r.made).toHaveLength(4)
  expect(alive(r.made)).toBe(2)
})
it('모니터가 달라졌으면 만들어 둔 것을 버리고 그때 만든다', async () => {
  const r = rig()
  await r.prepare()
  r.state.monitors = [monitor('a', 0), monitor('b', 300)]
  await r.start()
  expect(r.made.slice(0, 2).map((w) => w.gone)).toEqual([true, true])
  expect(r.made).toHaveLength(4)
  expect(r.made.slice(2).map((w) => w.options.aside)).toEqual([undefined, undefined])
  expect(r.watched).toEqual([])
})
it('모니터를 바꾸면 맞지 않는 창만 다시 만든다', async () => {
  const r = rig()
  await r.prepare()
  r.state.monitors = [monitor('a', 0)]
  heard.get('display-removed')!()
  await vi.advanceTimersByTimeAsync(2000)
  expect(r.made.map((w) => w.gone)).toEqual([false, true])
})
it.each([
  ['단축키를 끄면', (r: ReturnType<typeof rig>) => { r.state.key = ''; r.hooks.settings!() }],
  ['회사가 막으면', (r: ReturnType<typeof rig>) => { r.state.off = true; r.hooks.settings!() }],
  ['잠그면', (r: ReturnType<typeof rig>) => { void r.hooks.lock!(true) }]
])('%s 만들어 둔 창을 없앤다', async (_name, change) => {
  const r = rig()
  await r.prepare()
  change(r)
  expect(alive(r.made)).toBe(0)
})
it('단축키를 끈 사람과, 미리 만들지 않는 시험에서는 만들지 않는다', async () => {
  for (const o of [{ key: '' }, { ahead: false }]) {
    const r = rig(o)
    await r.prepare()
    expect(r.made).toEqual([])
  }
})
it('켠 뒤 한 번도 찍지 않았으면 만들지 않는다', async () => {
  const r = rig()
  r.service.prepare()
  await vi.advanceTimersByTimeAsync(3000)
  expect(r.made).toEqual([])
})
it('마지막으로 찍은 뒤 10분이 지나면 없애고, 설정이 바뀌어도 다시 만들지 않는다', async () => {
  const r = rig()
  await r.prepare()
  await vi.advanceTimersByTimeAsync(KEEP - 2000)
  expect(alive(r.made)).toBe(2)
  await r.prepare()
  await vi.advanceTimersByTimeAsync(KEEP - 2000)
  expect(alive(r.made)).toBe(2)
  await vi.advanceTimersByTimeAsync(2000)
  expect(alive(r.made)).toBe(0)
  r.hooks.settings!()
  await vi.advanceTimersByTimeAsync(3000)
  expect(alive(r.made)).toBe(0)
})

it('느린 PC거나 늘 켜기로 두면 찍지 않아도 만들어 두고, 10분이 지나도 없애지 않는다', async () => {
  for (const o of [{ slow: true }, { ready: 'on' }]) {
    const r = rig(o)
    r.service.prepare()
    await vi.advanceTimersByTimeAsync(3000)
    expect(alive(r.made)).toBe(2)
    await r.prepare()
    await vi.advanceTimersByTimeAsync(KEEP * 3)
    expect(alive(r.made)).toBe(2)
    // 잠그면 없애고, 풀어서 다시 부르면 만든다(platform의 getReady)
    r.state.locked = true
    r.hooks.lock!(true)
    expect(alive(r.made)).toBe(0)
    r.state.locked = false
    r.service.prepare()
    await vi.advanceTimersByTimeAsync(3000)
    expect(alive(r.made)).toBe(2)
    // 끄면 바로 없앤다
    r.kept['v5_tool_capture_ready'] = 'off'
    r.hooks.settings!()
    await vi.advanceTimersByTimeAsync(3000)
    expect(alive(r.made)).toBe(0)
  }
})
it('끄기로 두면 느린 PC에서도 찍은 뒤 10분만 둔다', async () => {
  const r = rig({ slow: true, ready: 'off' })
  r.service.prepare()
  await vi.advanceTimersByTimeAsync(3000)
  expect(r.made).toEqual([])
  await r.prepare()
  expect(alive(r.made)).toBe(2)
  await vi.advanceTimersByTimeAsync(KEEP)
  expect(alive(r.made)).toBe(0)
})
it('새 창이 0.5초를 넘겨 뜨면 느린 PC로 적고, 빠르면 적지 않는다', () => {
  const r = rig()
  r.service['opened'](320)
  expect(r.kept['v5_tool_capture_slow']).toBeUndefined()
  r.service['opened'](900)
  expect(r.kept['v5_tool_capture_slow']).toBe('true')
})
