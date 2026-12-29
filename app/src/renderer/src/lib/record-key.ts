/** 누른 다음 키 입력을 단축키로 받는다. 설정과 '도구' 화면의 카드가 함께 쓴다 */
import { useLayoutEffect, useRef, useState } from 'react'
import { eventToShortcut } from './shortcuts'

/** clear: Delete나 Backspace를 누르면 비운다(빈 글을 준다) */
export function useRecordKey(onRecord: (shortcut: string) => void, clear = false): readonly [on: boolean, set: (on: boolean) => void] {
  const [on, setOn] = useState(false)
  const cb = useRef(onRecord)
  cb.current = onRecord
  // 듣는다고 보이는 순간부터 듣는다. 그린 뒤에 붙이면 바로 누른 키를 놓친다
  useLayoutEffect(() => {
    if (!on) return
    const key = (e: KeyboardEvent): void => {
      // 대화상자의 Esc와 앱 단축키보다 먼저 받는다
      e.preventDefault()
      e.stopImmediatePropagation()
      if (e.key === 'Escape') {
        setOn(false)
        return
      }
      const wipe = clear && !e.ctrlKey && !e.metaKey && !e.altKey && (e.key === 'Delete' || e.key === 'Backspace')
      const k = wipe ? '' : eventToShortcut(e)
      if (!k && !wipe) return
      setOn(false)
      cb.current(k)
    }
    const off = (): void => setOn(false)
    window.addEventListener('keydown', key, true)
    window.addEventListener('blur', off)
    return () => {
      window.removeEventListener('keydown', key, true)
      window.removeEventListener('blur', off)
    }
  }, [on, clear])
  return [on, setOn]
}
