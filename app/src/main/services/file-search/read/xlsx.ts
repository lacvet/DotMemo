/** Excel: 시트마다 행을 한 줄로. 칸 사이는 탭이고, 조각마다 행 번호를 함께 남긴다 */
import { readBook, readRows, sharedStrings, styles, type Tables } from '../../office/xlsx-read'
import { withOffice } from './office'
import { placed, type Reader } from './part'

/** 이어진 빈 칸을 남기는 수. 멀리 떨어진 칸 하나 때문에 탭이 수천 개가 되지 않게 한다 */
const GAP = 30

/** 값이 있는 칸들을 한 줄로. 사이의 빈 칸은 탭으로 남겨 표의 칸이 맞게 하고, 뒤쪽 빈 칸은 적지 않는다 */
export function rowText(cells: readonly (readonly [column: number, text: string])[]): string {
  let line = ''
  let at = 0
  for (const [column, text] of cells) {
    const empty = Math.min(GAP, Math.max(0, column - at - 1))
    line += '\t'.repeat(empty + (at ? 1 : 0)) + text
    at = Math.max(column, at + 1)
  }
  return line
}

export const readXlsx: Reader = (file, out) =>
  withOffice(file, async (office) => {
    const { sheets, from1904 } = await readBook(office)
    const rels = await office.rels('xl/workbook.xml')
    const tables: Tables = { shared: await sharedStrings(office), formats: await styles(office), from1904 }
    for (const s of sheets) {
      const chunks = placed(out, { place: 'sheet', name: s.name, ...(s.hidden && { hidden: true }) })
      const target = rels.get(s.rel)?.target
      if (!target) continue
      const whole = await readRows(office, target, tables, ({ r, cells }) => {
        // 칸 안의 줄 바꿈은 빈칸으로. 행마다 한 줄이어야 행 번호가 맞는다
        const flat = cells.flatMap(([column, raw]): [number, string][] => { const text = raw.replace(/[\r\n\t]+/g, ' ').trim(); return text ? [[column, text]] : [] })
        return !flat.length || chunks.line(rowText(flat), r)
      })
      if (!whole || !chunks.end()) return
    }
  })
