/** 보기를 CSV로 바꾼다. 줄 끝은 CRLF이고 BOM은 파일을 쓸 때 붙인다. */
import { tr } from '../../../../../shared/i18n'
import type { OutCell, SheetOut } from '../../../../../shared/office/sheet'
import type { EntrySummary } from '../../../../../shared/types'
import { readValue, type Field, type ValueMap } from './fields'

const quote = (s: string): string => (/[",\n]|^\s|\s$/.test(s) ? `"${s.replace(/"/g, '""')}"` : s)
/** 엑셀이 수식으로 실행할 수 있는 글은 앞에 '를 붙여 글자로 남긴다. -5처럼 진짜 숫자는 그대로 둔다 */
export const noFormula = (s: string): string => (/^\s*[=+\-@＝＋－＠]/.test(s) && !/^[+-]?(\d+(\.\d+)?|\.\d+)(e[+-]?\d+)?$/.test(s) ? `'${s}` : s)
export const csvText = (s: string): string => quote(noFormula(s.replace(/\r\n?/g, '\n')))
function cell(e: EntrySummary, f: Field, values: ValueMap, label: (id: string) => string): string {
  const v = readValue(e, f, values)
  if (v === null) return ''
  if (typeof v === 'boolean') return v ? tr('예') : tr('아니요')
  if (typeof v === 'number') return f.key === 'tasks' ? `${v}%` : String(v)
  if (Array.isArray(v)) return v.map(label).join(', ')
  return f.kind === 'select' ? label(v) : v
}
/** 선택지의 이름을 찾을 수 있게 열마다 짝지운다 */
function columnsOf(fields: readonly Field[]): { f: Field; label: (id: string) => string }[] {
  return fields.map((f) => {
    const names = new Map(f.options.map((o) => [o.id, o.label]))
    return { f, label: (id: string) => names.get(id) ?? id }
  })
}
/** 보기의 열과 순서 그대로인 표. 첫 줄은 열 이름이다. 가릴 것을 가린 뒤에 csvOf로 적는다 */
export function viewRows(rows: readonly EntrySummary[], fields: readonly Field[], values: ValueMap): string[][] {
  const cols = columnsOf(fields)
  return [fields.map((f) => f.label), ...rows.map((e) => cols.map((c) => cell(e, c.f, values, c.label)))]
}
/** 같은 표를 값의 종류가 있는 칸으로. Excel에서 더하고 정렬할 수 있게 숫자, 날짜, 퍼센트는 값으로 둔다 */
export function viewCells(rows: readonly EntrySummary[], fields: readonly Field[], values: ValueMap, name: string): SheetOut {
  const cols = columnsOf(fields)
  const typed = (e: EntrySummary, f: Field, label: (id: string) => string): OutCell => {
    const v = readValue(e, f, values)
    if (v === null) return null
    if (typeof v === 'number') return f.key === 'tasks' ? { percent: v } : Number.isInteger(v) && Math.abs(v) >= 1e15 ? String(v) : v
    return f.kind === 'date' && typeof v === 'string' ? { day: v } : cell(e, f, values, label)
  }
  return { name, head: fields.map((f) => f.label), rows: rows.map((e) => cols.map((c) => typed(e, c.f, c.label))) }
}
export const csvOf = (rows: readonly (readonly string[])[]): string => rows.map((r) => `${r.map(csvText).join(',')}\r\n`).join('')
