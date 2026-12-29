/**
 * 긴 목록을 나누어 건넨다. 1만 건을 한 번에 건네면 받는 화면이 그것을 푸는 동안(M1 Max에서 53ms) 멈춘다.
 * 목록은 한 번만 만들어 들고 있으므로, 나누어 받는 사이에 기록이 바뀌어도 한 때의 목록이 온다.
 */
import type { Part } from '../../shared/types'
import { tr } from '../../shared/i18n'

export const PART = 2000
/** 받아 가지 않은 목록을 들고 있는 시간. 화면이 다시 읽혀 이어 받지 않을 수 있다 */
const KEEP_MS = 10_000
/** 한꺼번에 들고 있는 목록의 수. 넘으면 오래된 것부터 버린다 */
const MANY = 4

export class Parts<T> {
  private readonly held = new Map<number, { list: readonly T[]; at: number; timer: ReturnType<typeof setTimeout> }>()
  private last = 0

  constructor(private readonly size = PART, private readonly keepMs = KEEP_MS) {}

  first(list: readonly T[]): Part<T> {
    if (list.length <= this.size) return { items: [...list], more: null }
    const id = ++this.last
    this.hold(id, list, this.size)
    for (const old of this.held.keys()) if (this.held.size > MANY) this.drop(old)
    return { items: list.slice(0, this.size), more: id }
  }

  /** 이어지는 조각. 이미 버린 목록이면 reject */
  next(id: number): Part<T> {
    const h = this.held.get(id)
    if (!h) throw new Error(tr('목록을 처음부터 다시 읽어야 합니다.'))
    this.drop(id)
    const to = h.at + this.size
    if (to < h.list.length) this.hold(id, h.list, to)
    return { items: h.list.slice(h.at, to), more: to < h.list.length ? id : null }
  }

  private hold(id: number, list: readonly T[], at: number): void {
    const timer = setTimeout(() => this.drop(id), this.keepMs)
    timer.unref?.()
    this.held.set(id, { list, at, timer })
  }
  private drop(id: number): void {
    clearTimeout(this.held.get(id)?.timer)
    this.held.delete(id)
  }
}
