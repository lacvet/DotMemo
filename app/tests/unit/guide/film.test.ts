/** 움직이는 설명서: 재생, 멈춤, 앞뒤 장면, 빠르기 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Film } from '../../../src/guide/player/film'
import { track } from './tracks'

const changed = vi.fn()
let film: Film
beforeEach(() => {
  changed.mockReset()
  film = new Film([track(), track({ id: 'two', title: '둘째 장', length: 5000, scenes: [{ at: 0, say: '하나' }], presses: [] })], changed)
})
/** 60 Hz로 ms 동안 그린다 */
const run = (ms: number, from = 0): void => { for (let t = from; t <= from + ms; t += 10) film.tick(t) }

describe('재생', () => {
  it('시계가 간 만큼 가고, 멈추면 그대로 있다', () => {
    film.tick(0)
    expect(film.time).toBe(0)
    film.play()
    run(1000)
    expect(film.time).toBe(1000)
    film.play()
    run(1000, 5000)
    expect(film.time).toBe(1000)
  })
  it('빠르기만큼 빨리 가고 끝값을 넘지 않는다', () => {
    film.faster(1)
    film.play()
    run(1000)
    expect(film.time).toBe(1250)
    for (let i = 0; i < 9; i++) film.faster(1)
    expect(film.rate).toBe(2)
    for (let i = 0; i < 9; i++) film.faster(-1)
    expect(film.rate).toBe(0.75)
  })
  it('느린 PC에서 드문드문 그려도 시계만큼 가고 장면을 모두 지난다', () => {
    const scenes = new Set<number>()
    film.play()
    for (let t = 0; t <= 8000; t += 400) {
      film.tick(t)
      scenes.add(film.scene)
    }
    expect(film.time).toBe(8000)
    expect([...scenes]).toEqual(film.track.scenes.slice(0, scenes.size).map((_, i) => i))
  })
  it('창을 가려 두었다가 돌아와도 건너뛰지 않는다', () => {
    film.play()
    film.tick(0)
    film.tick(60_000)
    expect(film.time).toBe(500)
  })
  it('장이 끝나면 다음 장으로 이어지고 마지막 장의 끝에서 멈춘다', () => {
    film.play()
    run(10_000)
    expect([film.chapter, film.playing]).toEqual([1, true])
    run(6000, 20_000)
    expect([film.chapter, film.playing, film.time, film.ended]).toEqual([1, false, 5000, true])
    film.play()
    expect([film.chapter, film.playing, film.time]).toEqual([0, true, 0])
  })
  it('장을 고르면 처음부터, 자리는 장 안에서만 옮긴다', () => {
    film.open(1, true)
    expect([film.chapter, film.time, film.playing]).toEqual([1, 0, true])
    film.seek(99_999)
    expect(film.time).toBe(5000)
    film.seek(-1)
    expect(film.time).toBe(0)
    film.open(9)
    expect(film.chapter).toBe(1)
  })
})

describe('앞뒤 장면', () => {
  it('다음은 다음 장면, 장의 끝이면 다음 장, 마지막이면 끝으로 간다', () => {
    film.next()
    expect([film.chapter, film.time]).toEqual([0, 4000])
    film.next()
    expect([film.chapter, film.time]).toEqual([1, 0])
    film.next()
    expect([film.chapter, film.time]).toEqual([1, 5000])
  })
  it('앞은 장면의 처음으로, 막 시작했으면 그 앞 장면으로 간다', () => {
    film.seek(6000)
    film.back()
    expect(film.time).toBe(4000)
    film.back()
    expect(film.time).toBe(0)
    film.back()
    expect([film.chapter, film.time]).toEqual([0, 0])
    film.open(1)
    film.back()
    expect([film.chapter, film.time]).toEqual([0, 4000])
  })
  it('움직임을 줄이면 멈춘 화면을 한 장씩 보인다', () => {
    film.still = true
    expect(film.shown).toBe(1999)
    film.next()
    expect(film.shown).toBe(3999)
    film.next()
    expect(film.shown).toBe(9999)
    film.back()
    expect(film.shown).toBe(3999)
    film.next()
    film.next()
    expect([film.chapter, film.shown]).toEqual([1, 4999])
    film.back()
    expect([film.chapter, film.shown]).toEqual([0, 9999])
  })
  it('움직임을 줄여도 누르기 바로 전 화면에는 테두리가 보인다', () => {
    film.still = true
    expect(film.track.presses[0]![0] - film.shown).toBe(1)
  })
})
