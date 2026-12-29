/** 엑셀·구글 시트·Numbers에서 복사한 칸을 읽어 속성 값으로 바꾼다. 쓰기는 하지 않고 계획만 만든다. */
import type { EntrySummary, PropertyDef } from '../../../../../shared/types'
import { changeFor, readValue, type Change, type Field, type Value, type ValueMap } from './fields'

const tidy = (text: string): string => text.replace(/\0/g, '').replace(/\r\n?/g, '\n').replace(/\n$/, '')
/** 탭이나 줄바꿈이 있으면 여러 칸(또는 줄바꿈이 든 칸)이다. 아니면 값 하나로 본다 */
export const isGrid = (text: string): boolean => /[\t\n]/.test(tidy(text))

/** 닫는 따옴표 자리. 뒤에 칸이 끝나지 않으면 따옴표로 시작하는 보통 글이다 */
function closing(t: string, from: number): number {
  for (let i = t.indexOf('"', from + 1); i >= 0; i = t.indexOf('"', i + 1)) {
    const next = t[i + 1]
    if (next === '"') i++
    else return next === undefined || next === '\t' || next === '\n' ? i : -1
  }
  return -1
}
export function parseTsv(text: string): string[][] {
  const t = tidy(text)
  const rows: string[][] = [[]]
  for (let i = 0; ; i++) {
    const q = t[i] === '"' ? closing(t, i) : -1
    let end = q + 1
    if (q < 0) for (end = i; end < t.length && t[end] !== '\t' && t[end] !== '\n'; ) end++
    rows.at(-1)!.push(q < 0 ? t.slice(i, end) : t.slice(i + 1, q).replace(/""/g, '"'))
    if (end >= t.length) return rows
    if (t[end] === '\n') rows.push([])
    i = end
  }
}

const norm = (s: string): string => s.normalize('NFC').trim().toLowerCase()
/** 12%는 화면에 보이는 대로 12로 읽는다 */
export function parseNumber(s: string): number | null {
  let t = s.normalize('NFKC').trim().replace(/\u2212/g, '-')
  // 회계 서식의 (1,234)는 음수다
  if (/^\(.+\)$/.test(t)) t = `-${t.slice(1, -1).trim()}`
  t = t.replace(/^([+-]?)\s*[₩$€£¥]\s*/, '$1').replace(/\s*[%원]$/, '')
  if (!/^[+-]?(?:\d{1,3}(?:,\d{3})+|\d+)?(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(t) || !/\d/.test(t)) return null
  const n = Number(t.replace(/,/g, ''))
  return Number.isFinite(n) ? n : null
}
const DATE = /^(\d{4})\s*(?:[-./]|년)\s*(\d{1,2})\s*(?:[-./]|월)\s*(\d{1,2})\s*(?:일|\.)?(?:\s*\(?[일월화수목금토](?:요일)?\)?)?(?:[T\s]+(?:오전|오후|AM|PM)?\s*\d{1,2}:\d{2}.*)?$/i
/** 연도가 없으면 어느 해인지 알 수 없어 읽지 않는다. 뒤에 붙은 요일과 시각은 버린다 */
export function parseSheetDate(s: string): string | null {
  const t = s.normalize('NFC').trim()
  const m = /^(\d{4})(\d{2})(\d{2})$/.exec(t) ?? DATE.exec(t)
  if (!m) return null
  const out = `${m[1]}-${m[2]!.padStart(2, '0')}-${m[3]!.padStart(2, '0')}`
  const d = new Date(`${out}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(out) ? out : null
}
const YES = new Set(['예', '네', 'true', 'o', '○', '1', 'y', 'yes', '참', '✓', '✔', '☑'])
const NO = new Set(['아니오', '아니요', 'false', 'x', '×', '0', 'n', 'no', '거짓', '☐'])

function findOption(f: Field, label: string): string | undefined {
  const k = norm(label)
  const hit = f.options.find((o) => norm(o.label) === k) ?? (f.prop ? undefined : f.options.find((o) => norm(o.id) === k))
  if (hit || f.key !== 'project') return hit?.id
  // 하위 프로젝트는 상위 없이 이름만 적어도 하나뿐이면 찾는다
  const same = f.options.filter((o) => norm(o.label.split(' / ').at(-1)!) === k)
  return same.length === 1 ? same[0]!.id : undefined
}
/** 칸 하나를 값으로 바꾼다. 바꿀 수 없으면 undefined. make는 없는 선택지를 만들고 id를 돌려준다 */
export function parseCell(raw: string, f: Field, make: (def: PropertyDef, label: string) => string): Value | undefined {
  const text = raw.replace(/\r\n?/g, '\n').trim()
  if (!text) return f.nullable ? (f.kind === 'bool' ? false : null) : undefined
  const option = (label: string): string | undefined => findOption(f, label) ?? (f.prop && label.length <= 100 && !label.includes('\n') ? make(f.prop, label) : undefined)
  switch (f.kind) {
    case 'number': return parseNumber(text) ?? undefined
    case 'date': return parseSheetDate(text) ?? undefined
    case 'bool': return YES.has(norm(text)) ? true : NO.has(norm(text)) ? false : undefined
    case 'select': return option(text)
    case 'multi': {
      const whole = findOption(f, text)
      if (whole) return [whole]
      const parts = text.split(/[,\n]/).map((x) => (f.key === 'tags' ? x.trim().replace(/^#/, '') : x.trim())).filter(Boolean)
      // 일부만 옮기면 빠진 값을 알아채기 어렵다. 하나라도 맞지 않으면 칸 전체를 건너뛴다
      if (!parts.length || parts.some((x) => (f.prop ? x.length > 100 : !findOption(f, x)))) return undefined
      return [...new Set(parts.map((x) => option(x)!))]
    }
    case 'text': return f.key === 'title' ? text.replace(/\s*\n\s*/g, ' ') : text
    default: return text.replace(/\s*\n\s*/g, '')
  }
}

export interface Plan {
  edits: { entry: EntrySummary; changes: Change[] }[]
  /** 마지막 줄을 넘어가 새로 만들 기록들 */
  creates: Change[][]
  options: { def: PropertyDef; added: { id: string; label: string }[] }[]
  /** 값을 옮길 수 있는 칸. 이미 같은 값인 칸도 센다 */
  cells: number
  skipped: number
}
/** rows와 fields는 붙여넣기 시작 칸부터의 줄과 열이다 */
export function planPaste(grid: readonly (readonly string[])[], rows: readonly EntrySummary[], fields: readonly Field[], values: ValueMap, newId: () => string = () => crypto.randomUUID()): Plan {
  const made = new Map<string, { def: PropertyDef; added: Map<string, { id: string; label: string }> }>()
  const make = (def: PropertyDef, label: string): string => {
    const m = made.get(def.id) ?? { def, added: new Map() }
    made.set(def.id, m)
    const o = m.added.get(norm(label)) ?? { id: newId(), label }
    m.added.set(norm(label), o)
    return o.id
  }
  const edits = new Map<string, { entry: EntrySummary; changes: Change[] }>()
  const done = new Map<string, string>()
  const plan: Plan = { edits: [], creates: [], options: [], cells: 0, skipped: 0 }
  grid.forEach((line, r) => {
    const entry = rows[r]
    const fresh: Change[] = []
    line.forEach((raw, i) => {
      const f = fields[i]
      // 빈 칸은 비울 수 있는 자리에서만 뜻이 있다
      if (!raw.trim() && (!entry || !f?.editable)) return
      const v = f?.editable ? parseCell(raw, f, make) : undefined
      const change = f && v !== undefined ? changeFor(f, v) : null
      if (!f || v === undefined || !change) { plan.skipped++; return }
      if (!entry) { fresh.push(change); plan.cells++; return }
      const at = `${entry.id} ${f.key}`
      const json = JSON.stringify(v)
      // 태그로 묶으면 같은 기록이 여러 줄에 보인다. 먼저 붙인 값을 지킨다
      const before = done.get(at)
      if (before !== undefined) { if (before !== json) plan.skipped++; return }
      done.set(at, json)
      plan.cells++
      if (JSON.stringify(readValue(entry, f, values)) === json) return
      const row = edits.get(entry.id) ?? { entry, changes: [] }
      row.changes.push(change)
      edits.set(entry.id, row)
    })
    if (fresh.length) plan.creates.push(fresh)
  })
  plan.edits = [...edits.values()]
  plan.options = [...made.values()].map((m) => ({ def: m.def, added: [...m.added.values()] }))
  return plan
}
