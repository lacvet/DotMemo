/** 모니터마다 하나씩 덮는 창. 얼린 화면을 보여 주고 고른 것을 받는다. 어떻게 끝나든 남지 않아야 한다 */
import { type BrowserWindow, type BrowserWindowConstructorOptions, screen, type WebContents } from 'electron'
import type { Frozen, RawPicture } from '../../../shared/tools/capture'
import type { Choice } from '../../../shared/tools/capture-modes'
import { since } from '../common/timing'
import type { CursorAt, Monitor } from './adapter'
import { coverWindow } from './cover-window'
import { tr } from '../../../shared/i18n'

export interface CoverHost {
  open(o: BrowserWindowConstructorOptions): BrowserWindow
  /** 미리 만든 창이 모니터마다 있으면 그 차례로. 없으면 null */
  ready?(monitors: readonly Monitor[]): BrowserWindow[] | null
  /** 새로 만든 창이 뜨는 데 걸린 시간. 미리 만든 창이면 부르지 않는다 */
  opened?(ms: number): void
  /** 미리 만든 창을 이제 쓴다 */
  adopt?(win: BrowserWindow): void
  /** 속도를 재는 덮개. 창을 보이지 않고, 창이 그림을 청하고 다 그린 것을 알리기만 한다 */
  probe?: { asked(monitor: string): void; drawn(monitor: string): void }
  /** 시험에서는 초점을 빼앗지 않는다 */
  quiet: boolean
  /** 고르지 않으면 이만큼 뒤에 저절로 닫는다 */
  limit: number
}
interface Cover {
  monitor: Monitor
  win: BrowserWindow
}
/** again: 앱의 창을 숨기거나 보였으니 화면을 다시 읽는다 */
export type Chosen = { choice: Choice; here: Monitor } | 'again'

export class Covers {
  private list: Cover[] = []
  /** 창을 닫은 뒤에도 고른 곳을 잘라 낼 때까지 둔다 */
  private readonly pictures = new Map<string, PromiseWithResolvers<RawPicture>>()
  private readonly done = Promise.withResolvers<Chosen | null>()
  private timer: ReturnType<typeof setTimeout>
  private readonly quit = (): void => this.finish(null)
  /** 창을 쓰기 시작한 때 */
  private readonly opened = performance.now()
  /** 미리 만든 창이 없어 새로 만들었다 */
  private readonly fresh: boolean

  /** pressed: 누른 때(performance.now). 시간을 잴 때만 쓴다 */
  constructor(
    private host: CoverHost, monitors: readonly Monitor[], private cursor: CursorAt, private signal: AbortSignal, private pressed = performance.now()
  ) {
    this.timer = setTimeout(this.quit, host.limit)
    signal.addEventListener('abort', this.quit)
    // 모니터를 꽂거나 빼면 덮은 자리가 어긋난다
    screen.on('display-added', this.quit)
    screen.on('display-removed', this.quit)
    for (const m of monitors) this.pictures.set(m.id, Promise.withResolvers<RawPicture>())
    const ready = host.ready?.(monitors)
    this.fresh = !ready
    this.list = monitors.map((monitor, i) => {
      const win = ready?.[i] ?? coverWindow((o) => host.open(o), monitor)
      if (ready) host.adopt?.(win)
      this.watch(win)
      return { monitor, win }
    })
  }
  /** 고른 것. 그만두면 null */
  get chosen(): Promise<Chosen | null> {
    return this.done.promise
  }

  private watch(win: BrowserWindow): void {
    win.on('closed', this.quit)
    win.webContents.on('render-process-gone', this.quit)
  }

  got(id: string, picture: RawPicture): void {
    this.pictures.get(id)?.resolve(picture)
  }
  picture = (m: Monitor): Promise<RawPicture> => this.pictures.get(m.id)!.promise
  /** 창 고르기의 목록에서 뺄 것 */
  get ids(): string[] {
    return this.list.map((c) => c.win.getMediaSourceId())
  }
  private of(wc: WebContents): Cover {
    const c = this.list.find((x) => !x.win.isDestroyed() && x.win.webContents === wc)
    if (!c) throw new Error(tr('화면을 고르는 중이 아닙니다.'))
    return c
  }
  async frame(wc: WebContents): Promise<Frozen> {
    const { monitor } = this.of(wc)
    if (this.host.probe) this.host.probe.asked(monitor.id)
    else {
      since('cover.window', this.opened)
      if (this.fresh) this.host.opened?.(performance.now() - this.opened)
    }
    const { monitor: active, x, y } = this.cursor
    const here = monitor.id === active
    return { ...(await this.picture(monitor)), active: here, cursor: here ? { x, y } : null, scale: monitor.width / monitor.bounds.width }
  }
  /** 그림이 그려진 뒤에 보인다. 먼저 보이면 화면이 한 번 번쩍인다 */
  painted(wc: WebContents): void {
    const { win, monitor } = this.of(wc)
    if (this.host.probe) {
      this.host.probe.drawn(monitor.id)
      return
    }
    if (monitor.id === this.cursor.monitor) since('cover.shown', this.pressed)
    if (this.host.quiet || monitor.id !== this.cursor.monitor) win.showInactive()
    else {
      win.show()
      win.focus()
    }
  }
  choose(wc: WebContents, choice: Choice): void {
    this.finish({ choice, here: this.of(wc).monitor })
  }
  at = (wc: WebContents): Monitor => this.of(wc).monitor
  owns(wc: WebContents): boolean {
    return this.list.some((x) => !x.win.isDestroyed() && x.win.webContents === wc)
  }
  /** 한 창에서 방식을 바꾸면 다른 모니터의 창도 따라 바꾼다 */
  tell(from: WebContents): void {
    for (const { win } of this.list) if (!win.isDestroyed() && win.webContents !== from) win.webContents.send('snotion:event', 'tool:changed', null)
  }
  cancel(wc: WebContents): void {
    this.of(wc)
    this.finish(null)
  }
  finish(r: Chosen | null): void {
    // 창을 없애면 'closed'가 바로 와서 다시 부른다. 고른 것이 먼저 정해져야 한다
    this.done.resolve(r)
    clearTimeout(this.timer)
    this.signal.removeEventListener('abort', this.quit)
    screen.off('display-added', this.quit)
    screen.off('display-removed', this.quit)
    const list = this.list
    this.list = []
    for (const { win } of list) if (!win.isDestroyed()) win.destroy()
  }
}
