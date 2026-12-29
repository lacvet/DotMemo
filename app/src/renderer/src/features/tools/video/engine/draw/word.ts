/** 자막에서 말하는 낱말을 드러낸다. 줄을 나눈 자리와 낱말의 자리는 강조하지 않은 자막과 같다 */
import type { CaptionStyle } from '../../project/model'
import { WORD_COLORS } from '../../project/presets'
import type { Spoken } from '../spoken'
import { type Pen, plate, write } from './letters'

/** 한 낱말이 폭을 넘쳐 두 줄에 걸치면 조각이 둘이다 */
export interface Piece {
  word: number
  line: number
  /** 줄의 몇 번째 글자부터인지 */
  from: number
  text: string
}
export function piecesOf(lines: readonly string[], words: readonly string[]): Piece[] {
  const out: Piece[] = []
  let word = 0
  let left = words[0]?.length ?? 0
  for (const [line, s] of lines.entries()) {
    for (const m of s.matchAll(/\S+/g)) {
      out.push({ word, line, from: m.index, text: m[0] })
      left -= m[0].length
      if (left <= 0) left = words[++word]?.length ?? 0
    }
  }
  return out
}

type Rgb = readonly [number, number, number]
const rgb = (hex: string): Rgb => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16)) as unknown as Rgb
const light = ([r, g, b]: Rgb): number => r * 0.3 + g * 0.59 + b * 0.11
const css = (c: Rgb, alpha = 1): string => `rgb(${c.join(' ')} / ${alpha})`
const mix = (a: Rgb, b: Rgb, k: number): Rgb => a.map((x, i) => Math.round(x + (b[i]! - x) * k)) as unknown as Rgb
const WHITE: Rgb = [255, 255, 255]
const INK: Rgb = [20, 22, 42]
/** 글자색과 이만큼도 다르지 않으면 드러나지 않는다 */
const ALIKE = 70
/** 말하는 낱말의 색. 글자가 짙으면 바탕이 밝은 것이라 같은 갈래의 짙은 색을 쓰고, 글자색과 비슷하면 흰색이나 먹색을 쓴다 */
export function inkOf(style: CaptionStyle, color: string = WORD_COLORS[0]!.value): Rgb {
  const base = rgb(style.color ?? '#ffffff')
  const dark = light(base) < 128
  const hot = rgb(dark ? (WORD_COLORS.find((x) => x.value === color)?.deep ?? color) : color)
  return Math.hypot(...hot.map((x, i) => x - base[i]!)) > ALIKE ? hot : dark ? INK : WHITE
}

/** 아직 말하지 않은 낱말이 비치는 정도 */
const UNSAID = 0.72
/** 커지는 정도와, 한쪽으로 넘칠 수 있는 폭(자막의 단위). 판의 안쪽 여백보다 작아 판을 넘지 않는다 */
const GROW = 0.12
const SPILL = 20
/** 낱말의 판이 글자보다 넓은 만큼과, 이웃이 더 비켜서는 만큼(글자 크기의 배) */
const PAD = 0.16
const ROOM = 0.08
const lerp = (a: number, b: number, k: number): number => a + (b - a) * k

interface Room {
  lines: readonly string[]
  /** 지금까지 나온 글. 한 글자씩 나오는 동안 lines보다 짧다 */
  said: readonly string[]
  words: readonly string[]
  width: number
  /** 줄의 가운데 높이. 글자는 drop만큼 내려 앉는다 */
  middle(line: number): number
  drop: number
  size: number
  /** 자막의 단위 */
  u: number
  scale: number
}
/** 자막의 글을 낱말마다 쓴다. 글꼴은 정해 두고 부른다 */
export function speak(g: Pen, r: Room, style: CaptionStyle, { style: { how, color }, at, k, calm }: Spoken): void {
  const base = rgb(style.color ?? '#ffffff')
  const hot = inkOf(style, color)
  const wide = (s: string): number => g.measureText(s).width
  const lit = (word: number): number => (word === at ? k : how === 'sofar' ? (word < at ? 1 : 0) : word === at - 1 ? 1 - k : 0)
  const seen = piecesOf(r.lines, r.words).map((p) => {
    const line = r.lines[p.line]!
    const [w, on] = [wide(p.text), lit(p.word)]
    // 한쪽으로 넘치는 폭. 움직임 줄이기에서는 아무것도 자리를 옮기지 않는다
    const spill = calm ? 0 : how === 'grow' ? Math.min((w * GROW) / 2, SPILL * r.u) * on : how === 'plate' ? ROOM * r.size * on : 0
    return { ...p, x: (r.width - wide(line)) / 2 + wide(line.slice(0, p.from)), w, y: r.middle(p.line), lit: on, spill, said: r.said[p.line]!.slice(p.from, p.from + p.text.length) }
  })
  // 넘친 만큼 같은 줄의 이웃이 비켜선다
  const all = seen.map((p) => ({ ...p, x: seen.reduce((x, o) => (o.line !== p.line || o === p ? x : x + (o.from < p.from ? o.spill : -o.spill)), p.x) }))
  g.textAlign = 'left'
  // 말하는 낱말을 나중에 써서 이웃의 윤곽선이나 그림자에 덮이지 않게 한다
  for (const p of all.toSorted((a, b) => a.lit - b.lit)) {
    g.fillStyle = how === 'plate' ? css(base) : css(mix(base, hot, p.lit), how === 'sofar' ? lerp(UNSAID, 1, p.lit) : 1)
    if (how !== 'grow' || !p.spill) {
      write(g, p.said, p.x, p.y + r.drop, r.size, style, r.scale)
      continue
    }
    const by = 1 + (p.spill * 2) / p.w
    g.save()
    g.translate(p.x + p.w / 2, p.y + r.drop)
    g.scale(by, by)
    write(g, p.said, -p.w / 2, 0, r.size, style, r.scale)
    g.restore()
  }
  if (how !== 'plate') return
  const ink = css(light(hot) > 150 ? INK : WHITE)
  /** 쓴 글 위에 판을 놓고, 판에 든 글자만 판에 맞는 색으로 다시 쓴다. 판이 미끄러지는 동안에도 글자가 바탕에 묻히지 않는다 */
  const panel = (x: number, w: number, line: number, alpha: number): void => {
    const y = r.middle(line)
    g.save()
    g.globalAlpha = alpha
    plate(g, x - r.size * PAD, y - r.size * 0.59, w + r.size * PAD * 2, r.size * 1.18, r.size * 0.24, css(hot))
    g.clip()
    g.fillStyle = ink
    for (const p of all) if (p.line === line) g.fillText(p.said, p.x, y + r.drop)
    g.restore()
  }
  const [old, now] = [all.findLast((p) => p.word === at - 1), all.find((p) => p.word === at)]
  // 같은 줄의 다음 낱말로는 판이 미끄러져 가고, 다음 줄로는 앞의 것이 옅어지며 새로 나타난다
  if (!calm && k < 1 && old && now && old.line === now.line) panel(lerp(old.x, now.x, k), lerp(old.w, now.w, k), now.line, 1)
  else for (const p of all) if (p.lit > 0) panel(p.x, p.w, p.line, p.lit)
}
