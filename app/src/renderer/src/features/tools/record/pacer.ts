import type { Timeline } from '../common/sound'

/** 새 장이 이만큼(장) 오지 않으면 앞 장을 한 번 더 넣는다 */
const WAIT = 2
/** 살피는 일이 이보다 늦었으면(ms) 이 창이 멈췄던 것이다. 밀린 장이 먼저 들어오게 한 번 거른다 */
const STUCK = 60
/**
 * 장을 놓을 시각을 정한다. 새 장은 찍힌 때에 놓는다. 1초 30장으로 다시 고르면 받는 박자와 어긋날 때 장을 버리고 앞 장을 되풀이한다.
 * 화면이 바뀌지 않으면 장이 오지 않으므로 그동안은 앞 장으로 잇는다.
 */
export class Pacer {
  private last: number | null = null
  private looked = Number.NEGATIVE_INFINITY

  /** period: 한 장의 길이(초) */
  constructor(private line: Timeline, private period: number) {}

  /** 새 장의 시각 */
  fresh(when: number): number | null {
    const t = this.line.at(when)
    if (t === null) return null
    // 첫 장은 0초에 둔다. 소리가 먼저 와도 빈 화면으로 시작하지 않는다
    this.last = this.last === null ? 0 : Math.max(t, this.last + 0.001)
    return this.last
  }
  /** 앞 장을 한 번 더 넣을 시각. 아직 기다려도 되면 null */
  again(now: number): number | null {
    const stuck = now - this.looked > STUCK
    this.looked = now
    if (this.last === null || stuck) return null
    const t = this.line.at(now - this.period * 1000)
    if (t === null || t - this.last < (WAIT - 1) * this.period) return null
    this.last = t
    return t
  }
}
