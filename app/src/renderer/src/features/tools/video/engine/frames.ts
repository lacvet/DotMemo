/** 장면에 쓸 원본의 장을 대는 세 가지 방법. 멈춰서 볼 때(Stills), 틀 때(Reels), 처음부터 끝까지 만들 때(Walk) */
import type { MediaFile, Shot } from '../../common/media/reader'
import { endOf, FRAME, type MediaClip, sourceTime } from '../project/model'
import { seconds } from '../project/time'
import type { Picture } from './draw/painter'
import type { Library } from './library'
import type { Take } from './scene'
import { tr } from '../../../../../../shared/i18n'

const NEAR = 1e-4
const covers = (s: Shot, time: number): boolean => s.time <= time + NEAR && time + NEAR < s.time + Math.max(s.long, NEAR * 2)

/** 그린 뒤 닫을 것까지 함께 든 그림들 */
export class Loaded {
  private readonly all = new Map<Take, Picture>()
  private readonly open: VideoFrame[] = []

  put(t: Take, shot: Shot): void {
    const image = shot.frame()
    if (image instanceof VideoFrame) this.open.push(image)
    this.all.set(t, image instanceof VideoFrame ? { image, w: image.displayWidth, h: image.displayHeight, still: false } : { image, w: image.width, h: image.height, still: false })
  }
  image(t: Take, i: ImageBitmap): void {
    this.all.set(t, { image: i, w: i.width, h: i.height, still: true })
  }
  /** 장면의 시각과 조각이 같으면 같은 그림이다 */
  find = (t: Take): Picture | null => this.all.get(t) ?? null
  get pictures(): Picture[] {
    return [...this.all.values()]
  }
  get size(): number {
    return this.all.size
  }
  close(): void {
    for (const f of this.open) f.close()
  }
}

/** 멈춘 화면. 같은 장을 다시 볼 때는 풀지 않는다. 글만 옮길 때 빠르다 */
export class Stills {
  private held = new Map<string, Shot>()

  /** fine: 미리 보기 파일이 있어도 원본을 쓴다 */
  constructor(private lib: Library, private fine = false) {}

  /** 풀지 않고 바로 줄 수 있다 */
  has(takes: readonly Take[]): boolean {
    return takes.every((t) => this.lib.kindOf(t.clip.source) === 'image' || [...this.held].some(([k, s]) => k.startsWith(`${t.clip.source}|`) && covers(s, seconds(t.at))))
  }

  async load(takes: readonly Take[]): Promise<Loaded> {
    const out = new Loaded()
    const next = new Map<string, Shot>()
    const spare = new Map(this.held)
    try {
      for (const t of takes) {
        const { source } = t.clip
        if (this.lib.kindOf(source) === 'image') {
          out.image(t, await this.lib.image(source))
          continue
        }
        const time = seconds(t.at)
        const old = [...spare].find(([k, s]) => k.startsWith(`${source}|`) && covers(s, time))
        let shot = old?.[1] ?? null
        if (old) spare.delete(old[0])
        else shot = await (await (this.fine ? this.lib.file(source) : this.lib.view(source))).shot(time)
        if (!shot) continue
        next.set(`${source}|${t.clip.id}|${t.at}`, shot)
        out.put(t, shot)
      }
    } catch (e) {
      out.close()
      for (const s of next.values()) if (![...this.held.values()].includes(s)) s.close()
      throw e
    }
    const kept = new Set(next.values())
    for (const s of this.held.values()) if (!kept.has(s)) s.close()
    this.held = next
    return out
  }
  close(): void {
    for (const s of this.held.values()) s.close()
    this.held.clear()
  }
}

/** 앞에서 몇 장을 미리 풀어 두고, 부르는 시각의 장을 바로 준다 */
class Reel {
  private readonly queue: Shot[] = []
  private now: Shot | null = null
  private going = true
  private wake = (): void => {}
  readonly ready: Promise<void>
  over = false

  constructor(open: Promise<MediaFile>, from: number, fault: (e: unknown) => void, private ahead = 6) {
    this.ready = new Promise((done) => {
      void this.run(open, from, done).catch((e: unknown) => { if (this.going) fault(e) }).finally(() => {
        this.over = true
        done()
      })
    })
  }
  private async run(open: Promise<MediaFile>, from: number, ready: () => void): Promise<void> {
    const file = await open
    if (!this.going) return
    for await (const s of file.shots(from)) {
      if (!this.going) {
        s.close()
        return
      }
      this.queue.push(s)
      if (this.queue.length >= 2) ready()
      if (this.queue.length >= this.ahead) await new Promise<void>((r) => { this.wake = r })
    }
  }
  /** 이 시각에 보일 장. 지나간 것은 닫는다 */
  at(time: number): Shot | null {
    while (this.queue.length && (!this.now || this.queue[0]!.time <= time + NEAR)) {
      this.now?.close()
      this.now = this.queue.shift()!
    }
    if (this.queue.length < this.ahead) this.wake()
    return this.now
  }
  /** 이 시각의 장이 아직 풀리지 않았다 */
  late(time: number): boolean {
    return !this.over && !this.queue.length && !!this.now && !covers(this.now, time)
  }
  stop(): void {
    this.going = false
    this.wake()
    this.now?.close()
    this.now = null
    for (const s of this.queue.splice(0)) s.close()
  }
}
/** 틀고 있는 조각들. 조각마다 하나씩 앞에서부터 읽는다 */
export class Reels {
  private readonly all = new Map<string, Reel>()
  private images = new Map<string, ImageBitmap>()

  constructor(private lib: Library, private fault: (source: string, e: unknown) => void) {}

  private key = (c: MediaClip): string => `${c.id}|${c.source}|${c.from}|${c.speed}|${c.at}`
  /** t: 시간 줄의 시각. 거기서부터 읽는다 */
  start(c: MediaClip, t: number): Promise<void> {
    if (this.lib.kindOf(c.source) === 'image') {
      return this.lib.image(c.source).then((i) => void this.images.set(c.source, i), (e: unknown) => this.fault(c.source, e))
    }
    const k = this.key(c)
    let reel = this.all.get(k)
    if (!reel) {
      reel = new Reel(this.lib.view(c.source), seconds(sourceTime(c, Math.max(c.at, Math.min(t, endOf(c) - FRAME)))), (e) => this.fault(c.source, e))
      this.all.set(k, reel)
    }
    return reel.ready
  }
  /** 필요한 장을 모두 댄다. late: 아직 풀리지 않아 앞의 장으로 때운 것이 있다 */
  load(takes: readonly Take[], t: number): { loaded: Loaded; late: boolean } {
    const loaded = new Loaded()
    let late = false
    for (const x of takes) {
      if (this.lib.kindOf(x.clip.source) === 'image') {
        const i = this.images.get(x.clip.source)
        if (i) loaded.image(x, i)
        else void this.start(x.clip, t)
        continue
      }
      void this.start(x.clip, t)
      const reel = this.all.get(this.key(x.clip))!
      const time = seconds(x.at)
      const shot = reel.at(time)
      if (shot) loaded.put(x, shot)
      if (!shot || reel.late(time)) late = true
    }
    return { loaded, late }
  }
  /** 이 조각들만 남기고 닫는다 */
  keep(clips: readonly MediaClip[]): void {
    const keep = new Set(clips.map(this.key))
    for (const [k, r] of this.all) {
      if (keep.has(k)) continue
      r.stop()
      this.all.delete(k)
    }
  }
  close(): void {
    this.keep([])
  }
}

/** 처음부터 끝까지 한 장씩 걷는다. 장마다 한 번만 푼다 */
export class Walk {
  private readonly open = new Map<string, { shots: AsyncGenerator<Shot | null, void>; next: number; held: Shot | null }>()

  constructor(private lib: Library) {}

  async load(takes: readonly Take[]): Promise<Loaded> {
    const out = new Loaded()
    const used = new Set<string>()
    try {
      for (const t of takes) {
        const { clip } = t
        used.add(clip.id)
        if (this.lib.kindOf(clip.source) === 'image') {
          out.image(t, await this.lib.image(clip.source))
          continue
        }
        const x = this.open.get(clip.id) ?? { shots: (await this.lib.file(clip.source)).shotsAt(timesOf(clip)), next: clip.at, held: null }
        this.open.set(clip.id, x)
        // 전환에서 멈춰 있는 앞 조각은 다시 부르지 않는다. 마지막 장을 들고 있다
        while (x.next < endOf(clip) && sourceTime(clip, x.next) <= t.at) {
          const got = await x.shots.next()
          x.next += FRAME
          if (got.done) break
          if (!got.value) continue
          x.held?.close()
          x.held = got.value
        }
        if (!x.held) throw new Error(tr('원본에서 장면을 읽지 못했습니다.'))
        out.put(t, x.held)
      }
      await this.drop(used)
    } catch (e) {
      out.close()
      throw e
    }
    return out
  }
  /** 조각은 한 번에 이어서 쓰므로, 이번에 쓰지 않은 것은 다시 쓰지 않는다 */
  private async drop(used: ReadonlySet<string>): Promise<void> {
    for (const [id, x] of this.open) {
      if (used.has(id)) continue
      this.open.delete(id)
      x.held?.close()
      await x.shots.return()
    }
  }
  async close(): Promise<void> {
    for (const x of this.open.values()) {
      x.held?.close()
      await x.shots.return().catch(() => {})
    }
    this.open.clear()
  }
}
function* timesOf(c: MediaClip): Generator<number> {
  for (let t = c.at; t < endOf(c); t += FRAME) yield seconds(sourceTime(c, t))
}
