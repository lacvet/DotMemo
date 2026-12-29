/**
 * 받아쓰기에 넣을 소리: 16kHz로 바꾸고, 25~30초 조각으로 자르고, 조용한 조각을 고른다(계획 8절).
 * 소리를 푸는 숨은 창이 쓴다. 어느 조각의 끝에서 다시 시작해도 뒤의 자리와 값이 같아야 이어 한 글이 같다
 */
export const RATE = 16_000
const LONGEST = 30 * RATE
const SHORTEST = 25 * RATE
/** 조용한 곳을 고를 때 보는 길이 */
const WIDTH = 0.3 * RATE
const STEP = RATE / 20
/** 조각에서 가장 큰 곳도 이보다 작으면 엔진에 넣지 않는다(dBFS) */
export const QUIET_DB = -55

export interface Piece {
  /** 녹음의 처음부터 센 표본 번호(16kHz) */
  from: number
  pcm: Float32Array
}

const energy = (x: Float32Array, from: number, to: number): number => {
  let sum = 0
  for (let i = from; i < to; i++) sum += x[i]! * x[i]!
  return sum
}

/** 25~30초 사이에서 가장 조용한 0.3초의 가운데. 같이 조용하면 뒤의 것: 조각이 길수록 말이 덜 끊긴다 */
function cutAt(x: Float32Array): number {
  let best = Infinity
  let at = LONGEST - SHORTEST
  for (let s = 0; s + WIDTH <= LONGEST - SHORTEST; s += STEP) {
    const e = energy(x, SHORTEST + s, SHORTEST + s + WIDTH)
    if (e <= best) {
      best = e
      at = s + WIDTH / 2
    }
  }
  return SHORTEST + at
}

export class Cutter {
  private held = new Float32Array(LONGEST * 2)
  private length = 0

  constructor(private from: number) {}

  /** 30초가 넘게 모일 때마다 한 조각 */
  push(samples: Float32Array): Piece[] {
    if (this.length + samples.length > this.held.length) {
      const more = new Float32Array((this.length + samples.length) * 2)
      more.set(this.held.subarray(0, this.length))
      this.held = more
    }
    this.held.set(samples, this.length)
    this.length += samples.length
    const out: Piece[] = []
    while (this.length > LONGEST) out.push(this.take(cutAt(this.held)))
    return out
  }
  /** 남은 것 */
  end(): Piece[] {
    return this.length ? [this.take(this.length)] : []
  }
  private take(n: number): Piece {
    const piece = { from: this.from, pcm: this.held.slice(0, n) }
    this.held.copyWithin(0, n, this.length)
    this.length -= n
    this.from += n
    return piece
  }
}

/** 조각에서 가장 큰 0.3초의 크기(dBFS) */
export function loudest(pcm: Float32Array): number {
  let most = 0
  for (let s = 0; s < pcm.length; s += WIDTH / 2) {
    const to = Math.min(pcm.length, s + WIDTH)
    most = Math.max(most, energy(pcm, s, to) / (to - s))
  }
  return 10 * Math.log10(most)
}

/** 창 씌운 sinc로 다른 빠르기의 소리를 16kHz로 바꾼다. 낸 n번째는 받은 소리의 n×비율 자리다 */
export class Resampler {
  private readonly ratio: number
  private readonly half: number
  private readonly cut: number
  private held = new Float32Array(0)
  /** held[0]의 번호 */
  private base: number
  private next: number
  private kernel: Float64Array | null = null

  /** start: 처음 넣는 표본의 번호(받는 빠르기). first: 처음 낼 번호(16kHz) */
  constructor(rate: number, start = 0, first = 0) {
    this.ratio = rate / RATE
    this.half = Math.ceil(16 * Math.max(1, this.ratio))
    this.cut = 0.45 / Math.max(1, this.ratio)
    this.base = start
    this.next = Math.max(first, Math.ceil(start / this.ratio))
  }

  push(samples: Float32Array): Float32Array {
    if (this.ratio === 1) {
      const skip = Math.max(0, this.next - this.base)
      this.base += samples.length
      this.next = Math.max(this.next, this.base)
      return samples.slice(skip)
    }
    const joined = new Float32Array(this.held.length + samples.length)
    joined.set(this.held)
    joined.set(samples, this.held.length)
    this.held = joined
    return this.drain(this.base + joined.length - this.half)
  }
  end(): Float32Array {
    return this.ratio === 1 ? new Float32Array(0) : this.drain(this.base + this.held.length)
  }

  /** p가 before보다 앞인 것까지 낸다 */
  private drain(before: number): Float32Array {
    const count = Math.max(0, Math.ceil(before / this.ratio) - this.next)
    const out = new Float32Array(count)
    for (let i = 0; i < count; i++) out[i] = this.at((this.next + i) * this.ratio)
    this.next += count
    // 다음 값에 쓰지 않는 앞부분을 버린다
    const drop = Math.max(0, Math.min(this.held.length, Math.floor(this.next * this.ratio) - this.half - this.base))
    this.held = this.held.slice(drop)
    this.base += drop
    return out
  }

  private weights(p: number, from: number): Float64Array {
    const w = new Float64Array(2 * this.half + 1)
    let sum = 0
    for (let k = 0; k < w.length; k++) {
      const t = p - (from + k)
      if (Math.abs(t) >= this.half) continue
      const x = 2 * this.cut * t * Math.PI
      w[k] = (x ? Math.sin(x) / x : 1) * (0.5 + 0.5 * Math.cos((Math.PI * t) / this.half))
      sum += w[k]!
    }
    return w.map((v) => v / sum)
  }

  private at(p: number): number {
    const from = Math.floor(p) - this.half
    // 48kHz처럼 딱 떨어지는 비율은 같은 무게를 되쓴다
    const w = Number.isInteger(this.ratio) ? (this.kernel ??= this.weights(0, -this.half)) : this.weights(p, from)
    let y = 0
    for (let k = 0; k < w.length; k++) y += (this.held[from + k - this.base] ?? 0) * w[k]!
    return y
  }
}
