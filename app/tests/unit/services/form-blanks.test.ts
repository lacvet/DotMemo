/** 양식의 XML에서 빈칸 찾기와 표 줄 되풀이 */
import { describe, expect, it } from 'vitest'
import { type Filling, MARK_END, MARK_START, markPart, scanPart } from '../../../src/main/services/office/form/blanks'
import { listBlank } from '../../../src/shared/form/names'
import { documentXml, p, r, tbl, tc, tr, wellFormed } from './form-helpers'

/** 번호를 1부터 주고, 되풀이한 줄에도 번호표를 둔다 */
function fill(count = 1, write: Filling['write'] = () => undefined): Filling {
  let n = 0
  return { count: () => count, next: () => ++n, write }
}
const names = (body: string, kind: 'body' | 'headfoot' = 'body'): string[] => scanPart(documentXml(body), kind).blanks.map((b) => b.name)
/** 빈칸을 번호표로 바꾼 뒤의 문단 글. 번호표는 «b1»로 적는다 */
function marked(body: string, count = 1): string {
  const out = markPart(documentXml(body), scanPart(documentXml(body), 'body'), fill(count))
  expect(wellFormed(out.xml)).toBe(true)
  return [...out.xml.matchAll(/<w:t(?: [^>]*)?>([^<]*)<\/w:t>/g)].map((m) => m[1]).join('|').replaceAll(MARK_START, '«').replaceAll(MARK_END, '»')
}

describe('빈칸 찾기', () => {
  it('한 조각, 글자마다 나뉜 조각, 사이에 낀 표시를 읽고 첫 자리에 번호표를 둔다', () => {
    expect(marked(p(r('회의: {{제목}} 끝')))).toBe('회의: «b1» 끝')
    const split = p(...'{{제목}}'.split('').map((c) => r(c, '<w:b/>')))
    expect(names(split)).toEqual(['제목'])
    expect(marked(split)).toBe('«b1»|||||')
    expect(marked(p(r('가 {{제'), '<w:proofErr w:type="spellStart"/>', r('목}} 나'), r('{{날짜}}')))).toBe('가 «b1»| 나|«b2»')
  })
  it('앞뒤 빈칸, 풀어 쓴 한글(NFD), &lt; 옆의 빈칸', () => {
    expect(names(p(r('{{  결정 사항 }}')))).toEqual(['결정 사항'])
    expect(names(p(r('{{제목}}'.normalize('NFD'))))).toEqual(['제목'])
    expect(marked(p(r('a<{{제목}}>b & {{x}}')))).toBe('a&lt;«b1»>b &amp; «b2»')
    expect(names(p(r('{{a&b}}')))).toEqual(['a&b'])
  })
  it('문단을 넘는 것, 닫지 않은 것, 너무 긴 것, 줄 바꿈이 낀 것은 빈칸이 아니다. 겹친 괄호는 안쪽이다', () => {
    expect(names(p(r('{{제')) + p(r('목}}')))).toEqual([])
    expect(names(p(r('{{제목} {날짜}} {{')))).toEqual([])
    expect(names(p(r(`{{${'가'.repeat(61)}}}`), r('{{   }}')))).toEqual([])
    expect(names(p(r('{{제'), '<w:r><w:br/></w:r>', r('목}}')))).toEqual([])
    expect(marked(p(r('{{{제목}}}')))).toBe('{«b1»}')
  })
  it('지운 글은 읽지 않고 넣은 글은 읽는다', () => {
    const gone = '<w:del w:id="1"><w:r><w:t>{{지움}}</w:t></w:r></w:del><w:moveFrom w:id="2"><w:r><w:t>{{옮김}}</w:t></w:r></w:moveFrom>'
    expect(names(p(gone, '<w:ins w:id="3">', r('{{넣음}}'), '</w:ins>'))).toEqual(['넣음'])
  })
  it('글상자 두 벌은 번호를 따로 받는다', () => {
    const box = (tag: string): string => `<mc:${tag}><w:txbxContent>${p(r('{{제목}}'))}</w:txbxContent></mc:${tag}>`
    expect(marked(p(`<w:r><mc:AlternateContent>${box('Choice')}${box('Fallback')}</mc:AlternateContent></w:r>`))).toBe('«b1»|«b2»')
  })
  it('혼자 있는지, 글만 받는 자리인지, 글꼴과 칸의 폭', () => {
    const look = '<w:rFonts w:ascii="Batang" w:eastAsia="Batang"/><w:sz w:val="18"/>'
    const body = tbl(tr(tc(p(r(' {{혼자}} ', look)), 2400))) + p(r('문장 {{속}}')) +
      `<w:sdt><w:sdtPr><w:text/></w:sdtPr><w:sdtContent>${p(r('{{컨트롤}}'))}</w:sdtContent></w:sdt>` + p(r('{{그림 옆}}'), '<w:r><w:drawing/></w:r>')
    const blanks = scanPart(documentXml(body), 'body').blanks
    expect(blanks.map((b) => [b.name, b.alone, b.plain])).toEqual([['혼자', true, false], ['속', false, true], ['컨트롤', true, true], ['그림 옆', false, true]])
    expect(blanks[0]).toMatchObject({ width: 2400, look: { font: { ascii: 'Batang', eastAsia: 'Batang' }, size: 18 } })
    expect(scanPart(documentXml(p(r('{{혼자}}'))), 'headfoot').blanks[0]!.plain).toBe(true)
  })
  it('목록 빈칸은 점 뒤가 아는 칸 이름일 때만이다', () => {
    expect(listBlank('할 일.내용')).toEqual({ list: '할 일', field: 'text' })
    expect(listBlank('Tasks.Due')).toEqual({ list: 'Tasks', field: 'due' })
    expect([listBlank('Rev.No.3'), listBlank('.내용'), listBlank('제목')]).toEqual([null, null, null])
  })
})

describe('표 줄 되풀이', () => {
  const row = tr(tc(p(r('{{할 일.번호}}'))), tc(`<w:p w14:paraId="0A" w14:textId="0B"><w:bookmarkStart w:id="1" w:name="x"/>${r('{{할 일.내용}}')}<w:bookmarkEnd w:id="1"/></w:p>`))
  const table = tbl(tr(tc(p(r('번호'))), tc(p(r('내용')))), row) + p(r('{{할 일.내용}}'))
  const run = (count: number, write?: Filling['write']): { xml: string; marks: ReturnType<typeof markPart>['marks'] } => {
    const xml = documentXml(table)
    return markPart(xml, scanPart(xml, 'body'), fill(count, write))
  }
  it('목록의 개수만큼 늘리고, 비었으면 한 줄을 남기며, 하나뿐이어야 하는 표시는 첫 줄에만 둔다', () => {
    for (const [count, rows] of [[0, 1], [1, 1], [300, 300]] as const) {
      const { xml, marks } = run(count)
      expect(wellFormed(xml)).toBe(true)
      expect(xml.match(/<w:tr>/g)).toHaveLength(rows + 1)
      expect(xml.match(/w14:paraId/g)).toHaveLength(1)
      expect(xml.match(/bookmarkStart/g)).toHaveLength(1)
      expect(marks).toHaveLength(rows * 2 + 1)
      expect(new Set(marks.map((m) => m.key)).size).toBe(marks.length)
      expect(marks.filter((m) => m.item !== undefined).map((m) => m.item).at(-1)).toBe(rows - 1)
      expect(marks.at(-1)!.item).toBeUndefined()
    }
  })
  it('되풀이한 줄에 바로 적으면 번호표는 줄 밖의 것만 남는다', () => {
    const { xml, marks } = run(300, (blank, item) => `${blank.field}-${item}`)
    expect(wellFormed(xml)).toBe(true)
    expect(marks.map((m) => [m.key, m.item])).toEqual([['b1', undefined]])
    expect(xml).toContain('<w:t xml:space="preserve">text-299</w:t>')
  })
  it('표 속의 표는 가장 안쪽 줄만 늘린다. 그림의 번호는 겹치지 않는다', () => {
    const inner = tbl(tr(tc(p('<w:r><w:drawing><wp:docPr id="7" name="a"/></w:drawing></w:r>')), tc(p(r('{{할 일.내용}}')))))
    const xml = documentXml(tbl(tr(tc(p(r('{{할 일.번호}}')) + inner + p()))))
    const out = markPart(xml, scanPart(xml, 'body'), fill(3))
    expect(wellFormed(out.xml)).toBe(true)
    expect(out.xml.match(/<w:tr>/g)).toHaveLength(4)
    expect(out.marks.filter((m) => m.item === undefined).map((m) => m.field)).toEqual(['no'])
    const ids = [...out.xml.matchAll(/<wp:docPr id="(\d+)"/g)].map((m) => m[1])
    expect(new Set(ids).size).toBe(3)
  })
  it('고치지 않은 곳은 한 글자도 달라지지 않는다', () => {
    const xml = documentXml(p('<w:r><w:t>그대로 &amp; &#x1F600;</w:t></w:r>') + p(r('{{a}}')) + '<w:p   w:x="1"  />')
    const out = markPart(xml, scanPart(xml, 'body'), fill())
    expect(out.xml).toBe(xml.replace('{{a}}', `${MARK_START}b1${MARK_END}`))
    const bare = documentXml(p('<w:r><w:t>{{a}} 뒤</w:t></w:r>'))
    expect(markPart(bare, scanPart(bare, 'body'), fill()).xml).toContain(`<w:t xml:space="preserve">${MARK_START}b1${MARK_END} 뒤</w:t>`)
  })
})
