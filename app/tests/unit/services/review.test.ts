/** 분기, 반기, 연간 정리에 넣을 것 모으기 */
import { expect, it } from 'vitest'
import { decisions } from '../../../src/main/services/stats/decisions'
import { report } from '../../../src/main/services/stats/report'
import { review } from '../../../src/main/services/stats/review'
import { pickLines, REVIEW_PARTS, reviewMarkdown } from '../../../src/shared/review'
import type { Review } from '../../../src/shared/types'
import { openCore } from './helpers'

const flat = (r: Review, part: 'done' | 'decisions' | 'meetings'): string[] => r.projects.flatMap((p) => p[part].map((l) => `${p.name}: ${l.text} ${l.dates.map((d) => d.slice(5)).join(' ')}`))
const YEAR = ['2026-01-01', '2026-12-31'] as const
const md = (r: Review): string => reviewMarkdown(r, { kind: 'year', label: '2026년', parts: REVIEW_PARTS.map((p) => p.id), months: true, blank: true, open: () => true, lines: (_p, _k, l) => pickLines(l, 5, () => false) })

it('끝낸 날, 기한, 기록의 날짜 차례로 그 기간의 일을 고르고 이름을 다듬는다', async () => {
  const c = await openCore()
  const [a, b] = [c.projects.create({ name: '가 과제' }), c.projects.create({ name: '나 과제' })]
  const add = (title: string, entryDate: string, content: string, projectId?: string, startTime?: string) => c.entries.create({ title, entryDate, content, projectId, startTime })
  add('기록', '2026-03-02', [
    '- [x] **도면** 검토 ✅ 2026-03-05 @정_과장 14:00 >2026-03-04', '- [x] 끝낸 날이 없다 >2026-04-01', '- [x] 아무 날도 없다', '- [ ] 남은 일', '- [x] 다음 해에 끝냈다 ✅ 2027-01-04',
    '- [x] 주간 보고 (쉬는 날 빼고) ✅ 2026-03-06 (매주 금) >2026-03-06', '```', '- [x] 코드', '```'
  ].join('\n'), a.id)
  add('기록 2', '2026-03-13', '- [x] 주간 보고 (쉬는 날 빼고) ✅ 2026-03-13 (매주 금) >2026-03-13\n\n## 결정 사항\n\n- 재질을 바꾼다\n- 없음', a.id)
  add('주간 회의 3/9', '2026-03-09', '', b.id, '10:00')
  add('주간 회의 3/16', '2026-03-16', '## 결정 사항\n- 재질을 바꾼다', b.id, '10:00')
  // 기간 밖의 기록
  add('작년', '2025-12-30', '- [x] 올해 끝냈다 ✅ 2026-01-05\n- [x] 기한만 올해 >2026-01-07\n- [x] 작년 일 ✅ 2025-12-31', b.id)
  c.entries.remove([add('버림', '2026-05-01', '- [x] 버린 일').id])
  const r = review(c.db, ...YEAR)
  expect(flat(r, 'done')).toEqual(['가 과제: 아무 날도 없다 03-02', '가 과제: 도면 검토 (정 과장) 03-05', '가 과제: 주간 보고 03-06 03-13', '가 과제: 끝낸 날이 없다 04-01', '나 과제: 올해 끝냈다 01-05', '나 과제: 기한만 올해 01-07'])
  expect(flat(r, 'decisions')).toEqual(['가 과제: 재질을 바꾼다 03-13', '나 과제: 재질을 바꾼다 03-16'])
  expect(flat(r, 'meetings')).toEqual(['나 과제: 주간 회의 03-09 03-16'])
  expect(review(c.db, ...YEAR, [b.id]).projects.map((p) => p.name)).toEqual(['나 과제'])
  expect(review(c.db, '2026-04-01', '2026-06-30').projects.map((p) => p.done.map((l) => l.text))).toEqual([['끝낸 날이 없다']])
  expect(() => review(c.db, '2026-12-31', '2026-01-01')).toThrow('기간')
})

it('기록으로 남긴 정리는 다시 세지 않고, 할 일이나 정한 것이 되지 않는다', async () => {
  const c = await openCore()
  c.entries.create({ title: '글', entryDate: '2026-11-02', content: '- [x] 도면 ✅ 2026-11-02\n\n## 결정 사항\n- 색은 두 가지', startTime: '10:00' })
  const before = review(c.db, ...YEAR)
  const text = md(before)
  expect(text).toContain('### 정한 것 1\n- 색은 두 가지 (11/2)')
  const kept = c.entries.create({ title: '연간 정리 2026년', entryDate: '2026-12-24', content: text })
  expect(review(c.db, ...YEAR)).toEqual(before)
  expect(c.tasks.list({ includeDone: true }).filter((t) => t.entryId === kept.id)).toEqual([])
  expect(decisions(c.db)).toHaveLength(1)
  // 5.20까지는 첫 줄로 거르지 못한다. 제목에 수를 붙여 그 버전도 정한 것으로 모으지 않는다
  c.entries.update(kept.id, { content: text.replace(/^# .*\n/, '# 다른 제목\n') })
  expect(decisions(c.db)).toHaveLength(1)
  expect(report(c.db, 'weekly', '2026-12-24', {}, '2026-12-24')).toContain('- 연간 정리 2026년')
  c.entries.update(kept.id, { content: text })
  expect(report(c.db, 'weekly', '2026-12-24', {}, '2026-12-24')).not.toContain('연간 정리')
})
