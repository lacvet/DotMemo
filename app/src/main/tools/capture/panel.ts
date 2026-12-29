/** 찍은 것을 보여 주는 작은 창. 그림은 이 창의 화면으로 넘기고 주 프로세스에는 남기지 않는다 */
import type { BrowserWindow, BrowserWindowConstructorOptions, Rectangle, WebContents } from 'electron'
import type { Inbox, PanelView, Shot } from '../../../shared/tools/capture'
import type { Monitor } from './adapter'
import { corner, middle } from './geometry'

const SMALL = { width: 460, height: 420 }
const SMALL_MIN = { width: 380, height: 320 }
const LARGE = { width: 1180, height: 780 }
const LARGE_MIN = { width: 640, height: 420 }
/** 스크롤하는 동안. 자리가 좁은 곳에도 앉는다 */
const SEAT_MIN = { width: 200, height: 120 }
const isMac = process.platform === 'darwin'

export class Panel {
  private win: BrowserWindow | null = null
  private area: Rectangle | null = null
  private view: PanelView = { type: 'shots' }
  private waiting: Shot[] = []
  private seq = 0
  private seated = false
  /** 아직 붙이거나 버리지 않은 것 */
  readonly held = new Set<number>()

  constructor(
    private open: (o: BrowserWindowConstructorOptions) => BrowserWindow, private quiet: boolean, private closed: () => void, private quitting: () => boolean
  ) {}

  get window(): BrowserWindow | null {
    return this.win
  }
  owns(wc: WebContents): boolean {
    return !!this.win && !this.win.isDestroyed() && this.win.webContents === wc
  }
  /** 새 그림의 번호 */
  reserve(): number {
    const id = ++this.seq
    this.held.add(id)
    return id
  }
  put(shot: Omit<Shot, 'id'>): number {
    const id = this.reserve()
    this.waiting.push({ id, ...shot })
    return id
  }
  /** 화면이 가져간다. 가져간 그림은 여기에 남기지 않는다 */
  take(): Omit<Inbox, 'canEdit'> {
    const shots = this.waiting
    this.waiting = []
    const { view } = this
    // 한 번만 찍는다. 알림이 다시 와도 되풀이하지 않는다
    if (view.type === 'window' || view.type === 'scroll' || view.type === 'finish' || view.type === 'leave') this.view = { type: 'shots' }
    return { view, shots }
  }
  /** seat: 스크롤하는 동안 앉을 자리. 쓰던 앱이 스크롤을 받아야 하므로 초점을 가져오지 않는다 */
  show(view: PanelView, monitor: Monitor, seat: Rectangle | null = null): void {
    this.area = monitor.workArea
    this.seated = !!seat
    if (this.win) {
      if (seat) this.sit(this.win, seat)
      this.tell(view)
      this.reveal(this.win)
      return
    }
    this.view = view
    const least = seat ? SEAT_MIN : SMALL_MIN
    const win = this.open({
      ...(seat ?? corner(SMALL, monitor.workArea)), minWidth: least.width, minHeight: least.height, frame: false, alwaysOnTop: true, skipTaskbar: true, minimizable: false,
      maximizable: false, fullscreenable: false,
      ...(isMac ? { type: 'panel' } : {})
    })
    if (isMac) win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true })
    win.once('ready-to-show', () => { if (win === this.win) this.reveal(win) })
    // ⌘W나 Alt+F4로 닫아도 창의 닫기 단추와 같게 한다. 단 주석이 있으면 화면이 묻는다
    win.on('close', (e) => {
      if (!this.held.size || this.quitting() || win.webContents.isCrashed()) return
      e.preventDefault()
      // 아직 화면이 그림을 가져가지 않았으면 물을 수 없다. 그대로 둔다
      if (!this.waiting.length) this.tell({ type: 'leave' })
    })
    win.on('closed', () => this.gone(win))
    if (seat) this.sit(win, seat)
    this.win = win
  }
  /** 창은 그대로 두고 보일 것만 바꾼다 */
  tell(view: PanelView): void {
    this.view = view
    this.win?.webContents.send('snotion:event', 'tool:changed', null)
  }
  private sit(win: BrowserWindow, seat: Rectangle): void {
    win.setMinimumSize(SEAT_MIN.width, SEAT_MIN.height)
    win.setBounds(seat)
    win.setResizable(false)
    win.setContentProtection(true)
  }
  /** 스크롤이 끝났다. 제자리로 돌아와 초점을 받는다 */
  stand(): void {
    if (!this.win || !this.seated) return
    this.seated = false
    this.win.setContentProtection(false)
    this.win.setResizable(true)
    this.resize(false)
    if (this.win.isVisible()) this.reveal(this.win)
  }
  private reveal(win: BrowserWindow): void {
    if (this.quiet || this.seated) win.showInactive()
    else {
      win.show()
      win.focus()
    }
  }
  hide(): void {
    this.win?.hide()
  }
  /** 다시 보인다. 보일 것이 없으면 그대로 둔다 */
  back(): void {
    if (this.win && !this.win.isVisible()) this.reveal(this.win)
  }
  resize(large: boolean): void {
    // 스크롤하는 동안 커지면 읽는 자리를 가린다
    if (!this.win || !this.area || this.seated) return
    const least = large ? LARGE_MIN : SMALL_MIN
    this.win.setMinimumSize(least.width, least.height)
    this.win.setBounds(large ? middle(LARGE, this.area) : corner(SMALL, this.area))
  }
  close(): void {
    this.win?.destroy()
  }
  private gone(win: BrowserWindow): void {
    if (win !== this.win) return
    this.win = null
    this.waiting = []
    this.held.clear()
    this.view = { type: 'shots' }
    this.closed()
  }
}
