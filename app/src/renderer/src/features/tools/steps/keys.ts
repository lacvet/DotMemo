/** 다듬기 창의 글쇠와 단축키 표, 화면 안내 */
import { useEffect } from 'react'
import { trLater } from '../../../../../shared/i18n'
import { type KeyGroup, keyGroups } from '../common/keys/model'
import { openHelp } from '../common/Help'
import type { Stop } from '../common/tour/Tour'
import { drop, go, mergeAsk, shift } from './actions'
import { redo, undo, useSheet } from './store'

const GROUPS = { move: trLater('단계 오가기'), edit: trLater('고치기'), end: trLater('끝내기') }
const COMMANDS = {
  prev: { label: trLater('앞 단계'), group: 'move', keys: ['PageUp'] },
  next: { label: trLater('다음 단계'), group: 'move', keys: ['PageDown'] },
  nextText: { label: trLater('다음 단계의 글 칸으로'), group: 'move', keys: ['Ctrl+Enter'] },
  pointer: { label: trLater('마우스가 있던 자리 보기'), group: 'move', keys: ['Space'] },
  up: { label: trLater('단계를 위로'), group: 'edit', keys: ['Alt+ArrowUp'] },
  down: { label: trLater('단계를 아래로'), group: 'edit', keys: ['Alt+ArrowDown'] },
  join: { label: trLater('앞 단계와 합치기'), group: 'edit', keys: ['Ctrl+KeyM'] },
  remove: { label: trLater('단계 지우기'), group: 'edit', keys: ['Delete'] },
  undo: { label: trLater('되돌리기'), group: 'edit', keys: ['Ctrl+KeyZ'] },
  redo: { label: trLater('다시 하기'), group: 'edit', keys: ['Ctrl+Shift+KeyZ'] },
  make: { label: trLater('기록 만들기'), group: 'end', keys: ['Ctrl+Shift+Enter'] }
} as const
export const stepsKeys = (): KeyGroup[] => keyGroups(GROUPS, COMMANDS)

export const STOPS: readonly Stop[] = [
  { at: '[data-tour="list"]', side: 'right', title: trLater('찍은 순서가 단계입니다'), text: trLater('끌어서 옮기고, 합치고, 지웁니다. 지운 것은 되돌릴 수 있습니다.') },
  { at: '[data-words]', side: 'bottom', title: trLater('할 일을 적습니다'), text: trLater('Ctrl+Enter를 누르면 다음 단계의 글 칸으로 넘어갑니다.') },
  { at: '[data-tour="view"]', side: 'top', title: trLater('보이는 곳을 고릅니다'), text: trLater('누른 자리 둘레만 보이게 하거나 직접 자릅니다. 가릴 것은 모든 단계에 한 번에 가립니다.') },
  { at: '[data-tour="make"]', side: 'bottom', title: trLater('다 되면 기록으로'), text: trLater('단계 번호와 그림이 든 보통 기록이 됩니다. 만든 뒤에는 초안과 가리기 전 화면을 지웁니다.') }
]

const words = (): HTMLTextAreaElement | null => document.querySelector<HTMLTextAreaElement>('[data-words]')
const row = (): HTMLElement | null => document.querySelector<HTMLElement>(`[data-row="${useSheet.getState().current}"]`)
/** 단계를 옮겨 가도 있던 칸에 남는다 */
function goKeeping(by: -1 | 1): void {
  const where = document.activeElement?.hasAttribute('data-words') ? 'words' : document.activeElement?.hasAttribute('data-row') ? 'row' : null
  go(by)
  requestAnimationFrame(() => (where === 'words' ? words() : where === 'row' ? row() : null)?.focus())
}

export const togglePointer = (): void => useSheet.setState((x) => ({ pointer: !x.pointer }))

export function useKeys(): void {
  useEffect(() => {
    const on = (e: KeyboardEvent): true | undefined => {
      const x = useSheet.getState()
      const target = e.target as Element
      if (e.defaultPrevented || e.isComposing || !x.now || x.making || document.querySelector('[role="dialog"], [role="menu"]')) return undefined
      const mod = e.ctrlKey || e.metaKey
      const writing = target.matches('textarea, input')
      const take = (f: () => void): true => {
        e.preventDefault()
        f()
        return true
      }
      if (mod && e.shiftKey && e.key === 'Enter') return take(() => useSheet.setState({ making: true }))
      if (mod && e.key === 'Enter' && target.hasAttribute('data-words')) {
        return take(() => {
          const before = x.current
          go(1)
          if (useSheet.getState().current !== before) requestAnimationFrame(() => words()?.focus())
        })
      }
      if (mod && e.code === 'KeyZ') return take(e.shiftKey ? redo : undo)
      if (mod && e.code === 'KeyY') return take(redo)
      if (mod && e.code === 'KeyM' && (target.hasAttribute('data-words') || target.hasAttribute('data-row'))) return take(() => mergeAsk())
      if (e.key === 'PageUp' || e.key === 'PageDown') return take(() => goKeeping(e.key === 'PageUp' ? -1 : 1))
      if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown') && (target.hasAttribute('data-words') || target.hasAttribute('data-row'))) {
        return take(() => shift(e.key === 'ArrowUp' ? -1 : 1))
      }
      if (e.key === 'Escape' && target.hasAttribute('data-words')) return take(() => row()?.focus())
      if (e.key === 'Escape' && x.covering) return take(() => useSheet.setState({ covering: false }))
      if (e.key === 'Delete' && target.hasAttribute('data-row')) {
        return take(() => {
          drop()
          requestAnimationFrame(() => row()?.focus())
        })
      }
      // 단추에 초점이 있으면 그 단추를 누르는 키다
      if (e.code === 'Space' && !mod && !e.altKey && !writing && !target.closest('button, [role="radio"], [contenteditable="true"]')) return take(togglePointer)
      if (e.key === '?' && !writing) return take(openHelp)
      return undefined
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [])
}
