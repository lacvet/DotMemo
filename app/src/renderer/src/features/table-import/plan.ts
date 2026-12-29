/** 읽은 표와 고른 것으로 만들 기록의 계획을 세운다. 순수 함수 */
import { tr } from '../../../../shared/i18n'
import { csvToTable } from '../../../../shared/markdown-table'
import { HEAD_ROWS, TABLE_ROWS, type TableCreate, type TableFile, type TableRow } from '../../../../shared/tables'
import { ENTRY_PRIORITIES, ENTRY_STATUSES, type PropertyDef, type PropertyOption } from '../../../../shared/types'
import { buildFields, type Field, type FieldKind, OPTION_COLORS } from '../views/model/fields'
import { parseCell, parseNumber, parseSheetDate } from '../views/model/sheet'
import type { Column, NewType, Target } from './guess'

/** 표 하나로 넣을 때의 줄. CSV 가져오기와 같다 */
export const WHOLE_ROWS = 1000

export function columnLetter(n: number): string {
  let out = ''
  for (let i = n; i > 0; i = Math.floor((i - 1) / 26)) out = String.fromCharCode(65 + ((i - 1) % 26)) + out
  return out
}
const cellRef = (ref: string): [column: number, row: number] => {
  const m = /^([A-Z]+)(\d+)$/.exec(ref)
  return m ? [[...m[1]!].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0), Number(m[2])] : [0, 0]
}
/** 여러 줄에 걸친 합친 칸: 열, 첫 줄, 끝 줄 */
const vertical = (merges: readonly string[]): { column: number; from: number; to: number }[] =>
  merges.flatMap((m) => {
    const [a, b] = m.split(':')
    const [column, from] = cellRef(a ?? '')
    const to = cellRef(b ?? '')[1]
    return column && to > from ? [{ column, from, to }] : []
  })

const filled = (row: TableRow): number => row.cells.filter(Boolean).length
/** 숫자나 날짜로 읽히는 칸이 있다. 열 이름보다 자료일 때가 많다 */
const hasValue = (row: TableRow): boolean => row.cells.some((v) => parseNumber(v) !== null || parseSheetDate(v) !== null)

/**
 * 두 줄 열 이름의 아래 줄. 첫 줄에서 가로로 합친 칸과 세로로 합친 칸이 함께 시작하고 그 안에 숫자와 날짜가 없을 때만,
 * 두 줄까지 내려간다. 세로로만 합친 칸은 자료의 분류일 수 있다
 */
function lowerHead(rows: readonly TableRow[], merges: readonly string[], top: number): number {
  let across = false
  let end = top
  for (const merge of merges) {
    const [a, b] = merge.split(':')
    const [column, from] = cellRef(a ?? '')
    const [last, to] = cellRef(b ?? '')
    if (from !== top) continue
    if (last > column) across = true
    if (to > end && to <= Math.min(top + 2, HEAD_ROWS)) end = to
  }
  return across && !rows.some((row) => row.r >= top && row.r <= end && hasValue(row)) ? end : top
}

/**
 * 열 이름 줄의 짐작. 틀리더라도 줄을 잃지 않게 위쪽 줄을 고른다: 위를 고르면 기록이 하나 더 생길 뿐이지만 아래를 고르면 자료가 빠진다.
 * 칸이 가장 많은 줄보다 하나 적은 줄까지를 아래 한계로 하고, 그 안에서 숫자와 날짜가 없는 첫 줄을 고른다
 */
export function headRow(rows: readonly TableRow[], merges: readonly string[]): number | null {
  const shown = rows.filter((row) => row.r <= HEAD_ROWS && !row.hidden)
  const most = Math.max(0, ...shown.map(filled))
  if (!most) return null
  const enough = Math.max(Math.min(2, most), most - 1)
  // 두 열 표에서는 첫 열 이름만 빈 줄도 한 칸이다. 제목 줄은 첫 열에 있으니 그것과 가른다
  const limit = shown.findIndex((row) => filled(row) >= enough || (most === 2 && !row.cells[0]))
  const named = shown.slice(0, limit + 1).find((row) => filled(row) >= 2 && filled(row) >= most / 2 && !hasValue(row))
  return lowerHead(rows, merges, (named ?? shown[limit]!).r)
}

/** 열 이름 위에 있어 넣지 않는 줄의 수. 한 칸뿐인 제목 줄은 세지 않고, 두 줄 열 이름의 위 줄은 열 이름이다 */
export function skippedAbove(file: TableFile, head: number | null): number {
  if (head === null) return 0
  const top = [head - 2, head - 1].find((r) => r > 0 && lowerHead(file.rows, file.merges, r) === head) ?? head
  return file.rows.filter((row) => row.r < top && filled(row) >= 2).length
}

export function columnName(file: TableFile, head: number | null, i: number): string {
  const column = file.cols[i]!
  if (head !== null) {
    const at = (r: number): string => file.rows.find((row) => row.r === r)?.cells[i] ?? ''
    // 두 줄에 걸쳐 합친 열 이름은 위 줄에 있다
    const text = at(head) || at(vertical(file.merges).find((m) => m.column === column && m.from < head && m.to >= head)?.from ?? 0)
    if (text) return text.replace(/\s*\n\s*/g, ' ')
  }
  return tr('{c}열', { c: columnLetter(column) })
}

/** 표의 줄 수. 읽지 못한 줄이 있으면 읽은 쪽이 센 것에서 열 이름까지의 줄을 뺀다 */
export const lineCount = (file: TableFile, head: number | null, read: number): number =>
  file.more ? file.total - file.rows.filter((r) => head !== null && r.r <= head).length : read

/** 열 이름 줄 아래의 줄. 세로로 합친 칸의 값은 아래 줄에도 채운다 */
export function dataRows(file: TableFile, head: number | null, includeHidden: boolean): TableRow[] {
  const after = file.rows.filter((row) => head === null || row.r > head)
  const out = after.map((row) => ({ ...row, cells: [...row.cells] }))
  const at = new Map(file.cols.map((c, i) => [c, i]))
  for (const { column, from, to } of vertical(file.merges)) {
    const i = at.get(column)
    if (i === undefined || (head !== null && from <= head)) continue
    let low = 0
    let high = out.length
    while (low < high) {
      const mid = (low + high) >> 1
      if (out[mid]!.r < from) low = mid + 1
      else high = mid
    }
    if (out[low]?.r !== from) continue
    const value = out[low]!.cells[i]!
    for (let k = low + 1; k < out.length && out[k]!.r <= to; k++) out[k]!.cells[i] ||= value
  }
  return includeHidden ? out : out.filter((row) => !row.hidden)
}

export function columnsOf(file: TableFile, head: number | null, rows: readonly TableRow[]): Column[] {
  return file.cols.map((c, i) => ({
    name: head === null ? null : columnName(file, head, i), values: rows.map((r) => r.cells[i]!), hidden: file.hiddenCols.includes(c)
  }))
}

export interface Bad { name: string; refs: string[] }
export interface Plan {
  request: TableCreate
  /** 만들 기록 */
  count: number
  /** 열 이름 아래의 줄. 숨긴 줄은 넣기로 했을 때만 센다 */
  rows: number
  /** 한도를 넘었으면 표의 줄 수 */
  over: number | null
  /** 비우는 칸과 오늘 날짜로 넣는 칸 */
  emptied: Bad[]
  dated: Bad[]
  /** 맞지 않는 칸. 'r:i' */
  bad: Set<string>
  newNames: string[]
  /** 같은 기록이 있는 줄의 수 */
  same: number
  /** 그 가운데 같은 것이 보관한 기록에만 있는 줄의 수 */
  archived: number
  /** 날짜 칸이 비어 오늘 날짜로 넣는 줄의 수 */
  blankDates: number
}
export interface Choices {
  file: TableFile
  head: number | null
  targets: readonly Target[]
  includeHidden: boolean
  skipSame: boolean
  /** ''는 새 프로젝트, 'none'은 미분류, 그 밖은 프로젝트 id */
  project: string
  /** 이 프로젝트에서 값을 넣을 수 있는 속성 */
  props: readonly PropertyDef[]
  /** 고른 프로젝트에 이미 있는 기록. 보관한 것도 */
  existing: readonly { title: string; entryDate: string; isArchived?: boolean }[]
  today: string
  newId(): string
}

export const baseName = (file: string): string => file.replace(/\.[^.]+$/, '')
const projectOf = (project: string, name: string): TableCreate['project'] =>
  project === '' ? { name: baseName(name).slice(0, 100).trim() || tr('표') } : { id: project === 'none' ? null : project }
const KIND: Record<NewType, FieldKind> = { text: 'text', number: 'number', select: 'select', date: 'date', checkbox: 'bool', url: 'url' }
const sameKey = (title: string, date: string | null): string => `${title.normalize('NFC').trim()}\u0000${date ?? ''}`

export function buildPlan(c: Choices): Plan {
  const { file, head, targets } = c
  const data = dataRows(file, head, c.includeHidden)
  const base = new Map(buildFields([], [], []).map((f) => [f.key, f]))
  const taken = new Set(c.props.map((p) => p.name.normalize('NFC').toLowerCase()))
  const defs: TableCreate['defs'] = []
  const added = new Map<string, { def: PropertyDef; options: PropertyOption[]; byLabel: Map<string, string> }>()
  /** 없는 선택지를 모은다 */
  const make = (def: PropertyDef, label: string): string => {
    const m = added.get(def.id) ?? { def, options: [], byLabel: new Map<string, string>() }
    added.set(def.id, m)
    const key = label.normalize('NFC').trim().toLowerCase()
    let id = m.byLabel.get(key)
    if (!id) {
      id = c.newId()
      m.byLabel.set(key, id)
      m.options.push({ id, label: label.trim(), color: OPTION_COLORS[(def.options.length + m.options.length + 1) % OPTION_COLORS.length]! })
    }
    return id
  }
  const fields = targets.map((t, i): Field | null => {
    if (t.startsWith('prop:')) {
      const prop = c.props.find((p) => `prop:${p.id}` === t)
      if (!prop) return null
      const kind: FieldKind = prop.type === 'multiSelect' ? 'multi' : prop.type === 'checkbox' ? 'bool' : prop.type
      return { key: t, label: prop.name, kind, options: prop.options, editable: true, nullable: false, prop }
    }
    if (!t.startsWith('new:')) return base.get(t) ?? null
    const type = t.slice(4) as NewType
    const wanted = columnName(file, head, i).slice(0, 90)
    let name = wanted
    for (let n = 2; taken.has(name.normalize('NFC').toLowerCase()); n++) name = `${wanted} ${n}`
    taken.add(name.normalize('NFC').toLowerCase())
    const key = `new${i}`
    defs.push({ key, name, type, options: [] })
    const prop = { id: key, name, type, projectId: null, options: [], sortOrder: 0 }
    return { key, label: name, kind: KIND[type], options: [], editable: true, nullable: false, prop }
  })

  const dateColumn = targets.indexOf('entryDate')
  const existing = c.project === '' || c.project === 'none' ? [] : c.existing
  const keys = (list: Choices['existing']): { dated: Set<string>; titled: Set<string> } =>
    ({ dated: new Set(list.map((e) => sameKey(e.title, e.entryDate))), titled: new Set(list.map((e) => sameKey(e.title, null))) })
  const have = keys(existing)
  const open = keys(existing.filter((e) => !e.isArchived))
  const bodies = targets.filter((t) => t === 'content').length
  const rows: TableCreate['rows'] = []
  const emptied = new Map<number, string[]>()
  const dated = new Map<number, string[]>()
  const bad = new Set<string>()
  let same = 0
  let archived = 0
  let fit = 0
  let blankDates = 0
  for (const line of data) {
    const row: TableCreate['rows'][number] = { data: { title: '' }, props: [] }
    const wrong: number[] = []
    const content: string[] = []
    let filled = false
    targets.forEach((t, i) => {
      const raw = line.cells[i] ?? ''
      const f = fields[i]
      if (t === 'skip' || !raw) return
      filled = true
      if (t === 'content') return void content.push(bodies > 1 ? `${columnName(file, head, i)}: ${raw}` : raw)
      if (t === 'tags') {
        const tags = raw.split(/[,\n]/).map((x) => x.trim().replace(/^#/, '')).filter(Boolean)
        if (!tags.length || tags.some((x) => x.length > 100)) return void wrong.push(i)
        return void (row.data.tags = [...new Set(tags)])
      }
      const value = f ? parseCell(raw, f, make) : undefined
      if (value === undefined || value === null) return void wrong.push(i)
      if (t === 'title') row.data.title = String(value)
      else if (t === 'entryDate') row.data.entryDate = String(value)
      else if (t === 'status') row.data.status = ENTRY_STATUSES.find((s) => s === value)
      else if (t === 'priority') row.data.priority = ENTRY_PRIORITIES.find((s) => s === value)
      else if (f) row.props.push({ key: f.prop!.id, value })
    })
    if (!filled) continue
    if (content.length) row.data.content = content.join('\n')
    // 날짜를 읽은 줄만 날짜까지 견준다. 날짜가 비었거나 읽지 못해 오늘로 넣는 줄은 다른 날 다시 가져오면 날짜가 달라진다
    const read = row.data.entryDate
    const title = row.data.title ?? ''
    const found = (of: typeof have): boolean => (read ? of.dated.has(sameKey(title, read)) : of.titled.has(sameKey(title, null)))
    const known = found(have)
    row.data.entryDate ??= c.today
    if (known) same++
    if (known && !found(open)) archived++
    if (known && c.skipSame) continue
    fit++
    if (rows.length >= TABLE_ROWS) continue
    rows.push(row)
    if (dateColumn >= 0 && !line.cells[dateColumn]) blankDates++
    for (const i of wrong) {
      bad.add(`${line.r}:${i}`)
      const list = i === dateColumn ? dated : emptied
      list.set(i, [...(list.get(i) ?? []), `${columnLetter(file.cols[i]!)}${line.r}`])
    }
  }
  const named = (list: Map<number, string[]>): Bad[] => [...list].sort(([a], [b]) => a - b).map(([i, refs]) => ({ name: columnName(file, head, i), refs }))

  // 쓰이지 않는 선택지는 만들지 않는다
  const used = new Set(rows.flatMap((r) => r.props.flatMap((p) => (Array.isArray(p.value) ? p.value : [String(p.value)]))))
  for (const d of defs) d.options = (added.get(d.key)?.options ?? []).filter((o) => used.has(o.id))
  const options = [...added.values()].filter((m) => !defs.some((d) => d.key === m.def.id))
    .map((m) => ({ defId: m.def.id, add: m.options.filter((o) => used.has(o.id)) })).filter((o) => o.add.length)
  const columns = targets.flatMap((t, i): string[] => {
    if (t === 'status' || t === 'priority' || t === 'tags' || t === 'entryDate') return [t]
    const f = fields[i]
    return f?.prop && (t.startsWith('new:') || t.startsWith('prop:')) ? [f.prop.id] : []
  })
  const all = lineCount(file, head, fit)
  return {
    request: { file: file.name, project: projectOf(c.project, file.name), defs, options, columns, rows },
    count: rows.length, rows: data.length, over: file.more || fit > TABLE_ROWS ? all : null,
    emptied: named(emptied), dated: named(dated), bad, newNames: defs.map((d) => d.name), same, archived, blankDates
  }
}

/** 표 하나로: 기록 하나에 표를 넣는다. 1,000줄을 넘으면 앞만 넣고 원본을 첨부한다 */
export function wholePlan(c: Pick<Choices, 'file' | 'head' | 'includeHidden' | 'project' | 'today'>): TableCreate {
  const { file, head } = c
  const data = dataRows({ ...file, merges: [] }, head, c.includeHidden)
  const shown = file.cols.flatMap((col, i) => (file.hiddenCols.includes(col) ? [] : [i]))
  const table = [shown.map((i) => columnName(file, head, i)), ...data.slice(0, WHOLE_ROWS).map((r) => shown.map((i) => r.cells[i]!))]
  const attach = file.more || data.length > WHOLE_ROWS
  const total = lineCount(file, head, data.length)
  const note = attach ? tr('\n\n> 전체 {n}행 중 앞의 {MAX_ROWS}행입니다. 원본 파일은 첨부에 있습니다.', { n: total, MAX_ROWS: WHOLE_ROWS }) : ''
  // '2026-04-13_거래처.csv'처럼 날짜로 시작하면 그날의 기록이고 나머지가 제목이다
  const name = baseName(file.name)
  const date = parseSheetDate(name.slice(0, 10))
  const title = (date && name.slice(10).replace(/^[_\s-]+/, '')) || name
  return {
    file: file.name, project: projectOf(c.project, file.name), defs: [], options: [], columns: [], whole: { attach },
    rows: [{ data: { title, content: csvToTable(table) + note, entryDate: date ?? c.today }, props: [] }]
  }
}
