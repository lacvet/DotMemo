/** 끌어서 고르기. 크기를 정했으면 그 상자를 옮겨 놓고, 비율을 정했으면 비율을 지키며 끈다 */
import type { Area, Choice, Frame, Point } from '../../../../../../../shared/tools/capture-modes'
import { areaOf, boxAt, isClick, ratioArea, toView } from '../../model'
import s from '../cover.module.css'
import { h } from '../dom'
import type { Picker, Stage } from '../stage'
import { tr } from '../../../../../../../shared/i18n'

interface Way {
  help: string
  frame(): Frame
  choice(area: Area): Choice
  /** Space를 눌렀을 때 */
  whole: Choice | null
}
export const region = (st: Stage): Picker => pickArea(st, {
  help: tr('찍을 곳을 끌어서 고르세요 · Space 이 화면 전체'), frame: () => st.palette.frame, choice: (area) => ({ mode: 'region', area }), whole: { mode: 'screen' }
})
/** 네모 하나를 고르는 방식이 함께 쓴다 */
export function pickArea(st: Stage, way: Way): Picker {
  const hole = h('div', { class: s['hole']! })
  st.root.append(hole)
  /** 고르기를 시작한 자리 */
  let from: Point | null = null
  const fixed = (): boolean => way.frame().type === 'size'
  const area = (): Area | null => {
    const f = way.frame()
    if (f.type === 'size') return st.here ? boxAt(st.at, f, st.fit) : null
    return from && (f.type === 'ratio' ? ratioArea(from, st.at, f, st.fit) : areaOf(from, st.at))
  }
  const begin = (p: Point | null): void => {
    from = p
    st.busy(!!p)
    st.later()
  }
  const send = (a: Area | null): boolean => {
    if (!a?.w || !a.h) return false
    st.send(way.choice(a))
    return true
  }
  return {
    help: way.help,
    lens: true,
    draw() {
      const a = area()
      hole.hidden = !a
      st.root.dataset['veil'] = a ? 'own' : ''
      if (!a) return `${st.at.x}, ${st.at.y}`
      const o = toView(a, st.fit)
      Object.assign(hole.style, { left: `${o.x}px`, top: `${o.y}px`, width: `${a.w / st.fit.kx}px`, height: `${a.h / st.fit.ky}px` })
      return `${a.w} × ${a.h}`
    },
    down() { if (!fixed()) begin(st.at) },
    up() {
      const a = area()
      if (!fixed() && (!a || isClick(a, st.fit))) begin(null)
      else if (!send(a)) begin(null)
    },
    enter() {
      if (fixed() || from) send(area())
      else {
        begin(st.at)
        st.say(tr('시작한 자리를 정했습니다. 화살표로 끝을 옮기고 Enter를 누르세요.'))
      }
    },
    key(e) {
      if (e.code !== 'Space' || !way.whole) return false
      st.send(way.whole)
      return true
    },
    leave: () => hole.remove()
  }
}
