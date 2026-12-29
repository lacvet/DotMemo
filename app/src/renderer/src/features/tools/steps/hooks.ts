/** 막대가 보이는 상태와 작은 그림 */
import { useEffect, useState } from 'react'
import type { StepsState } from '../../../../../shared/tools/steps'
import { api } from '../../../lib/api'
import { toastError } from '../../../lib/toast'
import { kick } from './develop'

export function useStepsState(): StepsState | null {
  const [state, setState] = useState<StepsState | null>(null)
  useEffect(() => {
    const read = (): void => {
      void api.steps.state().then((s) => {
        setState(s)
        if (s.pending) void kick()
      }, toastError)
    }
    read()
    return api.on('tool:changed', read)
  }, [])
  return state
}

/** 놓친 것: 알림은 다음 장이 제대로 찍히면 사라지고, 아래 글은 10초 더 남는다 */
export function useMissed(state: StepsState): { alert: number; note: number } {
  const [base, setBase] = useState(state.missed)
  const [alert, setAlert] = useState<{ n: number; count: number } | null>(null)
  if (state.missed < base) setBase(state.missed)
  const n = Math.max(0, state.missed - base)
  // biome-ignore lint/correctness/useExhaustiveDependencies: 놓친 수가 늘 때만 알린다
  useEffect(() => {
    if (n) setAlert({ n, count: state.count })
  }, [n])
  const caught = !!alert && state.count > alert.count
  // biome-ignore lint/correctness/useExhaustiveDependencies: 잡은 때의 수를 기준으로 삼는다
  useEffect(() => {
    if (!caught) return
    const t = setTimeout(() => {
      setBase(state.missed)
      setAlert(null)
    }, 10_000)
    return () => clearTimeout(t)
  }, [caught])
  return { alert: alert && !caught ? n : 0, note: n }
}
