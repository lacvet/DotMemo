/** 재생 막대에서 찾아가는 자리와, 장면 띠의 칸 */
import { describe, expect, it } from 'vitest'
import { seekTo, tallest } from '../../../../src/renderer/src/features/tools/record/geometry'
import { coverOf, shotsOf } from '../../../../src/renderer/src/features/tools/record/strip'

describe('보는 자리', () => {
  it('누른 자리의 시각을 주고, 표시 가까이면 표시로 맞춘다', () => {
    expect(seekTo(50, 200, 40, [])).toBe(10)
    expect(seekTo(52, 200, 40, [10, 30])).toBe(10)
    expect(seekTo(60, 200, 40, [10, 30])).toBe(12)
  })
  it('막대 밖으로 끌면 처음과 끝에 멈춘다', () => {
    expect([seekTo(-20, 200, 40, []), seekTo(900, 200, 40, [])]).toEqual([0, 40])
  })
})
it('크게 볼 때 화면이 낮으면 영상을 줄여 단추 자리를 남긴다', () => {
  expect([1040, 672, 569, 300].map(tallest)).toEqual([400, 400, 309, 160])
})
describe('장면 띠', () => {
  it('폭에 맞는 수만큼 고르게 나누고 칸의 가운데 장면을 고른다', () => {
    expect(shotsOf(640, 40, 16 / 9, 9)).toEqual([0.5, 1.5, 2.5, 3.5, 4.5, 5.5, 6.5, 7.5, 8.5])
    expect(shotsOf(10, 40, 16 / 9, 8)).toEqual([4])
  })
  it('길이나 크기를 모르면 그리지 않는다', () => {
    expect([shotsOf(0, 40, 1, 9), shotsOf(640, 40, 16 / 9, 0), shotsOf(640, 40, Number.NaN, 9)]).toEqual([[], [], []])
  })
  it('찌그러뜨리지 않고 가운데를 잘라 칸을 채운다', () => {
    expect(coverOf({ width: 1600, height: 900 }, { width: 90, height: 90 })).toEqual([350, 0, 900, 900])
    expect(coverOf({ width: 100, height: 200 }, { width: 50, height: 50 })).toEqual([0, 50, 100, 100])
  })
})
