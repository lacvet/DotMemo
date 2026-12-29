/** 표 아래 계산. 화면에 그려진 줄이 아니라 조건에 맞는 모든 줄을 센다. */
import type { EntrySummary, SummaryKind } from '../../../../../shared/types'
import { readValue, type Field, type ValueMap } from './fields'
import { type Msg, trLater } from '../../../../../shared/i18n'
import { monthDay, num, numericDate } from '../../../../../shared/i18n/dates'

export const SUMMARY_LABEL: Record<SummaryKind, Msg> = {
  count: trLater('개수'), filled: trLater('채워진 수'), empty: trLater('빈 수'), sum: trLater('합계'), avg: trLater('평균'), min: trLater('최소'), max: trLater('최대'), earliest: trLater('가장 이른 날'), latest: trLater('가장 늦은 날'), checked: trLater('완료 비율')
}
/** 좁은 칸에 쓰는 짧은 이름 */
export const SUMMARY_SHORT: Record<SummaryKind, Msg> = { ...SUMMARY_LABEL, filled: trLater('채움'), empty: trLater('빈 칸'), earliest: trLater('처음'), latest: trLater('마지막'), checked: trLater('완료') }

/** 모든 열에 쓰는 계산과 종류별 계산 */
export function summaryKinds(f: Field): [SummaryKind[], SummaryKind[]] {
  const own: SummaryKind[] = f.key === 'tasks' ? ['avg', 'min', 'max'] : f.kind === 'number' ? ['sum', 'avg', 'min', 'max'] : f.kind === 'date' ? ['earliest', 'latest'] : f.kind === 'bool' ? ['checked'] : []
  return [['count', 'filled', 'empty'], own]
}
/** 저장된 계산. 속성 종류가 바뀌었거나 모르는 값이면 없는 것으로 본다 */
export function summaryOf(f: Field, saved: Record<string, SummaryKind> | undefined): SummaryKind | null {
  const k = saved?.[f.key]
  return k && summaryKinds(f).some((l) => l.includes(k)) ? k : null
}

/** 계산할 값이 하나도 없으면 null */
export function summarize(kind: SummaryKind, f: Field, rows: readonly EntrySummary[], values: ValueMap): number | string | null {
  if (kind === 'count') return rows.length
  let n = 0
  let sum = 0
  let lo: number | string | null = null
  let hi: number | string | null = null
  for (const e of rows) {
    const v = readValue(e, f, values)
    if (v === null || v === false) continue
    n++
    if (typeof v === 'number') sum += v
    if (typeof v !== 'number' && typeof v !== 'string') continue
    if (lo === null || v < lo) lo = v
    if (hi === null || v > hi) hi = v
  }
  switch (kind) {
    case 'filled': return n
    case 'empty': return rows.length - n
    case 'sum': return n ? sum : null
    case 'avg': return n ? sum / n : null
    case 'min': case 'earliest': return lo
    case 'max': case 'latest': return hi
    // 하나라도 남았으면 100%로 보이지 않게 한다
    case 'checked': return rows.length ? (n === rows.length ? 100 : Math.min(99, Math.round((n / rows.length) * 100))) : null
  }
}
export function summaryText(kind: SummaryKind, f: Field, v: number | string | null): string {
  if (v === null) return '–'
  if (typeof v === 'string') {
    return Number(v.slice(0, 4)) === new Date().getFullYear() ? monthDay(v) : numericDate(v)
  }
  const text = num(v, { maximumFractionDigits: kind === 'avg' ? 2 : 3 })
  return kind === 'checked' || (f.key === 'tasks' && kind !== 'count' && kind !== 'filled' && kind !== 'empty') ? `${text}%` : text
}
