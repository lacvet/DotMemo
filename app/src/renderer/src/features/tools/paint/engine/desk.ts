/**
 * 작업자 안의 책상: 연 그림들, 화면에 그리기, 고친 것을 되돌리기 목록에 적기.
 * 도구마다 하는 일은 parts/의 파일이 맡고, 모두 이 책상을 거쳐 고친다
 */
import { type Doc, type Layer, layerOf, type PixelLayer } from '../model'
import { Attic, roomFor } from './attic'
import type { Live, Source } from './compose'
import { Keeper } from './keeper'
import { Lite } from './lite'
import { type Fonts, Marks } from './marks'
import { Pool } from './pool'
import { Session } from './session'
import { Stage, type Tint, type View } from './stage'
import type { Ask, Note } from './state'
import { TILE, Tile } from './tiles'
import { Thumbs } from './thumbs'
import { tr } from '../../../../../../shared/i18n'

export interface Setup {
  canvas: OffscreenCanvas
  w: number
  h: number
  scale: number
  tint: Tint
  fonts: Fonts
  /** 시험에서 GPU를 끄고 재어 본다 */
  gpu?: boolean | undefined
}
/** 한 화면에서 합치는 데 쓰는 시간. 남은 타일은 다음 화면에 잇는다 */
const SLICE = 12
const IDLE = 160
/** 이보다 오래 걸리면 진행을 보인다 */
const PATIENCE = 350
const MAX_DOTS = 50_000_000

function hasGpu(): boolean {
  const gl = new OffscreenCanvas(1, 1).getContext('webgl2', { failIfMajorPerformanceCaveat: true })
  gl?.getExtension('WEBGL_lose_context')?.loseContext()
  return !!gl
}

export class Desk {
  readonly sessions = new Map<number, Session>()
  now: Session | null = null
  stage!: Stage
  gpu = false
  marks!: Marks
  /** 레이어의 타일을 어디서 가져오는지 */
  readonly source: Source = (l, k, gpu, doc) => this.marks.source(l, k, gpu, doc)
  readonly pool = new Pool()
  private pack = (c: OffscreenCanvas): Promise<Blob> => this.pool.pack(c)
  readonly keeper = new Keeper(() => this.sessions.values(), this.pack, (a) => this.ask(a), (message) => this.tell({ type: 'error', message, bug: false }))
  readonly attic = new Attic({
    hot: () => [...this.sessions.values()].flatMap((s) => s.hot()), cold: () => [...this.sessions.values()].flatMap((s) => s.cold()),
    pack: this.pack, shelve: (t) => this.keeper.shelve(t)
  })
  private asked = new Map<number, PromiseWithResolvers<unknown>>()
  private seq = 0
  private frame = 0
  private idle: ReturnType<typeof setTimeout> | undefined
  private lite: Lite | null = null
  /** 끈 것을 놓은 뒤, 제 크기로 다 합칠 때까지 깔아 두는 작은 그림 */
  private rest: Lite | null = null
  private thumbs = new Thumbs(this.source)
  private sent = new Map<string, object>()
  private stops: (() => void)[] = []
  private rests: (() => void)[] = []
  private looks: (() => void)[] = []
  private stopped = false
  private room = roomFor((navigator as { deviceMemory?: number }).deviceMemory)

  constructor(readonly tell: (n: Note, move?: Transferable[]) => void) {}

  // ── 화면 ──
  /** 설정에서 글꼴을 바꾸면 글 레이어도 바뀐다 */
  async fonts(f: Fonts): Promise<void> {
    this.marks = new Marks(f)
    if (![...this.sessions.values()].some((s) => s.doc.layers.some((l) => l.kind === 'mark'))) return
    await this.marks.ready()
    for (const s of this.sessions.values()) s.comp.clear()
    this.redraw()
  }
  start(o: Setup): { gpu: boolean } {
    this.gpu = o.gpu ?? hasGpu()
    this.marks = new Marks(o.fonts)
    this.stage = new Stage(o.canvas, this.gpu, o.tint, o.scale)
    this.stage.size(o.w, o.h, o.scale)
    o.canvas.addEventListener('contextrestored', () => this.recover())
    this.stage.blank()
    return { gpu: this.gpu }
  }
  size(w: number, h: number, scale: number, v: View): void {
    this.stage.size(w, h, scale)
    this.stage.view = v
    this.present()
  }
  tint(t: Tint): void {
    this.stage.paint(t)
    this.redraw()
  }
  view(v: View): void {
    this.stage.view = v
    this.redraw()
    for (const f of this.looks) f()
  }
  /** GPU 프로세스가 죽었다 살아나면 보여 줄 사본만 다시 만든다. 원본은 메모리에 있다 */
  private recover(): void {
    for (const s of this.sessions.values()) {
      for (const t of s.hot()) t.dropCopy()
      s.comp.clear()
    }
    this.redraw()
  }
  /** 다음 화면에 모두 다시 그린다 */
  redraw(): void {
    if (!this.frame) this.frame = requestAnimationFrame(() => this.present())
  }
  get drawing(): boolean {
    return this.frame !== 0
  }
  private present(): void {
    cancelAnimationFrame(this.frame)
    this.frame = 0
    if (!this.now) {
      this.stage.blank()
      return
    }
    const { stage } = this
    const { comp } = this.now
    const { grid, live } = comp
    if (this.lite && live) {
      stage.page(grid, () => stage.cover(grid, this.lite!.draw(live)))
      return
    }
    const until = performance.now() + SLICE
    let late = false
    stage.page(grid, () => {
      if (this.rest) stage.cover(grid, this.rest.last)
      for (const k of stage.tiles(grid)) {
        if (!live && !comp.has(k) && performance.now() > until) {
          late = true
          continue
        }
        if (this.rest) stage.clean(grid, k)
        stage.tile(grid, k, comp.tile(k))
      }
    })
    if (late) this.redraw()
    else this.dropRest()
  }
  private dropRest(): void {
    this.rest?.free()
    this.rest = null
  }

  // ── 창에 부탁하기 ──
  private ask(ask: Ask): Promise<unknown> {
    const id = ++this.seq
    const wait = Promise.withResolvers<unknown>()
    this.asked.set(id, wait)
    this.tell({ type: 'ask', id, ask }, ask.what === 'tile' ? [ask.bytes.buffer] : [])
    return wait.promise
  }
  /** 부탁한 일의 답. 차례를 기다리지 않고 바로 불린다 */
  given(id: number, value: unknown, error?: string): void {
    const wait = this.asked.get(id)
    this.asked.delete(id)
    if (error === undefined) wait?.resolve(value)
    else wait?.reject(new Error(error))
  }

  // ── 알리기 ──
  report(): void {
    this.tell({
      type: 'state', files: [...this.sessions.values()].map((s) => ({ id: s.id, name: s.name, changed: s.changed })), doc: this.now?.state() ?? null
    })
    clearTimeout(this.idle)
    this.idle = setTimeout(() => this.rested(), IDLE)
  }
  /** 손을 놓은 동안 하는 일: 작은 그림, 쓰지 않는 캐시 치우기 */
  private rested(): void {
    const s = this.now
    if (!s) return
    this.thumbsUp()
    if (s.comp.live) {
      this.idle = setTimeout(() => this.rested(), IDLE)
      return
    }
    for (const f of this.rests) f()
    s.comp.trim(new Set(this.stage.tiles(s.comp.grid)))
    for (const x of this.sessions.values()) if (x !== s) for (const t of x.hot()) t.dropCopy()
    this.keeper.rest()
  }
  /** 바뀐 것만 다시 만든다. 효과의 판을 열어 둔 동안에도 앞의 일이 보여야 한다 */
  private thumbsUp(): void {
    const { id, doc } = this.session
    for (const l of doc.layers) this.sendThumb(id, l.id, Thumbs.keyOf(l), () => this.thumbs.layer(doc, l))
    this.sendThumb(id, undefined, doc.layers, () => this.thumbs.whole(doc))
    // 여럿을 한꺼번에 열면 보지 않은 것이 있다
    for (const x of this.sessions.values()) if (!this.sent.has(`${x.id}/`)) this.sendThumb(x.id, undefined, x.doc.layers, () => this.thumbs.whole(x.doc))
  }
  private sendThumb(file: number, layer: number | undefined, key: object, make: () => ImageBitmap): void {
    const name = `${file}/${layer ?? ''}`
    if (this.sent.get(name) === key) return
    this.sent.set(name, key)
    const image = make()
    this.tell({ type: 'thumb', file, ...(layer !== undefined && { layer }), image }, [image])
  }

  // ── 연 그림 ──
  add(name: string, doc: Doc<Tile>, label?: string, icon?: string, aside = false): Session {
    const s = new Session(++this.seq, name, doc, this.gpu, this.source, label, icon)
    this.sessions.set(s.id, s)
    if (aside && this.now) this.report()
    else this.show(s.id)
    this.attic.sweep()
    return s
  }
  show(id: number): void {
    const s = this.sessions.get(id)
    if (!s || s === this.now) return
    this.halt()
    this.now?.comp.clear()
    this.now = s
    this.redraw()
    this.report()
  }
  close(id: number): void {
    const s = this.sessions.get(id)
    if (!s) return
    if (s === this.now) this.halt()
    s.comp.clear()
    this.sessions.delete(id)
    if (s === this.now) this.now = [...this.sessions.values()].at(-1) ?? null
    this.attic.sweep()
    this.redraw()
    this.report()
  }
  /** 이 크기의 그림을 열어도 되는지. 넘으면 까닭을 알리고 멈춘다 */
  check(w: number, h: number, layers = 1): void {
    if (w * h > MAX_DOTS) throw new Error(tr('그림이 너무 큽니다. 5천만 점까지 다룰 수 있습니다.'))
    if (Tile.count + Math.ceil((w * h) / (TILE * TILE)) * layers > this.room) {
      throw new Error(tr('메모리가 모자라 더 담을 수 없습니다. 레이어를 합치거나 다른 그림을 닫아 주세요.'))
    }
  }

  // ── 고치기 ──
  get session(): Session {
    if (!this.now) throw new Error(tr('연 그림이 없습니다.'))
    return this.now
  }
  get doc(): Doc<Tile> {
    return this.session.doc
  }
  /** same에 적은 타일은 화면에 이미 새 모습으로 합쳐져 있다 */
  commit(doc: Doc<Tile>, label: string, icon: string, same?: Iterable<number>): void {
    if (this.lite) this.endPreview()
    this.session.commit(doc, label, icon, same)
    this.attic.sweep()
    this.redraw()
    this.report()
  }
  /** 되돌리기 목록에 적지 않는 변화 */
  amend(doc: Doc<Tile>): void {
    this.session.amend(doc)
    this.redraw()
    this.report()
  }
  /** 그림 전체가 바뀌는 것을 끄는 동안. GPU가 없으면 작은 그림으로 보인다 */
  preview(live: Live): void {
    const { comp, doc } = this.session
    comp.touch(live)
    if (!this.gpu) this.lite ??= new Lite(doc, live.id, this.source)
    this.redraw()
  }
  endPreview(): void {
    this.session.comp.touch(null)
    if (this.lite) {
      this.dropRest()
      this.rest = this.lite
      this.lite = null
    }
    this.redraw()
  }
  /** 손을 놓은 동안 치울 일 */
  onRest(fn: () => void): void {
    this.rests.push(fn)
  }
  /** 화면을 옮기거나 확대했을 때 할 일 */
  onLook(fn: () => void): void {
    this.looks.push(fn)
  }
  /** 다른 일을 시작하기 전에 하던 것을 그만두게 할 일 */
  onHalt(fn: () => void): void {
    this.stops.push(fn)
  }
  halt(): void {
    for (const f of this.stops) f()
    if (this.now?.comp.live) this.endPreview()
  }
  /** 오래 걸리는 일. 조금 지나면 진행을 알린다. 그만두면 step이 던진다 */
  long(label: string): { step(done: number): Promise<void>; end(): void } {
    const from = performance.now()
    let told = false
    this.stopped = false
    return {
      step: async (done) => {
        if (told || performance.now() - from > PATIENCE) {
          told = true
          this.tell({ type: 'busy', label, done })
        }
        // 그만두라는 말을 들을 틈을 준다
        await new Promise((r) => setTimeout(r))
        if (this.stopped) throw new Error(tr('그만두었습니다. 그림은 그대로입니다.'))
      },
      end: () => { if (told) this.tell({ type: 'busy', label: null, done: 0 }) }
    }
  }
  /** 차례를 기다리지 않고 바로 불린다 */
  abort(): void {
    this.stopped = true
  }
  async go(at: number): Promise<void> {
    this.halt()
    if (!(await this.session.go(at))) return
    this.redraw()
    this.report()
  }
  /** 고칠 수 있는 고른 레이어 */
  editable(): Layer<Tile> {
    const l = layerOf(this.doc)!
    if (l.locked) throw new Error(tr('잠근 레이어입니다. 레이어 목록에서 잠금을 풀어 주세요.'))
    if (l.hidden) throw new Error(tr('숨긴 레이어입니다. 레이어 목록에서 눈을 눌러 보이게 해 주세요.'))
    return l
  }
  /** 점을 고칠 수 있는 고른 레이어 */
  paintable(why = tr('글과 도형 레이어에는 바로 그릴 수 없습니다. 그림 레이어를 고르거나 새 레이어를 만드세요.')): PixelLayer<Tile> {
    const l = this.editable()
    if (l.kind !== 'pixels') throw new Error(why)
    return l
  }
}
