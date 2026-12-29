/** 모은 것에서 창에 보일 목록을 만든다: 거르기, 찾기, 차례. 순수 함수 */
import { tr } from '../i18n'
import { monthDay } from '../i18n/dates'
import { addDays, localDate } from '../text'
import { CLIP_HEAD, type Clip, type ClipFilter, type ClipList, type ClipRow, SNIPPET } from '../tools/clips'

/** 비밀번호로 보여 메모리에만 있는 것 */
export interface HiddenClip { id: string; at: number; until: number; text: string }

/** 탭으로 나뉜 표의 칸. Excel은 줄바꿈이 든 칸을 따옴표로 감싼다. rows: 이만큼만 읽는다 */
export function cells(text: string, rows = Infinity): string[][] {
  const out: string[][] = []
  let row: string[] = []
  let i = 0
  while (i < text.length && out.length < rows) {
    let value: string | null = null
    if (text[i] === '"') {
      // 닫는 따옴표 뒤가 칸의 끝일 때만 감싼 칸이다
      const quoted = /"((?:[^"]|"")*)"(?=\t|\r?\n|$)/y
      quoted.lastIndex = i
      const m = quoted.exec(text)
      if (m) {
        value = m[1]!.replace(/""/g, '"')
        i = quoted.lastIndex
      }
    }
    if (value === null) {
      const plain = /[^\t\r\n]*/y
      plain.lastIndex = i
      value = plain.exec(text)![0]
      i = plain.lastIndex
    }
    row.push(value)
    if (text[i] === '\t') {
      i++
      if (i === text.length) row.push('')
      else continue
    }
    if (text[i] === '\r') i++
    if (text[i] === '\n') i++
    out.push(row)
    row = []
  }
  return out
}

/** 큰 표의 크기를 셀 때 읽는 줄 */
const COUNTED = 10_000
function size(text: string): { rows: number; cols: number } {
  const all = cells(text, COUNTED)
  return { rows: all.length, cols: all.reduce((n, r) => Math.max(n, r.length), 0) }
}

function rowOf(c: Clip): ClipRow {
  const row: ClipRow = { id: c.id, at: c.at, kind: c.kind, head: c.text.slice(0, CLIP_HEAD), length: c.text.length }
  if (c.pinned) row.pinned = true
  if (c.name) row.name = c.name
  if (c.masked) row.masked = true
  if (c.kind === 'table') row.table = size(c.text)
  if (c.picture) row.picture = { width: c.picture.width, height: c.picture.height }
  return row
}

/** '오늘', '어제', '12월 23일', '2026-12-23'처럼 날짜를 적었으면 그날인지 */
function dayTest(q: string, clips: readonly { at: number }[], now: number): ((at: number) => boolean) | null {
  const today = localDate(new Date(now))
  const words = new Map<string, string>([[tr('오늘'), today], [tr('어제'), addDays(today, -1)]])
  let day = words.get(q)
  if (!day) {
    const days = new Set(clips.map((c) => localDate(new Date(c.at))))
    day = [...days].find((d) => d === q || monthDay(d).toLowerCase() === q.toLowerCase())
  }
  return day ? (at) => localDate(new Date(at)) === day : null
}

/** 스니펫은 찾을 때만 목록 끝에 나온다. 줄임말과 글에서 찾는다 */
function snippetRows(snippets: Readonly<Record<string, string>>, needle: string): ClipRow[] {
  return Object.entries(snippets)
    .filter(([key, body]) => key.toLowerCase().includes(needle) || body.toLowerCase().includes(needle))
    .map(([key, body]) => ({ id: SNIPPET + key, at: 0, kind: 'snippet', head: body.slice(0, CLIP_HEAD), length: body.length, name: key }))
}

export function listClips(
  clips: readonly Clip[], hidden: readonly HiddenClip[], kind: ClipFilter, o: { q: string; now: number; snippets?: Readonly<Record<string, string>> }
): ClipList {
  const waiting = hidden.filter((h) => h.until > o.now)
  const total = clips.length + waiting.length
  const q = o.q.trim()
  let found = clips.filter((c) => kind === 'all' || (kind === 'pin' ? c.pinned : c.kind === kind))
  const day = q ? dayTest(q, found, o.now) : null
  if (day) found = found.filter((c) => day(c.at))
  else if (q) {
    const needle = q.toLowerCase()
    found = found.filter((c) => c.text.toLowerCase().includes(needle) || !!c.name?.toLowerCase().includes(needle))
  }
  const rows = found.map(rowOf)
  if (kind === 'all' && !q) {
    rows.push(...waiting.map((h): ClipRow => ({ id: h.id, at: h.at, kind: 'hidden', head: '', length: h.text.length, until: h.until })))
  }
  rows.sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || b.at - a.at)
  if (q && !day && o.snippets && (kind === 'all' || kind === 'text')) rows.push(...snippetRows(o.snippets, q.toLowerCase()))
  return { rows, total }
}
