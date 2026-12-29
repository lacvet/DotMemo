/**
 * 기록 하나의 저장 상태. 편집 화면(블록 편집기·원문 편집기)과 분리되어 있다.
 * - 입력이 멈추면 저장하고, 계속 쓰는 동안에도 최대 간격마다 저장한다
 * - 저장이 실패하거나 충돌하면 본문을 초안으로 남기고 화면에 알린다
 * - 비교와 쓰기는 메인이 한 번에 한다(entries.saveContent). 여기서는 본문을 읽은 때와 쓴 때 사이를 믿지 않는다
 */
import { tr } from '../../../../shared/i18n'
import { create, type StoreApi, type UseBoundStore } from 'zustand'
import type { Entry } from '../../../../shared/types'
import { api } from '../../lib/api'
import { queryClient } from '../../lib/queries'
import { useUi } from '../../lib/store'
import { toast, toastError } from '../../lib/toast'

export const IDLE_MS = 700
export const MAX_MS = 5000
const DRAFT_MS = 2000
/** 늦게 닿은 예전 본문을 알아보려고 기억하는, 이 세션이 저장한 본문의 수 */
const PAST = 4
const conflict = (): Error => new Error(tr('다른 곳에서 바뀐 본문과 충돌했습니다. 어느 쪽을 남길지 골라 주세요.'))

export interface SaveState {
  status: 'saved' | 'dirty' | 'saving' | 'error' | 'conflict'
  error?: string
  /** 충돌했을 때 밖에서 바뀐 본문 */
  theirs?: string
  /** 초안도 남기지 못했다. 앱을 끄면 쓴 내용이 사라진다 */
  draftFailed?: boolean
}
export interface Surface {
  /** 지금 화면의 본문 */
  read(): string
  /** 밖에서 바뀐 본문을 화면에 반영 */
  write(markdown: string): void
  /** 한글 조합 중에는 화면을 바꾸지 않는다 */
  composing(): boolean
  /** 저장하려고 이 본문을 읽었다 */
  taken?(content: string): void
  /** 이 본문이 저장되어 있다 */
  stored?(content: string): void
}
const sessions = new Set<Session>()

export class Session {
  readonly store: UseBoundStore<StoreApi<SaveState>> = create<SaveState>()(() => ({ status: 'saved' }))
  /** DB에 있는 것으로 알고 있는 본문 */
  private base: string
  /** 화면이 사라진 뒤 저장하지 못한 본문 */
  private last: string
  /** 저장할 기록. 편집하던 기록이 없어지면 되살린 기록으로 바뀐다 */
  private target: string
  private known: Pick<Entry, 'title' | 'entryDate' | 'projectId'> | null = null
  private past: string[] = []
  private surface: Surface | null = null
  /** 화면이 사라진 뒤 저장이 끝났다고 알릴 곳 */
  private left: Surface | null = null
  private dirty = false
  private pending: string | null = null
  private running: Promise<void> | null = null
  private idle = 0
  private max = 0
  private draft = 0
  private hasDraft = false
  private waiting: string | null = null
  /** 시작한 저장의 수. 그 사이에 저장이 있었으면 읽어 온 본문이 낡았을 수 있다 */
  private saves = 0
  /** 저장하는 동안 바깥 글이 닿았다. 저장이 끝나면 다시 읽는다 */
  private recheck = false
  closed = false

  constructor(readonly entryId: string, content: string) {
    this.base = content
    this.last = content
    this.target = entryId
    this.remember()
    sessions.add(this)
  }
  /** 기록이 없어진 뒤에는 제목을 알 수 없으므로 미리 적어 둔다 */
  private remember(): Entry | null {
    const e = queryClient.getQueryData<Entry | null>(['entry', this.target]) ?? null
    if (e) this.known = e
    return e
  }
  /** 화면을 연결한다. 저장하지 못한 본문이 있으면 그것부터 보여 준다 */
  attach(surface: Surface): void {
    this.surface = surface
    this.closed = false
  }
  /** 연결할 화면의 첫 본문 */
  get content(): string {
    return this.surface ? this.surface.read() : this.last
  }
  get isDirty(): boolean {
    return this.dirty
  }
  /** 화면의 본문이 저장되어 있다 */
  get settled(): boolean {
    return !this.dirty && !this.running
  }
  /** 화면에서 본문이 바뀌었다 */
  changed(): void {
    this.dirty = true
    if (this.store.getState().status === 'conflict') {
      this.planDraft()
      return
    }
    if (this.store.getState().status !== 'dirty') this.store.setState({ status: 'dirty', error: undefined })
    clearTimeout(this.idle)
    this.idle = window.setTimeout(this.auto, IDLE_MS)
    this.max ||= window.setTimeout(this.auto, MAX_MS)
    this.planDraft()
  }
  private readonly auto = (): void => void this.save().catch(() => {})
  private planDraft(): void {
    this.draft ||= window.setTimeout(() => {
      this.draft = 0
      if (this.dirty || this.running) void this.saveDraft()
    }, DRAFT_MS)
  }
  private async saveDraft(): Promise<void> {
    this.remember()
    this.hasDraft = true
    const ok = await api.drafts.save(this.target, this.known?.title ?? '', this.content).then(() => true, (e: unknown) => { console.error(e); return false })
    if (!!this.store.getState().draftFailed === ok) this.store.setState({ draftFailed: !ok })
  }
  private stopTimers(): void {
    clearTimeout(this.idle)
    clearTimeout(this.max)
    this.idle = this.max = 0
  }

  /** 바뀐 것이 있으면 저장하고, 저장 중이면 끝날 때까지 기다린다. 실패하면 reject */
  async save(): Promise<void> {
    this.stopTimers()
    while (this.running) await this.running
    if (!this.dirty) return
    const work = this.store.getState().status === 'conflict' ? this.stuck() : this.write()
    this.running = work.finally(() => {
      this.running = null
      if (this.recheck) void this.refresh()
    })
    await this.running
    // 저장하는 동안 더 쓴 글은 다음 저장으로 넘긴다
  }
  private async write(): Promise<void> {
    const content = this.content
    this.dirty = false
    ;(this.surface ?? this.left)?.taken?.(content)
    if (content === this.base) {
      this.stored()
      this.settle()
      return
    }
    this.pending = content
    this.saves++
    this.store.setState({ status: 'saving' })
    this.remember()
    try {
      const r = await api.entries.saveContent(this.target, this.base, content)
      if (r.state === 'conflict') {
        this.dirty = true
        this.conflict(r.content)
        throw conflict()
      }
      if (r.state === 'gone') await this.revive(content)
      else this.saved(r.entry)
      this.settle()
    } catch (e) {
      this.dirty = true
      if (this.store.getState().status !== 'conflict') {
        this.store.setState({ status: 'error', error: e instanceof Error ? e.message : String(e) })
        // 잠시 뒤 다시 시도한다. 그동안 초안이 본문을 지킨다
        this.idle = window.setTimeout(this.auto, 10_000)
      }
      void this.saveDraft()
      throw e
    } finally {
      this.pending = null
    }
  }
  /** 충돌은 사람이 고를 때까지 저장하지 않는다. 다만 그 기록이 없어졌으면 고를 것도 없으므로 쓴 글을 남긴다 */
  private async stuck(): Promise<void> {
    if (await api.entries.get(this.target)) throw conflict()
    const content = this.content
    this.dirty = false
    try {
      await this.revive(content)
    } catch (e) {
      this.dirty = true
      throw e
    }
    this.settle()
  }
  /** 화면을 닫는 사이에 새 화면이 붙었으면 두 곳에 모두 알린다. 제가 읽힌 본문인지는 받는 쪽이 본다 */
  private stored(): void {
    this.left?.stored?.(this.base)
    // 닫을 때 앞의 저장이 아직 가고 있었으면 마지막 글은 그다음에 저장한다
    if (!this.dirty) this.left = null
    this.surface?.stored?.(this.base)
  }
  private saved(entry: Entry): void {
    this.past = [this.base, ...this.past].slice(0, PAST)
    this.base = entry.content
    this.stored()
    queryClient.setQueryData<Entry | null>(['entry', entry.id], entry)
  }
  /** 편집하던 기록이 다른 곳에서 지워졌다. 쓴 글을 새 기록으로 남기고, 이어서 쓰는 글도 그 기록에 저장한다 */
  private async revive(content: string): Promise<void> {
    const { title = '', entryDate, projectId = null } = this.known ?? {}
    const project = projectId && (await api.projects.list()).some((p) => p.id === projectId) ? projectId : null
    const made = await api.entries.create({ title: tr('{title} (되살린 글)', { title: title.trim() || tr('제목 없음') }), content, entryDate, projectId: project })
    api.drafts.clear(this.target).catch(console.error)
    this.target = made.id
    this.saved(made)
    toast(tr('편집하던 기록이 지워져서 쓴 글을 새 기록으로 남겼습니다.'), { label: tr('열기'), run: () => useUi.getState().openEntry(made.id) })
  }
  private settle(): void {
    if (this.dirty) {
      this.store.setState({ status: 'dirty', error: undefined, theirs: undefined })
      this.idle ||= window.setTimeout(this.auto, IDLE_MS)
      return
    }
    this.store.setState({ status: 'saved', error: undefined, theirs: undefined })
    clearTimeout(this.draft)
    this.draft = 0
    if (this.hasDraft) {
      this.hasDraft = false
      api.drafts.clear(this.target).catch(console.error)
    }
    if (this.closed) sessions.delete(this)
  }

  /** DB 본문이 (다시) 읽혔다 */
  incoming(content: string): void {
    if (content === this.base || content === this.pending) return
    // 저장하는 중이면 무엇이 먼저였는지 알 수 없고, 전에 저장한 본문이거나 충돌이 떠 있으면 늦게 닿은 것일 수 있다. 지금 본문을 다시 읽어 정한다
    if (this.running) this.recheck = true
    else if (this.past.includes(content) || this.store.getState().status === 'conflict') void this.refresh()
    else this.apply(content)
  }
  private async refresh(): Promise<void> {
    this.recheck = false
    try {
      for (;;) {
        const n = this.saves
        const now = await api.entries.get(this.target)
        if (this.running) return void (this.recheck = true)
        if (n !== this.saves) continue
        if (now && now.content !== this.base) this.apply(now.content)
        return
      }
    } catch (e) {
      console.error(e)
    }
  }
  private apply(content: string): void {
    if (this.surface?.composing()) {
      this.waiting = content
      return
    }
    const mine = this.content
    if (content === mine) {
      this.base = content
      this.surface?.taken?.(content)
      this.stored()
      this.dirty = false
      this.settle()
      return
    }
    if (this.dirty && mine !== this.base) {
      this.conflict(content)
      return
    }
    this.base = content
    this.last = content
    this.dirty = false
    this.surface?.write(content)
    this.settle()
  }
  /** 조합이 끝났을 때 미뤄 둔 본문을 반영한다 */
  composed(): void {
    const c = this.waiting
    this.waiting = null
    if (c !== null) this.incoming(c)
  }
  private conflict(theirs: string): void {
    this.stopTimers()
    this.store.setState({ status: 'conflict', theirs })
    this.planDraft()
  }
  /** 충돌 풀기. 고르지 않은 쪽은 버전 기록에 남긴다 */
  async resolve(keep: 'mine' | 'theirs'): Promise<void> {
    if (!(await api.entries.get(this.target))) return this.save()
    const theirs = this.store.getState().theirs ?? this.base
    if (keep === 'mine') {
      await api.snapshots.keep(this.target, theirs)
      this.base = theirs
      this.store.setState({ status: 'dirty', theirs: undefined })
      this.dirty = true
      // 그 사이에 또 바뀌었으면 다시 충돌로 알린다
      await this.save()
    } else {
      // 버전으로 남기는 동안 더 쓴 글이 있으면 그것까지 남긴다
      for (let mine: string | null = null; mine !== this.content; ) await api.snapshots.keep(this.target, (mine = this.content))
      this.base = theirs
      this.last = theirs
      this.dirty = false
      this.surface?.write(theirs)
      this.settle()
      await this.refresh()
    }
    toast(tr('고르지 않은 본문은 버전 기록에 남겼습니다.'))
  }

  /** 화면을 닫는다. 남은 편집은 저장하고, 실패하면 본문을 들고 다시 시도한다 */
  detach(): void {
    if (!this.surface) return
    this.last = this.content
    this.left = this.surface
    this.surface = null
    this.closed = true
    if (!this.dirty && !this.running) {
      this.left = null
      this.stopTimers()
      clearTimeout(this.draft)
      sessions.delete(this)
      return
    }
    // 바로 다시 열어도 낡은 본문이 보이지 않게 한다
    const retry = (): void =>
      void this.save().then(
        () => void (this.closed && sessions.delete(this)),
        (e: unknown) => {
          toastError(e)
          toast(tr('저장하지 못한 편집이 있습니다.'), { label: tr('다시 시도'), run: retry })
        }
      )
    retry()
  }
}
/** 기록의 저장 상태를 얻는다. 저장하지 못한 본문이 남아 있으면 이어받는다 */
export const openSession = (entryId: string, content: string): Session => [...sessions].find((s) => s.entryId === entryId && s.closed) ?? new Session(entryId, content)
export async function flushAll(): Promise<void> {
  const done = await Promise.allSettled([...sessions].map((s) => s.save()))
  const bad = done.find((r) => r.status === 'rejected')
  if (bad) throw bad.reason
}
