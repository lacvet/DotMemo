/** ‘기록에 묻기’에서 나눈 대화. 근거 기록을 열어 보는 동안만 창 밖에 남는다. 디스크에는 적지 않고, 창을 닫거나 잠기면 비운다 */
import { create } from 'zustand'
import type { Done } from './AiDialog'
import type { Turn } from './TalkTurn'

/** q: 아직 답을 받지 못한 물음 */
export const useTalk = create<{ turns: Turn[]; q: string }>()(() => ({ turns: [], q: '' }))
export const forgetTalk = (): void => useTalk.setState({ turns: [], q: '' })

/** 근거 기록을 열어 보는 동안 남는 보고서의 요약. text는 그때 보낸 글이다 */
export const useBrief = create<{ kept: { text: string; done: Done } | null }>()(() => ({ kept: null }))
