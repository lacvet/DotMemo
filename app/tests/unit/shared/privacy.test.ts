/**
 * 시험에 쓰는 번호는 모두 지어냈고 실제로 쓰일 수 없는 것만 골랐다.
 * 주민등록번호: 검사 숫자가 틀린 번호, 또는 아직 오지 않은 해에 태어난 번호(오늘을 2099년으로 준다). 카드: 결제 회사가 공개한 시험 번호.
 * 휴대전화: 배정하지 않는 010-0000. 계좌, 면허, 여권: 0으로 채운 번호.
 */
import { describe, expect, it, test } from 'vitest'
import { cellText, findPrivate, inspect, luhn, maskCell, maskPrivate, rowParts, worthAsking } from '../../../src/shared/privacy'
import { alertKinds, PRIVACY_KINDS, type PrivacyKind } from '../../../src/shared/privacy-kinds'

const T = '2026-12-25'
const LATER = '2099-12-31'
const all = new Set<PrivacyKind>(PRIVACY_KINDS.map((k) => k.id))
const found = (s: string, today = T): string[] => findPrivate(s, today).map((f) => `${f.kind} ${f.masked}`)
/** 검사 숫자를 맞춘 번호. 앞 열두 자리는 2080년대에 태어난 번호만 준다 */
const signed = (head: string, foreign = false): string => {
  const sum = [2, 3, 4, 5, 6, 7, 8, 9, 2, 3, 4, 5].reduce((a, w, i) => a + w * Number(head[i]), 0)
  return head + String(((foreign ? 13 : 11) - (sum % 11)) % 10)
}

describe('찾기', () => {
  test.each([
    ['신청인 900101-1234567 확인', ['resident 900101-XXXXXXX']],
    ['900101 - 2234567', ['resident 900101 - XXXXXXX']],
    ['주민번호 9001011234567', ['resident 900101XXXXXXX']],
    ['주민등록번호는 201010-4000000입니다', ['resident 201010-XXXXXXX']],
    ['외국인등록번호: 900101-5234567', ['foreigner 900101-XXXXXXX']],
    ['여권 M00000000', ['passport MXXXXXXXX']],
    ['여권번호(M000A0000)', ['passport MXXXXXXXX']],
    ['운전면허 11-00-000000-00', ['license 11-XX-XXXXXX-XX']],
    ['법인카드 4242-4242-4242-4242 사용', ['card 4242-42XX-XXXX-4242']],
    ['4111 1111 1111 1111', ['card 4111 11XX XXXX 1111']],
    ['카드번호 4111111111111111', ['card 411111XXXXXX1111']],
    ['3782-822463-10005', ['card 3782-82XXXX-X0005']],
    ['국내 전용 카드 9000-0000-0000-0000', ['card 9000-00XX-XXXX-0000']],
    ['입금 계좌: 가나은행 000-12-345678 (예금주 정서연)', ['account XXX-XX-XXX678']],
    ['계좌번호 00012345678901', ['account XXXXXXXXXXX901']],
    ['담당 010-0000-1234', ['mobile 010-XXXX-1234']],
    ['01000001234', ['mobile 010XXXX1234']],
    ['+82 10-0000-1234', ['mobile +82 10-XXXX-1234']],
    ['011-000-1234', ['mobile 011-XXX-1234']]
  ])('%s', (s, want) => expect(found(s)).toEqual(want))

  test('이음표가 없어도 검사 숫자가 맞으면 알린다', () => {
    const id = signed('850615300000')
    expect(found(`번호 ${id}`, LATER)).toEqual([`resident ${id.slice(0, 6)}XXXXXXX`])
    expect(found(`번호 ${id.slice(0, 12)}${(Number(id[12]) + 1) % 10}`, LATER)).toEqual([])
    const foreign = signed('850615700000', true)
    expect(found(foreign, LATER)).toEqual([`foreigner ${foreign.slice(0, 6)}XXXXXXX`])
  })
  test('한 줄에 여럿, 겹치는 것은 하나로', () => {
    expect(found('김OO 900101-1234567 / 010-0000-1234 / 가나은행 000-12-345678')).toEqual(['resident 900101-XXXXXXX', 'mobile 010-XXXX-1234', 'account XXX-XX-XXX678'])
  })
})

describe('헛알림을 줄인다', () => {
  test.each([
    ['달력에 없는 날', '901331-1234567'], ['달력에 없는 날', '900230-1234567'], ['아직 오지 않은 날', '270101-3000000'],
    ['백 살이 넘는 문서 번호', '260315-1000123'], ['이음표 없는 열세 자리', '8801234567893'], ['밀리초 시각', '1798156800000'],
    ['법인등록번호', '법인등록번호 110111-1234567'], ['더 긴 번호의 일부', '900101-12345678'], ['더 긴 번호의 일부', 'A900101-1234567'], ['뒤에 이어지는 번호', '900101-1234567-01'],
    ['검사 숫자가 틀린 카드', '4242-4242-4242-4243'], ['카드라는 말이 없는 열여섯 자리', '4111111111111111'], ['없는 카드 회사', '1234-5678-9012-3452'],
    ['까닭 없는 여권 모양', '모델 M00000000'], ['까닭 없는 면허 모양', '도면 11-00-000000-00'], ['까닭 없는 계좌 모양', '발주 000-12-345678'],
    ['전화번호', '은행 대표 전화 02-0000-1234, 031-000-1234, 070-0000-1234, 1588-0000'], ['사업자등록번호', '입금처 000-00-00000'], ['날짜', '입금일 2026-12-25-001'],
    ['버전과 IP', '계좌 조회 서버 192.168.100.200, 5.21.0'], ['금액', '입금 1,234,567,890원'], ['날짜와 시각', '계좌 이체 2026-12-25 14:30']
  ])('%s: %s', (_, s) => expect(found(s)).toEqual([]))
})

describe('가리기', () => {
  const text = '# 신청서\r\n- 이름: 정서연\r\n- 번호: 900101-1234567\r\n- 전화: 010-0000-1234\r\n'
  test('고른 종류만 가리고 나머지는 한 글자도 바꾸지 않는다', () => {
    expect(maskPrivate(text, all, T)).toBe('# 신청서\r\n- 이름: 정서연\r\n- 번호: 900101-XXXXXXX\r\n- 전화: 010-XXXX-1234\r\n')
    expect(maskPrivate(text, new Set(['mobile']), T)).toBe(text.replace('010-0000-1234', '010-XXXX-1234'))
    expect(maskPrivate(text, new Set(), T)).toBe(text)
    expect(maskPrivate('그냥 글', all, T)).toBe('그냥 글')
  })
  test('가린 글을 다시 보면 찾을 것이 없다', () => expect(findPrivate(maskPrivate(`${text} 4242-4242-4242-4242 계좌 000-12-345678`, all, T), T)).toEqual([]))
  test('링크 주소와 파일 경로는 끊기지 않게 두고 따로 센다', () => {
    const s = '![900101-1234567](attachments/900101-1234567.png) [표](<신청 900101-1234567.xlsx>) https://example.com/900101-1234567'
    expect(maskPrivate(s, all, T)).toBe('![900101-XXXXXXX](attachments/900101-1234567.png) [표](<신청 900101-1234567.xlsx>) https://example.com/900101-1234567')
    expect(inspect([{ title: '', parts: [s] }], T)).toMatchObject({ counts: { resident: 1 }, fixed: { resident: 3 } })
  })
  test('별표를 쓰지 않아 굵은 글씨가 되지 않고 파일 이름에 쓸 수 있다', () => expect(maskPrivate('900101-1234567 정서연', all, T)).not.toMatch(/[*~\\/:?"<>|]/))
})

describe('화면에 보일 것', () => {
  test('찾은 값은 어디에도 남기지 않는다', () => {
    const title = '900101-1234567 신청'
    const d = inspect([{ title, parts: [title, '앞글 900101-1234567 010-0000-1234\n둘째 줄 4242-4242-4242-4242'] }, { title: '빈 글', parts: ['없다'] }], T)
    expect(d).toMatchObject({ total: 2, docs: 1, counts: { resident: 2, mobile: 1, card: 1 }, fixed: {} })
    const at = { title: '900101-XXXXXXX 신청', fixed: false }
    expect(d.spots[1]).toEqual({ ...at, kind: 'resident', before: '앞글 ', masked: '900101-XXXXXXX', after: ' 010-XXXX-1234' })
    expect(d.spots[3]).toEqual({ ...at, kind: 'card', before: '둘째 줄 ', masked: '4242-42XX-XXXX-4242', after: '' })
    expect(JSON.stringify(d)).not.toMatch(/1234567|0000-1234|4242-4242-4242/)
  })
  test('휴대전화 번호만 있으면 알리지 않는 것이 처음 값이다', () => {
    const ask = (texts: string[], off = 'mobile'): boolean => worthAsking(inspect(texts.map((t) => ({ title: '', parts: [t] })), T), alertKinds(off))
    expect([ask(['010-0000-1234']), ask(['010-0000-1234', '900101-1234567']), ask(['010-0000-1234'], ''), ask(['없다'], ''), ask(['900101-1234567'], 'resident,card')]).toEqual([false, true, true, false, false])
    // 가리지 못하는 링크 주소에만 있어도 알린다
    expect(ask(['[명단](900101-1234567.xlsx)'])).toBe(true)
  })
  test('많이 찾으면 수는 모두 세고 보일 곳만 줄인다', () => {
    const d = inspect(Array.from({ length: 30 }, (_, i) => ({ title: `글 ${i}`, parts: [Array.from({ length: 5 }, () => '900101-1234567').join('\n')] })), T)
    expect([d.docs, d.counts.resident, d.spots.length, new Set(d.spots.map((x) => x.title)).size]).toEqual([30, 150, 20, 7])
  })
  test('결제 회사의 시험 번호로 검사 방법을 확인한다', () => expect(['4242424242424242', '378282246310005', '4242424242424241'].map(luhn)).toEqual([true, true, false]))
})

test('번호가 많거나 이상한 글에서도 멈추지 않는다', () => {
  const time = (text: string): number => { const t = performance.now(); findPrivate(text, T); return performance.now() - t }
  const phones = Array.from({ length: 10_000 }, (_, i) => `지어낸 사람 ${i},010-0000-${String(i).padStart(4, '0')},주민번호 900101-1234567`).join('\n')
  expect(findPrivate(phones, T)).toHaveLength(20_000)
  expect(time(phones)).toBeLessThan(400)
  expect(time(`010-0000-1234 ${'](<'.repeat(70_000)}`)).toBeLessThan(400)
  expect(time(`010-0000-1234 ${']('.repeat(70_000)}`)).toBeLessThan(400)
  expect(time(`010-0000-1234 ](${'('.repeat(100_000)}`)).toBeLessThan(400)
  expect(time('1'.repeat(200_000))).toBeLessThan(400)
  expect(time('12-'.repeat(70_000))).toBeLessThan(400)
})

describe('표', () => {
  const far = '아주 긴 이름을 가진 거래처를 적어 열 이름과 번호 사이를 멀리 떼어 놓는다. '.repeat(2)
  const table = (head: string, cell: string): string => `| 이름 | ${head} | 메모 |\n|---|:-:|---|\n${`| ${far} | - | - |\n`.repeat(3)}| 가상상사 | ${cell} | - |\n`
  test.each([
    ['급여 계좌', '110-000-123456', ['account XXX-XXX-XXX456']],
    ['여권번호', 'M00000000', ['passport MXXXXXXXX']],
    ['면허', '11-00-000000-00', ['license 11-XX-XXXXXX-XX']],
    ['주민번호', '9001011234567', ['resident 900101XXXXXXX']],
    // 법인등록번호는 개인정보가 아니다
    ['법인등록번호', '900101-1234567', []],
    ['문서 번호', '110-000-123456', []]
  ])('Markdown 표에서 멀리 떨어진 열 이름(%s)을 본다', (head, cell, want) => expect(found(table(head, cell))).toEqual(want))
  test('다른 열의 이름과, 표가 아닌 글의 세로줄은 보지 않는다', () => {
    expect(found(`| 계좌 | ${far} | 번호 |\n|---|---|---|\n| 없음 | ${far} | 110-000-123456 |`)).toEqual([])
    expect(found(`계좌 ${far} | 가\n${far} 110-000-123456 | 나`)).toEqual([])
    // 콜아웃 안의 표
    expect(found(`> [!NOTE] 표\n> | 이름 | 계좌 |\n> |---|---|\n> | ${far} | 110-000-123456 |`)).toEqual(['account XXX-XXX-XXX456'])
    // 칸 안의 \\|는 열을 나누지 않는다
    expect(found(`| ${far} | 계좌 |\n|---|---|\n| 가\\|나 ${far} | 110-000-123456 |`)).toEqual(['account XXX-XXX-XXX456'])
  })
  test('CSV의 칸은 열 이름과 함께 보고, 가린 뒤에도 칸만 남는다', () => {
    expect(found(cellText('급여 계좌', '110-000-123456'))).toEqual(['account XXX-XXX-XXX456'])
    expect(maskCell('급여 계좌', '110-000-123456', all, T)).toBe('XXX-XXX-XXX456')
    expect(maskCell('번호', '110-000-123456', all, T)).toBe('110-000-123456')
    expect([maskCell('', '900101-1234567', all, T), maskCell(undefined, '메모', all, T), maskCell('메모', '', all, T)]).toEqual(['900101-XXXXXXX', '메모', ''])
  })
  test('번호가 만 줄인 표도 바로 찾는다', () => {
    const big = `| 이름 | 계좌 |\n|---|---|\n${'| 가상상사 | 110-000-123456 |\n'.repeat(10_000)}`
    const t = performance.now()
    expect(findPrivate(big, T)).toHaveLength(10_000)
    expect(performance.now() - t).toBeLessThan(1000)
  })
})

describe('표의 열 이름', () => {
  it('칸 앞에 붙일 때는 가려서, 열 이름의 번호를 줄마다 세지 않는다', () => {
    const parts = rowParts(['담당 900101-1234567', '비고'])
    expect(parts(['가', '나'])).toEqual(['담당 900101-XXXXXXX: 가', '비고: 나'])
    expect(inspect([{ title: '', parts: ['담당 900101-1234567', ...parts(['가', '나']), ...parts(['다', '라'])] }]).counts).toEqual({ resident: 1 })
  })
})
