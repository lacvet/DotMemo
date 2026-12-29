/**
 * 녹음에서 비슷한 말 찾기: 받아쓴 글의 조각만 훑어, 비슷하게 적힌 줄을 찾는다. 색인의 낱말 찾기는 글자가 같아야 해서 쓰지 않는다.
 * 그대로 적힌 줄은 첨부 찾기에 이미 나오므로 빼놓는다
 */
import type { FileHit } from '../../shared/file-search'
import { matcher, spanOf } from '../../shared/tools/near'
import { isTranscriptName } from '../../shared/tools/transcript'
import type * as T from '../../shared/types'
import type { Sqlite } from '../db/sqlite'
import { liveRows, type Look } from './file-find'
import { withIndex } from './file-index'
import { partOf } from './file-parts'
import { parseQuery } from './search'

const SHOWN = 20
const squash = (s: string): string => s.normalize('NFC').toLowerCase().replace(/\s+/g, '')

interface Found { row: number; snippet: string; term: string; part: number }

interface Sought { said: string; near(line: string): boolean; span: NonNullable<ReturnType<typeof spanOf>> }

/** 이 파일에서 비슷하게 적힌 줄. 처음 것과 모두 몇 줄인지. 자리 셈은 느려서 맞는 줄에서만 한다 */
function linesOf(index: Sqlite, file: number, { said, near, span }: Sought): { first: Found; places: number } | null {
  let first: Found | null = null
  const seen = new Set<number>()
  for (const { id } of index.all<{ id: number }>("SELECT id FROM parts WHERE file_id = ? AND place = 'time' ORDER BY id", [file])) {
    const part = partOf(index, id)
    for (const [i, line] of (part?.text.split('\n') ?? []).entries()) {
      const row = part!.rows?.[i]
      if (row === undefined || seen.has(row) || squash(line).includes(said) || !near(line)) continue
      const at = span(line)
      if (!at) continue
      seen.add(row)
      first ??= { row, snippet: line.trim(), term: [...line.normalize('NFC')].slice(at[0], at[1]).join(''), part: id }
    }
  }
  return first && { first, places: seen.size }
}

export function findNear(data: Sqlite, indexDir: string, query: T.SearchQuery, look: Look): { hits: FileHit[]; total: number } {
  const none = { hits: [], total: 0 }
  const span = spanOf(query.text)
  const match = matcher(query.text)
  if (!span || !match) return none
  const sought = { said: squash(query.text), near: match.near, span }
  return withIndex(indexDir, (index) => {
    const files = index.all<{ id: number }>("SELECT id FROM files WHERE kind = 'cue'").map((r) => r.id)
    const hits: FileHit[] = []
    let total = 0
    for (const row of liveRows(data, index, files, parseQuery(''), query, false)) {
      if (!isTranscriptName(row.file_name)) continue
      const found = linesOf(index, row.file, sought)
      const file = found && look({ entryId: row.entry_id, filePath: row.file_path })
      if (!found || !file) continue
      total++
      if (hits.length >= SHOWN) continue
      const { first, places } = found
      hits.push({
        attachmentId: row.id, fileName: row.file_name, kind: 'cue', url: file.url, entryId: row.entry_id, entryTitle: row.title, entryIcon: row.icon || null,
        entryDate: row.entry_date, projectId: row.project_id, projectName: row.project_name, isArchived: !!row.is_archived, cut: false, places,
        at: { part: first.part, place: 'time', no: null, name: null, row: first.row, hidden: false, snippet: first.snippet, terms: [first.term], spaced: false }
      })
    }
    return { hits, total }
  }) ?? none
}
