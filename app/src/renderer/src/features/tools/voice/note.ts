/**
 * 기록 하나의 녹음과 줄의 시각. 편집기의 핀과 앱의 표를 맞춘다.
 * 화면은 글자를 하나씩 따라가고 표는 저장할 때마다 앞뒤 본문을 견준다. 저장할 때마다 화면이 아는 줄을 표에 적어 둘을 같게 한다.
 * 화면이 사라져도 마지막 저장까지는 따라간다. 창을 닫거나 다른 기록으로 가면 저장은 그 뒤에 끝난다.
 */
import type { OwnVoiceMark, PlacedMark, Voice, VoiceApi } from '../../../../../shared/tools/voice'
import type { Laid, Lines, LineTrack, Pin } from '../../../lib/line-track'
import { idOf, keyOf, type MarkId } from './model'

/** 표시는 이 안에 적은 줄에 붙는다 */
const JUST = 90_000
/** 화면이 사라진 뒤 마지막 저장을 기다리는 시간 */
const LINGER = 15_000
const pinOf = (m: MarkId): Pin => ({ key: keyOf(m), group: m.kind === 'line' ? m.voice : null, at: m.at })

export interface NoteDeps {
  api: Pick<VoiceApi, 'list' | 'place'>
  /** 지금 적은 줄에 찍을 시각. 녹음도 듣기도 아니면 null */
  stamp(): { voice: string; at: number } | null
  clock(): number
  failed(e: unknown): void
}
/** 편집기 하나를 따라간다. 편집기를 바꾸면 새로 만든다 */
class Seat {
  /** 아직 표에 적지 못한 새 시각 */
  fresh: MarkId[] = []
  wroteAt = -Infinity
  private busy = false
  private next: Lines | null = null
  private left = false
  private timer: ReturnType<typeof setTimeout> | undefined
  private readonly off: () => void

  constructor(readonly track: LineTrack, private note: NoteVoices) {
    this.off = track.start({
      wrote: (free) => this.wrote(free), saved: (lines) => this.saved(lines), loaded: () => void note.refresh(), moved: () => note.moved()
    })
  }
  private wrote(free: boolean): Pin | null {
    this.wroteAt = this.note.deps.clock()
    const now = free ? this.note.deps.stamp() : null
    if (!now) return null
    const m: MarkId = { voice: now.voice, at: Math.max(0, Math.round(now.at)), kind: 'line' }
    while (this.note.has(m) || this.fresh.some((f) => keyOf(f) === keyOf(m))) m.at++
    this.fresh.push(m)
    this.note.changed()
    return pinOf(m)
  }
  saved(lines: Lines): void {
    this.next = lines
    if (!this.busy) void this.run()
  }
  private async run(): Promise<void> {
    this.busy = true
    try {
      while (this.next) {
        const lines = this.next
        this.next = null
        await this.send(lines)
      }
    } catch (e) {
      // 적지 못한 시각은 다음에 저장할 때 다시 보낸다
      this.note.deps.failed(e)
    } finally {
      this.busy = false
      // 앞의 저장이 먼저 끝난 것이면 마지막 저장을 기다린다
      if (this.left && this.track.now()) this.end()
    }
  }
  private async send(lines: Lines): Promise<void> {
    const mine = new Set(this.fresh.map(keyOf))
    const [known, fresh]: [PlacedMark[], PlacedMark[]] = [[], []]
    for (const [key, line] of lines.at) {
      if (!mine.has(key)) known.push({ ...idOf(key), line })
      // 적었다가 지운 줄의 시각이다. 되돌리면 다시 붙으므로 들고 있는다
      else if (line !== null) fresh.push({ ...idOf(key), line })
    }
    if (!known.length && !fresh.length && !this.note.marks.length) return
    const marks = await this.note.place(lines.body, known, fresh)
    // 그사이 본문이 또 바뀌었다. 그 본문을 저장하거나 읽었다고 곧 알려 온다
    if (!marks) return
    const sent = new Set(fresh.map(keyOf))
    this.fresh = this.fresh.filter((f) => !sent.has(keyOf(f)))
    this.note.take(lines.body, marks)
  }
  lay(body: number, marks: readonly OwnVoiceMark[]): void {
    this.track.lay(body, [...marks.map((m): Laid => ({ ...pinOf(m), line: m.line })), ...this.fresh.map((m): Laid => ({ ...pinOf(m), line: undefined }))])
  }
  /** 화면이 사라졌다. 적은 글을 저장하는 중이면 그 저장까지 본다 */
  leave(): void {
    this.left = true
    this.timer = setTimeout(() => this.end(), LINGER)
    const lines = this.track.now()
    if (lines && this.fresh.length) this.saved(lines)
    else if (lines) this.end()
  }
  private end(): void {
    if (this.busy || this.next) return
    clearTimeout(this.timer)
    this.off()
    this.note.gone(this)
  }
}

export class NoteVoices {
  voices: readonly Voice[] = []
  /** 이른 녹음부터, 이른 시각부터 */
  marks: readonly OwnVoiceMark[] = []
  ready = false
  private body = 0
  private readonly seats = new Set<Seat>()
  private seat: Seat | null = null
  private keys = new Set<string>()
  /** 표를 고친 횟수. 고치기 전에 읽기 시작한 목록은 버린다 */
  private turn = 0
  private reading: Promise<void> | null = null
  private again = false
  private flags: { voice: string; at: readonly number[] } | null = null
  private closed = false
  /** 화면을 다시 그릴 것이 있다 · 줄의 자리만 달라졌다 */
  onChange: () => void = () => {}
  onMove: () => void = () => {}

  constructor(readonly entryId: string, readonly deps: NoteDeps) {}

  follow(track: LineTrack | null): void {
    if (this.seat?.track === track) return
    this.seat?.leave()
    this.seat = null
    if (!track || this.closed) return
    this.seat = new Seat(track, this)
    this.seats.add(this.seat)
    if (this.ready) this.seat.lay(this.body, this.marks)
  }
  gone = (seat: Seat): void => void this.seats.delete(seat)
  close(): void {
    this.closed = true
    this.onChange = this.onMove = () => {}
    this.follow(null)
  }
  has = (m: MarkId): boolean => this.keys.has(keyOf(m))
  /** 아직 적지 못한 것까지 */
  get all(): readonly MarkId[] {
    return this.seat?.fresh.length ? [...this.marks, ...this.seat.fresh] : this.marks
  }
  changed = (): void => this.onChange()
  moved = (): void => this.onMove()

  /** 표를 다시 읽는다. 읽는 사이에 또 바뀌었으면 한 번 더 읽는다 */
  refresh(): Promise<void> {
    this.again = !!this.reading
    this.reading ??= this.read().finally(() => { this.reading = null })
    return this.reading
  }
  private async read(): Promise<void> {
    do {
      this.again = false
      const turn = this.turn
      const x = await this.deps.api.list(this.entryId)
      if (turn !== this.turn) {
        this.again = true
        continue
      }
      this.voices = x.voices
      this.ready = true
      this.set(x.body, x.marks)
      if (this.flags) this.flagged(this.flags.voice, this.flags.at)
    } while (this.again)
  }
  private set(body: number, marks: readonly OwnVoiceMark[]): void {
    this.body = body
    this.marks = marks
    this.keys = new Set(marks.map(keyOf))
    this.seat?.lay(body, marks)
    this.onChange()
  }
  async place(body: number, known: PlacedMark[], fresh: PlacedMark[]): Promise<OwnVoiceMark[] | null> {
    this.turn++
    return this.deps.api.place(this.entryId, body, known, fresh).finally(() => { this.turn++ })
  }
  /** 표가 바로잡은 시각들. 다른 창이 적은 것도 이리로 온다 */
  take(body: number, marks: readonly OwnVoiceMark[]): void {
    this.turn++
    this.set(body, marks)
  }
  /** 녹음하는 중에 표시가 늘거나 줄었다. 어느 창에서 눌렀는지는 가리지 않는다 */
  flagged(voice: string, at: readonly number[]): void {
    this.flags = { voice, at }
    if (!this.ready) return
    const now = new Set(at)
    const had = new Set(this.marks.flatMap((m) => (m.kind === 'flag' && m.voice === voice ? [m.at] : [])))
    const added = at.filter((x) => !had.has(x))
    if (!added.length && [...had].every((x) => now.has(x))) return
    this.turn++
    const { seat } = this
    const wrote = !!seat && this.deps.clock() - seat.wroteAt < JUST
    const marks = [
      ...this.marks.filter((m) => m.kind !== 'flag' || m.voice !== voice || now.has(m.at)), ...added.map((x): OwnVoiceMark => ({ voice, at: x, kind: 'flag', line: null, hash: null }))
    ]
    const stuck = wrote && added.map((x) => seat.track.pin(pinOf({ voice, at: x, kind: 'flag' }))).some(Boolean)
    this.set(this.body, marks)
    // 저장하지 않은 글이 있으면 저장할 때 함께 적는다
    const lines = stuck ? seat.track.now() : null
    if (lines) seat!.saved(lines)
  }
}
