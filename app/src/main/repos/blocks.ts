import { createHash } from 'node:crypto'
import type { BlockRef } from '../../shared/types'
import type { AppContext } from '../context'
import { likeEscape, type Row, type Sqlite } from '../db/sqlite'

/** 구버전 BlockReferenceService와 동일한 id (SHA-256 앞 6자리 hex) */
export function blockId(text: string): string {
  return createHash('sha256').update(text.trim().replace(/\r\n/g, '\n'), 'utf8').digest('hex').slice(0, 6)
}

export function parseBlocks(content: string): { line: number; text: string }[] {
  const out: { line: number; text: string }[] = []
  let buf: string[] = []
  let start = 0
  const flush = (): void => {
    if (buf.length) out.push({ line: start, text: buf.join('\n').trim() })
    buf = []
  }
  content.split('\n').forEach((raw, i) => {
    const line = raw.replace(/\r+$/, '')
    if (!line.trim()) flush()
    else {
      if (!buf.length) start = i
      buf.push(line)
    }
  })
  flush()
  return out
}

export function indexBlocks(db: Sqlite, entryId: string, content: string): void {
  db.run('DELETE FROM blocks WHERE entry_id = ?', [entryId])
  for (const b of parseBlocks(content))
    db.run('INSERT OR REPLACE INTO blocks (entry_id, block_id, line_start, content_preview) VALUES (?,?,?,?)', [entryId, blockId(b.text), b.line, b.text.slice(0, 200)])
}

const map = (r: Row): BlockRef => ({ blockId: r.block_id, entryId: r.entry_id, entryTitle: r.title, content: r.content_preview ?? '', lineStart: r.line_start })
const SEL = 'SELECT b.*, e.title FROM blocks b JOIN entries e ON e.id = b.entry_id AND e.deleted_at IS NULL'

export function resolveBlock(db: Sqlite, id: string): BlockRef | null {
  const r = db.get(`${SEL} WHERE b.block_id = ?`, [id])
  return r ? map(r) : null
}

export class BlockRepo {
  constructor(private ctx: AppContext) {}
  resolve(id: string): BlockRef | null {
    return resolveBlock(this.ctx.db, id)
  }
  search(q: string): BlockRef[] {
    if (q.trim().length < 2) return []
    return this.ctx.db.all(`${SEL} WHERE b.content_preview LIKE ? ESCAPE '\\' ORDER BY e.updated_at DESC LIMIT 15`, [`%${likeEscape(q.trim())}%`]).map(map)
  }
}
