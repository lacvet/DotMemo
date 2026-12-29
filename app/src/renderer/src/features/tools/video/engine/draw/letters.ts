/** 글씨체와 글의 바탕. 두 합성기가 얹는 그림을 여기서 한 번 그리므로 어디에서나 같은 모양이다 */
import type { CaptionStyle, Face, TitleStyle } from '../../project/model'

export type Pen = OffscreenCanvasRenderingContext2D
/** 앱에 든 글씨체의 이름과, 같은 크기로 보이게 곱할 배율 */
export const FACE: Record<Face, { family: string; grow: number }> = {
  round: { family: 'Jua', grow: 1.04 },
  heavy: { family: 'Black Han Sans', grow: 1.06 },
  hand: { family: 'Gamja Flower', grow: 1.2 },
  serif: { family: 'Gowun Batang', grow: 1.02 }
}
const quoted = (name: string): string => `"${name.replace(/["\\]/g, '')}"`
/** 이 이름들에 없는 글자는 family로 이어진다. 그 글꼴이 없는 PC에서도 마찬가지다 */
export function familyOf(style: TitleStyle, family: string): string {
  const own = style.local ?? (style.face && FACE[style.face].family)
  return own ? `${quoted(own)}, ${family}` : family
}
export const growOf = (style: TitleStyle): number => (style.face && !style.local ? FACE[style.face].grow : 1)
/** base: 정하지 않았을 때의 굵기 */
export const weightOf = (style: TitleStyle, base: number): number => (style.weight === 'light' ? 400 : style.weight === 'bold' ? 700 : base)
/** 글씨체마다 글자가 앉는 높이가 다르다. 한글의 가운데가 줄의 가운데에 오게 내릴 거리. 고딕은 5.18.0과 같게 0이다 */
export function dropOf(g: Pen, style: TitleStyle): number {
  if (!style.face && !style.local) return 0
  const m = g.measureText('가')
  return (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2
}
/** 색을 정하지 않은 바탕은 뒤가 조금 비친다. 정한 색은 고른 색에 가깝게 보이도록 덜 비친다 */
const PLATE = 'rgb(12 12 24 / .78)'
const DARK = '#0c0c18'
export const tint = (color: string, alpha: number): string => `rgb(${[1, 3, 5].map((i) => Number.parseInt(color.slice(i, i + 2), 16)).join(' ')} / ${alpha})`
export const plateOf = (style: CaptionStyle): string => (style.under ? tint(style.under, 0.92) : PLATE)
const isPale = (color: string): boolean => [1, 3, 5].reduce((sum, i, k) => sum + Number.parseInt(color.slice(i, i + 2), 16) * [0.3, 0.59, 0.11][k]!, 0) > 190
/** 밝은 판은 흰 화면에 묻힌다. 안쪽에 옅은 테두리를 그어 끝을 보인다 */
export function rim(g: Pen, w: number, h: number, r: number, style: CaptionStyle, u: number): void {
  if (!style.under || !isPale(style.under)) return
  g.beginPath()
  g.roundRect(u, u, w - 2 * u, h - 2 * u, Math.max(0, r - u))
  g.lineWidth = 2 * u
  g.strokeStyle = 'rgb(12 12 24 / .22)'
  g.stroke()
}

export function plate(g: Pen, x: number, y: number, w: number, h: number, r: number, color: string): void {
  g.beginPath()
  g.roundRect(x, y, w, h, r)
  g.fillStyle = color
  g.fill()
}
/** 바탕에 맞춰 한 줄을 쓴다. scale: 그림자의 번짐은 캔버스의 배율을 따르지 않아 따로 곱한다 */
export function write(g: Pen, s: string, x: number, y: number, size: number, style: CaptionStyle, scale: number): void {
  if (!s) return
  const under = style.under ?? DARK
  if (style.back === 'outline') {
    g.lineJoin = 'round'
    g.lineWidth = size * 0.2
    g.strokeStyle = under
    g.strokeText(s, x, y)
  }
  if (style.back === 'shadow') {
    // 흰 화면에서도 읽히게, 좁고 짙은 것 위에 넓고 옅은 것을 겹친다
    g.save()
    g.lineJoin = 'round'
    g.lineWidth = size * 0.09
    g.strokeStyle = tint(under, 0.55)
    g.shadowColor = under
    for (const [blur, down] of [[0.34, 0.07], [0.12, 0.04]] as const) {
      g.shadowBlur = size * blur * scale
      g.shadowOffsetY = size * down * scale
      g.strokeText(s, x, y)
    }
    g.restore()
  }
  g.fillText(s, x, y)
}
