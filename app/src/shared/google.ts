/** 구글 달력 보기의 타입과 계산. 읽기만 하고 구글 쪽은 바꾸지 않는다 */
import type { CompanyRules } from './company'
import { addDays, localDate } from './text'

/** 달력 목록과 일정 읽기. 둘 다 읽기만 하는 가장 좁은 권한이다 */
export const GOOGLE_SCOPES = ['https://www.googleapis.com/auth/calendar.calendarlist.readonly', 'https://www.googleapis.com/auth/calendar.events.readonly'] as const

export interface GoogleCalendar {
  id: string
  name: string
  color: string | null
  /** 앱의 달력에 보인다 */
  on: boolean
}
export interface GoogleState {
  /** 구글 계정에 이었다 */
  on: boolean
  /** 막힌 까닭. company: 사내 모드 · policy: 회사 정책 */
  blocked: 'company' | 'policy' | null
  /** 적어 둔 OAuth 클라이언트 ID. 비밀번호가 아니다 */
  client: string
  calendars: GoogleCalendar[]
  /** 마지막으로 읽은 때 */
  readAt: string | null
  /** 마지막에 읽지 못한 까닭 */
  error: string | null
  /** 로그인이 풀려 다시 이어야 한다 */
  again: boolean
}
export interface GoogleClient { id: string; secret: string }
export interface GoogleEvent {
  key: string
  calendar: string
  title: string
  /** 첫날과 마지막 날 */
  from: string
  to: string
  /** 첫날 0시부터 센 분. 종일이면 null */
  start: number | null
  /** 마지막 날 0시부터 센 분 */
  end: number | null
  place: string | null
  color: string | null
}
export interface GoogleApi {
  state(): Promise<GoogleState>
  /** 브라우저를 열어 로그인을 기다린다. client가 없으면 적어 둔 것을 쓴다 */
  connect(client?: GoogleClient): Promise<GoogleState>
  /** 기다리던 로그인을 그만둔다 */
  cancel(): Promise<void>
  disconnect(): Promise<GoogleState>
  choose(calendar: string, on: boolean): Promise<GoogleState>
  refresh(): Promise<GoogleState>
  /** 읽어 둔 일정. 오래됐으면 뒤에서 새로 읽고 google:changed로 알린다 */
  events(from: string, to: string): Promise<GoogleEvent[]>
}
export const GOOGLE_API = { state: true, connect: true, cancel: true, disconnect: true, choose: true, refresh: true, events: true } as const

/** 사내 모드를 켜거나 회사가 바깥 주소를 막았으면 잇지 않는다. 사내 주소에 구글을 더해도 열리지 않는다 */
export const googleBlocked = (r: Pick<CompanyRules, 'on' | 'openLinks' | 'off'>): GoogleState['blocked'] =>
  r.off.includes('google') ? 'policy' : r.on || r.openLinks !== 'all' ? 'company' : null

interface RawTime { date?: string; dateTime?: string }
export interface RawEvent { id?: string; status?: string; summary?: string; location?: string; eventType?: string; start?: RawTime; end?: RawTime }
const DAY = /^\d{4}-\d\d-\d\d$/
const minutesOf = (d: Date): number => d.getHours() * 60 + d.getMinutes()

/** 구글의 일정 하나를 이 컴퓨터의 시간대로. 보일 것이 아니면 null */
export function readEvent(raw: RawEvent, calendar: Pick<GoogleCalendar, 'id' | 'color'>): GoogleEvent | null {
  // 근무 장소는 날마다 하나씩 있어 달력을 덮는다
  if (!raw.id || raw.status === 'cancelled' || raw.eventType === 'workingLocation') return null
  const base = { key: `g:${calendar.id}:${raw.id}`, calendar: calendar.id, title: raw.summary?.trim() ?? '', place: raw.location?.trim() || null, color: calendar.color }
  if (raw.start?.date) {
    if (!DAY.test(raw.start.date)) return null
    // 종일 일정의 끝은 다음 날로 적혀 온다
    const last = raw.end?.date && DAY.test(raw.end.date) ? addDays(raw.end.date, -1) : raw.start.date
    return { ...base, from: raw.start.date, to: last < raw.start.date ? raw.start.date : last, start: null, end: null }
  }
  const start = new Date(raw.start?.dateTime ?? '')
  const end = new Date(raw.end?.dateTime ?? raw.start?.dateTime ?? '')
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) return null
  const [from, to] = [localDate(start), localDate(end)]
  // 자정에 끝나면 앞날의 24시다
  if (to > from && !minutesOf(end)) return { ...base, from, to: addDays(to, -1), start: minutesOf(start), end: 1440 }
  return { ...base, from, to, start: minutesOf(start), end: minutesOf(end) }
}
/** 그날에 놓이는 시간. 여러 날에 걸친 가운데 날은 종일이다 */
export function onDay(e: GoogleEvent, date: string): { start: number | null; end: number | null } {
  if (e.start === null || (date > e.from && date < e.to)) return { start: null, end: null }
  return { start: date === e.from ? e.start : 0, end: date === e.to ? e.end : 1440 }
}
export const eventsOn = (events: readonly GoogleEvent[], date: string): GoogleEvent[] => events.filter((e) => e.from <= date && date <= e.to)
