import { describe, expect, it } from 'vitest'
import { decisionsOf } from '../../../src/main/services/stats/decisions'
import { openArg, readOpenArg, spotLine } from '../../../src/shared/spot'

describe('갈 자리', () => {
  const md = ['# 회의', '- [ ] 견적 받기 >2026-12-24', '  - [ ] 견적 받기 >2026-12-23', '- [ ] 견적 받기 >2026-12-23', '```', '- [ ] 코드 >2026-12-23', '```', '- [x] 전화 @정서연 14:00', ''].join('\r\n')
  it('할 일은 글과 날짜가 같은 첫 줄로, 날짜가 바뀌었으면 글이 같은 줄로 간다', () => {
    const task = (text: string, dueDate: string | null): number | null => spotLine(md, { kind: 'task', text, dueDate })
    expect(task('견적 받기', '2026-12-23')).toBe(2)
    expect(task('견적 받기', '2026-12-24')).toBe(1)
    expect(task('견적 받기', null)).toBe(1)
    expect(task('전화 @정서연 14:00', null)).toBe(7)
    expect(task('코드', '2026-12-23')).toBeNull()
  })
  it('정한 것은 줄이 밀려도 가까운 같은 글로 간다', () => {
    const text = '> [!SUCCESS] 결정: **12월**에 연다\n\n메모\n\n## 결정 사항\n- 두 곳으로 줄인다\n- [[업체|A사]]로 한다'
    const found = decisionsOf(text)
    expect(found.map((d) => [d.text, d.line])).toEqual([['12월에 연다', 0], ['두 곳으로 줄인다', 5], ['A사로 한다', 6]])
    for (const d of found) {
      expect(spotLine(text, { kind: 'line', ...d })).toBe(d.line)
      expect(spotLine(`새 줄\n둘째 줄\n${text}`, { kind: 'line', ...d })).toBe(d.line + 2)
    }
    expect(spotLine(text, { kind: 'line', line: 5, text: '지운 글' })).toBeNull()
  })
  it('백링크는 링크한 줄로, 없으면 제목을 적은 줄로 간다', () => {
    const at = (title: string): number | null => spotLine('주간 회의를 했다\n[[다른 기록]]\n- ![[주간 회의#결론|결론]] 참고\n[[Plan^a1]]', { kind: 'mention', title })
    expect([at('주간 회의'), at('plan'), at('다른'), at('없음')]).toEqual([2, 3, 1, null])
  })
  it('찾은 낱말은 이어 적은 그대로를 먼저, 그다음 앞 낱말부터 찾는다', () => {
    const at = (...words: string[]): number | null => spotLine('공개 일정\n> [!SUCCESS] 결정: 1차 공개는 Portal부터\n1차 자료', { kind: 'find', words })
    expect([at('1차', '공개'), at('portal'), at('자료', '공개'), at('없음', '공개'), at('없음')]).toEqual([1, 1, 2, 0, null])
  })
  it('운영체제 알림이 넘긴 자리를 그대로 읽는다', () => {
    const spot = { kind: 'task', text: '줄\n바꿈 "따옴표"', dueDate: null } as const
    expect(readOpenArg(openArg('id-1', spot))).toEqual({ id: 'id-1', spot })
    expect(readOpenArg(openArg('id-1'))).toEqual({ id: 'id-1' })
  })
})
