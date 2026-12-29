/** 캡처 속도 재기. 창을 보이지 않고, 숫자만 돌려준다 */
import { beforeEach, expect, it, vi } from 'vitest'
import type { CaptureAdapter, Monitor } from '../../../../src/main/tools/capture/adapter'
import { CaptureService } from '../../../../src/main/tools/capture/service'
import type { ToolHost } from '../../../../src/main/tools/common/host'
import { forget, timings } from '../../../../src/main/tools/common/timing'
import { windowOf } from '../steps/rig'

vi.mock('electron', () => ({ ipcMain: { on() {}, handle() {} }, screen: { on() {}, off() {} } }))
beforeEach(forget)

const monitor: Monitor = { id: 'm', width: 200, height: 120, bounds: { x: 0, y: 0, width: 100, height: 60 }, workArea: { x: 0, y: 0, width: 100, height: 60 } }

function rig() {
  const made: ReturnType<typeof windowOf>[] = []
  const eye = {
    granted: () => true, monitors: () => [monitor], cursor: () => ({ monitor: 'm', x: 1, y: 1 }),
    grab: async (ms: Monitor[], got: (id: string, p: unknown) => void) => { for (const m of ms) got(m.id, { width: m.width, height: m.height, data: new Uint8Array(4) }) }
  }
  const host = {
    core: { settings: { get: (_k: string, d?: string) => d, setMany() {} } }, isLocked: () => false, onLock() {}, onQuit() {},
    openWindow: () => {
      const win = windowOf()
      made.push(win)
      // 창의 화면이 하는 일: 그림을 청하고, 받으면 다 그렸다고 알린다
      setTimeout(() => { void service.frame(win.webContents as never).then(() => service.painted(win.webContents as never)) })
      return win
    }
  }
  const service: CaptureService = new CaptureService(host as unknown as ToolHost, eye as unknown as CaptureAdapter, { quiet: false, limit: 10_000, longest: 1000, settle: 0 })
  return { service, made }
}

it('새 창과 미리 만든 창을 세 번씩 재고, 창은 보이지 않고 없앤다', async () => {
  const r = rig()
  const report = await r.service.measure()
  expect(r.made).toHaveLength(6)
  expect(r.made.every((w) => w.gone && !w.visible)).toBe(true)
  expect(report.monitors).toEqual([{ width: 200, height: 120, scale: 2 }])
  expect(report.measured['cover.window']).toHaveLength(3)
  expect(report.measured['cover.shown']).toHaveLength(3)
  expect(report.measured['cover.shown.ahead']).toHaveLength(3)
  // 잰 것은 실제 사용의 값에 섞이지 않는다
  expect(timings()).toEqual({})
  expect(Object.keys(report)).toEqual(['os', 'monitors', 'measured', 'recent'])
}, 15_000)

it('재는 중에는 다시 재지 않는다', async () => {
  const r = rig()
  const first = r.service.measure()
  await expect(r.service.measure()).rejects.toThrow()
  await first
}, 15_000)
