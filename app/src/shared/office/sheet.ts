/** Excel로 쓸 표 하나의 모양. 화면과 주 프로세스가 함께 쓴다 */

/** 날짜는 `yyyy-mm-dd`, 퍼센트는 보이는 수(40%는 40)다. null과 빈 글은 빈 칸이다 */
export type OutCell = string | number | { day: string } | { percent: number } | null
export interface SheetOut { name: string; head: string[]; rows: OutCell[][] }

/** Excel의 한도 */
export const MAX_ROWS = 1_048_576
export const MAX_COLS = 16_384
export const MAX_CELL = 32_767

/** 시트 이름으로 쓸 수 없는 것을 고친다. 남는 것이 없거나 Excel이 막아 둔 이름이면 fallback */
export function sheetName(name: string, fallback: string): string {
  const clean = [...name.replace(/[\u0000-\u001f\ufffe\uffff]/g, '').replace(/[/\\?*:[\]]/g, '_')]
  let out = ''
  for (const ch of clean) {
    if (out.length + ch.length > 31) break
    out += ch
  }
  out = out.replace(/^'+|'+$/g, '').trim()
  return !out || out.toLowerCase() === 'history' ? fallback : out
}

/** 한 칸의 한도를 넘어 잘라 넣게 되는 칸의 수 */
export function cutCount(sheet: SheetOut): number {
  const long = (c: OutCell): boolean => typeof c === 'string' && c.length > MAX_CELL
  return sheet.head.filter(long).length + sheet.rows.reduce((n, r) => n + r.filter(long).length, 0)
}

/** 글로만 된 칸 하나. 날짜와 정수만 값으로 넣는다. 앞자리가 0이거나 15자리를 넘는 번호는 글로 둔다 */
export function cellOf(text: string): OutCell {
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return { day: text }
  return /^(0|[1-9]\d{0,14})$/.test(text) ? Number(text) : text
}

/** 첫 줄이 열 이름인 글의 표 */
export function textSheet(name: string, table: readonly (readonly string[])[]): SheetOut {
  const [head = [], ...rest] = table
  return { name, head: [...head], rows: rest.map((r) => r.map(cellOf)) }
}

/** 개인정보를 가려 글이 달라진 칸만 가린 글로 바꾼다. before와 after는 첫 줄이 열 이름인 같은 모양의 표다 */
export function maskSheet(sheet: SheetOut, before: readonly (readonly string[])[], after: readonly (readonly string[])[]): SheetOut {
  return { ...sheet, head: sheet.head.map((h, j) => after[0]?.[j] ?? h), rows: sheet.rows.map((row, i) => row.map((c, j) => (after[i + 1]?.[j] === before[i + 1]?.[j] ? c : (after[i + 1]?.[j] ?? '')))) }
}

const isCell = (c: unknown): boolean =>
  c === null || typeof c === 'string' || typeof c === 'number' ||
  (typeof c === 'object' && (typeof (c as { day?: unknown }).day === 'string' || typeof (c as { percent?: unknown }).percent === 'number'))

/** 화면에서 온 값이 표의 모양인지. 줄과 열의 한도는 따로 본다 */
export function isSheet(x: unknown): x is SheetOut {
  const s = x as Partial<SheetOut> | null
  if (!s || typeof s.name !== 'string' || !Array.isArray(s.head) || !s.head.length || !Array.isArray(s.rows)) return false
  return s.head.every((h) => typeof h === 'string') && s.rows.every((r) => Array.isArray(r) && r.length <= s.head!.length && r.every(isCell))
}
export const fitsExcel = (sheet: SheetOut): boolean => sheet.head.length <= MAX_COLS && sheet.rows.length < MAX_ROWS
