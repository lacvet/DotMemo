/** 찍을 곳을 고르는 덮는 창과, 찍는 동안의 테두리. 고르는 동안에는 모니터마다 하나씩, 찍는 동안에는 작은 창 하나만 둔다 */
import type { BrowserWindow, BrowserWindowConstructorOptions, Rectangle, WebContents } from 'electron'
import type { Monitor } from '../common/screens'
import { edgeOf } from './geometry'

type Open = (page: string, o: BrowserWindowConstructorOptions) => BrowserWindow
const isMac = process.platform === 'darwin'
const LOOK: BrowserWindowConstructorOptions = {
  frame: false, transparent: true, hasShadow: false, resizable: false, movable: false, minimizable: false, maximizable: false, fullscreenable: false,
  skipTaskbar: true, focusable: false, enableLargerThanScreen: true, alwaysOnTop: true, roundedCorners: false
}

export class Areas {
  private list: { monitor: Monitor; win: BrowserWindow }[] = []
  private edge: BrowserWindow | null = null

  constructor(private open: Open, private lost: () => void) {}

  private make(page: string, at: Rectangle): BrowserWindow {
    const win = this.open(page, { ...LOOK, ...at, ...(isMac ? { type: 'panel' } : {}) })
    win.setAlwaysOnTop(true, 'screen-saver')
    if (isMac) win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true })
    win.setContentProtection(true)
    // 배율이 다른 모니터에서는 만들 때 준 크기가 어긋날 수 있어 한 번 더 정한다
    win.setBounds(at)
    win.once('ready-to-show', () => { if (!win.isDestroyed()) win.showInactive() })
    return win
  }
  /** 고르는 창을 연다. 이미 있으면 그대로 둔다 */
  cover(monitors: readonly Monitor[]): void {
    if (this.list.length) return
    this.list = monitors.map((monitor) => {
      const win = this.make('area', monitor.bounds)
      win.on('closed', () => {
        // 스스로 닫은 것이 아니면 고르기를 그만둔다
        if (this.list.some((x) => x.win === win)) this.lost()
      })
      return { monitor, win }
    })
  }
  /** 고르는 창을 닫는다 */
  uncover(): void {
    const { list } = this
    this.list = []
    for (const { win } of list) if (!win.isDestroyed()) win.destroy()
  }
  /** 세는 동안에는 누른 것이 아래 창으로 간다 */
  pass(on: boolean): void {
    for (const { win } of this.list) win.setIgnoreMouseEvents(on)
  }
  /** 찍는 곳에 테두리를 두른다 */
  frame(region: Rectangle): void {
    this.uncover()
    this.edge ??= this.make('edge', edgeOf(region))
    this.edge.setIgnoreMouseEvents(true)
  }
  close(): void {
    this.uncover()
    if (this.edge && !this.edge.isDestroyed()) this.edge.destroy()
    this.edge = null
  }
  tell(): void {
    for (const win of [...this.list.map((x) => x.win), this.edge]) if (win && !win.isDestroyed()) win.webContents.send('snotion:event', 'tool:changed', null)
  }
  monitorOf = (wc: WebContents): Monitor | null => this.list.find((x) => !x.win.isDestroyed() && x.win.webContents === wc)?.monitor ?? null
  owns = (wc: WebContents): boolean => !!this.monitorOf(wc) || (!!this.edge && !this.edge.isDestroyed() && this.edge.webContents === wc)
  get ids(): string[] {
    return this.list.map((x) => x.win.getMediaSourceId())
  }
}
