/** Ctrl(맥은 ⌘)을 0.15초 누르고 있으면 참. 바로 다른 글쇠를 누르면 번쩍이지 않는다 */
import { useEffect, useState } from 'react'

export function useHints(): boolean {
  const [on, setOn] = useState(false)
  useEffect(() => {
    let wait = 0
    const lift = (): void => {
      clearTimeout(wait)
      setOn(false)
    }
    const down = (e: KeyboardEvent): void => {
      clearTimeout(wait)
      if ((e.key === 'Control' || e.key === 'Meta') && !e.repeat) wait = window.setTimeout(() => setOn(true), 150)
    }
    const up = (e: KeyboardEvent): void => { if (e.key === 'Control' || e.key === 'Meta') lift() }
    addEventListener('keydown', down)
    addEventListener('keyup', up)
    addEventListener('blur', lift)
    return () => {
      clearTimeout(wait)
      removeEventListener('keydown', down)
      removeEventListener('keyup', up)
      removeEventListener('blur', lift)
    }
  }, [])
  return on
}
