/** 회사의 AI 서버(vLLM처럼 OpenAI와 같은 방식으로 답하는 것)에 글을 보내 정리한다. 계약과 순수 함수 */
import type { BriefLine } from './ai-brief'
import { type CompanyRules, isPrivateHost, linkRule } from './company'

export type AiJob = 'summary' | 'tasks' | 'polish' | 'table' | 'translate' | 'names' | 'custom' | 'digest' | 'ask' | 'minutes' | 'draft'
export type DraftSpan = 'day' | 'week'
/** 초안의 갈래. 앱이 정하고 AI는 바꾸지 못한다 */
export type DraftSection = 'done' | 'decisions' | 'open' | 'events'
export interface AiModel {
  id: string
  /** 한 번에 읽는 길이(토큰). 서버가 알려 주지 않으면 null */
  room: number | null
}
export interface AiSetup {
  url: string
  model: string
  room: number | null
  /** undefined: 두었던 것을 그대로 · '': 지운다 */
  key?: string
  /** 생각하는 모델이면 생각을 끄고 바로 답하게 한다 */
  quick: boolean
  /** 회사 밖일 수 있는 주소를 사용자가 확인했다 */
  outside?: boolean
}
export interface AiState extends Omit<AiSetup, 'key'> {
  on: boolean
  hasKey: boolean
  /** 쓸 수 없는 까닭(회사 정책) */
  blocked: string | null
}
/** 보낼 글 하나 */
export interface AiPart {
  title: string
  text: string
  date?: string
  entryId?: string
  /** 받아쓴 글. 줄마다 [시각]이 붙어 있다 */
  said?: boolean
  /** 초안: 이 글의 줄이 속한 갈래. title은 프로젝트 이름이다 */
  section?: DraftSection
  /** 초안: 줄마다 앱이 뒤에 붙일 날짜. 보내지 않는다 */
  tails?: string[]
}
export interface AiPicked {
  parts: AiPart[]
  /** 보내지 않기로 한 태그가 있어 뺀 기록의 수 */
  skipped: number
  /** 그 기록의 녹음을 받아쓴 글. 있으면 회의록을 쓸 수 있다 */
  said?: AiPart[]
}
export interface AiRun {
  id: string
  job: AiJob
  parts: AiPart[]
  /** custom: 시킬 말 · ask: 물음 · translate: 옮길 언어의 이름 */
  say?: string
}
export interface AiTask { name: string; due: string | null }
export interface AiResult {
  text: string
  /** 길이가 모자라 답이 끊겼다 */
  cut: boolean
  /** 몇 번에 나누어 보냈는지 */
  turns: number
  /** 원문에 있었는데 답에서 빠진 링크와 그림 */
  lost: string[]
  /** 고른 말투와 다르게 끝난 문장의 수 */
  off?: number
  tasks?: AiTask[]
  /** 회의록: 근거 시각을 받아쓴 글에서 확인하지 못한 줄의 수 */
  unsure?: number
  /** 회의록: 합친 답이 결정이나 할 일을 빠뜨려 나누어 뽑은 것을 두었다 */
  restored?: boolean
  /** 초안: AI의 문장을 쓰지 않고 원래 글을 둔 줄의 수 */
  kept?: number
  /** 보고서의 요약: 근거를 확인한 줄. 많아야 세 줄이고, 하나도 확인하지 못했으면 비어 있다 */
  brief?: BriefLine[]
  /** 보고서의 요약: 근거가 없거나 근거에 없는 말을 적어 뺀 줄의 수 */
  dropped?: number
  titles?: string[]
  tags?: string[]
}
/** text는 이번 차례에 새로 온 글, thinking은 아직 생각만 하고 있다는 뜻이다 */
/** 서버를 점검한 결과 */
export interface AiCheck {
  /** 첫 글자까지 걸린 초. 생각한 시간도 든다 */
  first: number
  /** 그 뒤로 1초에 쓴 글자 수. 한꺼번에 답하는 서버면 null */
  speed: number | null
  /** 답하기 전에 생각한 글을 보냈다 */
  thinks: boolean
  /** 정한 모양의 JSON으로 답했다 */
  shape: boolean
  /** 그림 속 숫자를 맞게 읽었다. 바쁘거나 끊겨 보지 못했으면 null */
  sees: boolean | null
  /** 임베딩을 주는 모델의 이름. 찾지 못했으면 false, 바쁘거나 끊겨 보지 못했으면 null */
  embeds: string | false | null
}
export interface AiText { id: string; text: string; thinking: boolean; turn: number; turns: number }
export interface AiApi {
  state(): Promise<AiState>
  /** 연결을 확인하고 서버에 있는 모델을 돌려준다. key를 주지 않으면 두었던 것을 쓴다 */
  models(url: string, key?: string, outside?: boolean): Promise<AiModel[]>
  save(setup: AiSetup): Promise<AiState>
  /** 이은 서버에 지어낸 부탁을 보내 본다. 기록은 보내지 않는다 */
  check(id: string): Promise<AiCheck>
  /** 주소와 키를 지운다 */
  forget(): Promise<AiState>
  /** 기록의 글을 읽는다. 보내지 않기로 한 태그가 있으면 뺀다 */
  pick(entryIds: string[]): Promise<AiPicked>
  /** 그날이나 그 주의 끝낸 일, 정한 것, 남은 일, 일정을 모은다. 보내지 않기로 한 태그의 기록은 뺀다 */
  draft(span: DraftSpan, date: string): Promise<AiPart[]>
  /** 물음에 맞는 기록을 찾아 그 언저리의 글만 돌려준다 */
  find(id: string, question: string): Promise<AiPicked>
  run(r: AiRun): Promise<AiResult>
  /** Claude나 Codex에 붙여 넣을 지시와 글. 어디에도 보내지 않는다 */
  sheet(r: Omit<AiRun, 'id'>): Promise<string>
  /** 거기서 받은 답을 서버의 답과 똑같이 읽고 검사한다. r은 sheet에 준 것과 같아야 한다 */
  readSheet(r: Omit<AiRun, 'id'>, answer: string): Promise<AiResult>
  stop(id: string): Promise<void>
}

export interface AiAddress { base: string; host: string; port: number; secure: boolean }
/** 적은 주소를 다듬는다. '10.0.0.5:8000'이나 '…/v1/chat/completions'를 붙여 넣어도 된다. 쓸 수 없으면 null */
export function readAddress(text: string): AiAddress | null {
  const t = text.trim()
  const full = /^[a-z][a-z\d+.-]*:\/\//i.test(t) ? t : `http://${t}`
  if (!t || !URL.canParse(full)) return null
  const u = new URL(full)
  if (!/^https?:$/.test(u.protocol) || !u.hostname || u.username || u.password) return null
  const path = u.pathname.replace(/\/+$/, '').replace(/\/(?:chat\/completions|completions|models)$/, '')
  const secure = u.protocol === 'https:'
  return { base: `${u.origin}${path || '/v1'}`, host: u.hostname, port: Number(u.port) || (secure ? 443 : 80), secure }
}
/** inside: 회사 안 · ask: 회사 밖일 수 있어 먼저 묻는다 · no: 회사 규칙이 막는다 */
export function addressRule(a: AiAddress, r: Pick<CompanyRules, 'openLinks' | 'hostLists' | 'mailLinks'>): 'inside' | 'ask' | 'no' {
  if (linkRule(new URL(a.base), r) !== 'open') return 'no'
  if (isPrivateHost(a.host.toLowerCase())) return 'inside'
  return linkRule(new URL(a.base), { ...r, openLinks: 'internal' }) === 'open' ? 'inside' : 'ask'
}

export interface AiPrompt { name: string; say: string }
export function readPrompts(raw: string | undefined): AiPrompt[] {
  try {
    const v: unknown = JSON.parse(raw || '[]')
    if (!Array.isArray(v)) return []
    return v.flatMap((x: Partial<AiPrompt> | null) => (typeof x?.name === 'string' && typeof x.say === 'string' && x.name.trim() && x.say.trim() ? [{ name: x.name, say: x.say }] : []))
  } catch {
    return []
  }
}
export const readSkipTags = (raw: string | undefined): string[] => (raw ?? '').split(/[,\n]/).map((t) => t.trim().replace(/^#/, '').toLowerCase()).filter(Boolean)
/** '비공개'를 적으면 '비공개/인사'도 뺀다 */
export const skipsTag = (tags: readonly string[], skip: readonly string[]): boolean => tags.some((t) => skip.some((s) => t.toLowerCase() === s || t.toLowerCase().startsWith(`${s}/`)))
export const taskLines = (tasks: readonly AiTask[]): string => tasks.map((t) => `- [ ] ${t.name}${t.due ? ` >${t.due}` : ''}`).join('\n')
