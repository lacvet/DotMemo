/** Excel 통합 문서를 흘려 읽는다. 첨부의 글 색인과 표 가져오기가 함께 쓴다 */
import { type Office, relId } from '../file-search/read/office'
import { ReadFailure } from '../file-search/read/part'
import { columnOf, type Format, formatOf, numberText, unescapeText } from './formats'

export interface SheetRow {
  r: number
  cells: [column: number, text: string][]
  /** 숨겼거나 필터로 가린 줄 */
  hidden: boolean
  /** 저장된 값이 없는 수식 칸의 수 */
  noValue: number
}
/** 줄과 함께 읽는 시트의 모양 */
export interface SheetMeta { hiddenCols: [from: number, to: number][]; merges: string[] }

/** 공유 문자열의 글자 수 한도. 넘는 파일은 읽지 않는다 */
const SHARED_LIMIT = 40_000_000

export interface Sheet { name: string; rel: string; hidden: boolean }
export interface Book { sheets: Sheet[]; from1904: boolean }

/** 구조를 잠가 숨긴 시트와 veryHidden 시트는 읽지 않는다 */
export async function readBook(office: Office): Promise<Book> {
  const sheets: (Sheet & { state: string })[] = []
  let locked = false
  let from1904 = false
  const has = await office.xml('xl/workbook.xml', {
    open(tag, a) {
      if (tag === 'sheet') sheets.push({ name: a['name'] ?? '', rel: relId(a), state: a['state'] ?? '', hidden: a['state'] === 'hidden' })
      else if (tag === 'workbookProtection') locked = /^(1|true)$/.test(a['lockStructure'] ?? '')
      else if (tag === 'workbookPr') from1904 = /^(1|true)$/.test(a['date1904'] ?? '')
    }
  })
  if (!has) throw new ReadFailure('broken')
  return { sheets: sheets.filter((s) => s.state !== 'veryHidden' && !(locked && s.hidden)), from1904 }
}

export async function sharedStrings(office: Office): Promise<string[]> {
  const list: string[] = []
  let text = ''
  let inText = false
  /** 일본어 읽기(rPh) */
  let skip = 0
  let total = 0
  await office.xml('xl/sharedStrings.xml', {
    open(tag) {
      if (tag === 'rPh') skip++
      else if (tag === 't') inText = true
    },
    text(t) {
      if (!inText || skip) return
      text += t
      total += t.length
      if (total > SHARED_LIMIT) throw new ReadFailure('big')
    },
    close(tag) {
      if (tag === 'rPh') skip--
      else if (tag === 't') inText = false
      else if (tag === 'si') {
        list.push(unescapeText(text))
        text = ''
      }
    }
  })
  return list
}

/** 칸 모양 번호 → 서식의 뜻 */
export async function styles(office: Office): Promise<Format[]> {
  const codes = new Map<number, string>()
  const ids: number[] = []
  let inXfs = false
  await office.xml('xl/styles.xml', {
    open(tag, a) {
      if (tag === 'numFmt') codes.set(Number(a['numFmtId']), a['formatCode'] ?? '')
      else if (tag === 'cellXfs') inXfs = true
      else if (inXfs && tag === 'xf') ids.push(Number(a['numFmtId'] ?? 0))
    },
    close(tag) { if (tag === 'cellXfs') inXfs = false }
  })
  return ids.map((id) => formatOf(id, codes.get(id)))
}

export interface Tables { shared: string[]; formats: Format[]; from1904: boolean }

/** 시트의 줄을 차례로 준다. 값이 있는 칸만 [열 번호, 글]로 담는다. on이 false를 돌려주면 거기서 멈추고 false를 돌려준다 */
export async function readRows(office: Office, part: string, tables: Tables, on: (row: SheetRow) => boolean, meta?: SheetMeta): Promise<boolean> {
  let row = 0
  let cells: [column: number, text: string][] = []
  let column = 0
  let type = ''
  let style = 0
  let value = ''
  let inValue = false
  let skip = 0
  let going = true
  let hidden = false
  let noValue = 0
  let formula = false
  let stored = false
  const cell = (): string => {
    if (type === 's') return tables.shared[Number(value)] ?? ''
    if (type === 'b') return value === '1' ? 'TRUE' : value ? 'FALSE' : ''
    if (type === 'str' || type === 'inlineStr') return unescapeText(value)
    if (type === 'e') return value
    // 날짜를 글로 적는 파일(Strict)
    if (type === 'd') return value.replace(/^(\d{4}-\d\d-\d\d)T(?:00:00(?::00(?:\.0+)?)?Z?$|(\d\d:\d\d).*$)/, (_, day: string, time?: string) => (time ? `${day} ${time}` : day))
    return numberText(value, tables.formats[style] ?? null, tables.from1904)
  }
  await office.xml(part, {
    open(tag, a) {
      if (tag === 'row') { row = Number(a['r']) || row + 1; column = 0; hidden = /^(1|true)$/.test(a['hidden'] ?? ''); noValue = 0 }
      else if (tag === 'c') { type = a['t'] ?? ''; style = Number(a['s'] ?? 0); value = ''; column = columnOf(a['r'] ?? '') || column + 1; formula = stored = false }
      else if (tag === 'rPh') skip++
      else if (tag === 'v' || tag === 't') inValue = stored = true
      else if (tag === 'f') formula = true
      else if (tag === 'col' && /^(1|true)$/.test(a['hidden'] ?? '')) meta?.hiddenCols.push([Number(a['min']), Number(a['max'])])
      else if (tag === 'mergeCell' && a['ref']) meta?.merges.push(a['ref'])
    },
    text(t) { if (inValue && !skip) value += t },
    close(tag) {
      if (tag === 'rPh') skip--
      else if (tag === 'v' || tag === 't') inValue = false
      else if (tag === 'c') {
        const text = cell()
        if (text) cells.push([column, text])
        if (formula && !stored) noValue++
        value = ''
      } else if (tag === 'row') {
        if (going && (cells.length || noValue)) going = on({ r: row, cells, hidden, noValue })
        cells = []
      }
    }
  }, () => !going)
  return going
}
