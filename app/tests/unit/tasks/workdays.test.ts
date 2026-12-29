/** 회사 쉬는 날의 저장, 영업일마다 되풀이하는 할 일, 보고서의 글, 두 컴퓨터 맞추기 */
import { randomUUID } from 'node:crypto'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Core } from '../../../src/main/core'
import { SyncEngine } from '../../../src/main/services/sync/engine'
import { SyncFolder } from '../../../src/main/services/sync/folder'
import { SyncStore } from '../../../src/main/services/sync/store'
import { report } from '../../../src/main/services/stats/report'
import { readableTask } from '../../../src/shared/task-repeat'
import { scanTasks } from '../../../src/shared/task-scan'
import { type DayOff, dayOffAs, dayOffFrom, dayOffIn, OFF_SCOPE, offId, readDaysOff, workedId } from '../../../src/shared/workdays'
import { openCore, tempDir } from '../services/helpers'

afterEach(() => void vi.useRealTimers())
const now = (d: string): void => { vi.useFakeTimers({ toFake: ['Date'] }).setSystemTime(new Date(`${d}T10:00:00`)) }
const off = (c: Core, from: string, name: string, more: { to?: string; yearly?: true } = {}): void =>
  void c.views.save({ id: offId(from), scope: OFF_SCOPE, name, type: 'list', config: { dayOff: { from, to: more.to ?? from, ...more } } })
const work = (c: Core, name: string): void => void c.views.save({ id: workedId(name), scope: OFF_SCOPE, name, type: 'list', config: { dayOff: { work: true } } })
const days = (c: Core): string[] => readDaysOff(c.views.list(OFF_SCOPE)).days.map((d) => `${d.from} ${d.name}`)

describe('쉬는 날 저장', () => {
  it('한 행씩 따로 두고 달력으로 읽는다', async () => {
    const c = await openCore()
    expect(c.workDays().isOff('2027-03-03')).toBe(false)
    off(c, '2027-03-03', '임시공휴일')
    off(c, '2026-04-15', '창립기념일', { yearly: true })
    work(c, '노동절')
    const cal = c.workDays()
    expect(cal.markOf('2027-03-03')).toEqual({ name: '임시공휴일', off: true, company: true })
    expect(['2027-04-15', '2025-04-15', '2027-05-03'].map((d) => cal.isOff(d))).toEqual([true, false, false])
    // 다른 화면이 쓰는 저장한 보기에는 나오지 않는다
    expect(c.views.list('all')).toEqual([])
    c.views.remove(workedId('노동절'))
    expect(c.workDays().isOff('2027-05-03')).toBe(true)
  })
  it('태그 이름을 바꿔도 쉬는 날은 그대로다', async () => {
    const c = await openCore()
    c.entries.create({ title: '글', content: '', tags: ['임시공휴일'] })
    off(c, '2027-03-03', '임시공휴일')
    c.tags.update(c.tags.list().find((t) => t.name === '임시공휴일')!.id, { name: '휴무' })
    expect(days(c)).toEqual(['2027-03-03 임시공휴일'])
  })
  const day = (from: string, to: string, name: string, yearly = false): DayOff => ({ id: offId(from), from, to, name, yearly })
  it('고른 날이 든 쉬는 날을 찾는다. 해를 넘기거나 해마다 쉬는 날도 그해의 자리로 준다', () => {
    const list = [day('2026-04-15', '2026-04-15', '창립기념일', true), day('2026-12-30', '2027-01-03', '연말 휴무'), day('2025-12-31', '2026-01-02', '시무', true)]
    expect(dayOffIn(list, '2028-04-15')).toMatchObject({ from: '2028-04-15', to: '2028-04-15', day: { name: '창립기념일' } })
    expect(dayOffIn(list, '2025-04-15')).toBeNull()
    expect(dayOffIn(list, '2027-01-03')).toMatchObject({ from: '2026-12-30', to: '2027-01-03', day: { name: '연말 휴무' } })
    expect(dayOffIn(list, '2029-01-01')).toMatchObject({ from: '2028-12-31', to: '2029-01-02' })
    expect(dayOffIn(list, '2026-04-10', '2026-04-20')?.day.name).toBe('창립기념일')
  })
  it('끌어서 고른 기간은 같은 날에 시작하는 것만 고친다. 겹치기만 한 쉬는 날은 그대로 둔다', () => {
    const list = [day('2024-08-05', '2024-08-05', '창립기념일', true), day('2026-09-01', '2026-09-02', '휴무')]
    expect(dayOffFrom(list, '2026-08-03')).toBeNull()
    expect(dayOffFrom(list, '2026-08-05')).toMatchObject({ from: '2026-08-05', day: { name: '창립기념일' } })
    expect(dayOffFrom(list, '2026-09-02')).toBeNull()
    expect(dayOffFrom(list, '2026-09-01')?.day.name).toBe('휴무')
  })
  it('해마다 쉬는 날은 다른 해에서 고쳐도 처음 적은 해를 지킨다', () => {
    const was = day('2024-04-15', '2024-04-15', '창립기념일', true)
    expect(dayOffAs('2027-04-16', '2027-04-16', '창립일', true, was)).toEqual(day('2024-04-16', '2024-04-16', '창립일', true))
    // 해마다를 끄면 보고 있던 해의 하루만 남는다
    expect(dayOffAs('2027-04-15', '2027-04-15', '창립기념일', false, was)).toEqual(day('2027-04-15', '2027-04-15', '창립기념일'))
    expect(dayOffAs('2028-02-29', '2028-02-29', '윤날', true, day('2027-03-01', '2027-03-01', '윤날', true)).from).toBe('2028-02-29')
    expect(dayOffAs('2026-12-30', '2027-01-03', '연말', false).to).toBe('2027-01-03')
  })
})

describe('끝낸 뒤의 다음 날', () => {
  const body = '- [ ] 일일 점검 (쉬는 날 빼고) (평일마다) >2026-12-24\n- [ ] 월 마감 (쉬는 날이면 이전 영업일) @정서연 14:00 (매달 말일) >2026-12-24\n- [ ] 예전 규칙 (평일마다) >2026-12-24'
  it('공휴일과 회사 쉬는 날을 건너뛰고, 이미 적어 둔 평일마다는 요일만 본다. 취소하면 한 글자도 다르지 않다', async () => {
    now('2026-12-24')
    const c = await openCore()
    off(c, '2026-12-28', '종무 휴무', { to: '2026-12-31' })
    const e = c.entries.create({ title: '반복', content: body, entryDate: '2026-12-24' })
    const ids = c.tasks.list().map((t) => t.id)
    for (const id of ids) c.toggleTask(id, true)
    expect(c.entries.require(e.id).content.split('\n').filter((l) => l.includes('[ ]'))).toEqual([
      '- [ ] 일일 점검 (쉬는 날 빼고) (평일마다) >2027-01-04',
      '- [ ] 월 마감 (쉬는 날이면 이전 영업일) @정서연 14:00 (매달 말일) >2027-01-29',
      '- [ ] 예전 규칙 (평일마다) >2026-12-25'
    ])
    for (const t of c.tasks.list({ includeDone: true }).filter((x) => x.isDone)) c.toggleTask(t.id, false)
    expect(c.entries.require(e.id).content).toBe(body)
  })
  it('여러 일을 한 번에 끝내도 같은 달력을 본다', async () => {
    now('2026-12-24')
    const c = await openCore()
    off(c, '2026-12-28', '종무 휴무')
    const e = c.entries.create({ title: '반복', content: body, entryDate: '2026-12-24' })
    c.editTasks(scanTasks(body).map((t) => ({ task: { entryId: e.id, line: t.line, text: t.text, dueDate: t.due }, change: { done: true } })))
    expect(c.entries.require(e.id).content).toContain('- [ ] 일일 점검 (쉬는 날 빼고) (평일마다) >2026-12-29')
  })
  it('시간을 바꿔도 정해 둔 순서를 지킨다', async () => {
    const c = await openCore()
    const e = c.entries.create({ title: '순서', content: '- [ ] 하나 (쉬는 날 빼고) (평일마다)\n- [ ] 둘' })
    c.tasks.reorder([{ entryId: e.id, text: '둘' }, { entryId: e.id, text: '하나 (쉬는 날 빼고) (평일마다)' }])
    c.entries.update(e.id, { content: c.entries.require(e.id).content.replace('빼고) (', '빼고) 09:00 (') })
    expect(c.tasks.undated().map((t) => t.text)).toEqual(['둘', '하나 (쉬는 날 빼고) 09:00 (평일마다)'])
  })
})

it('보고서에는 표시와 규칙을 한 이름으로 적는다', async () => {
  expect(readableTask('월 마감 (쉬는 날이면 이전 영업일) @정서연 14:00 (매달 말일)')).toBe('월 마감 @정서연 14:00 (매달 마지막 영업일)')
  expect(readableTask('월 마감 (매달 말일)')).toBe('월 마감 (매달 말일)')
  const c = await openCore()
  c.entries.create({ title: '반복', entryDate: '2026-12-22', content: '- [x] 일일 점검 (쉬는 날 빼고) ✅ 2026-12-22 09:00 (평일마다)\n- [ ] 월 마감 (쉬는 날이면 이전 영업일) @정서연 14:00 (매달 말일) >2026-12-24' })
  const md = report(c.db, 'weekly', '2026-12-23', {}, '2026-12-23')
  expect(md).toContain('\n- 일일 점검 (영업일마다)\n')
  expect(md).toContain('\n- 월 마감 14:00 (매달 마지막 영업일) (정서연, 기한 12월 24일(목))\n')
  expect(md).not.toMatch(/쉬는 날/)
})

it('두 컴퓨터에서 따로 정한 쉬는 날이 모두 남고, 한쪽에서 지우면 함께 사라진다', async () => {
  const root = tempDir()
  let clock = Date.parse('2026-12-24T00:00:00Z')
  const pc = async (name: string) => {
    const core = await openCore(join(root, name))
    const store = new SyncStore(core)
    const folder = new SyncFolder(join(root, 'shared'), randomUUID().replaceAll('-', '').slice(0, 12))
    const engine = new SyncEngine(core, store, folder, { name, platform: 'test', flush: async () => {}, now: () => new Date((clock += 1000)) })
    const mark = await folder.create()
    store.setup('t')
    return { core, sync: () => engine.run(mark) }
  }
  const [a, b] = [await pc('맥'), await pc('회사')]
  off(a.core, '2027-03-03', '임시공휴일')
  off(b.core, '2027-08-02', '여름휴가', { to: '2027-08-06' })
  // 같은 날을 두 곳에서 정해도 한 행이다
  off(a.core, '2027-04-15', '창립기념일')
  off(b.core, '2027-04-15', '창립기념일')
  for (const p of [a, b, a, b]) await p.sync()
  const all = ['2027-03-03 임시공휴일', '2027-04-15 창립기념일', '2027-08-02 여름휴가']
  expect([days(a.core), days(b.core)]).toEqual([all, all])
  a.core.views.remove(offId('2027-04-15'))
  for (const p of [a, b, a]) await p.sync()
  expect([days(a.core), days(b.core)]).toEqual([[all[0], all[2]], [all[0], all[2]]])
})
