import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Core } from '../../../src/main/core'
import { DataPaths } from '../../../src/main/db/paths'
import { Scheduler } from '../../../src/main/platform/scheduler'
import { soonLabel } from '../../../src/shared/task-time'
import { localDate } from '../../../src/shared/text'
import { createLegacyData, IDS } from '../../legacy-fixture'

let dir: string
let core: Core
let s: Scheduler
let trashDays = 30
let lead: number | null = 10
let calls: { titles: string[]; late: boolean }[] = []
let plans: string[] = []
const errors: unknown[] = []
const at = (h: number, m = 0, day = 8): Date => new Date(2026, 3, day, h, m)
const make = (): Scheduler =>
  new Scheduler(core, {
    now: () => new Date(),
    trashDays: () => trashDays,
    planMinutes: () => lead,
    notifyPlans: (items) => plans.push(...items.map((x) => `${localDate(new Date())} ${new Date().toTimeString().slice(0, 5)} ${soonLabel(x.start)} ${x.title}`)),
    notify: (items, late) => calls.push({ titles: items.map((r) => r.title), late }),
    onError: (_t, e) => errors.push(e)
  })
const open = async (): Promise<void> => { core = await Core.open(new DataPaths('', dir), { userName: 't' }) }

beforeEach(async () => {
  vi.useFakeTimers({ now: at(8), toFake: ['Date', 'setTimeout', 'clearTimeout'] })
  dir = mkdtempSync(join(tmpdir(), 'snotion-sched-'))
  calls = []
  plans = []
  lead = 10
  errors.length = 0
  trashDays = 30
  await open()
  s = make()
})
afterEach(() => {
  s.stop()
  core.close()
  vi.useRealTimers()
  rmSync(dir, { recursive: true, force: true })
  expect(errors).toEqual([])
})

describe('알림', () => {
  it('예정 시각에 정확히 한 번 울린다', () => {
    core.reminders.create({ title: '회의', remindAt: at(8, 30).toISOString() })
    s.start()
    vi.advanceTimersByTime(30 * 60_000 - 1)
    expect(calls).toEqual([])
    vi.advanceTimersByTime(1)
    expect(calls).toEqual([{ titles: ['회의'], late: false }])
    vi.advanceTimersByTime(3 * 3600_000)
    expect(calls).toHaveLength(1)
  })
  it('앱을 껐던 동안 지난 알림은 다음 실행에서 한 번만 울린다', async () => {
    core.reminders.create({ title: '놓침', remindAt: at(7).toISOString() })
    s.start()
    expect(calls).toEqual([{ titles: ['놓침'], late: true }])
    expect([...s.pending]).toHaveLength(1)
    s.stop()
    core.close()
    await open()
    s = make()
    s.start()
    vi.advanceTimersByTime(600_000)
    expect(calls).toHaveLength(1)
    expect([...s.pending]).toHaveLength(0)
  })
  it('절전으로 타이머가 멈췄어도 깨어나면 바로 울린다', () => {
    core.reminders.create({ title: '점심', remindAt: at(12).toISOString() })
    s.start()
    vi.setSystemTime(at(14)) // 타이머는 그대로이고 시계만 흐른 상태
    expect(calls).toEqual([])
    s.poke()
    expect(calls).toEqual([{ titles: ['점심'], late: true }])
  })
  it('5분 뒤 다시 알리고, 완료하면 울리지 않는다', () => {
    const r = core.reminders.create({ title: '전화', remindAt: at(8, 1).toISOString() })
    s.start()
    vi.advanceTimersByTime(60_000)
    expect(calls).toHaveLength(1)
    s.snooze(r.id)
    expect([...s.pending]).toEqual([])
    vi.advanceTimersByTime(5 * 60_000 - 1)
    expect(calls).toHaveLength(1)
    vi.advanceTimersByTime(1)
    expect(calls).toHaveLength(2)
    s.snooze(r.id)
    s.complete(r.id)
    vi.advanceTimersByTime(3600_000)
    expect(calls).toHaveLength(2)
  })
  it('시각을 바꾸면 새 시각에 다시 울린다', () => {
    const r = core.reminders.create({ title: 'A', remindAt: at(7).toISOString() })
    s.start()
    core.reminders.update(r.id, { remindAt: at(9).toISOString() })
    s.poke()
    vi.advanceTimersByTime(3600_000)
    expect(calls.map((c) => c.late)).toEqual([true, false])
  })
})

describe('시간을 정한 일', () => {
  const MIN = 60_000
  const today = localDate(at(8))
  const note = (content: string, more: object = {}): string => core.entries.create({ title: '메모', entryDate: today, content, ...more }).id
  const run = (minutes: number): void => void vi.advanceTimersByTime(minutes * MIN)
  const again = async (): Promise<void> => {
    s.stop()
    core.close()
    await open()
    s = make()
    s.start()
  }

  it('할 일과 회의를 정한 때에 한 번씩만 알리고, 다시 켜도 되풀이하지 않는다', async () => {
    note(`- [ ] 업체 전화 09:00 >${today}\n- [ ] 견적서 >${today}`)
    note('', { title: '주간 회의', startTime: '09:30', endTime: '10:00' })
    const before = JSON.stringify([core.db.all('SELECT * FROM entries ORDER BY id'), core.db.all('SELECT * FROM scheduled_tasks ORDER BY id')])
    s.start()
    run(49)
    expect(plans).toEqual([])
    run(1)
    expect(plans).toEqual([`${today} 08:50 10분 뒤 09:00 업체 전화`])
    await again()
    run(180)
    expect(plans).toEqual([`${today} 08:50 10분 뒤 09:00 업체 전화`, `${today} 09:20 10분 뒤 09:30 주간 회의`])
    expect(core.reminders.list({ includeDone: true })).toEqual([])
    expect(JSON.stringify([core.db.all('SELECT * FROM entries ORDER BY id'), core.db.all('SELECT * FROM scheduled_tasks ORDER BY id')])).toBe(before)
  })
  it('자정을 넘는 일도 전날 밤에 알린다', () => {
    note('', { title: '새벽 점검', entryDate: '2026-04-09', startTime: '00:05' })
    note('- [ ] 자정 배포 0:00 >2026-04-09')
    s.start()
    run(24 * 60)
    expect(plans).toEqual(['2026-04-08 23:50 10분 뒤 00:00 자정 배포', '2026-04-08 23:55 10분 뒤 00:05 새벽 점검'])
  })
  it('정각에 알리도록 하면 자정에 시작하는 일도 그때 알린다', () => {
    lead = 0
    note('- [ ] 자정 배포 0:00 >2026-04-09\n- [ ] 마감 23:59 >2026-04-08')
    s.start()
    run(24 * 60)
    expect(plans).toEqual(['2026-04-08 23:59 지금 23:59 마감', '2026-04-09 00:00 지금 00:00 자정 배포'])
  })
  it('끝낸 일, 맡긴 일, 시간이 없는 일, 휴지통과 보관한 기록은 알리지 않는다', () => {
    note(`- [x] 끝냄 09:00 >${today}\n- [ ] 맡김 @정서연 09:00 >${today}\n- [ ] 시간 없음 >${today}\n- [ ] 날짜 없음 09:00`)
    note('', { title: '끝낸 회의', startTime: '09:00', status: 'Done' })
    core.entries.remove([note(`- [ ] 버린 일 09:00 >${today}`), note('', { title: '버린 회의', startTime: '09:00' })])
    for (const id of [note(`- [ ] 보관한 일 09:00 >${today}`), note('', { title: '보관한 회의', startTime: '09:00' })]) core.entries.update(id, { isArchived: true })
    s.start()
    run(180)
    expect(plans).toEqual([])
  })
  it('켜거나 절전에서 깨어났을 때 시작 전이면 바로 알리고, 시작했으면 알리지 않는다', () => {
    note('', { title: '지난 회의', startTime: '07:00' })
    note('', { title: '곧 회의', startTime: '08:03' })
    note('', { title: '점심 회의', startTime: '12:00' })
    note('', { title: '오후 회의', startTime: '14:05' })
    note('', { title: '모레 회의', entryDate: '2026-04-10', startTime: '10:05' })
    s.start()
    expect(plans).toEqual([`${today} 08:00 3분 뒤 08:03 곧 회의`])
    vi.setSystemTime(at(14)) // 타이머는 그대로이고 시계만 흐른 상태
    s.poke()
    expect(plans.slice(1)).toEqual([`${today} 14:00 5분 뒤 14:05 오후 회의`])
    vi.setSystemTime(at(10, 0, 10))
    s.poke()
    expect(plans.slice(2)).toEqual(['2026-04-10 10:00 5분 뒤 10:05 모레 회의'])
  })
  it('알릴 때가 지난 일을 새로 적으면 알리지 않고, 시간을 뒤로 옮기면 다시 알린다', () => {
    s.start()
    run(30.5)
    const id = note(`- [ ] 급한 일 08:35 >${today}`)
    s.plansChanged()
    s.plansChanged()
    run(3)
    expect(plans).toEqual([])
    core.entries.update(id, { content: `- [ ] 급한 일 09:00 >${today}` })
    s.plansChanged()
    run(60)
    expect(plans).toEqual([`${today} 08:50 10분 뒤 09:00 급한 일`])
    core.entries.update(id, { content: `- [ ] 급한 일 11:00 >${today}` })
    s.plansChanged()
    run(120)
    expect(plans.slice(1)).toEqual([`${today} 10:50 10분 뒤 11:00 급한 일`])
  })
  it('알린 뒤 글만 고치면 다시 알리지 않는다', () => {
    const id = note(`- [ ] 전화 08:20 >${today}`)
    s.start()
    run(11)
    core.entries.update(id, { content: `- [ ] 업체에 전화 08:20 >${today}` })
    s.plansChanged()
    run(60)
    expect(plans).toHaveLength(1)
  })
  it('끄면 알리지 않고, 하루가 지난 기록은 지운다', () => {
    lead = null
    note('', { title: '회의', startTime: '09:00' })
    s.start()
    run(180)
    expect(plans).toEqual([])
    lead = 5
    note('', { title: '오늘 회의', startTime: '13:00' })
    note('', { title: '모레 회의', entryDate: '2026-04-10', startTime: '13:00' })
    run(240)
    expect(plans).toEqual([`${today} 12:55 5분 뒤 13:00 오늘 회의`])
    expect(s.pendingPlans()).toEqual([])
    run(48 * 60)
    expect(plans).toHaveLength(2)
    expect(Object.keys(JSON.parse(core.settings.get('v5_plan_alerts_seen', '{}')) as object)).toHaveLength(1)
  })
})

describe('반복 기록', () => {
  const titles = (): string[] => core.entries.list({ sort: 'entryDate', ascending: true }).map((e) => e.title)
  it('자정을 넘기면 하루에 한 번 만들고, 다시 시작해도 중복되지 않는다', async () => {
    core.recurring.create({ templateId: 'tpl-daily', recurType: 'daily' })
    s.start()
    expect(titles()).toHaveLength(1)
    vi.advanceTimersByTime(60 * 60_000)
    expect(titles()).toHaveLength(1)
    vi.setSystemTime(at(0, 0, 9))
    s.poke()
    s.poke()
    expect(titles()).toHaveLength(2)
    expect(titles()[1]).toContain('2026-04-09')
    s.stop()
    core.close()
    await open()
    s = make()
    s.start()
    expect(titles()).toHaveLength(2)
  })
  it('실행 중에 만든 규칙은 오늘 해당하면 바로 실행한다', () => {
    s.start()
    core.recurring.create({ templateId: 'tpl-daily', recurType: 'weekly', recurDays: '3' }) // 2026-04-08은 수요일
    core.recurring.create({ templateId: 'tpl-idea', recurType: 'weekly', recurDays: '4' })
    s.recurringChanged()
    s.recurringChanged()
    expect(titles()).toHaveLength(1)
    expect(core.entries.list()[0]!.entryDate).toBe(localDate(at(8)))
  })
  it('매월 규칙은 정한 날짜에만 실행한다', () => {
    core.recurring.create({ templateId: 'tpl-daily', recurType: 'monthly', recurDays: '1,9' })
    s.start()
    expect(titles()).toHaveLength(0)
    vi.setSystemTime(at(9, 0, 9))
    s.poke()
    expect(titles()).toHaveLength(1)
  })
})

describe('휴지통 정리', () => {
  const trashed = (daysAgo: number): string => {
    const e = core.entries.create({ title: `${daysAgo}일 전` })
    core.db.run('UPDATE entries SET deleted_at = ? WHERE id = ?', [new Date(Date.now() - daysAgo * 86400_000).toISOString(), e.id])
    return e.id
  }
  it('보관 기간이 지난 것만 지우고, 시작 직후에는 미룬다', () => {
    const old = trashed(31)
    const recent = trashed(29)
    const alive = core.entries.create({ title: '남김' }).id
    s.start()
    expect(core.entries.get(old)).not.toBeNull()
    vi.advanceTimersByTime(60_000)
    expect(core.entries.get(old)).toBeNull()
    expect(core.entries.get(recent)).not.toBeNull()
    expect(core.entries.get(alive)).not.toBeNull()
    vi.setSystemTime(at(8, 0, 11))
    s.poke()
    expect(core.entries.get(recent)).toBeNull()
  })
  it('0이면 지우지 않는다', () => {
    trashDays = 0
    const old = trashed(400)
    s.start()
    vi.advanceTimersByTime(3600_000)
    expect(core.entries.get(old)).not.toBeNull()
  })
  it('휴지통을 비우지 못한 날에도 레이어 자료는 치운다', () => {
    vi.spyOn(core.attachments, 'expireTrash').mockImplementation(() => { throw new Error('파일이 열려 있음') })
    const swept = vi.spyOn(core.attachments, 'sweepLayers')
    s.start()
    vi.advanceTimersByTime(60_000)
    expect(swept).toHaveBeenCalledTimes(1)
    expect(errors.splice(0)).toHaveLength(1)
  })
})

it('구버전 데이터의 지난 알림도 한 번만 울린다', async () => {
  core.close()
  rmSync(dir, { recursive: true, force: true })
  createLegacyData(dir)
  vi.setSystemTime(at(10))
  await open()
  s = make()
  s.start()
  expect(calls).toEqual([{ titles: ['회의 준비'], late: true }])
  expect(core.reminders.list({ entryId: IDS.e1 })[0]!.isDone).toBe(false)
})
