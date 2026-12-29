/** 단축키. 무엇을 하는지는 commands.ts의 표에 있다 */
import { useEffect } from 'react'
import { takeFiles } from './actions'
import { canDo, commandFor } from './commands'
import { usePaint } from './store'
import { cancelTask, runTask } from './tasks/task'
import { nextTool, toolOf } from './tools'

const doc = (): unknown => usePaint.getState().doc
const isTyping = (t: EventTarget | null): boolean => t instanceof Element && t.matches('input:not([type="range"]), textarea, [contenteditable="true"]')

function onKey(e: KeyboardEvent): void {
  if (usePaint.getState().saving || e.defaultPrevented || e.isComposing || isTyping(e.target)) return
  if (document.querySelector('[role="dialog"]:not([data-float]), [role="menu"]')) return
  const mod = e.ctrlKey || e.metaKey
  const name = `${mod ? 'Ctrl+' : ''}${e.altKey ? 'Alt+' : ''}${e.shiftKey ? 'Shift+' : ''}${e.code}`
  const { task, tool: now } = usePaint.getState()
  if ((task?.hands ?? toolOf(now)).typed?.(e)) {
    e.preventDefault()
    return
  }
  if (task && (name === 'Enter' || name === 'Escape')) {
    e.preventDefault()
    // 단추에 초점이 있으면 Enter는 그 단추를 누르는 것이다
    if (name === 'Escape') cancelTask()
    else if (!(e.target as Element).closest('button')) void runTask()
    return
  }
  const c = commandFor(name)
  if (c) {
    // '?'로 연 찾기 칸에 그 글자가 적히지 않게 한다
    e.preventDefault()
    if (canDo(c)) void c.run()
    return
  }
  if (mod || e.altKey || !e.code.startsWith('Key')) return
  const tool = nextTool(e.code.slice(3), usePaint.getState().tool, e.shiftKey)
  if (!tool) return
  e.preventDefault()
  usePaint.setState({ tool, say: null })
}
/** Space를 누르고 있는 동안에는 손이 된다 */
function onSpace(e: KeyboardEvent): void {
  if (e.code !== 'Space' || isTyping(e.target) || (e.type === 'keydown' && (e.target as Element).matches('button, [role="menuitem"]') && !doc())) return
  const stage = document.querySelector<HTMLElement>('[data-ring]')
  if (!stage || !doc()) return
  if ((e.target as Element).closest('button') && e.type === 'keydown' && document.documentElement.dataset['pointer'] === undefined) return
  e.preventDefault()
  stage.dataset['space'] = String(e.type === 'keydown')
}
export function useKeys(): void {
  useEffect(() => {
    const over = (e: DragEvent): void => { if (e.dataTransfer?.types.includes('Files')) e.preventDefault() }
    const drop = (e: DragEvent): void => {
      if (!e.dataTransfer?.files.length) return
      e.preventDefault()
      if (!usePaint.getState().saving) void takeFiles([...e.dataTransfer.files])
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('keydown', onSpace)
    window.addEventListener('keyup', onSpace)
    window.addEventListener('dragover', over)
    window.addEventListener('drop', drop)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('keydown', onSpace)
      window.removeEventListener('keyup', onSpace)
      window.removeEventListener('dragover', over)
      window.removeEventListener('drop', drop)
    }
  }, [])
}
