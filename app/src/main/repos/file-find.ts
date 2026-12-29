/**
 * 첨부 파일 속 글 찾기. 색인에서 낱말이 모두 든 파일을 추리고, snotion.db의 첨부와 기록 조건으로 거른 뒤, 원문에서 확인한다.
 * 지운 첨부와 그 사이 바뀐 파일은 결과를 낼 때마다 다시 확인하므로 색인이 늦어도 나오지 않는다
 */
import { fileKind, type FileHit, type FileKind, type FilePiece, type FilePlace } from '../../shared/file-search'
import { phrase } from '../../shared/grams'
import type * as T from '../../shared/types'
import { chunk, qs, type Sqlite } from '../db/sqlite'
import { withIndex } from './file-index'
import { partOf, placeKey, placesIn, type Spot, type Stored, type Term } from './file-parts'
import { type ParsedQuery, parseQuery } from './search'
import { entryWhere } from './search-where'

/** 보일 파일, 원문을 확인할 파일, 낱말마다 볼 조각의 수 */
const SHOWN = 50
const CHECKED = 200
const PER_TERM = 20_000
/** 파일 하나에서 낱말을 확인하려고 더 볼 조각, 자리를 세려고 풀 조각 */
const MORE = 5
const COUNTED = 20
const PLACES = 200

export interface Attachment { entryId: string; filePath: string }
/** 첨부가 지금 가리키는 파일. 없거나 첨부 폴더 밖이면 null */
export type Look = (a: Attachment) => { url: string | null; size: number; mtime: number } | null

interface Query { terms: Term[]; not: Term[] }

const letters = (text: string): number => [...text.replace(/[^\p{L}\p{N}]+/gu, '')].length

/** 파일에서 찾을 말. 찾지 않는 검색이면 null */
export function fileQuery(p: ParsedQuery, textMode: T.SearchQuery['textMode']): Query | null {
  // 제목을 고른 것은 기록의 제목이다
  if (textMode === 'title' || p.title.length) return null
  const exact = (t: string): boolean => p.exact.includes(t)
  const terms = [...new Set([...p.terms, ...p.body])].slice(0, 30)
  // 한 글자만으로는 너무 많이 걸린다
  if (!terms.some((t) => letters(t) > 1)) return null
  return { terms: terms.map((t) => ({ text: t, exact: exact(t) })), not: p.not.map((t) => ({ text: t, exact: true })) }
}

/** 파일마다 조각 → 그 조각에 든 낱말의 번호(비트) */
type Hits = Map<number, Map<number, number>>

function hitsOf(index: Sqlite, term: Term): [file: number, part: number][] {
  const match = phrase(term.text)
  if (!match) return []
  return index.all<{ file_id: number; id: number }>(
    'SELECT p.file_id, p.id FROM fts JOIN parts p ON p.id = fts.rowid WHERE fts MATCH ? ORDER BY fts.rowid DESC LIMIT ?', [match, PER_TERM]
  ).map((r) => [r.file_id, r.id])
}

/** 모든 낱말이 같은 파일 안에 있는 것. 글자나 숫자가 없는 말은 여기서 거르지 않고 원문에서 본다 */
function candidates(index: Sqlite, terms: readonly Term[]): Hits {
  let files: Hits | null = null
  for (const [i, term] of terms.entries()) {
    if (!phrase(term.text)) continue
    const next: Hits = new Map()
    for (const [file, part] of hitsOf(index, term)) {
      const before = files?.get(file)
      if (files && !before) continue
      const parts = next.get(file) ?? new Map<number, number>(before)
      next.set(file, parts.set(part, (parts.get(part) ?? 0) | (1 << i)))
    }
    files = next
    if (!files.size) break
  }
  return files ?? new Map()
}

interface Row {
  id: string; entry_id: string; file_name: string; file_path: string; title: string; icon: string | null; entry_date: string; updated_at: string
  project_id: string | null; project_name: string | null; is_archived: number; file: number
}

interface Meta { kind: FileKind; size: number; mtime: number; cut: number }

/** 후보 파일에 붙은 첨부 가운데 지우지 않았고 기록 조건에 맞는 것. pictures가 아니면 그림은 뺀다 */
export function liveRows(data: Sqlite, index: Sqlite, files: readonly number[], p: ParsedQuery, q: T.SearchQuery, pictures: boolean): Row[] {
  const links = new Map<string, number>()
  for (const some of chunk(files))
    for (const r of index.all<{ attachment_id: string; file_id: number }>(
      `SELECT l.attachment_id, l.file_id FROM links l JOIN files f ON f.id = l.file_id WHERE l.file_id IN (${qs(some.length)})${pictures ? '' : " AND f.kind != 'image'"}`, some))
      links.set(r.attachment_id, r.file_id)
  const entry = entryWhere(data, p, q)
  const found: Row[] = []
  for (const some of chunk([...links.keys()]))
    for (const r of data.all<Omit<Row, 'file'>>(
      `SELECT a.id, a.entry_id, a.file_name, a.file_path, e.title, e.icon, e.entry_date, e.updated_at, e.project_id, pr.name AS project_name, e.is_archived
       FROM attachments a JOIN entries e ON e.id = a.entry_id LEFT JOIN projects pr ON pr.id = e.project_id
       WHERE ${['e.deleted_at IS NULL', `a.id IN (${qs(some.length)})`, ...entry.where].join(' AND ')}`, [...some, ...entry.args]))
      found.push({ ...r, file: links.get(r.id)! })
  return found.sort((a, b) => b.entry_date.localeCompare(a.entry_date) || b.updated_at.localeCompare(a.updated_at) || a.file_name.localeCompare(b.file_name))
}

/** 원문에서 확인한 파일 */
interface Confirmed {
  at: FilePlace
  spaced: boolean
  /** 말이 든 조각. 낱말이 많이 든 것부터 */
  parts: number[]
}

function bits(n: number): number {
  let c = 0
  for (let x = n; x; x &= x - 1) c++
  return c
}

/** 낱말이 모두 원문에 적혀 있고 빼는 말이 없으면 대표 자리. 아니면 null. 확인에 꼭 필요한 조각만 푼다 */
function confirm(index: Sqlite, q: Query, parts: Map<number, number>, without: Map<number, number> | undefined): Confirmed | null {
  for (const id of [...(without?.keys() ?? [])].slice(0, COUNTED)) {
    const part = partOf(index, id)
    if (part && placesIn(part, q.not).found.size) return null
  }
  const ordered = [...parts].sort(([a, x], [b, y]) => bits(y) - bits(x) || a - b)
  const spots = new Map<number, { part: Stored; spot: Spot } | null>()
  const covered = new Set<number>()
  const literal = new Set<number>()
  const open = (id: number): void => {
    const part = partOf(index, id)
    const spot = part && placesIn(part, q.terms)
    spots.set(id, part && { part, spot: spot! })
    for (const n of spot?.found ?? []) covered.add(n)
    for (const n of spot?.literal ?? []) literal.add(n)
  }
  open(ordered[0]![0])
  // 이름 조각만 풀고 끝내면 본문에 있는 말도 '파일 이름'으로만 알린다
  const inBody = (): boolean => [...spots.values()].some((s) => s && s.part.place !== 'name' && s.spot.places.length > 0)
  for (let looked = 0; looked < MORE && (covered.size < q.terms.length || !inBody()); looked++) {
    const missing = q.terms.reduce((m, _, i) => (covered.has(i) ? m : m | (1 << i)), 0)
    const next = ordered.find(([id, mask]) => !spots.has(id) && mask & missing) ?? ordered.find(([id]) => !spots.has(id))
    if (!next) break
    open(next[0])
  }
  if (covered.size < q.terms.length) return null

  // 가장 많은 낱말이 글자 그대로 든 조각. 이름 조각은 본문에 없을 때만
  const score = (s: { part: Stored; spot: Spot }): number => (s.part.place === 'name' ? 0 : 1000) + s.spot.literal.size * 10 + s.spot.found.size
  const best = [...spots.values()].filter((s) => s !== null && s.spot.places.length > 0).map((s) => s!)
    .sort((a, b) => score(b) - score(a) || a.part.id - b.part.id)[0]!
  return { at: best.spot.places[0]!, spaced: literal.size < q.terms.length, parts: ordered.map(([id]) => id) }
}

/** 맞은 자리의 수. 시트는 맞은 줄마다라 조각을 풀어 세고(정해 둔 수까지), 그 밖에는 조각 하나가 한 곳이다 */
function countPlaces(index: Sqlite, q: Query, parts: readonly number[], rows: boolean): number {
  if (!rows) {
    let n = 0
    for (const some of chunk(parts)) n += index.get<{ n: number }>(`SELECT COUNT(*) AS n FROM parts WHERE id IN (${qs(some.length)}) AND place != 'name'`, [...some])!.n
    return Math.max(1, n)
  }
  const seen = new Set<string>()
  for (const id of parts.slice(0, COUNTED)) {
    const part = partOf(index, id)
    if (part && part.place !== 'name') for (const p of placesIn(part, q.terms).places) seen.add(placeKey(p))
  }
  return Math.max(1, seen.size + Math.max(0, parts.length - COUNTED))
}

const metaOf = (index: Sqlite, id: number): Meta | undefined => index.get<Meta>('SELECT kind, size, mtime, cut FROM files WHERE id = ?', [id])

/** pictures: 그림 속 글자도 찾는다. '문서만'이면 읽어 둔 그림이 있어도 빼고 찾는다 */
export function findFiles(data: Sqlite, indexDir: string, query: T.SearchQuery, look: Look, pictures = true): { hits: FileHit[]; total: number } {
  const none = { hits: [], total: 0 }
  const parsed = parseQuery(query.text ?? '')
  const q = fileQuery(parsed, query.textMode)
  if (!q) return none
  return withIndex(indexDir, (index) => {
    const files = candidates(index, q.terms)
    if (!files.size) return none
    const excluded: Hits = new Map()
    for (const term of q.not)
      for (const [file, part] of hitsOf(index, term))
        if (files.has(file)) excluded.set(file, (excluded.get(file) ?? new Map<number, number>()).set(part, 1))
    const found = liveRows(data, index, [...files.keys()], parsed, query, pictures)
    const confirmed = new Map<number, Confirmed | null>()
    const sure = found.slice(0, CHECKED).flatMap((row) => {
      let c = confirmed.get(row.file)
      if (c === undefined) confirmed.set(row.file, (c = confirm(index, q, files.get(row.file)!, excluded.get(row.file))))
      return c ? [{ row, c }] : []
    })
    // 글자 그대로 맞는 것이 먼저. 그 안에서는 새 기록부터(이미 그 차례다)
    sure.sort((a, b) => Number(a.c.spaced) - Number(b.c.spaced))
    const hits: FileHit[] = []
    let gone = 0
    for (const { row, c } of sure) {
      if (hits.length >= SHOWN) break
      const meta = metaOf(index, row.file)!
      const file = look({ entryId: row.entry_id, filePath: row.file_path })
      // 바꾼 지 얼마 안 되어 색인이 옛 글인 파일
      if (!file || file.size !== meta.size || file.mtime !== meta.mtime) { gone++; continue }
      hits.push({
        attachmentId: row.id, fileName: row.file_name, kind: fileKind(row.file_name) ?? meta.kind, url: file.url, entryId: row.entry_id,
        entryTitle: row.title, entryIcon: row.icon || null, entryDate: row.entry_date, projectId: row.project_id, projectName: row.project_name,
        isArchived: !!row.is_archived, cut: !!meta.cut, at: c.at, places: countPlaces(index, q, c.parts, meta.kind === 'xlsx' || meta.kind === 'cue')
      })
    }
    return { hits, total: sure.length - gone + Math.max(0, found.length - CHECKED) }
  }) ?? none
}

/** 지우지 않은 기록의 이 첨부가 색인의 그 파일을 그대로 가리키면 파일 번호 */
function alive(data: Sqlite, index: Sqlite, attachmentId: string, look: Look): number | null {
  const a = data.get<{ entry_id: string; file_path: string }>(
    'SELECT a.entry_id, a.file_path FROM attachments a JOIN entries e ON e.id = a.entry_id AND e.deleted_at IS NULL WHERE a.id = ?', [attachmentId])
  const link = a && index.get<{ file_id: number }>('SELECT file_id FROM links WHERE attachment_id = ?', [attachmentId])
  const meta = link && metaOf(index, link.file_id)
  const file = meta && look({ entryId: a!.entry_id, filePath: a!.file_path })
  return file && file.size === meta!.size && file.mtime === meta!.mtime ? link!.file_id : null
}

/** 파일 하나에서 맞은 자리 모두. 글의 차례다 */
export function filePlaces(data: Sqlite, indexDir: string, attachmentId: string, text: string, look: Look): FilePlace[] {
  const q = fileQuery(parseQuery(text), 'all')
  if (!q) return []
  return withIndex(indexDir, (index) => {
    const file = alive(data, index, attachmentId, look)
    if (file === null) return []
    const ids = new Set<number>()
    for (const term of q.terms) {
      const match = phrase(term.text)
      if (!match) continue
      for (const r of index.all<{ id: number }>('SELECT p.id FROM fts JOIN parts p ON p.id = fts.rowid WHERE fts MATCH ? AND p.file_id = ?', [match, file])) ids.add(r.id)
    }
    const places = new Map<string, FilePlace>()
    let named: FilePlace | null = null
    for (const id of [...ids].sort((a, b) => a - b)) {
      if (places.size >= PLACES) break
      const part = partOf(index, id)
      for (const p of part ? placesIn(part, q.terms).places : []) {
        if (p.place === 'name') named = p
        else if (!places.has(placeKey(p))) places.set(placeKey(p), p)
      }
    }
    if (places.size || !named) return [...places.values()].slice(0, PLACES)
    // 파일 이름에만 있으면 글의 첫 조각을 보인다
    const first = index.get<{ id: number }>("SELECT MIN(id) AS id FROM parts WHERE file_id = ? AND place != 'name'", [file])?.id
    return [{ ...named, part: first ?? named.part }]
  }) ?? []
}

/** 자리 하나의 글. 그 사이 다시 읽었거나 지웠으면 null */
export function filePiece(data: Sqlite, indexDir: string, id: number, look: Look): FilePiece | null {
  return withIndex(indexDir, (index) => {
    const part = partOf(index, id)
    if (!part) return null
    const links = index.all<{ attachment_id: string }>('SELECT attachment_id FROM links WHERE file_id = ?', [part.fileId])
    if (!links.some((l) => alive(data, index, l.attachment_id, look) !== null)) return null
    const after = index.get("SELECT 1 AS x FROM parts WHERE file_id = ? AND id > ? AND place != 'name' LIMIT 1", [part.fileId, id])
    return { text: part.text, rows: part.rows, boxes: part.boxes, last: !after }
  })
}
