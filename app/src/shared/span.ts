/**
 * 출장이나 교육처럼 여러 날 이어지는 일정. 일정 하나를 saved_views의 한 행으로 둔다(SPAN_SCOPE).
 * 연차(leave.ts)와 같은 방식이라 DB의 모양이 바뀌지 않고, 예전 버전은 이 행을 보지 않는다
 */
import { type Msg, trLater } from './i18n'
import { addDays } from './text'
import type { SavedView, SpanRow } from './types'

export const SPAN_SCOPE = 'span'
export interface Span {
  id: string
  title: string
  from: string
  /** 마지막 날. 이 날까지 든다 */
  to: string
  color: string
  memo: string
}
export const SPAN_COLORS: readonly { value: string; label: Msg }[] = [
  { value: '#3B82F6', label: trLater('파랑') }, { value: '#6C63FF', label: trLater('보라') }, { value: '#EC4899', label: trLater('분홍') },
  { value: '#F43F5E', label: trLater('빨강') }, { value: '#F59E0B', label: trLater('주황') }, { value: '#06B6D4', label: trLater('청록') }, { value: '#64748B', label: trLater('회색') }
]
const YMD = /^\d{4}-\d{2}-\d{2}$/
/** 달력에 있는 날인지. 날짜 칸은 고치는 동안 비거나 없는 날이 된다 */
export const isDay = (d: unknown): d is string => typeof d === 'string' && YMD.test(d) && !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().startsWith(d)

/** 다른 컴퓨터가 적은 행일 수 있어 읽을 수 있는 것만 받는다. 먼저 시작한 것, 긴 것이 앞이다 */
export function readSpans(rows: readonly Pick<SavedView, 'id' | 'name' | 'config'>[]): Span[] {
  const out: Span[] = []
  for (const { id, name, config } of rows) {
    const c: Partial<SpanRow> | undefined = config.span
    if (!isDay(c?.from) || !isDay(c.to)) continue
    const [from, to] = c.from <= c.to ? [c.from, c.to] : [c.to, c.from]
    out.push({ id, title: name, from, to, color: SPAN_COLORS.find((x) => x.value === c.color)?.value ?? SPAN_COLORS[0]!.value, memo: c.memo?.trim() ?? '' })
  }
  const order = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0)
  return out.sort((a, b) => order(a.from, b.from) || order(b.to, a.to) || order(a.id, b.id))
}
export const spanDays = (s: Pick<Span, 'from' | 'to'>): number => Math.round((Date.parse(s.to) - Date.parse(s.from)) / 86_400_000) + 1
/** 통째로 옮긴다. 길이는 그대로다 */
export const shiftSpan = (s: Span, days: number): Span => ({ ...s, from: addDays(s.from, days), to: addDays(s.to, days) })
export const spansOn = (spans: readonly Span[], date: string): Span[] => spans.filter((s) => s.from <= date && date <= s.to)
