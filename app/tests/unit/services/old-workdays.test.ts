/** 5.19.0이 영업일 표시와 회사 쉬는 날이 든 자료를 열고, 고치고, 끝낸다. 그 버전의 코드를 git에서 꺼내 실제로 돌린다 */
import { join } from 'node:path'
import { afterEach, expect, it, vi } from 'vitest'
import { OFF_SCOPE, offId } from '../../../src/shared/workdays'
import { openCore, tempDir } from './helpers'
import { checkout, has } from './old'

afterEach(() => void vi.useRealTimers())
const COMMIT = 'a7d4977'
const now = (d: string): void => { vi.useFakeTimers({ toFake: ['Date'] }).setSystemTime(new Date(`${d}T10:00:00`)) }

it.skipIf(!has(COMMIT))('5.19.0에서 끝내도 반복이 끊기지 않고, 5.21에서 다시 영업일에 맞는다', async () => {
  const src = checkout(COMMIT)
  const { Core } = await import(/* @vite-ignore */ join(src, 'src/main/core.ts')) as typeof import('../../../src/main/core')
  const { DataPaths } = await import(/* @vite-ignore */ join(src, 'src/main/db/paths.ts')) as typeof import('../../../src/main/db/paths')
  const dir = tempDir()
  now('2026-12-31')
  const body = '- [ ] 월 마감 (쉬는 날이면 이전 영업일) @정서연 14:00 (매달 말일) >2026-12-31\n- [ ] 다른 일'
  const c = await openCore(dir)
  c.views.save({ id: offId('2027-02-26'), scope: OFF_SCOPE, name: '창립기념일', type: 'list', config: { dayOff: { from: '2027-02-26', to: '2027-02-26' } } })
  const id = c.entries.create({ title: '반복', content: body, entryDate: '2026-12-31' }).id
  c.close()

  const old = await Core.open(new DataPaths('', dir), { userName: '시험' })
  expect(old.entries.require(id).content).toBe(body)
  expect(old.views.list('all')).toEqual([])
  const [t] = old.tasks.list()
  expect(t).toMatchObject({ dueDate: '2026-12-31' })
  old.toggleTask(t!.id, true)
  // 쉬는 날을 몰라 일요일 그대로 잡지만 반복은 이어진다
  const next = '- [ ] 월 마감 (쉬는 날이면 이전 영업일) @정서연 14:00 (매달 말일) >2027-01-31'
  expect(old.entries.require(id).content).toBe(`${next}\n- [x] 월 마감 (쉬는 날이면 이전 영업일) ✅ 2026-12-31 @정서연 14:00 (매달 말일) >2026-12-31\n- [ ] 다른 일`)
  old.toggleTask(old.tasks.list({ includeDone: true }).find((x) => x.isDone)!.id, false)
  expect(old.entries.require(id).content).toBe(body)
  old.toggleTask(old.tasks.list().find((x) => !x.isDone)!.id, true)
  old.close()

  now('2027-01-29')
  const back = await openCore(dir)
  back.toggleTask(back.tasks.list().find((x) => !x.isDone)!.id, true)
  // 2월 26일은 회사가 쉬어 25일이다
  expect(back.entries.require(id).content.split('\n')[0]).toBe('- [ ] 월 마감 (쉬는 날이면 이전 영업일) @정서연 14:00 (매달 말일) >2027-02-25')
}, 60_000)
