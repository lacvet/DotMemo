/** 재생 상태: 어느 장의 어디를, 어떤 빠르기로 보여 주는지. 화면 요소는 모른다 */
import type { Track } from '../format'
import { sceneAt, stopAt, stopsOf } from './timeline'

export const RATES = [0.75, 1, 1.25, 1.5, 2] as const
/** 한 번에 넘길 수 있는 시간. 느린 PC에서 그리는 데 이만큼 걸려도 재생이 늘어지지 않는다 */
const LONGEST = 500

export class Film {
  chapter = 0
  time = 0
  playing = false
  rate = 1
  /** 움직임을 줄였으면 멈춘 화면을 한 장씩 보인다 */
  still = false
  private last: number | null = null

  constructor(private readonly tracks: readonly Track[], private readonly changed: () => void) {}

  get track(): Track { return this.tracks[this.chapter]! }
  /** 화면에 그릴 시각. 재생 위치와 다를 수 있다 */
  get shown(): number { return this.still ? stopAt(stopsOf(this.track), this.time) : this.time }
  get scene(): number { return sceneAt(this.track, this.time) }
  get ended(): boolean { return this.chapter === this.tracks.length - 1 && this.time >= this.track.length }

  play(on = !this.playing): void {
    if (on && this.ended) this.open(0, false)
    this.playing = on
    this.last = null
    this.changed()
  }
  seek(ms: number): void {
    this.time = Math.max(0, Math.min(ms, this.track.length))
    this.last = null
    this.changed()
  }
  open(chapter: number, play = this.playing): void {
    this.chapter = Math.max(0, Math.min(chapter, this.tracks.length - 1))
    this.playing = play
    this.seek(0)
  }
  /** 다음 장면. 장의 끝이면 다음 장으로 간다 */
  next(): void {
    const at = this.still ? stopsOf(this.track).find((s) => s > this.shown) : this.track.scenes[this.scene + 1]?.at
    if (at !== undefined) this.seek(at)
    else if (this.chapter < this.tracks.length - 1) this.open(this.chapter + 1)
    else this.seek(this.track.length)
  }
  /** 앞 장면. 장의 처음이면 앞 장의 마지막 장면으로 간다 */
  back(): void {
    const at = this.before()
    if (at === undefined && this.chapter) {
      this.open(this.chapter - 1)
      this.seek(this.still ? stopsOf(this.track).at(-1)! : this.track.scenes.at(-1)!.at)
    } else this.seek(at ?? 0)
  }
  /** 이 장에서 앞으로 갈 곳. 장면이 막 시작했으면 그 앞 장면, 아니면 지금 장면의 처음이다 */
  private before(): number | undefined {
    if (this.still) return stopsOf(this.track).findLast((s) => s < this.shown)
    const { scenes } = this.track
    const at = scenes[this.scene]!.at
    return this.time - at > 1200 ? at : scenes[this.scene - 1]?.at
  }
  faster(step: 1 | -1): void {
    const i = RATES.indexOf(this.rate as (typeof RATES)[number]) + step
    this.rate = RATES[Math.max(0, Math.min(i, RATES.length - 1))]!
    this.changed()
  }
  /** 화면을 새로 그릴 때마다 부른다 */
  tick(now: number): void {
    if (!this.playing) return
    // 창을 가려 두면 부르지 않는다. 돌아왔을 때 그동안을 건너뛰지 않는다
    const passed = this.last === null ? 0 : Math.min(now - this.last, LONGEST)
    this.last = now
    this.time += passed * this.rate
    if (this.time < this.track.length) return
    if (this.chapter < this.tracks.length - 1) {
      this.chapter++
      this.time = 0
      this.last = now
    } else {
      this.time = this.track.length
      this.playing = false
    }
    this.changed()
  }
}
