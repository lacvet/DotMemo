/** 소리를 16kHz로 바꾸고 25~30초 조각으로 자르는 것(계획 8절). 자르는 자리는 잴 때 쓴 것과 같다 */
import { describe, expect, it } from 'vitest'
import { Cutter, loudest, type Piece, QUIET_DB, RATE, Resampler } from '../../../../src/shared/tools/pieces'

/** speech-bench/electron/audio.js의 cuts를 그대로 옮긴 것 */
function measured(wav: Float32Array): [number, number][] {
  const out: [number, number][] = []
  const width = 0.3 * RATE
  let at = 0
  while (wav.length - at > 30 * RATE) {
    const near = wav.subarray(at + 25 * RATE, at + 30 * RATE)
    let best = Infinity
    let cut = near.length
    for (let s = 0; s + width <= near.length; s += RATE / 20) {
      let energy = 0
      for (let i = s; i < s + width; i++) energy += near[i]! * near[i]!
      if (energy <= best) {
        best = energy
        cut = s + width / 2
      }
    }
    out.push([at, at + 25 * RATE + cut])
    at += 25 * RATE + cut
  }
  out.push([at, wav.length])
  return out
}
/** 씨앗이 같으면 같은 소리. 크기가 0.5초마다 달라진다 */
function noise(seconds: number, seed = 7): Float32Array {
  let x = seed
  const rand = (): number => (x = (x * 48_271) % 2_147_483_647) / 2_147_483_647
  let loud = 0
  return Float32Array.from({ length: Math.round(seconds * RATE) }, (_, i) => {
    if (i % (RATE / 2) === 0) loud = rand()
    return (rand() * 2 - 1) * loud
  })
}
const cut = (wav: Float32Array, step: number, from = 0): Piece[] => {
  const cutter = new Cutter(from)
  const out: Piece[] = []
  for (let i = from; i < wav.length; i += step) out.push(...cutter.push(wav.slice(i, i + step)))
  return [...out, ...cutter.end()]
}
const spans = (pieces: Piece[]): [number, number][] => pieces.map((p) => [p.from, p.from + p.pcm.length])

describe('자르기', () => {
  const wav = noise(127.3)
  it.each([RATE, 7777, 5 * 60 * RATE])('%i개씩 넣어도 잰 것과 같은 자리에서 자른다', (step) => {
    const got = cut(wav, step)
    expect(spans(got)).toEqual(measured(wav))
    expect(Float32Array.from(got.flatMap((p) => [...p.pcm]))).toEqual(wav)
  })
  it('어느 조각의 끝에서 이어 해도 그 뒤의 자리가 같다', () => {
    const all = spans(cut(wav, RATE))
    expect(spans(cut(wav, 12_345, all[2]![0]))).toEqual(all.slice(2))
  })
  it('딱 30초는 자르지 않고, 빈 것은 조각이 없다', () => {
    expect(spans(cut(noise(30), RATE))).toEqual([[0, 30 * RATE]])
    expect(new Cutter(0).end()).toEqual([])
  })
})

describe('조용한 조각', () => {
  const tone = (amp: number, seconds: number): Float32Array => Float32Array.from({ length: seconds * RATE }, (_, i) => amp * Math.sin((i * 2 * Math.PI * 440) / RATE))
  it('가장 큰 0.3초의 크기로 본다', () => {
    expect(loudest(new Float32Array(RATE))).toBe(-Infinity)
    expect(loudest(tone(1, 1))).toBeCloseTo(-3, 1)
    expect(QUIET_DB).toBe(-55)
    // 25초가 조용해도 0.5초의 작은 말이 있으면 조용한 조각이 아니다
    const mostly = new Float32Array(25 * RATE)
    mostly.set(tone(0.01, 1).subarray(0, RATE / 2), 10 * RATE)
    expect(loudest(mostly)).toBeGreaterThan(QUIET_DB)
    expect(loudest(tone(0.001, 1))).toBeLessThan(QUIET_DB)
  })
})

describe('16kHz로 바꾸기', () => {
  const sine = (hz: number, rate: number, seconds: number): Float32Array => Float32Array.from({ length: Math.round(seconds * rate) }, (_, i) => Math.sin((i * 2 * Math.PI * hz) / rate))
  const run = (r: Resampler, x: Float32Array, step: number): number[] => {
    const out: number[] = []
    for (let i = 0; i < x.length; i += step) out.push(...r.push(x.subarray(i, i + step)))
    return [...out, ...r.end()]
  }
  it.each([48_000, 44_100])('%iHz의 1kHz는 그대로고, 12kHz는 걸러진다', (rate) => {
    const got = run(new Resampler(rate), sine(1000, rate, 1), 4096)
    expect(Math.abs(got.length - RATE)).toBeLessThanOrEqual(1)
    const want = sine(1000, RATE, 1)
    for (let i = 500; i < RATE - 500; i += 97) expect(got[i]!).toBeCloseTo(want[i]!, 2)
    const high = run(new Resampler(rate), sine(12_000, rate, 1), 4096)
    expect(Math.max(...high.slice(500, -500).map(Math.abs))).toBeLessThan(0.02)
  })
  it('나눠 넣어도, 가운데부터 넣어도 같은 값이다', () => {
    const x = sine(700, 48_000, 3)
    const whole = run(new Resampler(48_000), x, x.length)
    expect(run(new Resampler(48_000), x, 1234)).toEqual(whole)
    // 1초 앞에서 읽고 2초부터 낸다
    const from = 2 * RATE
    const later = run(new Resampler(48_000, 48_000, from), x.subarray(48_000), 5000)
    expect(later).toEqual(whole.slice(from))
  })
  it('16kHz는 손대지 않는다', () => {
    const x = noise(1)
    expect(Float32Array.from(run(new Resampler(RATE), x, 999))).toEqual(x)
  })
})
