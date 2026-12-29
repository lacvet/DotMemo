/** 여러 기록에서 찾아 바꾼다. 바꾸는 자리 말고는 본문을 한 글자도 건드리지 않는다. */
import { showTitle } from '../../shared/day-title'
import { listed, sentences, tr, trLater } from '../../shared/i18n'
import { createHash } from 'node:crypto'
import { setImmediate } from 'node:timers/promises'
import type { ReplaceEntry, ReplacePart, ReplacePreview, ReplaceQuery, ReplaceResult, ReplaceUndo } from '../../shared/types'
import type { Core } from '../core'
import { chunk, likeEscape, qs, type Row, type Sqlite } from '../db/sqlite'
import { countWords } from '../../shared/text'
import { blockId, parseBlocks } from './blocks'
import { titleDate } from '../../shared/day-title'
import { applyEdits, dayForms, type Edit, journalDay, linkEdits, renameMap, sharpTitles, WIKI } from './links'
import { eachLine } from '../../shared/task-scan'
import { parseTasks, syncTasks, taskText } from './tasks'
import { followVoices } from './voice'

const MAX_FIND = 1000
type Range = readonly [start: number, end: number]

// ── 찾을 말 ──
export interface Rule {
  re: RegExp
  to: string
  /** SQL에서 후보를 좁히는 조건. 맞는 글이면 반드시 통과한다 */
  like: string
  hangul: boolean
}
/** 풀어쓴 한글(NFD)만 모은다. 다른 글자는 정규화하지 않는다 */
const compose = (s: string): string => s.replace(/[\u1100-\u1112][\u1161-\u1175][\u11a8-\u11c2]?/g, (x) => x.normalize('NFC'))
const isSyllable = (c: string): boolean => c >= '가' && c <= '힣'

export function compileRule(q: ReplaceQuery): Rule | null {
  const find = compose(q.find)
  if (!find) return null
  if (find.length > MAX_FIND) throw new Error(tr('찾을 말은 {n}자까지 쓸 수 있습니다.', { n: MAX_FIND }))
  let src = ''
  let like = ''
  for (const c of find) {
    if (isSyllable(c)) {
      const parts = c.normalize('NFD')
      // 풀어쓴 '각'의 앞부분을 '가'로 잘못 찾지 않게 받침이 이어지는지 본다
      src += `(?:${c}|${parts})${parts.length === 2 ? '(?![\\u11a8-\\u11ff])' : ''}`
    } else src += c.replace(/[.*+?^${}()|[\]\\]/, '\\$&')
    // LIKE는 영문자의 대소문자만 같게 본다
    like += !q.matchCase && c > '\x7f' && (c.toLowerCase() !== c || c.toUpperCase() !== c) ? '_' : likeEscape(c)
  }
  if (q.wholeWord) src = `(?<![\\p{L}\\p{N}_])${src}(?![\\p{L}\\p{N}_])`
  return { re: new RegExp(src, q.matchCase ? 'gu' : 'giu'), to: q.replace, like: `%${like}%`, hangul: [...find].some(isSyllable) }
}

// ── 그대로 두는 자리 ──
const BLOCK_ID = /\(\([0-9a-f]{6}\)\)|(?<=^|[ \t])\^[A-Za-z0-9-]+(?=[ \t]*$)/gm
const HTML_REF = /\b(?:src|href)[ \t]*=[ \t]*(?:"[^"\n]*"|'[^'\n]*')/gi
const LINK_DEF = /^ {0,3}\[[^\]\n^][^\]\n]*\]:[ \t]*\S+/gm
/** 주소 뒤의 크기 표기, 제목, 닫는 괄호 */
const TAIL = /(?:[ \t]+=\d+x\d*)?(?:[ \t]+(?:"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|\((?:[^()\\\n]|\\.)*\)))?[ \t]*\)/y
const FILE_LIKE = /[\\/]|\.[A-Za-z0-9]{1,10}(?:#\S*|\s+=\d+x\d*)?$/
const ATTACHED = /(?:^|[\\/])attachments[\\/]|^<?[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}[\\/]|^snotion-file:/i

const lineStart = (s: string, i: number): number => (i > 0 ? s.lastIndexOf('\n', i - 1) + 1 : 0)
function lineEnd(s: string, i: number): number {
  const n = s.indexOf('\n', i)
  if (n < 0) return s.length
  return n > i && s[n - 1] === '\r' ? n - 1 : n
}
/** 괄호 짝이 맞는 채로 닫히는 자리들 */
function* closings(line: string): Generator<number> {
  for (let i = 0, depth = 0; i < line.length; i++) {
    if (line[i] === '(') depth++
    else if (line[i] === ')') {
      if (depth) depth--
      else yield i
    }
  }
}
/** `](` 바로 뒤에 적힌 주소의 자리. 링크로 볼 수 없으면 null */
function addressAt(text: string, open: number): Range | null {
  let from = open
  while (text[from] === ' ' || text[from] === '\t') from++
  const line = text.slice(from, lineEnd(text, from))
  if (line[0] === '<') {
    const e = line.indexOf('>')
    return e < 0 ? null : [from, from + e + 1]
  }
  // 구버전의 Windows 경로에는 빈칸과 괄호가 그대로 들어 있다
  if (/^(?:[A-Za-z]:[\\/]|\\\\)/.test(line)) {
    const ends = [...closings(line)]
    const e = ends.find((x) => FILE_LIKE.test(line.slice(line.slice(0, x).search(/[^\\/]*$/), x))) ?? ends[0]
    return e === undefined ? null : [from, from + e]
  }
  let e = 0
  for (let depth = 0; e < line.length && !/\s/.test(line[e]!); e++) {
    if (line[e] === '\\') e++
    else if (line[e] === '(') depth++
    else if (line[e] === ')' && depth-- === 0) break
  }
  TAIL.lastIndex = from + e
  if (TAIL.test(text)) return [from, from + e]
  // 빈칸이 든 파일 이름은 표준 문법으로는 링크가 아니지만 구버전은 링크로 읽는다
  const close = closings(line).next().value
  const address = close === undefined ? '' : line.slice(0, close).replace(/[ \t]+(?:"[^"]*"|'[^']*')[ \t]*$/, '')
  return FILE_LIKE.test(address) ? [from, from + address.length] : null
}
function codeRanges(text: string): Range[] {
  if (!text.includes('```') && !text.includes('~~~')) return []
  const plain = new Set<number>()
  eachLine(text, (_, i) => plain.add(i))
  const out: Range[] = []
  let at = 0
  text.split('\n').forEach((l, i) => {
    if (!plain.has(i)) out.push([at, at + l.length])
    at += l.length + 1
  })
  return out
}
/**
 * 바꾸면 안 되는 자리: 링크와 첨부의 주소, 블록 id, 다른 기록을 가리키는 [[제목]].
 * 코드 블록 안은 글로 보고, 그림과 첨부의 주소만 지킨다.
 */
export function protectedRanges(text: string, isTitle: (target: string) => boolean): Range[] {
  const code = codeRanges(text)
  const inCode = (i: number): boolean => code.some(([a, b]) => i >= a && i < b)
  const out: Range[] = []
  const each = (re: RegExp, add: (m: RegExpMatchArray) => Range | null): void => {
    for (const m of text.matchAll(re)) {
      const r = inCode(m.index!) ? null : add(m)
      if (r) out.push(r)
    }
  }
  const whole = (m: RegExpMatchArray): Range => [m.index!, m.index! + m[0].length]
  for (let i = text.indexOf(']('); i >= 0; i = text.indexOf('](', i + 2)) {
    const r = addressAt(text, i + 2)
    if (r && (!inCode(i) || /!\[[^\]]*$/.test(text.slice(lineStart(text, i), i)) || ATTACHED.test(text.slice(...r)))) out.push(r)
  }
  if (text.includes('((') || text.includes('^')) each(BLOCK_ID, whole)
  if (text.includes('<')) each(HTML_REF, whole)
  if (text.includes(']:')) each(LINK_DEF, (m) => [m.index! + m[0].lastIndexOf(']:') + 2, m.index! + m[0].length])
  if (text.includes('[[')) each(WIKI, (m) => {
    const target = m[1]!.split('|')[0]!
    return isTitle(target) ? [m.index! + 2, m.index! + 2 + target.length] : null
  })
  return out.sort((a, b) => a[0] - b[0])
}

// ── 찾기와 바꾸기 ──
export interface Found {
  spots: Range[]
  /** 찾았지만 그대로 두는 곳 */
  kept: number
}
export function findSpots(text: string, rule: Rule, isTitle: (target: string) => boolean): Found {
  const out: Found = { spots: [], kept: 0 }
  let guard: Range[] | null = null
  let g = 0
  rule.re.lastIndex = 0
  for (let m = rule.re.exec(text); m; m = rule.re.exec(text)) {
    const start = m.index
    const end = start + m[0].length
    if (m[0] === rule.to) continue
    guard ??= protectedRanges(text, isTitle)
    while (g < guard.length && guard[g]![1] <= start) g++
    if (g < guard.length && guard[g]![0] < end) out.kept++
    else out.spots.push([start, end])
  }
  return out
}
/** 제목이 빈칸만 남으면 바꾸지 않는다. 제목은 버전으로 남지 않아 나중에 되찾을 수 없다 */
function findInTitle(title: string, rule: Rule): Found {
  const r: Found = { spots: [], kept: 0 }
  rule.re.lastIndex = 0
  for (let m = rule.re.exec(title); m; m = rule.re.exec(title)) if (m[0] !== rule.to) r.spots.push([m.index, m.index + m[0].length])
  return r.spots.length && !replaceSpots(title, r.spots, rule.to).trim() ? { spots: [], kept: r.spots.length } : r
}
export function replaceSpots(text: string, spots: readonly Range[], to: string): string {
  let out = ''
  let at = 0
  for (const [a, b] of spots) {
    out += text.slice(at, a) + to
    at = b
  }
  return out + text.slice(at)
}
const LEFT = 24
const WIDTH = 140
const MAX_LINES = 3
/** 바뀔 곳의 앞뒤 문맥. 가까이 있는 곳은 한 줄에 함께 보여 준다 */
export function contextLines(text: string, spots: readonly Range[], max = MAX_LINES): ReplacePart[][] {
  const out: ReplacePart[][] = []
  for (let i = 0; i < spots.length && out.length < max; ) {
    const [start, stop] = spots[i]!
    const from = lineStart(text, start)
    let at = Math.max(from, start - LEFT)
    const eol = lineEnd(text, stop)
    let end = Math.min(eol, Math.max(stop, start + WIDTH))
    // 이모지처럼 두 칸을 쓰는 글자를 자르지 않는다
    if (/[\udc00-\udfff]/.test(text[at] ?? '')) at++
    if (end < eol && /[\udc00-\udfff]/.test(text[end] ?? '')) end++
    const parts: ReplacePart[] = []
    const push = (t: string): void => { if (t) parts.push({ text: t }) }
    for (let first = true; i < spots.length && spots[i]![1] <= end; i++, first = false) {
      const [a, b] = spots[i]!
      push(first ? (at > from ? '…' : '') + (at > from ? text.slice(at, a) : text.slice(at, a).trimStart()) : text.slice(at, a))
      parts.push({ text: text.slice(a, b), hit: true })
      at = b
    }
    push(text.slice(at, end) + (end < eol ? '…' : ''))
    out.push(parts)
  }
  return out
}

// ── 데이터 ──
/** 지금 있는 기록의 제목인지. 필요할 때 한 번만 읽는다 */
function titleCheck(core: Core): (target: string) => boolean {
  let titles: Set<string> | null = null
  return (target) => {
    titles ??= new Set(core.db.all('SELECT title FROM entries WHERE deleted_at IS NULL').map((r) => String(r['title']).trim().toLowerCase()))
    const t = target.trim().toLowerCase()
    return !!t && (titles.has(t) || titles.has(t.split('#')[0]!.trim()))
  }
}
const SLICE = 500

/** 바꿀 곳을 모두 센다. 앞의 limit개 기록만 문맥을 붙인다. 조금씩 읽어 다른 요청이 밀리지 않게 한다 */
export async function previewReplace(core: Core, q: ReplaceQuery, limit = 50): Promise<ReplacePreview> {
  const out: ReplacePreview = { counts: [], entries: [], places: 0, locked: 0, trashed: 0, kept: 0, blank: 0 }
  const rule = compileRule(q)
  if (!rule) return out
  const isTitle = titleCheck(core)
  const match = (col: string): string => `${col} LIKE ? ESCAPE '\\'${rule.hangul ? ` OR instr(CAST(${col} AS BLOB), x'E184') > 0` : ''}` // E1 84 = 풀어쓴 첫소리
  const sql = `SELECT id, title, content, entry_date, updated_at, is_locked, deleted_at FROM entries
    WHERE rowid > ? AND rowid <= ?${q.projectId ? ' AND project_id = ?' : ''} AND (${match('content')}${q.titles ? ` OR ${match('title')}` : ''})`
  const range = core.db.get('SELECT MIN(rowid) AS a, MAX(rowid) AS b FROM entries')!
  const hits: { id: string; n: number; date: string; updated: string }[] = []
  for (let at = (range['a'] ?? 0) - 1; at < (range['b'] ?? -1); at += SLICE) {
    for (const r of core.db.all(sql, [at, at + SLICE, ...(q.projectId ? [q.projectId] : []), rule.like, ...(q.titles ? [rule.like] : [])])) {
      const body = findSpots(r.content, rule, isTitle)
      const title = q.titles ? findInTitle(r.title, rule) : null
      const n = body.spots.length + (title?.spots.length ?? 0)
      if (r.deleted_at) out.trashed += +(n > 0)
      else if (r.is_locked) out.locked += +(n > 0)
      else {
        out.kept += body.kept
        out.blank += +!!title?.kept
        out.places += n
        if (n) hits.push({ id: r.id, n, date: r.entry_date, updated: r.updated_at })
      }
    }
    await setImmediate()
  }
  hits.sort((a, b) => (a.date === b.date ? (a.updated < b.updated ? 1 : -1) : a.date < b.date ? 1 : -1))
  out.counts = hits.map((h) => [h.id, h.n])
  const shown = new Map<string, ReplaceEntry>()
  for (const ids of chunk(hits.slice(0, limit).map((h) => h.id)))
    for (const r of core.db.all(
      `SELECT e.id, e.title, e.icon, e.entry_date, e.is_archived, e.content, p.name AS project FROM entries e LEFT JOIN projects p ON p.id = e.project_id WHERE e.id IN (${qs(ids.length)})`, ids)) {
      const title = q.titles ? findInTitle(r.title, rule).spots : []
      shown.set(r.id, {
        id: r.id, title: r.title, icon: r.icon || null, entryDate: String(r.entry_date).slice(0, 10), projectName: r.project ?? null, isArchived: !!r.is_archived,
        titleParts: contextLines(r.title, title, 1)[0] ?? null, lines: contextLines(r.content, findSpots(r.content, rule, isTitle).spots)
      })
    }
  out.entries = hits.slice(0, limit).flatMap((h) => shown.get(h.id) ?? [])
  return out
}

const hash = (s: string): string => createHash('sha256').update(s).digest('base64')
const read = (core: Core, id: string): Row | undefined => core.db.get('SELECT id, title, content, project_id, is_locked, deleted_at FROM entries WHERE id = ?', [id])

// ── 문단 링크 ──
const REF = /(?<!\\)\(\(([a-f0-9]{6})\)\)/g
/** 한 문단 안의 인라인 코드 */
const CODE = /(?<!`)(`+)(?!`)(?:(?!\n[ \t]*\r?\n)[\s\S])*?(?<!`)\1(?!`)/g
/** 본문의 ((문단 링크)). 코드 안의 글자는 링크가 아니다 */
export function refsIn(content: string): { from: number; to: number; id: string }[] {
  if (!content.includes('((')) return []
  let plain = content
  for (const [a, b] of codeRanges(content)) plain = plain.slice(0, a) + ' '.repeat(b - a) + plain.slice(b)
  if (plain.includes('`')) plain = plain.replace(CODE, (x) => ' '.repeat(x.length))
  return [...plain.matchAll(REF)].map((m) => ({ from: m.index + 2, to: m.index + 8, id: m[1]! }))
}
const resolves = (core: Core, id: string): boolean => !!core.db.get('SELECT 1 AS x FROM blocks b JOIN entries e ON e.id = b.entry_id AND e.deleted_at IS NULL WHERE b.block_id = ?', [id])

// ── 나누어 쓰기 ──
type Item = ReplaceUndo['items'][number]
type Block = ReturnType<typeof parseBlocks>[number]
type Undo = Pick<ReplaceUndo, 'items' | 'linked' | 'blocks'>
/** 한 걸음마다 진행률(0~100)을 내놓고 멈춘다. 멈춘 사이에 다른 요청을 받는다 */
type Steps<R> = Generator<number, R>
const SLICE_MS = 20
const MAX_ROUNDS = 100
const JOURNAL = 'v5_replace_undo_'
/** 끝내지 못한 바꾸기를 되돌린 결과. 바꾸기 창에 보인다 */
export const NOTE_KEY = 'v5_replace_note'

/** 되돌릴 정보. 바꾼 것과 같은 트랜잭션에 적고 다 끝나면 지운다. 남아 있으면 도중에 멈춘 것이다 */
const journal = {
  add(core: Core, u: Undo): void {
    const n = core.db.get(`SELECT COUNT(*) AS n FROM app_settings WHERE key GLOB '${JOURNAL}*'`)!['n'] as number
    core.db.run('INSERT INTO app_settings (key, value) VALUES (?,?)', [JOURNAL + String(n).padStart(6, '0'), JSON.stringify(u)])
  },
  read(core: Core): Undo | null {
    const rows = core.db.all(`SELECT value FROM app_settings WHERE key GLOB '${JOURNAL}*' ORDER BY key`).map((r) => JSON.parse(r['value']) as Undo)
    if (!rows.length) return null
    // 한 기록을 두 번 고쳤으면 나중 것이 맞다
    return { linked: rows.some((r) => r.linked), items: [...new Map(rows.flatMap((r) => r.items).map((i) => [i.id, i])).values()], blocks: rows.flatMap((r) => r.blocks ?? []) }
  },
  clear: (core: Core): number => core.db.run(`DELETE FROM app_settings WHERE key GLOB '${JOURNAL}*'`)
}

/** 여러 기록의 제목과 본문을 조금씩 고친다. 기록마다 지금 본문을 다시 읽으므로 그사이 고친 글을 덮지 않는다 */
class Writer {
  private readonly db: Sqlite
  readonly items = new Map<string, Item>()
  /** 고친 문단의 옛 id → 새 id. 링크가 있는 것만 */
  readonly blocks: [from: string, to: string][] = []
  /** 아직 링크를 고치지 않은 것 */
  private moved = new Map<string, string>()
  /** 문단이 없어져 따라갈 수 없는 id */
  private readonly gone = new Set<string>()
  /** 문단 id → 그 문단을 가리키는 기록 */
  private readonly refs = new Map<string, Set<string>>()
  /** 문단 id → 같은 문단이 있지만 다른 기록에 양보한 기록 */
  private readonly waiting = new Map<string, string[]>()
  readonly linked = new Set<string>()
  private unsaved: Undo
  private tasks: Map<string, Row[]> | null = null

  /** log면 버전과 되돌릴 정보를 남긴다. linked는 제목에 맞춰 링크도 고치는지 */
  constructor(private core: Core, private log: boolean, linked = false) {
    this.db = core.db
    this.unsaved = { linked, items: [], blocks: [] }
  }
  /** 조건에 맞는 기록의 id. 한 번에 읽는 양은 걸린 시간에 맞춘다 */
  *find(text: string, visit: (r: Row) => void): Steps<void> {
    const { a, b } = this.db.get('SELECT MIN(rowid) AS a, MAX(rowid) AS b FROM entries')!
    for (let at = (a ?? 0) - 1, size = 100; at < (b ?? -1); ) {
      this.check()
      const t = performance.now()
      this.db.all('SELECT id, content FROM entries WHERE rowid > ? AND rowid <= ? AND +deleted_at IS NULL AND content LIKE ?', [at, at + size, `%${text}%`]).forEach(visit)
      at += size
      const ms = performance.now() - t
      size = ms > SLICE_MS ? Math.max(10, size >> 1) : ms < SLICE_MS / 3 ? size * 2 : size
      yield 0
    }
  }
  *each<X>(list: readonly X[], visit: (x: X) => void): Steps<void> {
    for (let i = 0; i < list.length; ) {
      this.check()
      i = this.db.tx(() => {
        const end = performance.now() + SLICE_MS
        let k = i
        do visit(list[k++]!)
        while (k < list.length && performance.now() < end)
        if (this.log && this.unsaved.items.length) {
          journal.add(this.core, this.unsaved)
          this.unsaved = { linked: this.unsaved.linked, items: [], blocks: [] }
        }
        return k
      })
      yield i / list.length
    }
  }
  /** 복원이나 폴더 이동으로 DB가 바뀌었으면 더 쓰지 않는다 */
  private check(): void {
    if (this.core.db !== this.db) throw new Error(tr('그사이 데이터를 새로 열었습니다.'))
  }

  *readRefs(): Steps<void> {
    yield* this.find('((', (r) => { for (const x of refsIn(r['content'])) this.point(x.id, r['id']) })
  }
  private point(block: string, entry: string): void {
    const s = this.refs.get(block)
    if (s) s.add(entry)
    else this.refs.set(block, new Set([entry]))
  }

  /** e는 방금 읽은 행 */
  write(e: Row, title: string, content: string): void {
    const { core, db } = this
    const id = e['id'] as string
    const before = e['content'] as string
    const edited = content !== before
    if (this.log) {
      const had = this.items.get(id)
      // 우리가 고친 뒤 사용자가 또 고쳤으면 after를 그대로 둔다. 되돌릴 때 그 글을 덮지 않는다
      const ours = !had || (had.to === e['title'] && had.after === hash(before))
      const kept = edited && (!had?.snapshotId || !ours) ? core.snapshots.keep(id, before) : null
      const item: Item = { id, from: had?.from ?? e['title'], to: ours ? title : had.to, snapshotId: had?.snapshotId ?? kept, after: ours ? hash(content) : had.after }
      this.items.set(id, item)
      this.unsaved.items.push(item)
    }
    if (edited) db.run('UPDATE entries SET title = ?, content = ?, word_count = ? WHERE id = ?', [title, content, countWords(content), id])
    else db.run('UPDATE entries SET title = ? WHERE id = ?', [title, id])
    if (edited) {
      for (const r of refsIn(content)) this.point(r.id, id)
      this.moveTasks(id, before, content)
      this.moveBlocks(id, before, content)
      followVoices(db, id, before, content, 'replaced')
    }
    core.entries.summarize(id, content)
  }
  /** scheduled_tasks는 기록으로 찾는 색인이 없다. 기록마다 찾으면 기록 수의 제곱으로 느려져 한 번에 읽어 둔다 */
  private moveTasks(id: string, before: string, after: string): void {
    const a = parseTasks(before)
    const b = parseTasks(after)
    if (a.length === b.length && a.every((t, i) => t.saved === b[i]!.saved && t.due === b[i]!.due && t.done === b[i]!.done)) return
    this.tasks ??= Map.groupBy(this.db.all('SELECT id, entry_id, task_text, due_date FROM scheduled_tasks'), (r) => r['entry_id'] as string)
    const rows = this.tasks.get(id) ?? []
    const at = a.map((t) => rows.find((r) => taskText(r['task_text'] as string) === t.text && r['due_date'] === t.due))
    const steady = a.length === b.length && new Set(at).size === a.length && at.every((r, i) => {
      const t = b[i]!
      if (!r || !this.db.run('UPDATE scheduled_tasks SET task_text = ?, due_date = ?, is_done = ? WHERE id = ? AND entry_id = ?', [t.saved, t.due, +t.done, r['id'], id])) return false
      Object.assign(r, { task_text: t.saved, due_date: t.due })
      return true
    })
    if (!steady) syncTasks(this.db, id, after)
  }
  /** 달라진 문단만 다시 적는다. 문단의 id는 내용에서 계산하므로 글이 바뀌면 id도 바뀐다 */
  private moveBlocks(id: string, before: string, after: string): void {
    const { db } = this
    const a = parseBlocks(before)
    const b = parseBlocks(after)
    const steady = before.split('\n').length === after.split('\n').length
    const now = new Map(b.map((x) => [x.text, x.line]))
    const was = new Map(a.map((x) => [x.text, x.line]))
    const left: { x: Block; old: string }[] = []
    for (const x of a) {
      if (now.has(x.text)) continue
      const old = blockId(x.text)
      if (!db.run('DELETE FROM blocks WHERE block_id = ? AND entry_id = ?', [old, id])) continue
      // 같은 문단이 든 다른 기록이 있으면 링크는 그 기록으로 이어진다
      const heir = this.waiting.get(old)?.find((e) => e !== id && parseBlocks(read(this.core, e)?.['content'] ?? '').some((y) => blockId(y.text) === old && this.index(e, y, old)))
      if (!heir && this.refs.has(old)) left.push({ x, old })
    }
    for (const x of b) if (was.get(x.text) !== x.line) {
      const bid = blockId(x.text)
      if (!this.index(id, x, bid)) this.waiting.set(bid, [...(this.waiting.get(bid) ?? []), id])
    }
    for (const { x, old } of left) {
      const end = x.line + x.text.split('\n').length
      const next = steady ? b.find((y) => y.line < end && y.line + y.text.split('\n').length > x.line) : a.length === b.length ? b[a.indexOf(x)] : undefined
      const to = next && blockId(next.text)
      // id는 6자리라 다른 글과 겹칠 수 있다. 엉뚱한 문단을 가리키느니 그대로 둔다
      if (to && db.get('SELECT content_preview AS t FROM blocks WHERE block_id = ?', [to])?.['t'] === next.text.slice(0, 200)) {
        this.moved.set(old, to)
        this.blocks.push([old, to])
        this.unsaved.blocks!.push([old, to])
      } else this.gone.add(old)
    }
  }
  /** 같은 문단이 든 다른 기록이 이미 적혀 있으면 그대로 두고 false. 빼앗으면 되돌릴 때 그 링크가 끊긴다 */
  private index(id: string, x: Block, bid: string): boolean {
    return !!this.db.run(`INSERT INTO blocks (entry_id, block_id, line_start, content_preview) VALUES (?,?,?,?)
      ON CONFLICT(block_id) DO UPDATE SET entry_id = excluded.entry_id, line_start = excluded.line_start, content_preview = excluded.content_preview
      WHERE entry_id = excluded.entry_id OR NOT EXISTS (SELECT 1 FROM entries e WHERE e.id = blocks.entry_id AND e.deleted_at IS NULL)`, [id, bid, x.line, x.text.slice(0, 200)])
  }

  /** 바뀐 제목을 가리키는 링크를 고친다 */
  *relink(to: ReadonlyMap<string, string>, sharp: ReadonlySet<string>, only: (id: string) => boolean): Steps<void> {
    if (!to.size) return
    const ids: string[] = []
    yield* this.find('[[', (r) => { if (only(r['id']) && linkEdits(r['content'], to, sharp).length) ids.push(r['id']) })
    yield* this.edit(ids, (content) => linkEdits(content, to, sharp))
  }
  /** 달라진 문단을 가리키는 링크를 고친다. 링크를 고친 문단도 id가 바뀌므로 더 바뀌는 것이 없을 때까지 따라간다 */
  *follow(extra: ReadonlyMap<string, string> = new Map()): Steps<void> {
    for (const [a, b] of extra) this.moved.set(a, b)
    for (let i = 0; this.moved.size && i < MAX_ROUNDS; i++) {
      const to = this.moved
      this.moved = new Map()
      const ids = new Set<string>()
      for (const [a, b] of to) for (const id of this.refs.get(a) ?? []) {
        ids.add(id)
        this.point(b, id)
      }
      yield* this.edit([...ids], (content) => refsIn(content).flatMap((r) => (to.has(r.id) ? [{ from: r.from, to: r.to, text: to.get(r.id)! }] : [])))
    }
  }
  private *edit(ids: readonly string[], edits: (content: string) => Edit[]): Steps<void> {
    yield* this.each(ids, (id) => {
      const e = read(this.core, id)
      const list = e && !e['deleted_at'] ? edits(e['content']) : []
      if (!list.length) return
      this.linked.add(id)
      this.write(e!, e!['title'], applyEdits(e!['content'], list))
    })
  }
  /** 지금 이 문단을 가리키는 링크의 수 */
  private uses(block: string): number {
    return [...(this.refs.get(block) ?? [])].filter((e) => {
      const r = read(this.core, e)
      return r && !r['deleted_at'] && refsIn(r['content']).some((x) => x.id === block)
    }).length
  }
  /** 이번에 끊긴 문단 링크의 수 */
  broken(): number {
    return [...new Set([...this.gone, ...this.moved.keys()])].filter((id) => !resolves(this.core, id)).reduce((n, id) => n + this.uses(id), 0)
  }
  /** 끊긴 링크마다, 옛 id에서 새 id로 따라가 지금 있는 문단을 찾는다 */
  survivors(moves: readonly (readonly [string, string])[]): Map<string, string> {
    const next = new Map([...moves, ...this.blocks])
    const out = new Map<string, string>()
    for (const id of next.keys()) {
      let to = resolves(this.core, id) || !this.uses(id) ? undefined : next.get(id)
      for (let i = 0; to && i < MAX_ROUNDS && !resolves(this.core, to); i++) to = next.get(to)
      if (to && resolves(this.core, to)) out.set(id, to)
    }
    return out
  }
}

/** 제목이 바뀐 기록을 가리키던 링크. 옛 제목을 쓰는 다른 기록이 남아 있으면 그 기록의 링크일 수 있어 건드리지 않는다 */
function targets(core: Core, renamed: readonly { id: string; from: string; to: string }[]): Map<string, string> {
  if (!renamed.length) return new Map()
  const moved = new Set(renamed.map((r) => r.id))
  const rows = core.db.all<{ id: string; title: string; entry_date: string }>('SELECT id, title, entry_date FROM entries WHERE deleted_at IS NULL')
  const rest = rows.filter((r) => !moved.has(r.id))
  const others = new Set(rest.map((r) => String(r.title).trim().toLowerCase()))
  const mine = renamed.filter((r) => !others.has(r.from.trim().toLowerCase()))
  // 날짜를 다른 모양으로 적은 링크도 그 일지를 열었다. 그날의 일지가 남아 있으면 그쪽으로 이어지므로 그대로 둔다
  const dates = new Map(rows.filter((r) => moved.has(r.id)).map((r) => [r.id, r.entry_date]))
  const dated = mine.filter((r) => journalDay(r.from, dates.get(r.id)))
  const days = new Set(dated.length ? [...rest.map((r) => journalDay(r.title, r.entry_date)), ...renamed.map((r) => journalDay(r.to, dates.get(r.id)))] : [])
  const also = dated.filter((r) => !days.has(titleDate(r.from))).flatMap((r) => dayForms(r.from).filter((f) => !others.has(f)).map((f) => [f, r.to] as const))
  return renameMap([...also, ...mine.map((r) => [r.from, r.to] as const)])
}

function* applySteps(core: Core, q: ReplaceQuery, ids: string[]): Steps<ReplaceResult> {
  const rule = compileRule(q)
  if (!rule) throw new Error(tr('찾을 말을 입력하세요.'))
  yield* leftover(core)
  const isTitle = titleCheck(core)
  isTitle('') // 제목이 바뀌기 전에 읽어 둔다
  const picked = [...new Set(ids)]
  const usable = (e: Row | undefined): e is Row => !!e && !e['deleted_at'] && !e['is_locked'] && (!q.projectId || e['project_id'] === q.projectId)
  const names = new Map<string, { id: string; from: string; to: string; n: number }>()
  if (q.titles) for (const part of chunk(picked)) for (const e of core.db.all(`SELECT id, title, project_id, is_locked, deleted_at FROM entries WHERE id IN (${qs(part.length)})`, part)) {
    const { spots } = usable(e) ? findInTitle(e.title, rule) : { spots: [] }
    if (spots.length) names.set(e.id, { id: e.id, from: e.title, to: replaceSpots(e.title, spots, rule.to), n: spots.length })
  }
  const titles = core.settings.get('v5_update_links_on_rename') === 'false' ? new Map<string, string>() : targets(core, [...names.values()])
  const sharp = sharpTitles(core.db)
  const w = new Writer(core, true, titles.size > 0)
  yield 0
  yield* w.readRefs()

  let places = 0
  for (const done of w.each(picked, (id) => {
    const e = read(core, id)
    if (!usable(e)) return
    const spots = findSpots(e['content'], rule, isTitle).spots
    const name = names.get(id)?.from === e['title'] ? names.get(id) : undefined
    if (!spots.length && !name) return
    // 코드 블록 안에서는 [[제목]]의 글자도 바꾸므로 겹칠 수 있다
    const links = linkEdits(e['content'], titles, sharp).filter((l) => !spots.some(([a, b]) => a < l.to && b > l.from))
    if (links.length) w.linked.add(id)
    w.write(e, name?.to ?? e['title'], applyEdits(e['content'], [...spots.map(([from, to]) => ({ from, to, text: rule.to })), ...links].sort((a, b) => a.from - b.from)))
    places += spots.length + (name?.n ?? 0)
  })) yield done * 90
  if (!places) throw new Error(tr('고른 기록에서 바꿀 곳을 찾지 못했습니다. 창을 닫고 다시 찾아 주세요.'))
  const entries = w.items.size
  for (const _ of w.relink(titles, sharp, (id) => !w.items.has(id))) yield 92
  for (const _ of w.follow()) yield 96
  const broken = w.broken()
  core.db.tx(() => journal.clear(core))
  return { entries, places, links: w.linked.size, broken, skipped: picked.length - entries, undo: { linked: titles.size > 0, items: [...w.items.values()], blocks: w.blocks } }
}

/** 앞선 작업이 되돌리다가 멈췄으면 그것부터 끝낸다 */
function* leftover(core: Core): Steps<void> {
  const u = journal.read(core)
  if (u) yield* undoSteps(core, u)
}
/** 고치지 않은 기록만 되돌리고, 남긴 기록의 제목을 돌려준다. 이미 되돌린 기록은 지나간다 */
function* undoSteps(core: Core, undo: Undo): Steps<string[]> {
  if (!journal.read(core)) core.db.tx(() => { for (const items of chunk(undo.items)) journal.add(core, { ...undo, items }) })
  const w = new Writer(core, false)
  yield 0
  yield* w.readRefs()
  const kept: { id: string; from: string; to: string }[] = []
  const back: typeof kept = []
  for (const done of w.each(undo.items, (it) => {
    const now = read(core, it.id)
    if (!now) return
    const before = it.snapshotId ? core.db.get('SELECT content FROM snapshots WHERE id = ?', [it.snapshotId])?.['content'] : now['content']
    if (now['title'] === it.from && now['content'] === before) return
    if (before === undefined || now['title'] !== it.to || hash(now['content']) !== it.after) return void kept.push({ id: it.id, from: it.from, to: now['title'] })
    w.write(now, it.from, before)
    if (it.from !== it.to) back.push({ id: it.id, from: it.to, to: it.from })
  })) yield done * 90
  // 되돌린 기록과 남긴 기록이 섞이면 서로를 가리키는 링크를 지금 제목과 문단에 맞춘다
  if (undo.linked && kept.length) {
    const keptIds = new Set(kept.map((k) => k.id))
    const ours = new Set(undo.items.map((i) => i.id))
    const sharp = sharpTitles(core.db)
    for (const _ of w.relink(targets(core, back), sharp, (id) => keptIds.has(id))) yield 92
    for (const _ of w.relink(targets(core, kept.filter((k) => k.from !== k.to)), sharp, (id) => ours.has(id) && !keptIds.has(id))) yield 94
  }
  for (const _ of w.follow()) yield 96
  if (kept.length) for (let i = 0; i < MAX_ROUNDS; i++) {
    const to = w.survivors(undo.blocks ?? [])
    if (!to.size) break
    for (const _ of w.follow(to)) yield 98
  }
  core.db.tx(() => journal.clear(core))
  return kept.map((k) => read(core, k.id)?.['title'] ?? k.to)
}

const running = new WeakSet<Core>()
const BUSY = trLater('다른 바꾸기를 하는 중입니다. 끝난 뒤에 다시 하세요.')
async function drive<R>(core: Core, steps: Steps<R>, progress: (percent: number) => void = () => {}): Promise<R> {
  if (running.has(core)) throw new Error(tr(BUSY))
  running.add(core)
  try {
    for (;;) {
      const s = steps.next()
      if (s.done) return s.value
      progress(s.value)
      await setImmediate()
    }
  } finally {
    running.delete(core)
  }
}

/**
 * 고른 기록을 지금 본문에서 다시 찾아 바꾼다. 조금씩 나누어 저장해 그동안에도 앱을 쓸 수 있다.
 * 도중에 실패하면 바꾼 것을 되돌리고, 앱이 꺼지면 다음에 열 때 되돌린다. 되돌릴 때 쓸 본문은 버전으로 남긴다.
 */
export async function applyReplace(core: Core, q: ReplaceQuery, ids: string[], progress?: (percent: number) => void): Promise<ReplaceResult> {
  try {
    const r = await drive(core, applySteps(core, q, ids), progress)
    core.changed('entries', r.undo.items.map((i) => i.id))
    return r
  } catch (e) {
    if (running.has(core)) throw e
    throw await revert(core, e)
  }
}
/** 도중에 멈춘 바꾸기를 되돌리고, 사용자에게 보일 오류를 만든다 */
async function revert(core: Core, cause: unknown): Promise<unknown> {
  try {
    const u = journal.read(core)
    if (!u) return cause
    const kept = await drive(core, undoSteps(core, u))
    core.changed('entries', u.items.map((i) => i.id))
    const why = cause instanceof Error ? cause.message : String(cause)
    const names = listed(kept.slice(0, 3).map((t) => showTitle(t.trim()) || tr('제목 없음')))
    const left = kept.length && tr('그사이 고친 기록은 바뀐 채로 두었습니다: {names}.', { names: kept.length > 3 ? tr('{names} 외 {n}개', { names, n: kept.length - 3 }) : names })
    return new Error(sentences(tr('바꾸다가 문제가 생겨 바꾸기 전으로 되돌렸습니다.'), left, `(${why})`), { cause })
  } catch (e) {
    return new Error(tr('바꾸다가 문제가 생겼고, 이미 바꾼 기록을 모두 되돌리지 못했습니다. 앱을 다시 켜면 이어서 되돌립니다.'), { cause: e })
  }
}

/** 바꾼 뒤 고치지 않은 기록만 되돌린다. 되돌리지 못한 기록의 제목을 돌려준다 */
export async function undoReplace(core: Core, undo: ReplaceUndo, progress?: (percent: number) => void): Promise<string[]> {
  const steps = function* (): Steps<string[]> {
    yield* leftover(core)
    return yield* undoSteps(core, undo)
  }
  if (running.has(core)) throw new Error(tr(BUSY))
  try {
    return await drive(core, steps(), progress)
  } catch (e) {
    // 되돌릴 정보를 적기 전에 멈췄으면 바뀐 것이 없다. DB가 닫혔으면 알 수 없으므로 남았다고 본다
    let pending = true
    try { pending = !!journal.read(core) } catch {}
    if (!pending) throw e
    throw new Error(sentences(tr('되돌리다가 멈췄습니다. 앱을 다시 켜면 이어서 되돌립니다.'), `(${e instanceof Error ? e.message : String(e)})`), { cause: e })
  } finally {
    core.changed('entries', undo.items.map((i) => i.id))
  }
}

/** 앱이 꺼져 끝내지 못한 바꾸기를 되돌린다. DB를 연 직후, 화면이 기록을 읽기 전에 부른다 */
export function recoverReplace(core: Core): void {
  if (running.has(core)) return
  try {
    const u = journal.read(core)
    if (!u) return
    const steps = undoSteps(core, u)
    let s = steps.next()
    while (!s.done) s = steps.next()
    core.db.run('INSERT OR REPLACE INTO app_settings (key, value) VALUES (?,?)', [NOTE_KEY, JSON.stringify({ at: new Date().toISOString(), entries: u.items.length, kept: s.value })])
  } catch (e) {
    // 되돌릴 정보는 남아 있으므로 다음에 열 때 다시 한다. 이 때문에 앱이 열리지 않으면 안 된다
    console.error('[replace]', e)
  }
}
/** 한 줄 안의 `코드` */
const CODE_SPAN = /(?<!`)(`+)(?!`)[^\n]*?(?<!`)\1(?!`)/g
/** 그림의 설명까지. 설명에는 [1] 같은 묶음과 \\]가 들어갈 수 있다 */
const PICTURE_HEAD = /!\[(?:\\.|\[[^[\]\n]*\]|[^\]\\\n])*\]\(/g
/** 본문에 넣은 그림의 주소가 적힌 자리들. 코드 안의 것은 글이므로 뺀다 */
export function pictureSpots(text: string): Range[] {
  const code = [...codeRanges(text), ...[...text.matchAll(CODE_SPAN)].map((m): Range => [m.index, m.index + m[0].length])]
  return [...text.matchAll(PICTURE_HEAD)].flatMap((m) => {
    const r = code.some(([a, b]) => m.index >= a && m.index < b) ? null : addressAt(text, m.index + m[0].length)
    return r ? [r] : []
  })
}
