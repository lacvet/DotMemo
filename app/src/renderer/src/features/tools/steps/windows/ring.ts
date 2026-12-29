/** 누른 자리에 번쩍이는 고리. React 없이 DOM만 쓴다 */
import { api } from '../../../../lib/api'
import { loadAppFont } from '../../../../lib/app-font'
import { motionOf } from '../../../../lib/motion'
import s from '../ring.module.css'

export function mount(root: HTMLElement): void {
  loadAppFont()
  document.documentElement.classList.add(s['clear']!)
  let seen = 0
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  void api.settings.all().then((all) => { document.documentElement.dataset['motion'] = api.still ? 'off' : motionOf(all['v5_motion'], reduced.matches) }, () => {})
  const show = async (): Promise<void> => {
    const now = await api.steps.ring()
    if (!now || now.n === seen) return
    seen = now.n
    // 같은 동작을 처음부터 다시 하려면 새 요소를 둔다
    const ring = document.createElement('div')
    ring.className = s['ring']!
    ring.dataset['kind'] = now.kind
    ring.append(document.createElement('i'), document.createElement('b'))
    root.replaceChildren(ring)
  }
  api.on('tool:changed', () => void show().catch(() => {}))
  void show().catch(() => {})
}
