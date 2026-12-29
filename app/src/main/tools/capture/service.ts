/** 찍는 흐름. 기다리기 → 화면 읽기 → 고르기 → 작은 창. 한 번에 하나만 하고, 어디서 그만두어도 숨긴 앱 창이 돌아온다 */
import { basename } from 'node:path'
import type { Streams, WebContents } from 'electron'
import { type Finish, firstFinish, keepFinish, type ToolFrom } from '../../../shared/tools/alone'
import {
  type AfterShot, CAPTURE_READY, CAPTURE_SLOW, type Frozen, type Inbox, MAX_SHOTS, type Palette, type PanelView, type RawPicture, type Roll,
  type ShotText, type Slot, type SpeedReport, type WindowItem
} from '../../../shared/tools/capture'
import { type Area, type Begin, type Choice, choiceOf, FIRST_PLAN, isMode, type Plan, planOf } from '../../../shared/tools/capture-modes'
import type { AttachTo, Place } from '../../../shared/tools/place'
import { firstKey, TOOL_TABLE } from '../../../shared/tools/registry'
import type { Attachment } from '../../../shared/types'
import { places } from '../common/attach'
import type { ToolHost } from '../common/host'
import type { CaptureAdapter, CursorAt, Monitor } from './adapter'
import { attach, checkPng, mention, mentionOrDrop, pictureName, store } from './attach'
import { countdown } from './countdown'
import { coverWindow } from './cover-window'
import { Covers } from './covers'
import { edge } from './edge'
import { Meter } from './measure'
import { fitArea } from './geometry'
import { type FrozenChoice, isFrozen, take } from './modes'
import { monitorOf } from './modes/last'
import { type Field, scaleOf } from './modes/types'
import { Panel } from './panel'
import { seat } from './seat'
import { Spares } from './spares'
import { tr, trLater } from '../../../shared/i18n'

export interface CaptureOptions {
  /** 시험: 초점을 빼앗지 않는다 */
  quiet: boolean
  /** 고르지 않은 채 두면 덮은 창을 닫는 시간 */
  limit: number
  /** 숨긴 창이 화면에서 사라지기를 기다리는 시간 */
  settle: number
  /** 스크롤 캡처를 두고 자리를 비워도 이만큼 뒤에는 끝난다 */
  longest: number
  /** 덮는 창을 미리 만들어 둔다 */
  ahead?: boolean
}
/** 본문의 '/' 메뉴가 기다린다 */
interface Asked {
  into: Place
  /** 기다리던 본문이 없어졌다. 창을 닫았거나 화면이 죽었다 */
  gone(): boolean
  done(a: Attachment | null): void
}
const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))
const PLAN = 'v5_tool_capture_plan'
const FIRST = firstKey('capture')
const SHORTCUT = 'v5_tool_capture_key'
/** 새 창이 이보다 늦게 뜨면 느린 PC로 본다(ms). 개발용 맥에서는 첫 캡처도 0.4초 안이다 */
const SLOW_FROM = 500
/** 찍은 뒤 다음 창을 만들기까지. 작은 창이 뜨는 것과 겹치지 않게 한다 */
const AGAIN = 1500
/** 팔레트를 띄우지 않고 바로 찍는 것 */
const NOW: { [B in Begin]?: FrozenChoice } = { 'now-screen': { mode: 'screen' }, 'now-last': { mode: 'last' } }
interface Got {
  choice: Choice
  field: Field
  cursor: CursorAt
}
const NO_SEAT = trLater('고른 자리가 화면을 거의 채워 안내 창을 둘 곳이 없습니다. 옆이나 아래에 자리를 조금 남기고 고르세요.')
/** 앱을 잠그려고 그만두게 했다는 표시 */
const LOCKING = 'locking'

export class CaptureService {
  /** 지금 하는 일. 그만두게 할 때 쓴다 */
  private job: AbortController | null = null
  private covers: Covers | null = null
  private readonly spares: Spares | null
  private readonly meter = new Meter()
  private readonly panel: Panel
  private readonly asked = new Map<number, Asked>()
  /** 창을 고르는 동안 기다리는 본문 */
  private pending: Asked | null = null
  private plan: Plan = FIRST_PLAN
  /** 어디서 켰는지. 고른 첫 단추를 켠 곳마다 따로 기억한다 */
  private startedFrom: ToolFrom | undefined
  /** 찍은 뒤 작은 창이 바로 할 일 */
  private after: Pick<Slot, 'job'> | undefined
  private readonly saved = new Map<number, string>()
  /** 파일로 저장한 뒤 주석을 열지 않은 것. 버려도 잃을 것이 없다 */
  private readonly safe = new Set<number>()
  /** DotMemo의 창이 함께 찍히는지. 단축키로 시작하면 보이던 그대로 찍는다 */
  private appShown = false
  private back: (() => void) | null = null
  /** 사라지는 중인 우리 창이나 메뉴가 화면에 남아 있을 수 있는지 */
  private fading = true
  /** 글자를 읽는 중인 그림. 바뀌면 읽던 것을 그만둔다 */
  private reading: symbol | null = null
  /** 스크롤하는 동안 읽는 자리 */
  private rolling: { monitor: Monitor; area: Area; end(): void } | null = null

  constructor(private host: ToolHost, private eye: CaptureAdapter, private o: CaptureOptions) {
    this.panel = new Panel((x) => host.openWindow('panel', x), o.quiet, () => this.closed(), () => host.isQuitting())
    this.spares = o.ahead ? new Spares({
      make: (m) => coverWindow((x) => host.openWindow('cover', { ...x, aside: true }), m),
      monitors: () => eye.monitors(), allowed: () => this.mayPrepare(), always: () => this.always(), busy: () => !!this.job || this.meter.running
    }) : null
    if (this.spares) {
      host.onSettings(this.prepare)
    }
    // 잠긴 화면 위에 찍은 그림이 보이지 않게 한다. 잠금을 풀면 작은 창이 다시 보이기를 청한다(reveal)
    host.onLock(() => {
      this.job?.abort(LOCKING)
      this.stopText()
      this.panel.hide()
      this.spares?.drop()
      this.meter.abort()
    })
    host.onQuit(async () => {
      const left = [...this.panel.held].filter((id) => !this.safe.has(id)).length
      return left ? tr('붙이거나 저장하지 않은 캡처가 {left}장 있습니다.', { left }) : null
    })
  }

  // ── 미리 준비하기 ──
  /** 덮는 창을 미리 만들어 둘지. 캡처 단축키를 끈 사람에게는 만들지 않는다 */
  private mayPrepare(): boolean {
    const { core, isLocked, isQuitting, isOff } = this.host
    return !isLocked() && !isQuitting() && !isOff('capture') && !!core.settings.get(SHORTCUT, TOOL_TABLE.capture.settings[SHORTCUT]) && this.eye.granted()
  }
  prepare = (): void => this.spares?.sync()
  /** 찍지 않는 동안에도 늘 만들어 둘지 */
  private always(): boolean {
    const { settings } = this.host.core
    const how = settings.get(CAPTURE_READY, 'auto')
    return how === 'on' || (how !== 'off' && settings.get(CAPTURE_SLOW, '') === 'true')
  }
  /** 새 창이 느리게 뜨는 PC면 적어 둔다. 다음부터는 앱을 켤 때 만들어 둔다 */
  private readonly opened = (ms: number): void => {
    const { settings } = this.host.core
    if (ms >= SLOW_FROM && settings.get(CAPTURE_SLOW, '') !== 'true') settings.setMany({ [CAPTURE_SLOW]: 'true' })
  }

  // ── 속도 재기 ──
  async measure(): Promise<SpeedReport> {
    if (this.host.isLocked()) throw new Error(tr('앱이 잠겨 있습니다.'))
    if (this.job || this.meter.running) throw new Error(tr('찍는 중에는 속도를 재지 못합니다.'))
    if (!this.eye.granted()) throw new Error(tr('화면을 읽을 권한이 없습니다'))
    try {
      return await this.meter.run({ open: (x) => this.host.openWindow('cover', { ...x, aside: true }), eye: this.eye, limit: this.o.limit })
    } finally {
      this.spares?.sync(AGAIN)
    }
  }

  // ── 시작 ──
  /** inApp: 앱의 창에서 눌렀다 */
  async start(how: Begin, from: ToolFrom | undefined, inApp: boolean, job?: AfterShot): Promise<void> {
    await this.run(how, from === 'key' || (!!from && !inApp), null, from, job)
  }
  /** from: 그림을 기다리는 본문의 창 */
  async insert(how: Begin, entryId: string, from: WebContents): Promise<Attachment | null> {
    const e = this.host.core.entries.require(entryId)
    if (e.isLocked) throw new Error(tr('편집을 막아 둔 기록입니다.'))
    const { promise, resolve } = Promise.withResolvers<Attachment | null>()
    let gone = false
    const lose = (): void => { gone = true }
    from.once('destroyed', lose)
    from.once('render-process-gone', lose)
    try {
      await this.run(how, false, { into: { id: e.id, title: e.title }, gone: () => gone, done: resolve })
      return await promise
    } finally {
      from.off('destroyed', lose)
      from.off('render-process-gone', lose)
    }
  }
  /** 찍을 수 없는 까닭. 없으면 null */
  private stuck(): PanelView | null {
    if (!this.eye.granted()) return { type: 'denied' }
    return this.panel.held.size >= MAX_SHOTS ? { type: 'error', message: tr('찍은 그림이 {MAX_SHOTS}장입니다. 먼저 붙이거나 버리세요.', { MAX_SHOTS }) } : null
  }
  private async run(how: Begin, stay: boolean, asked: Asked | null, from?: ToolFrom, after?: AfterShot): Promise<void> {
    if (this.host.isLocked()) {
      asked?.done(null)
      return this.host.showMain()
    }
    // 고르는 중에 다시 누르면 그만두고, 스크롤하는 중이면 거기까지 이은 것을 받는다
    if (this.job) {
      asked?.done(null)
      if (this.rolling) return this.panel.tell({ type: 'finish' })
      return this.job.abort()
    }
    // 재는 중에 찍으면 재기를 그만두고 찍는다
    this.meter.abort()
    this.pending?.done(null)
    this.pending = null
    this.stopText()
    this.startedFrom = from
    this.after = after && { job: after }
    const stuck = this.stuck()
    if (stuck) {
      asked?.done(null)
      return this.panel.show(stuck, this.here())
    }
    this.plan = planOf(this.host.core.settings.get(PLAN))
    if (isMode(how)) this.plan = { ...this.plan, mode: how }
    const job = new AbortController()
    this.job = job
    const shown = !!this.panel.window?.isVisible()
    this.panel.hide()
    this.showApp(stay || this.plan.app)
    // 숨긴 창이나 앱에서 누른 메뉴가 사라지는 모습이 찍히지 않게 기다린다. 단축키로 켰고 숨긴 것이 없으면 바로 찍는다
    this.fading = shown || !!this.back || from !== 'key'
    try {
      const got = await this.shoot(how, job.signal)
      if (!got) asked?.done(null)
      else if (got.choice.mode === 'window') {
        this.pending = asked
        this.panel.show({ type: 'window', id: got.choice.id }, got.field.here)
      } else if (got.choice.mode === 'scroll') await this.follow(got.choice.area, got.field, asked, job.signal)
      else if (isFrozen(got.choice)) await this.keep(got.choice, got, asked)
    } catch (e) {
      asked?.done(null)
      this.panel.show({ type: 'error', message: e instanceof Error ? e.message : String(e) }, this.here())
    } finally {
      this.job = null
      this.spares?.used(AGAIN)
      this.back?.()
      this.back = null
      // 되돌린 앱 창이 작은 창을 가리지 않게 한다. 숨은 창에 부르면 맥에서 도로 보인다
      if (this.panel.window?.isVisible()) this.panel.window.moveTop()
      // 앱이 잠겨 그만둔 것이면 숨은 채로 둔다. 잠글 때는 저장부터 하므로 아직 잠기지 않았을 수 있다
      if (job.signal.reason !== LOCKING && !this.host.isLocked()) this.panel.back()
    }
  }
  /** 찍는 동안 앱의 창을 그대로 두거나 숨긴다 */
  private showApp(on: boolean): void {
    this.appShown = on
    if (!on) {
      this.back ??= this.host.hideWindows()
      return
    }
    this.back?.()
    this.back = null
  }
  /** 커서가 있는 모니터 */
  private here(at = this.eye.cursor().monitor): Monitor {
    const all = this.eye.monitors()
    return all.find((m) => m.id === at) ?? all[0]!
  }
  /** 팔레트에서 '몇 초 뒤'를 고르면 기다렸다가 처음부터 다시 얼린다 */
  private async shoot(how: Begin, signal: AbortSignal): Promise<Got | null> {
    let seconds = how === 'delay' ? this.plan.seconds : 0
    /** 누른 때. 몇 초를 세었거나 다시 얼리면 그때부터 잰다 */
    let pressed = performance.now()
    for (;;) {
      if (seconds) await countdown((page, x) => this.host.openWindow(page, x), this.here(), seconds, signal)
      if (!signal.aborted && (this.fading || seconds)) await wait(this.o.settle)
      if (signal.aborted) return null
      if (seconds) pressed = performance.now()
      // 다시 돌면 덮은 창이 사라지는 중이다
      this.fading = true
      const choice = NOW[how]
      const got = choice ? await this.now(choice) : await this.pick(signal, pressed)
      if (got?.choice.mode !== 'delay') return got
      seconds = got.choice.seconds
      pressed = performance.now()
    }
  }
  /** 고르지 않고 바로 찍는다. 그 모니터만 읽는다 */
  private async now(choice: FrozenChoice): Promise<Got> {
    const monitors = this.eye.monitors()
    const cursor = this.eye.cursor()
    const { last } = this.plan
    const here = (choice.mode === 'last' && monitorOf(last, monitors)) || this.here(cursor.monitor)
    const picture = Promise.withResolvers<RawPicture>()
    await this.eye.grab([here], (_, p) => picture.resolve(p))
    return { choice, cursor, field: { here, monitors, picture: () => picture.promise, last } }
  }
  private async pick(signal: AbortSignal, pressed: number, cursor = this.eye.cursor()): Promise<Got | null> {
    // 창을 만드는 것과 화면을 읽는 것을 함께 한다. 창은 그림을 받은 뒤에 보이므로 찍히지 않는다
    const monitors = this.eye.monitors()
    const covers = new Covers({
      open: (x) => this.host.openWindow('cover', x), quiet: this.o.quiet, limit: this.o.limit,
      ready: (m) => this.spares?.take(m) ?? null, opened: this.opened, adopt: (win) => this.host.watchWindow(win)
    }, monitors, cursor, signal, pressed)
    this.covers = covers
    try {
      await this.eye.grab(monitors, (id, p) => covers.got(id, p))
      const got = await covers.chosen
      if (got === 'again') {
        await wait(this.o.settle)
        return signal.aborted ? null : await this.pick(signal, performance.now(), cursor)
      }
      return got && { choice: got.choice, cursor, field: { here: got.here, monitors, picture: covers.picture, last: this.plan.last } }
    } finally {
      covers.finish(null)
      if (this.covers === covers) this.covers = null
    }
  }
  /** 고른 것을 그림 한 장으로 만들어 작은 창에 넘긴다. 여기서부터는 어떤 방식으로 찍었는지 모른다 */
  private async keep(choice: FrozenChoice, { field, cursor }: Got, asked: Asked | null): Promise<void> {
    const { picture, monitor, area, clear, mark } = await take(choice, field)
    // 자르는 동안 앱이 잠겼으면 버린다
    if (this.job?.signal.aborted) return void asked?.done(null)
    if (area) this.save({ last: { monitor: monitor.id, width: monitor.width, height: monitor.height, area } })
    const over = field.monitors.find((m) => m.id === cursor.monitor)
    const at = this.plan.cursor && over ? mark(over, cursor) : null
    const id = this.panel.put({ ...picture, into: asked?.into ?? null, first: this.first, ...this.after, ...(clear && { clear }), ...(at && { cursor: at }) })
    if (asked) this.asked.set(id, asked)
    this.panel.show({ type: 'shots' }, monitor)
  }
  /** 고른 자리에 테두리를 두르고, 작은 창이 다 읽을 때까지 기다린다. 스크롤은 사용자가 한다 */
  private async follow(area: Area, { here, monitors }: Field, asked: Asked | null, signal: AbortSignal): Promise<void> {
    const a = fitArea(area, here)
    const place = seat(a, here, monitors)
    if (!place) throw new Error(tr(NO_SEAT))
    // 덮은 창이 사라지기 전에 읽으면 그 모습이 그림에 남는다
    await wait(this.o.settle)
    if (signal.aborted) return void asked?.done(null)
    this.pending = asked
    const over = Promise.withResolvers<void>()
    signal.addEventListener('abort', () => over.resolve())
    this.rolling = { monitor: here, area: a, end: over.resolve }
    const rim = edge((page, x) => this.host.openWindow(page, x), here, a)
    const timer = setTimeout(() => this.panel.tell({ type: 'finish' }), this.o.longest)
    this.panel.show({ type: 'scroll' }, here, place)
    await over.promise
    clearTimeout(timer)
    this.rolling = null
    if (!rim.isDestroyed()) rim.destroy()
    this.panel.stand()
  }
  private save(change: Partial<Plan>): void {
    this.plan = { ...this.plan, ...change }
    this.host.core.settings.setMany({ [PLAN]: JSON.stringify(this.plan) })
  }

  // ── 덮는 창 ──
  private get cover(): Covers {
    if (!this.covers) throw new Error(tr('화면을 고르는 중이 아닙니다.'))
    return this.covers
  }
  /** 부른 창을 가진 덮개. 속도를 재는 것이거나 고르는 중인 것 */
  private holder(wc: WebContents): Covers {
    return this.meter.holder(wc) ?? this.cover
  }
  /** 덮는 창이 부른 것인지 확인한다 */
  private from(wc: WebContents): Covers {
    if (!this.cover.owns(wc)) throw new Error(tr('허용되지 않은 호출입니다.'))
    return this.cover
  }
  /** 미리 만든 창이 청한 것은 그 창을 쓸 때까지 답하지 않는다 */
  frame = (wc: WebContents): Promise<Frozen> => this.spares?.waiting(wc)?.then(() => this.cover.frame(wc)) ?? this.holder(wc).frame(wc)
  painted = (wc: WebContents): void => this.holder(wc).painted(wc)
  choose(wc: WebContents, x: unknown): void {
    const covers = this.from(wc)
    const choice = choiceOf(x)
    // 덮은 창을 닫기 전에 알려야 바로 다시 고를 수 있다
    if (choice.mode === 'scroll' && !seat(choice.area, covers.at(wc), this.eye.monitors())) throw new Error(tr(NO_SEAT))
    this.save(choice.mode === 'delay' ? { seconds: choice.seconds } : isMode(choice.mode) ? { mode: choice.mode } : {})
    covers.choose(wc, choice)
  }
  palette(wc: WebContents): Palette {
    if (!this.holder(wc).owns(wc)) throw new Error(tr('허용되지 않은 호출입니다.'))
    const monitors = this.eye.monitors()
    return { ...this.plan, app: this.appShown, canRepeat: !!monitorOf(this.plan.last, monitors), monitors: monitors.length }
  }
  tune(wc: WebContents, change: unknown): Palette {
    const covers = this.from(wc)
    // 지난 자리는 찍을 때만 적는다
    this.save({ ...planOf(change, this.plan), last: this.plan.last })
    const app = (change as { app?: unknown } | null)?.app
    if (typeof app === 'boolean' && app !== this.appShown) {
      this.showApp(app)
      const now = this.palette(wc)
      covers.finish('again')
      return now
    }
    covers.tell(wc)
    return this.palette(wc)
  }
  cancel = (wc: WebContents): void => this.cover.cancel(wc)
  windows(wc: WebContents): Promise<WindowItem[]> {
    const skip = this.from(wc).ids
    const panel = this.panel.window?.getMediaSourceId()
    return this.eye.windows(panel ? [...skip, panel] : skip)
  }

  // ── 창 찍기 ──
  /** 찍은 그림은 작은 창이 스스로 읽는다. 번호를 정하고 그 창에만 한 번 권한을 준다 */
  async aim(id: string): Promise<Slot & { cursor: boolean }> {
    const next = this.grant(await this.eye.source(id), tr('창을 찾지 못했습니다. 닫혔는지 확인하고 다시 찍어 주세요.'))
    return { ...next, cursor: this.plan.cursor }
  }
  private grant(video: Streams['video'] | null, lost: string): Slot {
    const win = this.panel.window
    if (!video || !win) throw new Error(lost)
    this.host.allowCapture(win, video)
    const asked = this.pending
    this.pending = null
    const id = this.panel.reserve()
    if (asked) this.asked.set(id, asked)
    return { id, into: asked?.into ?? null, first: this.first, ...this.after }
  }

  // ── 스크롤 캡처 ──
  async roll(): Promise<Slot & Roll> {
    if (!this.rolling) throw new Error(tr('스크롤을 받는 중이 아닙니다.'))
    const { monitor, area } = this.rolling
    const { width, height } = monitor
    return { ...this.grant(await this.eye.screen(monitor), tr('화면을 읽지 못했습니다. 다시 찍어 주세요.')), width, height, area, scale: scaleOf(monitor) }
  }
  rolled = (): void => this.rolling?.end()

  // ── 작은 창 ──
  inbox = (): Inbox => ({ ...this.panel.take(), canEdit: this.host.canEditPicture() })
  async attach(shot: number, png: unknown, where: AttachTo, extra: unknown): Promise<Place> {
    checkPng(png)
    const drawing = { png, layers: extra instanceof Uint8Array ? extra : null }
    const { core } = this.host
    const asked = this.asked.get(shot)
    // 쓰던 자리가 없어졌으면 그 기록의 끝에 붙이고 기록을 연다
    const lost = where.type === 'here' && asked?.gone() ? asked.into : null
    const to: AttachTo = lost ? { type: 'entry', id: lost.id } : where
    if (to.type === 'here') {
      if (!asked) throw new Error(tr('넣을 기록을 찾지 못했습니다. 다른 곳을 고르세요.'))
      const made = store(core, asked.into.id, drawing)
      this.host.keepAttached(made)
      asked.done(made)
      this.asked.delete(shot)
      this.panel.held.delete(shot)
      this.host.showMain()
      return asked.into
    }
    // 그 기록을 고치던 중이면 먼저 저장해야 덧붙인 것과 부딪히지 않는다
    const error = await this.host.flush()
    if (error) throw new Error(tr('편집 중인 내용을 저장하지 못해 붙이지 않았습니다. {error}', { error }))
    const { place, made } = attach(core, drawing, to)
    this.host.keepAttached(made)
    if (to.type === 'journal') this.keepFirst(shot, 'journal')
    this.drop(shot)
    if (lost) this.openEntry(place.id)
    return place
  }
  /** 기다리던 본문은 그림 편집이 이어받아 답한다 */
  edit(shot: number, png: unknown, extra: unknown): void {
    checkPng(png)
    const asked = this.asked.get(shot)
    this.host.editPicture({ png, layers: extra instanceof Uint8Array ? (extra as Uint8Array<ArrayBuffer>) : null, into: asked ? { place: asked.into, done: (a) => this.give(asked, a) } : null })
    this.asked.delete(shot)
    this.drop(shot)
  }
  /** 그림 편집에서 오래 고치는 동안 기다리던 본문이 없어질 수 있다. 그러면 기록의 끝에 적고 기록을 연다 */
  private give(asked: Asked, a: Attachment | null): void {
    if (a && asked.gone()) this.openEntry(mentionOrDrop(this.host.core, a).id)
    asked.done(a)
  }
  /** 넣으려던 본문이 그사이 다른 기록으로 바뀌었다. 첨부한 그림을 그 기록의 끝에 적는다 */
  async mention(id: string): Promise<void> {
    const a = this.host.core.attachments.get(id)
    if (!a) throw new Error(tr('첨부를 찾지 못했습니다.'))
    const error = await this.host.flush()
    if (error) throw new Error(tr('편집 중인 내용을 저장하지 못했습니다. {error}', { error }))
    mention(this.host.core, a)
  }
  drop(shot: number): void {
    this.asked.get(shot)?.done(null)
    this.asked.delete(shot)
    this.panel.held.delete(shot)
  }
  places = (query: string): Place[] => places(this.host.core, String(query))
  async copy(shot: number, png: unknown): Promise<void> {
    checkPng(png)
    await this.eye.copy(png)
    this.keepFirst(shot, 'copy')
  }
  /** 그림의 글자를 읽어 클립보드에 넣는다. 그림은 메모리로만 건네고 읽은 글은 적지 않는다 */
  async text(shot: number, png: unknown): Promise<ShotText | null> {
    checkPng(png)
    const turn = (this.reading = Symbol('reading'))
    const stopped = (): boolean => this.reading !== turn || !this.panel.held.has(shot)
    const got = await this.host.readPicture(png, stopped)
    // 다 읽는 사이에 그만두었으면 쓰던 클립보드를 바꾸지 않는다
    if (!got || stopped()) return null
    this.reading = null
    const text = got.lines.map((l) => l.text).join('\n')
    if (text) this.eye.copyText(text)
    return { state: text ? 'ok' : got.state === 'empty' || got.state === 'big' ? got.state : 'failed', text, cut: got.cut }
  }
  stopText = (): void => { this.reading = null }
  copyText = (text: string): void => this.eye.copyText(text)
  async saveFile(shot: number, png: unknown): Promise<string> {
    checkPng(png)
    const path = await this.host.saveFile(pictureName(), png)
    this.keepFirst(shot, 'file')
    return this.kept(shot, path)
  }
  async saveAs(shot: number, png: unknown): Promise<string | null> {
    checkPng(png)
    const path = await this.host.saveAs(this.panel.window, pictureName(), png)
    return path && this.kept(shot, path)
  }
  private kept(shot: number, path: string): string {
    this.saved.set(shot, path)
    this.safe.add(shot)
    return basename(path)
  }
  showSaved = (shot: number): void => {
    const path = this.saved.get(shot)
    if (path) this.host.showFile(path)
  }
  // ── 첫 단추 ──
  private get first(): Finish {
    return firstFinish(this.host.core.settings.get(FIRST), this.startedFrom)
  }
  /** 다음에 찍을 때 첫 단추로 둔다. 본문에 넣으려고 찍은 것은 늘 그 자리가 먼저라 세지 않는다 */
  private keepFirst(shot: number, chosen: Finish): void {
    if (this.asked.has(shot) || this.first === chosen) return
    const { settings } = this.host.core
    settings.setMany({ [FIRST]: keepFinish(settings.get(FIRST), this.startedFrom, chosen) })
  }
  /** large: 주석을 달기 시작한다 */
  resize = (large: boolean): void => {
    if (large) this.safe.clear()
    this.panel.resize(large)
  }
  reveal = (): void => this.panel.back()
  close = (): void => this.panel.close()
  openEntry(id: string): void {
    this.host.showMain('open_entry', this.host.core.entries.require(id).id)
  }
  ownsPanel = (wc: WebContents): boolean => this.panel.owns(wc)
  /** 닫으면 남은 것은 모두 버린다. 기다리던 본문에는 넣지 않는다고 알린다 */
  private closed(): void {
    this.rolling?.end()
    this.pending?.done(null)
    this.pending = null
    for (const a of this.asked.values()) a.done(null)
    this.asked.clear()
    this.saved.clear()
    this.safe.clear()
  }

  // ── 권한 ──
  ask = (): Promise<boolean> => this.eye.ask()
  openSettings = (): Promise<void> => this.eye.openSettings()
}
