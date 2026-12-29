import { describe, expect, it } from 'vitest'
import { decisions } from '../../../src/main/services/stats/decisions'
import { journalsWithText, report } from '../../../src/main/services/stats/report'
import { review } from '../../../src/main/services/stats/review'
import { openCore } from './helpers'

/** `## 제목` 아래 줄 */
const part = (md: string, title: string): string[] => (md.split(`\n## ${title}\n`)[1] ?? '없음').split('\n## ')[0]!.split('\n').filter(Boolean)

/** 일지 하나에 세 프로젝트의 줄을 적은 주. 이름이 같은 '점검'이 둘이다 */
async function week() {
  const c = await openCore()
  const press = c.projects.create({ name: '프레스 교체' })
  const four = c.projects.create({ name: '4라인' })
  const two = c.projects.create({ name: '2공장' })
  const a = c.projects.create({ name: '점검', parentId: four.id })
  const b = c.projects.create({ name: '점검', parentId: two.id })
  const day = [
    '# 2026년 12월 22일', '- 업체와 통화 #프레스_교체', '    - 1월 9일로 확정', '- 센서 값 확인 #4라인/점검', '- 그냥 적은 줄', '- 가를 수 없는 #점검 줄',
    '- [x] 견적 받기 #프레스_교체', '- [ ] 교정 #2공장/점검 @정서연 >2026-12-30', '', '## 정한 것', '- 새 프레스는 1월에 들인다 #프레스_교체',
    '', '## 이슈 #4라인/점검', '- 진동이 크다'
  ].join('\n')
  c.entries.create({ title: '2026년 12월 22일', entryDate: '2026-12-22', content: day })
  return { c, press: press.id, four: four.id, two: two.id, a: a.id, b: b.id }
}

describe('줄에 적은 프로젝트로 묶기', () => {
  it('주간 보고서는 일지의 줄을 프로젝트마다 나누고 표시를 뗀다', async () => {
    const { c } = await week()
    const w = report(c.db, 'weekly', '2026-12-23', { journal: true }, '2026-12-23')
    expect(part(w, '금주 실적')).toEqual([
      // 묶음의 차례는 지금까지처럼 프로젝트의 차례(여기서는 이름)다
      '### 4라인 / 점검', '- 2026년 12월 22일', '  - 센서 값 확인',
      '### 프레스 교체', '- 견적 받기', '- 2026년 12월 22일', '  - 업체와 통화', '    - 1월 9일로 확정',
      '### 미분류', '- 2026년 12월 22일', '  - 그냥 적은 줄', '  - 가를 수 없는 #점검 줄'
    ])
    expect(part(w, '정한 것')).toEqual(['- 새 프레스는 1월에 들인다 (프레스 교체)'])
    expect(part(w, '진행 중')).toEqual(['- 교정 (2공장 / 점검, 정서연, 기한 12월 30일(수))'])
    expect(part(w, '이슈')).toEqual(['- 진동이 크다 (4라인 / 점검)'])
  })
  it('고른 프로젝트의 줄은 다른 기록에 있어도 담는다. 기록 수는 기록으로 센다', async () => {
    const { c, press, four, a } = await week()
    const w = report(c.db, 'weekly', '2026-12-23', { projects: [press], journal: true }, '2026-12-23')
    expect(part(w, '금주 실적')).toEqual(['### 프레스 교체', '- 견적 받기', '- 2026년 12월 22일', '  - 업체와 통화', '    - 1월 9일로 확정'])
    expect(w).not.toContain('센서')
    expect(w).not.toContain('교정')
    expect(w).toContain('총 기록 수: **0**개')
    expect(journalsWithText(c.db, '2026-12-23', [press])).toBe(1)
    expect(journalsWithText(c.db, '2026-12-23', [a])).toBe(1)
    expect(journalsWithText(c.db, '2026-12-23', [four])).toBe(0)
  })
  it('정한 것은 그 줄의 프로젝트이고, 상위를 골라도 나온다', async () => {
    const { c, press, four } = await week()
    expect(decisions(c.db).map((d) => [d.text, d.projectId])).toEqual([['새 프레스는 1월에 들인다', press]])
    expect(decisions(c.db, { projectId: press })).toHaveLength(1)
    expect(decisions(c.db, { projectId: four })).toEqual([])
  })
  it('분기 정리도 줄의 프로젝트로 묶고, 고른 것만 담는다', async () => {
    const { c, press } = await week()
    const all = review(c.db, '2026-10-01', '2026-12-31')
    expect(all.projects.map((p) => [p.id, p.done.map((x) => x.text), p.decisions.map((x) => x.text)])).toEqual([[press, ['견적 받기'], ['새 프레스는 1월에 들인다']]])
    expect(review(c.db, '2026-10-01', '2026-12-31', [null]).projects).toEqual([])
  })
})
