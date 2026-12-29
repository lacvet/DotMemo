/** 녹음의 흐름. 소리를 받아 적는 일은 떠 있는 막대의 화면이 하고, 여기서는 기록, 파일, 시각, 멈출 때를 맡는다 */
import { tr, trLater } from '../../../shared/i18n'
import { randomUUID } from 'node:crypto'
import type { WebContents } from 'electron'
import type { Place } from '../../../shared/tools/place'
import {
  LONGEST, OPEN_VOICE, type Order, TOLD_VOICE, VOICE_MIC, VOICE_PHASES, VOICE_ROOM_TO_GO_ON, VOICE_ROOM_TO_START, type VoiceDesk, type VoiceKept, type VoiceLive,
  voiceLong, voiceName, type VoicePhase, type VoicePulse, type VoiceTold
} from '../../../shared/tools/voice'
import { capturing } from '../common/busy'
import type { ToolHost } from '../common/host'
import type { MediaFiles } from '../common/media-files'
import type { VoiceAdapter } from './adapter'
import { Dock } from './dock'
import { nameOf, type Settled, type VoiceStore } from './store'
import { Take } from './take'

/** 앞서 켰을 때 끝맺지 못한 것 */
interface Left {
  raw: string
  id: string | null
}
/** 창 하나에 녹음 하나 */
interface Sitting {
  dock: Dock
  entryId: string | null
  told: VoiceTold
  orders: (Order & { n: number })[]
  take: Take | null
  left: Left | null
  /** 앱이 멈추거나 끝낸 까닭 */
  why: string | null
  /** 잠들어서 멈췄다 */
  slept: boolean
  /** 안내를 보일 창 */
  asker: WebContents | null
  /** 소리를 제자리에 두었다 */
  kept: boolean
}
const RUNNING: readonly VoicePhase[] = ['live', 'paused', 'finishing']
const TAPING: readonly VoicePhase[] = ['live', 'paused']
/** 마이크를 여는 때부터 마무리까지. 이 동안에는 받아쓰기를 끈다 */
const HOLDING: readonly VoicePhase[] = ['opening', 'live', 'paused', 'finishing']
/** 앱을 끝낼 때 마무리를 기다리는 시간 */
const PATIENCE = 4500
/** 길이와 소리의 크기를 표에 적고, 남은 자리를 보는 간격 */
const KEEP_EVERY = 10_000
const MOVING = trLater('데이터 폴더를 옮기는 중입니다. 앱이 다시 켜진 뒤에 녹음하세요.')
const LATE = trLater('녹음을 마무리하는 중입니다. 지금 끝내도 녹음한 소리는 컴퓨터에 남아 있고, 다음에 켤 때 이어서 마무리합니다.')
const GONE = trLater('녹음하는 창이 닫혔습니다.')
const gb = (n: number): string => `${(n / 1024 ** 3).toFixed(1)}GB`

export class VoiceService {
  private sit: Sitting | null = null
  private readonly lefts: Left[] = []
  private opening = false
  private seq = 0
  private rested: (() => void) | null = null
  private jotted = 0
  /** 앞서 켰을 때 남은 것을 살폈다 */
  private looked = false
  /** 첨부로 옮기지 못한 것이 있다. 다음에 켤 때 다시 한다 */
  private unsettled = false
  private readonly holding = capturing.flag('voice')

  constructor(
    private host: ToolHost, private eye: VoiceAdapter, private files: MediaFiles, private store: VoiceStore, private o: { room?: () => number | null; saving(): boolean }
  ) {
    host.onLock((now) => { if (now) this.locked() })
    host.onQuit((why) => (why === 'move' ? this.busy() : this.rest()))
    eye.onFront(() => this.look())
    eye.onSleep(() => this.sleep())
    eye.onWake(() => this.wake())
    void files.sweep()
  }
  private get core(): ToolHost['core'] {
    return this.host.core
  }
  private get phase(): VoicePhase | null {
    return this.sit?.told.phase ?? null
  }
  private is = (phases: readonly VoicePhase[]): boolean => this.phase !== null && phases.includes(this.phase)

  // ── 시작 ──
  async start(entryId: string, asker: WebContents): Promise<void> {
    if (this.host.isLocked()) return this.host.showMain()
    const e = this.core.entries.require(entryId)
    const { sit } = this
    if (sit && this.is(RUNNING)) {
      if (sit.entryId === e.id && !sit.left) return
      const { title } = this.place() ?? { title: '' }
      throw new Error(sit.left ? tr('앞서 끝맺지 못한 녹음을 마무리하는 중입니다. 잠시 뒤에 다시 누르세요.') : title ? tr('‘{title}’에서 녹음하는 중입니다. 그 녹음을 끝낸 뒤에 시작하세요.', { title }) : tr('다른 기록에서 녹음하는 중입니다. 그 녹음을 끝낸 뒤에 시작하세요.'))
    }
    if (this.host.isMoving()) throw new Error(tr(MOVING))
    if (e.deletedAt) throw new Error(tr('휴지통에 있는 기록입니다. 되살린 뒤에 녹음하세요.'))
    if (e.isLocked) throw new Error(tr('편집을 막아 둔 기록입니다. 잠금을 푼 뒤에 녹음하세요.'))
    if (this.opening) return
    this.opening = true
    const room = await this.room().finally(() => { this.opening = false })
    if (room < VOICE_ROOM_TO_START) throw new Error(tr('저장할 디스크에 {room}만 남아 녹음을 시작하지 않았습니다. 500MB가 넘어야 합니다.', { room: gb(room) }))
    this.sitDown({ entryId: e.id, asker })
  }
  /** 오늘 날짜의 새 회의 기록을 만든다. 녹음은 그 기록을 연 주 창이 시작한다 */
  meet(): void {
    if (this.host.isLocked()) this.host.showMain()
    else if (this.sit && this.is(RUNNING)) this.back()
    else if (this.host.isMoving()) throw new Error(tr(MOVING))
    else this.host.showMain('voice_here', this.core.startMeeting().id)
  }
  private sitDown(o: { entryId: string | null; asker?: WebContents; left?: Left }): void {
    this.clear()
    const dock: Dock = new Dock({
      open: (x) => this.host.openWindow('dock', x), area: () => this.eye.area(), busy: () => this.keeps(),
      closed: (crashed) => { if (this.sit?.dock === dock) void this.gone(this.sit, crashed) }
    })
    this.sit = {
      dock, entryId: o.entryId, told: { phase: o.left ? 'finishing' : 'opening', mics: [], mic: null, why: null }, orders: [], take: null, left: o.left ?? null, why: null, slept: false,
      asker: o.asker ?? null, kept: false
    }
    this.changed()
  }
  /** 창을 닫는다. 쓰던 것이 있으면 이어서 마무리할 목록에 둔다 */
  private clear(): boolean {
    const { sit } = this
    if (!sit) return false
    this.sit = null
    sit.dock.close()
    void this.files.closeAll(sit.dock)
    this.leftover(sit)
    return true
  }
  private leftover({ take, kept }: Sitting): void {
    if (!take || kept) return
    const row = this.core.voices.get(take.id)
    if (take.now || take.bytes) this.lefts.unshift({ raw: take.fileName, id: row && take.id })
    // 한 번도 쓰지 않았다. 빈 파일은 닫을 때 치워진다
    else if (row) this.core.voices.remove(take.id)
  }
  /** 안내를 읽고 시작한다 */
  agree(): void {
    if (this.phase !== 'ask') return
    this.core.settings.setMany({ [TOLD_VOICE]: 'true' })
    this.send({ what: 'begin' })
  }
  /** 아직 아무것도 녹음하지 않았을 때 그만둔다 */
  cancel(): void {
    if (this.sit && !this.is(RUNNING)) this.leave()
  }
  /** 녹음하는 기록으로 간다. 기록이 없어졌으면 앱만 앞으로 가져온다 */
  back(): void {
    const at = this.host.isLocked() ? null : this.place()
    this.host.showMain(...(at ? ['open_entry', at.id] as const : []))
  }

  // ── 끝맺지 못한 것 ──
  /** 앞서 켰을 때 끝맺지 못한 것을 마무리한다. 사용자가 할 일은 없다 */
  async resume(): Promise<void> {
    if (this.sit || this.opening || this.host.isLocked()) return
    this.looked = true
    this.unsettled = false
    const { left, settled } = await this.store.recover()
    if (this.sit) return
    for (const x of settled) this.tellKept(x, true, null)
    this.lefts.splice(0, this.lefts.length, ...left)
    this.next()
  }
  /** 남은 것이 있으면 이어서 하고, 없으면 켤 때 볼 것이 없다고 적는다 */
  private next(): void {
    if (this.sit) return
    const left = this.lefts.shift()
    if (left) this.sitDown({ entryId: left.id === null ? null : (this.core.voices.get(left.id)?.entryId ?? null), left })
    else if (!this.looked && !this.host.isLocked()) void this.resume().catch((e: unknown) => console.error('[voice] 되살리기', e))
    else if (this.looked && !this.unsettled) this.note('')
  }
  private note(name: string): void {
    if ((this.core.settings.get(OPEN_VOICE) ?? '') !== name) this.core.settings.setMany({ [OPEN_VOICE]: name })
  }

  // ── 알리기 ──
  private place(): Place | null {
    const e = this.sit?.entryId ? this.core.entries.get(this.sit.entryId) : null
    return e ? { id: e.id, title: e.title } : null
  }
  private live(): VoiceLive | null {
    const { sit } = this
    if (!sit) return null
    return {
      ...sit.told, why: sit.why ?? sit.told.why, id: sit.take?.id ?? sit.left?.id ?? null, entry: this.host.isLocked() ? null : this.place(), flags: [...(sit.take?.flags ?? [])],
      hush: sit.told.phase === 'live' ? (sit.take?.hush ?? null) : null, rescued: !!sit.left
    }
  }
  /** 모든 창과 막대에 알린다 */
  private changed(): void {
    this.holding(this.is(HOLDING))
    this.host.announce('voice:live', this.live())
    this.sit?.dock.tell()
    this.look()
    this.eye.keepAwake(this.phase === 'live')
  }
  /** 앱이 앞에 있지 않을 때만 막대를 보인다 */
  private look(): void {
    const { sit } = this
    if (sit) sit.dock.show(this.is(TAPING) && !this.eye.front(sit.dock.win.isDestroyed() ? null : sit.dock.win.webContents))
  }
  /** 새로 뜬 창이 묻는다 */
  now(): { live: VoiceLive; pulse: VoicePulse } | null {
    const live = this.live()
    const take = this.sit?.take
    return live && { live, pulse: { now: take?.now ?? 0, levels: take?.tail(600) ?? [], bytes: take?.bytes ?? 0 } }
  }
  get current(): string | null {
    return this.sit?.take?.id ?? this.sit?.left?.id ?? null
  }

  // ── 시키기 ──
  order(x: Order): void {
    const { sit } = this
    // 안내를 읽는 동안에도 마이크는 고른다
    if (sit && this.phase === 'ask' && x.what === 'mic') {
      this.send({ what: 'mic', mic: String(x.mic) })
      return
    }
    if (!sit?.take || !this.is(TAPING)) return
    if (x.what === 'begin' || !['pause', 'resume', 'stop', 'stay', 'mic'].includes(x.what)) return
    // 무엇을 눌렀든 사람이 곁에 있다
    if (x.what !== 'stop') sit.take.stay()
    if (x.what === 'resume' || x.what === 'stay') Object.assign(sit, { why: null, slept: false })
    if (x.what === 'stay') this.changed()
    else this.send(x.what === 'mic' ? { what: 'mic', mic: String(x.mic) } : { what: x.what })
  }
  private send(x: Order, why: string | null = null): void {
    const { sit } = this
    if (!sit) return
    sit.orders.push({ ...x, n: ++this.seq })
    // 막대는 번호가 커진 것만 한다. 앞의 것은 이미 했다
    if (sit.orders.length > 20) sit.orders.shift()
    if (why !== null) sit.why = why
    this.changed()
  }
  /** 스스로 멈추거나 끝냈다. 화면을 보고 있지 않을 수 있어 알림도 보낸다 */
  private halt(what: 'pause' | 'stop', why: string): void {
    this.send({ what }, why)
    this.host.tell(why)
  }
  /** 표시. 줄은 화면이 저장한 뒤 알려 준다 */
  flag(at?: number, voice?: string): number {
    const take = this.sit?.take
    const id = voice ?? take?.id
    if (!id) throw new Error(tr('녹음하는 중이 아닙니다.'))
    const when = Math.max(0, Math.round(Number(at ?? take?.now)) || 0)
    const made = this.core.voices.get(id) ? this.core.voices.flag(id, when) : when
    if (take?.id === id) {
      take.flags.push(made)
      this.changed()
    }
    return made
  }
  unflag(voice: string, at: number): void {
    this.core.voices.unflag(voice, at)
    const take = this.sit?.take
    if (take?.id !== voice || !take.flags.includes(at)) return
    take.flags.splice(take.flags.indexOf(at), 1)
    this.changed()
  }

  // ── 막대 ──
  owns = (wc: WebContents): boolean => !!this.sit?.dock.owns(wc)
  private get seat(): Sitting {
    if (!this.sit) throw new Error(tr(GONE))
    return this.sit
  }
  desk = (): VoiceDesk => {
    const { settings } = this.core
    const { sit } = this
    return {
      live: this.live(), locked: this.host.isLocked(), first: settings.get(TOLD_VOICE) !== 'true', mic: settings.get(VOICE_MIC) ?? '', orders: sit?.orders ?? [], left: sit?.left?.raw ?? null
    }
  }
  tell(x: VoiceTold): void {
    const sit = this.seat
    if (!VOICE_PHASES.includes(x.phase)) return
    const mics = Array.isArray(x.mics) ? x.mics.slice(0, 50).map((m) => ({ id: String(m.id), name: String(m.name) })) : []
    const was = sit.told.phase
    sit.told = { phase: x.phase, mics, mic: x.mic === null ? null : String(x.mic), why: x.why === null ? null : String(x.why) }
    // 새로 끊긴 까닭이 앞서 멈춘 까닭보다 급하다
    if (sit.told.why !== null) sit.why = null
    this.changed()
    if (x.phase === 'ask' && was !== 'ask') this.ask(sit)
    if (x.phase === 'trouble') this.rested?.()
  }
  /** 부른 창에서만 안내를 보인다. 그 창이 없어졌으면 그만둔다 */
  private ask(sit: Sitting): void {
    const { asker } = sit
    if (!asker || asker.isDestroyed()) return void this.leave()
    asker.once('destroyed', () => { if (this.sit === sit && this.phase === 'ask') this.leave() })
    asker.send('snotion:event', 'voice:ask', null)
  }
  pulse(x: VoicePulse): void {
    const { sit } = this
    if (!sit) return
    const levels = Array.isArray(x.levels) ? x.levels.slice(0, 600).map(Number) : []
    const now = Number(x.now) || 0
    this.host.announce('voice:pulse', { now, levels, bytes: Number(x.bytes) || 0 })
    const { take } = sit
    if (!take || !this.is(TAPING)) return
    const hush = take.hush
    take.add(now, levels, Number(x.bytes) || 0)
    if (this.phase !== 'live') return
    if (take.now >= LONGEST) return void this.halt('stop', tr('{span}이 되어 녹음을 끝냈습니다. 이어서 녹음하려면 새로 시작하세요.', { span: voiceLong(LONGEST) }))
    if (take.tooLong) {
      take.stay()
      return void this.halt('pause', tr('30분 동안 조용해 녹음을 멈췄습니다. 회의가 끝났으면 끝내고, 아니면 이어 녹음하세요.'))
    }
    if (take.hush !== hush) this.changed()
    if (take.now - this.jotted < KEEP_EVERY) return
    this.jotted = take.now
    this.jot(take)
    void this.room().then((room) => {
      if (this.sit === sit && this.phase === 'live' && room < VOICE_ROOM_TO_GO_ON) this.halt('stop', tr('디스크에 남은 자리가 모자라 여기까지 녹음하고 끝냈습니다.'))
    }, () => {})
  }
  /** 길이와 소리의 크기를 적어 둔다. 기록이 없어졌어도 소리는 끝까지 담는다 */
  private jot = (take: Take): void => void this.core.voices.grow(take.id, Math.round(take.now), take.levels)
  async askMic(): Promise<boolean> {
    if (this.host.isOff('microphone') || !(await this.eye.askMic()) || !this.sit || this.sit.dock.win.isDestroyed()) return false
    this.host.allowMic(this.sit.dock.win)
    return true
  }
  keepMic = (name: string): void => this.core.settings.setMany({ [VOICE_MIC]: String(name).slice(0, 200) })
  fit = (w: number, h: number): void => { if (w > 0 && h > 0) this.sit?.dock.fit(w, h) }
  close = (): void => { if (!this.is(TAPING)) this.leave() }
  /** 창을 닫고 다음 것으로 간다 */
  private leave(): void {
    if (!this.clear()) return
    this.over()
    this.rested?.()
    this.next()
  }

  /** 창이 없어졌다 */
  private over(): void {
    this.holding(false)
    this.eye.keepAwake(false)
    this.host.announce('voice:live', null)
  }

  // ── 파일 ──
  async make(of?: string): Promise<{ file: number; name: string }> {
    const sit = this.seat
    if (of !== undefined) {
      const { id, part } = await this.files.create(nameOf(of), sit.dock, true)
      return { file: id, name: part }
    }
    if (!sit.entryId || sit.take || sit.left) throw new Error(tr('녹음할 기록이 없습니다.'))
    const [id, now] = [randomUUID(), new Date()]
    const { id: file, part } = await this.files.create(voiceName(id, now), sit.dock)
    try {
      if (this.sit !== sit) throw new Error(tr(GONE))
      this.core.voices.start({ id, entryId: sit.entryId, fileName: nameOf(part), startedAt: now.getTime() })
      this.note(part)
    } catch (e) {
      await this.files.close(file, sit.dock).catch(() => {})
      throw e
    }
    this.jotted = 0
    sit.take = new Take(id, sit.entryId, part, now.getTime())
    return { file, name: part }
  }
  put = (file: number, at: number, bytes: Uint8Array): Promise<void> => this.files.write(file, this.seat.dock, at, bytes)
  async open(name: string): Promise<{ file: number; bytes: number }> {
    const { id, bytes } = await this.files.open(name, this.seat.dock)
    return { file: id, bytes }
  }
  get = (file: number, from: number, to: number): Promise<Uint8Array<ArrayBuffer>> => this.files.read(file, this.seat.dock, from, to)
  shut = (file: number): Promise<void> => this.files.close(file, this.seat.dock)
  private idOf(sit: Sitting): string | null {
    const id = sit.left ? sit.left.id : (sit.take?.id ?? null)
    return id !== null && this.core.voices.get(id) ? id : null
  }
  /** 소리 파일에 넣을 시각. 쓰던 글을 먼저 저장해야 줄이 맞는다. 저장하지 못해도 소리는 마무리한다 */
  async tag(duration: number): Promise<string | null> {
    const sit = this.seat
    if (sit.take) this.jot(sit.take)
    if (!this.host.isLocked()) await this.host.flush().catch(() => null)
    const id = this.idOf(sit)
    return id === null ? null : this.store.tag(id, Math.round(duration))
  }
  async keep(file: number, raw: string, duration: number): Promise<void> {
    const sit = this.seat
    const name = await this.files.finish(file, sit.dock)
    const id = this.idOf(sit)
    try {
      this.settled(sit, await this.store.keep(id, name, raw, Math.round(duration)))
    } catch (e) {
      this.stuck(sit, { id, entryId: sit.entryId, duration, where: 'media', file: name }, e)
    }
  }
  async keepRaw(raw: string, duration: number): Promise<void> {
    const sit = this.seat
    const id = this.idOf(sit)
    try {
      this.settled(sit, await this.store.keepRaw(id, raw, Math.round(duration)))
    } catch (e) {
      this.stuck(sit, { id, entryId: sit.entryId, duration, where: 'media', file: nameOf(raw) }, e)
    }
  }
  private settled(sit: Sitting, x: Settled | null): void {
    sit.kept = true
    if (x) this.tellKept(x, !!sit.left, sit.why ?? sit.told.why)
    if (this.sit === sit) this.leave()
  }
  /** 다 녹음했지만 첨부로 옮기지 못했다. 소리는 media 폴더에 있고, 기록을 열거나 다시 켤 때 또 해 본다 */
  private stuck(sit: Sitting, x: Settled, e: unknown): void {
    console.error('[voice] 첨부로 옮기기', e)
    this.unsettled = true
    this.settled(sit, x)
  }
  private tellKept(x: Settled, rescued: boolean, why: string | null): void {
    const kept: VoiceKept = { ...x, rescued, why }
    // 기록 창이 없을 수 있다. 소리만 남았으면 어디 있는지 꼭 알린다
    if (x.where === 'media') this.host.tell(x.duration ? tr('기록에 붙이지 못한 녹음({span})을 앱의 데이터 폴더에 남겼습니다: {file}', { span: voiceLong(x.duration), file: `media/${x.file}` }) : tr('기록에 붙이지 못한 녹음을 앱의 데이터 폴더에 남겼습니다: {file}', { file: `media/${x.file}` }))
    this.host.announce('voice:kept', kept)
  }

  // ── 끊길 때 ──
  /** 녹음하는 중에 막대를 닫으려 하면 닫지 않는다 */
  private keeps = (): boolean => !this.host.isQuitting() && this.is(RUNNING)
  /** 창이 사라졌다. 쓰던 파일은 디스크에 있다 */
  private async gone(sit: Sitting, crashed: boolean): Promise<void> {
    const lost = crashed && this.is(RUNNING) && !this.host.isQuitting()
    this.sit = null
    this.over()
    await this.files.closeAll(sit.dock)
    if (lost && sit.left) {
      // 이 파일을 옮기다 창이 죽었다. 다시 하면 또 죽을 수 있으니 쓴 그대로 붙인다
      const id = this.idOf(sit)
      const x = await this.store.keepRaw(id, sit.left.raw, 0).catch((e: unknown) => void console.error('[voice] 되살리기', e))
      if (x) this.tellKept(x, true, null)
      if (x === undefined) this.unsettled = true
    } else this.leftover(sit)
    this.rested?.()
    if (!this.host.isQuitting()) this.next()
  }
  private locked(): void {
    if (this.sit && !this.is(RUNNING)) this.leave()
    else if (this.sit) this.changed()
  }
  private sleep(): void {
    if (this.phase !== 'live' || !this.sit) return
    this.sit.slept = true
    this.send({ what: 'pause' }, tr('컴퓨터가 잠들어 녹음을 멈췄습니다. 이어서 녹음하려면 ‘이어 녹음’을 누르세요.'))
  }
  private wake(): void {
    if (this.sit?.slept && this.is(TAPING)) this.host.tell(tr('컴퓨터가 잠들어 녹음을 멈췄습니다. 이어서 녹음하려면 ‘이어 녹음’을 누르세요.'))
  }
  private async busy(): Promise<string | null> {
    if (this.sit && this.is(RUNNING)) return tr('회의를 녹음하는 중입니다. 녹음을 끝낸 뒤 다시 하세요.')
    return this.o.saving() ? tr('녹음을 파일로 저장하는 중입니다. 다 저장한 뒤 다시 하세요.') : null
  }
  /** 앱을 끝내기 전에 녹음하던 것을 끝맺는다. 도중에 꺼져도 쓴 것은 남는다 */
  private async rest(): Promise<string | null> {
    if (!this.sit || !this.is(RUNNING)) return null
    const { promise, resolve } = Promise.withResolvers<string | null>()
    const timer = setTimeout(() => resolve(tr(LATE)), PATIENCE)
    this.rested = () => resolve(null)
    if (this.is(TAPING)) this.send({ what: 'stop' })
    return promise.finally(() => {
      clearTimeout(timer)
      this.rested = null
    })
  }
  private room = async (): Promise<number> => this.o.room?.() ?? this.files.room()
}
