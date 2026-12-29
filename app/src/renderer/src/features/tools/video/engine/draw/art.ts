/** 글과 화살표를 투명한 그림으로 그려 둔다. 두 합성기가 같은 그림을 얹으므로 글자가 다르게 보이지 않는다 */
import type { CaptionStyle, Title, TitleStyle } from '../../project/model'
import { known } from '../faces'
import type { Pointer } from '../scene'
import { type Spoken, wordsOf } from '../spoken'
import { dropOf, familyOf, growOf, type Pen, plate, plateOf, rim, tint, weightOf, write } from './letters'
import { speak } from './word'

export type Art = OffscreenCanvas
/** x, y: 프로젝트의 자리 */
export interface Placed {
  art: Art
  x: number
  y: number
}
const RED = '#e5484d'
const NAVY = '#262b44'
const SKY = '#8db0fa'
const PALE = '#c9d2fb'
const KEEP = 48
const MARGIN = 0.06
const LEAD = 1.32

/** 폭에 맞춰 줄을 나눈다. 낱말에서 나누고, 낱말 하나가 넘치면 글자에서 나눈다 */
export function wrap(text: string, most: number, wide: (s: string) => number): string[] {
  const out: string[] = []
  for (const line of text.split('\n')) {
    let now = ''
    for (const word of line.split(/(?<=\s)/)) {
      if (wide((now + word).trimEnd()) <= most) {
        now += word
        continue
      }
      if (now.trim()) out.push(now.trimEnd())
      now = ''
      for (const ch of word) {
        if (now && wide(now + ch) > most) {
          out.push(now)
          now = ''
        }
        now += ch
      }
    }
    out.push(now.trimEnd())
  }
  return out
}

/** 앞에서 n글자만 남긴다. 줄의 수는 그대로다 */
export function typedOf(lines: readonly string[], n: number | null): string[] {
  if (n === null) return [...lines]
  let left = n
  return lines.map((s) => {
    const all = [...s]
    const got = all.slice(0, Math.max(0, left)).join('')
    left -= all.length
    return got
  })
}

export class ArtBox {
  private readonly made = new Map<string, Placed>()
  private readonly ruler = new OffscreenCanvas(1, 1).getContext('2d')!

  constructor(private p: { w: number; h: number }, private family: string) {}

  /** 1920×1080에서 정한 크기를 이 화면에 맞춘다. 세로로 긴 영상에서도 글이 넘치지 않게 짧은 쪽을 따른다 */
  private get unit(): number {
    return Math.min(this.p.w, this.p.h) / 1080
  }
  private font = (weight: number, size: number, style: TitleStyle = {}): string => `${weightOf(style, weight)} ${size}px ${familyOf(style, this.family)}`
  private measure(font: string): (s: string) => number {
    this.ruler.font = font
    return (s) => this.ruler.measureText(s).width
  }
  /** w, h: 프로젝트의 크기 · scale: 캔버스의 점이 프로젝트의 몇 배인지 */
  private paint(key: string, x: number, y: number, w: number, h: number, scale: number, draw: (g: Pen) => void): Placed {
    const old = this.made.get(key)
    if (old) {
      this.made.delete(key)
      this.made.set(key, old)
      return old
    }
    const art = new OffscreenCanvas(Math.max(1, Math.ceil(w * scale)), Math.max(1, Math.ceil(h * scale)))
    const g = art.getContext('2d')!
    g.scale(scale, scale)
    g.textBaseline = 'middle'
    draw(g)
    const placed = { art, x, y }
    this.made.set(key, placed)
    if (this.made.size > KEEP) this.made.delete(this.made.keys().next().value!)
    return placed
  }
  /** typed: 지금까지 나온 글자 수 · word: 말하는 낱말. 꾸미지 않은 자막(style이 비고 word가 null)은 5.18.0과 한 점도 다르지 않아야 한다 */
  caption(text: string, scale: number, given: CaptionStyle = {}, typed: number | null = null, word: Spoken | null = null): Placed {
    const style = known(given)
    const by = style.size ?? 1
    const u = this.unit * by
    const size = 46 * u * growOf(style)
    const font = this.font(600, size, style)
    const wide = this.measure(font)
    const band = style.back === 'band'
    const lines = wrap(text.trim(), this.p.w * (1 - MARGIN * 2) - 64 * u, wide)
    const w = band ? this.p.w : Math.max(...lines.map(wide)) + 64 * u
    const h = lines.length * size * LEAD + 26 * u
    const edge = 60 * this.unit
    const y = style.place === 'top' ? edge : style.place === 'middle' ? (this.p.h - h) / 2 : this.p.h - edge - h
    const key = `c${scale}|${typed}|${keyOf(style)}|${word ? [word.style.how, word.style.color, word.at, word.k, !!word.calm].join() : ''}|${text}`
    const said = typedOf(lines, typed)
    const placed = this.paint(key, (this.p.w - w) / 2, y, w, h, scale, (g) => {
      if (!style.back || band) plate(g, 0, 0, w, h, band ? 0 : 14 * u, plateOf(style))
      if (!style.back) rim(g, w, h, 14 * u, style, u)
      g.font = font
      g.fillStyle = style.color ?? '#fff'
      const drop = dropOf(g, style)
      const middle = (line: number): number => 13 * u + size * LEAD * (line + 0.5)
      if (word) {
        speak(g, { lines, said, words: wordsOf(text), width: w, middle, drop, size, u, scale }, style, word)
        return
      }
      g.textAlign = typed === null ? 'center' : 'left'
      for (const [i, s] of said.entries()) {
        // 글자가 나올 때마다 가운데가 밀리지 않게, 다 나온 줄의 왼쪽 끝에서 쓴다
        const x = typed === null ? w / 2 : (w - g.measureText(lines[i]!).width) / 2
        write(g, s, x, middle(i) + drop, size, style, scale)
      }
    })
    // 글자가 나오거나 낱말을 옮겨 가는 동안의 그림은 다시 쓸 일이 드물다
    if (typed !== null || (word && word.k < 1)) this.made.delete(key)
    return placed
  }
  /** typed: 지금까지 나온 글자 수. 줄과 상자는 다 나온 글에 맞춰 두어 움직이지 않는다 */
  words(c: Title, scale: number, typed: number | null = null, given: TitleStyle = {}): Placed {
    const style = known(given)
    const { key, placed } = c.kind === 'end' ? this.ending(c, scale, typed, style) : this.title(c, scale, typed, style)
    // 글자가 나오는 동안의 그림은 다시 쓸 일이 없다
    if (typed !== null) this.made.delete(key)
    return placed
  }
  private title(c: Title, scale: number, typed: number | null, style: TitleStyle): { key: string; placed: Placed } {
    const u = this.unit
    const [size, small] = [72 * u * growOf(style), 34 * u * growOf(style)]
    const [font, sub] = [this.font(700, size, style), this.font(600, small, style)]
    const most = this.p.w - 300 * u
    const lines = wrap(c.text.trim() || ' ', most, this.measure(font))
    const notes = c.note?.trim() ? wrap(c.note.trim(), most, this.measure(sub)) : []
    const w = Math.max(...lines.map(this.measure(font)), ...notes.map(this.measure(sub))) + 150 * u
    const h = lines.length * size * LEAD + notes.length * small * LEAD + 54 * u
    const key = `t${scale}|${typed}|${keyOf(style)}|${c.text}|${c.note ?? ''}`
    const said = typedOf([...lines, ...notes], typed)
    return { key, placed: this.paint(key, 110 * u, this.p.h - 200 * u - h, w, h, scale, (g) => {
      plate(g, 0, 0, w, h, 20 * u, style.under ?? NAVY)
      rim(g, w, h, 20 * u, style, u)
      g.save()
      g.translate(58 * u, 27 * u + size * LEAD / 2)
      g.rotate(Math.PI / 4)
      plate(g, -15 * u, -15 * u, 30 * u, 30 * u, 6 * u, SKY)
      g.restore()
      let y = 27 * u
      const say = (all: readonly string[], f: string, px: number, color: string): void => {
        g.font = f
        g.fillStyle = color
        const drop = dropOf(g, style)
        for (const s of all) {
          g.fillText(s, 102 * u, y + (px * LEAD) / 2 + drop)
          y += px * LEAD
        }
      }
      say(said.slice(0, lines.length), font, size, style.color ?? '#fff')
      say(said.slice(lines.length), sub, small, noteOf(style))
    }) }
  }
  private ending(c: Title, scale: number, typed: number | null, style: TitleStyle): { key: string; placed: Placed } {
    const u = this.unit
    const [size, small] = [92 * u * growOf(style), 38 * u * growOf(style)]
    const [font, sub] = [this.font(700, size, style), this.font(600, small, style)]
    const w = this.p.w * (1 - MARGIN * 2)
    const lines = wrap(c.text.trim() || ' ', w, this.measure(font))
    const notes = c.note?.trim() ? wrap(c.note.trim(), w, this.measure(sub)) : []
    const h = lines.length * size * LEAD + (notes.length ? 24 * u + notes.length * small * LEAD : 0)
    const key = `e${scale}|${typed}|${keyOf(style)}|${c.text}|${c.note ?? ''}`
    const said = typedOf([...lines, ...notes], typed)
    return { key, placed: this.paint(key, (this.p.w - w) / 2, (this.p.h - h) / 2, w, h, scale, (g) => {
      let y = 0
      for (const [i, full] of [...lines, ...notes].entries()) {
        const [f, px, color] = i < lines.length ? [font, size, style.color ?? '#fff'] : [sub, small, noteOf(style)]
        if (i === lines.length) y += 24 * u
        g.font = f
        g.fillStyle = color
        // 다 나온 줄의 왼쪽 끝에 맞춘다. 글자가 나올 때마다 가운데가 밀리지 않는다
        g.fillText(said[i]!, (w - g.measureText(full).width) / 2, y + (px * LEAD) / 2 + dropOf(g, style))
        y += px * LEAD
      }
    }) }
  }
  /** 다 뻗은 화살표만 기억해 둔다 */
  arrow({ clip: c, grow }: Pointer, scale: number): Placed {
    const u = this.unit
    const size = 38 * u
    const font = this.font(600, size)
    const wide = this.measure(font)
    const text = c.text.trim()
    const lines = text ? wrap(text, 620 * u, wide) : []
    const label = { w: lines.length ? Math.max(...lines.map(wide)) + 56 * u : 0, h: lines.length ? lines.length * size * LEAD + 24 * u : 0 }
    const [dx, dy] = [c.x - c.tailX, c.y - c.tailY]
    // 글은 꼬리의 바깥쪽에 둔다. 화살표가 글을 가로지르지 않는다
    const flat = Math.abs(dx) > Math.abs(dy) * 1.6
    const lx = clamp(flat ? c.tailX - (dx > 0 ? label.w : 0) : c.tailX - label.w / 2, 12 * u, this.p.w - label.w - 12 * u)
    const ly = clamp(flat ? c.tailY - label.h / 2 : c.tailY - (dy > 0 ? label.h : 0), 12 * u, this.p.h - label.h - 12 * u)
    const edge = 44 * u
    const x = Math.min(c.x, c.tailX, lx) - edge
    const y = Math.min(c.y, c.tailY, ly) - edge
    const w = Math.max(c.x, c.tailX, lx + label.w) + edge - x
    const h = Math.max(c.y, c.tailY, ly + label.h) + edge - y
    const draw = (g: Pen): void => {
      g.translate(-x, -y)
      const far = Math.hypot(dx, dy)
      const [tx, ty] = [c.tailX + dx * grow, c.tailY + dy * grow]
      g.strokeStyle = RED
      g.fillStyle = RED
      g.lineWidth = 12 * u
      g.lineCap = 'round'
      if (far > 1) {
        // 줄은 촉의 뒤에서 그친다. 끝까지 그으면 둥근 끝이 촉 밖으로 나온다
        const stop = Math.max(0, far * grow - 22 * u) / far
        g.beginPath()
        g.moveTo(c.tailX, c.tailY)
        g.lineTo(c.tailX + dx * stop, c.tailY + dy * stop)
        g.stroke()
        g.save()
        g.translate(tx, ty)
        g.rotate(Math.atan2(dy, dx))
        g.beginPath()
        g.moveTo(4 * u, 0)
        g.lineTo(-40 * u, -25 * u)
        g.lineTo(-40 * u, 25 * u)
        g.closePath()
        g.fill()
        g.restore()
      }
      if (!lines.length) return
      plate(g, lx, ly, label.w, label.h, 14 * u, RED)
      g.font = font
      g.fillStyle = '#fff'
      for (const [i, s] of lines.entries()) g.fillText(s, lx + 28 * u, ly + 12 * u + size * LEAD * (i + 0.5))
    }
    const key = `a${scale}|${c.x},${c.y},${c.tailX},${c.tailY}|${text}|${grow}`
    const placed = this.paint(key, x, y, w, h, scale, draw)
    if (grow < 1) this.made.delete(key)
    return placed
  }
}
const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v))
const keyOf = (s: CaptionStyle): string => [s.face, s.local, s.weight, s.color, s.under, s.size, s.back, s.place].join()
/** 제목 아래의 작은 글. 글자색을 정했으면 그 색을 조금 옅게 쓴다 */
const noteOf = (s: TitleStyle): string => (s.color ? tint(s.color, 0.8) : PALE)
