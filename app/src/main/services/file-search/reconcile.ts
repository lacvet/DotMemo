/**
 * 첨부 표와 색인을 견준다. 지우지 않은 기록에 붙어 있고, 지금 디스크에 있는 파일과 크기와 수정 시각이 같은 것만 남긴다.
 * 보이지 않는 것과 없는 것은 다르다. snotion.db를 읽지 못하거나 첨부 폴더를 볼 수 없으면 아무것도 지우지 않는다.
 */
import { readdirSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { type FileKind, fileKind } from '../../../shared/file-search'
import { Sqlite } from '../../db/sqlite'
import type { AttachmentRepo } from '../../repos/attachments'
import { resolver } from '../data/source'
import { insideReal } from '../open-file'
import type { Store } from './store'

interface Attached { id: string; entry_id: string; file_path: string; created_at: string }
interface Seen { ref: string; size: number; mtime: number; kind: FileKind; born: string; attachments: string[] }

export const stampOf = (stat: { size: number; mtimeMs: number }): { size: number; mtime: number } => ({ size: stat.size, mtime: Math.trunc(stat.mtimeMs) })

/** 지우지 않은 기록의 첨부. 읽지 못하면 null. 없는 파일을 새로 만들지 않는다 */
function attachments(dataDir: string): Attached[] | null {
  let db: Sqlite | null = null
  try {
    db = new Sqlite(join(dataDir, 'snotion.db'), { readOnly: true })
    return db.all<Attached>(
      'SELECT a.id, a.entry_id, a.file_path, a.created_at FROM attachments a JOIN entries e ON e.id = a.entry_id AND e.deleted_at IS NULL'
    )
  } catch (e) {
    console.warn('[file-search] snotion.db를 읽지 못해 맞추지 않습니다', e)
    return null
  } finally {
    db?.close()
  }
}

/** 첨부 폴더의 항목 수. 볼 수 없으면 null */
function listed(root: string): number | null {
  try {
    return readdirSync(root).length
  } catch {
    return null
  }
}

/** 확실히 없으면 true. 권한이나 연결 때문에 알 수 없으면 false */
function isAbsent(file: string): boolean {
  try {
    statSync(file)
    return false
  } catch (e) {
    return ['ENOENT', 'ENOTDIR'].includes((e as NodeJS.ErrnoException).code ?? '')
  }
}

/** 첨부가 가리키는 파일. 색인하지 않으면 null, 지금 알 수 없으면 'unknown' */
function look(repo: AttachmentRepo, root: string, a: Attached): Omit<Seen, 'born' | 'attachments'> | null | 'unknown' {
  let file: string | null
  try {
    // 폴더를 읽을 권한이 없으면 던진다
    file = repo.resolvePath(a.file_path, a.entry_id)
  } catch {
    return 'unknown'
  }
  if (!file) {
    const parts = a.file_path.replace(/\\/g, '/').split('/').filter(Boolean)
    return isAbsent(join(root, a.entry_id, parts.at(-1) ?? '')) ? null : 'unknown'
  }
  const kind = fileKind(file)
  if (!kind) return null
  try {
    const stat = statSync(file)
    if (!insideReal(root, file)) return stat.isFile() ? null : 'unknown'
    return { ref: relative(root, file).split(sep).join('/').normalize('NFC'), kind, ...stampOf(stat) }
  } catch (e) {
    return ['ENOENT', 'ENOTDIR'].includes((e as NodeJS.ErrnoException).code ?? '') ? null : 'unknown'
  }
}

export function reconcile(store: Store, dataDir: string, ver: (kind: FileKind) => number, now = Date.now()): { skipped: boolean; removed: number } {
  const skipped = { skipped: true, removed: 0 }
  const rows = attachments(dataDir)
  const root = join(dataDir, 'attachments')
  if (!rows || listed(root) === null) return skipped

  const repo = resolver(root)
  const found = new Map<string, Seen>()
  /** 지금 알 수 없어 색인에 둔 대로 두는 첨부 */
  const unsure = new Set<string>()
  for (const a of rows) {
    const seen = look(repo, root, a)
    if (seen === 'unknown') unsure.add(a.id)
    if (!seen || seen === 'unknown') continue
    const same = found.get(seen.ref)
    if (same) {
      same.attachments.push(a.id)
      if (a.created_at > same.born) same.born = a.created_at
    } else found.set(seen.ref, { ...seen, born: a.created_at, attachments: [a.id] })
  }

  // 훑는 사이에 연결이 끊겼으면 없다고 본 것을 믿지 않는다. 비어 보이는 폴더는 연결되지 않은 자리일 수 있다
  const after = listed(root)
  if (after === null || (after === 0 && rows.length > 0)) return skipped

  let removed = 0
  store.db.tx(() => {
    const links = store.links()
    const kept = new Set(links.filter((l) => unsure.has(l.attachment_id)).map((l) => l.file_id))
    const wanted = new Map<string, number>(links.filter((l) => unsure.has(l.attachment_id)).map((l) => [l.attachment_id, l.file_id]))
    const known = new Map(store.files().map((f) => [f.ref, f]))
    for (const file of known.values()) {
      if (found.has(file.ref) || kept.has(file.id)) continue
      store.remove(file.id, now)
      removed++
    }
    for (const seen of found.values()) {
      const old = known.get(seen.ref)
      const id = old?.id ?? store.add(seen, ver(seen.kind))
      if (old && (old.size !== seen.size || old.mtime !== seen.mtime)) store.changed(id, seen, now)
      else if (old && old.ver < ver(old.kind) && old.state !== 'wait') store.mark(id, 'wait', 0)
      for (const a of seen.attachments) wanted.set(a, id)
    }
    for (const l of links) if (wanted.get(l.attachment_id) !== l.file_id) store.unlink(l.attachment_id)
    for (const [attachment, file] of wanted) store.link(attachment, file)
  })
  return { skipped: false, removed }
}
