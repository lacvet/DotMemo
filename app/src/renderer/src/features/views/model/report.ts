/** 보고서 화면의 기간과 고른 것 */
import { lang, type Msg, named, tr, trLater } from '../../../../../shared/i18n'
import { yearMonth } from '../../../../../shared/i18n/dates'
import { addDays, dateRange, localDate, parseDate } from '../../../lib/format'
import { REPORT_SECTIONS, type ReportOptions, type ReportPick, type ReportSection } from '../../../../../shared/types'
import { REVIEW_TITLE, type ReviewKind } from '../../../../../shared/review-kinds'
import type { DraftKind } from '../page-view'

/** 구버전과 같이 주는 월요일에 시작한다 */
export function reportPeriod(kind: DraftKind, offset: number, today = localDate()): { anchor: string; label: string; title: string } {
  if (kind === 'weekly') {
    const from = addDays(today, -((parseDate(today).getDay() + 6) % 7) + offset * 7)
    const label = dateRange(from, addDays(from, 6), today)
    // 한국어에서는 해를 넘기는 주의 끝에 연도를 적지 않는다
    return { anchor: from, label: lang() === 'ko' ? label.replace(/– \d+년 /, '– ') : label, title: tr('주간 보고서 {date}', { date: from }) }
  }
  const t = parseDate(today)
  const d = new Date(t.getFullYear(), t.getMonth() + offset, 1)
  const anchor = localDate(d)
  return { anchor, label: yearMonth(anchor), title: tr('월간 보고서 {year}년 {month}월', { year: anchor.slice(0, 4), month: anchor.slice(5, 7) }) }
}

/** 주간과 월간 보고서의 끝날. anchor는 첫날이다 */
export function periodEnd(kind: DraftKind, anchor: string): string {
  if (kind === 'weekly') return addDays(anchor, 6)
  const t = parseDate(anchor)
  return localDate(new Date(t.getFullYear(), t.getMonth() + 1, 0))
}

const SPAN: Record<ReviewKind, number> = { quarter: 3, half: 6, year: 12 }
/** 분기, 반기, 해의 처음과 끝. 한 해를 넘지 않는다 */
export function reviewPeriod(kind: ReviewKind, offset: number, today = localDate()): { from: string; to: string; label: string; title: string } {
  const t = parseDate(today)
  const size = SPAN[kind]
  const first = new Date(t.getFullYear(), (Math.floor(t.getMonth() / size) + offset) * size, 1)
  const [y, m] = [first.getFullYear(), first.getMonth()]
  const year = String(y)
  const label = kind === 'quarter' ? tr('{year}년 {n}분기', { year, n: m / 3 + 1 }) : kind === 'year' ? tr('{year}년', { year }) : m ? tr('{year}년 하반기', { year }) : tr('{year}년 상반기', { year })
  return { from: localDate(first), to: localDate(new Date(y, m + size, 0)), label, title: `${tr(REVIEW_TITLE[kind])} ${label}` }
}

const LABEL: Record<ReportSection, Msg> = {
  status: trLater('프로젝트 현황'), done: trLater('금주 실적'), decisions: trLater('정한 것'), open: trLater('진행 중@@보고서'), next: trLater('차주 계획'), issues: trLater('이슈'), stats: trLater('기록 수와 단어 수')
}
/** 보고서에 나오는 순서대로. 월간에는 다음 달 계획이 없다 */
export const sectionsOf = (kind: DraftKind): { id: ReportSection; label: string }[] =>
  named<{ id: ReportSection; label: Msg }>(kind === 'weekly'
    ? REPORT_SECTIONS.map((id) => ({ id, label: LABEL[id] }))
    : [{ id: 'status', label: LABEL.status }, { id: 'done', label: trLater('완료한 일') }, { id: 'decisions', label: LABEL.decisions }, { id: 'issues', label: LABEL.issues }, { id: 'open', label: trLater('할 일') }, { id: 'stats', label: LABEL.stats }])

/** 5.5까지는 고른 것을 이 컴퓨터의 설정에만 적었다. 5.6에서 처음 바꾸기 전까지 이어서 쓴다 */
export const pickFromSettings = (s: Record<string, string>): ReportPick => {
  const off = (key: string): string[] => (s[key] ?? '').split(',').filter(Boolean)
  return { weekly: off('v5_report_weekly_off'), monthly: off('v5_report_monthly_off'), projects: off('v5_report_projects_off'), links: s['v5_report_links'] !== 'false' }
}
/** 실적에 넣을 글. 주간과 월간을 따로 고른다 */
export interface TextPick { journal: boolean; notes: boolean; brief: boolean }
export const textOf = (pick: ReportPick, kind: DraftKind): TextPick => kind === 'weekly'
  ? { journal: pick.journal === true, notes: pick.notes === true, brief: pick.brief === true }
  : { journal: pick.month?.journal === true, notes: pick.month?.notes === true, brief: pick.month?.brief !== false }
export const withText = (pick: ReportPick, kind: DraftKind, change: Partial<TextPick>): ReportPick =>
  kind === 'weekly' ? { ...pick, ...change } : { ...pick, month: { ...pick.month, ...change } }
/** 보고서를 만들 때 넘길 것. 고르지 않은 것은 넘기지 않는다 */
export function textOptions(pick: ReportPick, kind: DraftKind): Pick<ReportOptions, 'journal' | 'notes' | 'brief' | 'figures'> {
  const { journal, notes, brief } = textOf(pick, kind)
  return { ...(journal && { journal }), ...(notes && { notes }), ...(notes && brief && { brief }), ...((journal || notes) && pick.figures === false && { figures: false }) }
}
/** 복사한 글에는 들어가지 않는 그림이 있는지. 코드로 그린 그림도 센다 */
export const hasPictures = (md: string): boolean => /!\[[^\]\n]*\]\(|^\s*(?:`{3,}|~{3,})(?:mermaid|svg|html?)\b|<(?:img|svg)\b|<[a-z][^>\n]*\sstyle=/im.test(md)
/** 미분류를 저장할 때 쓰는 이름 */
export const NO_PROJECT = '-'
