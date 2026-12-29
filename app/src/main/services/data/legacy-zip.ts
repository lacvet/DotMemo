/**
 * 구버전 Markdown ZIP 백업(BackupService.cs, version 2) 읽기.
 * projects/{프로젝트|_미분류}/{yyyy-MM-dd}_{제목}.md + attachments/{entryId}/* + metadata.json
 * 같은 날짜에 같은 제목의 기록이 둘 이상이면 이름이 같은 항목이 여러 개 들어 있다.
 */
import { tr } from '../../../shared/i18n'
import { countWords, localDate } from '../../../shared/text'
import { PROJECT_STATUSES } from '../../../shared/types'
import { applyPragmas, migrate } from '../../db/migrate'
import { Sqlite } from '../../db/sqlite'
import { stableId } from './files'
import type { ZipReader } from './zip'

export interface LegacyMd {
  id: string | null
  title: string
  date: string | null
  project: string | null
  tags: string[]
  body: string
}
/** `"a \"b\""` → `a "b"`. 구버전은 큰따옴표만 이스케이프했다 */
const unquote = (v: string): string => (v.length >= 2 && v.startsWith('"') && v.endsWith('"') ? v.slice(1, -1).replaceAll('\\"', '"') : v)

export function parseLegacyMd(text: string): LegacyMd {
  const src = text.replace(/^\uFEFF/, '')
  const out: LegacyMd = { id: null, title: '', date: null, project: null, tags: [], body: src }
  const m = /^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(src)
  if (!m) return out
  // 닫는 줄 뒤에는 빈 줄이 정확히 하나 있고, 그다음부터가 본문 원문이다
  out.body = src.slice(m[0].length).replace(/^\r?\n/, '')
  for (const line of m[1]!.split(/\r?\n/)) {
    const i = line.indexOf(':')
    if (i <= 0) continue
    const v = line.slice(i + 1).trim()
    switch (line.slice(0, i).trim().toLowerCase()) {
      case 'id': out.id = v || null; break
      case 'title': out.title = unquote(v); break
      case 'date': out.date = /^\d{4}-\d{2}-\d{2}/.exec(v)?.[0] ?? null; break
      case 'project': out.project = unquote(v) || null; break
      case 'tags': out.tags = [...v.matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((t) => t[1]!.replaceAll('\\"', '"')).filter(Boolean); break
    }
  }
  return out
}

interface MetaItem { id: string; name: string; color?: string; parentId?: string | null; status?: string }
/** System.Text.Json은 속성 이름을 C# 그대로(Id, Name) 쓴다. 대소문자를 가리지 않고 읽는다. */
function readItems(v: unknown): MetaItem[] {
  if (!Array.isArray(v)) return []
  return v.flatMap((o) => {
    if (!o || typeof o !== 'object') return []
    const p = Object.fromEntries(Object.entries(o).map(([k, x]) => [k.toLowerCase(), x])) as Record<string, unknown>
    const str = (x: unknown): string | undefined => (typeof x === 'string' && x ? x : undefined)
    const id = str(p['id'])
    const name = str(p['name'])
    return id && name ? [{ id, name, color: str(p['color']), parentId: str(p['parentid']) ?? null, status: str(p['status'])?.toLowerCase() }] : []
  })
}

export const isLegacyZip = (zip: ZipReader): boolean => zip.entries.some((e) => e.name === 'metadata.json' || /^projects\/.+\.md$/i.test(e.name))

export async function readLegacyMeta(zip: ZipReader): Promise<{ projects: MetaItem[]; tags: MetaItem[]; exportedAt: string | null }> {
  const e = zip.find('metadata.json')
  if (!e) return { projects: [], tags: [], exportedAt: null }
  try {
    const j = JSON.parse((await zip.read(e)).toString('utf8').replace(/^\uFEFF/, '')) as Record<string, unknown>
    return { projects: readItems(j['projects']), tags: readItems(j['tags']), exportedAt: typeof j['exported_at'] === 'string' ? j['exported_at'] : null }
  } catch {
    return { projects: [], tags: [], exportedAt: null }
  }
}

/** ZIP의 기록을 빈 v5 DB에 담는다. 이후 처리는 DB 원본과 같은 길을 탄다. */
export async function legacyZipToDb(zip: ZipReader, dbPath: string, onItem: (i: number, n: number) => void): Promise<string[]> {
  const warnings: string[] = []
  const meta = await readLegacyMeta(zip)
  const mds = zip.entries.filter((e) => /^projects\/.+\.md$/i.test(e.name))
  const parsed: LegacyMd[] = []
  for (const [i, e] of mds.entries()) {
    parsed.push(parseLegacyMd((await zip.read(e)).toString('utf8')))
    onItem(i + 1, mds.length)
  }
  const db = new Sqlite(dbPath)
  try {
    applyPragmas(db)
    migrate(db)
    db.tx(() => {
      db.exec('DELETE FROM templates; DELETE FROM app_settings;')
      const byName = new Map<string, string>()
      const ids = new Set(meta.projects.map((p) => p.id))
      const project = (p: MetaItem): void => {
        const status = (PROJECT_STATUSES as readonly string[]).includes(p.status ?? '') ? p.status! : 'active'
        db.run('INSERT OR IGNORE INTO projects (id,name,color,status) VALUES (?,?,?,?)', [p.id, p.name, p.color ?? '#6C63FF', status])
        if (!byName.has(p.name)) byName.set(p.name, p.id)
      }
      meta.projects.forEach(project)
      for (const p of meta.projects) if (p.parentId && p.parentId !== p.id && ids.has(p.parentId)) db.run('UPDATE projects SET parent_id = ? WHERE id = ?', [p.parentId, p.id])
      const tagIds = new Map<string, string>()
      const tag = (id: string, name: string, color?: string): string => {
        const n = name.trim().toLowerCase()
        if (!tagIds.has(n)) {
          db.run('INSERT INTO tags (id,name,color) VALUES (?,?,?)', [id, n, color ?? '#94A3B8'])
          tagIds.set(n, id)
        }
        return tagIds.get(n)!
      }
      for (const t of meta.tags) if (t.name.trim()) tag(t.id, t.name, t.color)

      let dup = 0
      for (const m of parsed) {
        const id = m.id ?? stableId('entry', m.title, m.date ?? '', m.body)
        const date = m.date ?? (meta.exportedAt ? localDate(new Date(meta.exportedAt)) : localDate())
        let pid: string | null = null
        if (m.project && !ids.has(m.project)) {
          if (!byName.has(m.project)) project({ id: stableId('project', m.project), name: m.project })
          pid = byName.get(m.project)!
        } else pid = m.project
        // ZIP에는 작성·수정 시각이 없다. 가져온 시각으로 두면 '최근 수정' 순서가 뒤섞이므로 기록 날짜를 쓴다.
        const at = new Date(`${date}T12:00:00`).toISOString()
        const n = db.run('INSERT OR IGNORE INTO entries (id,title,content,entry_date,project_id,word_count,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?)', [id, m.title, m.body, date, pid, countWords(m.body), at, at])
        if (!n) dup++
        else for (const t of m.tags) if (t.trim()) db.run('INSERT OR IGNORE INTO entry_tags (entry_id,tag_id) VALUES (?,?)', [id, tag(stableId('tag', t.trim().toLowerCase()), t)])
      }
      if (dup) warnings.push(tr('ZIP 안에 id가 같은 기록이 {dup}건 있어 첫 번째 것만 가져왔습니다.', { dup }))
    })
    db.exec('PRAGMA wal_checkpoint(TRUNCATE)')
  } finally {
    db.close()
  }
  warnings.push(tr('구버전 ZIP 백업에는 상태·우선순위·고정·즐겨찾기·버전 기록·알림이 들어 있지 않습니다. 원래 데이터 폴더가 있으면 그 폴더를 가져오는 편이 완전합니다.'))
  return warnings
}
