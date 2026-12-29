/** 두 점을 잇는 것: 화살표, 선, 치수선 */
import { fontOf, type Layer, lineOf, onInk, RED } from '../model'
import { around, type Env, type Ink2d, type Spec } from './types'
import { trLater } from '../../../../../../../shared/i18n'

function stroke(g: Ink2d, l: Layer, width: number, from = 0, to = 1): void {
  g.strokeStyle = l.ink
  g.lineWidth = width
  g.lineCap = 'round'
  g.beginPath()
  g.moveTo(l.w * from, l.h * from)
  g.lineTo(l.w * to, l.h * to)
  g.stroke()
}
const HELP = trLater('끌어서 긋습니다. Shift를 누르면 45도씩 맞춥니다.')
const spec = {
  form: 'ends', ink: RED, inked: true, sized: true,
  bounds: (l: Layer, { unit }: Env) => around(l.w, l.h, lineOf(l.size, unit) * 2.5),
  hit(g: Ink2d, l: Layer, { unit }: Env, slack: number) {
    g.lineWidth = lineOf(l.size, unit) + slack
    g.lineCap = 'round'
    g.beginPath()
    g.moveTo(0, 0)
    g.lineTo(l.w, l.h)
    g.stroke()
  }
} as const
export const line: Spec = { ...spec, label: trLater('선'), help: HELP, draw: (g, l, { unit }) => stroke(g, l, lineOf(l.size, unit)) }
export const arrow: Spec = {
  ...spec, label: trLater('화살표'), help: HELP,
  draw(g, l, { unit }) {
    const width = lineOf(l.size, unit)
    const long = Math.hypot(l.w, l.h)
    // 짧은 화살표는 머리도 줄인다
    const head = Math.min(width * 4, long)
    stroke(g, l, width, 0, Math.max(0, 1 - (head * 0.7) / Math.max(long, 0.01)))
    g.save()
    g.translate(l.w, l.h)
    g.rotate(Math.atan2(l.h, l.w))
    g.fillStyle = l.ink
    g.beginPath()
    g.moveTo(width / 2, 0)
    g.lineTo(-head, -head * 0.55)
    g.lineTo(-head * 0.75, 0)
    g.lineTo(-head, head * 0.55)
    g.closePath()
    g.fill()
    g.restore()
  }
}

/** 두 점 사이의 길이. 찍은 그림의 점으로 센다 */
export const lengthOf = (l: Pick<Layer, 'w' | 'h'>): string => `${Math.round(Math.hypot(l.w, l.h))} px`
const tag = (l: Layer, env: Env): { font: string; w: number; h: number } => {
  const size = fontOf(l.size, env.unit) * 0.72
  const font = `600 ${size}px ${env.font}`
  return { font, w: env.width(font, lengthOf(l)) + size * 0.9, h: size * 1.6 }
}
export const measure: Spec = {
  ...spec, label: trLater('치수선'), help: trLater('두 점 사이를 끌면 길이가 그림의 점(px)으로 적힙니다. Shift를 누르면 45도씩 맞춥니다.'),
  bounds(l, env) {
    const t = tag(l, env)
    return around(l.w, l.h, Math.max(t.w, t.h) / 2 + lineOf(l.size, env.unit) * 4)
  },
  draw(g, l, env) {
    const width = lineOf(l.size, env.unit) * 0.75
    stroke(g, l, width)
    const long = Math.hypot(l.w, l.h) || 1
    const tick = width * 3.5
    const [nx, ny] = [(-l.h / long) * tick, (l.w / long) * tick]
    g.beginPath()
    for (const [x, y] of [[0, 0], [l.w, l.h]] as const) {
      g.moveTo(x - nx, y - ny)
      g.lineTo(x + nx, y + ny)
    }
    g.stroke()
    const t = tag(l, env)
    g.fillStyle = l.ink
    g.beginPath()
    g.roundRect(l.w / 2 - t.w / 2, l.h / 2 - t.h / 2, t.w, t.h, t.h / 4)
    g.fill()
    g.fillStyle = onInk(l.ink)
    g.font = t.font
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(lengthOf(l), l.w / 2, l.h / 2)
  }
}
