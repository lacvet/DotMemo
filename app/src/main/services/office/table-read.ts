/** 표 가져오기가 파일을 읽는 일. 작업자에서 돈다. 파일은 읽기만 한다 */
import { open, readFile, stat } from 'node:fs/promises'
import { basename, extname } from 'node:path'
import { HEAD_ROWS, TABLE_COLS, TABLE_ROWS, type TableFile, type TableProblem, type TableSheet } from '../../../shared/tables'
import { withOffice } from '../file-search/read/office'
import { ReadFailure } from '../file-search/read/part'
import { csvRows, decodeText } from '../import-files'
import { readBook, readRows, type SheetMeta, sharedStrings, styles } from './xlsx-read'

const MAX_FILE = 50 * 1024 ** 2
const MAX_TEXT_FILE = 20 * 1024 ** 2
/** 화면으로 보내는 글 */
const MAX_CHARS = 20_000_000
/** 합친 칸을 기억하는 수 */
const MAX_MERGES = 10_000
const KEEP = HEAD_ROWS + TABLE_ROWS

interface Raw { r: number; hidden: boolean; cells: [column: number, text: string][] }
/** 보이는 줄을 KEEP개까지, 그 사이의 숨긴 줄도 KEEP개까지 담는다 */
function collector(): { add(row: Raw): void; done(): Pick<TableFile, 'rows' | 'cols' | 'total' | 'more'> } {
  const rows: Raw[] = []
  const cols = new Set<number>()
  let shown = 0
  let hidden = 0
  let total = 0
  let chars = 0
  let more = false
  return {
    add(row) {
      if (!row.cells.length) return
      total++
      if (shown >= KEEP || (row.hidden && hidden >= KEEP)) { more = true; return }
      if (row.hidden) hidden++
      else shown++
      for (const [column, text] of row.cells) {
        cols.add(column)
        chars += text.length
      }
      if (cols.size > TABLE_COLS || chars > MAX_CHARS) throw new ReadFailure('big')
      rows.push(row)
    },
    done() {
      const order = [...cols].sort((a, b) => a - b)
      const at = new Map(order.map((c, i) => [c, i]))
      return {
        cols: order, total, more,
        rows: rows.map((row) => {
          const cells = order.map(() => '')
          for (const [column, text] of row.cells) cells[at.get(column)!] = text
          return { r: row.r, hidden: row.hidden, cells }
        })
      }
    }
  }
}
const tidy = (text: string): string => text.replace(/\r\n?/g, '\n').trim()

async function readWorkbook(path: string, sheet: number): Promise<Omit<TableFile, 'name'>> {
  return withOffice(path, async (office) => {
    const { sheets, from1904 } = await readBook(office)
    // 숨긴 시트는 끝에 둔다
    const list = [...sheets.filter((s) => !s.hidden), ...sheets.filter((s) => s.hidden)]
    const at = list[sheet] ? sheet : 0
    const rels = await office.rels('xl/workbook.xml')
    const target = list[at] && rels.get(list[at].rel)?.target
    if (!target) throw new ReadFailure('broken')
    const tables = { shared: await sharedStrings(office), formats: await styles(office), from1904 }
    const out = collector()
    const meta: SheetMeta = { hiddenCols: [], merges: [] }
    let noValue = 0
    await readRows(office, target, tables, (row) => {
      noValue += row.noValue
      out.add({ r: row.r, hidden: row.hidden, cells: row.cells.flatMap(([c, t]): Raw['cells'] => (tidy(t) ? [[c, tidy(t)]] : [])) })
      return true
    }, meta)
    const found = out.done()
    return {
      ...found, at, noValue,
      sheets: list.map((s): TableSheet => ({ name: s.name, hidden: s.hidden })),
      hiddenCols: found.cols.filter((c) => meta.hiddenCols.some(([from, to]) => c >= from && c <= to)),
      merges: meta.merges.slice(0, MAX_MERGES)
    }
  })
}

async function readText(path: string, name: string): Promise<Omit<TableFile, 'name'>> {
  const head = await open(path, 'r')
  try {
    const { buffer, bytesRead } = await head.read(Buffer.alloc(4), 0, 4, 0)
    // 글이 아닌 파일의 머리: 압축 파일, 예전 Office
    if (bytesRead === 4 && ['504b0304', 'd0cf11e0'].includes(buffer.toString('hex'))) throw new ReadFailure('broken')
  } finally {
    await head.close()
  }
  const out = collector()
  csvRows(decodeText(await readFile(path))).forEach((cells, i) => {
    out.add({ r: i + 1, hidden: false, cells: cells.flatMap((t, c): Raw['cells'] => (tidy(t) ? [[c + 1, tidy(t)]] : [])) })
  })
  return { ...out.done(), at: 0, sheets: [{ name, hidden: false }], hiddenCols: [], merges: [], noValue: 0 }
}

export async function readTable(path: string, sheet = 0): Promise<TableFile | { problem: TableProblem }> {
  const ext = extname(path).slice(1).toLowerCase()
  const name = basename(path).normalize('NFC')
  const info = await stat(path).catch(() => null)
  if (!info?.isFile()) return { problem: 'missing' }
  const text = ext === 'csv' || ext === 'tsv'
  if (!text && ext !== 'xlsx' && ext !== 'xlsm') return { problem: ext === 'xls' ? 'encrypted' : 'unreadable' }
  if (info.size > (text ? MAX_TEXT_FILE : MAX_FILE)) return { problem: 'big' }
  try {
    return { name, ...(text ? await readText(path, name) : await readWorkbook(path, sheet)) }
  } catch (e) {
    if (e instanceof ReadFailure) return { problem: e.why === 'locked' ? 'encrypted' : e.why === 'big' ? 'big' : 'unreadable' }
    if ((e as NodeJS.ErrnoException).syscall) return { problem: 'unreadable' }
    throw e
  }
}
