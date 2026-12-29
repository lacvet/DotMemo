/** 스크롤 캡처가 읽는 자리의 테두리. 선은 자리의 바깥에만 긋고, 누르기와 스크롤은 모두 아래 창으로 간다 */
import type { BrowserWindow, BrowserWindowConstructorOptions } from 'electron'
import type { Area } from '../../../shared/tools/capture-modes'
import type { Monitor } from './adapter'
import { onScreen } from './seat'

/** 선의 굵기와 띄운 틈. 배율이 125%여도 선이 그림에 걸치지 않는다 */
export const RIM = 5

/** 화면 끝에 닿은 쪽은 선을 긋지 않는다. 옆 모니터로 넘어가지 않게 한다 */
export function rimOf(area: Area, m: Monitor): { x: number; y: number; width: number; height: number; sides: string } {
  const a = onScreen(area, m)
  const b = m.bounds
  const [left, top, right, bottom] = [Math.floor(a.x), Math.floor(a.y), Math.ceil(a.x + a.width), Math.ceil(a.y + a.height)]
  const has = [top - RIM >= b.y, right + RIM <= b.x + b.width, bottom + RIM <= b.y + b.height, left - RIM >= b.x]
  const [t, r, d, l] = has.map((x) => (x ? RIM : 0)) as [number, number, number, number]
  return { x: left - l, y: top - t, width: right - left + l + r, height: bottom - top + t + d, sides: has.map(Number).join('') }
}
export function edge(open: (page: string, o: BrowserWindowConstructorOptions) => BrowserWindow, m: Monitor, area: Area): BrowserWindow {
  const { sides, ...bounds } = rimOf(area, m)
  const isMac = process.platform === 'darwin'
  const win = open(`edge/${sides}`, {
    ...bounds, frame: false, transparent: true, hasShadow: false, resizable: false, movable: false, focusable: false, skipTaskbar: true, alwaysOnTop: true,
    enableLargerThanScreen: true, roundedCorners: false, ...(isMac ? { type: 'panel' } : {})
  })
  win.setAlwaysOnTop(true, 'screen-saver')
  win.setIgnoreMouseEvents(true)
  // 선은 바깥에 있어 찍히지 않지만, 되는 운영체제에서는 한 번 더 막는다
  win.setContentProtection(true)
  if (isMac) win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true })
  win.setBounds(bounds)
  win.once('ready-to-show', () => { if (!win.isDestroyed()) win.showInactive() })
  return win
}
