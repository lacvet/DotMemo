/** 상태표에 실제 동작을 끼운다: 화면 열기, 파일 쓰기, 커서와 남은 자리 살피기, 마무리. 막대의 화면은 이것만 안다 */
import { createActor, type SnapshotFrom } from 'xstate'
import { type Aimed, type Clip, clipUrl, type Phase, type RecordApi, type RecordState, ROOM_TO_GO_ON, type Target } from '../../../../../shared/tools/record'
import { copyMedia, type Media, openMedia, wholeTo } from '../common/media'
import { Recorder } from './adapter'
import type { Dot } from './frames'
import { FPS } from './geometry'
import { recordMachine } from './machine'
import { cutNotes, Notebook, readNotes, writeNotes } from './notes'
import { tr, trLater } from '../../../../../shared/i18n'

/** 만든 영상 */
export interface Take {
  clip: Clip
  duration: number
  width: number
  height: number
  marks: number[]
  /** 가운데가 상해 그 앞까지만 재생된다. 뒤쪽은 파일에 남아 있다 */
  hurt: boolean
}
/** 화면이 그릴 것 */
export interface View {
  step: SnapshotFrom<typeof recordMachine>['value']
  /** 세는 중이면 남은 초 */
  left: number
  /** 스스로 끝났거나 실패한 까닭 */
  why: string | null
  /** 되살릴 수 있는 녹화가 디스크에 있다 */
  kept: boolean
  bytes: number
  marks: number
  mic: { name: string; on: boolean } | null
  sound: boolean
  /** 마무리의 진행. 0에서 1 */
  progress: number
  take: Take | null
  /** 마무리하는 동안 먼저 보일 영상의 주소. 긴 녹화도 끝내자마자 볼 수 있다 */
  early: string | null
  /** 이번에 찍은 것이 아니라 지난번에 끝내지 못한 것이다 */
  rescued: boolean
}
const PHASE: Record<View['step'], Phase> = {
  pick: 'pick', opening: 'pick', count: 'count', live: 'live', paused: 'paused', finishing: 'finishing', done: 'done', trouble: 'trouble'
}
/** 남은 자리를 살피는 간격 */
const LOOK_EVERY = 10_000
const LOW = trLater('디스크에 남은 자리가 모자라 여기까지 저장했습니다.')
const text = (e: unknown): string => (e instanceof Error ? e.message : String(e))

export class Session {
  private readonly actor
  private readonly heard = new Set<() => void>()
  private view: View = {
    step: 'pick', left: 0, why: null, kept: false, bytes: 0, marks: 0, mic: null, sound: false, progress: 0, take: null, early: null, rescued: false
  }
  private recorder: Recorder | null = null
  private aimed: Aimed | null = null
  private file: { file: number; name: string } | null = null
  /** 디스크에 있는, 아직 마무리하지 못한 녹화 */
  private raw: string | null = null
  private book = new Notebook()
  private dot: Dot | null = null
  private timers: ReturnType<typeof setInterval>[] = []
  /** 찍은 시간. 멈춘 동안은 세지 않는다 */
  private ran = 0
  private since: number | null = null
  private copying: AbortController | null = null
  /** 쓰기 시작하는 중에 끝내면 시작을 기다린 뒤 끝낸다 */
  private starting: Promise<void> | null = null
  private state!: RecordState
  private target!: Target

  constructor(private api: RecordApi) {
    const run = (f: () => Promise<void> | void) => (): void => void f()
    this.actor = createActor(recordMachine.provide({
      guards: { wait: () => this.state.plan.wait },
      actions: {
        open: run(() => this.open()), release: run(() => this.release()), begin: () => { this.starting = this.begin() },
        pause: () => this.pause(), resume: () => this.resume(), finish: run(() => this.finish())
      }
    }))
    this.actor.subscribe((s) => {
      const phase = PHASE[s.value]
      const before = PHASE[this.view.step]
      this.set({ step: s.value, left: s.context.left, why: s.context.why, kept: s.context.written })
      if (phase !== before || phase === 'count') void this.api.tell(phase, s.context.left).catch(() => {})
    })
    this.actor.start()
  }

  // ── 화면에 알리기 ──
  subscribe = (f: () => void): (() => void) => {
    this.heard.add(f)
    return () => void this.heard.delete(f)
  }
  snapshot = (): View => this.view
  private set(change: Partial<View>): void {
    this.view = { ...this.view, ...change }
    for (const f of this.heard) f()
  }
  /** 찍은 시간(초) */
  elapsed = (): number => (this.ran + (this.since === null ? 0 : performance.now() - this.since)) / 1000
  level = (): number => this.recorder?.level() ?? 0

  // ── 막대가 시키는 것 ──
  start(state: RecordState, target: Target): void {
    this.state = state
    this.target = target
    this.actor.send({ type: 'START' })
  }
  cancel = (): void => this.actor.send({ type: 'CANCEL' })
  toggle = (): void => this.actor.send({ type: this.view.step === 'paused' ? 'RESUME' : 'PAUSE' })
  stop = (): void => this.actor.send({ type: 'STOP' })
  /** 끝내지 못한 녹화를 마무리한다. 이름을 주면 지난번 것이다 */
  recover(name?: string): void {
    if (name) {
      this.raw = name
      this.set({ rescued: true })
    }
    this.actor.send({ type: 'RECOVER' })
  }
  private opened = false
  /** 앞서 만든 영상을 다시 연다. 이어서 다듬거나 저장한다 */
  show(clip: Clip): void {
    if (this.opened) return
    this.opened = true
    this.read(clip, true).then((take) => {
      this.set({ take })
      this.actor.send({ type: 'OPENED' })
    }, (e: unknown) => this.actor.send({ type: 'FAILED', why: text(e) }))
  }
  /** 마무리를 기다리지 않고 쓴 그대로 둔다. 조각 MP4라 못 여는 프로그램이 있을 수 있다 */
  hurry = (): void => this.copying?.abort()
  mark = (): void => {
    if (this.view.step === 'live' || this.view.step === 'paused') this.set({ marks: this.book.mark(this.elapsed()) })
  }
  mute = (): void => {
    const { mic } = this.view
    if (!mic) return
    this.recorder?.mute(mic.on)
    this.set({ mic: { ...mic, on: !mic.on } })
  }

  // ── 상태표의 동작 ──
  private async open(): Promise<void> {
    const { soundOk } = this.state
    // 전에 켜 두었어도 회사 정책이 막았으면 마이크 없이 찍는다
    const plan = { ...this.state.plan, mic: this.state.plan.mic && !this.state.micOff }
    this.book = new Notebook()
    this.ran = 0
    this.since = null
    this.dot = null
    this.raw = null
    this.set({ bytes: 0, marks: 0, progress: 0, take: null, early: null, rescued: false })
    const recorder = new Recorder({ askMic: () => this.api.askMic(), cursor: () => this.dot }, {
      source: (why) => this.actor.send({ type: 'SOURCE_LOST', why }), sound: (why) => this.actor.send({ type: 'SOUND_LOST', why }),
      broken: (why) => this.actor.send({ type: 'BROKEN', why })
    })
    this.recorder = recorder
    try {
      this.aimed = await this.api.aim(this.target)
      await recorder.open(this.aimed, plan, plan.sound && soundOk)
      // 여는 동안 그만두었다
      if (this.recorder !== recorder) return recorder.close()
      const file = await this.api.make()
      if (this.recorder !== recorder) {
        recorder.close()
        return void (await this.api.shut(file.file))
      }
      this.file = file
      this.set({ mic: recorder.micName ? { name: recorder.micName, on: true } : null, sound: recorder.hasSound })
      this.actor.send({ type: 'READY' })
    } catch (e) {
      if (this.recorder === recorder) this.actor.send({ type: 'FAILED', why: text(e) })
      else recorder.close()
    }
  }
  private async release(): Promise<void> {
    this.recorder?.close()
    this.recorder = null
    const { file } = this
    this.file = null
    // 아직 아무것도 쓰지 않아 빈 파일이다. 닫으면 치워진다
    if (file) await this.api.shut(file.file).catch(() => {})
  }
  private async begin(): Promise<void> {
    const { recorder, file, aimed } = this
    if (!recorder || !file || !aimed) return
    this.raw = file.name
    const put = async (id: number, at: number, bytes: Uint8Array<ArrayBuffer>): Promise<void> => {
      await this.api.put(id, at, bytes)
      this.set({ bytes: Math.max(this.view.bytes, at + bytes.byteLength) })
    }
    if (aimed.cursor) this.timers.push(setInterval(() => void this.follow(), 1000 / FPS))
    this.timers.push(setInterval(() => void this.look(), LOOK_EVERY))
    this.since = performance.now()
    try {
      await recorder.start({ get: (...a) => this.api.get(...a), put }, file.file, this.state.plan, aimed.cursor)
    } catch (e) {
      this.actor.send({ type: 'BROKEN', why: text(e) })
    }
  }
  /** 커서의 자리를 따라간다. 칠하기와 편집기가 쓴다 */
  private async follow(): Promise<void> {
    this.dot = await this.api.cursor().catch(() => null)
    if (this.dot && this.view.step === 'live') this.book.cursor(this.elapsed(), this.dot.x, this.dot.y)
  }
  private async look(): Promise<void> {
    const left = await this.api.room().catch(() => Number.POSITIVE_INFINITY)
    if (left < ROOM_TO_GO_ON) this.actor.send({ type: 'DISK_LOW', why: tr(LOW) })
  }
  private pause(): void {
    this.recorder?.pause()
    this.halt()
  }
  private halt(): void {
    if (this.since !== null) this.ran += performance.now() - this.since
    this.since = null
  }
  private resume(): void {
    this.recorder?.resume()
    this.since = performance.now()
  }
  /** 마지막 조각까지 쓰고, 보통 MP4로 옮긴다. 옮기지 못하면 쓴 그대로 둔다. 어느 쪽이든 영상은 남는다 */
  private async finish(): Promise<void> {
    this.halt()
    for (const t of this.timers) clearInterval(t)
    this.timers = []
    const { recorder, file } = this
    this.recorder = null
    this.file = null
    try {
      await this.starting
      // 끝맺지 못해도 앞의 조각은 디스크에 있으므로 이어서 옮긴다
      await recorder?.stop().catch((e: unknown) => console.error('[record] 끝맺기', e))
      if (file) await this.api.shut(file.file)
      if (!this.raw) throw new Error(tr('녹화 파일이 없습니다.'))
      this.set({ early: clipUrl(this.raw), progress: 0 })
      this.set({ take: await this.settle(this.raw) })
      this.raw = null
      this.actor.send({ type: 'SAVED' })
    } catch (e) {
      this.actor.send({ type: 'FAILED', why: text(e) })
    }
  }
  private async settle(raw: string): Promise<Take> {
    const from = await this.api.open(raw)
    let to: number | null = null
    let clip: Clip | null = null
    let failed = false
    this.copying = new AbortController()
    try {
      to = (await this.api.make(raw)).file
      await copyMedia(this.api, { from, to, notes: writeNotes(this.book.notes), signal: this.copying.signal, progress: (x) => this.set({ progress: x }) })
      await this.api.shut(from.file)
      clip = await this.api.keep(to)
    } catch (e) {
      if (to !== null) await this.api.shut(to).catch(() => {})
      await this.api.shut(from.file).catch(() => {})
      failed = !this.copying.signal.aborted
      if (failed) console.error('[record] 옮기기', e)
      clip = await this.api.keepRaw(raw)
    } finally {
      this.copying = null
    }
    return this.read(clip, failed)
  }
  /** 앞뒤를 잘라 새 영상을 만든다. 원래 영상은 그대로 둔다. start는 바로 시작할 수 있는 장면의 시각이어야 한다 */
  async trim(clip: Clip, start: number, end: number, progress: (ratio: number) => void): Promise<Take> {
    const from = await this.api.open(clip.name)
    let to: number | null = null
    try {
      const m = await openMedia(this.api, from.file, from.bytes)
      const notes = cutNotes(readNotes(m.notes), start, end)
      m.close()
      to = (await this.api.make(clip.name)).file
      await copyMedia(this.api, { from, to, trim: { start, end }, notes: writeNotes(notes), progress })
      const made = await this.api.keep(to)
      to = null
      return await this.read(made)
    } finally {
      if (to !== null) await this.api.shut(to).catch(() => {})
      await this.api.shut(from.file).catch(() => {})
    }
  }
  /** 자를 곳을 고르는 동안 열어 둔다 */
  async scan(clip: Clip): Promise<Pick<Media, 'startAt' | 'startAfter' | 'close'>> {
    const { file, bytes } = await this.api.open(clip.name)
    const m = await openMedia(this.api, file, bytes)
    return { startAt: m.startAt, startAfter: m.startAfter, close: () => { m.close(); void this.api.shut(file).catch(() => {}) } }
  }
  /** 만든 영상의 길이와 크기. look: 가운데가 상했는지도 본다. 한 시간을 찍은 그대로 둔 파일이면 1초쯤 걸린다 */
  private async read(clip: Clip, look = false): Promise<Take> {
    const { file, bytes } = await this.api.open(clip.name)
    try {
      const m = await openMedia(this.api, file, bytes)
      const { marks } = readNotes(m.notes)
      m.close()
      const hurt = look && (await wholeTo(this.api, file, bytes)) === null
      return { clip, duration: m.duration, width: m.width, height: m.height, marks, hurt }
    } finally {
      await this.api.shut(file).catch(() => {})
    }
  }
  close(): void {
    for (const t of this.timers) clearInterval(t)
    this.recorder?.close()
    this.actor.stop()
  }
}
