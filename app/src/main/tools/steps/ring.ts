/** 누른 자리에 잠깐 번쩍이는 고리. 마우스를 통과시키고 초점을 가져가지 않는다 */
import type { BrowserWindow, BrowserWindowConstructorOptions, Point, WebContents } from 'electron'

/** 창의 한 변(DIP). 고리의 가장 큰 크기보다 조금 크다 */
const SIZE = 96
/** 창을 보이는 시간. 화면의 움직임(400ms, 놓친 고리 600ms)보다 조금 길다 */
const SHOWN = 700
export type RingKind = 'shot' | 'missed'

export class Ring {
  private win: BrowserWindow | null = null
  private n = 0
  private kind: RingKind = 'shot'
  private timer: ReturnType<typeof setTimeout> | undefined

  constructor(private open: (o: BrowserWindowConstructorOptions) => BrowserWindow) {}

  flash(at: Point, kind: RingKind): void {
    this.n++
    this.kind = kind
    const bounds = { x: Math.round(at.x - SIZE / 2), y: Math.round(at.y - SIZE / 2), width: SIZE, height: SIZE }
    if (!this.win || this.win.isDestroyed()) {
      const win = this.open({
        ...bounds, frame: false, transparent: true, hasShadow: false, resizable: false, movable: false, minimizable: false, maximizable: false,
        fullscreenable: false, skipTaskbar: true, focusable: false, alwaysOnTop: true, roundedCorners: false, enableLargerThanScreen: true,
        ...(process.platform === 'darwin' ? { type: 'panel' } : {})
      })
      win.setAlwaysOnTop(true, 'screen-saver', 2)
      win.setIgnoreMouseEvents(true)
      win.setContentProtection(true)
      win.once('ready-to-show', () => { if (!win.isDestroyed()) win.showInactive() })
      this.win = win
    } else {
      this.win.setBounds(bounds)
      this.win.webContents.send('snotion:event', 'tool:changed', null)
      this.win.showInactive()
    }
    clearTimeout(this.timer)
    this.timer = setTimeout(() => this.hide(), SHOWN)
  }
  state = (): { n: number; kind: RingKind } | null => (this.n ? { n: this.n, kind: this.kind } : null)
  owns = (wc: WebContents): boolean => !!this.win && !this.win.isDestroyed() && this.win.webContents === wc
  hide(): void {
    if (this.win && !this.win.isDestroyed()) this.win.hide()
  }
  close(): void {
    clearTimeout(this.timer)
    if (this.win && !this.win.isDestroyed()) this.win.destroy()
    this.win = null
  }
}
