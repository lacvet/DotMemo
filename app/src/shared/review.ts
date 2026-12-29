/**
 * 분기, 반기, 연간 정리. 한 해의 기록은 수천 줄이라 이름이 같은 일을 묶고, 보일 줄을 달마다 고르게 뽑는다.
 * 세고 묶고 고르기만 한다. 점수를 매기거나 문장을 짓지 않는다.
 */
import { listed, type Msg, tr, trLater } from './i18n'
import { monthName, num, slashDay } from './i18n/dates'
import { REVIEW_TITLE, type ReviewKind } from './review-kinds'
import type { Review, ReviewLine, ReviewPart, ReviewProject } from './types'

/** 화면과 글에 나오는 순서. 정한 것은 적고 오래 남으므로 앞에 둔다 */
export const REVIEW_PARTS: readonly { id: ReviewPart; label: Msg }[] = [{ id: 'decisions', label: trLater('정한 것') }, { id: 'done', label: trLater('끝낸 일') }, { id: 'meetings', label: trLater('회의') }]
/**
 * 앱이 만들어 기록으로 남긴 보고서와 정리의 첫 줄. 다시 읽으면 같은 내용이 되풀이된다.
 * 다른 언어의 화면에서 남긴 것도 맞추어 오므로 다섯 언어를 모두 읽는다. 제목의 번역을 바꾸면 예전 것도 여기에 남겨 둔다
 */
export const SAVED_REPORT = new RegExp(`^# (?:${[
  '(?:주간|월간) 보고서', '(?:분기|반기|연간) 정리', '(?:Weekly|Monthly) report', '(?:Quarterly|Half-year|Annual) review',
  '(?:週間|月間)レポート', '(?:四半期|半期|年間)のまとめ', '[周月]报', '(?:季度|半年|年度)总结', 'Báo cáo (?:tuần|tháng)', 'Tổng kết (?:quý|nửa năm|năm)'
].join('|')}) -- `)
/** 제목을 적지 않은 회의. 꼽은 것의 열쇠에 들어가므로 이 글로 두고 보일 때 옮긴다 */
export const NO_TITLE = '제목 없는 회의'
export const lineText = (l: Pick<ReviewLine, 'text'>): string => (l.text === NO_TITLE ? tr('제목 없는 회의') : l.text)
/** 프로젝트가 없는 기록의 묶음은 이름을 화면에서 붙인다 */
export const projectName = (p: Pick<ReviewProject, 'id' | 'name'>): string => (p.id === null ? tr('미분류') : p.name)

// ── 이름에서 날짜 떼기 ──
const YEAR = '(?:(?<y>(?:20)?\\d{2})(?:년 ?|[-./] ?))?'
/** 2026-12-21, 12/21, 12월 21일 */
const DAY = `${YEAR}(?<m>\\d{1,2})(?:월 ?|[-./] ?)(?<d>\\d{1,2})(?:일|\\.)?`
const PACKED = '(?<py>20\\d{2})(?<pm>0[1-9]|1[0-2])(?<pd>0[1-9]|[12]\\d|3[01])'
/** 12월 3주차, 12월, 51주차, 4분기, 상반기 */
const SPAN = '(?:(?:20)?\\d{2}년 ?)?(?:\\d{1,2}월(?: ?(?:\\d|첫째|둘째|셋째|넷째|다섯째|마지막) ?주차?)?|\\d{1,2}주차|[1-4]분기|[상하]반기)'
const WEEKDAY = '(?: ?\\([일월화수목금토](?:요일)?\\)| [일월화수목금토]요일)?'
const FRONT = new RegExp(`^[[(]?(?:${PACKED}|${DAY}|${SPAN})${WEEKDAY}[\\])]?(?:\\s*[:_]\\s*|\\s+(?:- )?)(?=\\S)`)
const BACK = new RegExp(`(?:\\s+(?:- )?|[_:]\\s*)[[(]?(?:${PACKED}|${DAY}|${SPAN})${WEEKDAY}[\\])]?(?: \\(\\d{1,2}\\))?$`)
const ONLY = new RegExp(`^[[(]?(?:${PACKED}|${DAY}|${SPAN})${WEEKDAY}[\\])]?$`)
/** 숫자로만 적은 날짜는 그 일을 한 날과 가까울 때만 날짜로 본다. '버전 5.7'과 '버전 5.8'은 다른 일이다 */
const NEAR = 31 * 864e5
function isDay(g: Record<string, string | undefined>, on: string): boolean {
  const [m, d] = [g['m'] ?? g['pm'], g['d'] ?? g['pd']]
  if (!m || !d) return true
  const at = Date.parse(on)
  const y = g['y'] ?? g['py']
  const years = y ? [Number(y.length === 2 ? `20${y}` : y)] : [-1, 0, 1].map((n) => Number(on.slice(0, 4)) + n)
  return years.some((n) => {
    const t = Date.UTC(n, Number(m) - 1, Number(d))
    return new Date(t).getUTCDate() === Number(d) && Math.abs(t - at) <= NEAR
  })
}
/** 되풀이하는 일의 이름에 붙은 날짜를 뗀다: '주간 보고 12/21' → '주간 보고'. 날짜뿐이면 그대로 둔다 */
export function bareName(text: string, on: string): string {
  if (ONLY.test(text)) return text
  let t = text
  for (const re of [BACK, FRONT]) {
    const m = re.exec(t)
    if (m && isDay(m.groups!, on)) t = t.replace(re, '').trim() || t
  }
  return t
}
export const nameKey = (name: string): string => name.normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim()

export interface Found { text: string; date: string; entryId: string }
/** 이름이 같은 일을 한 줄로 묶는다. 같은 날 두 곳에 적은 일은 한 번으로 센다. once면 처음 것만 남긴다(정한 것) */
export function mergeLines(found: readonly Found[], once = false): ReviewLine[] {
  const by = new Map<string, { line: ReviewLine; bare: string; same: boolean }>()
  for (const f of [...found].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))) {
    const bare = once ? f.text : bareName(f.text, f.date)
    const key = nameKey(bare)
    const hit = by.get(key)
    if (!hit) by.set(key, { line: { key, text: f.text, dates: [f.date], entryId: f.entryId }, bare, same: true })
    else if (!once && hit.line.dates.at(-1) !== f.date) {
      hit.same &&= hit.line.text === f.text
      hit.line.dates.push(f.date)
      hit.line.entryId = f.entryId
      if (!hit.same) hit.line.text = bare
    }
  }
  return [...by.values()].map((x) => x.line)
}

// ── 보일 줄 고르기 ──
/** 고르게 n개. 앞과 뒤가 빠지지 않게 처음과 끝에서 같은 만큼 들어간다 */
const spread = <T>(list: readonly T[], n: number): T[] => (n >= list.length ? [...list] : Array.from({ length: n }, (_, i) => list[Math.floor(((i + 0.5) * list.length) / n)]!))
/** 꼽은 것을 모두 두고, 나머지는 달마다 한 줄씩 돌아가며 채운다. 한 달에 몰아서 한 일이 다른 달을 밀어내지 않는다 */
export function pickLines(lines: readonly ReviewLine[], limit: number, picked: (l: ReviewLine) => boolean): { shown: ReviewLine[]; hidden: number } {
  const mine = lines.filter(picked)
  if (!limit || lines.length <= limit) return { shown: [...mine, ...lines.filter((l) => !picked(l))], hidden: 0 }
  const months = [...Map.groupBy(lines.filter((l) => !picked(l)), (l) => l.dates[0]!.slice(0, 7)).values()]
  const rest = new Set<ReviewLine>()
  let left = Math.max(0, limit - mine.length)
  for (let i = 0; left > 0; i++) {
    const row = spread(months.flatMap((m) => m.slice(i, i + 1)), left)
    for (const l of row) rest.add(l)
    left -= row.length
  }
  const shown = [...mine, ...lines.filter((l) => rest.has(l))]
  return { shown, hidden: lines.length - shown.length }
}
/** 한 달만 본다. '2026-11' */
export function onlyMonth(r: Review, month: string | null): Review {
  if (!month) return r
  const cut = (list: ReviewLine[]): ReviewLine[] =>
    list.flatMap((l) => { const dates = l.dates.filter((d) => d.startsWith(month)); return dates.length ? [{ ...l, dates }] : [] }).sort((a, b) => (a.dates[0]! < b.dates[0]! ? -1 : a.dates[0]! > b.dates[0]! ? 1 : 0))
  return { ...r, projects: r.projects.map((p) => ({ ...p, done: cut(p.done), decisions: cut(p.decisions), meetings: cut(p.meetings) })).filter((p) => p.done.length || p.decisions.length || p.meetings.length) }
}
export const countOf = (lines: readonly ReviewLine[]): number => lines.reduce((n, l) => n + l.dates.length, 0)
export const totalOf = (r: Review, part: ReviewPart): number => r.projects.reduce((n, p) => n + countOf(p[part]), 0)
/** '2026-10'부터 달마다의 수 */
export function monthsOf(r: Review): string[] {
  const out: string[] = []
  for (let [y, m] = r.from.split('-').map(Number) as [number, number]; ; m === 12 ? [y, m] = [y + 1, 1] : m++) {
    const at = `${y}-${String(m).padStart(2, '0')}`
    if (at > r.to.slice(0, 7)) return out
    out.push(at)
  }
}
export function byMonth(lines: readonly ReviewLine[]): Map<string, number> {
  const out = new Map<string, number>()
  for (const l of lines) for (const d of l.dates) out.set(d.slice(0, 7), (out.get(d.slice(0, 7)) ?? 0) + 1)
  return out
}
/** '2/23', 여러 번이면 '1월–12월' */
export function whenOf({ dates }: Pick<ReviewLine, 'dates'>): string {
  const [a, b] = [dates[0]!, dates.at(-1)!]
  if (dates.length === 1) return slashDay(a)
  return a.slice(0, 7) === b.slice(0, 7) ? monthName(a) : `${monthName(a)}–${monthName(b)}`
}
const joined = (list: string[], sep?: string): string => (sep ? list.join(sep) : listed(list))
const labelOf = (id: ReviewPart): string => tr(REVIEW_PARTS.find((x) => x.id === id)!.label)
export const countsText = (p: Pick<ReviewProject, ReviewPart>, parts: readonly ReviewPart[], sep?: string): string =>
  joined((['done', 'decisions', 'meetings'] as const).filter((x) => parts.includes(x) && p[x].length).map((x) => `${labelOf(x)} ${num(countOf(p[x]))}`), sep)

// ── 밖으로 내는 글 ──
export interface ReviewShape {
  kind: ReviewKind
  /** '2026년 4분기' */
  label: string
  parts: readonly ReviewPart[]
  /** 달마다의 수를 넣는다 */
  months: boolean
  /** 달라진 점을 적을 빈 줄을 넣는다 */
  blank: boolean
  open(projectId: string | null): boolean
  /** 화면에 보이는 줄. 화면과 글이 같은 함수를 쓴다 */
  lines(projectId: string | null, part: ReviewPart, list: readonly ReviewLine[]): { shown: ReviewLine[]; hidden: number }
  /** 줄 끝에 기록의 id를 [[id]]로 단다 */
  ids?: boolean
}
/** 화면의 글은 기호를 뗀 것이다. '5*3과 6*4'의 별표가 기울임이 되어 '53과 64'로 나가지 않게 한다 */
const literal = (text: string): string => text.replace(/(?<=[\p{L}\p{N}])\*(?=[\p{L}\p{N}])/gu, '\\*')
/**
 * 화면에 보이는 만큼의 Markdown. 제목에 수를 붙여 '정한 것 4'로 적으므로, 기록으로 남긴 글을 5.20까지의 버전이 정한 것으로 다시 모으지 않는다.
 */
export function reviewMarkdown(r: Review, s: ReviewShape): string {
  const parts = REVIEW_PARTS.filter((p) => s.parts.includes(p.id))
  const out = [`# ${tr(REVIEW_TITLE[s.kind])} -- ${s.label}`]
  const sum = listed((['done', 'decisions', 'meetings'] as const).filter((x) => s.parts.includes(x)).map((x) => `${labelOf(x)} ${num(totalOf(r, x))}`))
  if (sum) out.push('', sum)
  const months = monthsOf(r)
  if (s.months && parts.length && months.length > 1) {
    const counts = parts.map((p) => byMonth(r.projects.flatMap((x) => x[p.id])))
    out.push('', `| ${tr('달')} | ${parts.map((p) => tr(p.label)).join(' | ')} |`, `|---|${parts.map(() => '--:').join('|')}|`)
    for (const m of months) out.push(`| ${monthName(m)} | ${counts.map((c) => c.get(m) ?? 0).join(' | ')} |`)
  }
  for (const p of r.projects) {
    const text = countsText(p, s.parts)
    if (!text) continue
    out.push('', `## ${literal(projectName(p))}`, '', text)
    if (!s.open(p.id)) continue
    for (const { id } of parts) {
      if (!p[id].length) continue
      const { shown, hidden } = s.lines(p.id, id, p[id])
      out.push('', `### ${labelOf(id)} ${num(countOf(p[id]))}`, ...shown.map((l) => `- ${literal(lineText(l))} (${l.dates.length > 1 ? listed([tr('{n}번', { n: l.dates.length }), whenOf(l)]) : whenOf(l)})${s.ids ? ` [[${l.entryId}]]` : ''}`))
      if (hidden) out.push(`- ${tr('그 밖에 {n}줄', { n: num(hidden) })}`)
    }
    if (s.blank) out.push('', `### ${tr('달라진 점')}`, '- ')
  }
  return `${out.join('\n')}\n`
}
/** Excel에 넣을 표. 거르고 더하기 좋게 접은 것과 줄인 것까지 한 줄씩 모두 넣고, 날짜와 횟수를 칸으로 나눈다 */
export function reviewRows(r: Review, parts: readonly ReviewPart[]): string[][] {
  const kinds = REVIEW_PARTS.filter((p) => parts.includes(p.id))
  const lines = r.projects.flatMap((p) => kinds.flatMap(({ id, label }) => p[id].map((l) => [projectName(p), tr(label), lineText(l), l.dates[0]!, l.dates.length > 1 ? l.dates.at(-1)! : '', String(l.dates.length)])))
  return [[tr('프로젝트'), tr('종류'), tr('내용'), tr('날짜'), tr('마지막 날짜'), tr('횟수')], ...lines]
}

// ── 꼽은 것 ──
/** 꼽은 것 하나가 saved_views의 한 행이다. 두 컴퓨터에서 따로 꼽아도 모두 남는다(workdays.ts의 쉬는 날과 같다) */
export const PICK_SCOPE = 'report-picks'
export const pickName = (year: string, projectId: string | null, part: ReviewPart, key: string): string => `${year}|${projectId ?? '-'}|${part}|${key}`
/** 이름이 길어도 짧은 id가 되게 줄인다(53비트, cyrb53). 같은 일은 두 컴퓨터에서 같은 id가 된다 */
export function pickId(name: string): string {
  let [a, b] = [0xdeadbeef, 0x41c6ce57]
  for (let i = 0; i < name.length; i++) {
    const c = name.charCodeAt(i)
    a = Math.imul(a ^ c, 2654435761)
    b = Math.imul(b ^ c, 1597334677)
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909)
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909)
  return `v5-pick:${name.slice(0, 4)}:${(4294967296 * (2097151 & b) + (a >>> 0)).toString(36)}`
}
