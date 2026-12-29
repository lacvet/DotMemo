/**
 * 클립보드 모음의 흐름: 켜기와 끄기, 알림이 오면 읽어 적기, 멈추기, 잠금. 창과 클립보드와 암호는 바꿔 끼운다.
 * 로그에는 까닭의 이름만 적는다. 복사한 글은 어디에도 적지 않는다
 */
import { randomUUID } from 'node:crypto'
import type { HiddenClip } from '../../../shared/clips/find'
import { kindsOf, moved, sortClip } from '../../../shared/clips/sort'
import { tr } from '../../../shared/i18n'
import { localDate } from '../../../shared/text'
import {
  type ClipDetail, type ClipFilter, type ClipList, type ClipPeriod, type ClipSep, type ClipsState, type CopyAs,
  CLIP_PERIODS, CLIPS_KEY, CLIPS_MOBILE, CLIPS_ON, CLIPS_PERIOD, CLIPS_PICTURES, CLIPS_SEP, DEFAULT_PERIOD, type PauseFor, type ClipPlace, type ClipUsage, type SendTo
} from '../../../shared/tools/clips'
import { Gate } from './gate'
import { readMark, removeMark, writeMark } from './mark'
import { Outbox } from './outbox'
import { type Seen, watched } from './own'
import type { ServiceParts, Settings } from './parts'
import { Pause } from './pause'
import { dueOf, recordPlaces, saveSnippet } from './send'
import { sepOf, Shelf } from './shelf'
import { ClipStore } from './store'
import type { TrayStatus } from './tray'

const [HOUR, RETRIES, SLOW_MS, SLOW_TIMES] = [3_600_000, 3, 1000, 3]
const HOW: readonly PauseFor[] = ['10', '60', 'restart', 'once', 'none', 'toggle']
const periodOf = (v: string): ClipPeriod => CLIP_PERIODS.find((p) => p === v) ?? DEFAULT_PERIOD
const why = (e: unknown): string => (e as NodeJS.ErrnoException).code ?? (e as Error).name

/** 오늘 몇 번이었는지 */
interface Tally { day: string; n: number }

export class ClipsService {
  readonly store: ClipStore
  private readonly shelf: Shelf
  private readonly outbox: Outbox
  /** 잇달아 읽지 못한 수 */
  private denied = 0
  private blocked = false
  private on = false
  private locked = false
  private period: ClipPeriod = DEFAULT_PERIOD
  /** 잠긴 채 켠 앱. 풀면 이 기간으로 시작한다 */
  private later: ClipPeriod | null = null
  /** 잠그며 읽은 것을 버렸다 */
  private dropped = false
  private readonly rest: Pause
  private readonly gate: Gate
  private stopped = false
  private retries = 0
  private lost = false
  private keyError: string | null = null
  /** 암호를 쓸 수 있었는지. 켜기 전에는 묻지 않는다. 묻는 것만으로 키체인 창이 뜰 수 있다 */
  private kept: boolean | null = null
  private skipped: Tally = { day: '', n: 0 }
  private slow: Tally = { day: '', n: 0 }
  /** 바뀔 때마다 는다. 읽는 사이에 늘었으면 읽은 것을 버린다 */
  private turn = 0
  private wait: NodeJS.Timeout | undefined
  private soon: NodeJS.Timeout | undefined
  private hourly: NodeJS.Timeout | undefined
  private tail: Promise<unknown> = Promise.resolve()
  private reading: Promise<void> = Promise.resolve()

  constructor(private readonly o: ServiceParts) {
    this.store = new ClipStore({ dir: o.dir, guard: o.guard, now: o.now, mark: () => o.host.core.settings.get(CLIPS_ON) })
    const snippets = (): Record<string, string> => o.records.core().snippets.all()
    this.shelf = new Shelf({ store: this.store, settings: o.host.core.settings, write: o.write, panel: o.panel, now: o.now, snippets })
    this.outbox = new Outbox({ records: o.records, panel: o.panel, now: o.now })
    this.rest = new Pause({ now: o.now, tell: () => o.panel.tell() })
    this.gate = new Gate(o)
  }
  get hidden(): HiddenClip[] { return this.shelf.hidden }

  /** 켜기, 끄기, 잠금은 하나씩 한다 */
  private run<R>(work: () => Promise<R>): Promise<R> {
    const next = this.tail.then(work)
    this.tail = next.catch(() => {})
    return next
  }
  private get settings(): Settings { return this.o.host.core.settings }
  private get pictures(): boolean { return !this.o.host.isOff('capture') && this.settings.get(CLIPS_PICTURES) !== 'false' }
  private today(): string { return localDate(new Date(this.o.now())) }
  private tally(t: Tally): void {
    const day = this.today()
    t.n = t.day === day ? t.n + 1 : 1
    t.day = day
  }
  private collecting(): boolean { return this.ready && !this.stopped && !this.blocked && !this.rest.current }
  /** 기다리던 알림과 읽던 것을 버린다 */
  private forget(): void {
    this.turn++
    clearTimeout(this.wait)
  }

  // ── 켜고 끄기 ──
  /** false: 지금 데이터에서 켠 것이 아닌 모음이 남아 있다. 지워도 되는지 물은 뒤 wipe로 다시 부른다 */
  enable(period: ClipPeriod, wipe = false): Promise<boolean> {
    return this.run(async () => {
      if (!CLIP_PERIODS.includes(period) || this.o.host.isLocked()) throw new Error(tr('허용되지 않은 호출입니다.'))
      this.o.panel.stay(true)
      try {
        // 회사가 막았으면 아무것도 만들지 않고 까닭을 보인다
        if (await this.gate.check()) {
          this.o.panel.tell()
          return true
        }
        // 열쇠를 못 쓰면 '앱을 끌 때까지'로만 켠다
        this.kept = await this.o.guard.available().catch(() => false)
        const use = this.kept ? period : 'quit'
        // 설정과 표시가 어긋난 채 남은 것은 읽지 않는다. 꺼진 줄 알았던 때의 것이거나 다른 데이터 폴더에서 모은 것이라 묻고 비운다
        const here = this.settings.get(CLIPS_ON)
        // 표시를 읽지 못하면 어긋났는지 알 수 없다. 비우지 않고 켜지도 않는다
        const mark = await this.mark()
        if (!here || mark !== here) {
          if (!wipe && mark !== 'off' && (await this.store.holds())) return false
          await this.store.clear()
        }
        const id = randomUUID()
        await writeMark(this.o.dir(), id)
        this.settings.setMany({ [CLIPS_ON]: id, [CLIPS_PERIOD]: use })
        this.stop()
        await this.begin(use, 0)
        return true
      } finally {
        this.o.panel.stay(false)
      }
    })
  }
  disable(): Promise<void> {
    return this.run(() => this.turnOff())
  }
  /** 지우다가 꺼져도 다음에 마저 지우도록 표시를 먼저 적는다 */
  private async turnOff(): Promise<void> {
    await writeMark(this.o.dir(), 'off')
    await this.finishOff()
  }
  private async finishOff(): Promise<void> {
    this.stop()
    await this.store.clear()
    await removeMark(this.o.dir())
    this.settings.setMany({ [CLIPS_ON]: '' })
    this.o.panel.tell()
  }
  /** 앱을 켤 때. 설정과 이 컴퓨터의 표시가 같을 때만 다시 모은다 */
  resume(): Promise<void> {
    return this.run(async () => {
      const want = this.settings.get(CLIPS_ON)
      if (this.on || !want) return
      // 화면은 정책을 다 읽기 전에도 부를 수 있다. 읽기 전에는 꺼 둔 것을 모른다
      await this.o.policyRead()
      // 읽지 못한 것(undefined)은 열지 못한 것으로 다룬다. 저장소가 파일을 그대로 두고 메모리에만 모은다
      const mark = await readMark(this.o.dir()).catch(() => undefined)
      // 지우다가 꺼졌으면 마저 지운다
      if (mark === 'off') return this.finishOff()
      // 회사 정책이 분명히 껐으면 지운다. 확인하지 못한 것이면 모으지만 않는다
      if (this.gate.forbidden) return this.turnOff()
      if (mark !== undefined && mark !== want) return
      // 파일을 열지 않는 동안에도 기간은 지킨다
      if (await this.gate.check()) {
        await this.watchAge()
        return this.o.panel.tell()
      }
      const period = periodOf(this.settings.get(CLIPS_PERIOD) ?? '')
      if (!this.o.host.isLocked()) return this.begin(period, this.o.startDelay)
      this.locked = true
      this.later = period
      await this.watchAge()
    })
  }
  private async mark(): Promise<string | null> {
    try {
      return await readMark(this.o.dir())
    } catch (e) {
      throw new Error(tr('모아 둔 것을 읽지 못해 켜지 않았습니다. 지운 것은 없습니다. 잠시 뒤 다시 해 주세요. ({why})', { why: why(e) }))
    }
  }
  /** 지금부터 한 시간마다 기간이 지난 것을 지운다. 열지 못한 파일은 날짜 이름으로 지운다 */
  private async watchAge(): Promise<void> {
    clearInterval(this.hourly)
    this.hourly = setInterval(() => void this.expire().catch((e: unknown) => console.warn(`[clips] expire: ${why(e)}`)), HOUR)
    this.hourly.unref?.()
    await this.age()
  }
  private age(): Promise<void> {
    // 폴더를 잠깐 읽지 못해도 켜는 일은 마친다. 한 시간 뒤에 다시 한다
    return this.store.sweep(periodOf(this.settings.get(CLIPS_PERIOD) ?? '')).catch((e: unknown) => console.warn(`[clips] sweep: ${why(e)}`))
  }
  private async begin(period: ClipPeriod, delay: number): Promise<void> {
    this.period = period
    const { problem } = await this.store.open(period)
    if (this.store.stranger) return this.heed()
    this.lost = problem === 'lost'
    if (problem === 'unavailable') this.kept = false
    else if (this.store.files) this.kept = true
    this.on = true
    this.stopped = false
    this.retries = 0
    this.hold()
    await this.watchAge()
    if (delay) this.soon = setTimeout(() => void this.listen(), delay)
    else await this.listen()
    this.o.panel.tell()
  }
  /** 저장소가 연 때의 표시가 설정과 달랐다. 지우다 만 것이면 마저 지우고, 아니면 모으지 않는다 */
  private async heed(): Promise<void> {
    if (this.store.stranger === 'off') return this.finishOff()
    this.stop()
    this.o.panel.tell()
  }
  /** 모으기를 그만둔다. 파일은 그대로다 */
  private stop(): void {
    this.forget()
    clearTimeout(this.soon)
    clearInterval(this.hourly)
    this.o.notices.stop()
    this.o.host.letKey(CLIPS_KEY)
    this.on = false
    this.shelf.drop()
    this.outbox.forget()
    this.blocked = false
    this.denied = 0
    this.rest.clear()
  }
  private hold(): void {
    // 켜는 도중에 잠기면 풀 때 잡는다
    if (this.locked) return
    this.keyError = this.o.host.holdKey(CLIPS_KEY, () => this.o.panel.open('key'))
  }

  // ── 알림 ──
  private async listen(): Promise<void> {
    // 끝내는 중에 창을 새로 띄우면 종료가 멈추고 앱이 남는다
    if (!this.on || this.locked || this.o.host.isQuitting()) return
    try {
      await this.o.notices.start(() => this.changed(), (reason) => this.gone(reason))
    } catch (e) {
      this.gone(why(e))
    }
  }
  /** 알림이 끊기면 세 번까지 다시 시작하고, 그래도 안 되면 멈췄다고 알린다 */
  private gone(reason: string): void {
    // 끝내기로 정하면 창이 모두 닫힌다
    if (this.o.host.isQuitting()) return
    console.warn(`[clips] notices stopped: ${reason}`)
    if (!this.on || this.locked) return
    if (this.retries++ < RETRIES) void this.listen()
    else {
      this.stopped = true
      this.o.panel.tell()
    }
  }
  restart(): Promise<void> {
    return this.run(async () => {
      this.stopped = false
      this.blocked = false
      this.denied = 0
      this.retries = 0
      await this.listen()
      this.o.panel.tell()
    })
  }
  /** 맥에서 내용을 두 번 잇달아 읽지 못하면 운영체제가 막은 것으로 보고 멈춘다. 한 번은 그사이 바뀐 것일 수 있다 */
  private refused(): void {
    if (!this.o.mac || ++this.denied < 2) return
    this.blocked = true
    this.forget()
    this.o.notices.stop()
    this.o.panel.tell()
  }
  private changed(): void {
    if (!this.collecting()) return
    this.retries = 0
    this.forget()
    const turn = this.turn
    this.wait = setTimeout(() => { this.reading = this.reading.then(() => this.read(turn)) }, this.o.delay)
  }
  private async read(turn: number): Promise<void> {
    if (turn !== this.turn || !this.collecting()) return
    const mine = this.shelf.own.expected(this.o.now())
    // 다음 하나만 빼기: 아무것도 읽지 않는다
    if (this.rest.takes(turn, mine)) return
    try {
      const started = this.o.now()
      const slow = this.slow.day === this.today() && this.slow.n >= SLOW_TIMES
      const seen: Seen = {}
      const source = watched(this.o.source(), seen)
      const look = async () => {
        const formats = await source.formats()
        return { formats, sorted: await sortClip(source, { formats, today: this.today(), images: !slow && this.pictures, plain: slow, kinds: kindsOf(this.settings.get(CLIPS_MOBILE) === 'true') }) }
      }
      const { formats, sorted } = await look().catch((e: unknown) => {
        this.refused()
        throw e
      })
      this.denied = 0
      if (this.o.now() - started > SLOW_MS) this.tally(this.slow)
      // 읽는 사이에 알림 없이 비밀번호 앱의 것으로 바뀌었을 수 있다
      if (sorted.type !== 'skip' && (await moved(this.o.source(), formats))) return
      // 읽는 동안 또 바뀌었거나 멈췄다
      if (turn !== this.turn || !this.collecting()) return
      if (this.shelf.own.is(seen, this.o.now())) return
      if (sorted.type === 'keep') {
        await this.store.add(sorted.clip, sorted.picture)
        this.shelf.big = false
      } else if (sorted.type === 'hide') this.shelf.hide(sorted.text)
      else if (sorted.why === 'marked') this.tally(this.skipped)
      else if (sorted.why === 'large') this.shelf.big = true
      this.o.panel.tell()
    } catch (e) {
      console.warn(`[clips] read: ${why(e)}`)
    }
  }
  /** 하던 읽기와 적기가 끝날 때까지 */
  async idle(): Promise<void> {
    await this.tail
    await this.reading
    await this.store.idle()
  }
  /** 끝내기 전. 하던 것을 마치고, 적거나 지우지 못한 것을 한 번 더 맞춘다 */
  async settle(): Promise<void> {
    await this.idle()
    await this.store.settle()
  }
  async expire(): Promise<void> {
    this.shelf.prune()
    await this.store.expire()
    if (this.settings.get(CLIPS_ON)) await this.age()
    this.o.panel.tell()
  }

  // ── 멈추기 ──
  pause(how: PauseFor): void {
    if (!HOW.includes(how)) return
    if (how === 'toggle') {
      if (!this.on) {
        this.o.panel.open()
        return
      }
      how = this.rest.current ? 'none' : 'restart'
    }
    if (!this.on) return
    if (how !== 'once' && how !== 'none') this.forget()
    this.rest.set(how, this.turn)
    this.o.panel.tell()
  }

  // ── 잠금 ──
  /** 모으기를 멈추고, 창을 닫고, 메모리에 푼 글과 열쇠를 버린다. 잠긴 동안 복사한 것은 나중에도 모으지 않는다 */
  lock(): Promise<void> {
    this.locked = true
    this.forget()
    clearTimeout(this.soon)
    this.o.notices.stop()
    if (this.on) this.o.host.letKey(CLIPS_KEY)
    this.shelf.drop()
    this.outbox.forget()
    this.o.panel.close()
    return this.run(async () => {
      if (this.on && (await this.store.close())) this.dropped = true
    })
  }
  unlock(): Promise<void> {
    return this.run(async () => {
      if (!this.locked) return
      this.locked = false
      const later = this.later
      this.later = null
      if (later) return this.begin(later, 0)
      if (!this.on) return
      if (this.dropped) this.lost = (await this.store.open(this.period)).problem === 'lost'
      this.dropped = false
      if (this.store.stranger) return this.heed()
      this.hold()
      if (!this.stopped && !this.blocked) await this.listen()
    })
  }

  // ── 열지 못한 것 ──
  retry(): Promise<void> {
    return this.reopen(() => this.store.retry())
  }
  reset(): Promise<void> {
    return this.reopen(() => this.store.reset())
  }
  /** 실패해도 그사이 모은 것은 남는다. 까닭을 알린다 */
  private reopen(work: () => Promise<unknown>): Promise<void> {
    return this.run(async () => {
      if (!this.ready) return
      try {
        await work()
        if (this.store.stranger) await this.heed()
      } catch (e) {
        console.warn(`[clips] reopen: ${why(e)}`)
        const text = tr('모아 둔 것을 옮기지 못했습니다. 지금 모은 것은 그대로 있습니다. 디스크를 확인한 뒤 다시 해 주세요. ({why})', { why: why(e) })
        throw new Error(text)
      } finally {
        if (this.store.files) this.kept = true
        this.o.panel.tell()
      }
    })
  }

  // ── 창에서 하는 일 ──
  private get ready(): boolean { return this.on && !this.locked && !this.gate.block }
  /** 켜져 있고 잠기지 않았을 때만, 다른 일과 차례로 */
  private change(work: () => Promise<unknown>): Promise<void> {
    return this.run(async () => {
      if (!this.ready) return
      // 실패해도 알린다. 목록은 이미 바뀌었을 수 있다
      try {
        await work()
      } finally {
        this.o.panel.tell()
      }
    })
  }
  async list(q: string, kind: ClipFilter): Promise<ClipList> {
    return this.ready ? this.shelf.list(q, kind) : { rows: [], total: 0 }
  }
  async detail(id: string): Promise<ClipDetail | null> {
    return this.ready ? this.shelf.detail(id) : null
  }
  async thumb(id: string): Promise<string | null> {
    return this.ready ? this.shelf.thumb(id) : null
  }
  copy(ids: readonly string[], as: CopyAs, sep: ClipSep = 'line'): Promise<void> {
    return this.run(async () => {
      if (!this.ready) throw new Error(tr('복사할 수 없는 것입니다.'))
      await this.shelf.copy(ids, as, sep)
    })
  }
  keep(id: string): Promise<void> {
    return this.change(() => this.shelf.keep(id))
  }
  pin(id: string, on: boolean, name?: string): Promise<void> {
    return this.change(() => this.shelf.pin(id, on, name))
  }
  remove(ids: readonly string[]): Promise<void> {
    return this.change(() => this.shelf.remove(ids))
  }
  removeRecent(minutes: 10 | 60): Promise<void> {
    return this.change(() => this.shelf.removeRecent(minutes))
  }
  removeAll(): Promise<void> {
    return this.change(async () => {
      this.lost = false
      await this.shelf.removeAll(this.period)
      // 열지 못한 것을 지운 뒤 다시 열 때도 견준다
      if (this.store.stranger) await this.heed()
    })
  }

  // ── 설정 ──
  expiring(period: ClipPeriod): number {
    return this.ready ? this.store.expiring(period) : 0
  }
  usage(): ClipUsage {
    return this.ready ? this.store.usage() : { count: 0, pins: 0, bytes: 0 }
  }
  setPeriod(period: ClipPeriod): Promise<void> {
    // 열지 못한 파일이 있을 때 바꾸면 그 파일을 덮거나 지운다
    return this.change(async () => {
      if (!CLIP_PERIODS.includes(period) || this.store.shut) return
      await this.store.setPeriod(period)
      this.kept = period === 'quit' ? this.kept : this.store.files
      this.period = period === 'quit' || this.store.files ? period : 'quit'
      this.settings.setMany({ [CLIPS_PERIOD]: this.period })
    })
  }

  // ── 기록으로 ──
  private need(): void {
    if (!this.ready) throw new Error(tr('복사할 수 없는 것입니다.'))
  }
  async places(query: string): Promise<ClipPlace[]> {
    return this.ready ? recordPlaces(this.o.records.core(), query) : []
  }
  send(ids: readonly string[], to: SendTo, sep: ClipSep = 'line'): Promise<void> {
    return this.run(async () => {
      this.need()
      await this.outbox.send(await this.shelf.parts(ids), to, sepOf(sep))
    })
  }
  task(text: string): Promise<void> {
    return this.run(async () => {
      this.need()
      await this.outbox.task(text)
    })
  }
  async due(text: string): Promise<string | null> {
    return this.ready ? dueOf(this.o.records.core(), text, new Date(this.o.now())) : null
  }
  snip(id: string, keyword: string): Promise<void> {
    return this.change(async () => {
      const clip = this.shelf.find(id)
      if (!clip || (clip.kind !== 'text' && clip.kind !== 'link')) throw new Error(tr('복사할 수 없는 것입니다.'))
      saveSnippet(this.o.records.core(), clip.text, keyword)
    })
  }
  undo(apply: boolean): Promise<void> {
    return this.change(() => this.outbox.undo(apply))
  }
  openSettings(what: 'keys' | 'paste' | 'company'): void {
    if (what === 'paste') this.o.openPaste()
    else if (what === 'keys') this.o.showKeys()
    else this.o.showCompany()
  }

  /** 트레이에 적을 지금 모습 */
  status(): TrayStatus {
    const rest = this.rest.current
    const mode = !this.ready ? 'off' : this.stopped || this.blocked ? 'stopped' : rest ? 'paused' : 'on'
    return { mode, until: rest?.until ?? null, once: this.rest.once }
  }
  /** 사용자가 창을 열었다. 켜지 않은 컴퓨터는 다음에 켤 때 정책을 다시 읽는다 */
  opened(): void {
    if (!this.settings.get(CLIPS_ON)) this.gate.forget()
  }
  dismiss(): void {
    this.lost = false
    this.shelf.big = false
    this.o.panel.tell()
  }
  /** 설정만 넘어온 컴퓨터에는 남은 것이 없다. 이 컴퓨터의 표시나 파일이 있어야 있다고 한다 */
  private async stored(): Promise<boolean> {
    if (!this.settings.get(CLIPS_ON)) return false
    return this.on || (await readMark(this.o.dir()).catch(() => '')) !== null || this.store.left()
  }
  async state(): Promise<ClipsState> {
    const stored = await this.stored()
    const paused = this.rest.current
    return {
      block: this.gate.block, stored, on: this.on, period: this.on ? this.period : periodOf(this.settings.get(CLIPS_PERIOD) ?? ''), canKeep: this.kept ?? true,
      shut: this.on && this.store.shut, files: this.on && this.store.files, count: this.ready ? this.store.list().length : 0, paused, once: this.rest.once,
      stopped: this.stopped, lost: this.lost,
      keyError: this.on ? this.keyError : null, skipped: this.skipped.day === this.today() ? this.skipped.n : 0,
      big: this.shelf.big, pictures: !this.o.host.isOff('capture'), sep: sepOf(this.settings.get(CLIPS_SEP)),
      blocked: this.blocked, undo: this.on ? this.outbox.undoable : null, said: this.outbox.said
    }
  }
}
