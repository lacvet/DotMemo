/** 스크롤 캡처가 읽는 자리의 테두리. 주소의 끝에 선을 그을 쪽이 위, 오른쪽, 아래, 왼쪽 차례로 적혀 있다 */
import s from './edge.module.css'
import { tr } from '../../../../../../shared/i18n'

export function mount(root: HTMLElement): void {
  document.title = tr('스크롤 캡처의 자리')
  document.documentElement.classList.add(s['clear']!)
  root.className = s['edge']!
  const [top, right, bottom, left] = location.hash.split('/')[2] ?? ''
  Object.assign(root.dataset, { top, right, bottom, left })
}
