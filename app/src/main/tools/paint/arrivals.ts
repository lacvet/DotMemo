/** 창에 건넨 그림. 창이 받아 두었다고 알릴 때까지 들고 있다가, 그 전에 창이 꺼지면 다시 건넨다 */
import type { Arrival, Handed } from '../../../shared/tools/paint'

/** 여는 동안 창이 이만큼 꺼졌으면 그 그림 때문으로 보고 그만둔다 */
const TRIES = 2
interface Item {
  picture: Arrival
  /** 지금 창이 가져갔다 */
  sent: boolean
  /** 가져간 창이 꺼진 횟수 */
  lost: number
}

export class Arrivals {
  private items: Item[] = []

  add(id: number, picture: Handed): void {
    this.items.push({ picture: { ...picture, id }, sent: false, lost: 0 })
  }
  /** 아직 가져가지 않은 것. 창이 한 번 꺼졌으면 어느 그림 때문인지 알 수 있게 한 장씩 건넨다 */
  take(): Arrival[] {
    const next = this.items.filter((x) => !x.sent)
    const careful = this.items.some((x) => x.lost > 0)
    const now = careful ? next.slice(0, next.length < this.items.length ? 0 : 1) : next
    for (const x of now) x.sent = true
    return now.map((x) => x.picture)
  }
  got(ids: readonly number[]): void {
    this.items = this.items.filter((x) => !ids.includes(x.picture.id))
  }
  has(id: number): boolean {
    return this.items.some((x) => x.picture.id === id)
  }
  get any(): boolean {
    return this.items.length > 0
  }
  /** 창에 건넬 것이 남았다 */
  get more(): boolean {
    return this.items.some((x) => !x.sent)
  }
  /** 창이 꺼지면 어디에도 남지 않는 그림의 수. 파일이나 기록에서 연 것은 뺀다 */
  get only(): number {
    return this.items.filter((x) => x.picture.fresh).length
  }
  /** 창이 꺼졌다. 다른 곳에 없는 그림은 다음 창이 가져간다. 그만둔 그림의 이름을 돌려준다 */
  back(): string[] {
    this.items = this.items.filter((x) => x.picture.fresh)
    for (const x of this.items) {
      if (x.sent) x.lost++
      x.sent = false
    }
    const bad = this.items.filter((x) => x.lost >= TRIES)
    this.items = this.items.filter((x) => x.lost < TRIES)
    return bad.map((x) => x.picture.name)
  }
  clear(): void {
    this.items = []
  }
}
