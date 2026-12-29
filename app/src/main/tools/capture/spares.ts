/**
 * 덮는 창을 미리 만들어 숨겨 둔다. 창을 만들고 화면 코드를 읽는 시간을 누르기 전에 치른다.
 * 창 하나가 48MB쯤 쓰므로 찍은 뒤 KEEP 동안만 둔다. 이어서 찍을 때는 바로 뜨고, 안 쓰는 동안은 메모리를 돌려준다.
 * 창마다 프로세스가 하나씩 새로 떠서, 실행 파일을 검사하는 PC에서는 첫 캡처가 느리다. 그런 PC에서는 늘 둔다(always).
 * 여기에 있는 창은 보인 적도 그림을 받은 적도 없다. 한 번 쓴 창은 돌려받지 않고 새로 만든다.
 */
import { type BrowserWindow, screen, type WebContents } from 'electron'
import type { Monitor } from './adapter'

export interface SpareHost {
  make(m: Monitor): BrowserWindow
  monitors(): Monitor[]
  /** 만들어 둔 창을 남겨도 되는지. 단축키를 껐거나, 회사가 막았거나, 잠겼거나, 끝내는 중이면 아니다 */
  allowed(): boolean
  /** 찍지 않아도 늘 만들어 둔다 */
  always(): boolean
  /** 찍는 중에는 새로 만들지 않는다 */
  busy(): boolean
}
/** 마지막으로 찍은 뒤 창을 두는 시간 */
export const KEEP = 10 * 60_000
/** 창 하나를 만든 뒤 다음 것까지. 주 프로세스를 잇달아 붙들지 않는다 */
const STEP = 200
/** 모니터가 바뀌면 자리가 잡힐 때까지 기다린다 */
const MOVED = 1000
/** 모니터가 아주 많아도 이만큼만 둔다. 넘으면 그때 만든다 */
const MOST = 4
const EVENTS = ['display-added', 'display-removed', 'display-metrics-changed'] as const

const same = (a: Monitor, b: Monitor): boolean =>
  a.id === b.id && a.width === b.width && a.height === b.height &&
  a.bounds.x === b.bounds.x && a.bounds.y === b.bounds.y && a.bounds.width === b.bounds.width && a.bounds.height === b.bounds.height
const alive = (win: BrowserWindow): boolean => !win.isDestroyed() && !win.webContents.isCrashed()

interface Spare {
  monitor: Monitor
  win: BrowserWindow
  /** 창의 화면이 그림을 청하고 기다린다 */
  asked: (() => void) | null
}

export class Spares {
  private list: Spare[] = []
  private timer: ReturnType<typeof setTimeout> | undefined
  private until = 0
  private end: ReturnType<typeof setTimeout> | undefined

  constructor(private host: SpareHost) {
    const moved = (): void => this.sync(MOVED)
    for (const e of EVENTS) screen.on(e as 'display-added', moved)
  }
  /** 방금 썼다. 곧 또 찍을 수 있으니 after 뒤에 다시 만들고, KEEP이 지나면 없앤다 */
  used(after = 0): void {
    this.until = Date.now() + KEEP
    clearTimeout(this.end)
    this.end = setTimeout(() => this.sync(), KEEP)
    this.end.unref?.()
    this.sync(after)
  }
  private wanted(): boolean {
    return (this.host.always() || Date.now() < this.until) && this.host.allowed()
  }
  /** 지금에 맞춘다. 남으면 안 되는 것은 바로 없애고, 모자란 것은 after 뒤에 만든다 */
  sync(after = 0): void {
    clearTimeout(this.timer)
    if (!this.wanted()) {
      this.drop()
      return
    }
    this.prune(this.host.monitors())
    this.timer = setTimeout(() => this.build(), after)
    this.timer.unref?.()
  }
  private build(): void {
    if (this.host.busy()) return
    if (!this.wanted()) {
      this.drop()
      return
    }
    const all = this.host.monitors()
    this.prune(all)
    const next = all.slice(0, MOST).find((m) => !this.list.some((s) => same(s.monitor, m)))
    if (!next) return
    this.list.push({ monitor: next, win: this.host.make(next), asked: null })
    this.timer = setTimeout(() => this.build(), STEP)
    this.timer.unref?.()
  }
  private prune(monitors: readonly Monitor[]): void {
    this.list = this.list.filter((s) => {
      const fits = alive(s.win) && monitors.some((m) => same(s.monitor, m))
      if (!fits && !s.win.isDestroyed()) s.win.destroy()
      return fits
    })
  }
  /** 모니터마다 맞는 창이 다 있으면 그 차례로 넘긴다. 하나라도 없으면 모두 버리고 null */
  take(monitors: readonly Monitor[]): BrowserWindow[] | null {
    const found = monitors.map((m) => this.list.find((s) => alive(s.win) && same(s.monitor, m)))
    if (!found.every((s) => s !== undefined)) {
      this.drop()
      return null
    }
    this.list = this.list.filter((s) => !found.includes(s))
    this.drop()
    // 이 함수를 부른 쪽이 덮개를 다 만든 뒤에 이어진다(약속의 다음 차례)
    for (const s of found) s.asked?.()
    return found.map((s) => s.win)
  }
  /** 미리 만든 창의 화면이 그림을 청했다. 쓸 때 풀린다. 미리 만든 창이 아니면 null */
  waiting(wc: WebContents): Promise<void> | null {
    const spare = this.list.find((s) => !s.win.isDestroyed() && s.win.webContents === wc)
    if (!spare) return null
    return new Promise((resolve) => { spare.asked = resolve })
  }
  drop(): void {
    clearTimeout(this.timer)
    const list = this.list
    this.list = []
    for (const { win } of list) if (!win.isDestroyed()) win.destroy()
  }
}
