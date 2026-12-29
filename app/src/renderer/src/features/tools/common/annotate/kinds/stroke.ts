/** 펜과 형광펜. 지난 점을 perfect-freehand가 매끄러운 모양으로 바꾼다 */
import { getStroke } from 'perfect-freehand'
import { type Layer, RED, YELLOW } from '../model'
import { around, type Env, type Ink2d, type Spec } from './types'
import { trLater } from '../../../../../../../shared/i18n'

const PEN = [3, 5, 9]
const MARKER = [14, 22, 34]
export const widthOf = (l: Pick<Layer, 'kind' | 'size'>, unit: number): number => (l.kind === 'marker' ? MARKER : PEN)[l.size]! * unit

export const pairs = (flat: readonly number[]): [number, number][] => Array.from({ length: flat.length >> 1 }, (_, i) => [flat[i * 2]!, flat[i * 2 + 1]!])
/** 레이어는 바뀌지 않으므로 한 번 만든 모양을 다시 쓴다 */
const made = new WeakMap<Layer, { unit: number; path: Path2D }>()
function pathOf(l: Layer, unit: number): Path2D {
  const old = made.get(l)
  if (old?.unit === unit) return old.path
  const marker = l.kind === 'marker'
  const edge = getStroke(pairs(l.points ?? [0, 0]), {
    size: widthOf(l, unit), thinning: marker || l.even ? 0 : 0.45, smoothing: 0.5, streamline: l.even ? 0 : 0.45,
    simulatePressure: !marker && !l.even, last: true,
    ...(marker && { start: { cap: false }, end: { cap: false } })
  })
  const path = new Path2D()
  for (const [i, [x, y]] of edge.entries()) {
    const [nx, ny] = edge[(i + 1) % edge.length]!
    if (i) path.quadraticCurveTo(x!, y!, (x! + nx!) / 2, (y! + ny!) / 2)
    else path.moveTo((x! + nx!) / 2, (y! + ny!) / 2)
  }
  path.closePath()
  made.set(l, { unit, path })
  return path
}
const spec = {
  form: 'stroke', inked: true, sized: true,
  bounds: (l: Layer, { unit }: Env) => around(l.w, l.h, widthOf(l, unit)),
  hit(g: Ink2d, l: Layer, { unit }: Env, slack: number) {
    g.lineWidth = widthOf(l, unit) + slack
    g.lineJoin = g.lineCap = 'round'
    g.beginPath()
    const all = pairs(l.points ?? [0, 0])
    for (const [x, y] of all) g.lineTo(x, y)
    // 한 점만 찍은 것도 집을 수 있어야 한다
    if (all.length === 1) g.lineTo(all[0]![0] + 0.1, all[0]![1])
    g.stroke()
  }
} as const
export const pen: Spec = {
  ...spec, label: trLater('펜'), ink: RED, help: trLater('끌어서 긋습니다. Shift를 누르면 곧은 선이 됩니다.'),
  draw(g, l, { unit }) {
    g.fillStyle = l.ink
    g.fill(pathOf(l, unit))
  }
}
export const marker: Spec = {
  ...spec, label: trLater('형광펜'), ink: YELLOW, help: trLater('강조할 글 위를 끕니다. Shift를 누르거나 눈금자를 대면 곧게 그어집니다.'),
  draw(g, l, { unit }) {
    g.fillStyle = l.ink
    // 아래의 글자가 비친다. 어두운 화면에서도 보이도록 섞지 않고 옅게 칠한다
    g.globalAlpha *= 0.4
    g.fill(pathOf(l, unit))
  }
}
