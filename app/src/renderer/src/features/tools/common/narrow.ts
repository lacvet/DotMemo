import { useSyncExternalStore } from 'react'

/** 이보다 좁으면 도구는 묶음마다 하나로 접고 오른쪽 판은 눌러서 띄운다 */
const query = matchMedia('(max-width: 1000px)')
const watch = (fn: () => void): (() => void) => {
  query.addEventListener('change', fn)
  return () => query.removeEventListener('change', fn)
}
export const useNarrow = (): boolean => useSyncExternalStore(watch, () => query.matches)
