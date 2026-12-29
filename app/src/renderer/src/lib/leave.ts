import { useEffect, useRef } from 'react'

/** 단축키로 다른 화면에 가면 쓰던 칸이 초점을 잃었다는 이벤트 없이 사라진다. 그때도 쓰던 값을 저장한다 */
export function useLeave(save: () => void): void {
  const latest = useRef(save)
  latest.current = save
  useEffect(() => () => latest.current(), [])
}
