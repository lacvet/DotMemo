/** 창을 닫은 자리에 잠깐 뜨는 '복사했습니다' 알약. 주소의 끝에 합친 수가 있다. 0이면 기록으로 보낸 것이다. 창은 주 프로세스가 닫는다. 테마를 따르지 않는다 */
import { tr } from '../../../../../../shared/i18n'
import { api } from '../../../../lib/api'
import { formatShortcut } from '../../../../lib/shortcuts'
import s from './done.module.css'

export function mount(root: HTMLElement): void {
  document.title = tr('클립보드 모음')
  document.documentElement.classList.add(s['clear']!)
  root.className = s['place']!
  const n = Number(location.hash.split('/')[2])
  const key = formatShortcut('Ctrl+V')
  const pill = document.createElement('p')
  pill.setAttribute('role', 'status')
  if (n === 0) void api.clips.state().then((x) => { pill.textContent = x.said; root.append(pill) })
  else {
    pill.textContent = n > 1
      ? tr('{n}개를 합쳐 복사했습니다. 붙일 곳에서 {key}를 누르세요', { n, key })
      : tr('복사했습니다. 붙일 곳에서 {key}를 누르세요', { key })
    root.append(pill)
  }
}
