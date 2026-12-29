/** 모니터 하나 고르기 */
import s from '../cover.module.css'
import { h } from '../dom'
import type { Picker, Stage } from '../stage'
import { tr } from '../../../../../../../shared/i18n'

export function screen(st: Stage): Picker {
  const edge = h('div', { class: s['edge']! })
  st.root.append(edge)
  const many = st.palette.monitors > 1
  return {
    help: many ? tr('찍을 모니터를 누르세요 · Enter 이 모니터 · A 모니터 모두') : tr('화면을 누르거나 Enter를 치면 찍습니다'),
    lens: false,
    draw() {
      edge.hidden = !st.here
      st.root.dataset['veil'] = st.here ? 'own' : ''
      return ''
    },
    up: () => st.send({ mode: 'screen' }),
    enter: () => st.send({ mode: 'screen' }),
    key(e) {
      if (!many || e.code !== 'KeyA') return false
      st.send({ mode: 'all' })
      return true
    },
    leave: () => edge.remove()
  }
}
