/** 누른 자리에 놓는 것: 글과 번호 */
import { fontOf, type Layer, onInk, RED, type Size } from '../model'
import type { Env, Spec } from './types'
import { trLater } from '../../../../../../../shared/i18n'

const LINE = 1.3
const fontFor = (l: Layer, env: Env): string => `600 ${fontOf(l.size, env.unit)}px ${l.mono ? env.mono : env.font}`
export const text: Spec = {
  label: trLater('글'), form: 'point', ink: RED, inked: true, sized: true, help: trLater('글을 쓸 자리를 누릅니다. 다 쓰면 Esc를 누릅니다.'),
  bounds(l, env) {
    const size = fontOf(l.size, env.unit)
    const lines = (l.text ?? '').split('\n')
    const font = fontFor(l, env)
    const by = size / 5
    return { x: -by, y: -by, w: Math.max(1, ...lines.map((t) => env.width(font, t))) + 2 * by, h: lines.length * size * LINE + 2 * by }
  },
  draw(g, l, env) {
    const size = fontOf(l.size, env.unit)
    g.font = fontFor(l, env)
    g.textBaseline = 'middle'
    g.lineJoin = 'round'
    g.lineWidth = size / 5
    // 어떤 바탕에서도 읽히도록 글자와 반대로 밝은 테두리를 두른다
    g.strokeStyle = onInk(l.ink) === '#ffffff' ? '#ffffff' : '#111113'
    g.fillStyle = l.ink
    for (const [i, t] of (l.text ?? '').split('\n').entries()) {
      const y = (i + 0.5) * size * LINE
      g.strokeText(t, 0, y)
      g.fillText(t, 0, y)
    }
  }
}
const RADIUS = [11, 15, 21]
const radius = (size: Size, unit: number): number => RADIUS[size]! * unit
export const number: Spec = {
  label: trLater('번호'), form: 'point', ink: RED, inked: true, sized: true, help: trLater('누를 때마다 다음 번호가 붙습니다.'),
  bounds(l, { unit }) {
    const r = radius(l.size, unit) * 1.1
    return { x: -r, y: -r, w: 2 * r, h: 2 * r }
  },
  draw(g, l, { unit, font }) {
    const r = radius(l.size, unit)
    g.beginPath()
    g.arc(0, 0, r, 0, Math.PI * 2)
    g.fillStyle = l.ink
    g.fill()
    g.lineWidth = r / 7
    g.strokeStyle = onInk(l.ink)
    g.stroke()
    g.fillStyle = onInk(l.ink)
    // 세 자리 번호도 동그라미 안에 들어간다
    g.font = `700 ${r * (String(l.n).length > 2 ? 0.8 : 1.15)}px ${font}`
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(String(l.n), 0, r * 0.06)
  }
}
