/** 소리 섞기. 48,000Hz 두 채널로 맞춰 앞에서부터 차례로 준다. 재생과 내보내기가 같은 것을 듣는다 */
import type { SoundBlock } from '../../common/media/reader'
import { SECOND } from '../project/time'
import { levelAt, type Voice } from './sounds'

export const RATE = 48_000
/** 시간 줄의 시각을 표본의 번호로. 한 장이 1,600표본이다 */
export const sampleOf = (t: number): number => Math.round((t * RATE) / SECOND)
/** 이보다 어긋나면 원본의 소리가 끊긴 것이다(초). 그보다 작은 것은 반올림이라 이어 붙인다 */
const GAP = 0.003
const AROUND = 2

export type Hear = (source: string, from: number, to: number) => AsyncGenerator<SoundBlock, void>

const stereo = (c: readonly Float32Array[]): [Float32Array, Float32Array] => {
  const [l, r, mid] = [c[0]!, c[1] ?? c[0]!, c.length > 4 ? c[2] : undefined]
  if (!mid) return [l, r]
  // 다섯 채널 이상이면 말소리가 가운데 채널에 있다
  return [l.map((x, i) => x * 0.7 + mid[i]! * 0.7), r.map((x, i) => x * 0.7 + mid[i]! * 0.7)]
}
/** 원본 하나의 소리를 조각의 시작부터 흘려 읽는다. 표본 수가 다르면 사이를 이어 맞춘다 */
export class Tape {
  private left = new Float32Array(0)
  private right = new Float32Array(0)
  /** left[0]이 조각의 시작에서 몇 번째 표본인지. 원본의 표본 수로 센다 */
  private first = 0
  private rate = 0
  private over = false

  constructor(private blocks: AsyncGenerator<SoundBlock, void>, private from: number, private skip = 0) {}

  private add(b: SoundBlock): void {
    let [l, r] = stereo(b.channels)
    if (!this.rate) {
      this.rate = b.rate
      this.first = Math.floor(this.skip * b.rate) - AROUND
    }
    const end = this.first + this.left.length
    let at = Math.round((b.time - this.from) * this.rate)
    if (Math.abs(at - end) <= GAP * this.rate && this.left.length) at = end
    if (at < end) {
      l = l.subarray(end - at)
      r = r.subarray(end - at)
      at = end
    }
    if (!l.length) return
    const grow = (old: Float32Array, more: Float32Array): Float32Array<ArrayBuffer> => {
      const made = new Float32Array(at - this.first + more.length)
      made.set(old)
      made.set(more, at - this.first)
      return made
    }
    this.left = grow(this.left, l)
    this.right = grow(this.right, r)
  }
  /** 조각의 시작에서 k번째부터 n개를 두 채널에 더한다 */
  async mixInto(k: number, n: number, out: readonly [Float32Array, Float32Array], put: number, level: (i: number) => number): Promise<void> {
    const need = (): number => Math.ceil(((k + n) * (this.rate || RATE)) / RATE) + AROUND
    while (!this.over && (!this.rate || this.first + this.left.length < need())) {
      const got = await this.blocks.next()
      if (got.done) this.over = true
      else this.add(got.value)
    }
    if (!this.rate) return
    const step = this.rate / RATE
    const [l, r] = [this.left, this.right]
    for (let i = 0; i < n; i++) {
      const g = level(i)
      if (!g) continue
      const x = (k + i) * step - this.first
      const j = Math.floor(x)
      const f = x - j
      if (step === 1 || f < 1e-6) {
        out[0][put + i]! += (l[j] ?? 0) * g
        out[1][put + i]! += (r[j] ?? 0) * g
      } else {
        out[0][put + i]! += curve(l, j, f) * g
        out[1][put + i]! += curve(r, j, f) * g
      }
    }
    // 지나간 것은 버린다
    const past = Math.min(l.length, Math.floor((k + n) * step) - AROUND - this.first)
    if (past > 0) {
      this.left = l.slice(past)
      this.right = r.slice(past)
      this.first += past
    }
  }
  stop(): void {
    this.over = true
    void this.blocks.return().catch(() => {})
  }
}
/** 네 점을 지나는 곡선 */
function curve(a: Float32Array, j: number, f: number): number {
  const [p, q, r, s] = [a[j - 1] ?? 0, a[j] ?? 0, a[j + 1] ?? 0, a[j + 2] ?? 0]
  return q + 0.5 * f * (r - p + f * (2 * p - 5 * q + 4 * r - s + f * (3 * (q - r) + s - p)))
}
/** 여럿이 겹쳐 커진 소리가 찢어지지 않게, 큰 곳만 눌러 1을 넘기지 않는다 */
const KNEE = 0.8
const soft = (x: number): number => {
  const a = Math.abs(x)
  return a <= KNEE ? x : Math.sign(x) * (KNEE + (1 - KNEE) * Math.tanh((a - KNEE) / (1 - KNEE)))
}

/** 이보다 큰 소리가 나면 말하는 것으로 본다. 켜 둔 마이크의 잡음(0.01 안팎)보다 크다 */
const TALK = 0.025
/** 말하는 동안 배경음에 곱할 크기. 12dB 줄인다 */
const LOW = 0.25
/** 1초에 표본이 RATE개일 때, 이 시간(초)에 10분의 1이 되는 비율 */
const over = (seconds: number): number => 0.1 ** (1 / (seconds * RATE))
/** 낱말 사이에서 커졌다 작아졌다 하지 않게 조금 붙들고 있는다 */
const HOLD = over(0.6)
const DOWN = over(0.15)
const UP = over(1.2)
/** 말소리를 들으며 배경음의 크기를 정한다. 표본마다 세므로 몇 개씩 섞어도 결과가 같다 */
export class Duck {
  private heard = 0
  private gain = 1
  next(talk: number): number {
    this.heard = Math.max(talk, this.heard * HOLD)
    const to = this.heard > TALK ? LOW : 1
    this.gain = to + (this.gain - to) * (to < this.gain ? DOWN : UP)
    return this.gain
  }
}

export class Mixer {
  private readonly duck = new Duck()
  private readonly tapes = new Map<string, Tape>()
  /** 다음에 줄 표본의 번호 */
  at: number

  constructor(private voices: readonly Voice[], private hear: Hear, from: number) {
    this.at = sampleOf(from)
  }
  async next(n: number): Promise<{ left: Float32Array<ArrayBuffer>; right: Float32Array<ArrayBuffer> }> {
    type Both = [Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>]
    const out: Both = [new Float32Array(n), new Float32Array(n)]
    /** 말할 때 줄일 것은 따로 섞는다 */
    const low: Both | null = this.voices.some((v) => v.duck) ? [new Float32Array(n), new Float32Array(n)] : null
    const start = this.at
    this.at += n
    await Promise.all(this.voices.map(async (v) => {
      const [a, b] = [sampleOf(v.at), sampleOf(v.at + v.long)]
      const [from, to] = [Math.max(a, start), Math.min(b, start + n)]
      if (to <= from) {
        if (b <= start) this.drop(v.id)
        return
      }
      let tape = this.tapes.get(v.id)
      if (!tape) {
        const skip = (from - a) / RATE
        const s = v.from / SECOND
        tape = new Tape(this.hear(v.source, s + skip, s + v.long / SECOND + 0.1), s, skip)
        this.tapes.set(v.id, tape)
      }
      await tape.mixInto(from - a, to - from, v.duck ? low! : out, from - start, (i) => levelAt(v, ((from - a + i) * SECOND) / RATE))
    }))
    if (low) {
      for (let i = 0; i < n; i++) {
        const g = this.duck.next(Math.max(Math.abs(out[0][i]!), Math.abs(out[1][i]!)))
        out[0][i]! += low[0][i]! * g
        out[1][i]! += low[1][i]! * g
      }
    }
    for (const ch of out) for (let i = 0; i < n; i++) ch[i] = soft(ch[i]!)
    return { left: out[0], right: out[1] }
  }
  private drop(id: string): void {
    this.tapes.get(id)?.stop()
    this.tapes.delete(id)
  }
  stop(): void {
    for (const id of [...this.tapes.keys()]) this.drop(id)
  }
}
