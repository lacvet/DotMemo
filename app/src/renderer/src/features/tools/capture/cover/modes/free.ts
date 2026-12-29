/** 손으로 그린 모양대로 고르기. 끌면 그대로 따라 그리고, 누르거나 Enter를 치면 꼭짓점을 하나씩 놓는다 */
import type { Point } from '../../../../../../../shared/tools/capture-modes'
import { areaOf, isClick } from '../../model'
import s from '../cover.module.css'
import { h, set, svg } from '../dom'
import type { Picker, Stage } from '../stage'
import { tr } from '../../../../../../../shared/i18n'

/** 주 프로세스가 받는 수(20,000)보다 적게 멈춘다 */
const MOST = 18_000
/** 처음 놓은 점에 이만큼 가까이 누르면 닫는다. 화면의 점 */
const NEAR = 8
export function free(st: Stage): Picker {
  const { width, height } = st.fit
  const cut = svg('path', { fill: '#000000' })
  const line = svg('path', { class: s['trace']!, 'vector-effect': 'non-scaling-stroke' })
  const glow = svg('path', { class: s['traceEdge']!, 'vector-effect': 'non-scaling-stroke' })
  const board = h('div', { class: s['board']! }, svg('svg', { viewBox: `0 0 ${width} ${height}`, preserveAspectRatio: 'none' },
    svg('mask', { id: 'cut', maskUnits: 'userSpaceOnUse', x: 0, y: 0, width, height }, svg('rect', { width, height, fill: '#ffffff' }), cut),
    svg('rect', { width, height, fill: 'rgb(0 0 0 / 0.45)', mask: 'url(#cut)' }), glow, line))
  st.root.append(board)
  let points: Point[] = []
  /** 누른 자리. 끌었는지 눌렀는지를 가른다 */
  let from: Point | null = null

  const add = (p: Point): void => {
    if (points.length < MOST) points.push(p)
    st.busy(true)
    st.later()
  }
  const near = (a: Point, b: Point): boolean => Math.hypot((a.x - b.x) / st.fit.kx, (a.y - b.y) / st.fit.ky) < NEAR
  const send = (): boolean => {
    const wide = (k: 'x' | 'y'): boolean => new Set(points.map((p) => p[k])).size > 1
    if (points.length < 3 || !wide('x') || !wide('y')) return false
    st.send({ mode: 'free', points })
    return true
  }
  const clear = (): void => {
    points = []
    st.busy(false)
    st.later()
  }
  return {
    help: tr('찍을 모양을 그리세요 · 누르거나 Enter로 꼭짓점을 놓고, 처음 점에서 닫습니다'),
    // 그리는 동안에는 확대경이 모양을 가린다
    get lens() { return !from },
    draw() {
      board.hidden = !points.length
      st.root.dataset['veil'] = points.length ? 'own' : ''
      if (!points.length) return `${st.at.x}, ${st.at.y}`
      const d = `M${[...points, st.at].map((p) => `${p.x} ${p.y}`).join('L')}Z`
      for (const p of [cut, line, glow]) set(p, { d })
      return tr('점 {n}개', { n: points.length })
    },
    down() {
      from = st.at
      if (points.length > 2 && near(st.at, points[0]!)) send()
      else add(st.at)
    },
    move() {
      const last = points.at(-1)
      if (from && last && Math.hypot(st.at.x - last.x, st.at.y - last.y) >= 2) add(st.at)
    },
    up() {
      const click = !from || isClick(areaOf(from, st.at), st.fit) && points.length < 12
      from = null
      // 끌어서 그린 것은 손을 떼면 끝난다. 너무 가늘어 고를 것이 없으면 처음부터 다시 그린다
      if (!click && !send()) clear()
    },
    enter() {
      if (points.length > 2 && near(st.at, points[0]!)) return void send()
      add(st.at)
      st.say(tr('꼭짓점 {n}개. 화살표로 옮겨 Enter로 더 놓고, 처음 자리에서 Enter를 누르면 찍습니다.', { n: points.length }))
    },
    key(e) {
      if (e.key !== 'Backspace' || !points.length) return false
      points.pop()
      if (points.length) st.later()
      else clear()
      return true
    },
    leave: () => board.remove()
  }
}
