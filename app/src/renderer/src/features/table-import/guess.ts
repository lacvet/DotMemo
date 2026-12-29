/** 열마다 무엇으로 넣을지 짐작한다. 순수 함수 */
import { tr } from '../../../../shared/i18n'
import type { PropertyDef } from '../../../../shared/types'
import type { Field } from '../views/model/fields'
import { parseCell, parseNumber, parseSheetDate } from '../views/model/sheet'

export const BASE_KEYS = ['title', 'entryDate', 'status', 'priority', 'tags', 'content'] as const
export type BaseKey = (typeof BASE_KEYS)[number]
export const NEW_TYPES = ['text', 'number', 'select', 'date', 'checkbox', 'url'] as const
export type NewType = (typeof NEW_TYPES)[number]
/** 열이 들어갈 곳 */
export type Target = BaseKey | `prop:${string}` | `new:${NewType}` | 'skip'
export interface Column { name: string | null; values: string[]; hidden: boolean }

const norm = (s: string): string => s.normalize('NFC').replace(/\s+/g, '').toLowerCase()
/** 열 이름으로 알아보는 말. 화면의 언어와 한국어, 영어 */
const aliases = (): [BaseKey, string[]][] => [
  ['title', ['제목', 'title', tr('제목')]],
  ['entryDate', ['날짜', 'date', tr('날짜')]],
  ['status', ['상태', 'status', tr('상태')]],
  ['priority', ['우선순위', 'priority', tr('우선순위')]],
  ['tags', ['태그', 'tags', tr('태그')]],
  ['content', ['본문', 'content', 'body', tr('본문')]]
]

const check = (kind: 'bool'): Field => ({ key: 'x', label: '', kind, options: [], editable: true, nullable: false })
const isBool = (s: string): boolean => parseCell(s, check('bool'), () => '') !== undefined
/** 숫자로 읽으면 앞자리 0이나 끝자리를 잃는 번호 */
const isCode = (s: string): boolean => /^[+-]?0\d/.test(s) || (/^[+-]?[\d,]+$/.test(s) && s.replace(/\D/g, '').length > 15)

/** 채워진 칸의 95% 이상이 맞는 종류 */
export function typeOf(values: readonly string[]): NewType {
  const filled = values.map((v) => v.trim()).filter(Boolean)
  if (!filled.length) return 'text'
  const most = (fits: (s: string) => boolean): boolean => filled.filter(fits).length >= filled.length * 0.95
  if (most((s) => parseSheetDate(s) !== null)) return 'date'
  if (most(isBool)) return 'checkbox'
  if (!filled.some(isCode) && most((s) => parseNumber(s) !== null)) return 'number'
  const distinct = new Set(filled).size
  if (distinct <= 12 && distinct < filled.length / 2 && filled.every((s) => !s.includes('\n') && s.length <= 100)) return 'select'
  if (most((s) => /^https?:\/\/\S+$/i.test(s))) return 'url'
  return 'text'
}

/** 제목으로 삼을 열: 글이 든 열 가운데 서로 다른 값이 가장 많은 첫 열 */
export function titleColumn(columns: readonly Column[], free: (i: number) => boolean): number {
  let best = -1
  let most = 0
  let any = -1
  columns.forEach((c, i) => {
    if (c.hidden || !free(i)) return
    const filled = c.values.map((v) => v.trim()).filter(Boolean)
    if (!filled.length) return
    if (any < 0) any = i
    const type = typeOf(filled)
    if (type !== 'text' && type !== 'select') return
    const distinct = new Set(filled).size
    if (distinct > most) { best = i; most = distinct }
  })
  return best >= 0 ? best : any
}

/** 새 속성을 만들 수 없을 때 따로 갈 곳이 없는 열. 잃지 않게 본문에 넣고, 값이 없거나 숨긴 열은 넣지 않는다 */
const leftover = (c: Column): Target => (!c.hidden && c.values.some((v) => v.trim()) ? 'content' : 'skip')

/** makeNew가 false면 새 속성을 만들지 않는다('미분류') */
export function guess(columns: readonly Column[], props: readonly PropertyDef[], makeNew: boolean): Target[] {
  const out = columns.map((): Target | null => null)
  const taken = new Set<Target>()
  const give = (i: number, t: Target): void => {
    out[i] = t
    if (t !== 'content') taken.add(t)
  }
  const names = aliases()
  columns.forEach((c, i) => {
    if (c.hidden) return give(i, 'skip')
    const name = c.name && norm(c.name)
    if (!name) return
    const base = names.find(([, words]) => words.some((w) => norm(w) === name))?.[0]
    if (base && !taken.has(base)) return give(i, base)
    const prop = props.find((p) => norm(p.name) === name && !taken.has(`prop:${p.id}`))
    if (prop) give(i, `prop:${prop.id}`)
  })
  if (!taken.has('title')) {
    const i = titleColumn(columns, (at) => out[at] === null)
    if (i >= 0) give(i, 'title')
  }
  return out.map((t, i): Target => {
    if (t !== null) return t
    const column = columns[i]!
    if (!makeNew) return leftover(column)
    return column.values.some((v) => v.trim()) ? `new:${typeOf(column.values)}` : 'skip'
  })
}

/**
 * 한 열의 곳을 바꾼다. 본문 말고는 한 곳에 한 열이다. 밀려난 열은 새 속성(텍스트)이 되고, 만들 수 없으면 본문이 된다.
 * 제목은 늘 하나라서, 제목 열을 다른 곳에 주면 다른 열이 제목이 된다. 될 열이 없으면 바꾸지 않는다
 */
export function retarget(targets: readonly Target[], columns: readonly Column[], at: number, to: Target, makeNew: boolean): Target[] {
  const out = [...targets]
  const was = out[at]!
  if (was === to) return out
  if (to !== 'skip' && to !== 'content' && !to.startsWith('new:')) {
    const held = out.indexOf(to)
    if (held >= 0) out[held] = makeNew ? 'new:text' : leftover(columns[held]!)
  }
  out[at] = to
  if (was === 'title' && !out.includes('title')) {
    const next = titleColumn(columns, (i) => i !== at)
    if (next < 0) return [...targets]
    out[next] = 'title'
  }
  return out
}
