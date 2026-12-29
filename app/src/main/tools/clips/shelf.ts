/**
 * 모은 것을 창에서 다루는 일: 보기, 다시 넣기, 남기기, 고정, 지우기. 숨긴 글과 작은 그림을 맡는다.
 * 켜져 있고 잠기지 않았는지와 일의 차례는 부르는 쪽(service)이 지킨다
 */
import { randomUUID } from 'node:crypto'
import { cells, type HiddenClip, listClips } from '../../../shared/clips/find'
import { keptText, kindsOf } from '../../../shared/clips/sort'
import { tr } from '../../../shared/i18n'
import { localDate } from '../../../shared/text'
import {
  type Clip, type ClipDetail, type ClipFilter, type ClipList, type ClipOut, type ClipPeriod, type ClipSep, CLIP_LIMITS, CLIP_SEPS, CLIPS_MOBILE, CLIPS_SEP, type CopyAs,
  HIDE_MS, SNIPPET
} from '../../../shared/tools/clips'
import { compose } from './out'
import { Own } from './own'
import type { Panel } from './panel'
import type { Settings } from './parts'
import type { Part } from './send'
import type { ClipStore } from './store'

/** 큰 표의 미리 보기는 앞의 이 줄만 */
const TABLE_SHOWN = 20
export const sepOf = (v: string | undefined): ClipSep => (v && Object.hasOwn(CLIP_SEPS, v) ? (v as ClipSep) : 'line')

export interface ShelfParts {
  store: ClipStore
  settings: Settings
  write: (out: ClipOut) => Promise<void>
  panel: Panel
  now: () => number
  /** 앱의 스니펫. 줄임말마다 글 */
  snippets: () => Record<string, string>
}

export class Shelf {
  /** 비밀번호로 보인 글. 메모리에만 잠깐 둔다 */
  hidden: HiddenClip[] = []
  /** 방금 것이 너무 커서 남기지 않았다 */
  big = false
  readonly own = new Own()
  /** 작은 그림. 그림 파일을 통째로 풀어야 해서 한 번 푼 것은 둔다 */
  private readonly thumbs = new Map<string, string>()
  /** 버릴 때마다 는다. 푸는 사이에 늘었으면 두지 않는다 */
  private dropped = 0
  /** 다음에 지울 때 */
  private due: NodeJS.Timeout | undefined

  constructor(private readonly o: ShelfParts) {}

  /** 끄거나 잠글 때. 메모리에 푼 것을 버린다 */
  drop(): void {
    this.dropped++
    this.hidden = []
    clearTimeout(this.due)
    this.thumbs.clear()
    this.own.forget()
    this.big = false
  }
  hide(text: string): void {
    const at = this.o.now()
    this.hidden = [{ id: randomUUID(), at, until: at + HIDE_MS, text }, ...this.hidden.filter((h) => h.text !== text && h.until > at)]
    this.arm()
  }
  /** 가장 먼저 때가 되는 것에 맞춘다. 타이머가 조금 일찍 오면 남은 만큼 다시 건다 */
  private arm(): void {
    clearTimeout(this.due)
    if (!this.hidden.length) return
    const next = Math.min(...this.hidden.map((h) => h.until)) - this.o.now()
    this.due = setTimeout(() => this.prune(), Math.max(next, 1))
    this.due.unref?.()
  }
  /** 시간이 지난 숨긴 글을 메모리에서 없앤다. 없앤 것이 있으면 창에 알린다 */
  prune(): void {
    const left = this.hidden.filter((h) => h.until > this.o.now())
    const gone = left.length !== this.hidden.length
    this.hidden = left
    this.arm()
    if (gone) this.o.panel.tell()
  }

  list(q: string, kind: ClipFilter): ClipList {
    const clips = this.o.store.list()
    for (const id of this.thumbs.keys()) if (!clips.some((c) => c.id === id)) this.thumbs.delete(id)
    return listClips(clips, this.hidden, kind, { q, now: this.o.now(), snippets: q.trim() ? this.o.snippets() : {} })
  }
  /** 고를 수 있는 것: 모은 것과 스니펫 */
  all(): Clip[] {
    const snippets = Object.entries(this.o.snippets()).map(([key, text]): Clip => ({ id: SNIPPET + key, at: 0, kind: 'text', text, name: key }))
    return [...this.o.store.list(), ...snippets]
  }
  find(id: string): Clip | undefined {
    return (id.startsWith(SNIPPET) ? this.all() : this.o.store.list()).find((c) => c.id === id)
  }
  /** 고른 차례의 것. 하나라도 없으면 던진다 */
  async parts(ids: readonly string[]): Promise<Part[]> {
    const all = this.all()
    const parts: Part[] = []
    for (const id of ids) {
      const clip = all.find((c) => c.id === id)
      const png = clip?.kind === 'image' ? (await this.o.store.picture(clip.id))?.png : undefined
      if (!clip || (clip.kind === 'image' && !png)) throw new Error(tr('복사할 수 없는 것입니다.'))
      parts.push(png ? { clip, png } : { clip })
    }
    return parts
  }
  detail(id: string): ClipDetail | null {
    const clip = this.find(id)
    if (!clip) return null
    return { text: clip.text, ...(clip.kind === 'table' ? { table: cells(clip.text, TABLE_SHOWN) } : {}) }
  }
  async thumb(id: string): Promise<string | null> {
    const kept = this.thumbs.get(id)
    if (kept) return kept
    const before = this.dropped
    const picture = await this.o.store.picture(id)
    if (!picture || before !== this.dropped) return null
    const url = `data:image/png;base64,${Buffer.from(picture.thumb).toString('base64')}`
    this.thumbs.set(id, url)
    return url
  }
  /** 넣고 창을 닫는다. 넣지 못하면 창을 두고 까닭을 던진다 */
  async copy(ids: readonly string[], as: CopyAs, sep: ClipSep): Promise<void> {
    const made = await compose(this.o.store, ids, as, sepOf(sep), this.all())
    // 넣기 전에 적어 둔다. 알림이 먼저 올 수 있다
    this.own.wrote(made, this.o.now())
    try {
      await this.o.write(made.out)
    } catch (e) {
      this.own.forget()
      console.warn(`[clips] write: ${(e as Error).name}`)
      throw new Error(tr('클립보드에 넣지 못했습니다. 잠시 뒤 다시 해 주세요.'))
    }
    if (ids.length > 1) this.o.settings.setMany({ [CLIPS_SEP]: sepOf(sep) })
    this.o.panel.close()
    this.o.panel.said(made.count)
  }
  /** 비밀번호로 보인 것을 남긴다. 복사한 때의 자리에 넣는다 */
  async keep(id: string): Promise<void> {
    const found = this.hidden.find((h) => h.id === id && h.until > this.o.now())
    if (!found) return
    const clip = keptText(found.text, localDate(new Date(this.o.now())), kindsOf(this.o.settings.get(CLIPS_MOBILE) === 'true'))
    if (!clip) throw new Error(tr('개인정보 번호가 들어 있어 남길 수 없습니다.'))
    await this.o.store.insert(clip, found.at)
    this.hidden = this.hidden.filter((h) => h.id !== id)
  }
  async pin(id: string, on: boolean, name?: string): Promise<void> {
    const done = await this.o.store.pin(id, on, name?.trim().slice(0, 100))
    if (!done && on && this.o.store.list().some((c) => c.id === id)) throw new Error(tr('고정은 {n}개까지입니다.', { n: CLIP_LIMITS.pins }))
  }
  async remove(ids: readonly string[]): Promise<void> {
    this.hidden = this.hidden.filter((h) => !ids.includes(h.id))
    await this.o.store.remove(ids)
  }
  /** 고정한 것은 남는다 */
  async removeRecent(minutes: 10 | 60): Promise<void> {
    if (minutes !== 10 && minutes !== 60) return
    const since = this.o.now() - minutes * 60_000
    this.hidden = this.hidden.filter((h) => h.at < since)
    await this.o.store.removeSince(since)
  }
  /** 고정한 것까지. 열지 못한 채였으면 새 열쇠로 다시 시작한다 */
  async removeAll(period: ClipPeriod): Promise<void> {
    const shut = this.o.store.shut
    this.drop()
    await this.o.store.clear()
    if (shut) await this.o.store.open(period)
  }
}
