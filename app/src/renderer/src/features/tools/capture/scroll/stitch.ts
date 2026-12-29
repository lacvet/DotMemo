/**
 * 스크롤하는 동안 찍은 장을 차례로 받아 이어 붙인다. 그림을 어떻게 담는지는 모른다.
 *   - 기준 장(key)을 두고 새 장이 거기서 얼마나 움직였는지 잰다. 잇따른 두 장끼리 재면 한 점씩 어긋난 것이 쌓인다.
 *   - 충분히 내려가면 기준 장에서 이음매까지를 굳히고 새 장을 기준으로 삼는다. 이음매는 위아래로 무늬가 없는 줄이다.
 *   - 어디인지 모르면 붙이지 않는다. 새 조각을 따로 시작하고, 위로 올려 앞 조각과 다시 맞으면 새 조각을 버린다.
 */
import type { Face } from './face'
import { type Found, match, repeats, type Zone } from './match'

export interface Shot<I> {
  face: Face
  image: I
}
interface Placed<I> extends Shot<I> {
  /** 조각의 처음에서 잰 이 장의 위쪽 끝 */
  at: number
  /** 똑같은 줄이 이어지는 화면인지. 물을 때 잰다 */
  isRepeat?: boolean
}
/** 한 장의 from부터 to까지의 줄 */
export interface Strip<I> {
  image: I
  from: number
  to: number
}
/** ok: 이어 붙이고 있다 · same: 똑같은 줄이 이어져 내렸는지 알 수 없다 · lost: 이어지는 곳을 놓쳐 새 조각을 시작했다 */
export type State = 'ok' | 'same' | 'lost'
export interface Seen {
  state: State
  /** 지금까지 이은 높이. 조각을 모두 더한다 */
  height: number
  /** 이어지지 않은 곳의 수 */
  breaks: number
  /** 똑같은 줄이 이어지는 화면을 지났다. 줄이 빠졌는지 알 수 없다 */
  repeated: boolean
  /** 이 장을 놓은 자리. at: 처음부터 잰 위쪽 끝, top: 그 장의 머리글 높이. 모르면 null */
  spot: { at: number; top: number } | null
}
/** 이만큼 내려가면 기준 장을 바꾼다. 볼 수 있는 높이에 대한 비율 */
const NEXT = 0.35
/** 겹친 높이가 이보다 적으면 바로 잇지 않고 가운데 장을 거친다 */
const FAR = 0.75

/** 이어진 조각 하나 */
class Part<I> {
  private key: Placed<I>
  /** 가장 아래까지 본 장 */
  private far: Placed<I>
  private last: Placed<I>
  /** 기준 장에서 아직 굳히지 않은 첫 줄 */
  private open = 0
  zone: Zone | null = null

  constructor(first: Shot<I>, private readonly keep: (s: Strip<I>) => void) {
    this.key = this.far = this.last = { ...first, at: 0 }
  }
  /** 한 번도 움직이지 않은 조각 */
  get isStill(): boolean {
    return this.far.at === 0 && this.last.at === 0
  }
  get height(): number {
    return this.far.at + this.far.face.h
  }
  /** 이 장이 어디인지 찾는다. 찾으면 자리를 기억한다 */
  place(shot: Shot<I>): Found {
    let found = this.find(this.key, shot)
    if (found.type === 'unsure' && this.last !== this.key) {
      const near = this.find(this.last, shot)
      if (near.type === 'moved') found = near
    }
    if (found.type === 'moved') this.take(shot, found)
    return found
  }
  /** 똑같은 줄이 이어지는 화면은 한 줄을 내려도 그대로 보인다 */
  private repeatsAt(p: Placed<I>): boolean {
    return (p.isRepeat ??= repeats(p.face, this.zone ?? undefined))
  }
  get isRepeat(): boolean {
    return this.repeatsAt(this.last)
  }
  private find(from: Placed<I>, shot: Shot<I>): Found {
    const found = match(from.face, shot.face)
    if (found.type === 'unsure') return found
    if (found.by === 0 && this.repeatsAt(from)) return { type: 'unsure', why: 'same', zone: found.zone }
    return { ...found, by: found.by + from.at }
  }
  private take(shot: Shot<I>, { by: at, zone }: Extract<Found, { type: 'moved' }>): void {
    const now: Placed<I> = { ...shot, at }
    this.last = now
    if (at <= this.far.at) return
    this.zone = zone
    const room = shot.face.h - zone.top - zone.bottom
    // 기준 장과 겹친 곳이 좁으면 가운데 장을 먼저 기준으로 삼는다
    if (at - this.key.at > room * FAR && this.far !== this.key) this.next(this.far, zone)
    this.far = now
    if (at - this.key.at >= room * NEXT) this.next(now, zone)
  }
  private next(to: Placed<I>, zone: Zone): void {
    const seam = seamOf(this.key, to, zone, this.open)
    this.push({ image: this.key.image, from: this.open, to: seam - this.key.at })
    this.key = to
    this.open = seam - to.at
  }
  private push(s: Strip<I>): void {
    if (s.to > s.from) this.keep(s)
  }
  /** 남은 줄을 모두 굳힌다. 바닥글은 마지막 장의 것만 들어간다 */
  end(): void {
    if (this.far !== this.key) this.next(this.far, this.zone!)
    this.push({ image: this.key.image, from: this.open, to: this.key.face.h })
    this.open = this.key.face.h
  }
}

/** 두 장이 겹친 곳에서 자를 줄. 위아래가 같은 줄이 이어지는 곳에서 자르면 한 점쯤 어긋나도 글자가 잘리지 않는다 */
function seamOf<I>(a: Placed<I>, b: Placed<I>, zone: Zone, open: number): number {
  const low = Math.max(a.at + open, b.at + zone.top) + 1
  const high = Math.min(a.at + a.face.h - zone.bottom, b.at + b.face.h - zone.bottom) - 1
  const middle = (low + high) / 2
  let [best, cost] = [Math.round(middle), Number.POSITIVE_INFINITY]
  for (let y = low; y < high; y++) {
    const change = Math.max(changeAt(a.face, y - a.at), changeAt(b.face, y - b.at))
    const c = change * 1000 + Math.abs(y - middle)
    if (c < cost) [best, cost] = [y, c]
  }
  return best
}
/** 이 줄의 위아래로 밝기가 달라지는 점의 비율(%) */
function changeAt({ px, w, h }: Face, y: number): number {
  if (y < 1 || y >= h - 1) return 100
  let n = 0
  for (let x = 0, i = y * w; x < w; x++, i++) if (Math.abs(px[i]! - px[i - w]!) > 10 || Math.abs(px[i]! - px[i + w]!) > 10) n++
  return Math.ceil((n / w) * 100)
}

export class Stitcher<I> {
  private readonly parts: Part<I>[] = []
  private state: State = 'ok'
  private repeated = false
  private spot: Seen['spot'] = null
  /** onStrip: 굳힌 줄. part는 조각의 번호. 버린 조각의 번호는 다시 쓰인다 · onDrop: 조각을 버렸다 */
  constructor(private readonly port: { onStrip(s: Strip<I>, part: number): void; onDrop(part: number): void }) {}

  /** 조각마다의 높이. 사이마다 이어지지 않은 곳이 있다 */
  get heights(): number[] {
    return this.parts.map((p) => p.height)
  }
  /** 이 조각의 앞까지 이은 높이 */
  private before(part: Part<I>): number {
    return this.parts.slice(0, this.parts.indexOf(part)).reduce((n, p) => n + p.height, 0)
  }
  add(shot: Shot<I>): Seen {
    this.spot = null
    const now = this.parts.at(-1)
    if (!now) {
      this.start(shot)
      if (this.parts[0]!.isRepeat) this.state = 'same'
    } else this.state = this.follow(now, shot)
    return this.seen()
  }
  /** 앞 장과 점까지 같은 장이 왔거나 여기서 끝났다. 똑같은 줄이 이어지는 화면이면 그동안 내린 것인지 알 수 없다 */
  still(): Seen {
    const now = this.parts.at(-1)
    if (now?.isRepeat) {
      this.repeated = true
      if (this.state === 'ok') this.state = 'same'
    }
    return this.seen()
  }
  private follow(now: Part<I>, shot: Shot<I>): State {
    const before = this.parts.at(-2)
    // 앞 조각과 다시 맞으면 거기서부터 잇는다
    if (before && this.put(before, shot).type === 'moved') {
      this.drop()
      return 'ok'
    }
    const found = this.put(now, shot)
    if (found.type === 'moved') return before ? 'lost' : 'ok'
    if (!found.zone.cols.length) {
      // 그대로인지 한 줄 내려간 것인지 모르지만, 보이는 것이 같아 더할 줄이 없다
      this.repeated = true
      return before ? 'lost' : 'same'
    }
    // 움직이지 않은 채 끊긴 새 조각은 이 장으로 바꾼다. 앞에 이미 이어지지 않은 표시가 있다
    if (before && now.isStill) this.drop()
    this.start(shot)
    return 'lost'
  }
  private put(part: Part<I>, shot: Shot<I>): Found {
    const found = part.place(shot)
    if (found.type === 'moved') this.spot = { at: this.before(part) + found.by, top: found.by > 0 ? found.zone.top : 0 }
    return found
  }
  private start(shot: Shot<I>): void {
    const n = this.parts.length
    this.parts.push(new Part(shot, (s) => this.port.onStrip(s, n)))
    this.spot = { at: this.before(this.parts[n]!), top: 0 }
  }
  private drop(): void {
    this.parts.pop()
    this.port.onDrop(this.parts.length)
  }
  seen(): Seen {
    const height = this.heights.reduce((n, h) => n + h, 0)
    return { state: this.state, height, breaks: Math.max(0, this.parts.length - 1), repeated: this.repeated, spot: this.spot }
  }
  end(): Seen {
    this.still()
    for (const p of this.parts) p.end()
    return this.seen()
  }
}
