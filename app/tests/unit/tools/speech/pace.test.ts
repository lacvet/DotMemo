/** 기다릴지, 스레드 몇으로 할지, 얼마나 남았는지(계획 6절) */
import { describe, expect, it } from 'vitest'
import { type Condition, pace, remaining, ROOM_TO_GO_ON, ROOM_TO_START } from '../../../../src/main/tools/common/speech/pace'

const GB = 1024 ** 3
const calm: Condition = { capturing: null, battery: false, idleSeconds: 0, free: 8 * GB, cpus: 10, hurry: false, running: false }
const at = (x: Partial<Condition>) => pace({ ...calm, ...x })

describe('기다림', () => {
  it('녹음, 화면 녹화, 영상 내보내기가 가장 먼저다. 빨리 해도 기다린다', () => {
    for (const capturing of ['voice', 'screen', 'video'] as const) {
      expect(at({ capturing, hurry: true })).toEqual({ wait: capturing })
      expect(at({ capturing, battery: true, free: 0, running: true })).toEqual({ wait: capturing })
    }
  })
  it('배터리면 기다리고, 빨리 하라고 하면 한다', () => {
    expect(at({ battery: true })).toEqual({ wait: 'battery' })
    expect(at({ battery: true, running: true })).toEqual({ wait: 'battery' })
    expect(at({ battery: true, hurry: true })).toEqual({ threads: 4 })
  })
  it('2GB가 남아야 시작하고, 도는 동안에는 0.5GB 아래면 멈춘다. 빨리 해도 같다', () => {
    expect([ROOM_TO_START, ROOM_TO_GO_ON]).toEqual([2 * GB, 0.5 * GB])
    expect(at({ free: 2 * GB - 1 })).toEqual({ wait: 'memory' })
    expect(at({ free: 2 * GB })).toEqual({ threads: 2 })
    expect(at({ free: GB, running: true })).toEqual({ threads: 2 })
    expect(at({ free: GB / 2 - 1, running: true, hurry: true })).toEqual({ wait: 'memory' })
  })
})

describe('스레드', () => {
  it.each([
    [10, 0, false, 2], [10, 60, false, 2], [10, 61, false, 4], [10, 0, true, 4], [8, 0, false, 2], [8, 100, false, 4],
    [4, 0, false, 1], [4, 61, false, 2], [4, 0, true, 2], [7, 0, false, 1]
  ])('프로세서 %i, 비운 지 %i초, 빨리 %s면 %i', (cpus, idleSeconds, hurry, threads) => {
    expect(at({ cpus, idleSeconds, hurry })).toEqual({ threads })
  })
})

describe('남은 시간', () => {
  it('네 조각을 끝내기 전에는 모른다. 이 컴퓨터에서 잰 것이 있으면 처음부터 보인다', () => {
    expect(remaining(3600, [1, 1, 1], null)).toBeNull()
    expect(remaining(3600, [], 1)).toBe(3600)
  })
  it('최근 여덟 조각의 가운데 값으로 셈하고 5분 단위로 올린다', () => {
    expect(remaining(3600, [0.5, 0.5, 0.5, 0.5], 9)).toBe(1800)
    expect(remaining(1000, [9, 9, 9, 9, 9, 1, 1, 1, 1, 1, 1, 1, 1], null)).toBe(1200)
    expect(remaining(10, [1, 1, 1, 1], null)).toBe(300)
    expect(remaining(0, [1, 1, 1, 1], null)).toBe(0)
  })
})
