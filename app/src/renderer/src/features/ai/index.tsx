/** AI로 정리하는 창과 일정을 만드는 창을 여는 곳. 창은 열 때 읽는다 */
import { useQuery } from '@tanstack/react-query'
import { lazy, type ReactElement, Suspense, useEffect } from 'react'
import { create } from 'zustand'
import { api } from '../../lib/api'
import { useCommand } from '../../lib/shortcuts'
import { currentEntryId, useUi } from '../../lib/store'
import { toast } from '../../lib/toast'
import { tr } from '../../../../shared/i18n'
import { forgetTalk, useBrief } from './kept'
import type { AiMade } from './planned'

/** forAi: AI로 보낼 글 · links: 줄 끝에 기록의 id를 단다 */
export interface MakeHow { forAi?: boolean; links?: 'id' }
export interface AiReport { title: string; make(how?: MakeHow): Promise<string> }
export interface PlanAsk {
  text?: string
  /** 글이 그림에서 읽은 것이다. 보내기 전에 살펴보게 한다 */
  read?: boolean
  /** 글자를 읽을 그림 */
  image?: Blob
  /** 날짜가 없는 것을 둘 날. 사용자가 고른 날이다 */
  date?: string
  /** 한 건이고 시각이 없을 때의 시작. 사용자가 고른 시간 칸이다 */
  start?: string
  /** 이 글에서 이미 만든 것. 여는 쪽이 들고 있으면 창이 여기에 더하고 뺀다 */
  made?: AiMade[]
  /** 창이 닫히거나 다른 창으로 바뀌었다. done은 찾은 것을 모두 처리하고 하나는 만들었다는 뜻이다 */
  onLeft?(done: boolean): void
}
export type { AiMade }
export type AiAsk = { entryId: string } | { report: AiReport; /** 열자마자 요약을 시킬 지시를 복사한다 */ copy?: boolean } | { ask: true }

/** more: 일정 창이 열려 있는 동안 온 것. 창을 새로 열면 적어 둔 글이 사라지므로 창이 받아 잇는다 */
const useAiAsk = create<{ ask: AiAsk | { plan: PlanAsk } | null; more: PlanAsk[] }>()(() => ({ ask: null, more: [] }))
/** 창을 바꾸거나 닫는다. 일정 창이 비키면 연 쪽에 알린다 */
const show = (ask: AiAsk | { plan: PlanAsk } | null, done = false): void => {
  const was = useAiAsk.getState().ask
  useAiAsk.setState({ ask, more: [] })
  if (was && 'plan' in was) was.plan.onLeft?.(done)
}
export const openAi = (ask: AiAsk): void => show(ask)
export const openPlan = (plan: PlanAsk = {}): void => {
  const { ask, more } = useAiAsk.getState()
  if (ask && 'plan' in ask) useAiAsk.setState({ more: [...more, plan] })
  else show({ plan })
}
const close = (done?: boolean): void => {
  forgetTalk()
  useBrief.setState({ kept: null })
  show(null, done)
}
/** 요약을 남긴 채 창을 비키고 근거 기록을 연다. 같은 보고서에서 다시 열어도 이어진다 */
export function lookFrom(entryId: string, report: AiReport): void {
  show(null)
  useUi.getState().openEntry(entryId)
  toast(tr('요약은 남아 있습니다.'), { label: tr('요약으로 돌아가기'), run: () => openAi({ report }) })
}
/** 대화를 남긴 채 창을 비키고 근거 기록을 연다. ‘기록에 묻기’를 다시 열어도 이어진다 */
export function lookAt(entryId: string): void {
  show(null)
  useUi.getState().openEntry(entryId)
  toast(tr('묻던 대화는 남아 있습니다.'), { label: tr('대화로 돌아가기'), run: () => openAi({ ask: true }) })
}
/** 기다리는 것을 한 번만 가져간다 */
export function takeMore(): PlanAsk[] {
  const { more } = useAiAsk.getState()
  if (more.length) useAiAsk.setState({ more: [] })
  return more
}
const AiDialog = lazy(() => import('./AiDialog'))
const PlanDialog = lazy(() => import('./PlanDialog'))

/** AI를 이어 두었을 때만 참이다. 설정에서 잇거나 끊으면 다시 읽는다 */
export const useAiReady = (): boolean => useQuery({ queryKey: ['ai-ready'], queryFn: () => api.ai.ready() }).data === true

export function AiHost(): ReactElement | null {
  const ask = useAiAsk((x) => x.ask)
  const waiting = useAiAsk((x) => x.more.length)
  const ready = useAiReady()
  useCommand('ai', (arg) => {
    const id = arg ?? currentEntryId()
    openAi(id ? { entryId: id } : { ask: true })
  })
  useCommand('ai_ask', () => openAi({ ask: true }))
  useCommand('ai_plan', () => openPlan(), ready)
  // 캡처한 그림에서 읽은 글이 온다
  useCommand('ai_plan_read', (text) => openPlan({ text, read: true }))
  // 잠기면 창도 닫는다
  useEffect(() => () => close(), [])
  if (!ask) return null
  return <Suspense>{'plan' in ask ? <PlanDialog ask={ask.plan} waiting={waiting} onClose={close} /> : <AiDialog ask={ask} onClose={() => close()} />}</Suspense>
}
