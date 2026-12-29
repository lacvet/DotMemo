/** 다듬기 창. 초안을 고치고, 더 찍고, 기록으로 만든다 */
import type { WebContents } from 'electron'
import { tr } from '../../../shared/i18n'
import type { Place } from '../../../shared/tools/place'
import { type MakeSteps, type StepDoc, stepDocOf, type StepsInbox } from '../../../shared/tools/steps'
import { placeOf, places } from '../common/attach'
import { EditorWindow } from '../common/editor-window'
import type { ToolHost } from '../common/host'
import { said } from '../common/said'
import type { StepDrafts } from '../../repos/step-drafts'
import { writeSteps } from './make'
import { noteOpen, remember } from './remember'

export interface EditingDeps {
  host: ToolHost
  drafts: StepDrafts
  quiet: boolean
  /** 더 찍으러 간다. step: 이 단계만 다시 찍는다 */
  more(doc: StepDoc, step: string | undefined): void
  /** 이 초안을 막대가 적는 중이다 */
  recording(id: string): boolean
}

export class Editing {
  readonly window: EditorWindow
  private doc: StepDoc | null = null
  /** 창이 아직 가져가지 않았다 */
  private fresh = false
  /** 기록으로 만드는 중인 초안. 창이 닫혀도 끝날 때까지 쓰는 것이다 */
  private making: string | null = null
  private job: Promise<unknown> = Promise.resolve()
  private waiting: ((why: string | null) => void) | null = null
  private crashed = false
  private reopened = false

  constructor(private o: EditingDeps) {
    this.window = new EditorWindow({
      open: (x) => o.host.openWindow('editor', { keep: true, ...x }), size: { width: 1200, height: 800 }, least: { width: 720, height: 560 }, quiet: o.quiet, quitting: o.host.isQuitting, locked: o.host.isLocked,
      closed: () => this.closed(), crashed: () => { this.crashed = true }
    })
  }
  get open(): boolean {
    return !!this.window.window
  }
  get using(): string | null {
    return this.doc?.id ?? this.making
  }
  uses(id: string): boolean {
    return id === this.doc?.id || id === this.making
  }
  get isMaking(): boolean {
    return this.making !== null
  }
  /** 만드는 동안과 막대가 적는 동안에는 창이 초안을 고치지 못한다. 적는 쪽의 것을 덮어쓴다 */
  private free(): StepDoc {
    const doc = this.need()
    if (this.making) throw new Error(tr('기록을 만드는 중입니다.'))
    if (this.o.recording(doc.id)) throw new Error(tr('절차를 기록하는 중입니다. 끝낸 뒤에 다시 하세요.'))
    return doc
  }
  owns = (wc: WebContents): boolean => this.window.owns(wc)
  private need(): StepDoc {
    if (!this.doc) throw new Error(tr('다듬는 절차가 없습니다.'))
    return this.doc
  }

  async show(doc: StepDoc): Promise<void> {
    // 처음 여는 때만 뺀 그림을 치운다. 열려 있으면 되돌리기가 가리킬 수 있다
    if (!this.window.window) await this.o.drafts.tidy(doc).catch((e: unknown) => console.error('절차 기록의 남은 그림을 치우지 못했습니다', e))
    if (this.doc?.id !== doc.id) this.reopened = false
    this.doc = doc
    this.fresh = true
    noteOpen(this.o.host, doc.id)
    remember(this.o.host, doc)
    this.window.show()
  }
  back(): void {
    this.window.show()
  }
  inbox = (): StepsInbox => {
    this.window.late()
    const doc = this.fresh ? this.doc : null
    this.fresh = false
    return { closing: this.window.takeAsked(), quitting: this.waiting !== null, doc, from: this.from() }
  }
  private from(): Place | null {
    const id = this.doc?.from
    const e = id ? this.o.host.core.entries.get(id) : null
    return e && !e.deletedAt ? placeOf(e) : null
  }
  picture = (shot: string): Promise<Uint8Array<ArrayBuffer>> => this.o.drafts.picture(this.need().id, shot)
  marks = (step: string): Promise<Uint8Array<ArrayBuffer> | null> => this.o.drafts.marks(this.need().id, step)
  save = async (doc: unknown, marks: Record<string, Uint8Array>): Promise<void> => {
    const parsed = stepDocOf(doc)
    if (!parsed || parsed.id !== this.free().id) throw new Error(tr('절차 기록을 저장하지 못했습니다. 창을 다시 열어 주세요.'))
    for (const [step, bytes] of Object.entries(marks ?? {})) await said(this.o.drafts.putMarks(parsed.id, step, bytes))
    await said(this.o.drafts.write(parsed))
    this.doc = parsed
    remember(this.o.host, parsed)
  }
  more = (step?: string): void => {
    const doc = this.free()
    if (step && !doc.steps.some((s) => s.id === step)) throw new Error(tr('다시 찍을 단계가 없습니다.'))
    this.window.window?.hide()
    this.o.more(doc, step)
  }
  places = (query: string): Place[] => places(this.o.host.core, String(query))
  made = async (n: number, png: Uint8Array, layers: Uint8Array | null): Promise<void> => said(this.o.drafts.putMade(this.free().id, n, png, layers))
  unmake = async (): Promise<void> => this.o.drafts.clearMade(this.free().id)
  make = (x: MakeSteps): Promise<Place> => {
    const job = this.build(x)
    this.job = job
    return job
  }
  /** 만드는 중이면 끝나기를 기다린다 */
  settled = async (): Promise<void> => { await this.job.catch(() => {}) }
  private async build(x: MakeSteps): Promise<Place> {
    const doc = this.free()
    this.making = doc.id
    try {
      // 그 기록을 고치던 중이면 먼저 저장해야 본문을 넣을 때 부딪히지 않는다
      const error = await this.o.host.flush()
      if (error) throw new Error(tr('편집 중인 기록을 저장하지 못해 만들지 않았습니다. {error}', { error }))
      const place = await writeSteps(this.o.host.core, this.o.drafts, doc.id, x)
      await this.discard(doc)
      this.o.host.showMain('open_entry', place.id)
      return place
    } catch (e) {
      // 창을 닫았으면 여기서 알리지 않으면 아무도 모른다
      if (!this.window.window) this.o.host.tell(tr('절차를 기록으로 만들지 못했습니다. 끝내지 않은 절차에 남아 있습니다. ({why})', { why: e instanceof Error ? e.message : String(e) }))
      throw e
    } finally {
      this.making = null
    }
  }
  /** 초안을 지운다. 지우지 못하면 가리기 전의 그림이 남았다고 알린다 */
  private async discard(doc: StepDoc): Promise<void> {
    try {
      await this.o.drafts.drop(doc.id)
      this.o.host.dropWork(doc.id)
    } catch (e) {
      this.o.host.tell(tr('기록은 만들었지만 찍은 그림을 지우지 못했습니다. 가리기 전 화면이 남아 있을 수 있습니다. ({why})', { why: e instanceof Error ? e.message : String(e) }))
    }
    // 만드는 사이에 다른 절차를 열었으면 그것은 두고 간다
    if (this.doc?.id !== doc.id) return
    this.doc = null
    noteOpen(this.o.host, null)
    this.window.close()
  }
  drop = async (): Promise<void> => {
    const doc = this.free()
    await said(this.o.drafts.drop(doc.id))
    this.o.host.dropWork(doc.id)
    this.doc = null
    noteOpen(this.o.host, null)
    this.window.close()
  }
  frame = (color: string, symbol: string): void => this.window.frame(String(color), String(symbol))
  reveal = (): void => this.window.back()
  close = (): void => this.window.close()
  private closed(): void {
    const { doc, crashed } = this
    this.crashed = false
    this.doc = null
    this.fresh = false
    this.finished()
    if (this.o.host.isQuitting() || !doc) return
    // 화면이 죽으면 한 번 다시 연다. 적던 것은 디스크에 있다
    if (crashed && !this.reopened) {
      this.doc = doc
      this.reopened = true
      void this.show(doc).catch((e: unknown) => console.error('절차 기록 창을 다시 열지 못했습니다', e))
      return
    }
    noteOpen(this.o.host, null)
    // 제목도 단계도 없는 것은 남기지 않는다
    if (!doc.steps.length && !doc.title) void this.o.drafts.dropIfEmpty(doc.id).then(() => this.o.host.dropWork(doc.id), (e: unknown) => console.error(e))
  }

  // ── 잠금과 끝내기 ──
  lock(now: boolean): Promise<string | null> | null {
    this.window.hide(now)
    return now ? null : this.finish()
  }
  finished = (why: string | null = null): void => {
    this.waiting?.(why === null ? null : String(why))
    this.waiting = null
  }
  /** 화면이 적던 것을 마저 적게 한다 */
  async finish(): Promise<string | null> {
    if (!this.window.window || this.o.host.isLocked()) return null
    return new Promise((done) => {
      this.waiting = done
      this.window.tell()
    })
  }
}
