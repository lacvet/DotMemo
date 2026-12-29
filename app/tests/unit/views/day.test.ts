/** 하루를 한눈에: 고리의 각도, 진행 세기, 그날 일정 */
import { describe, expect, it } from 'vitest'
import type { EntrySummary, Reminder } from '../../../src/shared/types'
import { daySchedule, type PlanItem } from '../../../src/renderer/src/features/views/model/plan'
import { progress, type ListTask } from '../../../src/renderer/src/features/views/model/task-order'
import { fillFrames, halves } from '../../../src/renderer/src/ui/Ring'

describe('진행 고리', () => {
  it('오른쪽 반이 다 찬 뒤 왼쪽 반이 찬다', () => {
    expect(halves(0)).toEqual([0, 0])
    expect(halves(0.25)).toEqual([90, 0])
    expect(halves(0.5)).toEqual([180, 0])
    expect(halves(0.75)).toEqual([180, 90])
    expect(halves(1)).toEqual([180, 180])
  })
  it('지금 자리에서 시작해 새 값에서 끝나고, 되돌아가지 않는다', () => {
    const f = fillFrames(0.25, 0.75)
    expect(f[0]).toEqual([90, 0])
    expect(f.at(-1)).toEqual([180, 90])
    const sums = f.map(([a, b]) => a + b)
    expect(sums).toEqual([...sums].sort((a, b) => a - b))
    // 줄어들 때는 거꾸로 간다
    expect(fillFrames(1, 0).at(-1)).toEqual([0, 0])
  })
})

const task = (text: string, more: Partial<ListTask> = {}): ListTask => ({ id: text, entryId: 'e', line: 0, text, dueDate: '2026-04-06', entryTitle: '', projectId: null, isDone: false, doneOn: null, saved: null, ...more })
describe('하루의 진행', () => {
  it('남은 일과 끝낸 일을 더해 센다', () => {
    expect(progress([task('가'), task('나')], [task('다', { isDone: true })])).toEqual({ done: 1, total: 3 })
    expect(progress([], [])).toEqual({ done: 0, total: 0 })
  })
  it('방금 끝내 제자리에 붙들어 둔 줄은 바로 끝낸 것으로 센다', () => {
    expect(progress([task('가', { ending: true }), task('나')], [])).toEqual({ done: 1, total: 2 })
  })
  it('남에게 맡긴 일은 내 진행에 넣지 않는다', () => {
    expect(progress([task('가'), task('나 @김민준')], [task('다 @김민준', { isDone: true })])).toEqual({ done: 0, total: 1 })
  })
})

describe('그날 일정', () => {
  const entry = (id: string, startTime: string | null, entryDate = '2026-04-06'): EntrySummary => ({ id, title: id, entryDate, startTime, endTime: null }) as EntrySummary
  const remind = (id: string, remindAt: string): Reminder => ({ id, title: id, remindAt }) as Reminder
  it('시간을 정한 기록과 알림만 시간순으로 모은다', () => {
    const list = daySchedule('2026-04-06', [entry('오후', '14:00'), entry('시간 없음', null), entry('오전', '09:30'), entry('다른 날', '08:00', '2026-04-07')], [remind('알림', '2026-04-06T11:00:00'), remind('내일 알림', '2026-04-07T11:00:00')])
    expect(list.map((x) => x.key)).toEqual(['e:오전', 'r:알림', 'e:오후'])
  })
  it('구글 일정도 시간순으로 끼우고, 종일 일정은 뺀다', () => {
    const google = (key: string, start: number | null): PlanItem => ({ kind: 'google', key, date: '2026-04-06', start, end: start }) as PlanItem
    expect(daySchedule('2026-04-06', [entry('오전', '09:30')], [], [google('g:점심', 720), google('g:종일', null), google('g:아침', 540)]).map((x) => x.key)).toEqual(['g:아침', 'e:오전', 'g:점심'])
  })
})
