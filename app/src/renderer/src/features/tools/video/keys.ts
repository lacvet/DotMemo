/** 단축키. 무엇을 하는지는 commands.ts의 표에 있다 */
import { useEffect } from 'react'
import { canDo, commandFor } from './commands'
import { dropped } from './state/desk'
import { shutOf, useVideo } from './state/store'

const isTyping = (t: Element): boolean => t.matches('input:not([type="range"]), textarea, [contenteditable="true"]')
/** 지금 초점을 Tab이나 화살표로 옮겨 왔는지. 마우스로 눌렀거나 판을 닫아 돌아온 초점은 Space를 빼앗지 않는다 */
let byKeys = false
let moving = false

function onKey(e: KeyboardEvent): void {
  if (e.defaultPrevented || e.isComposing || shutOf(useVideo.getState()) !== null) return
  const at = e.target as Element
  if (document.querySelector('[role="dialog"]:not([data-float]), [role="menu"], [role="listbox"]')) return
  const mod = e.ctrlKey || e.metaKey
  const name = `${mod ? 'Ctrl+' : ''}${e.altKey ? 'Alt+' : ''}${e.shiftKey ? 'Shift+' : ''}${e.code.replace('Numpad', 'Digit')}`
  const c = commandFor(name)
  if (!c || !canDo(c) || (isTyping(at) && !c.typing) || (e.repeat && !c.repeat)) return
  if (name === 'Space' && byKeys && at.matches('button')) return
  // 도구 막대와 고르기 단추는 화살표를 스스로 쓴다
  if (e.code.startsWith('Arrow') && !mod && at.closest('[data-tool], [role="radio"]')) return
  e.preventDefault()
  void c.run()
}
export function useKeys(): void {
  useEffect(() => {
    const over = (e: DragEvent): void => { if (e.dataTransfer?.types.includes('Files')) e.preventDefault() }
    const drop = (e: DragEvent): void => {
      if (!e.dataTransfer?.files.length) return
      e.preventDefault()
      if (shutOf(useVideo.getState()) === null) void dropped([...e.dataTransfer.files])
    }
    const press = (e: Event): void => { moving = e instanceof KeyboardEvent && /^(Tab|Arrow)/.test(e.code) }
    const focus = (): void => { byKeys = moving }
    window.addEventListener('keydown', press, true)
    window.addEventListener('pointerdown', press, true)
    window.addEventListener('keydown', onKey)
    window.addEventListener('dragover', over)
    window.addEventListener('drop', drop)
    window.addEventListener('focusin', focus)
    return () => {
      window.removeEventListener('keydown', press, true)
      window.removeEventListener('pointerdown', press, true)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('dragover', over)
      window.removeEventListener('drop', drop)
      window.removeEventListener('focusin', focus)
    }
  }, [])
}
