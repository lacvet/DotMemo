/** 색인의 조각 하나를 풀어, 말이 적힌 자리와 발췌를 만든다 */
import { zstdDecompressSync } from 'node:zlib'
import type { FilePlace } from '../../shared/file-search'
import { locate, type Located } from '../../shared/grams'
import type { Sqlite } from '../db/sqlite'

export interface Stored {
  id: number
  fileId: number
  place: FilePlace['place']
  no: number | null
  name: string | null
  hidden: boolean
  text: string
  rows: number[] | null
  boxes: number[][] | null
}

export function partOf(index: Sqlite, id: number): Stored | null {
  const r = index.get<{ file_id: number; place: FilePlace['place']; no: number | null; name: string | null; hidden: number; body: Uint8Array }>(
    'SELECT file_id, place, no, name, hidden, body FROM parts WHERE id = ?', [id])
  if (!r) return null
  const body = JSON.parse(zstdDecompressSync(r.body).toString()) as { t: string; r?: number[]; b?: number[][] }
  return { id, fileId: r.file_id, place: r.place, no: r.no, name: r.name, hidden: !!r.hidden, text: body.t, rows: body.r ?? null, boxes: body.b ?? null }
}

/** 찾을 말과 띄어쓰기까지 그대로 찾을지 */
export interface Term { text: string; exact: boolean }

interface Match { term: number; found: Located }
function matches(text: string, terms: readonly Term[]): Match[] {
  return terms.flatMap((t, term) => {
    const found = locate(text, t.text, t.exact)
    return found ? [{ term, found }] : []
  })
}

/** 발췌는 한 줄이다. 말이 앞 12자 안에서 시작하게 자르고, 표의 칸 사이는 가운뎃점으로 보인다 */
const LEAD = 10
const LENGTH = 200
const oneLine = (s: string): string => s.replace(/\t+/g, ' · ').replace(/\s+/g, ' ')

function snippet(text: string, found: Located): string {
  const lineStart = text.lastIndexOf('\n', found.at) + 1
  const end = text.indexOf('\n', found.at + found.written.length)
  let from = found.at - lineStart > LEAD + 1 ? found.at - LEAD : lineStart
  // 두 칸짜리 글자의 가운데를 자르지 않는다
  if (/[\uDC00-\uDFFF]/.test(text[from] ?? '')) from--
  const cut = text.slice(from, Math.min(end < 0 ? text.length : end, from + LENGTH))
  // 앞뒤의 빈 칸은 가운뎃점이 되기 전에 뗀다
  return (from > lineStart ? '…' : '') + oneLine(cut.trim())
}

const place = (part: Stored, at: Match[], text: string, row: number | null): FilePlace => {
  // 발췌는 글 속에서 가장 먼저 나온 말에 맞춘다
  const first = at.reduce((a, b) => (b.found.at < a.found.at ? b : a))
  return {
    part: part.id, place: part.place, no: part.no, name: part.name, row, hidden: part.hidden, snippet: snippet(text, first.found),
    terms: [...new Set(at.map((m) => oneLine(m.found.written)))], spaced: at.every((m) => m.found.spaced)
  }
}

export interface Spot {
  places: FilePlace[]
  /** 찾은 말의 번호. 글자 그대로 찾은 것과 띄어쓰기만 다르게 찾은 것 */
  found: Set<number>
  literal: Set<number>
}

/** 조각 하나에서 말이 맞은 자리. 시트는 맞은 줄마다, 그 밖에는 조각에 하나다 */
export function placesIn(part: Stored, terms: readonly Term[]): Spot {
  const all = matches(part.text, terms)
  const found = new Set(all.map((m) => m.term))
  const literal = new Set(all.filter((m) => !m.found.spaced).map((m) => m.term))
  if (!all.length) return { places: [], found, literal }
  // 파일 이름에만 있는 것은 발췌가 없다. 이름이 이미 보인다
  if (part.place === 'name') return { places: [{ ...place(part, all, part.text, null), snippet: '' }], found, literal }
  if (!part.rows) return { places: [place(part, all, part.text, null)], found, literal }
  const lines = part.text.split('\n')
  const places = lines.flatMap((line, i) => {
    const here = matches(line, terms)
    return here.length ? [place(part, here, line, part.rows![i] ?? null)] : []
  })
  // 줄을 넘겨 맞은 것만 있으면 조각에 하나를 둔다
  return { places: places.length ? places : [place(part, all, part.text, null)], found, literal }
}

/** 겹치는 조각과 긴 쪽에서 같은 자리가 두 번 나오지 않게 한다. 자리가 없는 본문은 조각마다 둔다 */
export const placeKey = (p: FilePlace): string => (p.no === null && p.name === null && p.row === null ? `part:${p.part}` : `${p.place}:${p.no}:${p.name}:${p.row}`)
