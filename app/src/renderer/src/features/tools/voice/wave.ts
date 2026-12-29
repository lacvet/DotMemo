/** 물결 그리기. 크기는 0에서 255이고 1초에 열 개다 */
import { LEVELS_PER_SECOND } from '../../../../../shared/tools/voice'

/** 막대 사이의 간격과 막대의 폭(점) */
export const PITCH = 4
const BAR = 2.5
/** 조용한 방의 소음(0~70)은 납작하게, 말소리는 크게 보인다 */
const FLOOR = 70
const LEAST = 1.2

/** 막대 n개로 줄인다. 한 칸에 든 것 가운데 가장 큰 것을 쓴다. 짧은 말도 보여야 한다. count: 녹음 길이만큼의 개수 */
export function barsOf(levels: Uint8Array, n: number, count = levels.length): Float32Array {
  const out = new Float32Array(Math.max(0, n))
  for (let i = 0; i < out.length; i++) {
    const from = Math.floor((i * count) / n)
    const to = Math.max(from + 1, Math.floor(((i + 1) * count) / n))
    let most = 0
    for (let k = from; k < to && k < levels.length; k++) if (levels[k]! > most) most = levels[k]!
    out[i] = tallOf(most)
  }
  return out
}
export const tallOf = (level: number): number => Math.max(0, (level - FLOOR) / (255 - FLOOR)) ** 1.15

const shades = new Map<string, string>()
/** 색 변수의 지금 값. 캔버스는 변수를 모른다 */
export function shade(at: Element, name: string): string {
  const key = `${document.documentElement.dataset['theme']} ${name}`
  let c = shades.get(key)
  if (c === undefined) {
    const probe = document.createElement('i')
    probe.style.color = name.startsWith('--') ? `var(${name})` : name
    at.append(probe)
    c = getComputedStyle(probe).color
    probe.remove()
    shades.set(key, c)
  }
  return c
}
export interface Pen {
  g: CanvasRenderingContext2D
  w: number
  h: number
}
/** 화면의 배율에 맞춘 붓. 보이지 않으면 null */
export function penOf(canvas: HTMLCanvasElement): Pen | null {
  const [w, h, k] = [canvas.offsetWidth, canvas.offsetHeight, devicePixelRatio || 1]
  if (!w || !h) return null
  if (canvas.width !== Math.round(w * k) || canvas.height !== Math.round(h * k)) [canvas.width, canvas.height] = [Math.round(w * k), Math.round(h * k)]
  const g = canvas.getContext('2d')!
  g.setTransform(k, 0, 0, k, 0, 0)
  g.clearRect(0, 0, w, h)
  return { g, w, h }
}
export function gem(g: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  g.beginPath()
  g.moveTo(x, y - r)
  g.lineTo(x + r, y)
  g.lineTo(x, y + r)
  g.lineTo(x - r, y)
  g.fill()
}
export function bar(g: CanvasRenderingContext2D, x: number, mid: number, tall: number): void {
  const a = Math.max(LEAST, tall)
  g.beginPath()
  g.roundRect(x, mid - a, BAR, a * 2, BAR / 2)
  g.fill()
}
/** 막대 하나가 나타내는 시간(ms) */
const SPAN = 200
const PER = (SPAN * LEVELS_PER_SECOND) / 1000

/** 녹음하는 중. 오른쪽 끝이 지금이고 왼쪽으로 흐른다. recent: 막 잰 것까지 */
export function drawLive(canvas: HTMLCanvasElement, x: { now: number; recent: readonly number[]; flags: readonly number[]; on: boolean }): void {
  const pen = penOf(canvas)
  if (!pen) return
  const { g, w, h } = pen
  const mid = h / 2
  const total = Math.floor((x.now / 1000) * LEVELS_PER_SECOND)
  const last = Math.floor(total / PER)
  const slip = x.on ? ((x.now % SPAN) / SPAN) * PITCH : 0
  g.fillStyle = shade(canvas.parentElement!, x.on ? '--rec' : '--control')
  for (let i = 0; i * PITCH < w + PITCH; i++) {
    const n = last - i
    if (n < 0) break
    // 뒤에서부터 센다. 앞의 것은 이미 버렸다
    const end = x.recent.length - (total - (n + 1) * PER)
    let most = 0
    for (let k = Math.max(0, end - PER); k < end && k < x.recent.length; k++) most = Math.max(most, x.recent[k]!)
    const at = w - 3 - i * PITCH - slip
    g.globalAlpha = Math.max(0, Math.min(1, at / 46 + 0.06))
    bar(g, at, mid, tallOf(most) * (mid - 5))
  }
  g.fillStyle = shade(canvas.parentElement!, '--text')
  for (const f of x.flags) {
    const at = w - 3 - ((x.now - f) / SPAN) * PITCH
    if (at <= 4) continue
    g.globalAlpha = Math.min(1, at / 46)
    gem(g, at, 5, 4.5)
  }
  g.globalAlpha = 1
}

export interface Whole {
  levels: Uint8Array | null
  now: number
  long: number
  /** 줄을 적은 때. gone: 그 줄은 지금 본문에 없다 */
  lines: readonly { at: number; gone: boolean }[]
  flags: readonly number[]
  /** 판에서 찾은 자리. 있으면 막대를 옅게 하고 줄의 점을 감춘다 */
  spots?: readonly { at: number; near: boolean; pick: boolean }[] | null | undefined
}
const MID = 22
const TALL = 15
let last: { levels: Uint8Array; n: number; count: number; bars: Float32Array } | null = null
/** 다시 들을 때. 처음부터 끝까지 한 줄에 담는다 */
export function drawAll(canvas: HTMLCanvasElement, x: Whole): void {
  const pen = penOf(canvas)
  if (!pen || !x.long) return
  const { g, w, h } = pen
  const box = canvas.parentElement!
  const n = Math.floor(w / PITCH)
  const count = Math.round((x.long / 1000) * LEVELS_PER_SECOND)
  // 세 시간이면 크기가 십만 개다. 폭이 그대로면 다시 줄이지 않는다
  if (x.levels && (last?.levels !== x.levels || last.n !== n || last.count !== count)) last = { levels: x.levels, n, count, bars: barsOf(x.levels, n, count) }
  const [heard, rest] = [shade(box, '--accent'), shade(box, 'color-mix(in srgb, var(--control) 46%, transparent)')]
  const spots = x.spots ?? []
  g.globalAlpha = spots.length ? 0.42 : 1
  for (let i = 0; i < n; i++) {
    g.fillStyle = ((i + 0.5) / n) * x.long <= x.now ? heard : rest
    bar(g, i * PITCH, MID, (x.levels ? last!.bars[i]! : 0) * TALL)
  }
  g.globalAlpha = 1
  const at = (ms: number): number => Math.max(3, Math.min(w - 3, (ms / x.long) * w))
  g.lineWidth = 1
  g.fillStyle = shade(box, '--lines')
  g.strokeStyle = shade(box, '--control')
  for (const l of spots.length ? [] : x.lines) {
    g.beginPath()
    g.arc(at(l.at), h - 3, 2, 0, 7)
    if (l.gone) g.stroke()
    else g.fill()
  }
  g.fillStyle = shade(box, '--rec')
  for (const f of x.flags) gem(g, at(f), 4, 4)
  if (spots.length) drawSpots(g, box, spots, at)
  g.fillStyle = shade(box, '--text')
  g.beginPath()
  g.roundRect(Math.max(0, Math.min(w - 2, (x.now / x.long) * w - 1)), 3, 2, h - 9, 1)
  g.fill()
}
/** 그대로 맞은 곳은 꽉 차고, 비슷한 말은 속이 비고, 고른 곳은 굵고 높다 */
function drawSpots(g: CanvasRenderingContext2D, box: Element, spots: NonNullable<Whole['spots']>, at: (ms: number) => number): void {
  const mark = shade(box, 'color-mix(in srgb, var(--warning) 82%, var(--text))')
  for (const x of spots) {
    const [r, tall] = x.pick ? [2.5, 17] : [2, 12]
    g.beginPath()
    g.roundRect(at(x.at) - r, MID - tall, r * 2, tall * 2, r)
    g.fillStyle = x.near && !x.pick ? shade(box, '--bg-elev') : mark
    g.fill()
    if (x.near && !x.pick) {
      g.strokeStyle = mark
      g.lineWidth = 1.25
      g.stroke()
    }
  }
}
