/** 지금 마우스로 쓰는지 키보드로 쓰는지를 html[data-pointer]에 적는다. 초점 테두리는 키보드로 움직일 때만 그린다(base.css) */
const MODIFIERS = new Set(['Shift', 'Control', 'Alt', 'Meta', 'CapsLock'])

export function watchPointer(): () => void {
  const root = document.documentElement
  const down = (): void => { root.dataset['pointer'] = '' }
  const key = (e: KeyboardEvent): void => { if (!MODIFIERS.has(e.key)) delete root.dataset['pointer'] }
  window.addEventListener('pointerdown', down, true)
  window.addEventListener('keydown', key, true)
  return () => {
    window.removeEventListener('pointerdown', down, true)
    window.removeEventListener('keydown', key, true)
  }
}
