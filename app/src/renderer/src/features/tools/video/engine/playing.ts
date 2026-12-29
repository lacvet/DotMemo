/** 작업자 안의 재생. 화면을 새로 그릴 때마다 그 시각의 장면을 그리고, 소리를 1초쯤 앞서 섞어 보낸다. 시계는 창이 쥔다 */
import { endOf, FRAME, isLive, isMedia, longOf, type MediaClip, type Project, SECOND } from '../project/model'
import { type Loaded, Reels } from './frames'
import type { Library } from './library'
import { Mixer, RATE, sampleOf } from './mix'
import { type Scene, sceneAt, soonOf, takesOf } from './scene'
import { voicesOf } from './sounds'

const AHEAD = 1.2 * SECOND
const BLOCK = RATE / 5
/** 이만큼 앞서 섞어 둔다. 표본의 수 */
const LEAD = RATE
/** 이 시간마다 빠진 장을 센다. 1초 30장으로 90장 */
const WATCH = 90
const TOO_MANY = 0.05
/** 넷에 하나가 넘게 빠지면 3초를 기다리지 않고 1초 만에 알린다 */
const EARLY = 30
const FAR_BEHIND = 0.25

export interface PlayTools {
  lib: Library
  draw(s: Scene, got: Loaded): Promise<void>
  sound(at: number, left: Float32Array<ArrayBuffer>, right: Float32Array<ArrayBuffer>): void
  behind(missed: number): void
  fault(source: string, e: unknown): void
}
export class Playing {
  private readonly reels: Reels
  private readonly mixer: Mixer
  private going = true
  private base: { t: number; when: number } | null = null
  private last = -1
  private seen = 0
  private missed = 0
  private mixing = false
  /** 한 장씩 건너뛴다 */
  half = false

  constructor(private p: Project, private readonly from: number, private tools: PlayTools) {
    this.reels = new Reels(tools.lib, tools.fault)
    this.mixer = new Mixer(voicesOf(p), tools.lib.hear, from)
  }
  private live(t: number): MediaClip[] {
    return this.p.tracks.filter((x) => !x.off && x.kind !== 'sound').flatMap((x) => x.clips.filter((c): c is MediaClip => isMedia(c) && isLive(c, t)))
  }
  /** 첫 장과 첫 소리가 준비될 때까지 */
  async cue(): Promise<void> {
    const takes = takesOf(sceneAt(this.p, this.from))
    await Promise.all([...takes.map((t) => this.reels.start(t.clip, this.from)), this.mix(sampleOf(this.from) + BLOCK * 2)])
  }
  /** 소리를 k번째 표본까지 만든다 */
  private async mix(k: number): Promise<void> {
    if (this.mixing) return
    this.mixing = true
    try {
      const end = Math.min(k, sampleOf(longOf(this.p)))
      while (this.going && this.mixer.at < end) {
        const at = this.mixer.at
        const { left, right } = await this.mixer.next(Math.min(BLOCK, end - at))
        if (this.going) this.tools.sound(at, left, right)
      }
    } catch (e) {
      this.tools.fault('', e)
    } finally {
      this.mixing = false
    }
  }
  /** 창의 시계에 맞춘다 */
  go(t: number, when: number): void {
    const first = !this.base
    this.base = { t, when }
    if (first) void this.loop()
  }
  /** 고친 프로젝트로 이어서 튼다. 소리가 달라졌으면 창이 처음부터 다시 시킨다 */
  change(p: Project): void {
    this.p = p
    this.last = -1
  }
  private now(): number {
    const { t, when } = this.base!
    return t + ((performance.timeOrigin + performance.now() - when) / 1000) * SECOND
  }
  private async loop(): Promise<void> {
    while (this.going) {
      await new Promise((r) => requestAnimationFrame(r))
      if (!this.going) return
      const t = Math.max(this.from, this.now())
      const end = longOf(this.p)
      if (t >= end) return
      void this.mix(sampleOf(t) + LEAD)
      const step = this.half ? 2 : 1
      const n = Math.floor(t / FRAME / step) * step
      if (n === this.last) continue
      const at = n * FRAME
      const scene = sceneAt(this.p, at)
      const takes = takesOf(scene)
      const soon = soonOf(this.p, at, AHEAD)
      this.reels.keep([...takes.map((x) => x.clip), ...this.live(at), ...soon, ...soon.flatMap((c) => this.before(c))])
      for (const c of soon) void this.reels.start(c, c.at)
      const { loaded, late } = this.reels.load(takes, at)
      try {
        await this.tools.draw(scene, loaded)
      } catch (e) {
        this.tools.fault('', e)
      } finally {
        loaded.close()
      }
      if (this.last >= 0) this.count(n - this.last, late)
      this.last = n
    }
  }
  /** 전환이 있으면 앞 조각을 끝까지 들고 있어야 한다 */
  private before(c: MediaClip): MediaClip[] {
    if (!c.enter) return []
    return this.p.tracks.flatMap((x) => x.clips.filter((b): b is MediaClip => isMedia(b) && x.clips.includes(c) && endOf(b) === c.at))
  }
  private count(passed: number, late: boolean): void {
    const step = this.half ? 2 : 1
    this.seen += passed
    this.missed += Math.max(0, passed - step) + (late ? 1 : 0)
    if (this.seen < (this.missed / this.seen > FAR_BEHIND ? EARLY : WATCH)) return
    if (this.missed / this.seen > TOO_MANY) this.tools.behind(this.missed / this.seen)
    this.seen = 0
    this.missed = 0
  }
  stop(): void {
    this.going = false
    this.reels.close()
    this.mixer.stop()
  }
}
