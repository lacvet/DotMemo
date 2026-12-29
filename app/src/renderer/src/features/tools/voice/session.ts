/** 상태표에 실제 동작을 끼운다: 마이크 열기, 파일 쓰기, 크기 재기, 마무리. 창 하나에 녹음 하나다 */
import { tr } from '../../../../../shared/i18n'
import { createActor, type SnapshotFrom } from 'xstate'
import { LEVELS_PER_SECOND, type VoiceApi, type VoiceDesk, type VoicePhase } from '../../../../../shared/tools/voice'
import { copyMedia, type MediaPort, openSound } from '../common/media'
import { Tape } from './adapter'
import { voiceMachine } from './machine'

type Step = SnapshotFrom<typeof voiceMachine>['value']
const PHASE: Record<Step, VoicePhase> = {
  idle: 'opening', opening: 'opening', ask: 'ask', starting: 'opening', live: 'live', paused: 'paused', finishing: 'finishing', trouble: 'trouble'
}
const TICK = 1000 / LEVELS_PER_SECOND
/** 이만큼 재고 한 번 알린다 */
const PACK = 2
/** 막대의 물결에 보일 만큼 */
const SHOWN = 60
const text = (e: unknown): string => (e instanceof Error ? e.message : String(e))

export class Session {
  private readonly actor
  private readonly tape: Tape
  private readonly port: MediaPort
  private file: { file: number; name: string } | null = null
  private raw: string | null = null
  private bytes = 0
  /** 잰 크기의 수. 시계가 아니라 녹음한 시간에 맞춰 센다 */
  private counted = 0
  private pack: number[] = []
  private timer: ReturnType<typeof setInterval> | undefined
  private seen = 0
  private first = true
  private want = ''
  readonly recent: number[] = []

  constructor(private api: VoiceApi) {
    this.port = {
      get: (...a) => api.get(...a),
      put: async (file, at, bytes) => {
        await api.put(file, at, bytes)
        this.bytes = Math.max(this.bytes, at + bytes.byteLength)
      }
    }
    this.tape = new Tape({ askMic: () => api.askMic(), lost: (name) => void this.replace(name), broken: (why) => this.actor.send({ type: 'BROKEN', why }) })
    const run = (f: () => Promise<void>) => (): void => void f().catch((e: unknown) => this.actor.send({ type: 'FAILED', why: text(e) }))
    this.actor = createActor(voiceMachine.provide({
      guards: { first: () => this.first },
      actions: {
        open: run(() => this.open()), begin: run(() => this.begin()), finish: run(() => this.finish()), release: () => this.release(),
        pause: () => this.tape.pause(), resume: () => this.tape.resume()
      }
    }))
    let before: Step = 'idle'
    let why: string | null = null
    this.actor.subscribe((s) => {
      if (s.value === before && s.context.why === why) return
      before = s.value
      why = s.context.why
      this.tell()
    })
    this.actor.start()
  }
  private get step(): Step {
    return this.actor.getSnapshot().value
  }
  private tell(): void {
    void this.api.tell({ phase: PHASE[this.step], mics: this.tape.mics, mic: this.tape.mic?.id ?? null, why: this.actor.getSnapshot().context.why }).catch(() => {})
  }
  /** 녹음한 시간(ms) */
  elapsed = (): number => this.tape.elapsed()

  /** 앱이 알려 준 것을 따른다. 번호가 커진 것만 새로 한다 */
  follow(desk: VoiceDesk): void {
    this.first = desk.first
    this.want = desk.mic
    if (this.step === 'idle') {
      this.raw = desk.left
      this.actor.send({ type: desk.left ? 'RECOVER' : 'OPEN' })
    }
    for (const o of desk.orders) {
      if (o.n <= this.seen) continue
      this.seen = o.n
      if (o.what === 'mic') void this.choose(o.mic)
      else if (o.what !== 'stay') this.actor.send({ type: ({ begin: 'BEGIN', pause: 'PAUSE', resume: 'RESUME', stop: 'STOP' } as const)[o.what] })
    }
  }

  // ── 마이크 ──
  private async open(): Promise<void> {
    await this.tape.open(this.want)
    this.watch()
    this.actor.send({ type: 'READY' })
  }
  private async choose(id: string): Promise<void> {
    try {
      await this.tape.take(id)
      if (this.tape.mic) await this.api.keepMic(this.tape.mic.name)
      this.actor.send({ type: 'NOTE', why: null })
      this.tell()
    } catch (e) {
      this.actor.send({ type: 'NOTE', why: text(e) })
    }
  }
  /** 쓰던 마이크가 빠지면 남은 것으로 이어 녹음한다. 끊긴 것을 모르고 회의가 끝나는 것보다 낫다 */
  private async replace(name: string): Promise<void> {
    try {
      await this.tape.take(null)
      this.actor.send({ type: 'NOTE', why: tr('쓰던 마이크({name})가 빠져 다른 마이크({next})로 이어서 녹음합니다.', { name, next: this.tape.mic?.name ?? tr('이름 없음') }) })
    } catch {
      this.actor.send({ type: 'NOTE', why: tr('쓰던 마이크({name})가 빠져 소리가 담기지 않습니다. 다시 꽂은 뒤 마이크를 고르세요.', { name }) })
    }
    this.tell()
  }

  // ── 크기 재기 ──
  private watch(): void {
    this.timer ??= setInterval(() => this.look(), TICK)
  }
  private look(): void {
    const { step } = this
    const level = Math.round(this.tape.level() * 255)
    if (step === 'ask') {
      this.pack.push(level)
      if (this.pack.length >= PACK) this.send(0)
      return
    }
    if (step !== 'live') return
    const now = this.elapsed()
    // 이 창이 잠깐 멈췄으면 그 사이를 같은 크기로 메운다. 물결의 자리와 소리의 시각이 어긋나지 않는다
    for (const upTo = Math.floor(now / TICK); this.counted < upTo; this.counted++) {
      this.pack.push(level)
      this.recent.push(level)
    }
    this.recent.splice(0, this.recent.length - SHOWN)
    if (this.pack.length >= PACK) this.send(now)
  }
  private send(now: number): void {
    const levels = this.pack
    this.pack = []
    void this.api.pulse({ now: Math.round(now), levels, bytes: this.bytes }).catch(() => {})
  }

  // ── 쓰기 ──
  private async begin(): Promise<void> {
    this.pack = []
    const file = await this.api.make()
    this.file = file
    this.raw = file.name
    await this.tape.start(this.port, file.file)
    this.actor.send({ type: 'STARTED' })
  }
  private release(): void {
    clearInterval(this.timer)
    this.tape.close()
  }
  private async finish(): Promise<void> {
    clearInterval(this.timer)
    if (this.pack.length) this.send(this.elapsed())
    const { file } = this
    this.file = null
    // 끝맺지 못해도 앞의 조각은 디스크에 있으므로 이어서 옮긴다
    await this.tape.stop().catch((e: unknown) => console.error('[voice] 끝맺기', e))
    if (file) await this.api.shut(file.file)
    if (!this.raw) throw new Error(tr('녹음 파일이 없습니다.'))
    await this.settle(this.raw)
  }
  /** 시각을 넣어 보통 MP4로 옮긴다. 옮기지 못하면 녹음한 그대로 쓴다. 어느 쪽이든 소리는 남는다 */
  private async settle(raw: string): Promise<void> {
    const from = await this.api.open(raw)
    let long = 0
    let to: number | null = null
    try {
      long = (await openSound(this.port, from.file, from.bytes)).duration * 1000
      const notes = await this.api.tag(raw, long)
      to = (await this.api.make(raw)).file
      await copyMedia(this.port, { from, to, ...(notes !== null && { notes }) })
      await this.api.shut(from.file)
    } catch (e) {
      console.error('[voice] 옮기기', e)
      if (to !== null) await this.api.shut(to).catch(() => {})
      await this.api.shut(from.file).catch(() => {})
      return this.api.keepRaw(raw, long)
    }
    await this.api.keep(to, raw, long)
  }
}
