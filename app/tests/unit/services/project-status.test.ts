import { describe, expect, it } from 'vitest'
import { report } from '../../../src/main/services/stats/report'
import type { ReportOptions } from '../../../src/shared/types'
import { openCore } from './helpers'

const HEAD = ['| 프로젝트 | 상태 | 끝낸 일 | 남은 일 | 지난 일 | 다음 마감 |', '|---|---|---:|---:|---:|---|']
/** 표의 줄 */
const table = (md: string): string[] => (md.split('\n## 프로젝트 현황\n')[1] ?? '없음').split('\n## ')[0]!.split('\n').filter(Boolean)
const rows = (md: string): string[] => { const t = table(md); expect(t.slice(0, 2)).toEqual(HEAD); return t.slice(2) }

async function setup() {
  const c = await openCore()
  const A = c.projects.create({ name: '가 과제' })
  const B = c.projects.create({ name: '나|과제', status: 'hold' })
  c.projects.reorder([{ id: A.id, parentId: null, sortOrder: 1 }, { id: B.id, parentId: null, sortOrder: 2 }])
  const add = (title: string, entryDate: string, content: string, projectId?: string) => c.entries.create({ title, entryDate, content, projectId })
  const weekly = (day: string, today: string, o: ReportOptions = {}, hide?: Set<string>) => report(c.db, 'weekly', day, o, today, hide)
  /** 기록을 만든 날을 옮긴다. 만든 날도 그때 있던 기록인지 보는 데 쓴다 */
  const madeOn = (id: string, date: string) => c.db.run('UPDATE entries SET created_at = ? WHERE id = ?', [`${date} 03:00:00`, id])
  return { c, A, B, add, weekly, madeOn }
}

describe('보고서의 프로젝트 현황', () => {
  it('프로젝트마다 상태, 끝낸 일, 남은 일, 지난 일, 다음 마감을 적는다', async () => {
    const { A, B, add, weekly } = await setup()
    // 2026-12-21(월) ~ 27(일), 오늘은 23일
    add('설계', '2026-12-21', '- [x] 도면\n- [x] 메일\n- [ ] 견적 @김대리 >2026-12-29\n- [ ] 정리\n- [ ] 늦은 일 >2026-12-22\n- [ ] 먼 일 >2027-01-20', A.id)
    add('예전 일', '2026-11-02', '- [ ] 아주 늦은 일 >2026-11-05\n- [x] 예전에 끝낸 일 >2026-11-03', B.id)
    add('일지', '2026-12-22', '- [ ] 오늘 할 일 >2026-12-23')
    expect(rows(weekly('2026-12-23', '2026-12-23'))).toEqual([
      '| 가 과제 | 진행 | 2 | 4 | **1** | 12월 29일(화) 견적 (김대리) |',
      '| 나\\|과제 | 보류 | 0 | 1 | **1** | - |',
      '| 미분류 | - | 0 | 1 | 0 | 12월 23일(수) 오늘 할 일 |'
    ])
    expect(rows(weekly('2026-12-23', '2026-12-23', { projects: [B.id] }))).toHaveLength(1)
    expect(weekly('2026-12-23', '2026-12-23', { sections: ['done'] })).not.toContain('프로젝트 현황')
  })
  it('남은 일은 할 일 화면이 세는 것과 같고, 줄에 적은 프로젝트를 따른다', async () => {
    const { c, A, B, add, weekly } = await setup()
    add('섞인 일지', '2026-12-21', '- [ ] 하나 #나|과제\n- [ ] 둘 #[가 과제] >2026-12-30\n- [ ] 셋\n```\n- [ ] 코드\n```', B.id)
    const old = add('보관', '2026-12-01', '- [ ] 날짜 없음\n- [ ] 날짜 있음 >2026-12-31', A.id)
    c.entries.update(old.id, { isArchived: true })
    add('앞으로의 회의', '2027-02-01', '- [ ] 준비', A.id)
    c.entries.remove([add('버림', '2026-12-22', '- [ ] 버린 일', A.id).id])
    const screen = (id: string | null): number => [...c.tasks.list(), ...c.tasks.undated()].filter((t) => t.projectId === id).length
    // 만든 날이 이번 주 안이면 날짜가 먼 기록도 센다
    c.db.run("UPDATE entries SET created_at = '2026-12-22 03:00:00'")
    const left = new Map(rows(weekly('2026-12-23', '2026-12-23')).map((r) => { const x = r.split(/(?<!\\)\|/).map((s) => s.trim()); return [x[1], Number(x[4])] }))
    expect(left.get('가 과제') ?? 0).toBe(screen(A.id))
    expect(left.get('나\\|과제') ?? 0).toBe(screen(B.id))
    expect([...left.values()].reduce((a, b) => a + b, 0)).toBe(c.tasks.list().length + c.tasks.undated().length)
  })
  it('지난 주의 보고서는 그 주가 끝난 날에 남아 있던 일을 센다', async () => {
    const { A, add, weekly, madeOn } = await setup()
    madeOn(add('그 주', '2026-12-22', '- [x] 다음 주에 끝낸 일 ✅ 2026-12-29\n- [x] 그 주에 끝낸 일 ✅ 2026-12-24\n- [ ] 아직 >2026-12-26', A.id).id, '2026-12-22')
    madeOn(add('다음 주', '2026-12-29', '- [ ] 나중에 생긴 일', A.id).id, '2026-12-29')
    madeOn(add('미리 만든 회의', '2026-12-30', '- [ ] 준비 >2026-12-30', A.id).id, '2026-12-23')
    expect(rows(weekly('2026-12-23', '2027-01-05'))).toEqual(['| 가 과제 | 진행 | 1 | 3 | **1** | 12월 30일(수) 준비 |'])
    expect(rows(weekly('2026-12-29', '2026-12-29'))).toEqual(['| 가 과제 | 진행 | 1 | 3 | **1** | 12월 30일(수) 준비 |'])
  })
  it('끝낸 일의 수는 실적에 적힌 할 일과 같다', async () => {
    const { c, A, add, weekly } = await setup()
    add('하나', '2026-12-21', '- [x] 메일\n- [x] 점검 14:00', A.id)
    add('둘', '2026-12-22', '- [x] 메일\n- [x] 점검 15:00', A.id)
    const md = weekly('2026-12-23', '2026-12-23')
    expect(md.split('## 금주 실적')[1]!.split('\n## ')[0]!.match(/^- /gm)).toHaveLength(2)
    expect(rows(md)).toEqual(['| 가 과제 | 진행 | 2 | 0 | 0 | - |'])
    // 월간은 하려던 시각을 지우지 않아 두 줄로 적는다
    const m = report(c.db, 'monthly', '2026-12-01', {}, '2026-12-23')
    const lines = m.split('## 완료한 일')[1]!.split('\n## ')[0]!.match(/^- /gm)!
    expect(rows(m)).toEqual([`| 가 과제 | 진행 | ${lines.length} | 0 | 0 | - |`])
  })
  it('프로젝트가 없으면 넣지 않고, 일이 없으면 없다고 적으며, AI에 보내지 않을 기록은 뺀다', async () => {
    const c = await openCore()
    c.entries.create({ title: '일지', entryDate: '2026-12-22', content: '- [ ] 일' })
    expect(report(c.db, 'weekly', '2026-12-23', {}, '2026-12-23')).not.toContain('프로젝트 현황')
    const { A, add, weekly } = await setup()
    expect(table(weekly('2026-12-23', '2026-12-23'))).toEqual(['끝낸 일도 남은 일도 없습니다.'])
    const secret = add('비밀', '2026-12-22', '- [ ] 비밀 >2026-12-24', A.id)
    expect(weekly('2026-12-23', '2026-12-23', {}, new Set([secret.id]))).not.toContain('비밀')
  })
  it('월간 보고서에도 넣고, 저장한 보고서가 할 일이 되지 않는다', async () => {
    const { c, A, add } = await setup()
    add('설계', '2026-12-21', '- [ ] 견적 >2026-12-29', A.id)
    const m = report(c.db, 'monthly', '2026-12-01', {}, '2026-12-23')
    expect(m.split('\n').filter((l) => l.startsWith('## '))[1]).toBe('## 프로젝트 현황')
    add('월간 보고서', '2026-12-23', m, A.id)
    expect(rows(report(c.db, 'monthly', '2026-12-01', { sections: ['status'] }, '2026-12-23'))).toEqual(['| 가 과제 | 진행 | 0 | 1 | 0 | 12월 29일(화) 견적 |'])
  })
})
