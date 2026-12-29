/** 듣는 자리와 물결의 계산 */
import { describe, expect, it } from 'vitest'
import { rangeOf } from '../../../../src/main/platform/serve'
import { flagNear, heardAt, idOf, keyOf, nearAt, startOf, whenOf } from '../../../../src/renderer/src/features/tools/voice/model'
import { barsOf, tallOf } from '../../../../src/renderer/src/features/tools/voice/wave'
import { voiceClock, voiceLong, voiceThat } from '../../../../src/shared/tools/voice'

const levels = (f: (tenth: number) => number, n = 600): Uint8Array => Uint8Array.from({ length: n }, (_, i) => f(i))

describe('듣기 시작할 자리', () => {
  it('적은 때보다 5초 앞이다. 물결이 없거나 줄곧 말하고 있으면 그대로다', () => {
    expect(startOf(20_000, null)).toBe(15_000)
    expect(startOf(20_000, levels(() => 200))).toBe(15_000)
    expect(startOf(3000, levels(() => 200))).toBe(0)
  })
  it('그 앞 2초 안에 쉬는 곳이 있으면 쉬고 난 바로 뒤로 간다', () => {
    // 13.8초부터 14.1초까지 조용하다
    expect(startOf(20_000, levels((i) => (i >= 138 && i <= 141 ? 10 : 200)))).toBe(14_200)
    // 2초보다 더 앞은 보지 않는다
    expect(startOf(20_000, levels((i) => (i < 125 ? 10 : 200)))).toBe(15_000)
    // 이미 조용한 곳이면 옮기지 않는다
    expect(startOf(20_000, levels(() => 10))).toBe(15_000)
    // 말 사이의 한 칸은 쉬는 곳이 아니다
    expect(startOf(20_000, levels((i) => (i === 140 ? 10 : 200)))).toBe(15_000)
  })
})

describe('듣고 있는 줄', () => {
  const marks = [10_000, 30_000, 31_000, 60_000].map((at) => ({ at }))
  const all = (): boolean => true
  it('적은 때의 5초 앞부터 그 줄이다', () => {
    expect(heardAt(marks, 4999, all)).toBeNull()
    expect(heardAt(marks, 5000, all)?.at).toBe(10_000)
    expect(heardAt(marks, 24_999, all)?.at).toBe(10_000)
    expect(heardAt(marks, 26_000, all)?.at).toBe(31_000)
    expect(heardAt(marks, 999_999, all)?.at).toBe(60_000)
    expect(heardAt([], 5, all)).toBeNull()
  })
  it('지운 줄은 건너뛴다', () => {
    expect(heardAt(marks, 40_000, (m) => m.at < 30_000)?.at).toBe(10_000)
    expect(heardAt(marks, 40_000, () => false)).toBeNull()
  })
  it('물결 위의 말풍선은 가까운 줄만 보인다', () => {
    expect(nearAt(marks, 21_000)?.at).toBe(31_000)
    expect(nearAt(marks, 500_000)).toBeNull()
    expect(flagNear([10_000, 14_000], 12_500)).toBe(14_000)
    expect(flagNear([10_000], 15_001)).toBeNull()
  })
  it('이름과 시각을 오간다', () => {
    const m = { voice: '1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed', at: 12_345, kind: 'flag' as const }
    expect(idOf(keyOf(m))).toEqual(m)
  })
})

describe('글과 물결', () => {
  it('시각은 내림이라 띠의 숫자와 알림의 숫자가 같다', () => {
    expect([8900, 59_999, 3_600_000, 3_725_000].map(voiceClock)).toEqual(['0:08', '0:59', '1:00:00', '1:02:05'])
    expect([8900, 60_000, 2_892_000, 3_600_000, 3_725_000, 300].map(voiceLong)).toEqual(['8초', '1분', '48분 12초', '1시간', '1시간 2분', '0초'])
    expect([voiceThat(8900), voiceThat(60_000)]).toEqual(['8초를', '1분을'])
    expect(whenOf(new Date(2026, 0, 6, 14, 5).getTime())).toBe('1월 6일 14:05')
  })
  it('막대 하나는 그 동안의 가장 큰 소리다. 물결이 짧으면 나머지는 조용하다', () => {
    const bars = barsOf(levels((i) => (i === 15 ? 255 : 0), 20), 4, 40)
    expect([...bars]).toEqual([0, 1, 0, 0])
    expect(tallOf(70)).toBe(0)
    expect(barsOf(new Uint8Array(), 0)).toHaveLength(0)
  })
})

describe('파일의 일부', () => {
  it('달라고 한 곳만 준다', () => {
    expect(rangeOf('bytes=0-', 100)).toEqual({ start: 0, end: 99 })
    expect(rangeOf('bytes=10-19', 100)).toEqual({ start: 10, end: 19 })
    expect(rangeOf('bytes=90-500', 100)).toEqual({ start: 90, end: 99 })
    expect(rangeOf('bytes=-30', 100)).toEqual({ start: 70, end: 99 })
    expect(rangeOf('bytes=-500', 100)).toEqual({ start: 0, end: 99 })
  })
  it('모르는 모양이면 통째로 주고, 파일을 벗어나면 없다고 한다', () => {
    for (const x of [null, '', 'bytes=-', 'bytes=1-2,5-6', 'items=1-2']) expect(rangeOf(x, 100)).toBeNull()
    for (const x of ['bytes=100-', 'bytes=20-10', 'bytes=-0']) expect(rangeOf(x, 100)).toBe('out')
    expect(rangeOf('bytes=0-', 0)).toBe('out')
  })
})
