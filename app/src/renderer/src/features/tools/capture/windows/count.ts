/** 남은 시간. 주소의 끝에 적힌 초에서 센다. 창은 주 프로세스가 닫는다 */
import s from './count.module.css'
import { tr } from '../../../../../../shared/i18n'

export function mount(root: HTMLElement): void {
  document.title = tr('찍기까지 남은 시간')
  document.documentElement.classList.add(s['clear']!)
  root.className = s['count']!
  let left = Number(location.hash.split('/')[2]) || 3
  const show = (): void => { root.textContent = String(Math.max(1, left)) }
  show()
  setInterval(() => {
    left--
    show()
  }, 1000)
}
