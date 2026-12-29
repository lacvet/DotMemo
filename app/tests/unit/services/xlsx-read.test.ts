/** Excel 값의 모양: 계획 6절의 표를 한 줄씩 */
import { describe, expect, it } from 'vitest'
import { formatOf, numberText, unescapeText } from '../../../src/main/services/office/formats'

const shown = (raw: string, id: number, code?: string, from1904 = false): string => numberText(raw, formatOf(id, code), from1904)

describe('서식의 뜻', () => {
  it('표준 번호: 날짜, 시각, 퍼센트, 한국어·일본어·중국어 Excel의 번호', () => {
    expect([14, 17, 27, 31, 36, 50, 58].map((id) => formatOf(id, undefined))).toEqual(Array(7).fill('date'))
    expect([18, 21, 32, 33, 45, 47].map((id) => formatOf(id, undefined))).toEqual(Array(6).fill('time'))
    expect([9, 10, 22, 46].map((id) => formatOf(id, undefined))).toEqual(['percent', 'percent', 'datetime', 'elapsed'])
    // 34, 35, 55, 56은 언어에 따라 날짜나 시각이다. 값을 보고 정한다
    expect([shown('46382', 34), shown('0.5625', 55)]).toEqual(['2026-12-26', '13:30'])
    expect([0, 1, 2, 49].map((id) => formatOf(id, undefined))).toEqual([null, null, null, null])
  })
  it('만든 서식: 따옴표, \\ 다음 글자, […]를 뺀 뒤에 본다', () => {
    expect(formatOf(164, 'yyyy"년" m"월" d"일"')).toBe('date')
    expect(formatOf(164, '[$-ko-KR]yyyy-mm-dd hh:mm')).toBe('datetime')
    expect(formatOf(164, 'h:mm AM/PM')).toBe('time')
    expect(formatOf(164, '[h]:mm')).toBe('elapsed')
    expect(formatOf(164, '0.0%')).toBe('percent')
    expect(formatOf(164, '#,##0"days"')).toBeNull()
    expect(formatOf(164, '#,##0;[Red]-#,##0')).toBeNull()
    expect(formatOf(164, '0\\%')).toBeNull()
    expect(formatOf(164, '00000')).toEqual({ pad: 5 })
    expect([formatOf(164, '0'), formatOf(164, '0.00')]).toEqual([null, null])
  })
})

describe('값', () => {
  it('날짜: 1900과 1904, 없는 날 60', () => {
    expect([shown('46382', 14), shown('44920', 14, undefined, true)]).toEqual(['2026-12-26', '2026-12-26'])
    expect([shown('1', 14), shown('59', 14), shown('60', 14), shown('61', 14)]).toEqual(['1900-01-01', '1900-02-28', '60', '1900-03-01'])
    expect([shown('-1', 14), shown('3000000', 14)]).toEqual(['-1', '3000000'])
  })
  it('시간: 날짜와 함께, 시각만, 흐른 시간', () => {
    expect([shown('46382.5625', 22), shown('0.5625', 20), shown('1.5', 164, '[h]:mm'), shown('46382.75', 14)]).toEqual(['2026-12-26 13:30', '13:30', '36:00', '2026-12-26'])
  })
  it('퍼센트, 앞자리 0, 긴 숫자', () => {
    expect([shown('0.12', 9), shown('0.125', 10), shown('0.07', 164, '0%'), shown('1', 9)]).toEqual(['12%', '12.5%', '7%', '100%'])
    expect([shown('123', 164, '00000'), shown('123456', 164, '00000'), shown('1.5', 164, '00000'), shown('-3', 164, '00000')]).toEqual(['00123', '123456', '1.5', '-3'])
    expect([shown('1.23456789012346E+18', 0), shown('1234567890123456789', 0), shown('-1E+15', 0), shown('999999999999999', 0)])
      .toEqual(['1234567890123460000', '1234567890123460000', '-1000000000000000', '999999999999999'])
    expect([shown('0.30000000000000004', 0), shown('1234000', 0), shown('#N/A', 0), shown('', 14)]).toEqual(['0.3', '1234000', '#N/A', ''])
  })
  it('_x000D_는 푼다. 밑줄을 적은 _x005F_ 뒤는 글자 그대로다', () => {
    expect(unescapeText('가_x000D_\n나 _x005F_x000D_ 다_x0007_')).toBe('가\r\n나 _x000D_ 다')
  })
})
