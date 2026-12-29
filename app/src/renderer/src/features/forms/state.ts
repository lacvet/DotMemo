/** 최근에 쓴 양식과, 창에 보일 빈칸 줄 */
import type { FormBlank, FormPick, FormRow, FormValue, ListField } from '../../../../shared/form/types'
import type { Filled } from '../../../../shared/form/values'
import { api } from '../../lib/api'

export interface Recent { path: string; at: number; /** 빈칸 이름 → 정한 것 */ picks: Record<string, FormPick> }
const KEEP = 8
const TEXT_MAX = 200

export function readRecent(raw: string | undefined): Recent[] {
  try {
    const list: unknown = JSON.parse(raw || '[]')
    if (!Array.isArray(list)) return []
    return list.filter((r): r is Recent => typeof r?.path === 'string').map((r) => ({ path: r.path, at: Number(r.at) || 0, picks: r.picks && typeof r.picks === 'object' ? r.picks : {} }))
  } catch {
    return []
  }
}

/** 맨 앞으로 올린다. 직접 적은 글은 200자까지만 남긴다. 본문은 적지 않는다 */
export function keepRecent(list: readonly Recent[], path: string, picks: Record<string, FormPick>, at = Date.now()): Recent[] {
  const short: Record<string, FormPick> = {}
  for (const [name, p] of Object.entries(picks)) {
    if (!('text' in p)) short[name] = p
    else if (p.text.trim()) short[name] = { text: p.text.slice(0, TEXT_MAX) }
  }
  return [{ path, at, picks: short }, ...list.filter((r) => r.path !== path)].slice(0, KEEP)
}
export const saveRecent = (list: readonly Recent[]): Promise<void> => api.settings.set('v5_forms', JSON.stringify(list))
export const fileName = (path: string): string => path.split(/[\\/]/).pop() ?? path

export interface OneLine { kind: 'one'; key: string; blank: FormBlank; filled: Filled }
export interface ListLine { kind: 'list'; key: string; list: string; blanks: FormBlank[]; fields: ListField[]; filled: Filled; rows: FormRow[] }
export type Line = OneLine | ListLine

/** 양식에 나온 차례 그대로. 같은 목록의 빈칸은 한 줄로 묶는다 */
export function linesOf(blanks: readonly FormBlank[], filled: Record<string, Filled>): Line[] {
  const lines: Line[] = []
  const lists = new Map<string, ListLine>()
  for (const b of blanks) {
    const value = filled[b.name] ?? { from: 'none' as const }
    if (b.list === undefined) {
      lines.push({ kind: 'one', key: b.name, blank: b, filled: value })
      continue
    }
    let line = lists.get(b.list)
    if (!line) {
      line = { kind: 'list', key: `list:${b.list}`, list: b.list, blanks: [], fields: [], filled: value, rows: value.rows ?? [] }
      lists.set(b.list, line)
      lines.push(line)
    }
    line.blanks.push(b)
    if (b.field && !line.fields.includes(b.field)) line.fields.push(b.field)
  }
  return lines
}

export const valueText = (v: FormValue | undefined): string => (!v ? '' : 'text' in v ? v.text : v.markdown)
/** 고친 글을 먼저 본다 */
export const textOf = (line: OneLine, edits: Record<string, string>): string => edits[line.key] ?? valueText(line.filled.value)
export const isEmpty = (line: Line, edits: Record<string, string>): boolean => (line.kind === 'list' ? !line.rows.length : !textOf(line, edits).trim())

/** 저장할 값. mask는 개인정보를 가리는 함수다 */
export function payload(lines: readonly Line[], edits: Record<string, string>, mask: (t: string) => string): { values: Record<string, FormValue>; lists: Record<string, FormRow[]> } {
  const values: Record<string, FormValue> = {}
  const lists: Record<string, FormRow[]> = {}
  for (const line of lines) {
    if (line.kind === 'list') {
      lists[line.list] = line.rows.map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, mask(v)])))
      continue
    }
    const text = textOf(line, edits)
    if (!text.trim()) continue
    const markdown = line.filled.value && 'markdown' in line.filled.value
    values[line.key] = markdown ? { markdown: mask(text) } : { text: mask(text) }
  }
  return { values, lists }
}

/** 개인정보를 확인할 글 */
export const outgoing = (lines: readonly Line[], edits: Record<string, string>): string[] =>
  lines.flatMap((l) => (l.kind === 'list' ? l.rows.flatMap((r) => Object.values(r)) : [textOf(l, edits)])).filter(Boolean)
