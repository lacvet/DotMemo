/** 몇 초 뒤 찍기의 남은 시간. 초점과 누르기를 받지 않아, 그동안 다른 앱의 메뉴를 열어 둘 수 있다 */
import type { BrowserWindow, BrowserWindowConstructorOptions } from 'electron'
import type { Monitor } from './adapter'

const SIZE = 96
type Open = (page: string, o: BrowserWindowConstructorOptions) => BrowserWindow

/** 다 셌거나 그만두면 끝난다. 어느 쪽인지는 signal을 본다 */
export function countdown(open: Open, m: Monitor, seconds: number, signal: AbortSignal): Promise<void> {
  const { x, y, width } = m.workArea
  const win = open(`count/${seconds}`, {
    x: x + width - SIZE - 24, y: y + 24, width: SIZE, height: SIZE, frame: false, transparent: true, hasShadow: false, resizable: false, focusable: false,
    skipTaskbar: true, alwaysOnTop: true
  })
  win.setAlwaysOnTop(true, 'screen-saver')
  win.setIgnoreMouseEvents(true)
  win.once('ready-to-show', () => { if (!win.isDestroyed()) win.showInactive() })
  const over = Promise.withResolvers<void>()
  const end = (): void => {
    clearTimeout(timer)
    signal.removeEventListener('abort', end)
    if (!win.isDestroyed()) win.destroy()
    over.resolve()
  }
  const timer = setTimeout(end, seconds * 1000)
  signal.addEventListener('abort', end)
  return over.promise
}
