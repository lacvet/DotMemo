/** 두 글자 조각, 원문에서 맞춰 보기, 조각 나누기 */
import { DatabaseSync } from 'node:sqlite'
import { describe, expect, it } from 'vitest'
import { chunker, OVERLAP, PIECE, pieces } from '../../../src/main/services/file-search/pieces'
import { fileKind, isOldFormat, placeLabel, whyLabel } from '../../../src/shared/file-search'
import { grams, locate, phrase } from '../../../src/shared/grams'

/** 색인에 넣고 그 말로 찾아지는지 */
function matches(text: string, term: string): boolean {
  const db = new DatabaseSync(':memory:')
  db.exec("CREATE VIRTUAL TABLE fts USING fts5(g, content='', contentless_delete=1, tokenize='unicode61')")
  db.prepare('INSERT INTO fts(rowid, g) VALUES (1, ?)').run(grams(text))
  const found = db.prepare('SELECT rowid FROM fts WHERE fts MATCH ?').all(phrase(term)!).length > 0
  db.close()
  return found
}

describe('두 글자 조각', () => {
  it('글자와 숫자만 남겨 겹치게 자른다', () => {
    expect(grams('견적서 v2')).toBe('견적 적서 서v v2 2')
    expect(phrase('견적서')).toBe('"견적 적서"')
    expect(phrase('가')).toBe('"가"*')
    expect(phrase('?!-')).toBeNull()
    expect(grams('')).toBe('')
  })
  it.each([
    ['구매 견적서를 보냈다', '견적'], ['견적서', '서'], ['v2 견적서 V3', 'v3'], ['단가 1,234,000원', '1234000'],
    ['견적서 검토'.normalize('NFD'), '견적서'], ['𠮷野家의 漢字', '𠮷野'], ['Biên bản cuộc họp', 'cuộc họp'], ['거래처\n코드', '처코']
  ])('%s 에서 %s 를 색인이 찾는다', (text, term) => expect(matches(text, term)).toBe(true))
  it('없는 말은 찾지 않는다', () => expect(matches('견적서 검토', '검견')).toBe(false))
})

describe('원문에서 맞춰 보기', () => {
  it('글자 그대로, 대소문자는 가리지 않는다', () => {
    expect(locate('새 Invoice 양식', 'invoice', false)).toEqual({ at: 2, written: 'Invoice', spaced: false })
    expect(locate('a.b (c)', '(c)', false)?.at).toBe(4)
  })
  it('숫자만 있는 말은 쉼표를 빼고 견준다', () => {
    expect(locate('합계 1,234,000원', '1234000', false)?.written).toBe('1,234,000')
    expect(locate('합계 1234000원', '1,234,000', false)?.written).toBe('1234000')
    expect(locate('12,345', '123', false)?.written).toBe('12,3')
  })
  it('세 글자 이상이면 줄 바꿈이 낀 것도 받는다', () => {
    expect(locate('거래처 관\n리 대장', '관리', false)).toBeNull()
    expect(locate('거래처 관\n리 대장', '관리 대장', false)?.written).toBe('관\n리 대장')
    expect(locate('분기 결\n산서', '결산서', true)?.written).toBe('결\n산서')
    expect(locate('구매\n요청', '구매 요청', true)?.written).toBe('구매\n요청')
  })
  it('띄어쓰기만 다른 것은 따옴표가 없을 때만 받고 그렇다고 알린다', () => {
    expect(locate('견적서 검토 요청', '견적서검토', false)).toEqual({ at: 0, written: '견적서 검토', spaced: true })
    expect(locate('견적서 검토 요청', '견적서검토', true)).toBeNull()
    expect(locate('new item list', 'newitem', false)).toBeNull()
  })
  it('없으면 null', () => {
    expect(locate('', '가나다', false)).toBeNull()
    expect(locate('가나다', '', false)).toBeNull()
  })
})

describe('조각 나누기', () => {
  it('짧으면 하나, 긴 글은 겹친다', () => {
    expect(pieces('가나다')).toEqual([{ text: '가나다' }])
    expect(pieces('')).toEqual([])
    const long = pieces('가'.repeat(PIECE * 2))
    expect(long.map((p) => p.text.length)).toEqual([PIECE, PIECE, OVERLAP * 2])
  })
  it('경계에 걸친 64자 이하의 말은 어느 한 조각에 온전히 있다', () => {
    let seed = 20261226
    const next = (n: number): number => (seed = (seed * 48271) % 2147483647) % n
    const alphabet = ['가', '나', 'a', '1', ' ', '\n', '𠮷']
    for (let round = 0; round < 1000; round++) {
      const length = PIECE - 100 + next(PIECE + 200)
      const text = Array.from({ length }, () => alphabet[next(alphabet.length)]).join('')
      const from = next(Math.max(1, text.length - OVERLAP))
      const word = text.slice(from, from + 1 + next(OVERLAP))
      const out = pieces(text)
      expect(out.some((p) => p.text.includes(word)), `${round}`).toBe(true)
      // 반으로 잘린 글자가 없다
      expect(out.every((p) => !/^[\udc00-\udfff]|[\ud800-\udbff]$/.test(p.text) || /^[\udc00-\udfff]|[\ud800-\udbff]$/.test(word))).toBe(true)
    }
  })
  it('줄과 행 번호를 함께 나눈다', () => {
    const out: { text: string; rows?: number[] }[] = []
    const c = chunker((p) => out.push(p) > 0)
    for (let row = 1; row <= 500; row++) c.line(`${row}행의 값 ${'x'.repeat(20)}`, row * 2)
    c.end()
    expect(out.length).toBeGreaterThan(2)
    for (const { text, rows } of out) {
      const lines = text.split('\n')
      expect(rows).toHaveLength(lines.length)
      // 온전한 줄은 그 줄에 적은 행 번호와 맞는다
      lines.slice(1, -1).forEach((l, i) => expect(rows![i + 1]).toBe(Number(l.split('행')[0]) * 2))
    }
  })
  it('빈 줄도 줄이다', () => {
    const out: string[] = []
    const c = chunker((p) => out.push(p.text) > 0)
    c.line('가')
    c.line('')
    c.line('나')
    c.end()
    expect(out).toEqual(['가\n\n나'])
  })
  it('받는 쪽이 그만두면 더 내보내지 않는다', () => {
    let count = 0
    const c = chunker(() => ++count < 2)
    expect(c.line('가'.repeat(PIECE * 5))).toBe(false)
    expect(c.line('나')).toBe(false)
    expect(c.end()).toBe(false)
    expect(count).toBe(2)
  })
})

describe('종류와 자리의 글', () => {
  it('확장자로 종류를 정하고 예전 형식을 안다', () => {
    expect([fileKind('a.PDF'), fileKind('b.docm'), fileKind('c.xls'), fileKind('d.hwp'), fileKind('pdf')]).toEqual(['pdf', 'docx', 'xlsx', null, null])
    expect([isOldFormat('c.XLS'), isOldFormat('c.xlsx')]).toEqual([true, false])
  })
  it('자리를 한 줄로 적는다', () => {
    expect(placeLabel({ place: 'page', no: 12 })).toBe('12쪽')
    expect(placeLabel({ place: 'sheet', name: '단가표', row: 128 })).toBe('시트 ‘단가표’ 128행')
    expect(placeLabel({ place: 'sheet', name: '원가', row: 5, hidden: true })).toBe('숨긴 시트 ‘원가’ 5행')
    expect(placeLabel({ place: 'memo', no: 7 })).toBe('슬라이드 7 발표자 메모')
    expect(placeLabel({ place: 'body' })).toBe('')
    expect(placeLabel({ place: 'note' })).toBe('각주')
    expect(whyLabel('cut', 'image')).toBe('글자가 많아 위쪽만 읽었습니다')
  })
})
