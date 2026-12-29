/** 할 일 순서와 시간표 계산 */
import { describe, expect, it } from 'vitest'
import { endOf, entryItem, hourRange, moveSpan, reminderItem, taskItem, workWeek } from '../../../src/renderer/src/features/views/model/plan'
import { fromOpen, fromSaved, placeTasks, putInOrder, stepTask, type ListTask } from '../../../src/renderer/src/features/views/model/task-order'
import type { ScheduledTask } from '../../../src/shared/types'
import { entry } from './helpers'

const today = '2026-12-23'
const task = (text: string, dueDate = today, o: Partial<ScheduledTask> = {}): ScheduledTask => ({ id: text, entryId: 'e', entryTitle: '회의', projectId: null, text, dueDate, isDone: false, createdAt: '', ...o }) as ScheduledTask
const names = (list: readonly ListTask[] | undefined): string[] | undefined => list?.map((t) => t.text)

describe('순서 바꾸기', () => {
  const [a, b, c] = ['가', '나', '다'].map((t) => fromSaved(task(t))) as [ListTask, ListTask, ListTask]
  const next = fromSaved(task('라', '2026-12-24'))
  const past = fromSaved(task('마', '2026-12-20'))
  const free = fromOpen({ entryId: 'e', line: 3, text: '바', dueDate: null, entryTitle: '회의', projectId: null } as never)
  const fixed = fromSaved(task('사 14:00'))
  const all = [past, fixed, a, b, c, next, free]

  it('앞뒤로 놓고, 여러 개는 차례를 지켜 함께 옮긴다', () => {
    expect(names(placeTasks(all, [c], a, false, today)?.order)).toEqual(['사 14:00', '다', '가', '나'])
    expect(names(placeTasks(all, [a, b], c, true, today)?.order)).toEqual(['사 14:00', '다', '가', '나'])
  })
  it('다른 날짜의 할 일 옆에 놓으면 그 날짜로 옮긴다', () => {
    expect(placeTasks(all, [a], next, true, today)).toEqual({ date: '2026-12-24', order: [next, a] })
    expect(placeTasks(all, [a], free, true, today)?.date).toBeNull()
    expect(placeTasks(all, [free], b, false, today)?.date).toBe(today)
  })
  it('지난 날짜로는 옮기지 않고, 시간순으로 놓이는 일은 같은 날 안에서 옮기지 않는다', () => {
    expect(placeTasks(all, [a], past, true, today)).toBeNull()
    expect(placeTasks(all, [fixed], b, true, today)).toBeNull()
    expect(placeTasks(all, [a], a, true, today)).toBeNull()
    expect(placeTasks(all, [a], fromSaved(task('끝', today, { isDone: true })), true, today)).toBeNull()
  })
  it('받아 둔 목록에서 순서를 바꾼 것만 자리를 바꾼다', () => {
    const list = [past, fixed, a, b, c, next].map((t) => t.saved!)
    expect(putInOrder(list, [c, a, b]).map((t) => t.text)).toEqual(['마', '사 14:00', '다', '가', '나', '라'])
    const open = ['하나', '둘'].map((text, line) => ({ entryId: 'e', line, text, dueDate: null, entryTitle: '', projectId: null }) as never)
    expect(putInOrder(open, [fromOpen(open[1]!), fromOpen(open[0]!)])).toEqual([open[1], open[0]])
  })
  it('키보드로 한 칸씩 옮기고 끝에서는 멈춘다', () => {
    expect(names(stepTask(all, a, 1, today)?.order)).toEqual(['사 14:00', '나', '가', '다'])
    expect(names(stepTask(all, c, -1, today)?.order)).toEqual(['사 14:00', '가', '다', '나'])
    expect(stepTask(all, a, -1, today)).toBeNull()
    expect(stepTask(all, c, 1, today)).toBeNull()
    expect(stepTask(all, fixed, 1, today)).toBeNull()
  })
})

describe('시간표에 놓기', () => {
  it('할 일, 기록, 알림을 같은 모양으로 읽는다', () => {
    expect(taskItem(task('업체 전화 @정서연 14:00-15:30'))).toMatchObject({ kind: 'task', date: today, start: 840, end: 930, parts: { name: '업체 전화', person: '정서연' } })
    expect(entryItem(entry({ id: 'm', startTime: '10:00', endTime: '24:00', entryDate: today }))).toMatchObject({ key: 'e:m', start: 600, end: 1440 })
    expect(entryItem(entry())).toMatchObject({ start: null, end: null })
    const at = new Date(2026, 11, 23, 9, 20).toISOString()
    expect(reminderItem({ id: 'r', title: '알림', remindAt: at } as never)).toMatchObject({ key: 'r:r', date: today, start: 560, end: null })
  })
  it('0시에 시작하는 기록도 시간이 있는 것으로 본다', () => {
    expect(entryItem(entry({ startTime: '00:00' })).start).toBe(0)
  })
  it('근무 시간 밖의 일이 있으면 그만큼 넓힌다', () => {
    const at = (startTime: string, endTime: string | null = null) => entryItem(entry({ startTime, endTime }))
    expect(hourRange([], 540, 1140)).toEqual([540, 1140])
    expect(hourRange([at('07:30'), at('19:30', '20:10'), entryItem(entry())], 540, 1140)).toEqual([420, 1260])
    expect(endOf(at('23:30'))).toBe(1440)
  })
  it('길이를 지키며 옮기고 하루를 넘기지 않는다', () => {
    expect(moveSpan({ start: 600, end: 690 }, 840)).toEqual({ start: 840, end: 930 })
    expect(moveSpan({ start: 600, end: null }, -30)).toEqual({ start: 0, end: null })
    expect(moveSpan({ start: 600, end: 720 }, 1410)).toEqual({ start: 1410, end: 1440 })
    expect(moveSpan({ start: null, end: null }, 540)).toEqual({ start: 540, end: null })
  })
  it('한 주는 월요일에 시작한다', () => {
    expect(workWeek('2026-12-27')).toEqual(['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27'])
    expect(workWeek('2026-12-28')[0]).toBe('2026-12-28')
    expect(workWeek('2027-01-01')[0]).toBe('2026-12-28')
  })
})
