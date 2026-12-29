/**
 * 받은 장과 소리 조각을 찍힌 때 그대로 영상의 시각에 놓는 계산. 시계도 화면도 부르지 않는다. 때는 모두 performance.now()의 ms다.
 */

/** 장과 소리는 저마다 다른 시계로 때를 적는다. 가장 빨리 온 것을 기준으로 우리 시계에 맞춘다 */
export class Clock {
  private gap = Number.POSITIVE_INFINITY
  private seen = Number.NEGATIVE_INFINITY

  /** stamp: 적힌 때(ms). now: 받은 때. 찍힌 때를 준다 */
  read(stamp: number, now: number): number {
    // 적힌 때가 뒤로 갔거나 말이 되지 않게 늦으면 시계가 바뀐 것이다
    if (stamp < this.seen || now - stamp - this.gap > LOST) this.gap = Number.POSITIVE_INFINITY
    this.seen = stamp
    this.gap = Math.min(this.gap, now - stamp)
    return stamp + this.gap
  }
}
const LOST = 5000

/** 영상의 시각. 멈춘 동안을 빼고 센다. 화면과 소리가 함께 쓴다 */
export class Timeline {
  private zero: number | null = null
  private cut = 0
  private held: number | null = null
  private back = Number.NEGATIVE_INFINITY

  /** 찍힌 때를 영상의 초로 바꾼다. 처음 물은 때가 0초이고, 그보다 앞이면 음수다. 멈춘 동안에 찍힌 것이면 null */
  at(when: number): number | null {
    if (when < this.back || (this.held !== null && when >= this.held)) return null
    this.zero ??= when
    return (when - this.zero - this.cut) / 1000
  }
  /** 지금까지 담은 길이(초). 보기만 하고 0초를 정하지 않는다 */
  elapsed(now: number): number {
    return this.zero === null ? 0 : Math.max(0, ((this.held ?? now) - this.zero - this.cut) / 1000)
  }
  pause(now: number): void {
    this.held ??= now
  }
  resume(now: number): void {
    if (this.held === null) return
    if (this.zero !== null) this.cut += now - this.held
    this.held = null
    this.back = now
  }
}

/** 이만큼까지는 조각의 시각이 흔들린 것으로 본다(초) */
const SHAKE = 0.03
/** 이만큼 이어서 어긋나야 정말 어긋난 것으로 본다(초). 잠깐 밀렸다가 몰려온 조각은 버리지 않는다 */
const STEADY = 0.25
/**
 * 소리 조각을 빈틈없이 잇는다. 조각의 시각은 10ms쯤 흔들리므로 그대로 놓으면 사이에 소리 없는 틈이 생기고, 잇기만 하면 소리를 놓친 뒤로 화면과 어긋난다.
 * 그래서 잇다가, 어긋난 채로 이어지면 그때 맞춘다.
 */
export class Joiner {
  private end: number | null = null
  private run = 0
  private least = 0
  /** 어긋나서 바로잡은 횟수 */
  mended = 0

  /** t: 조각의 시각(초). long: 길이(초). 놓을 시각을 준다. 버릴 조각이면 null */
  next(t: number, long: number): number | null {
    this.end ??= t
    const off = t - this.end
    // 제자리로 돌아왔거나 반대쪽으로 넘어갔으면 처음부터 다시 센다
    if (Math.abs(off) < SHAKE || off * this.least < 0) this.run = 0
    if (Math.abs(off) >= SHAKE) {
      this.least = this.run > 0 && Math.abs(this.least) < Math.abs(off) ? this.least : off
      if (this.run < STEADY && this.run + long >= STEADY) this.mended++
      this.run += long
      if (this.run >= STEADY) {
        // 이은 소리가 더 길면 이 조각을 버린다. 짧으면 빈 만큼 건너뛴다. 빈 곳은 쓰는 쪽이 무음으로 메운다
        if (off < 0) return null
        this.end += this.least
        this.run = 0
      }
    }
    const at = this.end
    this.end += long
    return at
  }
}
