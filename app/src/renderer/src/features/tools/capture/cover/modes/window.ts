/** 창 고르기. 목록은 열 때와 새로 고칠 때만 읽는다. 고른 창은 작은 창이 읽는다 */
import { api } from '../../../../../lib/api'
import type { WindowItem } from '../../../../../../../shared/tools/capture'
import s from '../cover.module.css'
import { h } from '../dom'
import { icon } from '../icons'
import type { Picker, Stage } from '../stage'
import { tr } from '../../../../../../../shared/i18n'

export function window(st: Stage): Picker {
  const grid = h('div', { class: s['windows']!, 'aria-label': tr('찍을 창'), role: 'group' })
  const again = h('button', { type: 'button', class: s['plain']! }, icon('again', 16), tr('새로 고침'))
  const card = h('section', { class: s['card']!, 'data-ui': true }, h('header', {}, h('h2', {}, tr('찍을 창')), again), grid)
  let gone = false
  const focus = (): void => grid.querySelector('button')?.focus()

  const show = (list: readonly WindowItem[]): void => {
    if (gone) return
    grid.setAttribute('aria-busy', 'false')
    const none = h('p', {}, tr('찍을 창이 없습니다. 최소화한 창은 나오지 않습니다.'))
    grid.replaceChildren(...list.length ? list.map((w) => {
      const b = h('button', { type: 'button', title: w.name }, h('img', { src: w.picture, alt: '' }),
        h('span', {}, w.icon ? h('img', { src: w.icon, alt: '' }) : null, h('b', { class: 'truncate' }, w.name)))
      b.addEventListener('click', () => st.send({ mode: 'window', id: w.id }))
      return b
    }) : [none])
    focus()
  }
  const read = (): void => {
    grid.setAttribute('aria-busy', 'true')
    grid.replaceChildren(h('p', {}, tr('창을 찾는 중')))
    api.capture.windows().then(show, () => show([]))
  }
  again.addEventListener('click', read)
  // 목록은 팔레트가 있는 모니터에만 둔다
  if (st.active) {
    st.root.append(card)
    read()
  }
  /** 화살표로 옮겨 다닌다 */
  const move = (e: KeyboardEvent): boolean => {
    const all = [...grid.querySelectorAll('button')]
    const at = all.indexOf(document.activeElement as HTMLButtonElement)
    if (!all.length) return false
    const wide = all.filter((b) => b.offsetTop === all[0]!.offsetTop).length
    const by: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -wide, ArrowDown: wide }
    const n = by[e.key]
    if (n === undefined) return false
    const to = all[at < 0 ? 0 : at + n]
    to?.focus()
    to?.scrollIntoView({ block: 'nearest' })
    return true
  }
  return {
    help: '',
    lens: false,
    draw() {
      st.root.dataset['veil'] = ''
      return ''
    },
    // 창이 보일 때 운영체제가 첫 자리로 초점을 옮긴다. 목록이 도로 받는다
    focus,
    key: move,
    leave() {
      gone = true
      card.remove()
    }
  }
}
