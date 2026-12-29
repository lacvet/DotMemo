/** 단축키로 켰을 때 쓸데없이 기다리지 않는지 본다 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { CaptureAdapter } from '../../../../src/main/tools/capture/adapter'
import { CaptureService } from '../../../../src/main/tools/capture/service'
import type { ToolHost } from '../../../../src/main/tools/common/host'
import type { ToolFrom } from '../../../../src/shared/tools/alone'

vi.mock('electron', () => ({ ipcMain: { on() {}, handle() {} }, screen: { on() {}, off() {} } }))
const SETTLE = 250
beforeEach(() => { vi.useFakeTimers() })
afterEach(() => { vi.useRealTimers() })

/** 누른 뒤 화면을 읽기까지 걸린 시간 */
async function until(from: ToolFrom | undefined, hidden: boolean): Promise<number> {
  const began = Date.now()
  let read = -1
  const monitor = { id: 'm', width: 100, height: 60, bounds: { x: 0, y: 0, width: 100, height: 60 }, workArea: { x: 0, y: 0, width: 100, height: 60 } }
  const eye = {
    granted: () => true, monitors: () => [monitor], cursor: () => ({ monitor: 'm', x: 1, y: 1 }),
    grab: async () => { read = Date.now() - began; throw new Error('여기까지만 본다') }
  }
  const win = new Proxy({}, { get: (_t, k) => (k === 'webContents' ? win : k === 'isDestroyed' || k === 'isVisible' ? () => false : () => win) }) as never
  const host = {
    core: { settings: { get: (_k: string, d?: unknown) => d ?? '', setMany() {} } }, isLocked: () => false, onLock() {}, onQuit() {}, onChange() {},
    hideWindows: () => (hidden ? () => {} : null), openWindow: () => win
  }
  const service = new CaptureService(host as unknown as ToolHost, eye as unknown as CaptureAdapter, { quiet: true, limit: 1000, longest: 1000, settle: SETTLE })
  void service.start('now-screen', from, true)
  await vi.advanceTimersByTimeAsync(SETTLE * 4)
  return read
}

it('단축키로 켰고 숨긴 것이 없으면 바로 읽는다', async () => {
  expect(await until('key', false)).toBeLessThan(5)
})
it('앱에서 눌렀거나 창을 숨겼으면 사라질 때까지 한 번만 기다린다', async () => {
  expect(await until(undefined, false)).toBe(SETTLE)
  expect(await until(undefined, true)).toBe(SETTLE)
})
