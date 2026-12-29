// 많은 기록을 바꾸는 동안에도 메인 프로세스가 다른 요청을 받는지 확인한다. 한도는 컴퓨터가 느려도 넘지 않게 넉넉히 둔다
import { expect, test } from 'vitest'
import { applyReplace, undoReplace } from '../../../src/main/repos/replace'
import { openCore } from '../services/helpers'

test('기록 3,000개를 바꾸고 되돌리는 동안 오래 멈추지 않는다', async () => {
  const c = await openCore()
  const text = '설계팀 회의에서 정한 내용을 적는다. '.repeat(5)
  const ids = c.db.tx(() => Array.from({ length: 3000 }, (_, i) => c.entries.create({ title: `기록 ${i}`, content: `${Array.from({ length: 8 }, (_, k) => `${i}-${k} ${text}`).join('\n\n')}\n- [ ] 설계팀 확인 ${i} >2026-12-24`, entryDate: '2026-03-01' }).id))
  let [last, longest, on] = [performance.now(), 0, true]
  const tick = (): void => {
    const now = performance.now()
    longest = Math.max(longest, now - last)
    last = now
    if (on) setImmediate(tick)
  }
  tick()
  const start = performance.now()
  const r = await applyReplace(c, { find: '설계팀', replace: '개발팀', matchCase: false, wholeWord: false, titles: false, projectId: null }, ids)
  const applied = performance.now()
  expect(await undoReplace(c, r.undo)).toEqual([])
  on = false
  console.log({ apply: `${(applied - start).toFixed(0)}ms`, undo: `${(performance.now() - applied).toFixed(0)}ms`, longest: `${longest.toFixed(0)}ms` })
  expect(r).toMatchObject({ entries: 3000, places: 3000 * 41 })
  expect(longest).toBeLessThan(500)
}, 60_000)
