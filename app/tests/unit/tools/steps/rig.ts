/** 절차 기록의 가짜 화면, 창, 앱 */
import type { BrowserWindow } from 'electron'
import type { Core } from '../../../../src/main/core'
import type { Locking, Rest, ToolHost } from '../../../../src/main/tools/common/host'
import type { StepsAdapter } from '../../../../src/main/tools/steps/adapter'
import { StepsService } from '../../../../src/main/tools/steps/service'
import { SHOT_KEY } from '../../../../src/shared/tools/steps'
import { PNG } from '../../services/helpers'

export const png = (n = 0): Uint8Array<ArrayBuffer> => Uint8Array.from([...PNG, n])

type Fn = (...a: unknown[]) => void
export function windowOf() {
  const on = new Map<string, Fn[]>()
  const add = (k: string, f: Fn): void => void on.set(k, [...(on.get(k) ?? []), f])
  const fire = (k: string, ...a: unknown[]): void => { for (const f of on.get(k) ?? []) f(...a) }
  let bounds = { x: 0, y: 0, width: 400, height: 80 }
  const win = {
    visible: false, gone: false, opacity: 1, on: add, once: add, isDestroyed: () => win.gone, isVisible: () => win.visible,
    isMinimized: () => false, restore() {}, minimize() {}, focus() {}, setAlwaysOnTop() {}, setVisibleOnAllWorkspaces() {}, setContentProtection() {}, setIgnoreMouseEvents() {}, setTitleBarOverlay() {},
    setOpacity: (n: number) => { win.opacity = n }, getBounds: () => bounds, setBounds: (b: typeof bounds) => { bounds = b },
    show: () => { win.visible = true }, showInactive: () => { win.visible = true }, hide: () => { win.visible = false },
    webContents: { on: add, send() {} },
    ready: () => fire('ready-to-show'),
    /** 사용자가 ⌘W로 닫으려 한다 */
    ask: () => {
      let stopped = false
      fire('close', { preventDefault: () => { stopped = true } })
      if (!stopped) win.destroy()
    },
    crash: () => fire('render-process-gone'),
    destroy: () => { if (!win.gone) { win.gone = true; fire('closed') } }
  }
  return win
}

export interface Rig {
  service: StepsService
  /** 지금 잡고 있는 전역 키 */
  keys: Map<string, () => void>
  windows: { page: string; win: ReturnType<typeof windowOf> }[]
  eye: { unseen: boolean }
  told: string[]
  shown: unknown[][]
  granted: boolean
  cursor: { x: number; y: number }
  locked: boolean
  lock: Locking
  quit: Rest
  /** 편집 중인 기록을 저장하는 일. 시험이 붙들어 둘 수 있다 */
  flush: () => Promise<string | null>
  /** 키를 누른다 */
  press(): void
  /** 막대의 화면이 하는 일: 읽은 것을 PNG로 만들어 넘긴다 */
  develop(): Promise<number>
  bar(): ReturnType<typeof windowOf>
}

export function rigOf(core: Core): Rig {
  const keys = new Map<string, () => void>()
  const windows: Rig['windows'] = []
  const monitor = { id: 'm', width: 1000, height: 600, bounds: { x: 0, y: 0, width: 1000, height: 600 }, workArea: { x: 0, y: 0, width: 1000, height: 600 } }
  const rig = { keys, windows, told: [] as string[], shown: [] as unknown[][], granted: true, cursor: { x: 100, y: 100 }, locked: false, flush: async () => null } as unknown as Rig
  const host = {
    core, flush: () => rig.flush(),
    isLocked: () => rig.locked, isQuitting: () => false, isMoving: () => false,
    onLock: (f: Locking) => { rig.lock = f }, onQuit: (f: Rest) => { rig.quit = f },
    holdKey: (s: string, run: () => void) => { keys.set(s, run); return null }, letKey: (s: string) => { keys.delete(s) },
    hideWindows: () => () => {}, showMain: (...a: unknown[]) => void rig.shown.push(a), tell: (why: string) => void rig.told.push(why),
    keepWork() {}, dropWork() {}, received: () => ({ files: [], work: null, pictures: [] }),
    openWindow: (page: string) => {
      const win = windowOf()
      windows.push({ page, win })
      return win as unknown as BrowserWindow
    }
  }
  const eye = {
    unseen: true, granted: () => rig.granted, ask: async () => rig.granted, openSettings: async () => {},
    monitors: () => [monitor], cursor: () => ({ monitor: 'm', ...rig.cursor }),
    grab: async (ms: (typeof monitor)[], use: (m: typeof monitor, p: unknown) => void) => { for (const m of ms) use(m, { width: 1000, height: 600, data: new Uint8Array(4) }) }
  }
  rig.eye = eye
  rig.service = new StepsService(host as unknown as ToolHost, eye as unknown as StepsAdapter, true)
  rig.bar = () => windows.filter((w) => w.page === 'bar').at(-1)!.win
  rig.press = () => keys.get(SHOT_KEY)?.()
  rig.develop = async () => {
    const { recorder } = rig.service
    let n = 0
    for (;;) {
      await new Promise((r) => setTimeout(r, 5))
      const raw = recorder.raw()
      if (!raw) return n
      await recorder.put(raw.id, png(n), png(100))
      n++
    }
  }
  return rig
}
