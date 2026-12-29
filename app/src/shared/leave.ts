/**
 * 연차. 쓴 날마다 saved_views에 한 행으로 두고(LEAVE_SCOPE), 한 해에 받은 개수와 기준일도 같은 곳에 둔다.
 * 회사 쉬는 날(workdays.ts)과 같은 방식이라 DB의 모양이 바뀌지 않고, 맞추기가 두 컴퓨터의 연차를 행마다 합친다. 예전 버전은 이 행을 보이지 않는다.
 */
import { addDays } from './text'
import type { LeaveRow, SavedView } from './types'

export const LEAVE_SCOPE = 'leave'
/** 하루, 오전 반차, 오후 반차, 반반차 */
export const LEAVE_KINDS = ['day', 'am', 'pm', 'quarter'] as const
export type LeaveKind = (typeof LEAVE_KINDS)[number]
export const LEAVE_DAYS: Record<LeaveKind, number> = { day: 1, am: 0.5, pm: 0.5, quarter: 0.25 }
export interface Leave {
  id: string
  date: string
  kind: LeaveKind
  memo: string
}
export interface LeaveBook {
  /** 날짜순 */
  days: Leave[]
  /** 한 해가 시작하는 날. '03-01' */
  start: string
  /** 한 해에 받은 개수. 그해가 시작하는 해로 찾는다 */
  given: ReadonlyMap<number, number>
}
export interface LeaveYear {
  /** 이 해가 시작하는 해. 2026년 3월 1일부터면 2026 */
  year: number
  from: string
  to: string
  list: Leave[]
  /** 오늘까지 쓴 개수 */
  used: number
  /** 앞으로 쓰기로 한 개수 */
  planned: number
  given: number | null
  /** 받은 개수에서 쓴 것과 쓰기로 한 것을 뺀 것. 받은 개수를 적지 않았으면 null */
  left: number | null
}
export const FIRST_START = '03-01'
/** 한 번에 넣을 수 있는 가장 긴 기간(일) */
export const MAX_LEAVE_DAYS = 60
/** 같은 날을 두 컴퓨터에서 따로 적어도 한 행이 되도록 날짜로 id를 만든다 */
export const leaveId = (date: string): string => `v5-leave:${date}`
export const givenId = (year: number): string => `v5-leave-given:${year}`
export const START_ID = 'v5-leave-start'

const YMD = /^\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])$/
const real = (d: unknown): d is string => typeof d === 'string' && YMD.test(d) && !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().slice(0, 10) === d
/** 해마다 있는 날만 기준일로 쓴다. 2월 29일은 받지 않는다 */
export const isStart = (md: unknown): md is string => typeof md === 'string' && real(`2025-${md}`)
/** 받은 개수로 쓸 수 있는 값. 반반차까지 맞춘다 */
export const asGiven = (n: unknown): number | null => (typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 100 ? Math.round(n * 4) / 4 : null)

/** 다른 컴퓨터가 적은 행일 수 있어 읽을 수 있는 것만 받는다 */
export function readLeave(rows: readonly Pick<SavedView, 'id' | 'name' | 'config'>[]): LeaveBook {
  const days: Leave[] = []
  const given = new Map<number, number>()
  let start = FIRST_START
  for (const r of rows) {
    const c: Partial<LeaveRow> | undefined = r.config.leave
    if (real(c?.date)) days.push({ id: r.id, date: c.date, kind: LEAVE_KINDS.find((k) => k === c.kind) ?? 'day', memo: c.memo?.trim() ?? '' })
    else if (r.id === START_ID && isStart(c?.start)) start = c.start
    else if (typeof c?.year === 'number' && asGiven(c.given) !== null) given.set(c.year, asGiven(c.given)!)
  }
  days.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
  return { days, start, given }
}
/** 그날이 드는 연차의 해 */
export function yearOf(date: string, start: string): number {
  const y = Number(date.slice(0, 4))
  return date.slice(5) >= start ? y : y - 1
}
export function leaveYear(book: LeaveBook, year: number, today: string): LeaveYear {
  const from = `${year}-${book.start}`
  const to = addDays(`${year + 1}-${book.start}`, -1)
  const list = book.days.filter((d) => d.date >= from && d.date <= to)
  const sum = (l: readonly Leave[]): number => l.reduce((n, d) => n + LEAVE_DAYS[d.kind], 0)
  const used = sum(list.filter((d) => d.date <= today))
  const planned = sum(list) - used
  const given = book.given.get(year) ?? null
  return { year, from, to, list, used, planned, given, left: given === null ? null : given - used - planned }
}
export interface Joined {
  prev: boolean
  next: boolean
  /** 앞날과 메모까지 같다. 이어진 띠에서 이름을 한 번만 적는다 */
  same: boolean
}
/** 하루씩 이어서 쉬는 날. 달력에서 하나의 띠로 보인다 */
export function joinLeave(days: readonly Leave[]): Map<string, Joined> {
  const full = new Map(days.filter((d) => d.kind === 'day').map((d) => [d.date, d]))
  return new Map([...full.values()].map((d) => {
    const before = full.get(addDays(d.date, -1))
    return [d.date, { prev: !!before, next: full.has(addDays(d.date, 1)), same: before?.memo === d.memo }]
  }))
}
/** 기간 가운데 연차를 써야 하는 날. 주말, 공휴일, 회사 쉬는 날은 뺀다 */
export function leaveDates(from: string, to: string, isOff: (date: string) => boolean): string[] {
  const out: string[] = []
  for (let d = from, n = 0; d <= to && n < MAX_LEAVE_DAYS; d = addDays(d, 1), n++) if (!isOff(d)) out.push(d)
  return out
}
