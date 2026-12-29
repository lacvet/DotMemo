/** 그림 편집과 동영상 편집의 창. 닫으려고 하면 먼저 화면에 알린다. 저장하지 않은 것이 있는지는 화면이 안다 */
import type { BrowserWindow, BrowserWindowConstructorOptions, WebContents } from 'electron'

const SIZE = { width: 1440, height: 900 }
const LEAST = { width: 720, height: 480 }
/** 윈도우의 창 단추가 놓이는 머리줄의 높이 */
const HEAD = 46

export class EditorWindow {
  private win: BrowserWindow | null = null
  private asked = false
  /** 잠겨서 숨겼거나 보이지 못했다 */
  private held = false
  /** 잠그려고 하던 것을 적는 중이다. 이 동안에는 새로 보이지 않는다 */
  locking = false

  constructor(private o: {
    open: (o: BrowserWindowConstructorOptions) => BrowserWindow
    /** 처음 크기와 가장 작은 크기. 주지 않으면 편집 창의 크기 */
    size?: { width: number; height: number }
    least?: { width: number; height: number }
    /** 시험: 초점을 빼앗지 않는다 */
    quiet: boolean
    quitting: () => boolean
    locked: () => boolean
    closed: () => void
    /** 화면이 죽어서 닫는다 */
    crashed?: () => void
  }) {}

  get window(): BrowserWindow | null {
    return this.win
  }
  owns(wc: WebContents): boolean {
    return !!this.win && !this.win.isDestroyed() && this.win.webContents === wc
  }
  show(): void {
    if (this.win) {
      this.tell()
      this.reveal(this.win)
      return
    }
    const win = this.o.open({
      ...(this.o.size ?? SIZE), minWidth: (this.o.least ?? LEAST).width, minHeight: (this.o.least ?? LEAST).height, titleBarStyle: 'hidden', trafficLightPosition: { x: 16, y: 16 },
      ...(process.platform === 'win32' && { titleBarOverlay: { height: HEAD } })
    })
    win.once('ready-to-show', () => { if (win === this.win) this.reveal(win) })
    win.on('close', (e) => {
      if (this.o.quitting()) return
      e.preventDefault()
      this.asked = true
      this.tell()
    })
    // 화면이 죽으면 물어볼 곳이 없다. 이어 하기 파일이 남아 있다
    win.webContents.on('render-process-gone', () => {
      this.o.crashed?.()
      this.close()
    })
    win.on('closed', () => {
      if (win !== this.win) return
      this.win = null
      this.asked = false
      this.held = false
      this.o.closed()
    })
    this.win = win
  }
  /** 닫으려고 했는지. 한 번 읽으면 지운다 */
  takeAsked(): boolean {
    const { asked } = this
    this.asked = false
    return asked
  }
  frame(color: string, symbolColor: string): void {
    if (process.platform === 'win32') this.win?.setTitleBarOverlay({ color, symbolColor, height: HEAD })
  }
  /** 앱을 잠근다. now가 아니면 아직 적는 중이다 */
  hide(now: boolean): void {
    this.locking = !now
    this.held = !!this.win
    this.win?.hide()
  }
  /** 다른 도구가 화면을 쓰는 동안 비켜 준다. 다시 열면 돌아온다 */
  aside(): void {
    if (this.o.quiet) this.win?.hide()
    else this.win?.minimize()
  }
  back(): void {
    if (this.win && !this.win.isVisible()) this.reveal(this.win)
  }
  /** 잠겨서 숨어 있었으면 지금 보인다 */
  late(): void {
    if (this.held) this.back()
  }
  close(): void {
    this.win?.destroy()
  }
  /** 화면에 볼일이 있다고 알린다. 화면이 inbox를 부른다 */
  tell(): void {
    this.win?.webContents.send('snotion:event', 'tool:changed', null)
  }
  private reveal(win: BrowserWindow): void {
    // 뜨는 사이에 잠겼다. 잠금을 풀면 보인다
    this.held = this.locking || this.o.locked()
    if (this.held) return
    if (this.o.quiet) win.showInactive()
    else {
      if (win.isMinimized()) win.restore()
      win.show()
      win.focus()
    }
  }
}
