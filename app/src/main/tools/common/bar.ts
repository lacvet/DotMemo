/** 다른 앱 위에 떠 있는 막대의 창. 녹화와 절차 기록이 함께 쓴다. 하던 일은 이 창의 화면이 하므로 창이 사라지면 일도 끝난다 */
import type { BrowserWindow, BrowserWindowConstructorOptions, Point, Rectangle, WebContents } from 'electron'
import { barAt, besides, footOf } from './bar-place'
import type { Monitor } from './screens'

/** 화면이 크기를 알려 주기 전의 크기 */
const FIRST = { width: 720, height: 160 }
const isMac = process.platform === 'darwin'

export interface BarHost {
  open(o: BrowserWindowConstructorOptions): BrowserWindow
  /** 시험에서는 초점을 빼앗지 않는다 */
  quiet: boolean
  /** crashed: 화면이 죽었다. 쓰던 파일은 디스크에 있다 */
  closed(crashed: boolean): void
  /** 사용자가 ⌘W나 Alt+F4로 닫으려 한다. 찍는 중이라 닫으면 안 되면 true */
  busy(): boolean
}

export class Bar {
  readonly win: BrowserWindow
  private foot: Point
  private shown = false
  private crashed = false

  constructor(private host: BarHost, private monitor: Monitor) {
    this.foot = footOf(monitor.workArea)
    const win = host.open({
      ...barAt(this.foot, FIRST, monitor.workArea), frame: false, transparent: true, hasShadow: false, resizable: false, minimizable: false,
      maximizable: false, fullscreenable: false, skipTaskbar: true, alwaysOnTop: true,
      ...(isMac ? { type: 'panel' } : {})
    })
    this.win = win
    // 덮는 창보다 위에 있어야 누를 수 있다
    win.setAlwaysOnTop(true, 'screen-saver', 1)
    if (isMac) win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true })
    win.setContentProtection(true)
    win.webContents.on('render-process-gone', () => {
      this.crashed = true
      win.destroy()
    })
    win.on('close', (e) => { if (host.busy()) e.preventDefault() })
    win.on('closed', () => host.closed(this.crashed))
  }
  owns = (wc: WebContents): boolean => !this.win.isDestroyed() && this.win.webContents === wc
  tell(): void {
    if (!this.win.isDestroyed()) this.win.webContents.send('snotion:event', 'tool:changed', null)
  }
  /** 크기를 알려 주면 맞춘 뒤 처음으로 보인다. 먼저 보이면 빈 창이 번쩍인다 */
  fit(width: number, height: number): void {
    const now = this.win.getBounds()
    // 사용자가 끌어 옮긴 자리를 지킨다
    if (this.shown) this.foot = { x: now.x + now.width / 2, y: now.y + now.height }
    this.win.setBounds(barAt(this.foot, { width, height }, this.monitor.workArea))
    if (this.shown) return
    this.shown = true
    this.reveal()
  }
  reveal(): void {
    if (this.host.quiet) this.win.showInactive()
    else {
      this.win.show()
      this.win.focus()
    }
  }
  /** 찍는 곳에서 비킨다. 비켰거나 처음부터 밖에 있으면 true */
  clear(region: Rectangle): boolean {
    const to = besides(this.win.getBounds(), region, this.monitor.workArea)
    if (to) {
      this.win.setBounds(to)
      this.foot = { x: to.x + to.width / 2, y: to.y + to.height }
    }
    return !!to
  }
  close(): void {
    if (!this.win.isDestroyed()) this.win.destroy()
  }
}
