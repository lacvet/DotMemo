/** 화면을 읽는 권한은 찍는 동안, 찍는 창에만 한 번 준다 */
import { beforeEach, describe, expect, it, vi } from 'vitest'

type Handler = (request: { frame: unknown }, reply: (s: unknown) => void) => void
const seen = vi.hoisted(() => ({ handler: null as unknown }))
vi.mock('electron', () => ({ BrowserWindow: class {}, session: { defaultSession: { setDisplayMediaRequestHandler: (h: unknown) => { seen.handler = h } } } }))
vi.mock('../../../src/main/index', () => ({ loadTool: async () => {} }))
vi.mock('../../../src/main/platform/taskbar', () => ({ taskbarOf: () => ({}) }))
vi.mock('../../../src/main/platform/log', () => ({ logError: () => {} }))
const { allowCapture, mayCapture } = await import('../../../src/main/platform/tool-windows')

const windowOf = (gone = false) => {
  const webContents = { mainFrame: {} }
  return { win: { isDestroyed: () => gone, webContents } as never, wc: webContents as never, frame: webContents.mainFrame }
}
const ask = (frame: unknown): unknown => {
  let got: unknown = 'none'
  ;(seen.handler as Handler)({ frame }, (x) => { got = x })
  return got
}
const video = { id: 'window:1:0', name: '가짜' }

describe('화면을 읽는 권한', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    allowCapture(windowOf().win, null)
  })
  it('찍는 창에만 주고, 한 번 읽으면 거둔다', () => {
    const a = windowOf()
    const b = windowOf()
    expect(mayCapture(a.wc)).toBe(false)
    allowCapture(a.win, video)
    expect(mayCapture(a.wc)).toBe(true)
    expect(mayCapture(b.wc)).toBe(false)
    expect(ask(a.frame)).toEqual({ video })
    expect(mayCapture(a.wc)).toBe(false)
    expect(seen.handler).toBeNull()
  })
  it('다른 창이 물으면 거절한다', () => {
    const a = windowOf()
    allowCapture(a.win, video)
    expect(ask(windowOf().frame)).toBeNull()
    expect(mayCapture(null)).toBe(false)
  })
  it('읽지 않고 두면 10초 뒤에 거두고, 없어진 창에는 주지 않는다', () => {
    const a = windowOf()
    allowCapture(a.win, video)
    vi.advanceTimersByTime(10_000)
    expect(mayCapture(a.wc)).toBe(false)
    expect(seen.handler).toBeNull()
    const gone = windowOf(true)
    allowCapture(gone.win, video)
    expect(mayCapture(gone.wc)).toBe(false)
  })
})
