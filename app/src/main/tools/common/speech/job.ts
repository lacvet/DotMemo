/**
 * 받아쓰기의 차례: 하나씩 돌리고, 때가 아니면 기다리고, 조각마다 적어 두어 어디서 끊겨도 이어 한다(계획 6절, 8절).
 * 엔진과 소리를 푸는 창은 Hands.listen 뒤에 있고, 여기서는 무슨 일이 났는지만 받는다
 */
import { tr } from '../../../../shared/i18n'
import type { HearOrder, Hearing, SpeechFail, SpeechJob, SpeechWait, Word } from '../../../../shared/tools/speech'
import { splitWords, type Gap, type Transcript } from '../../../../shared/tools/transcript'
import { capturing, hearing } from '../busy'
import { type HearEvent, SpeechError } from './engine'
import type { Job, JobFiles, PieceRow } from './job-file'
import { type Condition, pace, remaining } from './pace'

export type { HearEvent }

/** 한 번의 듣기. close는 여는 중이어도 바로 끝내고, 엔진이 파일을 놓으면 이루어진다. ready는 열지 못하면 SpeechError로 끝난다 */
export interface Ear {
  ready: Promise<void>
  close(): Promise<void>
}
export interface Hands {
  /** 녹음의 지금. 없어졌으면 gone, 기록이 휴지통에 있으면 later */
  look(voice: string): 'gone' | 'later' | 'ready'
  condition(): Pick<Condition, 'battery' | 'idleSeconds' | 'free' | 'cpus'>
  /** 엔진을 열고 from(초)부터 듣는다 */
  listen(voice: string, from: number, threads: number, on: (e: HearEvent) => void): Ear
  /** 글을 녹음 곁에 두고 확인한다. 못 두면 던진다 */
  keep(voice: string, transcript: Transcript): void
  modelReady(): Promise<boolean>
  off(): boolean
  /** 컴퓨터를 켠 시각(ms, 대강) */
  booted(): number
  now(): number
  changed(): void
  done(voice: string, entry: string): void
}

/** 다시 볼 때마다 */
const LOOK = 5000
/** 이보다 길게 이어진 조용한 곳만 글에 적는다(초) */
const QUIET = 300
/** 한 조각의 글이 이보다 빽빽하면(1초에 글자) 지어낸 것이다. 한글 한 글자의 무게로 센다 */
const DENSE = 12
/** 로마자는 같은 시간에 훨씬 많이 적는다. 제대로 받아쓴 영어가 1초에 14자, 베트남어가 10자다 */
const LATIN = /\p{Script=Latin}/u
const weight = (text: string): number => [...text].reduce((n, c) => n + (LATIN.test(c) ? 0.4 : 1), 0)
/** 같은 줄이 이만큼 이어지면 되풀이에 빠진 것이다 */
const REPEATS = 4
/** 세 조각이 잇달아 실패하면 멈춘다 */
const GIVE_UP = 3
/** 다른 데이터 폴더의 것은 그 폴더를 다시 쓸 수 있어 이만큼 둔다 */
const STRAY = 30 * 86_400_000
/** 켠 시각을 셈한 값은 이만큼 흔들릴 수 있다 */
const SAME_BOOT = 5 * 60_000

/** 받아썼다고 믿을 수 없는 글인지. 너무 빽빽하거나 같은 줄을 되풀이한다 */
export const unheard = (words: readonly Word[], seconds: number): boolean => {
  if (words.reduce((n, w) => n + weight(w.text), 0) > DENSE * seconds) return true
  const lines = splitWords(words).map((l) => l.text)
  return lines.some((x, i) => i >= REPEATS - 1 && lines.slice(i - REPEATS + 1, i).every((y) => y === x))
}

/** 조각들을 줄과 빈 곳으로. 줄은 조각을 넘어 이어지고 빈 곳에서 끊긴다 */
export function transcriptOf(rows: readonly PieceRow[]): Transcript {
  const spans: PieceRow[] = []
  for (const row of rows) {
    const last = spans.at(-1)
    if (row.gap && last?.gap === row.gap && last.to === row.from) last.to = row.to
    else spans.push({ ...row })
  }
  const gaps: Gap[] = []
  const groups: Word[][] = [[]]
  for (const span of spans) {
    if (span.gap === 'unheard' || (span.gap === 'quiet' && span.to - span.from > QUIET)) {
      gaps.push({ kind: span.gap, from: Math.round(span.from * 1000), to: Math.round(span.to * 1000) })
      groups.push([])
    } else groups.at(-1)!.push(...(span.words ?? []))
  }
  return { lines: groups.flatMap(splitWords), gaps }
}

interface Session {
  voice: string
  threads: number
  ear: Ear | null
  opened: boolean
  /** 지금 받아쓰는 조각 */
  piece: { from: number; to: number } | null
}

export class Hearer {
  private session: Session | null = null
  private wait: SpeechWait | null = null
  private readonly rush = new Set<string>()
  /** 조각의 처음마다 죽은 수 */
  private readonly tries = new Map<string, number>()
  private inRow = 0
  private readonly details = new Map<string, string>()
  private ratios: { threads: number; list: number[] } = { threads: 0, list: [] }
  private timer: ReturnType<typeof setInterval> | null = null
  private stopped = false
  private readonly unwatch: () => void
  /** 끝낸 엔진이 파일을 놓았다 */
  private closed = Promise.resolve()

  constructor(private readonly files: JobFiles, private readonly hands: Hands) {
    this.unwatch = capturing.watch(() => this.tick())
  }

  // ── 맡기기 ──
  async order(voice: string | null, what: HearOrder, meta?: { entry: string; total: number }): Promise<void> {
    if (what === 'retry' && voice === null) this.files.note({ unsupported: false, refused: undefined })
    if (voice === null) {
      this.tick()
      return
    }
    const job = this.files.get(voice)
    if (what === 'start' || what === 'again') await this.take(voice, what === 'again', meta)
    else if (!job) return
    else if (what === 'cancel') this.drop(voice)
    else if (what === 'pause') this.files.mark(voice, { paused: true })
    else if (what === 'rush') this.rush.add(voice)
    else if (what === 'ease') this.rush.delete(voice)
    else this.again(voice)
    if (what === 'pause' && this.session?.voice === voice) this.end()
    this.tick()
  }
  private async take(voice: string, fresh: boolean, meta?: { entry: string; total: number }): Promise<void> {
    if (this.hands.off()) throw new Error(tr('허용되지 않은 호출입니다.'))
    if (this.files.memo().unsupported) throw new Error(tr('이 컴퓨터에서는 받아쓰기를 쓸 수 없습니다'))
    if (!(await this.hands.modelReady())) throw new Error(tr('받아쓰기 파일이 바뀌었거나 없습니다'))
    if (fresh) this.drop(voice)
    if (this.files.get(voice)) {
      this.again(voice)
      return
    }
    if (!meta) throw new Error(tr('녹음을 찾을 수 없습니다.'))
    this.files.create({ voice, entry: meta.entry, total: meta.total, order: this.hands.now(), data: this.files.folder })
  }
  /** 멈추거나 실패한 것을 다시 한다 */
  private again(voice: string): void {
    this.files.mark(voice, { paused: false, fail: null })
    this.forget(voice)
  }
  private forget(voice: string): void {
    this.details.delete(voice)
    this.inRow = 0
    for (const key of this.tries.keys()) if (key.startsWith(`${voice} `)) this.tries.delete(key)
  }
  /** 받아쓰기 파일을 다시 골랐다. 파일 때문에 멈춘 것은 잇는다 */
  modelBack(): void {
    for (const job of this.files.list()) if (job.fail === 'model') this.again(job.voice)
    this.tick()
  }
  /** 녹음이 지워졌거나 그만두었다 */
  drop(voice: string): void {
    this.forget(voice)
    this.rush.delete(voice)
    if (this.session?.voice === voice) this.end()
    this.files.remove(voice)
  }

  // ── 돌리기 ──
  /** 지금 무엇을 할지 다시 본다 */
  tick(): void {
    if (this.stopped) return
    const jobs = this.files.list().filter((j) => this.hands.look(j.voice) !== 'gone' || (this.drop(j.voice), false))
    const todo = jobs.filter((j) => !j.paused && !j.fail)
    const current = todo.find((j) => this.hands.look(j.voice) === 'ready')
    if (current) this.run(current)
    else this.end()
    this.keepLooking(todo.length > 0)
    this.hands.changed()
  }
  private run(job: Job): void {
    const now = pace({ ...this.hands.condition(), capturing: capturing.now(), hurry: this.rush.has(job.voice), running: !!this.session })
    this.wait = 'wait' in now ? now.wait : null
    if ('wait' in now || (this.session && this.session.voice !== job.voice)) this.end()
    if (!('wait' in now) && !this.session) this.begin(job, now.threads)
  }
  private keepLooking(yes: boolean): void {
    if (yes) this.timer ??= setInterval(() => this.tick(), LOOK)
    else if (this.timer) {
      clearInterval(this.timer)
      this.timer = null
    }
  }
  private begin(job: Job, threads: number): void {
    const session: Session = { voice: job.voice, threads, ear: null, opened: false, piece: null }
    this.session = session
    hearing.on = true
    if (this.ratios.threads !== threads) this.ratios = { threads, list: [] }
    session.ear = this.hands.listen(job.voice, job.at, threads, (e) => this.on(session, e))
    session.ear.ready.then(
      () => {
        if (this.session !== session) return
        session.opened = true
        if (this.files.memo().refused !== undefined) this.files.note({ refused: undefined })
        this.hands.changed()
      },
      (e: unknown) => this.session === session && this.shut(job.voice, e)
    )
  }
  /** 열지 못했다 */
  private shut(voice: string, e: unknown): void {
    const reason = e instanceof SpeechError ? e.reason : 'engine'
    let fail: SpeechFail = reason
    if (reason === 'memory') {
      const before = this.files.memo().refused
      const booted = this.hands.booted()
      // 컴퓨터를 다시 켠 뒤에도 거절당하면 이 컴퓨터에서는 얻지 못한다고 본다
      if (before !== undefined && Math.abs(booted - before) > SAME_BOOT) {
        fail = 'unsupported'
        this.files.note({ unsupported: true })
      } else this.files.note({ refused: booted })
    }
    this.fail(voice, fail, (e as Error).message)
  }
  private fail(voice: string, fail: SpeechFail, detail: string): void {
    this.details.set(voice, detail)
    this.files.mark(voice, { fail })
    this.end()
    this.tick()
  }
  private end(): void {
    const { session } = this
    this.session = null
    hearing.on = false
    if (session?.ear) this.closed = session.ear.close()
  }

  private on(session: Session, e: HearEvent): void {
    if (this.session !== session) return
    const job = this.files.get(session.voice)
    if (!job) this.tick()
    else this.hear(session, job, e)
  }
  private hear(session: Session, job: Job, e: HearEvent): void {
    if (e.type === 'start') session.piece = { from: e.from, to: e.to }
    else if (e.type === 'piece') this.piece(session, job, e)
    else if (e.type === 'end') this.finish(job)
    else this.broke(session, job, e.detail)
  }
  private piece(session: Session, job: Job, e: Extract<HearEvent, { type: 'piece' }>): void {
    // 적어 둔 자리와 다르면 처음부터 다시 잇는다
    if (e.from !== job.at) {
      this.broke(session, job, 'out of order')
      return
    }
    const words = e.words.map((w) => ({ start: e.from + w.start, end: e.from + w.end, text: w.text }))
    const bad = !e.quiet && unheard(e.words, e.to - e.from)
    this.files.add(job.voice, { from: e.from, to: e.to, ...(e.quiet ? { gap: 'quiet' as const } : bad ? { gap: 'unheard' as const } : { words }) })
    if (!e.quiet) {
      this.inRow = 0
      this.ratios.list.push(e.took / (e.to - e.from))
    }
    session.piece = null
    session.opened = true
    const now = pace({ ...this.hands.condition(), capturing: capturing.now(), hurry: this.rush.has(job.voice), running: true })
    // 스레드는 조각이 끝난 자리에서 바꾼다
    if ('wait' in now || now.threads !== session.threads) {
      this.end()
      this.tick()
    } else this.hands.changed()
  }
  private broke(session: Session, job: Job, detail: string): void {
    const piece = session.piece
    const key = `${job.voice} ${piece?.from ?? job.at}`
    const tries = (this.tries.get(key) ?? 0) + 1
    this.tries.set(key, tries)
    this.end()
    if (tries < 2) this.tick()
    else if (!piece || piece.from !== job.at) this.fail(job.voice, 'engine', detail)
    else {
      this.files.add(job.voice, { ...piece, gap: 'unheard' })
      if (++this.inRow >= GIVE_UP) this.fail(job.voice, 'gave-up', detail)
      else this.tick()
    }
  }
  private finish(job: Job): void {
    try {
      this.hands.keep(job.voice, transcriptOf(job.rows))
    } catch (e) {
      // 적은 것은 그대로 두고 다시 시도할 때 두기만 한다
      this.fail(job.voice, 'engine', (e as Error).message)
      return
    }
    const ratio = [...this.ratios.list].sort((a, b) => a - b)[this.ratios.list.length >> 1]
    if (ratio !== undefined) this.files.note({ ratio })
    this.drop(job.voice)
    this.hands.done(job.voice, job.entry)
    this.tick()
  }

  // ── 화면에 ──
  status(): Hearing {
    const memo = this.files.memo()
    const all = this.files.list()
    const current = all.find((j) => !j.paused && !j.fail && this.hands.look(j.voice) === 'ready')
    const jobs = all.map((job): SpeechJob => {
      const running = this.session?.voice === job.voice
      const state = job.fail ? 'failed' : job.paused ? 'paused' : running ? 'running' : 'waiting'
      return {
        voice: job.voice, entry: job.entry, state, fail: job.fail, checking: running && !this.session!.opened,
        wait: state !== 'waiting' ? null : current?.voice === job.voice ? this.wait : 'queue',
        at: job.at, total: job.total, left: state === 'running' ? remaining(Math.max(0, job.total - job.at), this.ratios.list, memo.ratio ?? null) : null,
        rush: this.rush.has(job.voice), detail: this.details.get(job.voice) ?? ''
      }
    })
    return { jobs, unsupported: !!memo.unsupported }
  }
  /** 지금까지 받아쓴 글. 맡긴 것이 아니면 null */
  heard(voice: string): Transcript | null {
    const job = this.files.get(voice)
    return job && transcriptOf(job.rows)
  }

  // ── 켜고 끄기 ──
  /** 앞서 켰을 때 맡긴 것이 있으면 이어 한다. 그사이 지운 녹음의 글은 받아쓸 수 없는 때에도 지운다 */
  async wake(): Promise<void> {
    // 데이터 폴더를 옮긴 것: 지금 있는 녹음이면 이어받고, 없으면 한동안 두었다가 지운다
    for (const { voice, touched } of this.files.strays()) {
      if (this.hands.look(voice) !== 'gone') this.files.adopt(voice)
      else if (this.hands.now() - touched > STRAY) this.files.remove(voice)
    }
    for (const job of this.files.list()) if (this.hands.look(job.voice) === 'gone') this.drop(job.voice)
    if (this.hands.off() || this.files.memo().unsupported || !(await this.hands.modelReady())) return
    this.tick()
  }
  /** 받아쓰기 파일을 바꾸거나 지우기 전에 놓는다. 다음에 볼 때 다시 연다 */
  release(): Promise<void> {
    // 파일을 바꾸는 사이에 다시 열지 않는다. 다 바꾼 쪽이 tick을 부른다
    this.keepLooking(false)
    this.end()
    return this.closed
  }
  /** 앱을 끈다. 기다리지 않는다. 조각마다 적어 두어 잃는 것은 하던 조각뿐이다 */
  stop(): void {
    this.stopped = true
    this.unwatch()
    this.keepLooking(false)
    this.end()
  }
}
