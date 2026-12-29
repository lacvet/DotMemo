/** 녹음이 있는 기록에서 영업일 반복 할 일을 끝내면 다음 할 일이 바로 위에 새 줄로 든다. 그래도 다른 줄의 시각은 제 줄에 남는다 */
import { afterEach, expect, it, vi } from 'vitest'
import type { Core } from '../../src/main/core'
import { scanTasks } from '../../src/shared/task-scan'
import { OFF_SCOPE, offId } from '../../src/shared/workdays'
import { openCore } from './services/helpers'
import { linesAt, record, textAt, voiced } from './voice-helpers'

afterEach(() => void vi.useRealTimers())
/** 28일은 회사가 쉰다 */
async function open(): Promise<Core> {
  vi.useFakeTimers({ toFake: ['Date'] }).setSystemTime(new Date('2026-12-24T10:00:00'))
  const c = await openCore()
  c.views.save({ id: offId('2026-12-28'), scope: OFF_SCOPE, name: '종무 휴무', type: 'list', config: { dayOff: { from: '2026-12-28', to: '2026-12-28' } } })
  return c
}
const DAILY = '- [ ] 재고 확인 (쉬는 날 빼고) (평일마다) >2026-12-24'
const CLOSE = '- [ ] 월 마감 (쉬는 날이면 이전 영업일) 14:00 (매달 말일) >2026-12-24'
const BODY = ['## 할 일', '- [ ] 안내 글 쓰기 >2026-12-24', DAILY, '- [ ] 견적 받기 >2026-12-24', CLOSE, '색은 두 가지로 한다', '색은 두 가지로 한다', '끝'].join('\n')
/** 되풀이하지 않는 줄. 여섯째와 일곱째는 글이 같다 */
const OTHERS = [1, 3, 5, 6, 7]
const texts = (lines: readonly number[]): string[] => lines.map((l) => BODY.split('\n')[l]!)
const id = (c: Core, name: string, done = false): string => c.tasks.list({ includeDone: true }).find((t) => t.text.startsWith(name) && t.isDone === done)!.id

it('할 일 화면에서 끝내 줄이 늘어도 다른 줄의 시각은 제 줄에 있고, 취소하면 자리까지 처음과 같다', async () => {
  const c = await open()
  const { entry } = voiced(c, BODY, OTHERS)
  c.toggleTask(id(c, '재고'), true)
  expect(c.entries.require(entry).content.split('\n').slice(2, 4)).toEqual([
    DAILY.replace('12-24', '12-29'), expect.stringMatching(/^- \[x\] 재고 확인 .*>2026-12-24$/)
  ])
  expect(linesAt(c, entry)).toEqual([1, 4, 6, 7, 8])
  expect(textAt(c, entry)).toEqual(texts(OTHERS))
  c.toggleTask(id(c, '월 마감'), true)
  expect(linesAt(c, entry)).toEqual([1, 4, 7, 8, 9])
  expect(textAt(c, entry)).toEqual(texts(OTHERS))

  c.toggleTask(id(c, '재고', true), false)
  c.toggleTask(id(c, '월 마감', true), false)
  expect(c.entries.require(entry).content).toBe(BODY)
  expect(linesAt(c, entry)).toEqual(OTHERS)
})

it('한꺼번에 끝내고 되돌려도 다른 줄의 시각은 제 줄에 있다. 두 번 녹음한 기록도 같다', async () => {
  const c = await open()
  const { entry } = voiced(c, BODY, [1, 5, 7])
  record(c, entry, [3, 6], 'voice_2.m4a', 9000)
  const { undo } = c.editTasks(scanTasks(BODY).map((t) => ({ task: { entryId: entry, line: t.line, text: t.text, dueDate: t.due }, change: { done: true } })))
  expect(c.entries.require(entry).content.split('\n')).toHaveLength(BODY.split('\n').length + 2)
  expect(linesAt(c, entry)).toEqual([1, 7, 9, 4, 8])
  // 끝낸 표시와 날은 붙었어도 같은 할 일의 줄이다
  expect(textAt(c, entry)).toEqual([expect.stringMatching(/^- \[x\] 안내 글 쓰기/), ...texts([5, 7]), expect.stringMatching(/^- \[x\] 견적 받기/), ...texts([6])])
  expect(c.undoEdits(undo)).toEqual([])
  expect(linesAt(c, entry)).toEqual([1, 5, 7, 3, 6])
})

it('끝낸 반복 할 일의 시각은 새로 생긴 다음 할 일로 옮겨 가지 않고, 취소하면 돌아온다', async () => {
  const c = await open()
  const { entry } = voiced(c, BODY, [2, 4])
  for (const name of ['재고', '월 마감']) c.toggleTask(id(c, name), true)
  for (const t of textAt(c, entry)) expect(t ?? '- [x]').toMatch(/^- \[x\]/)
  for (const name of ['재고', '월 마감']) c.toggleTask(id(c, name, true), false)
  expect(c.entries.require(entry).content).toBe(BODY)
  expect(linesAt(c, entry)).toEqual([2, 4])
})
