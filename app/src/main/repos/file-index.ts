/**
 * 첨부에서 뽑은 글의 색인을 읽는 쪽. 쓰는 것은 작업자다.
 * 색인은 부를 때 열고 끝나면 닫는다. 열어 두면 윈도우에서 색인을 지우거나 다시 만들 수 없다.
 */
import { statSync } from 'node:fs'
import { join } from 'node:path'
import { fileKind, type FileSkipped, type FileWhy } from '../../shared/file-search'
import { chunk, qs, Sqlite } from '../db/sqlite'

const INDEX_NAME = 'files.db'

/** 색인이 없거나 읽을 수 없으면 null */
export function withIndex<T>(indexDir: string, use: (db: Sqlite) => T): T | null {
  const path = join(indexDir, INDEX_NAME)
  if (!statSync(path, { throwIfNoEntry: false })) return null
  let db: Sqlite | null = null
  try {
    db = new Sqlite(path, { readOnly: true })
    db.exec('PRAGMA busy_timeout = 200')
    return use(db)
  } catch (e) {
    // 만드는 중이거나 깨진 색인. 작업자가 다시 만든다
    console.warn('[file-search] 색인을 읽지 못했습니다', e)
    return null
  } finally {
    db?.close()
  }
}

export interface Owner { attachmentId: string; fileName: string; entryId: string; entryTitle: string }

/** 첨부 번호 → 지우지 않은 기록에 붙은 첨부. 없는 것은 빠진다 */
export function owners(data: Sqlite, ids: readonly string[]): Map<string, Owner> {
  const found = new Map<string, Owner>()
  for (const some of chunk(ids))
    for (const r of data.all<Owner>(
      `SELECT a.id AS attachmentId, a.file_name AS fileName, e.id AS entryId, e.title AS entryTitle FROM attachments a
       JOIN entries e ON e.id = a.entry_id AND e.deleted_at IS NULL WHERE a.id IN (${qs(some.length)})`, some))
      found.set(r.attachmentId, r)
  return found
}

export interface IndexCounts {
  docs: { total: number; left: number }
  images: { total: number; left: number }
  skipped: FileSkipped[]
  bytes: number
}

/** 색인이 아직 없으면 첨부 표에서 읽을 것을 센다 */
function unread(data: Sqlite): IndexCounts {
  let docs = 0
  let images = 0
  for (const r of data.all<{ file_name: string }>('SELECT a.file_name FROM attachments a JOIN entries e ON e.id = a.entry_id AND e.deleted_at IS NULL')) {
    const kind = fileKind(r.file_name)
    if (kind === 'image') images++
    else if (kind) docs++
  }
  return { docs: { total: docs, left: docs }, images: { total: images, left: images }, skipped: [], bytes: 0 }
}

/** 아직 읽지 않은 첨부의 수. 찾을 때마다 부르므로 센 것만 준다 */
export function leftCounts(data: Sqlite, indexDir: string): { docs: number; images: number } {
  const read = withIndex(indexDir, (db) => db.get<{ docs: number; images: number }>(
    `SELECT COUNT(*) FILTER (WHERE kind != 'image') AS docs, COUNT(*) FILTER (WHERE kind = 'image') AS images FROM files WHERE state IN ('wait', 'work')`)!)
  if (read) return { docs: read.docs, images: read.images }
  const none = unread(data)
  return { docs: none.docs.left, images: none.images.left }
}

/** 읽기를 기다리는 그림. 새로 붙인 것부터 */
export const waitingPictures = (indexDir: string): { id: number; ref: string; size: number; mtime: number }[] =>
  withIndex(indexDir, (db) => db.all<{ id: number; ref: string; size: number; mtime: number }>(
    "SELECT id, ref, size, mtime FROM files WHERE state = 'wait' AND kind = 'image' ORDER BY born DESC, id DESC")) ?? []

/** 다 읽지 못한 파일을 보이는 차례. 고칠 수 있는 것부터 */
const ORDER: readonly FileWhy[] = ['old', 'locked', 'broken', 'empty', 'sealed', 'big', 'slow', 'cut']

export function counts(data: Sqlite, indexDir: string): IndexCounts {
  const bytes = ['', '-wal'].reduce((n, tail) => n + (statSync(join(indexDir, INDEX_NAME + tail), { throwIfNoEntry: false })?.size ?? 0), 0)
  const read = withIndex(indexDir, (db): IndexCounts => {
    const tally = (images: boolean): { total: number; left: number } => {
      const r = db.get<{ total: number; left: number }>(
        `SELECT COUNT(*) AS total, COUNT(*) FILTER (WHERE state IN ('wait', 'work')) AS left FROM files WHERE kind ${images ? '=' : '!='} 'image'`)!
      return { total: r.total, left: r.left }
    }
    // 그림에는 글자가 없는 것이 보통이라 목록에 넣지 않는다
    const bad = db.all<{ why: FileWhy; attachment: string }>(
      `SELECT CASE WHEN f.state = 'ok' THEN 'cut' ELSE f.state END AS why, l.attachment_id AS attachment FROM files f JOIN links l ON l.file_id = f.id
       WHERE (f.state IN ('old', 'locked', 'broken', 'sealed', 'big', 'slow') OR (f.state = 'empty' AND f.kind != 'image') OR (f.state = 'ok' AND f.cut = 1))`)
    const named = owners(data, bad.map((b) => b.attachment))
    const skipped = bad.flatMap((b) => {
      const owner = named.get(b.attachment)
      return owner ? [{ ...owner, why: b.why }] : []
    })
    skipped.sort((a, b) => ORDER.indexOf(a.why) - ORDER.indexOf(b.why) || a.fileName.localeCompare(b.fileName))
    return { docs: tally(false), images: tally(true), skipped, bytes }
  })
  return read ?? unread(data)
}
