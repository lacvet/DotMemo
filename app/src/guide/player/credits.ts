/** 설명서에 들어 있는 오픈소스와 라이선스 */
import { el } from './dom'
import { licenses } from './library'

export function credits(): HTMLButtonElement {
  const open = el('button', { type: 'button', class: 'credits' }, '오픈소스 라이선스')
  open.addEventListener('click', () => {
    const close = el('button', { type: 'button', class: 'word' }, '닫기')
    const box = el('dialog', { 'aria-label': '오픈소스 라이선스' },
      el('div', { class: 'texts', tabindex: '0' }, ...licenses().flatMap(({ name, text }) => [el('h2', {}, name), el('pre', {}, text)])), close)
    close.addEventListener('click', () => box.close())
    box.addEventListener('close', () => box.remove())
    document.body.append(box)
    box.showModal()
  })
  return open
}
