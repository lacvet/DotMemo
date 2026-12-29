/** 레이어를 캔버스에 그린다. 화면, 저장할 그림, 목록의 작은 그림이 모두 이 함수를 쓴다 */
import { boundsOf, type Env, type Ink2d, KINDS } from './kinds'
import type { Box, Layer } from './model'

let ruler: OffscreenCanvasRenderingContext2D | null = null
const widths = new Map<string, number>()
/** 글의 폭. 겹침을 볼 때마다 다시 재지 않는다 */
function widthOf(font: string, text: string): number {
  const key = `${font}\n${text}`
  const known = widths.get(key)
  if (known !== undefined) return known
  ruler ??= new OffscreenCanvas(1, 1).getContext('2d')!
  ruler.font = font
  const { width } = ruler.measureText(text)
  if (widths.size > 500) widths.clear()
  widths.set(key, width)
  return width
}
export function envOf(unit: number): Env {
  const css = getComputedStyle(document.documentElement)
  const font = (name: string, spare: string): string => css.getPropertyValue(name).trim() || spare
  return { unit, font: font('--font-ui', 'sans-serif'), mono: font('--font-mono', 'monospace'), width: widthOf }
}

/** 비춘 곳만 남기고 어둡게 한다. 비춘 곳이 서로 겹쳐도 밝게 남는다 */
export function shade(g: Ink2d, holes: readonly Layer[], { x, y, w, h }: Box, unit: number): void {
  g.save()
  for (const l of holes) {
    const path = new Path2D()
    path.rect(x, y, w, h)
    path.roundRect(l.x, l.y, l.w, l.h, Math.min(6 * unit, l.w / 2, l.h / 2))
    g.clip(path, 'evenodd')
  }
  g.fillStyle = '#000000'
  g.globalAlpha = 0.6 * (holes[0]?.opacity ?? 1)
  g.fillRect(x, y, w, h)
  g.restore()
}

/** 레이어 하나를 그 자리를 (0, 0)으로 두고 그린다 */
export function paintLayer(g: Ink2d, l: Layer, env: Env): void {
  const spec = KINDS[l.kind]
  g.save()
  const opacity = l.opacity ?? 1
  if (opacity === 1 || spec.hides) spec.draw(g, l, env)
  else faded(g, l, env, opacity)
  g.restore()
}
/** 테두리와 글자가 겹친 곳이 진해 보이지 않게, 따로 그린 뒤 한 번에 옅게 옮긴다 */
function faded(g: Ink2d, l: Layer, env: Env, opacity: number): void {
  const at = g.getTransform()
  const b = KINDS[l.kind].bounds(l, env)
  const [w, h] = [Math.ceil(b.w * at.a) + 2, Math.ceil(b.h * at.d) + 2]
  // 배율이 0이거나 너무 커서 따로 그릴 수 없으면 겹친 곳이 조금 진해도 바로 그린다
  if (w * h > 50_000_000 || !(w > 0 && h > 0)) {
    g.globalAlpha = opacity
    KINDS[l.kind].draw(g, l, env)
    return
  }
  const [x, y] = [Math.floor(at.e + b.x * at.a) - 1, Math.floor(at.f + b.y * at.d) - 1]
  const side = new OffscreenCanvas(w + 1, h + 1)
  const c = side.getContext('2d')!
  c.setTransform(at.a, 0, 0, at.d, at.e - x, at.f - y)
  KINDS[l.kind].draw(c, l, env)
  g.setTransform(1, 0, 0, 1, 0, 0)
  g.globalAlpha = opacity
  g.drawImage(side, x, y)
}
/** 보이는 레이어를 아래에서 위로 그린다. page는 어둡게 할 그림 전체다 */
export function paint(g: Ink2d, layers: readonly Layer[], page: Box, env: Env): void {
  const shown = layers.filter((l) => !l.hidden)
  const holes = shown.filter((l) => KINDS[l.kind].veil)
  for (const l of shown) {
    if (KINDS[l.kind].veil) {
      if (l === holes[0]) shade(g, holes, page, env.unit)
      continue
    }
    g.save()
    g.translate(l.x, l.y)
    paintLayer(g, l, env)
    g.restore()
  }
}
/** 레이어 하나만 작게 그린다. 바탕은 비어 있다 */
export function thumb(canvas: HTMLCanvasElement, l: Layer, env: Env): void {
  const g = canvas.getContext('2d')!
  g.clearRect(0, 0, canvas.width, canvas.height)
  const b = boundsOf(l, env)
  const k = Math.min(canvas.width / b.w, canvas.height / b.h, 2)
  g.save()
  g.translate((canvas.width - b.w * k) / 2, (canvas.height - b.h * k) / 2)
  g.scale(k, k)
  g.translate(l.x - b.x, l.y - b.y)
  paintLayer(g, l, env)
  g.restore()
}
