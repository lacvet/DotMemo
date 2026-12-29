/** 필터·정렬·묶기 순수 함수. 1만 건을 매번 다시 계산해도 빠르도록 조건을 먼저 함수로 바꿔 두고 한 번만 훑는다. */
import { addDays, localDate } from '../../../../../shared/text'
import type { EntryCreate, EntrySortKey, EntrySummary, PropertyValue, ViewConfig } from '../../../../../shared/types'
import { changeFor, mergeCreate, readValue, type Change, type Field, type FieldKind, type Value, type ValueMap } from './fields'
import { type Msg, tr, trLater } from '../../../../../shared/i18n'

export type Op =
  | 'contains' | 'notContains' | 'is' | 'isNot' | 'startsWith' | 'empty' | 'notEmpty'
  | 'eq' | 'ne' | 'gt' | 'gte' | 'lt' | 'lte'
  | 'before' | 'after' | 'onOrBefore' | 'onOrAfter' | 'within'
export interface Condition {
  field: string
  op: Op
  value?: string | string[] | number | boolean
}
export interface SortRule {
  field: string
  dir: 'asc' | 'desc'
}
export type DateUnit = 'relative' | 'day' | 'month'
/** 저장된 보기 설정. 공통 ViewConfig에 여러 조건·여러 정렬 등을 더한 것으로 같은 JSON 칸에 저장된다. */
export interface ViewCfg extends ViewConfig {
  match?: 'and' | 'or'
  conditions?: Condition[]
  sorts?: SortRule[]
  dateUnit?: DateUnit
  showEmpty?: boolean
  collapsed?: string[]
  /** 달력에 놓을 날짜 속성 */
  dateField?: string
  /** 타임라인 시작·끝 */
  startField?: string
  endField?: string
  scale?: 'week' | 'month' | 'quarter'
}

export const OPS: Record<FieldKind, readonly { op: Op; label: string }[]> = (() => {
  const e = [{ op: 'empty', label: tr('비어 있음') }, { op: 'notEmpty', label: tr('비어 있지 않음') }] as const
  const text = [{ op: 'contains', label: tr('포함') }, { op: 'notContains', label: tr('포함하지 않음') }, { op: 'is', label: tr('같음@@조건') }, { op: 'isNot', label: tr('같지 않음') }, { op: 'startsWith', label: tr('시작 문자') }, ...e] as const
  return {
    text, url: text,
    number: [{ op: 'eq', label: '=' }, { op: 'ne', label: '≠' }, { op: 'gt', label: '>' }, { op: 'gte', label: '≥' }, { op: 'lt', label: '<' }, { op: 'lte', label: '≤' }, ...e],
    select: [{ op: 'is', label: tr('다음 중 하나') }, { op: 'isNot', label: tr('다음이 아님') }, ...e],
    multi: [{ op: 'contains', label: tr('포함') }, { op: 'notContains', label: tr('포함하지 않음') }, ...e],
    date: [{ op: 'within', label: tr('기간') }, { op: 'is', label: tr('날짜 같음') }, { op: 'before', label: tr('이전@@날짜') }, { op: 'after', label: tr('이후@@날짜') }, { op: 'onOrBefore', label: tr('당일 또는 이전') }, { op: 'onOrAfter', label: tr('당일 또는 이후') }, ...e],
    bool: [{ op: 'is', label: tr('값') }]
  }
})()
export const RANGES = [
  { value: 'today', label: trLater('오늘') }, { value: 'thisWeek', label: trLater('이번 주') }, { value: 'thisMonth', label: trLater('이번 달') },
  { value: 'past7', label: trLater('지난 7일') }, { value: 'past30', label: trLater('지난 30일') }, { value: 'next7', label: trLater('다음 7일') }, { value: 'overdue', label: trLater('오늘 이전') }
] as const
export type Range = (typeof RANGES)[number]['value']

const dayOf = (date: string): number => { const [y, m, d] = date.split('-').map(Number); return new Date(y!, m! - 1, d!).getDay() }
/** 월 달력과 히트맵을 그릴 때의 첫 칸. 벽에 거는 달력처럼 일요일이다 */
export const gridStart = (date: string): string => addDays(date, -dayOf(date))
/** '이번 주', '다음 주'를 계산할 때의 첫날. 보고서와 주간 시간표처럼 월요일이다 */
export const workWeekStart = (date: string): string => addDays(date, -((dayOf(date) + 6) % 7))
export const nextMonday = (date: string): string => addDays(workWeekStart(date), 7)
export function rangeOf(r: string, today: string): [string, string] {
  switch (r as Range) {
    case 'today': return [today, today]
    case 'thisWeek': return [workWeekStart(today), addDays(workWeekStart(today), 6)]
    case 'thisMonth': return [`${today.slice(0, 7)}-01`, `${today.slice(0, 7)}-31`]
    case 'past7': return [addDays(today, -6), today]
    case 'past30': return [addDays(today, -29), today]
    case 'next7': return [today, addDays(today, 7)]
    case 'overdue': return ['0000', addDays(today, -1)]
    default: return ['0000', '9999']
  }
}

const norm = (s: string): string => s.normalize('NFC').toLowerCase()
const needsValue = (op: Op): boolean => op !== 'empty' && op !== 'notEmpty'
/** 값을 아직 고르지 않은 조건은 적용하지 않는다 */
export function isComplete(c: Condition): boolean {
  if (!needsValue(c.op)) return true
  const v = c.value
  return v !== undefined && v !== '' && !(Array.isArray(v) && !v.length) && !(typeof v === 'number' && Number.isNaN(v))
}

function predicate(c: Condition, f: Field, values: ValueMap, today: string): (e: EntrySummary) => boolean {
  const get = (e: EntrySummary): Value => readValue(e, f, values)
  if (c.op === 'empty') return (e) => get(e) === null
  if (c.op === 'notEmpty') return (e) => get(e) !== null
  if (f.kind === 'bool') {
    const want = c.value === true || c.value === 'true'
    return (e) => get(e) === want
  }
  if (f.kind === 'number') {
    const n = Number(c.value)
    const test: Partial<Record<Op, (x: number) => boolean>> = { eq: (x) => x === n, ne: (x) => x !== n, gt: (x) => x > n, gte: (x) => x >= n, lt: (x) => x < n, lte: (x) => x <= n }
    const t = test[c.op] ?? (() => true)
    return (e) => {
      const x = get(e)
      return x === null ? c.op === 'ne' : t(x as number)
    }
  }
  if (f.kind === 'date') {
    const [a, b] = c.op === 'within' ? rangeOf(String(c.value), today) : ['', '']
    const d = c.value === 'today' ? today : String(c.value)
    const test: Partial<Record<Op, (x: string) => boolean>> = { within: (x) => x >= a && x <= b, is: (x) => x === d, before: (x) => x < d, after: (x) => x > d, onOrBefore: (x) => x <= d, onOrAfter: (x) => x >= d }
    const t = test[c.op] ?? (() => true)
    return (e) => {
      const x = get(e)
      return x !== null && t(x as string)
    }
  }
  if (f.kind === 'select' || f.kind === 'multi') {
    const want = new Set(Array.isArray(c.value) ? c.value : [String(c.value)])
    // 태그는 상위를 고르면 하위(업무 → 업무/개발)도 포함한다
    const hit = (x: string): boolean => want.has(x) || (f.key === 'tags' && [...want].some((w) => x.startsWith(`${w}/`)))
    const neg = c.op === 'isNot' || c.op === 'notContains'
    return (e) => {
      const x = get(e)
      const ok = x !== null && (Array.isArray(x) ? x.some(hit) : hit(String(x)))
      return neg ? !ok : ok
    }
  }
  const q = norm(String(c.value))
  const test: Partial<Record<Op, (x: string) => boolean>> = { contains: (x) => x.includes(q), notContains: (x) => !x.includes(q), is: (x) => x === q, isNot: (x) => x !== q, startsWith: (x) => x.startsWith(q) }
  const t = test[c.op] ?? (() => true)
  return (e) => t(norm(String(get(e) ?? '')))
}

export function filterEntries(list: readonly EntrySummary[], cfg: Pick<ViewCfg, 'match' | 'conditions'>, fields: ReadonlyMap<string, Field>, values: ValueMap, today = localDate()): EntrySummary[] {
  const tests = (cfg.conditions ?? []).flatMap((c) => {
    const f = fields.get(c.field)
    return f && isComplete(c) ? [predicate(c, f, values, today)] : []
  })
  if (!tests.length) return [...list]
  return list.filter(cfg.match === 'or' ? (e) => tests.some((t) => t(e)) : (e) => tests.every((t) => t(e)))
}

/** 빠른 검색: 공백으로 나눈 모든 단어가 제목·미리보기·태그·프로젝트 중 어딘가에 있어야 한다 */
export function searchEntries(list: readonly EntrySummary[], query: string, projectName: (id: string | null) => string, bodyHits?: ReadonlySet<string>): EntrySummary[] {
  const words = norm(query).split(/\s+/).filter(Boolean)
  if (!words.length) return [...list]
  return list.filter((e) => {
    if (bodyHits?.has(e.id)) return true
    const hay = norm(`${e.title}\n${e.preview}\n${e.tags.map((t) => t.name).join(' ')}\n${projectName(e.projectId)}`)
    return words.every((w) => hay.includes(w))
  })
}

const collator = new Intl.Collator('ko', { numeric: true, sensitivity: 'base' })
function sortKey(e: EntrySummary, f: Field, values: ValueMap): string | number | null {
  if (f.key === 'updatedAt') return e.updatedAt
  if (f.key === 'createdAt') return e.createdAt
  const v = readValue(e, f, values)
  if (v === null) return null
  if (f.kind === 'select') {
    const i = f.options.findIndex((o) => o.id === v)
    return f.key === 'project' ? (f.options[i]?.label ?? null) : i
  }
  if (f.kind === 'multi') return (v as string[]).map((x) => f.options.find((o) => o.id === x)?.label ?? x).join(' ')
  return typeof v === 'boolean' ? +v : (v as string | number)
}

/** 전에 정렬한 차례로 늘어놓는다. 거의 정렬된 것을 다시 정렬하면 훨씬 빠르다. 전에 없던 기록은 뒤에 둔다 */
function arrange(list: readonly EntrySummary[], before: readonly EntrySummary[]): readonly EntrySummary[] {
  if (list.length < 500 || !before.length) return list
  const left = new Map(list.map((e) => [e.id, e]))
  const out: EntrySummary[] = []
  for (const { id } of before) {
    const e = left.get(id)
    if (!e) continue
    out.push(e)
    left.delete(id)
  }
  return left.size + out.length === list.length ? [...out, ...left.values()] : list
}
/** 고정한 기록이 항상 먼저, 빈 값은 방향과 무관하게 마지막. before는 전에 정렬한 결과로, 주면 빨라질 뿐 결과는 같다 */
export function sortEntries(
  given: readonly EntrySummary[], sorts: readonly SortRule[], fields: ReadonlyMap<string, Field>, values: ValueMap, pinnedFirst = true, before: readonly EntrySummary[] = []
): EntrySummary[] {
  const list = arrange(given, before)
  const rules = sorts.flatMap((s) => {
    const f = fields.get(s.field)
    return f ? [{ f, sign: s.dir === 'asc' ? 1 : -1, text: f.kind === 'text' || f.kind === 'url' || f.kind === 'multi' || f.key === 'project' }] : []
  })
  const rows = list.map((e) => ({ e, k: rules.map((r) => sortKey(e, r.f, values)) }))
  rows.sort((a, b) => {
    if (pinnedFirst && a.e.isPinned !== b.e.isPinned) return a.e.isPinned ? -1 : 1
    for (let i = 0; i < rules.length; i++) {
      const x = a.k[i]!
      const y = b.k[i]!
      if (x === y) continue
      if (x === null) return 1
      if (y === null) return -1
      const c = rules[i]!.text ? collator.compare(x as string, y as string) : x < y ? -1 : x > y ? 1 : 0
      if (c) return c * rules[i]!.sign
    }
    return a.e.createdAt < b.e.createdAt ? 1 : a.e.createdAt > b.e.createdAt ? -1 : a.e.id < b.e.id ? -1 : 1
  })
  return rows.map((r) => r.e)
}

/** 구버전 설정 sort_mode/sort_ascending → 기본 정렬. 구버전의 제목순은 '내림차순'일 때 A→Z였다. */
export function legacySort(settings: Record<string, string>): SortRule[] {
  const asc = settings['sort_ascending'] === 'true'
  switch (settings['sort_mode']) {
    case '수정일순': return [{ field: 'updatedAt', dir: asc ? 'asc' : 'desc' }]
    case '제목순': return [{ field: 'title', dir: asc ? 'desc' : 'asc' }]
    case '단어수순': return [{ field: 'wordCount', dir: asc ? 'asc' : 'desc' }]
    default: return [{ field: 'entryDate', dir: asc ? 'asc' : 'desc' }]
  }
}
export function effectiveSorts(cfg: ViewCfg, settings: Record<string, string>): SortRule[] {
  if (cfg.sorts?.length) return cfg.sorts
  if (cfg.sort && cfg.sort !== 'manual') return [{ field: cfg.sort, dir: cfg.ascending ? 'asc' : 'desc' }]
  return legacySort(settings)
}
const SORT_KEYS: readonly string[] = ['entryDate', 'updatedAt', 'createdAt', 'title', 'priority', 'wordCount'] satisfies EntrySortKey[]
/** 여러 정렬을 저장할 때 공통 형식(sort/ascending)에도 첫 기준을 남긴다 */
export function withSorts(cfg: ViewCfg, sorts: SortRule[]): ViewCfg {
  const first = sorts[0]
  const known = first && SORT_KEYS.includes(first.field)
  return { ...cfg, sorts: sorts.length ? sorts : undefined, sort: known ? (first.field as EntrySortKey) : undefined, ascending: known ? first.dir === 'asc' : undefined }
}

export interface Group {
  key: string
  label: string
  color?: string
  entries: EntrySummary[]
}
export const EMPTY_LABEL: Record<string, Msg> = { project: trLater('미분류'), tags: trLater('태그 없음') }

function dateBucket(d: string, unit: DateUnit, today: string): { key: string; label: string; rank: string } {
  const month = (): { key: string; label: string; rank: string } => ({ key: d.slice(0, 7), label: tr('{d}년 {d2}월', { d: Number(d.slice(0, 4)), d2: Number(d.slice(5, 7)) }), rank: d.slice(0, 7) })
  if (unit === 'month') return month()
  if (unit === 'day') return { key: d, label: d, rank: d }
  if (d > today) return { key: 'future', label: tr('예정'), rank: '9' }
  if (d === today) return { key: 'today', label: tr('오늘'), rank: '8' }
  if (d === addDays(today, -1)) return { key: 'yesterday', label: tr('어제'), rank: '7' }
  if (d > addDays(today, -8)) return { key: 'past7', label: tr('지난 7일'), rank: '6' }
  if (d > addDays(today, -31)) return { key: 'past30', label: tr('지난 30일'), rank: '5' }
  // 실제 연도('2…')보다 위의 고정 묶음이 항상 크도록 '4-'를 붙인다
  return { ...month(), rank: `4-${d.slice(0, 7)}` }
}

export interface GroupOptions {
  unit?: DateUnit
  /** 기록이 없는 선택지도 묶음으로 보여 준다 */
  showEmpty?: boolean
  /** 날짜 묶음의 방향 */
  ascending?: boolean
  today?: string
}
/** 정렬된 목록을 묶는다. 묶음 안 순서는 유지한다. 여러 값(태그)은 각 묶음에 모두 들어간다. */
export function groupEntries(list: readonly EntrySummary[], f: Field, values: ValueMap, o: GroupOptions = {}): Group[] {
  const today = o.today ?? localDate()
  const groups = new Map<string, Group & { rank: string | number }>()
  const add = (key: string, make: () => Omit<Group, 'entries' | 'key'> & { rank: string | number }, e?: EntrySummary): void => {
    let g = groups.get(key)
    if (!g) groups.set(key, (g = { key, ...make(), entries: [] }))
    if (e) g.entries.push(e)
  }
  const index = new Map(f.options.map((x, i) => [x.id, i]))
  // 우선순위는 긴급한 것부터 보여 준다
  const rankOf = (i: number): number => (f.key === 'priority' ? f.options.length - i : i)
  const option = (id: string) => () => {
    const i = index.get(id)
    const x = i === undefined ? undefined : f.options[i]
    return { label: x?.label ?? id, color: x?.color, rank: i === undefined ? 9998 : rankOf(i) }
  }
  const none = (): { label: string; rank: number } => ({ label: EMPTY_LABEL[f.key] ? tr(EMPTY_LABEL[f.key]!) : tr('{label} 없음', { label: f.label }), rank: 9999 })
  if (o.showEmpty && (f.kind === 'select' || f.kind === 'multi')) {
    for (const x of f.options) add(x.id, option(x.id))
    if (f.nullable) add('', none)
  }
  for (const e of list) {
    const v = readValue(e, f, values)
    if (f.kind === 'bool') add(String(v === true), () => ({ label: v ? f.label : tr('{label} 아님', { label: f.label }), rank: v ? 0 : 1 }), e)
    else if (v === null) add('', none, e)
    else if (f.kind === 'date') {
      const b = dateBucket(v as string, o.unit ?? 'relative', today)
      add(b.key, () => b, e)
    } else if (Array.isArray(v)) for (const x of v) add(x, option(x), e)
    else add(String(v), f.kind === 'select' ? option(String(v)) : () => ({ label: String(v), rank: 0 }), e)
  }
  const out = [...groups.values()]
  const dated = f.kind === 'date'
  out.sort((a, b) => {
    if (a.key === '' || b.key === '') return a.key === b.key ? 0 : a.key === '' ? 1 : -1
    if (dated) return (a.rank < b.rank ? 1 : a.rank > b.rank ? -1 : 0) * (o.ascending ? -1 : 1)
    if (f.kind === 'text' || f.kind === 'url') return collator.compare(a.label, b.label)
    if (f.kind === 'number') return Number(a.key) - Number(b.key)
    return (a.rank as number) - (b.rank as number)
  })
  return out.map(({ rank: _rank, ...g }) => g)
}

/** 묶음 key가 뜻하는 값. 날짜의 상대 묶음처럼 하나로 정할 수 없으면 undefined */
export function groupValue(f: Field, key: string, today = localDate()): Value | undefined {
  if (f.kind === 'bool') return key === 'true'
  if (key === '') return f.nullable ? null : undefined
  if (f.kind === 'date') return /^\d{4}-\d{2}-\d{2}$/.test(key) ? key : key === 'today' ? today : key === 'yesterday' ? addDays(today, -1) : undefined
  if (f.kind === 'number') return Number(key)
  if (f.kind === 'multi') return [key]
  return key
}
/** 묶음 사이로 옮길 때의 쓰기. 여러 값 속성은 떠난 묶음의 값만 빼고 나머지는 유지한다. */
export function moveChange(e: EntrySummary, f: Field, values: ValueMap, from: string, to: string): Change | null {
  if (from === to || !f.editable) return null
  const next = groupValue(f, to)
  if (next === undefined) return null
  if (f.kind !== 'multi') return changeFor(f, next)
  const cur = (readValue(e, f, values) as string[] | null) ?? []
  const list = to === '' ? [] : [...new Set([...cur.filter((x) => x !== from), to])]
  return changeFor(f, list.length ? list : null)
}

/** 새 기록이 지금 보기에 바로 나타나도록 '그리고' 조건에서 정할 수 있는 값을 채운다 */
export function createFrom(base: EntryCreate, cfg: ViewCfg, fields: ReadonlyMap<string, Field>, extra: readonly (Change | null)[] = [], today = localDate()): { data: EntryCreate; props: { id: string; value: PropertyValue }[] } {
  const implied = cfg.match === 'or' ? [] : (cfg.conditions ?? []).filter(isComplete).map((c): Change | null => {
    const f = fields.get(c.field)
    if (!f) return null
    if (f.kind === 'select' && c.op === 'is') return changeFor(f, (Array.isArray(c.value) ? c.value[0] : String(c.value)) ?? null)
    if (f.kind === 'multi' && c.op === 'contains') return changeFor(f, Array.isArray(c.value) ? c.value.slice(0, 1) : [String(c.value)])
    if (f.kind === 'bool' && c.op === 'is') return c.value === true || c.value === 'true' ? changeFor(f, true) : null
    if (f.kind === 'date' && c.op === 'is') return changeFor(f, c.value === 'today' ? today : String(c.value))
    if (f.kind === 'date' && c.op === 'within') {
      const [a, b] = rangeOf(String(c.value), today)
      return changeFor(f, today >= a && today <= b ? today : b)
    }
    return null
  })
  return mergeCreate(base, [...implied, ...extra])
}
