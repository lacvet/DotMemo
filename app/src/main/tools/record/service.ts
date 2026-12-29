/** 녹화의 창과 파일. 찍는 일은 막대의 화면이 하고, 여기서는 고를 자리, 권한, 디스크, 붙이기를 맡는다 */
import { sentences, tr, trLater } from '../../../shared/i18n'
import { basename, dirname } from 'node:path'
import { shell, type BrowserWindow, type WebContents } from 'electron'
import { type Finish, firstFinish, keepFinish, type ToolFrom } from '../../../shared/tools/alone'
import type { AttachTo, Inserted, Place } from '../../../shared/tools/place'
import {
  type Aimed, type AreaState, type Attached, boxOf, type Clip, clipUrl, type Draft, FIRST_RECORD, type InUse, type Listed, OPEN_RECORD, type Outside, type Phase, PHASES,
  type RecordPlan, recordPlanOf, type RecordState, ROOM_TO_START, type Saved, type Target, type What, WHOLE, type WindowChoice
} from '../../../shared/tools/record'
import { firstKey, TOOLS } from '../../../shared/tools/registry'
import { places } from '../common/attach'
import { Bar } from '../common/bar'
import { capturing } from '../common/busy'
import type { ToolHost } from '../common/host'
import type { MediaFile, MediaFiles } from '../common/media-files'
import { inUse } from '../common/media-uses'
import type { Monitor } from '../common/screens'
import { attach, insertion, mention, usesOf } from '../common/video-attach'
import type { RecordAdapter } from './adapter'
import { Areas } from './areas'
import { areaOf, cursorIn, FIRST_BOX, isWhole } from './geometry'
import { canOpenVideo, recordName, trimmedName } from './names'

export interface RecordOptions {
  /** 시험: 초점을 빼앗지 않는다 */
  quiet: boolean
  /** 컴퓨터 소리를 정말로 읽는다. 시험에서는 읽지 않는다 */
  loopback: boolean
  /** 시험에서 자리가 모자란 것처럼 꾸민다 */
  room?: () => number | null
}
/** 본문의 '/' 메뉴가 기다린다 */
interface Asked {
  into: Place
  /** 기다리던 본문이 없어졌다. 창을 닫았거나 화면이 죽었다 */
  gone(): boolean
  done(x: Inserted | null): void
}
const PLAN = 'v5_tool_record_plan'
const FIRST = firstKey('record')
/** 고르는 중. 앱이 잠기거나 단축키를 다시 누르면 그만둔다 */
const CHOOSING: readonly Phase[] = ['pick', 'count']
const RUNNING: readonly Phase[] = ['live', 'paused', 'finishing']
/** 세는 때부터 마무리까지. 이 동안에는 받아쓰기를 끈다 */
const HOLDING: readonly Phase[] = ['count', ...RUNNING]
/** 앱을 끝낼 때 마무리를 기다리는 시간. 이보다 길면 까닭을 알리고 끝낼지 묻게 한다 */
const PATIENCE = 4500
const MOVING = trLater('데이터 폴더를 옮기는 중입니다. 앱이 다시 켜진 뒤에 녹화하세요.')
const LATE = trLater('녹화를 마무리하는 중입니다. 지금 끝내도 찍은 것은 컴퓨터에 남아 있고, 다음에 켤 때 이어서 마무리합니다.')
const gb = (n: number): string => `${(n / 1024 ** 3).toFixed(1)}GB`
const mb = (n: number): string => `${(n / 1024 ** 2).toFixed(1)}MB`

export class RecordService {
  private bar: Bar | null = null
  private areas: Areas
  private phase: Phase = 'pick'
  private count = 0
  private plan: RecordPlan = FIRST_RECORD
  private target: Target | null = null
  /** 막대가 있는 모니터 */
  private here: Monitor | null = null
  private asked: Asked | null = null
  /** 기록 창 밖에서 시작했으면 앱 창을 숨기지도 앞으로 가져오지도 않는다 */
  private from: Outside | null = null
  /** 녹화 → 파일로 저장한 자리 */
  private readonly copies = new Map<string, string>()
  private left: Clip | null = null
  private shown: Clip | null = null
  /** 끝내지 못한 녹화를 이번에 켠 뒤로 살폈다 */
  private looked = false
  /** 앱을 끝내려고 마무리를 기다린다 */
  private rested: (() => void) | null = null
  private full: string | null = null
  private stop = false
  /** 남은 자리를 재는 동안 또 누르면 창이 둘 생긴다 */
  private opening = false
  /** 숨긴 앱 창을 되돌린다 */
  private back: (() => void) | null = null
  /** DotMemo의 창이 함께 찍히는지. 단축키로 시작하면 보이던 그대로 찍는다 */
  private appShown = false
  /** 녹화로 만드는 파일의 번호 → 다 만들면 치울 녹화 */
  private readonly raws = new Map<number, string>()
  private readonly holding = capturing.flag('screen')

  constructor(private host: ToolHost, private eye: RecordAdapter, private files: MediaFiles, private o: RecordOptions) {
    this.areas = new Areas((page, x) => host.openWindow(page, x), () => this.close())
    host.onLock(() => { if (this.bar && CHOOSING.includes(this.phase)) this.close() })
    host.onQuit((why) => (why === 'move' ? this.busy() : this.rest()))
    void files.sweep()
  }

  // ── 시작 ──
  async start(how: What | 'again', from?: ToolFrom): Promise<void> {
    if (from === 'work') {
      // 잠겨 있으면 가져가지 않는다. 앱이 들고 있다가 잠금을 풀면 다시 켠다
      return this.host.isLocked() ? this.host.showMain() : this.reopen(this.host.received().work)
    }
    await this.run(how, from && (from === 'key' ? from : 'alone'), null)
  }
  /** from: 영상을 기다리는 본문의 창 */
  async insert(how: What | 'again', entryId: string, from: WebContents): Promise<Inserted | null> {
    const e = this.host.core.entries.require(entryId)
    if (e.isLocked) throw new Error(tr('편집을 막아 둔 기록입니다.'))
    const { promise, resolve } = Promise.withResolvers<Inserted | null>()
    let gone = false
    const lose = (): void => { gone = true }
    from.once('destroyed', lose)
    from.once('render-process-gone', lose)
    try {
      await this.run(how, undefined, { into: { id: e.id, title: e.title }, gone: () => gone, done: resolve })
      return await promise
    } finally {
      from.off('destroyed', lose)
      from.off('render-process-gone', lose)
    }
  }
  private async run(how: What | 'again', from: Outside | undefined, asked: Asked | null): Promise<void> {
    // 앱을 잠가도 찍던 것은 끝낼 수 있어야 한다
    if (this.bar && RUNNING.includes(this.phase)) {
      asked?.done(null)
      this.stop = true
      this.bar.reveal()
      return this.bar.tell()
    }
    if (this.host.isMoving()) {
      asked?.done(null)
      throw new Error(tr(MOVING))
    }
    if (this.host.isLocked() || this.opening) {
      asked?.done(null)
      return this.opening ? undefined : this.host.showMain()
    }
    if (this.bar) {
      const again = CHOOSING.includes(this.phase)
      // 끝난 녹화는 파일로 남아 있으므로 새로 찍는다. 본문에서 시작했으면 새로 찍은 것도 그 자리에 넣는다
      const waiting = again ? null : this.asked
      if (waiting) this.asked = null
      this.close()
      // 고르는 중에 다시 누르면 그만둔다
      if (again) return void asked?.done(null)
      if (asked) waiting?.done(null)
      else asked = waiting
    }
    this.plan = recordPlanOf(this.host.core.settings.get(PLAN))
    if (how !== 'again') this.plan = { ...this.plan, what: how }
    this.from = from ?? null
    // 도구만 켜는 사람은 기록 창을 열지 않는다. 끝내지 못한 녹화를 여기서도 보인다
    if (!asked && !this.looked && this.host.core.settings.get(OPEN_RECORD) && (await this.resume())) return
    await this.open(!!from, asked)
    if (this.eye.granted() && !this.full) this.aimAt(this.plan.what)
  }
  private async open(stay: boolean, asked: Asked | null): Promise<void> {
    this.opening = true
    const room = await this.room().finally(() => { this.opening = false })
    const full = room < ROOM_TO_START ? tr('저장할 디스크에 {room}만 남았습니다. 2GB가 넘어야 시작할 수 있습니다.', { room: gb(room) }) : null
    this.show(full || !this.eye.granted() ? 'trouble' : 'pick', stay, asked)
    this.full = full
  }
  /** 막대의 창을 만든다. 기다리는 일이 없어야 한다. 창이 하나도 없는 틈에 앱이 끝날 수 있다 */
  private show(phase: Phase, stay: boolean, asked: Asked | null): void {
    const all = this.eye.monitors()
    const at = this.eye.cursor()
    const inside = ({ bounds: b }: Monitor): boolean => at.x >= b.x && at.y >= b.y && at.x < b.x + b.width && at.y < b.y + b.height
    this.here = all.find(inside) ?? all[0]!
    this.phase = phase
    this.full = null
    this.left = null
    this.shown = null
    this.count = 0
    this.stop = false
    this.asked = asked
    this.target = null
    this.showApp(stay || this.plan.app)
    const bar: Bar = new Bar({
      open: (x) => this.host.openWindow('bar', x), quiet: this.o.quiet, busy: () => this.keepsBar(), closed: (crashed) => { if (this.bar === bar) void this.gone(bar, crashed) }
    }, this.here)
    this.bar = bar
    this.mark()
  }
  private mark(): void {
    this.holding(!!this.bar && HOLDING.includes(this.phase))
  }
  /** 앞서 켰을 때 끝내지 못한 녹화를 보인다. 없으면 false */
  async resume(): Promise<boolean> {
    if (this.host.isLocked() || this.bar || this.opening) return false
    this.looked = true
    const [last] = await this.files.unfinished()
    if (!last) this.note(null)
    if (!last || this.bar) return false
    this.show('finishing', true, null)
    this.recover(last)
    return true
  }
  private recover(f: MediaFile): void {
    this.left = this.clip(f)
    this.bar!.tell()
  }
  /** 최근 작업에서 고른 녹화를 끝 카드로 다시 연다. 이어서 다듬거나 저장할 수 있다 */
  private async reopen(name: string | null): Promise<void> {
    if (!name || this.opening) return
    if (this.bar && RUNNING.includes(this.phase)) {
      this.bar.reveal()
      throw new Error(tr('녹화하는 중입니다. 끝낸 뒤에 다시 여세요.'))
    }
    const clip = await this.clipOf(name).catch((e: unknown) => {
      this.host.dropWork(name)
      throw e
    })
    this.close()
    this.from = 'alone'
    this.show('done', true, null)
    this.shown = clip
    this.bar!.tell()
  }
  /** 찍는 중에 막대를 닫으려 하면 닫지 않고 녹화를 끝맺는다. 끝난 뒤에 닫을 수 있다 */
  private keepsBar(): boolean {
    if (this.host.isQuitting() || !RUNNING.includes(this.phase)) return false
    this.stop = true
    this.bar?.tell()
    return true
  }
  /** 데이터 폴더를 옮기지 못하는 까닭. 옮기면 앱이 다시 켜지므로 찍던 것을 끊지 않고 기다리게 한다 */
  private async busy(): Promise<string | null> {
    if (this.bar && RUNNING.includes(this.phase)) return tr('화면을 녹화하는 중입니다. 녹화를 끝낸 뒤 다시 하세요.')
    return this.files.writes() ? tr('영상을 만드는 중입니다. 다 만든 뒤 다시 하세요.') : null
  }
  /** 앱을 끝내기 전에 찍던 것을 끝맺는다. 도중에 꺼져도 쓴 것은 남는다 */
  private async rest(): Promise<string | null> {
    if (!this.bar || !RUNNING.includes(this.phase)) return null
    const { promise, resolve } = Promise.withResolvers<string | null>()
    const timer = setTimeout(() => resolve(tr(LATE)), PATIENCE)
    this.rested = () => resolve(null)
    this.stop = true
    this.bar.tell()
    return promise.finally(() => {
      clearTimeout(timer)
      this.rested = null
    })
  }
  /** 창이 사라졌다. 쓰던 파일은 디스크에 있다 */
  private async gone(bar: Bar, crashed: boolean): Promise<void> {
    this.bar = null
    this.mark()
    this.areas.close()
    this.asked?.done(null)
    this.asked = null
    this.unhide()
    const lost = crashed && RUNNING.includes(this.phase) && !this.host.isLocked()
    if (lost) this.show('finishing', true, null)
    else this.rested?.()
    await this.files.closeAll(bar)
    if (!lost) return
    const [last] = await this.files.unfinished()
    if (last) this.recover(last)
    else this.close()
  }
  close = (): void => this.bar?.close()
  /** 숨긴 앱 창을 되돌린다 */
  /** 찍는 동안 앱의 창을 그대로 두거나 숨긴다 */
  private showApp(on: boolean): void {
    this.appShown = on
    if (on) this.unhide()
    else this.back ??= this.host.hideWindows()
  }
  private unhide(): void {
    this.back?.()
    this.back = null
    // 되돌린 앱 창이 막대를 가리지 않게 한다
    this.bar?.win.moveTop()
  }

  // ── 막대 ──
  ownsBar = (wc: WebContents): boolean => !!this.bar?.owns(wc)
  get window(): BrowserWindow | null {
    return this.bar?.win ?? null
  }
  state = (): RecordState => ({
    phase: this.phase, plan: { ...this.plan, app: this.appShown }, target: this.target, count: this.count, from: this.from,
    first: firstFinish(this.host.core.settings.get(FIRST) ?? '', this.from ?? undefined),
    into: this.host.isLocked() ? null : (this.asked?.into ?? null),
    monitors: this.eye.monitors().length, granted: this.eye.granted(),
    micOff: this.host.isOff('microphone'), soundOk: this.eye.soundOk, unseen: this.eye.unseen,
    stop: this.stop, left: this.left, shown: this.shown, full: this.full
  })
  tune(change: unknown): RecordState {
    const { what } = this.plan
    this.keepPlan(recordPlanOf(change, this.plan))
    if (this.plan.what !== what) this.aimAt(this.plan.what)
    const app = (change as { app?: unknown } | null)?.app
    if (this.phase === 'pick' && typeof app === 'boolean' && app !== this.appShown) this.showApp(app)
    return this.state()
  }
  private keepPlan(plan: RecordPlan): void {
    this.plan = plan
    this.host.core.settings.setMany({ [PLAN]: JSON.stringify(plan) })
  }
  /** 고를 것이 바뀌었다 */
  private aimAt(what: What): void {
    if (what === 'window') {
      this.target = null
      this.areas.uncover()
    } else {
      const id = this.target?.type === 'monitor' ? this.target.id : this.here!.id
      this.target = { type: 'monitor', id, box: what === 'screen' ? WHOLE : (this.plan.box ?? FIRST_BOX) }
      this.areas.cover(this.eye.monitors())
      this.bar?.win.moveTop()
    }
    this.changed()
  }
  private changed(): void {
    this.areas.tell()
    this.bar?.tell()
  }
  private monitor(id: string): Monitor {
    const m = this.eye.monitors().find((x) => x.id === id)
    if (!m) throw new Error(tr('찍을 모니터를 찾지 못했습니다. 다시 고르세요.'))
    return m
  }
  windows(): Promise<WindowChoice[]> {
    return this.eye.windows([this.bar!.win.getMediaSourceId(), ...this.areas.ids])
  }
  /** 이 창에만 화면을 한 번 읽게 한다. 곧바로 getDisplayMedia를 부른다 */
  async aim(x: Target): Promise<Aimed> {
    const target: Target = x.type === 'window'
      ? { type: 'window', id: String(x.id), name: String(x.name) }
      : { type: 'monitor', id: String(x.id), box: boxOf(x.box) ?? WHOLE }
    const video = await this.eye.source(target)
    if (!video || !this.bar) throw new Error(x.type === 'window' ? tr('창을 찾지 못했습니다. 닫혔는지 확인하고 다시 고르세요.') : tr('화면을 찾지 못했습니다. 다시 고르세요.'))
    this.target = target
    this.host.allowCapture(this.bar.win, video, this.plan.sound && this.eye.soundOk && this.o.loopback)
    return { box: target.type === 'window' ? null : target.box, cursor: target.type === 'monitor' }
  }
  tell(phase: Phase, count = 0): void {
    if (!PHASES.includes(phase)) return
    this.phase = phase
    this.mark()
    this.count = Number(count) || 0
    if (phase === 'live') this.stop = false
    this.areas.pass(phase === 'count')
    if (phase === 'live') this.edge()
    if (phase === 'finishing' || phase === 'done' || phase === 'trouble') this.areas.close()
    if (phase === 'done' || phase === 'trouble') {
      this.unhide()
      this.rested?.()
    }
    this.areas.tell()
  }
  /** 찍는 동안의 테두리. 화면 전체를 찍을 때는 두를 자리가 없다 */
  private edge(): void {
    const t = this.target
    if (t?.type !== 'monitor') {
      this.areas.close()
      return
    }
    const region = areaOf(this.monitor(t.id), t.box)
    // 막대가 영상에서 빠진다는 보장이 없으면 찍는 곳 밖으로 비킨다
    if (!this.eye.unseen) this.bar?.clear(region)
    if (isWhole(t.box)) this.areas.close()
    else this.areas.frame(region)
  }
  cursor(): { x: number; y: number } | null {
    const t = this.target
    const m = t?.type === 'monitor' ? this.eye.monitors().find((x) => x.id === t.id) : null
    return t?.type === 'monitor' && m ? cursorIn(this.eye.cursor(), m, t.box) : null
  }
  fit = (w: number, h: number): void => { if (w > 0 && h > 0) this.bar?.fit(w, h) }
  askScreen = (): Promise<boolean> => this.eye.askScreen()
  async askMic(): Promise<boolean> {
    if (this.host.isOff('microphone') || !this.bar || !(await this.eye.askMic())) return false
    if (this.bar) this.host.allowMic(this.bar.win)
    return true
  }
  openSettings = (what: 'screen' | 'mic'): Promise<void> => this.eye.openSettings(what === 'mic' ? 'mic' : 'screen')

  // ── 덮는 창 ──
  ownsArea = (wc: WebContents): boolean => this.areas.owns(wc)
  area(wc: WebContents): AreaState {
    const m = this.areas.monitorOf(wc)
    const t = this.target
    return {
      phase: this.phase, what: this.plan.what, count: this.count, here: m?.id === this.here?.id, width: m?.width ?? 0, height: m?.height ?? 0,
      box: t?.type === 'monitor' && t.id === m?.id ? t.box : null
    }
  }
  setBox(wc: WebContents, x: unknown): void {
    const box = boxOf(x)
    const id = this.areas.monitorOf(wc)?.id ?? (this.target?.type === 'monitor' ? this.target.id : null)
    if (!box || !id || this.phase !== 'pick') return
    this.target = { type: 'monitor', id, box: this.plan.what === 'screen' ? WHOLE : box }
    if (this.plan.what === 'region') this.keepPlan({ ...this.plan, box })
    this.changed()
  }

  // ── 파일 ──
  private clip = (f: MediaFile): Clip => ({ name: f.name, bytes: f.bytes, at: f.at.toISOString(), url: clipUrl(f.name) })
  private async clipOf(name: string): Promise<Clip> {
    const f = (await this.files.list()).find((x) => x.name === name.normalize('NFC'))
    if (!f) throw new Error(tr('녹화 파일을 찾지 못했습니다.'))
    return this.clip(f)
  }
  /** 켤 때 되살릴 것이 있는지 적어 둔다 */
  private note(name: string | null): void {
    const now = name ?? ''
    if ((this.host.core.settings.get(OPEN_RECORD) ?? '') !== now) this.host.core.settings.setMany({ [OPEN_RECORD]: now })
  }
  private get owner(): Bar {
    if (!this.bar) throw new Error(tr('녹화 창이 닫혔습니다.'))
    return this.bar
  }
  async make(of?: string): Promise<Draft> {
    const raw = !of
    // 찍던 것을 마무리하는 파일은 막지 않는다
    if (this.host.isMoving() && !of?.startsWith('.')) throw new Error(tr(MOVING))
    const { id, part } = await this.files.create(raw ? recordName() : of.startsWith('.') ? of.replace(/^\.[^-]+-/, '') : trimmedName(of), this.owner, !raw)
    if (raw) this.note(part)
    else if (of.startsWith('.')) this.raws.set(id, of)
    return { file: id, name: part }
  }
  put = (file: number, at: number, bytes: Uint8Array): Promise<void> => this.files.write(file, this.owner, at, bytes)
  async openFile(name: string): Promise<{ file: number; bytes: number }> {
    const { id, bytes } = await this.files.open(name, this.owner)
    return { file: id, bytes }
  }
  get = (file: number, from: number, to: number): Promise<Uint8Array<ArrayBuffer>> => this.files.read(file, this.owner, from, to)
  async keep(file: number): Promise<Clip> {
    const raw = this.raws.get(file)
    const clip = await this.clipOf(await this.files.finish(file, this.owner))
    this.raws.delete(file)
    if (raw) {
      // 새 파일이 제자리에 놓인 뒤에만 치운다
      await this.files.abandon(raw)
      await this.settled()
    }
    return this.listed(clip)
  }
  async keepRaw(name: string): Promise<Clip> {
    const clip = await this.clipOf(await this.files.rescue(name))
    await this.settled()
    return this.listed(clip)
  }
  private async settled(): Promise<void> {
    this.left = null
    // 더 앞서 끝내지 못한 것이 있으면 다음에 켤 때 보인다
    this.note((await this.files.unfinished())[0]?.name ?? null)
  }
  /** 파일로 저장하지 않아도 최근 작업에서 다시 찾는다 */
  private listed(clip: Clip): Clip {
    this.host.keepWork({ key: clip.name, title: clip.name, note: mb(clip.bytes), preview: this.files.path(clip.name) })
    return clip
  }
  async shut(file: number): Promise<void> {
    this.raws.delete(file)
    await this.files.close(file, this.owner)
  }
  room = async (): Promise<number> => this.o.room?.() ?? this.files.room()

  // ── 다 찍은 뒤 ──
  async attach(name: string, where: AttachTo): Promise<Attached> {
    const { core } = this.host
    const { asked } = this
    // 쓰던 자리가 없어졌으면 그 기록의 끝에 붙이고 기록을 연다
    const lost = where.type === 'here' && asked?.gone() ? asked.into : null
    const to: AttachTo = lost ? { type: 'entry', id: lost.id } : where
    if (to.type === 'here') {
      if (!asked) throw new Error(tr('넣을 기록을 찾지 못했습니다. 다른 곳을 고르세요.'))
      const made = await insertion(core, this.files, name, asked.into.id)
      await this.unlist(name)
      this.asked = null
      asked.done(made)
      this.host.showMain()
      return { place: asked.into, linked: 'link' in made }
    }
    // 그 기록을 고치던 중이면 먼저 저장해야 덧붙인 것과 부딪히지 않는다
    const error = await this.host.flush()
    if (error) throw new Error(sentences(tr('편집 중인 내용을 저장하지 못해 붙이지 않았습니다.'), String(error)))
    const made = await attach(core, this.files, name, to, tr('화면 녹화'))
    await this.unlist(name)
    if (lost) {
      asked?.done(null)
      this.asked = null
      this.openEntry(made.place.id)
    }
    return made
  }
  /** 작은 것은 첨부로 옮겨 가 여기에 없다. 동영상 프로젝트가 쓰는 것은 작아도 남는다 */
  private async unlist(name: string): Promise<void> {
    if (!(await this.files.list()).some((f) => f.name === name.normalize('NFC'))) this.host.dropWork(name)
  }
  async mention(made: string, entryId: string): Promise<void> {
    const error = await this.host.flush()
    if (error) throw new Error(sentences(tr('편집 중인 내용을 저장하지 못했습니다.'), String(error)))
    await mention(this.host.core, this.files, made, entryId)
  }
  places = (query: string): Place[] => places(this.host.core, String(query))
  /** 다음에도 이것을 첫 단추로 둔다 */
  chose(finish: Finish): void {
    const { settings } = this.host.core
    settings.setMany({ [FIRST]: keepFinish(settings.get(FIRST) ?? '', this.from ?? undefined, finish) })
    this.bar?.tell()
  }
  async save(name: string): Promise<Saved> {
    return this.saved(name, await this.host.saveFile(name, (part) => this.files.copyTo(name, part)))
  }
  async saveAs(owner: BrowserWindow | null, name: string): Promise<Saved | null> {
    const path = await this.host.saveAs(owner, name, (part) => this.files.copyTo(name, part))
    return path ? this.saved(name, path) : null
  }
  private saved(name: string, path: string): Saved {
    this.copies.set(name, path)
    // 최근 작업에는 저장한 파일이 저절로 적힌다. 같은 녹화를 둘로 보이지 않는다
    this.host.dropWork(name)
    return { file: basename(path), folder: basename(dirname(path)) }
  }
  canEdit = (): boolean => canOpenVideo(TOOLS, (what) => this.host.isOff(what))
  async edit(name: string, job?: string): Promise<void> {
    await this.clipOf(name)
    if (!this.host.openFile(this.files.path(name), job)) throw new Error(tr('이 버전에는 영상 편집이 없습니다.'))
  }
  /** 화면이 고른 경로는 받지 않는다. 앞서 저장한 자리만 연다 */
  reveal(name: string, copy = false): void {
    const path = copy ? this.copies.get(name) : this.files.path(name)
    if (!path) throw new Error(tr('저장한 파일을 찾지 못했습니다.'))
    this.host.showFile(path)
  }
  inUse = (name: string): Promise<InUse> => {
    this.files.path(name)
    return inUse(this.files, name)
  }
  /** told: 지우면 원본을 잃는다고 알리고 확인받은 것. 그 밖의 프로젝트가 쓰면 지우지 않는다 */
  async toss(name: string, told?: InUse): Promise<void> {
    const path = this.files.path(name)
    const { projects, unsure } = await this.inUse(name)
    const fresh = projects.find((p) => !told?.projects.includes(p))
    if (fresh !== undefined && told) throw new Error(tr('그사이 동영상 프로젝트 ‘{name}’에서 이 녹화를 쓰기 시작해 지우지 않았습니다. 지우려면 다시 눌러 주세요.', { name: fresh }))
    if (fresh !== undefined) throw new Error(tr('동영상 프로젝트 ‘{name}’에서 쓰는 녹화라 지우지 않았습니다. ‘녹화한 파일’에서 지울 수 있습니다.', { name: fresh }))
    if (unsure && !told?.unsure) throw new Error(tr('읽지 못한 동영상 프로젝트가 있어, 이 녹화를 쓰는지 알 수 없습니다. 지우지 않았습니다. ‘녹화한 파일’에서 지울 수 있습니다.'))
    // 휴지통이 없는 공유 폴더에서는 실패한다. 그때는 지우지 않고 알린다
    await shell.trashItem(path).catch(() => { throw new Error(tr('휴지통으로 보내지 못했습니다. 폴더에서 직접 지워 주세요.')) })
    this.host.dropWork(name)
    this.files.tossed()
  }
  openEntry(id: string): void {
    this.host.showMain('open_entry', this.host.core.entries.require(id).id)
  }
  async list(): Promise<Listed[]> {
    const all = await this.files.list()
    const uses = usesOf(this.host.core, all.map((f) => f.name))
    return all.map((f) => ({ ...this.clip(f), used: uses.get(f.name) ?? [] }))
  }
}
