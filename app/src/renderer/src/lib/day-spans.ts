/** 여러 날 일정. 셈은 shared/span에 있고 여기서는 읽고 적는 일만 한다 */
import { create } from 'zustand'
import { tr } from '../../../shared/i18n'
import { readSpans, shiftSpan, type Span, SPAN_COLORS, SPAN_SCOPE } from '../../../shared/span'
import type { SavedView } from '../../../shared/types'
import { api } from './api'
import { addDays, dateRange, friendlyDate } from './format'
import { useViews } from './queries'
import { toast, toastError } from './toast'

const made = new WeakMap<SavedView[], Span[]>()
const NONE: Span[] = []
export function useSpans(): Span[] {
  const rows = useViews(SPAN_SCOPE).data
  if (!rows) return NONE
  if (!made.has(rows)) made.set(rows, readSpans(rows))
  return made.get(rows)!
}
/** '12월 28일 – 30일'. 하루면 그날만 */
export const spanWhen = (s: Pick<Span, 'from' | 'to'>): string => (s.from === s.to ? friendlyDate(s.from) : dateRange(s.from, s.to))

const put = ({ id, title, from, to, color, memo }: Span): Promise<unknown> =>
  api.views.save({ id, scope: SPAN_SCOPE, type: 'list', sortOrder: 0, name: title, config: { span: { from, to, color, ...(memo && { memo }) } } })
/** before가 없으면 새로 넣은 것이고, after가 없으면 지운 것이다 */
async function change(before: Span | null, after: Span | null, message: string, undone?: () => void): Promise<boolean> {
  const to = (s: Span | null, id: string): Promise<unknown> => (s ? put(s) : api.views.remove(id))
  const { id } = (after ?? before)!
  try {
    await to(after, id)
    toast(message, { label: tr('실행 취소'), run: () => void to(before, id).then(undone).catch(toastError) })
    return true
  } catch (e) {
    toastError(e)
    return false
  }
}
export function saveSpan(s: Span, before: Span | null, undone?: () => void): Promise<boolean> {
  const said = before ? tr('일정 ‘{title}’을 고쳤습니다.', { title: s.title }) : tr('일정 ‘{title}’을 넣었습니다.', { title: s.title })
  return change(before, s, said, undone)
}
export const dropSpan = (s: Span): Promise<boolean> => change(s, null, tr('일정 ‘{title}’을 지웠습니다.', { title: s.title }))
export function moveSpan(s: Span, days: number): void {
  const next = shiftSpan(s, days)
  if (days) void change(s, next, tr('일정 ‘{title}’을 {date}로 옮겼습니다.', { title: s.title, date: spanWhen(next) }))
}

/** 고치는 창. was가 없으면 새로 넣는다 */
export const useSpanEdit = create<{ edit: { span: Span; was: Span | null } | null }>()(() => ({ edit: null }))
export const editSpan = (was: Span): void => useSpanEdit.setState({ edit: { span: was, was } })
export const newSpan = (date: string): void =>
  useSpanEdit.setState({ edit: { span: { id: crypto.randomUUID(), title: '', from: date, to: addDays(date, 1), color: SPAN_COLORS[0]!.value, memo: '' }, was: null } })
