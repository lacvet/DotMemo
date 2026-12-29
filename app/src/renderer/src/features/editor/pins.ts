/** 핀이 글을 따라가는 규칙. 편집기의 종류를 모른다. 편집기는 문서(Page)와 바뀐 것(Change)만 알려 준다 */
import { digest } from '../../../../shared/voice-lines'
import type { Laid, Lines, Pin, TrackEvents } from '../../lib/line-track'
import type { Row } from './engine/where'

/** 바꿀 수 없는 문서 하나 */
export interface Page {
  rowAt(pos: number): Row | null
  rowsIn(from: number, to: number): Row[]
  /** 이 글이 몇 줄에 있는지. 둘이면 그만 센다 */
  count(text: string): number
  /** 줄이 든 블록. 옮긴 블록을 알아볼 때 쓴다. 모르면 null */
  block(pos: number): { id: object; at: number } | null
  lineOf(pos: number): number | null
  posOf(line: number): number | null
}
export interface Change {
  before: Page
  after: Page
  /** 앞 문서의 자리가 간 곳. 그 자리에 글이 들어왔으면 side가 1일 때 들어온 글의 뒤, -1일 때 앞 */
  map(pos: number, side: 1 | -1): number
  /** 앞 문서에서 지운 곳 */
  gone: readonly (readonly [number, number])[]
  /** 뒤 문서에 들어온 곳. text: 글이 들어왔다 */
  came: readonly { from: number; to: number; text: boolean }[]
  /** 실행 취소나 다시 실행이다. 나타난 줄은 새로 적은 것이 아니다 */
  back: boolean
}
export interface Held extends Pin {
  pos: number | null
  /** 줄을 지웠을 때의 글과 블록. 돌아오면 다시 붙인다 */
  text: string
  id: object | null
  off: number
  /** 비운 줄을 이웃 줄에 합쳤을 때의 자리. 되돌려서 그 자리가 다시 나뉘면 돌아온다. after: 비운 줄이 뒤에 있었다 */
  seam?: { at: number; after: boolean } | null
}
/** 저장된 본문과 같던 때의 문서. seen: 그때까지 본 변화의 수 */
interface Shot {
  text: string
  page: Page
  seen: number
}
/** 저장하지 못한 채 이보다 많이 고치면 줄을 맞추지 않는다. 다음에 저장할 때 다시 맞춘다 */
const LOG = 4000

export class Pins {
  private held: Held[] = []
  /** 마지막에 적은 줄 */
  private last: number | null = null
  private log: Change[] = []
  /** 치운 변화의 수 */
  private dropped = 0
  private base: Shot | null = null
  private taken: Shot | null = null

  /** text: 지금 본문 · saved: 그 본문이 저장되어 있다. 저장하는 중이면 끝난 뒤에 맞춘다 */
  constructor(private page: Page, text: string, saved: boolean, private readonly on: TrackEvents) {
    this.taken = { text, page, seen: 0 }
    if (saved) this.base = this.taken
  }
  private get seen(): number {
    return this.dropped + this.log.length
  }

  // ── 글이 바뀔 때 ──
  changed(x: Change): void {
    const c = { ...x, gone: joined(x.gone) }
    this.page = c.after
    this.log.push(c)
    if (this.log.length > LOG) this.forget()
    const row = this.last === null ? null : c.before.rowAt(this.last)
    this.last = this.last === null || within(row, c.gone) || spent(row, c) ? null : c.map(this.last, 1)
    move(this.held, c)
    this.stamp(c)
    this.on.moved()
  }
  private forget(): void {
    this.dropped += this.log.length
    this.log = []
    this.base = this.taken = null
  }
  /** 사람이 처음 적은 줄에 붙일 것을 묻는다. 여러 줄이 한꺼번에 들어오면 하나만 붙인다 */
  private stamp(c: Change): void {
    if (c.back) return
    const wrote = c.came.filter((x) => x.text).flatMap((x) => c.after.rowsIn(x.from, x.to).filter((r) => r.text.trim() && Math.min(r.to, x.to) > Math.max(r.from, x.from)))
    if (!wrote.length) return
    // 옮기거나 모양만 바꾼 줄은 새로 적은 것이 아니다
    const old = c.gone.flatMap(([from, to]) => c.before.rowsIn(from, to).filter((r) => whole(r, from, to)))
    const [ids, texts] = [new Set(old.map((r) => c.before.block(r.from)?.id)), new Set(old.map((r) => r.text))]
    const fresh = wrote.filter((r) => !texts.has(r.text) && !ids.has(c.after.block(r.from)?.id ?? {}))
    const at = fresh.find((r) => !this.pinned(r)) ?? fresh[0]
    if (!at) return
    this.last = at.from
    const pin = this.on.wrote(!this.pinned(at))
    if (pin) this.add(pin, at.from)
  }
  private pinned = (r: Row): boolean => this.held.some((p) => p.group !== null && p.pos !== null && p.pos >= r.from && p.pos <= r.to)
  private add(p: Pin, pos: number | null): void {
    this.held = [...this.held.filter((x) => x.key !== p.key), { ...p, pos, text: '', id: null, off: 0 }].sort((a, b) => a.at - b.at)
  }
  pin(p: Pin): boolean {
    if (this.last === null) return false
    this.add(p, this.page.rowAt(this.last)?.from ?? this.last)
    this.on.moved()
    return true
  }

  // ── 저장된 본문과 맞추기 ──
  /** 본문을 통째로 바꿨다. 핀은 자리를 잃는다 */
  load(page: Page, saved: string): void {
    this.page = page
    this.forget()
    this.base = { text: saved, page, seen: this.seen }
    this.held = []
    this.last = null
    this.on.loaded()
  }
  /** 저장하려고 본문을 읽었다 */
  take(text: string): void {
    this.taken = { text, page: this.page, seen: this.seen }
  }
  /** 읽어 둔 본문이 저장되었다 */
  store(text: string): void {
    const { taken } = this
    this.taken = null
    if (taken?.text !== text) return
    this.base = taken
    this.log.splice(0, taken.seen - this.dropped)
    this.dropped = taken.seen
    this.on.saved(this.linesAt(taken))
  }
  /** 저장된 본문에서의 줄. 그 뒤에 고친 것은 되짚지 않고, 그때의 자리를 함께 옮겨 와 견준다 */
  private linesAt(shot: Shot): Lines {
    const at = new Map<string, number | null>()
    if (shot.seen === this.seen) for (const [key, pos] of this.shown()) at.set(key, pos === null ? null : shot.page.lineOf(pos))
    else for (const [key, line] of this.behind(shot)) at.set(key, line)
    return { body: digest(shot.text), at }
  }
  /** 저장하는 사이에 더 고쳤다. 저장한 본문의 줄마다 지금 자리를 구해, 핀이 어느 줄에서 왔는지 찾는다 */
  private behind(shot: Shot): [string, number | null][] {
    const rows = shot.page.rowsIn(0, Number.MAX_SAFE_INTEGER)
    const trail: Held[] = rows.map((r, i) => ({ key: String(i), group: null, at: i, pos: r.from, text: '', id: null, off: 0 }))
    for (const c of this.after(shot)) move(trail, c)
    const from = new Map<number, number>()
    for (const t of trail) {
      const row = t.pos === null ? null : this.page.rowAt(t.pos)
      if (row && !from.has(row.from)) from.set(row.from, rows[Number(t.key)]!.from)
    }
    return this.shown().map(([key, pos]) => {
      const was = pos === null ? undefined : from.get(pos)
      return [key, was === undefined ? null : shot.page.lineOf(was)]
    })
  }
  private after = (shot: Shot): readonly Change[] => this.log.slice(shot.seen - this.dropped)
  now(): Lines | null {
    return this.base?.seen === this.seen ? this.linesAt(this.base) : null
  }
  lay(body: number, pins: readonly Laid[]): boolean {
    const { base } = this
    if (!base || digest(base.text) !== body) return false
    const had = new Map(this.held.map((p) => [p.key, p]))
    const fresh: Held[] = []
    this.held = pins.map(({ line, ...p }): Held => {
      const old = had.get(p.key)
      if (old?.pos !== null && old !== undefined) return { ...old, ...p }
      const pos = line === null || line === undefined ? null : base.page.posOf(line)
      if (pos === null) return old ?? { ...p, pos: null, text: '', id: null, off: 0 }
      const made: Held = { ...p, pos, text: '', id: null, off: 0 }
      fresh.push(made)
      return made
    }).sort((a, b) => a.at - b.at)
    for (const c of this.after(base)) move(fresh, c)
    this.on.moved()
    return true
  }

  // ── 보이기 ──
  /** 핀마다의 자리. 같은 묶음이 한 줄에 모였으면 이른 것만 보인다 */
  shown(held: readonly Held[] = this.held): [string, number | null][] {
    const seats = new Set<string>()
    return held.map((p) => {
      const row = p.pos === null ? null : this.page.rowAt(p.pos)
      // 글이 없는 줄에는 보이지 않는다. 다시 적으면 돌아온다
      if (!row || (p.group !== null && !row.text.trim())) return [p.key, null]
      const seat = `${p.group} ${row.from}`
      if (p.group !== null && seats.has(seat)) return [p.key, null]
      seats.add(seat)
      return [p.key, row.from]
    })
  }
  /** 자리가 있는 핀. 앞에서부터 */
  sorted(): Held[] {
    return this.held.filter((p) => p.pos !== null).sort((a, b) => a.pos! - b.pos! || a.at - b.at)
  }
  rowAt = (pos: number): Row | null => this.page.rowAt(pos)
  get lastRow(): number | null {
    return this.last === null ? null : (this.page.rowAt(this.last)?.from ?? null)
  }
  rowOf(key: string): Row | null {
    const pos = this.held.find((p) => p.key === key)?.pos ?? null
    return pos === null ? null : this.page.rowAt(pos)
  }
}

const whole = (r: Row, from: number, to: number): boolean => from <= r.from && to >= r.to
/** 줄 전체와 그 앞이나 뒤의 경계까지 지웠다. 줄의 글만 고쳐 쓴 것은 지운 것이 아니다 */
const within = (r: Row | null, gone: Change['gone']): boolean => !!r && gone.some(([from, to]) => whole(r, from, to) && r.to > r.from && (from < r.from || to > r.to))

/** 잇닿은 곳을 하나로 모은다. 되돌리기 한 번이 글과 줄의 경계를 따로 지우기도 한다 */
function joined(gone: Change['gone']): Change['gone'] {
  const out: [number, number][] = []
  for (const [from, to] of [...gone].sort((a, b) => a[0] - b[0])) {
    const last = out.at(-1)
    if (last && from <= last[1]) last[1] = Math.max(last[1], to)
    else out.push([from, to])
  }
  return out
}
/** 글이 없는 줄의 경계를 지워 이웃 줄에 합쳤거나 줄이 통째로 없어졌다. 남은 글은 이 줄의 것이 아니다 */
function spent(r: Row | null, c: Change): boolean {
  if (!r || r.text.trim() || !c.gone.some(([from, to]) => whole(r, from, to) && (from < r.from || to > r.to))) return false
  const at = c.map(r.from, 1)
  const now = c.after.rowAt(at)
  // 모양을 바꾸면 경계를 지우고 그 자리에 새 경계를 넣는다. 그때는 같은 줄이다
  return !now || now.text.trim() !== '' || !c.came.some((x) => x.from <= at && x.to >= at)
}
/**
 * 비운 줄이 합쳐진 자리를 따라간다. 되돌려서 그 자리가 둘로 나뉘었으면 제 줄로 돌아간다.
 * 여러 줄이 한꺼번에 돌아왔거나 사람이 거기서 줄을 새로 나눴으면 어느 줄인지 알 수 없으므로 잊는다
 */
function reopen(p: Held, c: Change): void {
  const { at, after } = p.seam!
  const [near, far] = [c.map(at, -1), c.map(at, 1)]
  const rows = c.after.rowsIn(near, far)
  if (rows.length === 1) {
    p.seam = { at: near, after }
    return
  }
  p.seam = null
  if (c.back && rows.length === 2 && !c.gone.some(([from, to]) => from <= at && to >= at)) p.pos = rows[after ? 1 : 0]!.from
}

/** 바뀐 만큼 핀을 옮긴다. 지운 줄이 다른 곳에 그대로 나타났으면 따라간다 */
function move(held: readonly Held[], c: Change): void {
  /** 이번에 지운 줄. 값은 지운 줄들 가운데 몇째인지 볼 때 쓴다 */
  const cut = new Map<Held, number>()
  // 바뀐 줄만 한 번 본다. 핀마다 줄을 찾으면 긴 목록에서 느리다
  const touched = c.came.flatMap((r) => c.after.rowsIn(r.from, r.to))
  for (const p of held) {
    const { pos } = p
    if (pos === null) {
      if (p.seam) reopen(p, c)
      continue
    }
    const row = c.gone.some(([from, to]) => from <= pos && to >= pos) ? c.before.rowAt(pos) : null
    const empty = spent(row, c)
    if (!empty && !within(row, c.gone) && !swapped(pos, row, c)) {
      p.pos = kept(pos, c, touched)
      continue
    }
    const block = c.before.block(row!.from)
    Object.assign(p, { pos: null, text: row!.text, id: block?.id ?? null, off: row!.from - (block?.at ?? 0), seam: empty ? seamOf(row!, c) : null })
    cut.set(p, row!.from)
  }
  if (!c.came.length || !held.some((p) => p.pos === null && (p.id || p.text.trim()))) return
  const rows = distinct(touched)
  for (const r of rows) {
    const block = c.after.block(r.from)
    if (block) for (const p of held) if (p.pos === null && p.id === block.id && p.off === r.from - block.at) p.pos = r.from
  }
  const olds = distinct(c.gone.flatMap(([from, to]) => c.before.rowsIn(from, to)))
  for (const [text, twins] of Map.groupBy(rows, (r) => r.text)) {
    const lost = text.trim() ? held.filter((p) => p.pos === null && p.text === text) : []
    if (!lost.length) continue
    // 같은 글이 여럿이어도 한 번에 옮긴 것이면 순서로 안다
    const was = olds.filter((r) => r.text === text).map((r) => r.from)
    if (was.length === twins.length) for (const p of lost) if (cut.has(p)) p.pos = twins[was.indexOf(cut.get(p)!)]?.from ?? null
    // 전에 지운 줄이면 본문에 하나뿐인 글일 때만 붙인다. 되풀이되는 글이면 어느 줄이었는지 알 수 없다
    const left = lost.filter((p) => p.pos === null)
    if (!left.length || c.after.count(text) !== 1) continue
    for (const g of Map.groupBy(left, (p) => p.group ?? p.key).values()) if (g.length === 1) g[0]!.pos = twins[0]!.from
  }
}
/** 줄의 앞머리나 글 전부를 지우고 그 자리에 여러 줄을 넣었다. 어느 줄이 원래의 줄이라고 할 수 없다 */
const swapped = (pos: number, row: Row | null, c: Change): boolean => c.gone.some(([from, to]) => {
  const all = !!row && row.to > row.from && from === row.from && to === row.to
  if (!all && (from >= pos || to <= pos)) return false
  const [a, b] = [c.after.rowAt(c.map(from, -1)), c.after.rowAt(c.map(all ? to : pos, 1))]
  return !a || !b || a.from !== b.from
})
/**
 * 줄의 맨 앞에 글을 넣으면 핀은 맨 앞에 남고, 맨 앞에서 줄을 나누면 글을 따라간다.
 * 합친 줄에서는 글 가운데에 두어, 다시 나뉘면 제 줄로 돌아간다. 이번에 새로 생긴 줄이면 맨 앞으로 옮긴다
 */
function kept(pos: number, c: Change, touched: readonly Row[]): number {
  const [to, near] = [c.map(pos, 1), c.map(pos, -1)]
  // 글이 없는 줄에 여러 줄이 들어오면 첫 줄에 남는다
  if (to !== near && !c.before.rowAt(pos)?.text.trim()) return near
  const from = touched.find((r) => to >= r.from && to <= r.to)?.from
  if (from === undefined || from === to) return to
  return from === near || c.came.some((x) => x.from < from && x.to >= from) ? from : to
}
/** 앞뒤 가운데 한쪽하고만 합쳤을 때의 자리. 줄이 통째로 없어졌으면 돌아온 블록으로 알아본다 */
function seamOf(r: Row, c: Change): Held['seam'] {
  const [from, to] = c.gone.find((x) => whole(r, ...x))!
  return from < r.from && to > r.to ? null : { at: c.map(r.from, -1), after: from < r.from }
}
const distinct = (rows: readonly Row[]): Row[] => [...new Map(rows.map((r) => [r.from, r])).values()].sort((a, b) => a.from - b.from)
