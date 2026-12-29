/** 장 하나를 찍는다: 시계를 돌리고, 바뀐 화면과 커서와 테두리를 그 시각에 적는다. 할 일마다 하는 법은 steps.ts에 있다 */
import type { Page } from '@playwright/test'
import { COMPUTERS, HOME, WINDOWS } from '../data/work'
import type { Clip, Recorded, Rect, Track } from '../format'
import type { Chapter, Spot, Target } from '../script'
import { PACE, reading, travel } from '../timing'
import type { Point } from '../view'
import { boxOf, caret, outline, spotIn } from './aim'
import { fix, openedBy, SIZE, type Pc } from './stage'
import { perform } from './steps'
import { type Canvas, Tape, type Taken } from './tape'
import { PICTURE, wash } from './wash'

type Mutable<T> = { -readonly [K in keyof T]: T[K] extends readonly (infer U)[] ? U[] : T[K] }
type Log = Pick<Mutable<Track>, 'scenes' | 'moves' | 'presses' | 'views' | 'carries' | 'carets' | 'keys' | 'names' | 'typing'>

export interface Desk {
  /** data/work.ts의 COMPUTERS의 이름으로 찾는다 */
  pcs: Map<string, Pc>
  /** 고르기 창이 돌려줄 실제 경로 */
  file(name: string): string
  /** 화면에 보이면 안 되는 말 */
  secrets: readonly string[]
  /** 장면이 끝날 때마다 부른다. 녹화가 실제 화면과 같은지 볼 때 쓴다(verify.ts) */
  ended?(scene: number, page: Page, end: End): Promise<void>
}

/** 장면이 끝난 때와 견줄 자리. alone이면 비치는 창이라 이 창만 놓고 견준다 */
export interface End { at: number; clip: Rect | null; alone: string | null }

export const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))
/** 앱 안의 그림을 data URL로 */
const pictureOf = (app: Pc['app'], url: string): Promise<string> => app.evaluate(async ({ net, session }, u) => {
  const r = await (u.startsWith('file:') ? net.fetch(u) : session.defaultSession.fetch(u))
  if (!r.ok) throw new Error(`그림을 읽지 못했습니다: ${u}`)
  return `data:${r.headers.get('content-type')};base64,${Buffer.from(await r.arrayBuffer()).toString('base64')}`
}, url)
/** 큰 PNG는 WebP로 바꿔 담는다. 화면 안에서 돈다 */
async function lighter(url: string): Promise<string> {
  if (!url.startsWith('data:image/png') || url.length < 60_000) return url
  const img = new Image()
  img.src = url
  await img.decode()
  const c = Object.assign(document.createElement('canvas'), { width: img.naturalWidth, height: img.naturalHeight })
  c.getContext('2d')!.drawImage(img, 0, 0)
  return c.toDataURL('image/webp', 0.6)
}
const placeOf = (name: string): Rect | null => WINDOWS[name]?.at ?? null

export class Recorder {
  /** 지금 시각(장이 시작한 뒤의 ms) */
  t = 0
  /** 화면에 남기는 중인지. 화면 밖에서 하는 일은 적지 않는다 */
  live = false
  readonly log: Log = { scenes: [], moves: [], presses: [], views: [], carries: [], carets: [], keys: [], names: [], typing: [] }
  private cursor: Point = [SIZE[0] * 0.62, SIZE[1] * 0.55]
  private current: string
  private readonly tapes = new Map<string, Tape>()
  private readonly events = new Map<string, Recorded[]>()
  /** 화면에 나온 그림. 앱이 파일을 바꾸거나 지울 수 있어 나온 때에 읽어 둔다 */
  private readonly pictures = new Map<string, string>()

  constructor(readonly desk: Desk) {
    this.current = [...desk.pcs.keys()][0]!
  }
  get pc(): Pc { return this.desk.pcs.get(this.current)! }
  get page(): Page { return this.pc.page }
  /** 지금 창의 왼쪽 위가 놓인 자리. 창 안의 자리에 더해 적는다 */
  private get origin(): Point {
    const [x, y] = placeOf(this.current) ?? [0, 0]
    return [x, y]
  }
  private labelOf(key: string): string {
    if (placeOf(key)) return key
    return this.floats ? HOME : COMPUTERS[key as keyof typeof COMPUTERS]
  }
  /** 앱이 띄운 다른 창이 나오는 장인지 */
  private floats = false

  async run(chapter: Chapter): Promise<Clip> {
    this.floats = JSON.stringify(chapter).includes('"do":"window"')
    for (const step of chapter.before) await perform(this, step)
    await wait(300)
    // 준비하는 동안 닫힌 창은 뺀다. 한 창이 이름을 바꿔 가며 쓰였으면 마지막 이름만 남긴다
    const names = new Map([...this.desk.pcs].map(([key, { page }]) => [page, key]))
    for (const [key, { page }] of [...this.desk.pcs]) if (page.isClosed() || names.get(page) !== key) this.desk.pcs.delete(key)
    // 먼저 적은 창이 아래에 놓인다. 앱의 창이 늘 처음이다
    this.events.clear()
    for (const [key, { page }] of this.desk.pcs) {
      this.tapes.set(key, await Tape.start(page))
      this.events.set(key, [])
    }
    // 준비하며 지난 시간과 옮겨 다닌 창은 설명서에 남기지 않는다
    this.t = 0
    this.log.names.length = 0
    this.log.moves.push([0, 0, ...this.cursor])
    if (this.desk.pcs.size > 1 || this.floats) this.log.names.push([0, this.labelOf(this.current)])
    this.live = true
    // 한 번도 보이지 않는 창도 첫 모습은 있어야 되살릴 수 있다
    for (const key of this.desk.pcs.keys()) await this.also(key, () => this.glance())
    for (const [i, scene] of chapter.scenes.entries()) {
      const at = this.t
      this.log.scenes.push({ at, say: scene.say })
      await this.tidy()
      await this.keep()
      this.t += PACE.lead
      try {
        for (const step of scene.steps) await perform(this, step)
      } catch (e) {
        throw new Error(`‘${scene.say}’ 장면을 찍지 못했습니다. ${e instanceof Error ? e.message : String(e)}`, { cause: e })
      }
      const end = Math.max(this.t + PACE.tail, at + reading(scene.say))
      const alone = WINDOWS[this.current]?.clear ? this.current : null
      // 시계처럼 저절로 바뀌는 글이 있으면, 바뀌지 않은 틈에 찍은 화면과 견준다
      const words = (): Promise<string> => this.page.evaluate(() => document.body.innerText)
      let before: string
      do {
        before = await words()
        await this.keep()
        await this.desk.ended?.(i, this.page, { at: end - 1, clip: placeOf(this.current), alone })
      } while ((await words()) !== before)
      this.t = end
    }
    // 준비할 때만 쓰고 한 번도 보이지 않은 창은 담지 않는다. 앱의 창은 늘 맨 아래에 있다
    const shown = new Set(this.log.names.flatMap(([, n]) => [n, ...(WINDOWS[n]?.over ?? [])]))
    for (const key of [...this.events.keys()].slice(1)) if (shown.size && !shown.has(this.labelOf(key))) this.events.delete(key)
    const floats = Object.entries(WINDOWS).filter(([n]) => this.events.has(n)).map(([n, { at, over, clear }]) => [n, { at, ...(over && { over }), ...(clear && { clear }) }] as const)
    const track: Track = {
      id: chapter.id, title: chapter.title, length: Math.round(this.t), size: SIZE, ...this.log, ...(floats.length && { windows: Object.fromEntries(floats) })
    }
    return { track, reel: await this.reel() }
  }

  // ── 화면 적기 ──
  private get tape(): Tape { return this.tapes.get(this.current)! }
  /** 화면이 멈출 때까지 기다려 그사이 바뀐 것을 적는다. 열리는 창처럼 움직이는 것은 실제로 걸린 만큼 시간을 준다 */
  keep(): Promise<void> {
    return this.whileOpen(async () => {
      await this.tape.settle()
      // 화면이 바뀌어 커서 밑에 다른 것이 왔으면 그것이 강조된다
      const [x, y] = this.origin
      const at: Point = [this.cursor[0] - x, this.cursor[1] - y]
      if (at[0] >= 0 && at[1] >= 0) await this.page.mouse.move(...at)
      await this.write(await this.tape.take(), true)
      await this.mark()
    })
  }
  /** 기다리지 않고 지금까지 바뀐 것을 지금 시각에 적는다. 글자를 치거나 끄는 동안에 쓴다 */
  glance(canvas: Canvas = 'fine'): Promise<void> {
    return this.whileOpen(async () => {
      await this.write(await this.tape.take(canvas, true), false)
      await this.mark()
    })
  }
  /** 고르고 나면 스스로 닫히는 창이 있다. 닫히는 중이면 더 적을 것이 없다 */
  private async whileOpen(run: () => Promise<void>): Promise<void> {
    if (!this.live || this.page.isClosed()) return
    try {
      await run()
    } catch (e) {
      await wait(200)
      if (!this.page.isClosed()) throw e
    }
  }
  private async write(list: readonly Taken[], paced: boolean): Promise<void> {
    for (const url of JSON.stringify(list).match(PICTURE) ?? []) {
      if (!this.pictures.has(url)) this.pictures.set(url, await this.page.evaluate(lighter, await pictureOf(this.pc.app, url)))
    }
    const out = this.events.get(this.current)!
    for (const { gap, event } of list) {
      const { positions } = event.data as { positions?: { timeOffset: number }[] }
      if (paced && out.length && !positions) this.t += Math.min(gap, PACE.gap)
      for (const p of positions ?? []) p.timeOffset = 0
      out.push({ type: event.type, timestamp: Math.round(this.t), data: event.data })
    }
  }
  private async mark(): Promise<void> {
    const inner = await this.page.evaluate(caret)
    const rect = inner && this.placed(inner)
    const { carets } = this.log
    if (JSON.stringify(carets.at(-1)?.[1] ?? null) !== JSON.stringify(rect)) carets.push([Math.round(this.t), rect])
  }
  private async reel(): Promise<Record<string, Recorded[]>> {
    const out: Record<string, Recorded[]> = {}
    for (const [key, events] of this.events) {
      out[this.labelOf(key)] = await wash(events, async (url) => this.pictures.get(url)!)
    }
    // 화면에 보이지 않는 곳까지, 담기는 글을 모두 본다
    const text = JSON.stringify([out, this.log])
    const leak = this.desk.secrets.find((s) => text.includes(s))
    if (leak) {
      const at = text.indexOf(leak)
      throw new Error(`이 컴퓨터의 이름이나 경로가 담겼습니다: ${leak} (${text.slice(Math.max(0, at - 80), at + 80)})`)
    }
    return out
  }
  /** 앞 장면에서 뜬 알림을 치운다. 저절로 사라지는 때는 찍는 속도와 맞지 않는다 */
  private async tidy(): Promise<void> {
    await this.page.evaluate(() => {
      for (const x of document.querySelectorAll<HTMLElement>('[data-toast] button[aria-label="닫기"]')) x.click()
    })
  }

  // ── 할 일이 쓰는 것 ──
  box(t: Target): Promise<Rect> { return boxOf(this.page, t) }
  /** 창 안의 자리를 화면 전체에서의 자리로 */
  placed([x, y, w, h]: Rect): Rect { return [x + this.origin[0], y + this.origin[1], w, h] }
  /** 화면에 남기지 않고 한다. 끝난 모습만 보인다 */
  async unseen(run: () => Promise<void>): Promise<void> {
    const was = this.live
    this.live = false
    await run()
    this.live = was
    if (!was) return
    await this.tape.settle()
    await this.glance()
  }
  private readonly coming = new Set<string>()
  /** 다른 창이 뜨기를 기다려 녹화를 시작한다. 먼저 연 것이 아래에 놓인다 */
  private async open(name: string): Promise<void> {
    const w = WINDOWS[name]
    // 막대와 덮는 창처럼 서로의 아래에 보이는 창도 있다
    if (!w || this.desk.pcs.has(name) || this.coming.has(name)) return
    this.coming.add(name)
    for (const x of w.over ?? []) await this.open(x)
    const { app } = this.pc
    const page = await openedBy(app, w.page, [w.at[2], w.at[3]], w.drawn)
    this.desk.pcs.set(name, { app, page })
    this.tapes.set(name, await Tape.start(page))
    this.events.set(name, [])
    if (this.live) await this.also(name, () => this.glance())
  }
  /** 지금 창은 그대로 두고 다른 창의 일을 한다 */
  async also<T>(name: string, run: () => Promise<T>): Promise<T> {
    const was = this.current
    this.current = name
    try {
      return await run()
    } finally {
      this.current = was
    }
  }
  async turnTo(pc: string): Promise<void> {
    await this.open(pc)
    this.current = pc === HOME ? [...this.desk.pcs.keys()][0]! : pc
    if (pc === HOME) await fix(this.pc.app, this.page, SIZE)
    this.log.names.push([this.t, this.labelOf(this.current)])
    if (!this.live) return
    await this.tape.settle()
    await this.glance()
    // 함께 보이는 창에 그사이 바뀐 것도 담는다
    for (const x of WINDOWS[pc]?.over ?? []) await this.also(x, () => this.glance())
  }
  async go(inside: Point): Promise<void> {
    const [x, y] = this.placed([...inside, 0, 0])
    const to: Point = [x, y]
    if (this.live && (to[0] !== this.cursor[0] || to[1] !== this.cursor[1])) {
      const ms = travel(this.cursor, to)
      this.log.moves.push([this.t, ms, ...to])
      this.t += ms
    }
    this.cursor = to
    await this.page.mouse.move(...inside)
    await this.keep()
  }
  /** 커서를 요소로 옮긴다 */
  async reach(at: Target, spot?: Spot): Promise<{ rect: Rect; point: Point }> {
    const rect = await this.box(at)
    const point = spotIn(rect, spot)
    await this.go(point)
    return { rect, point }
  }
  /** 누르는 자리를 테두리로 보인다 */
  hint(rect: Rect, point: Point): void {
    if (!this.live) return
    this.t += PACE.aim
    this.log.presses.push([this.t, this.t + PACE.hold, this.placed(outline(rect, point))])
    this.t += PACE.hold
  }
  badge(keys: string): void {
    if (!this.live) return
    this.log.keys.push([this.t, this.t + PACE.key, keys])
    this.t += PACE.hold
  }
  /** 끌고 간 곳에 커서가 있다 */
  dropped(at: Point): void {
    const [x, y] = this.placed([...at, 0, 0])
    this.cursor = [x, y]
  }
}
