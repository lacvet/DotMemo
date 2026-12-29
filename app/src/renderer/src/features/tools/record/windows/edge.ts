/** 찍는 동안의 테두리. 찍는 곳 바깥에 그려 영상에 들어가지 않는다 */
import { api } from '../../../../lib/api'
import s from './area.module.css'
import { tr } from '../../../../../../shared/i18n'

export function mount(root: HTMLElement): void {
  document.title = tr('찍는 곳')
  document.documentElement.classList.add(s['clear']!)
  root.className = s['edge']!
  const read = (): void => void api.record.area().then((x) => { root.dataset['phase'] = x.phase }, () => {})
  api.on('tool:changed', read)
  read()
}
