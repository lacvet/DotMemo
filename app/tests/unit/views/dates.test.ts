import { describe, expect, it } from 'vitest'
import { addMonths, dayDiff, dragBar, monthGrid, rescheduleTask, shiftMonth, taskBucket, trashDaysLeft, weekdaysFrom, weekendAt } from '../../../src/renderer/src/features/views/model/dates'
import { gridStart, nextMonday, rangeOf } from '../../../src/renderer/src/features/views/model/query'
import { headingTree, layoutTree, parseHeadings } from '../../../src/renderer/src/features/views/model/headings'

describe('달력 계산', () => {
  it('일요일에 시작하는 42칸', () => {
    const g = monthGrid('2026-12')
    expect([g.length, g[0], g[41]]).toEqual([42, '2026-11-29', '2027-01-09'])
    // 월요일에 시작하게 정하면 줄과 요일이 함께 밀린다
    expect(monthGrid('2026-12', 1).slice(0, 2)).toEqual(['2026-11-30', '2026-12-01'])
    expect(weekdaysFrom(0).join('')).toBe('일월화수목금토')
    expect(weekdaysFrom(1).join('')).toBe('월화수목금토일')
  })
  it('월 이동은 말일을 넘지 않는다', () => {
    expect(shiftMonth('2026-01-31', 1)).toBe('2026-02-28')
    expect(shiftMonth('2024-03-31', -1)).toBe('2024-02-29')
    expect(addMonths('2026-01', -1)).toBe('2025-12')
    expect(dayDiff('2026-03-07', '2026-03-09')).toBe(2)
  })
  it('타임라인 막대 끌기', () => {
    expect(dragBar('move', '2026-12-30', '2027-01-02', 3)).toEqual({ start: '2027-01-02', end: '2027-01-05' })
    expect(dragBar('start', '2026-12-01', '2026-12-03', 9)).toEqual({ start: '2026-12-03', end: '2026-12-03' })
    expect(dragBar('end', '2026-12-01', '2026-12-03', -9)).toEqual({ start: '2026-12-01', end: '2026-12-01' })
  })
})
describe('할 일', () => {
  it('해당 줄의 날짜만 바꾸고 CRLF와 다른 줄을 유지한다', () => {
    const md = '# 회의\r\n- [ ] 보고서 작성 >2026-04-10\r\n  * [x] 보고서 작성 >2026-04-11\r\n- [ ] 보고서 작성 >2026-04-10\r\n'
    expect(rescheduleTask(md, '보고서 작성', '2026-04-10', '2026-04-12')).toBe(md.replace('2026-04-10', '2026-04-12'))
    expect(rescheduleTask(md, '보고서 작성', '2026-04-11', '2026-05-01')).toContain('  * [x] 보고서 작성 >2026-05-01\r\n')
    expect(rescheduleTask(md, '없는 일', '2026-04-10', '2026-04-12')).toBeNull()
    const numbered = '1. [ ] 견적 >2026-12-30\r\n  2) [ ] 발주 >2026-12-30  \r\n'
    expect(rescheduleTask(numbered, '발주', '2026-12-30', '2027-01-04')).toBe('1. [ ] 견적 >2026-12-30\r\n  2) [ ] 발주 >2027-01-04  \r\n')
  })
  it('묶음 나누기', () => {
    const b = (dueDate: string, isDone = false): string => taskBucket({ dueDate, isDone }, '2026-12-22')
    // 이번 주는 일요일(27일)까지다
    expect([b('2026-12-21'), b('2026-12-22'), b('2026-12-27'), b('2026-12-28'), b('2026-12-01', true)]).toEqual(['overdue', 'today', 'week', 'later', 'done'])
    expect(taskBucket({ dueDate: '2026-12-28', isDone: false }, '2026-12-27')).toBe('later')
  })
  it('계산은 월요일, 그림은 일요일에 시작한다', () => {
    // 21일이 월요일, 27일이 일요일
    for (let d = 21; d <= 27; d++) {
      expect(nextMonday(`2026-12-${d}`), `${d}일`).toBe('2026-12-28')
      expect(rangeOf('thisWeek', `2026-12-${d}`)).toEqual(['2026-12-21', '2026-12-27'])
    }
    expect(nextMonday('2026-12-28')).toBe('2027-01-04')
    expect(monthGrid('2026-12')[0]).toBe('2026-11-29')
    expect(gridStart('2026-12-27')).toBe('2026-12-27')
    expect(gridStart('2026-12-26')).toBe('2026-12-20')
  })
  it('휴지통 남은 날', () => {
    const now = Date.parse('2026-12-22T00:00:00Z')
    expect(trashDaysLeft('2026-12-21T00:00:00.1234567Z', 30, now)).toBe(30)
    expect(trashDaysLeft('2026-11-01T00:00:00Z', 30, now)).toBe(0)
    expect(trashDaysLeft('2026-11-01T00:00:00Z', 0, now)).toBeNull()
  })
})
describe('마인드맵', () => {
  it('코드블록 안의 #은 제목이 아니고 건너뛴 단계도 이어 준다', () => {
    const h = parseHeadings('# **가**\n```\n# 코드\n```\n### 나 ##\n## 다\n#태그\n# 라')
    expect(h).toEqual([{ level: 1, text: '가' }, { level: 3, text: '나' }, { level: 2, text: '다' }, { level: 1, text: '라' }])
    const t = headingTree(h)
    expect(t.map((n) => [n.text, n.children.map((c) => c.text)])).toEqual([['가', ['나', '다']], ['라', []]])
    const root = { id: 'root', level: 0, text: '제목', children: t }
    expect(layoutTree(root, new Set()).rows).toBe(3)
    const folded = layoutTree(root, new Set(['h0']))
    expect(folded.nodes.map((n) => [n.node.text, n.row, n.hiddenCount])).toEqual([['제목', 0.5, 0], ['가', 0, 2], ['라', 1, 0]])
  })
})
it('시간 줄의 주말 자리는 첫 토요일부터 센다', () => expect(['2026-12-25', '2026-12-26', '2026-12-27', '2026-11-01'].map(weekendAt)).toEqual([1, 0, 6, 6]))
