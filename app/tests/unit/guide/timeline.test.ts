/** 움직이는 설명서: 시각마다 무엇을 보이는지 */
import { describe, expect, it } from 'vitest'
import { keyNames } from '../../../src/guide/player/keys'
import { clock, HINT, lastAt, lookAt, pieces, sceneAt, stopAt, stopsOf } from '../../../src/guide/player/timeline'
import { reading, travel } from '../../../src/guide/timing'
import { around, frame, mix } from '../../../src/guide/view'
import { track } from './tracks'

describe('시각', () => {
  it('at이 넘지 않는 마지막 것을 찾는다', () => {
    const list = [[0], [10], [10], [30]] as const
    expect([-1, 0, 9, 10, 29, 30, 99].map((t) => lastAt(list, t))).toEqual([-1, 0, 0, 2, 2, 3, 3])
  })
  it('장면이 바뀌는 때에 맞춰 번호가 바뀐다', () => {
    expect([0, 3999, 4000, 99_999].map((t) => sceneAt(track(), t))).toEqual([0, 0, 1, 1])
  })
  it('커서는 떠난 자리에서 닿을 자리까지 끊기지 않고 간다', () => {
    const at = (t: number) => lookAt(track(), t).cursor
    expect(at(999)).toEqual([100, 100])
    expect(at(1500)).toEqual([200, 150])
    expect(at(2000)).toEqual([300, 200])
    let last = 100
    for (let t = 1000; t <= 2000; t += 16) {
      const [x] = at(t)
      expect(x).toBeGreaterThanOrEqual(last)
      expect(x - last).toBeLessThan(20)
      last = x
    }
  })
  it('누르기 조금 전부터 테두리를 보이고, 누르는 동안만 눌린 모양이다', () => {
    const at = (t: number) => { const { ring, down } = lookAt(track(), t); return [!!ring, down] }
    expect([2000 - HINT - 1, 2000 - HINT, 1999].map(at)).toEqual([[false, false], [true, false], [true, false]])
    expect([2000, 2180, 2181, 3000].map(at)).toEqual([[true, true], [true, true], [true, false], [false, false]])
    expect(lookAt(track(), 2100).ring).toEqual([280, 190, 40, 20])
  })
  it('끄는 동안에는 테두리가 잡은 자리에 남지 않는다', () => {
    const t = track({ presses: [[2000, 3300, [280, 190, 40, 20]]] })
    expect([2100, 2600, 3300].map((x) => !!lookAt(t, x).ring)).toEqual([true, false, false])
    expect([2100, 2600, 3300, 3301].map((x) => lookAt(t, x).down)).toEqual([true, true, true, false])
  })
  it('글자를 치는 동안과 다시 움직이기 전에는 커서를 숨긴다', () => {
    const t = track({ typing: [[2500, 3000]], moves: [[0, 0, 100, 100], [5000, 500, 300, 200]] })
    expect([2499, 2500, 3500, 4999, 5000].map((x) => lookAt(t, x).shown)).toEqual([1, 0, 0, 0, 1])
  })
  it('확대는 정한 시간에 걸쳐 바뀌고 되돌아온다', () => {
    const t = track({ views: [[1000, 600, [100, 100, 200, 100]], [5000, 600, null]] })
    expect(lookAt(t, 0).view).toEqual([0, 0, 1200, 750])
    expect(lookAt(t, 1600).view[2]).toBeCloseTo(1200 / 1.75)
    const mid = lookAt(t, 1300).view[2]
    expect(mid).toBeGreaterThan(1200 / 1.75)
    expect(mid).toBeLessThan(1200)
    expect(lookAt(t, 5600).view).toEqual([0, 0, 1200, 750])
  })
  it('누른 키, 끌고 가는 것, 컴퓨터 이름은 그 시간에만 보인다', () => {
    const carries = [{ at: 3000, until: 4000, image: 'data:,', dx: 5, dy: 5, w: 10, h: 10 }]
    const t = track({ keys: [[1000, 2000, 'Ctrl+N']], carries, names: [[2000, '사무실 PC'], [6000, '노트북']] })
    expect([999, 1000, 1999, 2000].map((x) => lookAt(t, x).key)).toEqual([null, 'Ctrl+N', 'Ctrl+N', null])
    expect([2999, 3000, 4000].map((x) => !!lookAt(t, x).carry)).toEqual([false, true, false])
    expect([0, 2000, 6000].map((x) => lookAt(t, x).name)).toEqual([null, '사무실 PC', '노트북'])
  })
  it('글자 넣는 막대는 옮겨 간 자리에 보이고, 넣을 곳이 없으면 숨는다', () => {
    const t = track({ carets: [[1000, [10, 20, 1.5, 18]], [2000, [30, 20, 1.5, 18]], [3000, null]] })
    expect([0, 1000, 2500, 3000].map((x) => lookAt(t, x).caret?.[0] ?? null)).toEqual([null, 10, 30, null])
  })
  it('한 장씩 볼 때는 누르기 바로 전과 장면의 끝에서 멈춘다', () => {
    const stops = stopsOf(track())
    expect(stops).toEqual([1999, 3999, 9999])
    expect([0, 1999, 2000, 20_000].map((t) => stopAt(stops, t))).toEqual([1999, 1999, 3999, 9999])
  })
  it('거의 붙은 멈춤은 뒤의 것만 남긴다', () => {
    expect(stopsOf(track({ presses: [[3900, 3950, [0, 0, 1, 1]]] }))).toEqual([3999, 9999])
  })
})

describe('자막과 키', () => {
  it('이름, 키, 적는 글을 나눈다', () => {
    expect(pieces('‘새 기록’은 [[Ctrl+N]], `/표`입니다.')).toEqual([
      { kind: 'name', text: '새 기록' }, { kind: 'text', text: '은 ' }, { kind: 'key', text: 'Ctrl+N' },
      { kind: 'text', text: ', ' }, { kind: 'code', text: '/표' }, { kind: 'text', text: '입니다.' }
    ])
  })
  it('맥에서 보면 맥의 키로 적는다', () => {
    expect(keyNames('Ctrl+Shift+F', false)).toEqual(['Ctrl', 'Shift', 'F'])
    expect(keyNames('Ctrl+Shift+F', true)).toEqual(['⌘', '⇧', 'F'])
  })
  it('시간은 분과 초로 적는다', () => {
    expect([0, 9999, 61_000].map(clock)).toEqual(['0:00', '0:09', '1:01'])
  })
})

describe('자리와 빠르기', () => {
  it('여럿을 감싸고, 화면과 같은 비율로 화면 안에서 확대한다', () => {
    expect(around([[10, 20, 30, 40], [100, 5, 10, 10]])).toEqual([10, 5, 100, 55])
    const [x, y, w, h] = frame([1100, 700, 80, 40], [1200, 750])
    expect(w / h).toBeCloseTo(1200 / 750)
    expect(x + w).toBeCloseTo(1200)
    expect(y + h).toBeCloseTo(750)
    // 화면보다 큰 것은 확대하지 않는다
    expect(frame([0, 0, 1200, 750], [1200, 750])).toEqual([0, 0, 1200, 750])
    expect(mix([0, 0, 10, 10], [10, 20, 30, 40], 0.5)).toEqual([5, 10, 20, 25])
  })
  it('멀수록 오래 가지만 너무 길지 않고, 긴 자막은 오래 보인다', () => {
    expect(travel([0, 0], [100, 0])).toBeLessThan(travel([0, 0], [500, 0]))
    expect(travel([0, 0], [5000, 0])).toBe(950)
    expect(reading('‘저장’')).toBe(reading('저장'))
    expect(reading('긴 자막입니다')).toBeGreaterThan(reading('짧다'))
  })
})
