/** 녹음하는 창. 녹음 자체를 이 창의 화면이 한다. 다른 앱을 볼 때만 떠 있는 막대로 보이고, 그 밖에는 숨은 채로 녹음한다 */
import type { BrowserWindow, BrowserWindowConstructorOptions, Rectangle, WebContents } from 'electron'

/** 화면이 크기를 알려 주기 전의 크기 */
const FIRST = { width: 520, height: 72 }
/** 화면 아래쪽과의 사이 */
const FOOT = 28
const isMac = process.platform === 'darwin'

export interface DockHost {
  open(o: BrowserWindowConstructorOptions): BrowserWindow
  /** 막대를 둘 화면의 작업 영역 */
  area(): Rectangle
  /** crashed: 화면이 죽었다. 쓰던 파일은 디스크에 있다 */
  closed(crashed: boolean): void
  /** 닫으면 녹음이 끊긴다. 사용자가 닫으려 하면 막는다 */
  busy(): boolean
}
/** 화면 아래 가운데. 화면보다 넓으면 화면에 맞춘다 */
export function dockAt(size: { width: number; height: number }, area: Rectangle): Rectangle {
  const width = Math.min(Math.ceil(size.width), area.width)
  const height = Math.min(Math.ceil(size.height), area.height)
  return { x: Math.round(area.x + (area.width - width) / 2), y: Math.round(area.y + area.height - height - FOOT), width, height }
}
export class Dock {
  readonly win: BrowserWindow
  private size = FIRST
  private crashed = false
  /** 사용자가 끌어 옮겼으면 다음에 보일 때도 그 자리다 */
  private placed = false

  constructor(private host: DockHost) {
    const win = host.open({
      ...dockAt(FIRST, host.area()), frame: false, transparent: true, hasShadow: false, resizable: false, minimizable: false, maximizable: false, fullscreenable: false,
      skipTaskbar: true, alwaysOnTop: true, focusable: true, ...(isMac ? { type: 'panel' } : {})
    })
    this.win = win
    win.setAlwaysOnTop(true, 'floating')
    if (isMac) win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true })
    win.webContents.on('render-process-gone', () => {
      this.crashed = true
      win.destroy()
    })
    win.on('close', (e) => { if (host.busy()) e.preventDefault() })
    win.on('moved', () => { this.placed = this.shown })
    win.on('closed', () => host.closed(this.crashed))
  }
  owns = (wc: WebContents): boolean => !this.win.isDestroyed() && this.win.webContents === wc
  tell(): void {
    if (!this.win.isDestroyed()) this.win.webContents.send('snotion:event', 'tool:changed', null)
  }
  get shown(): boolean {
    return !this.win.isDestroyed() && this.win.isVisible()
  }
  fit(width: number, height: number): void {
    this.size = { width, height }
    if (this.placed) this.win.setSize(Math.ceil(width), Math.ceil(height))
    else this.win.setBounds(dockAt(this.size, this.host.area()))
  }
  /** 쓰던 앱의 초점을 빼앗지 않는다 */
  show(on: boolean): void {
    if (this.win.isDestroyed() || on === this.win.isVisible()) return
    if (!on) return void this.win.hide()
    if (!this.placed) this.win.setBounds(dockAt(this.size, this.host.area()))
    this.win.showInactive()
  }
  close(): void {
    if (!this.win.isDestroyed()) this.win.destroy()
  }
}
