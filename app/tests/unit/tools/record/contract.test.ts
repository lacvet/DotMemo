/** 화면과 설정에서 온 값 읽기 */
import { describe, expect, it } from 'vitest'
import { boxOf, FIRST_RECORD, recordPlanOf } from '../../../../src/shared/tools/record'

describe('녹화의 고른 것 읽기', () => {
  it('모르는 값은 쓰던 것을 그대로 둔다', () => {
    expect(recordPlanOf('{"what":"window","mic":true,"sound":"x","cursor":false}'))
      .toEqual({ what: 'window', mic: true, sound: false, cursor: false, app: false, wait: true, box: null })
    for (const x of ['', '{', 'null', '[]', undefined, 3]) expect(recordPlanOf(x)).toEqual(FIRST_RECORD)
    expect(recordPlanOf({ what: 'moon', box: { x: 2, y: 0, w: 1, h: 1 } })).toEqual(FIRST_RECORD)
  })
  it('처음에는 마이크와 컴퓨터 소리가 꺼져 있다', () => {
    expect([FIRST_RECORD.mic, FIRST_RECORD.sound]).toEqual([false, false])
  })
  it('화면 밖의 자리는 받지 않고, 끝까지 끈 자리는 끝에 맞춘다', () => {
    expect(boxOf({ x: 0.25, y: 0.5, w: 0.75000001, h: 0.5 })).toEqual({ x: 0.25, y: 0.5, w: 0.75, h: 0.5 })
    for (const x of [null, {}, { x: -1, y: 0, w: 1, h: 1 }, { x: 0, y: 0, w: 0, h: 1 }, { x: 0, y: 0, w: 2, h: 1 },
      { x: 1, y: 0, w: '1', h: 1 }, { x: Number.NaN, y: 0, w: 1, h: 1 }])
      expect(boxOf(x)).toBeNull()
  })
})
