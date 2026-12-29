/** ‘기록에 묻기’의 이어지는 대화와, 답에서 받는 만들 것. 계약과 순수 함수. 대화는 어디에도 저장하지 않는다 */
import type { AiPart, AiPicked } from './ai'
import type { ShotText } from './tools/capture'
import { isDay } from './span'
import { toMinutes, withTime } from './task-time'
import type { EntryCreate } from './types'

export interface AiTurn {
  question: string
  answer: string
  /** 그 답이 보인 카드. 고친 값과 만들었는지를 함께 보낸다 */
  cards?: AiCard[]
}
/** 함께 보내는 앞의 물음과 답의 수 */
export const MOST_TURNS = 3
/** 한 답에서 받는 만들 것의 수 */
export const MOST_ACTIONS = 5

/** 확인 카드 하나. 만들기만 있고 지우기와 고치기는 없다 */
export interface AiAction {
  kind: 'task' | 'event'
  title: string
  /** 할 일은 기한, 일정은 (첫)날. 모르면 null */
  date: string | null
  /** 'HH:mm'. end는 start가 있고 그보다 뒤일 때만 있다 */
  start: string | null
  end: string | null
  /** 여러 날 일정의 마지막 날. date보다 뒤일 때만 있다 */
  until: string | null
}
/** 글이나 그림에서 뽑은 것 */
export interface AiPlanned extends AiAction {
  /** 근거가 된 글의 토막. 보낸 글에 그대로 있는 것만이고, 없으면 빈 글이다 */
  from: string
  /** 글에 해가 없어 가장 가까운 앞날로 정했다 */
  yearGuessed: boolean
}
export interface AiPlanResult {
  actions: AiPlanned[]
  /** 글이 길거나 답이 끊겨 빠진 것이 있을 수 있다 */
  cut: boolean
}
export interface AiCard extends AiAction {
  /** open: 아직 누르지 않았다 · making: 만드는 중이다 · made: 만들었다 · dropped: 만들지 않기로 했다 */
  state: 'open' | 'making' | 'made' | 'dropped'
}
export interface AiFound extends AiPicked {
  /** 사용자가 이번 물음에서 만들어 달라고 했다. 기록의 글을 보지 않고 정한다 */
  make: boolean
}
export interface AiTalkRun {
  id: string
  question: string
  /** 이번 물음에 맞아 찾은 기록. 답의 번호는 이것의 차례다 */
  parts: AiPart[]
  before: AiTurn[]
  make: boolean
}
export interface AiTalkResult {
  text: string
  /** 길이가 모자라 답이 끊겼다 */
  cut: boolean
  actions: AiAction[]
}
export interface AiTalkApi {
  /** 앞의 대화를 보고 물음을 혼자 읽히게 바꾼 뒤, 맞는 기록의 언저리를 돌려준다 */
  lookUp(id: string, question: string, before: AiTurn[]): Promise<AiFound>
  talk(r: AiTalkRun): Promise<AiTalkResult>
  /** 글 하나에서 일정과 할 일을 뽑는다. 아무것도 만들지 않는다 */
  plan(id: string, text: string): Promise<AiPlanResult>
  /** AI를 이어 두었는지. 잇지 않은 사람은 AI의 코드를 읽지 않는다 */
  ready(): Promise<boolean>
  /** 그림의 글자를 이 컴퓨터에서 읽는다. 그림은 보내지 않는다. 그만두었으면 null */
  readPicture(id: string, picture: Uint8Array): Promise<ShotText | null>
}

const clock = (v: unknown): string | null => {
  const m = typeof v === 'string' ? /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(v.trim()) : null
  return m ? `${m[1]!.padStart(2, '0')}:${m[2]}` : null
}
const day = (v: unknown): string | null => (isDay(v) ? v : null)
/** 제목은 한 줄이다. 할 일 표시와 끝에 붙인 기한은 따로 적으므로 뗀다 */
const named = (v: unknown): string =>
  typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().replace(/^[-*] (?:\[[ xX]?\] )?/, '').replace(/ ?>\d{4}-\d{2}-\d{2}$/, '').slice(0, 200) : ''

/** 모델이 보낸 것에서 읽을 수 있는 것만 받는다. 다른 종류(지우기, 고치기)는 버린다 */
export function readActions(raw: unknown): AiAction[] {
  if (!Array.isArray(raw)) return []
  return raw.flatMap((x: Partial<Record<keyof AiAction, unknown>> | null): AiAction[] => {
    const kind = x?.kind
    const title = named(x?.title)
    if ((kind !== 'task' && kind !== 'event') || !title) return []
    const date = day(x!.date)
    const start = clock(x!.start)
    const end = clock(x!.end)
    const until = day(x!.until)
    // 여러 날 일정의 카드에는 시각 칸이 없다. 보이지 않는 시각은 남기지 않는다
    if (kind === 'event' && date && until && until > date) return [{ kind, title, date, start: null, end: null, until }]
    return [{ kind, title, date, start, end: start && end && end > start ? end : null, until: null }]
  }).slice(0, MOST_ACTIONS)
}
/** 사용자가 달력에서 고른 날과 시간 칸을 채운다. 글이 말한 것은 두고, 시각은 한 건일 때만 둔다 */
export function settled(list: readonly AiPlanned[], picked: { date?: string; start?: string }): AiPlanned[] {
  return list.map((a) => ({ ...a, date: a.date ?? picked.date ?? null, start: !a.start && !a.until && list.length === 1 ? picked.start ?? null : a.start }))
}
/** 고치는 동안의 카드에서 만들지 못하는 까닭. date: 날이 없거나 읽지 못함 · noStart: 끝 시각만 있음 · endEarly: 끝이 시작보다 늦지 않음 */
export type CardProblem = 'title' | 'date' | 'until' | 'noStart' | 'endEarly'
export function cardProblem(a: AiAction): CardProblem | null {
  if (!a.title.trim()) return 'title'
  if (a.date !== null && !isDay(a.date)) return 'date'
  if (a.kind === 'event') {
    if (!a.date) return 'date'
    if (a.until !== null && !(isDay(a.until) && a.until >= a.date)) return 'until'
    // 여러 날 일정에는 시각이 없다
    if (a.until !== null && a.until > a.date) return null
  }
  if (!a.end) return null
  if (!a.start) return 'noStart'
  return a.end > a.start ? null : 'endEarly'
}
export const canMake = (a: AiAction): boolean => cardProblem(a) === null
/** 앱에서 ‘일정’은 시각이 있으면 그날의 기록이고, 여러 날이거나 시각이 없으면 여러 날 일정의 띠다 */
export type AiMake =
  | { how: 'task'; text: string; due: string | null }
  | { how: 'entry'; entry: EntryCreate & { title: string } }
  | { how: 'span'; title: string; from: string; to: string }
export function actionPlan(a: AiAction): AiMake {
  const title = a.title.replace(/\s+/g, ' ').trim()
  if (a.kind === 'task') return { how: 'task', text: a.start ? withTime(title, toMinutes(a.start), a.end ? toMinutes(a.end) : null) : title, due: a.date }
  const date = a.date!
  if (a.until && a.until > date) return { how: 'span', title, from: date, to: a.until }
  if (!a.start) return { how: 'span', title, from: date, to: date }
  return { how: 'entry', entry: { title, content: '', entryDate: date, startTime: a.start, endTime: a.end } }
}
/** 대화 전체를 기록 하나로. 한 번만 물었으면 제목이 곧 물음이라 물음을 다시 적지 않는다 */
export function talkMarkdown(turns: readonly { question: string; text: string; parts: readonly AiPart[] }[]): string {
  const one = (t: (typeof turns)[number]): string => {
    const from = t.parts.map((p, i) => `- [${i + 1}] ${p.title ? `[[${p.title}]] ` : ''}${p.date ?? ''}`.trimEnd()).join('\n')
    return from ? `${t.text}\n\n${from}` : t.text
  }
  return `${turns.length === 1 ? one(turns[0]!) : turns.map((t) => `## ${t.question}\n\n${one(t)}`).join('\n\n')}\n`
}
