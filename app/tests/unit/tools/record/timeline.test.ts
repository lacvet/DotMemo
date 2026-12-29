/** 받은 장과 소리 조각을 영상의 시각에 놓는 계산 */
import { describe, expect, it } from 'vitest'
import { Clock, Joiner, Timeline } from '../../../../src/renderer/src/features/tools/common/sound/timeline'
import { Pacer } from '../../../../src/renderer/src/features/tools/record/pacer'

const PERIOD = 1 / 30
/** 고정한 씨앗의 무작위 값. 0에서 1 */
function dice(seed: number): () => number {
  let s = seed
  return () => (s = (s * 16807) % 2147483647) / 2147483647
}

describe('시계 맞추기', () => {
  it('다른 시계로 적힌 때를 우리 시계로 바꾸고, 늦게 온 장도 찍힌 때를 지킨다', () => {
    const c = new Clock()
    expect(c.read(9_000_000, 510)).toBe(510)
    // 이번 것이 더 빨리 왔다. 기준을 다시 잡는다
    expect(c.read(9_000_033, 535)).toBe(535)
    // 창이 멈춰 0.2초 늦게 받았다
    expect(c.read(9_000_066, 768)).toBe(568)
    expect(c.read(9_000_100, 769)).toBe(602)
  })
  it('적힌 때가 뒤로 가면 시계가 바뀐 것으로 보고 다시 맞춘다', () => {
    const c = new Clock()
    c.read(9_000_000, 500)
    expect(c.read(20, 533)).toBe(533)
    expect(c.read(53, 566)).toBe(566)
  })
})

describe('영상의 시각', () => {
  it('멈춘 동안을 빼고 센다', () => {
    const t = new Timeline()
    expect(t.at(1000)).toBe(0)
    expect(t.at(3000)).toBe(2)
    t.pause(3500)
    t.pause(3600)
    // 멈추기 전에 찍힌 것은 늦게 와도 넣는다
    expect(t.at(3400)).toBe(2.4)
    expect(t.at(3500)).toBeNull()
    t.resume(10_000)
    expect(t.at(9900)).toBeNull()
    expect(t.at(10_000)).toBe(2.5)
    t.resume(20_000)
    expect(t.at(11_000)).toBe(3.5)
  })
  it('아무것도 오기 전에 멈췄다 이어도 0초에서 시작한다', () => {
    const t = new Timeline()
    t.pause(100)
    t.resume(5000)
    expect(t.at(5100)).toBe(0)
    expect(t.at(5090)).toBeLessThan(0)
  })
})

describe('지금까지 담은 길이', () => {
  it('물어도 0초가 정해지지 않고, 멈춘 동안에는 그대로다', () => {
    const t = new Timeline()
    expect(t.elapsed(500)).toBe(0)
    t.at(1000)
    expect(t.elapsed(3000)).toBe(2)
    t.pause(4000)
    expect(t.elapsed(9000)).toBe(3)
    t.resume(10_000)
    expect(t.elapsed(11_000)).toBe(4)
  })
})

describe('장을 놓을 시각', () => {
  /** 1초 30장으로 오는 장을 받는다. 흔들림은 ±shake(ms) */
  const run = (shake: number, look: number): { fresh: number; again: number; off: number } => {
    const roll = dice(7)
    const p = new Pacer(new Timeline(), PERIOD)
    const events: [number, number | null][] = []
    for (let i = 0; i < 9000; i++) {
      const shot = 1000 + i * 33.367 + (roll() - 0.5) * 2 * shake
      events.push([shot + 12 + roll() * 6, shot])
    }
    for (let t = 1000; t < 301_000; t += look) events.push([t, null])
    events.sort((a, b) => a[0] - b[0])
    const seen = { fresh: 0, again: 0, off: 0 }
    let first = 0
    let last = -1
    for (const [now, shot] of events) {
      const at = shot === null ? p.again(now) : p.fresh(shot)
      if (at === null) continue
      expect(at).toBeGreaterThan(last)
      last = at
      if (shot === null) seen.again++
      else {
        if (!seen.fresh++) first = shot
        seen.off = Math.max(seen.off, Math.abs(at - (shot - first) / 1000))
      }
    }
    return seen
  }
  it('5분 동안 받은 장을 하나도 버리거나 되풀이하지 않고, 찍힌 때에 놓는다', () => {
    const s = run(2, 16)
    expect([s.fresh, s.again]).toEqual([9000, 0])
    expect(s.off).toBeLessThan(0.0005)
  })
  it('화면이 그대로면 앞 장으로 잇고, 새 장이 오면 찍힌 때로 돌아간다', () => {
    const p = new Pacer(new Timeline(), PERIOD)
    expect(p.again(990)).toBeNull()
    expect(p.fresh(1000)).toBe(0)
    const at: number[] = []
    for (let now = 1004; now <= 3000; now += 16) {
      const t = p.again(now)
      if (t !== null) at.push(t)
    }
    // 1초마다 두는 바로 시작할 수 있는 장이 늦지 않게, 0.05초 안으로 잇는다
    expect(at.length).toBeGreaterThan(38)
    for (let i = 1; i < at.length; i++) expect(at[i]! - at[i - 1]!).toBeLessThan(0.05)
    expect(p.fresh(3010)).toBeCloseTo(2.01, 6)
  })
  it('첫 장은 소리보다 늦게 와도 0초에 둔다', () => {
    const line = new Timeline()
    expect(line.at(1000)).toBe(0)
    const p = new Pacer(line, PERIOD)
    expect(p.fresh(1400)).toBe(0)
    expect(p.fresh(1433)).toBeCloseTo(0.433, 6)
  })
  it('창이 멈췄다 깨어나면 밀린 장을 먼저 받는다', () => {
    const p = new Pacer(new Timeline(), PERIOD)
    p.fresh(1000)
    p.again(1010)
    // 0.3초 멈췄다. 앞 장으로 메우면 밀린 장이 제때보다 뒤로 간다
    expect(p.again(1310)).toBeNull()
    expect(p.fresh(1200)).toBe(0.2)
    expect(p.fresh(1233)).toBeCloseTo(0.233, 6)
  })
  it('멈춘 동안에는 넣지 않고, 이으면 곧바로 이어진다', () => {
    const line = new Timeline()
    const p = new Pacer(line, PERIOD)
    p.fresh(1000)
    p.fresh(1500)
    line.pause(1520)
    expect(p.fresh(1533)).toBeNull()
    for (let now = 1530; now < 9000; now += 16) expect(p.again(now)).toBeNull()
    line.resume(9000)
    expect(p.fresh(9013)).toBeCloseTo(0.533, 6)
  })
})

describe('소리 잇기', () => {
  const LONG = 0.01
  it('조각의 시각이 흔들려도 빈틈 없이 잇는다', () => {
    const roll = dice(11)
    const j = new Joiner()
    for (let i = 0; i < 6000; i++) expect(j.next(1 + i * LONG + (i ? (roll() - 0.5) * 0.03 : 0), LONG)).toBeCloseTo(1 + i * LONG, 6)
    expect(j.mended).toBe(0)
  })
  it('밀렸다가 몰려온 소리는 버리지도 늘리지도 않는다', () => {
    const j = new Joiner()
    // 0.18초 동안 오지 않다가 한꺼번에 왔다. 적힌 때도 몰려 있다
    for (let i = 0; i < 300; i++) expect(j.next(i >= 100 && i < 118 ? 1.18 : i * LONG, LONG)).toBeCloseTo(i * LONG, 6)
    expect(j.mended).toBe(0)
  })
  it('소리를 놓쳤으면 화면에 다시 맞춘다', () => {
    const j = new Joiner()
    const off: number[] = []
    for (let i = 0; i < 300; i++) {
      const t = i * LONG + (i < 100 ? 0 : 0.18)
      off.push(t - j.next(t, LONG)!)
    }
    expect(j.mended).toBe(1)
    expect(Math.max(...off.slice(130).map(Math.abs))).toBeLessThan(0.001)
  })
  it('소리가 남으면 버려서 맞춘다', () => {
    const j = new Joiner()
    const kept: number[] = []
    for (let i = 0; i < 400; i++) {
      // 100번째부터 시계가 0.1초 뒤로 물러났다
      const t = i * LONG - (i < 100 ? 0 : 0.1)
      const at = j.next(t, LONG)
      if (at !== null) kept.push(at)
    }
    expect(j.mended).toBe(1)
    expect(400 - kept.length).toBeGreaterThanOrEqual(7)
    expect(400 - kept.length).toBeLessThanOrEqual(10)
    for (let i = 1; i < kept.length; i++) expect(kept[i]! - kept[i - 1]!).toBeCloseTo(LONG, 6)
  })
})
