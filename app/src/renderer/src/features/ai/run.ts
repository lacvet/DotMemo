/** 보내고, 흘러오는 답을 받고, 멈추는 일 */
import { useCallback, useEffect, useRef, useState } from 'react'
import type { AiCheck, AiPart, AiResult, AiRun, AiText } from '../../../../shared/ai'
import type { AiFound, AiPlanResult, AiTalkResult, AiTalkRun, AiTurn } from '../../../../shared/ai-talk'
import type { ShotText } from '../../../../shared/tools/capture'
import { api } from '../../lib/api'

export interface Going { text: string; thinking: boolean; turn: number; turns: number; finding: boolean }
export interface AiWork {
  going: Going | null
  error: string | null
  run(r: Omit<AiRun, 'id'>): Promise<AiResult | null>
  lookUp(question: string, before: AiTurn[]): Promise<AiFound | null>
  talk(r: Omit<AiTalkRun, 'id'>): Promise<AiTalkResult | null>
  plan(text: string): Promise<AiPlanResult | null>
  readPicture(picture: Uint8Array): Promise<ShotText | null>
  check(): Promise<AiCheck | null>
  stop(): void
  /** 남은 오류 글을 지운다 */
  clear(): void
}
const START: Going = { text: '', thinking: false, turn: 1, turns: 1, finding: false }

export function useAiWork(): AiWork {
  const [going, setGoing] = useState<Going | null>(null)
  const [error, setError] = useState<string | null>(null)
  const now = useRef<string | null>(null)
  const stop = useCallback(() => {
    const id = now.current
    now.current = null
    setGoing(null)
    if (id) void api.ai.stop(id)
  }, [])
  // 창을 닫거나 앱을 잠그면 서버에도 그만두라고 알린다
  useEffect(() => stop, [stop])
  useEffect(() => {
    // 글자마다 다시 그리지 않고 한 화면에 한 번만 그린다
    let held: AiText[] = []
    let frame = 0
    const show = (): void => {
      frame = 0
      const list = held
      held = []
      setGoing((g) => g && list.reduce<Going>((a, t) => ({
        ...a, thinking: t.thinking, turn: t.turn, turns: t.turns, text: t.turn === a.turn ? a.text + t.text : t.text
      }), g))
    }
    const off = api.on('ai:text', (t) => {
      if (t.id !== now.current) return
      held.push(t)
      frame ||= requestAnimationFrame(show)
    })
    return () => { off(); cancelAnimationFrame(frame) }
  }, [])
  const one = useCallback(async <T,>(finding: boolean, f: (id: string) => Promise<T>): Promise<T | null> => {
    const id = crypto.randomUUID()
    now.current = id
    setError(null)
    setGoing({ ...START, finding })
    try {
      const r = await f(id)
      return now.current === id ? r : null
    } catch (e) {
      if (now.current === id) setError(e instanceof Error ? e.message : String(e))
      return null
    } finally {
      if (now.current === id) { now.current = null; setGoing(null) }
    }
  }, [])
  return {
    going, error, stop,
    clear: () => setError(null),
    run: (r) => one(false, (id) => api.ai.run({ ...r, id })),
    lookUp: (q, before) => one(true, (id) => api.ai.lookUp(id, q, before)),
    talk: (r) => one(false, (id) => api.ai.talk({ ...r, id })),
    check: () => one(false, (id) => api.ai.check(id)),
    plan: (text) => one(false, (id) => api.ai.plan(id, text)),
    readPicture: (picture) => one(false, (id) => api.ai.readPicture(id, picture))
  }
}
export const lengthOf = (parts: readonly AiPart[]): number => parts.reduce((n, p) => n + p.text.length, 0)
