/** 막대와 찍기. 읽은 화면은 막대의 화면이 PNG로 만들고, 디스크에 적은 뒤에 한 단계로 센다. 찍는 키는 찍는 중에만 잡는다 */
import { randomUUID } from 'node:crypto'
import { setTimeout as delay } from 'node:timers/promises'
import type { Point, WebContents } from 'electron'
import { tr } from '../../../shared/i18n'
import {
  firstView, MOST_STEPS, type RawShot, SHOT_KEY, type Shot, type StepDoc, type StepsLeft, type StepsPhase, type StepsState
} from '../../../shared/tools/steps'
import { DEFAULT_SETTINGS } from '../../../shared/settings'
import type { RawPicture } from '../../../shared/tools/raw'
import { Bar } from '../common/bar'
import type { ToolHost } from '../common/host'
import type { CursorAt, Monitor } from '../common/screens'
import { since } from '../common/timing'
import type { StepDrafts } from '../../repos/step-drafts'
import type { StepsAdapter } from './adapter'
import { noteOpen, remember } from './remember'
import { Ring } from './ring'

/** 화면에 아직 넘기지 않았거나 PNG로 만드는 중인 장수의 한도. 넘치면 놓친 것으로 센다 */
const QUEUE = 6
/** 막대가 찍히는 컴퓨터에서 투명하게 하고 화면에 반영되기를 기다리는 시간 */
const HIDE = 60
/** 끝낼 때 적던 것을 기다리는 시간 */
const PATIENCE = 15_000
/** 3초 뒤 찍기 */
const MOST_WAIT = 10

interface Taken {
  draft: string
  shot: Omit<Shot, 'id'>
  /** 찍는 키를 누른 때 */
  pressed: number
}

export interface RecorderDeps {
  host: ToolHost
  eye: StepsAdapter
  drafts: StepDrafts
  quiet: boolean
  /** 끝냈거나 그만두고 다듬기로 간다. doc이 null이면 남은 것이 없다 */
  done(doc: StepDoc | null): Promise<void>
  /** 새 초안 */
  create(from: string | null): Promise<StepDoc>
}

export class Recorder {
  private bar: Bar | null = null
  private readonly ring: Ring
  private doc: StepDoc | null = null
  private phase: StepsPhase = 'live'
  private monitor: Monitor | null = null
  private readonly waiting: { id: string; picture: RawPicture }[] = []
  private readonly taken = new Map<string, Taken>()
  /** 읽는 차례를 기다리거나 읽는 중인 장수 */
  private grabbing = 0
  private chain: Promise<unknown> = Promise.resolve()
  private drained: (() => void)[] = []
  private missed = 0
  private why: string | null = null
  private broken: string | null = null
  private count = 0
  private tick: ReturnType<typeof setInterval> | undefined
  private only: string | null = null
  private more = false
  private last: string | null = null
  private left: StepsLeft | null = null
  private back: (() => void) | null = null
  /** 끝내거나 그만두는 중. 두 번 들어와도 한 번만 돈다 */
  private ending: Promise<void> | null = null
  private black = false

  constructor(private o: RecorderDeps) {
    this.ring = new Ring((x) => o.host.openWindow('ring', x))
  }

  get active(): boolean {
    return !!this.bar
  }
  /** 지금 적고 있는 초안 */
  get using(): string | null {
    return this.bar ? (this.doc?.id ?? null) : null
  }
  private get pending(): number {
    // 화면에 넘기기를 기다리는 것(waiting)은 taken에도 있다
    return this.grabbing + this.taken.size
  }
  owns = (wc: WebContents): boolean => !!this.bar?.owns(wc)
  ownsRing = (wc: WebContents): boolean => this.ring.owns(wc)
  ringState = (): ReturnType<Ring['state']> => this.ring.state()

  // ── 열기 ──
  /** 막대를 띄우고 찍기를 시작한다. 앞의 단계가 있으면 이어서 찍는다 */
  begin(doc: StepDoc, o: { stay?: boolean; only?: string; more?: boolean } = {}): void {
    this.show(doc, o)
    if (this.o.eye.granted()) this.live()
    else this.phase = 'denied'
    this.tell()
  }
  /** 앞서 끝내지 못한 것이 있다고 묻는다 */
  ask(doc: StepDoc, left: StepsLeft): void {
    this.show(doc, {})
    this.left = left
    this.phase = 'left'
    this.tell()
  }
  private show(doc: StepDoc, o: { stay?: boolean; only?: string; more?: boolean }): void {
    this.close()
    this.doc = doc
    this.only = o.only ?? null
    this.more = !!o.more
    this.missed = 0
    this.why = null
    this.broken = null
    this.black = false
    this.left = null
    this.last = [...doc.steps].reverse().find((s) => s.shot)?.shot?.id ?? null
    const all = this.o.eye.monitors()
    this.monitor = all.find((m) => m.id === this.o.eye.cursor().monitor) ?? all[0]!
    this.back = o.stay ? null : this.o.host.hideWindows()
    const bar: Bar = new Bar({
      open: (x) => this.o.host.openWindow('bar', x), quiet: this.o.quiet, busy: () => this.keeps(),
      closed: (crashed) => { if (this.bar === bar) void this.gone(crashed) }
    }, this.monitor)
    this.bar = bar
    noteOpen(this.o.host, doc.id)
  }
  private live(): void {
    this.phase = 'live'
    this.broken = this.o.host.holdKey(SHOT_KEY, () => this.press())
  }
  private stopKeys(): void {
    this.o.host.letKey(SHOT_KEY)
    clearInterval(this.tick)
    this.count = 0
  }

  // ── 찍기 ──
  /** 찍는 키를 눌렀다 */
  press(): void {
    if (this.phase === 'live' && !this.count) this.capture(true)
  }
  /** byKey: 찍는 키로 눌렀다. 커서가 우리 막대 위면 막대를 누르려던 것이라 무시한다 */
  private capture(byKey: boolean): void {
    const { doc, bar } = this
    if (!doc || !bar || this.o.host.isLocked()) return
    const at = this.o.eye.cursor()
    const monitor = this.o.eye.monitors().find((m) => m.id === at.monitor)
    if (!monitor) return
    const onBar = this.onBar(monitor, at)
    if (onBar && byKey) return
    if (this.pending >= QUEUE) {
      this.missed++
      // 고리가 그림에 들 수 있는 컴퓨터에서는 읽는 중에 띄우지 않는다
      if (this.o.eye.unseen || !this.grabbing) this.ring.flash(this.pointOf(monitor, at), 'missed')
      this.tell()
      return
    }
    if (!this.only && doc.steps.length + this.pending >= MOST_STEPS) {
      this.why = tr('단계는 {n}개까지 만들 수 있습니다.', { n: MOST_STEPS })
      this.tell()
      return
    }
    this.why = null
    this.grabbing++
    const pressed = performance.now()
    // 고리가 그림에 들지 않는 컴퓨터에서는 누르자마자 보인다. 다 읽을 때까지 기다리면 늦게 반응하는 것처럼 보인다
    if (this.o.eye.unseen && !onBar) this.ring.flash(this.pointOf(monitor, at), 'shot')
    this.chain = this.chain
      .then(() => this.grab(doc.id, monitor, onBar ? null : at, pressed))
      .catch((e: unknown) => { this.why = e instanceof Error ? e.message : String(e) })
      .finally(() => {
        this.grabbing--
        this.tell()
        this.settle()
      })
    this.tell()
  }
  private pointOf(m: Monitor, at: CursorAt): Point {
    return { x: m.bounds.x + (at.x * m.bounds.width) / m.width, y: m.bounds.y + (at.y * m.bounds.height) / m.height }
  }
  private onBar(m: Monitor, at: CursorAt): boolean {
    const b = this.bar!.win.getBounds()
    const p = this.pointOf(m, at)
    return p.x >= b.x && p.y >= b.y && p.x < b.x + b.width && p.y < b.y + b.height
  }
  private barOn(m: Monitor): boolean {
    const b = this.bar!.win.getBounds()
    return b.x < m.bounds.x + m.bounds.width && b.x + b.width > m.bounds.x && b.y < m.bounds.y + m.bounds.height && b.y + b.height > m.bounds.y
  }
  private async grab(draft: string, m: Monitor, at: CursorAt | null, pressed: number): Promise<void> {
    if (!this.bar) return
    const { unseen } = this.o.eye
    if (!unseen) this.ring.hide()
    // 막대가 그림에 드는 컴퓨터에서는 찍는 순간만 투명하게 한다
    const hide = !unseen && this.barOn(m)
    const win = this.bar.win
    if (hide) {
      win.setOpacity(0)
      await delay(HIDE)
    }
    try {
      await this.o.eye.grab([m], (_, picture) => {
        const id = randomUUID()
        const shot = { width: picture.width, height: picture.height, scale: m.width / m.bounds.width, at: at && { x: at.x, y: at.y } }
        this.taken.set(id, { draft, shot, pressed })
        this.waiting.push({ id, picture })
      })
    } finally {
      if (hide && !win.isDestroyed()) win.setOpacity(1)
    }
    if (at && this.bar && !unseen) this.ring.flash(this.pointOf(m, at), 'shot')
  }
  /** 막대의 화면이 PNG로 만들 다음 그림 */
  raw = (): RawShot | null => this.waiting.shift() ?? null
  put = async (id: string, png: Uint8Array, small: Uint8Array, black = false): Promise<void> => {
    const meta = this.taken.get(id)
    const { doc } = this
    if (!meta || !doc || doc.id !== meta.draft) {
      this.taken.delete(id)
      return this.settle()
    }
    try {
      await this.o.drafts.putShot(doc.id, id, png, small)
      // 기다리다 그만둔 뒤에 끝난 장이다. 지금 적으면 다듬기 창이 그사이 적은 것을 덮는다. 남은 그림은 다듬기 창이 치운다
      if (this.doc !== doc || !this.bar) return
      const shot: Shot = { id, ...meta.shot }
      const step = this.only ? doc.steps.find((s) => s.id === this.only) : undefined
      if (step) Object.assign(step, { shot, view: firstView(shot), crop: null, marks: 'ring' })
      else doc.steps.push({ id: randomUUID(), text: '', shot, view: firstView(shot), crop: null, marks: 'ring' })
      await this.o.drafts.write(doc)
      since('step.saved', meta.pressed)
      this.last = id
      this.black = !!black
      remember(this.o.host, doc)
    } catch (e) {
      this.why = e instanceof Error ? e.message : String(e)
    } finally {
      this.taken.delete(id)
      this.tell()
      this.settle()
    }
    // 한 단계만 다시 찍으러 왔으면 바로 돌아간다
    if (this.only && !this.why) void this.finish()
  }
  lost = (id: string, why: string): void => {
    if (!this.taken.delete(id)) return
    this.why = String(why)
    this.tell()
    this.settle()
  }
  private settle(): void {
    if (this.pending) return
    for (const done of this.drained.splice(0)) done()
  }
  /** 읽고 적던 것이 끝날 때까지 기다린다. 화면이 답하지 않으면 그만 기다린다 */
  private drain(): Promise<void> {
    if (!this.pending) return Promise.resolve()
    return new Promise((done) => {
      const timer = setTimeout(() => {
        if (this.pending) this.o.host.tell(tr('{n}장을 적지 못했습니다.', { n: this.pending }))
        done()
      }, PATIENCE)
      this.drained.push(() => {
        clearTimeout(timer)
        done()
      })
    })
  }

  // ── 막대 ──
  state = (): StepsState => ({
    phase: this.phase, id: this.doc?.id ?? null, count: this.doc?.steps.length ?? 0, pending: this.pending, missed: this.missed, last: this.last,
    keys: this.o.host.core.settings.get(SHOT_KEY, (DEFAULT_SETTINGS as Record<string, string>)[SHOT_KEY]), broken: this.broken, wait: this.count, why: this.why,
    only: this.only && this.doc ? this.doc.steps.findIndex((s) => s.id === this.only) + 1 : null,
    unseen: this.o.eye.unseen, left: this.left, more: this.more, black: this.black
  })
  shoot = (seconds: unknown): void => {
    if (this.phase !== 'live' || this.count) return
    const wait = Math.min(MOST_WAIT, Math.max(0, Math.round(Number(seconds) || 0)))
    if (!wait) {
      this.capture(false)
      return
    }
    this.count = wait
    this.tick = setInterval(() => {
      if (--this.count > 0) {
        this.tell()
        return
      }
      clearInterval(this.tick)
      this.capture(false)
      this.tell()
    }, 1000)
    this.tell()
  }
  unshoot = (): void => {
    if (!this.count) return
    clearInterval(this.tick)
    this.count = 0
    this.tell()
  }
  pause = (): void => {
    if (this.phase !== 'live') return
    this.stopKeys()
    this.phase = 'paused'
    this.tell()
  }
  goOn = async (): Promise<void> => {
    if (!this.bar || this.phase === 'live') return
    if (!this.o.eye.granted()) this.phase = 'denied'
    else this.live()
    this.left = null
    this.tell()
  }
  /** 새 찍는 키를 듣는 동안에는 지금 키를 놓는다. 그래야 같은 조합을 누른 것이 화면에 온다 */
  hush = (on: unknown): void => {
    if (this.phase !== 'live') return
    if (on) this.o.host.letKey(SHOT_KEY)
    else this.broken = this.o.host.holdKey(SHOT_KEY, () => this.press())
    this.tell()
  }
  undo = async (): Promise<void> => {
    const { doc } = this
    if (!doc || this.only || !doc.steps.length || this.pending) return
    doc.steps.pop()
    this.last = [...doc.steps].reverse().find((s) => s.shot)?.shot?.id ?? null
    this.black = false
    await this.o.drafts.write(doc)
    remember(this.o.host, doc)
    this.tell()
  }
  private end(work: () => Promise<void>): Promise<void> {
    this.ending ??= work().finally(() => { this.ending = null })
    return this.ending
  }
  finish = (): Promise<void> => this.end(() => this.finishNow())
  /** 막대를 닫고 적어 둔 것은 남긴다. 다듬다가 왔으면 다듬기로 돌아간다 */
  leave = (): Promise<void> => this.end(() => this.leaveNow())
  private async finishNow(): Promise<void> {
    const { doc } = this
    if (!this.bar || !doc) return
    this.stopKeys()
    this.phase = 'paused'
    this.tell()
    await this.drain()
    this.close()
    const empty = !doc.steps.length && !doc.title
    if (empty) await this.o.drafts.dropIfEmpty(doc.id)
    await this.o.done(empty ? null : doc)
  }
  private async leaveNow(): Promise<void> {
    const { doc, more } = this
    if (!this.bar) return
    this.stopKeys()
    this.phase = 'paused'
    await this.drain()
    this.close()
    noteOpen(this.o.host, null)
    if (more) await this.o.done(doc)
    else if (doc && !doc.steps.length && !doc.title) await this.o.drafts.dropIfEmpty(doc.id)
  }
  /** 끝내지 못한 것은 두고 새로 시작한다 */
  fresh = async (): Promise<void> => {
    if (this.phase !== 'left' || !this.bar) return
    const from = this.doc?.from ?? null
    this.doc = await this.o.create(from)
    this.left = null
    this.last = null
    noteOpen(this.o.host, this.doc.id)
    await this.goOn()
  }
  fit = (w: number, h: number): void => { if (w > 0 && h > 0) this.bar?.fit(w, h) }
  reveal = (): void => this.bar?.reveal()
  private tell(): void {
    this.bar?.tell()
  }
  /** 창을 ⌘W로 닫는 것은 끝내기다. 찍은 것이 없으면 그냥 닫는다 */
  private keeps(): boolean {
    if (this.o.host.isQuitting() || this.phase === 'left' || !(this.pending || this.doc?.steps.length)) return false
    void this.finish()
    return true
  }
  /** 창이 사라졌다. 찍어 둔 것은 디스크에 있다 */
  private async gone(crashed: boolean): Promise<void> {
    const { doc, more } = this
    this.bar = null
    this.stopKeys()
    this.ring.close()
    this.unhide()
    this.waiting.length = 0
    this.taken.clear()
    this.settle()
    // 끝내는 중이면 그쪽이 마저 한다
    if (this.o.host.isQuitting() || this.ending) return
    if (crashed) this.o.host.tell(tr('절차 기록 막대가 꺼졌습니다. 찍은 것은 남아 있습니다.'))
    noteOpen(this.o.host, null)
    if (more) await this.o.done(doc)
    else if (doc && !doc.steps.length && !doc.title) await this.o.drafts.dropIfEmpty(doc.id)
  }
  private close(): void {
    const { bar } = this
    this.bar = null
    this.stopKeys()
    this.ring.close()
    this.waiting.length = 0
    this.taken.clear()
    bar?.close()
    this.unhide()
  }
  private unhide(): void {
    this.back?.()
    this.back = null
  }

  // ── 잠금과 끝내기 ──
  lock(now: boolean): void {
    if (!this.bar) return
    this.pause()
    if (now) this.bar.win.hide()
  }
  /** 앱을 끝낸다. 적던 것을 마저 적고 키를 놓는다 */
  async rest(): Promise<void> {
    if (!this.bar) return
    this.stopKeys()
    this.phase = 'paused'
    await this.drain()
  }
}
