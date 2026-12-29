import { beforeEach, expect, it } from 'vitest'
import { forget, KEPT, tap, timings, took } from '../../../src/main/tools/common/timing'

beforeEach(forget)

it('100ms보다 짧은 것도 숫자만 적는다', () => {
  took('grab.copy', 3.4)
  took('grab.copy', 12.6)
  expect(timings()).toEqual({ 'grab.copy': [3, 13] })
})
it('이름마다 최근 것만 남기고, 숫자가 아니거나 음수면 버린다', () => {
  for (let i = 0; i < KEPT + 5; i++) took('step.saved', i)
  took('cover.shown', Number.NaN)
  took('cover.shown', -1)
  took('cover.shown', Number.POSITIVE_INFINITY)
  expect(timings()['step.saved']).toHaveLength(KEPT)
  expect(timings()['step.saved']![0]).toBe(5)
  expect(timings()['cover.shown']).toBeUndefined()
})
it('받은 사본을 고쳐도 적어 둔 것은 그대로고, 듣던 것은 끊을 수 있다', () => {
  const heard: string[] = []
  const stop = tap((name, ms) => heard.push(`${name} ${ms}`))
  took('grab.sources', 40)
  timings()['grab.sources']!.push(1)
  stop()
  took('grab.sources', 50)
  expect(heard).toEqual(['grab.sources 40'])
  expect(timings()['grab.sources']).toEqual([40, 50])
})
