/** 표 하나를 .xlsx로 쓴다. 필요한 XML 여섯 개를 만들고 ZIP은 yazl에 맡긴다 */
import { createWriteStream } from 'node:fs'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { setImmediate as breathe } from 'node:timers/promises'
import { ZipFile } from 'yazl'
import { MAX_CELL, type OutCell, type SheetOut, sheetName } from '../../../shared/office/sheet'
import type { Face } from '../export/faces'

/** 칸의 모양. 차례가 styles.xml의 번호다. 49는 글(@), 164는 yyyy-mm-dd */
interface Style { num: number; bold?: true; quote?: true; wrap?: true }
const STYLES: readonly Style[] = [
  { num: 0 }, { num: 49, bold: true }, { num: 49 }, { num: 49, quote: true }, { num: 49, wrap: true }, { num: 49, quote: true, wrap: true },
  { num: 164 }, { num: 9 }, { num: 10 }, { num: 1 }, { num: 49, bold: true, quote: true }
]
const [HEAD, TEXT, QUOTED, WRAPPED, QUOTED_WRAPPED, DATE, PERCENT, PERCENT_FINE, LONG, HEAD_QUOTED] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]

/** 이렇게 시작하는 글은 고쳐 쓸 때 Excel이 수식으로 읽는다 */
const FORMULA = /^[=+\-@＝＋－＠\t\r]/
/** Excel은 1900년을 윤년으로 잘못 센다. 그보다 앞선 날은 글로 둔다 */
const FIRST_DAY = '1900-03-01'

const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
/** XML에 적을 수 없는 글자(제어 문자, 짝 없는 서로게이트)를 빼고 줄 바꿈을 `\n`으로 맞춘 뒤 한도에서 자른다 */
function clean(s: string): string {
  const out = s.replace(/\r\n?/g, '\n').replace(/[^\t\n\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu, '')
  if (out.length <= MAX_CELL) return out
  const last = out.charCodeAt(MAX_CELL - 1)
  return out.slice(0, last >= 0xd800 && last < 0xdc00 ? MAX_CELL - 1 : MAX_CELL)
}
/** `_x0041_`처럼 생긴 글은 Excel이 글자로 풀어 버린다 */
const literal = (s: string): string => esc(s.replace(/_(?=x[0-9a-fA-F]{4}_)/g, '_x005F_'))

export function column(i: number): string {
  let out = ''
  for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) out = String.fromCharCode(65 + ((n - 1) % 26)) + out
  return out
}
const textCell = (ref: string, text: string, style: number): string => `<c r="${ref}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${literal(text)}</t></is></c>`
const numberCell = (ref: string, n: number, style: number): string => `<c r="${ref}"${style ? ` s="${style}"` : ''}><v>${n}</v></c>`

/** 1899-12-30부터 센 날 수. 없는 날이거나 Excel이 잘못 세는 날이면 null */
function serial(day: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day)
  if (!m || day < FIRST_DAY) return null
  const at = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  return new Date(at).toISOString().startsWith(day) ? (at - Date.UTC(1899, 11, 30)) / 86_400_000 : null
}
function asText(ref: string, value: string): string {
  const text = clean(value)
  if (!text) return ''
  const quoted = FORMULA.test(text)
  const wrap = text.includes('\n')
  return textCell(ref, text, quoted ? (wrap ? QUOTED_WRAPPED : QUOTED) : wrap ? WRAPPED : TEXT)
}
function cell(ref: string, value: OutCell): string {
  if (value === null) return ''
  if (typeof value === 'string') return asText(ref, value)
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return asText(ref, String(value))
    // 12자리부터는 보통 모양이 1.2E+11처럼 적는다
    return numberCell(ref, value, Number.isInteger(value) && Math.abs(value) >= 1e11 ? LONG : 0)
  }
  if ('day' in value) {
    const n = serial(value.day)
    return n === null ? asText(ref, value.day) : numberCell(ref, n, DATE)
  }
  return Number.isFinite(value.percent) ? numberCell(ref, value.percent / 100, Number.isInteger(value.percent) ? PERCENT : PERCENT_FINE) : ''
}

/** 화면에서 차지하는 폭. 한글과 한자는 두 칸 */
function span(value: OutCell): number {
  if (value === null) return 0
  if (typeof value === 'object') return 'day' in value ? 10 : String(value.percent).length + 1
  let most = 0
  for (const line of String(value).slice(0, 200).split('\n')) {
    let n = 0
    for (const ch of line) n += ch > '\u1100' ? 2 : 1
    if (n > most) most = n
  }
  return most
}
/** 앞 200줄에서 가장 긴 글에 맞춘 열 너비 */
const widths = (sheet: SheetOut): number[] =>
  sheet.head.map((head, i) => Math.min(60, Math.max(8, 2 + Math.max(span(head), ...sheet.rows.slice(0, 200).map((r) => span(r[i] ?? null))))))

const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
const MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const PACKAGE = 'http://schemas.openxmlformats.org/package/2006'
const TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml'

/** 줄이 많아도 주 프로세스가 멈추지 않게 500줄마다 쉰다 */
async function* worksheet(sheet: SheetOut): AsyncGenerator<Buffer> {
  const columns = sheet.head.map((_, i) => column(i))
  const end = `${columns.at(-1)}${sheet.rows.length + 1}`
  const head = sheet.head.map((h, i) => {
    const text = clean(h)
    return text ? textCell(`${columns[i]}1`, text, FORMULA.test(text) ? HEAD_QUOTED : HEAD) : ''
  }).join('')
  yield Buffer.from(`${XML}<worksheet xmlns="${MAIN}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>` +
    `<sheetFormatPr defaultRowHeight="16.5"/><cols>${widths(sheet).map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>` +
    `<sheetData><row r="1">${head}</row>`)
  let part = ''
  for (let r = 0; r < sheet.rows.length; r++) {
    const n = r + 2
    part += `<row r="${n}">${sheet.rows[r]!.map((v, i) => cell(`${columns[i]}${n}`, v)).join('')}</row>`
    if (r % 500 === 499) {
      yield Buffer.from(part)
      part = ''
      await breathe()
    }
  }
  // 번호처럼 생긴 글의 초록 세모를 끈다
  yield Buffer.from(`${part}</sheetData><autoFilter ref="A1:${end}"/><ignoredErrors><ignoredError sqref="A1:${end}" numberStoredAsText="1"/></ignoredErrors></worksheet>`)
}

function styles(face: Face): string {
  const name = face.charset === undefined ? face.west : face.east
  const font = (bold: boolean): string => `<font>${bold ? '<b/>' : ''}<sz val="11"/><name val="${name}"/>${face.charset === undefined ? '' : `<charset val="${face.charset}"/>`}</font>`
  const xf = (s: Style): string =>
    `<xf numFmtId="${s.num}" fontId="${s.bold ? 1 : 0}" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"${s.quote ? ' quotePrefix="1"' : ''}` +
    (s.wrap ? ' applyAlignment="1"><alignment wrapText="1" vertical="top"/></xf>' : '/>')
  return `${XML}<styleSheet xmlns="${MAIN}"><numFmts count="1"><numFmt numFmtId="164" formatCode="yyyy\\-mm\\-dd"/></numFmts>` +
    `<fonts count="2">${font(false)}${font(true)}</fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>` +
    '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
    `<cellXfs count="${STYLES.length}">${STYLES.map(xf).join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`
}

/** 글쓴이와 컴퓨터 이름이 남지 않게 docProps는 넣지 않는다 */
export async function writeXlsx(target: string, sheet: SheetOut, face: Face, fallbackName: string): Promise<void> {
  const zip = new ZipFile()
  const out = createWriteStream(target)
  zip.on('error', (e: Error) => out.destroy(e))
  const done = pipeline(zip.outputStream, out)
  const put = (path: string, xml: string): void => zip.addBuffer(Buffer.from(xml), path)
  const rel = (id: number, type: string, to: string): string => `<Relationship Id="rId${id}" Type="${REL}/${type}" Target="${to}"/>`
  const rels = (...list: string[]): string => `${XML}<Relationships xmlns="${PACKAGE}/relationships">${list.join('')}</Relationships>`
  const override = (part: string, type: string): string => `<Override PartName="/xl/${part}" ContentType="${TYPE}.${type}+xml"/>`
  put('[Content_Types].xml', `${XML}<Types xmlns="${PACKAGE}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${override('workbook.xml', 'sheet.main')}${override('worksheets/sheet1.xml', 'worksheet')}${override('styles.xml', 'styles')}</Types>`)
  put('_rels/.rels', rels(rel(1, 'officeDocument', 'xl/workbook.xml')))
  put('xl/workbook.xml', `${XML}<workbook xmlns="${MAIN}" xmlns:r="${REL}"><sheets><sheet name="${esc(sheetName(sheet.name, fallbackName))}" sheetId="1" r:id="rId1"/></sheets></workbook>`)
  put('xl/_rels/workbook.xml.rels', rels(rel(1, 'worksheet', 'worksheets/sheet1.xml'), rel(2, 'styles', 'styles.xml')))
  put('xl/styles.xml', styles(face))
  const body = Readable.from(worksheet(sheet))
  body.on('error', (e: Error) => out.destroy(e))
  zip.addReadStream(body, 'xl/worksheets/sheet1.xml')
  zip.end()
  await done
}
