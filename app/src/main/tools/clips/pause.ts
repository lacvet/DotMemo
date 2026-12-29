/** 잠깐 멈추기: 정한 시간 동안, 앱을 다시 켤 때까지, 다음에 복사한 것 하나만 */
export type Rest = '10' | '60' | 'restart' | 'once' | 'none'

export class Pause {
  private rest: { until: number | null } | null = null
  /** 이 차례 뒤의 알림 하나를 뺀다 */
  private after: number | null = null
  private back: NodeJS.Timeout | undefined

  constructor(private readonly o: { now: () => number; tell: () => void }) {}

  /** 지금 멈춰 있으면 다시 모으는 때. 때가 지났으면 푼다 */
  get current(): { until: number | null } | null {
    if (this.rest?.until != null && this.o.now() >= this.rest.until) this.rest = null
    return this.rest
  }
  get once(): boolean { return this.after !== null }

  set(how: Rest, turn: number): void {
    this.clear()
    if (how === 'once') this.after = turn
    else if (how !== 'none') {
      const until = how === 'restart' ? null : this.o.now() + Number(how) * 60_000
      this.rest = { until }
      if (until !== null) this.back = setTimeout(() => { if (!this.current) this.o.tell() }, until - this.o.now())
    }
  }
  /** 이 알림은 읽지 않는다. 내가 넣은 것의 알림에는 쓰지 않고 남겨 둔다 */
  takes(turn: number, mine: boolean): boolean {
    if (this.after === null || turn <= this.after) return false
    if (!mine) {
      this.after = null
      this.o.tell()
    }
    return true
  }
  clear(): void {
    clearTimeout(this.back)
    this.rest = null
    this.after = null
  }
}
