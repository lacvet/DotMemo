/** 찾기의 기록 조건(프로젝트, 태그, 기간, 상태, 표시, 보관). 본문 찾기와 첨부 파일 찾기가 함께 쓴다 */
import { squeeze } from '../../shared/spacing'
import type * as T from '../../shared/types'
import { likeEscape, type Sqlite } from '../db/sqlite'
import type { ParsedQuery } from './search'

export interface EntryWhere { where: string[]; args: (string | number)[] }

/** 기록을 e로 부르는 SQL의 조건. 지운 기록을 빼는 조건은 부르는 쪽이 둔다 */
export function entryWhere(db: Sqlite, p: ParsedQuery, q: T.SearchQuery): EntryWhere {
  const where: string[] = []
  const args: (string | number)[] = []
  const eq = (sql: string, val?: string): void => { if (val) { where.push(sql); args.push(val) } }
  // 하위 프로젝트의 기록도 찾는다
  const inProject = (top: string, ...val: string[]): void => {
    where.push(`e.project_id IN (WITH RECURSIVE sub(id) AS (SELECT id FROM projects WHERE ${top} UNION SELECT c.id FROM projects c JOIN sub ON c.parent_id = sub.id) SELECT id FROM sub)`)
    args.push(...val)
  }
  if (q.projectId) inProject('id = ?', q.projectId)
  if (p.project) {
    const named = 'id = ? OR LOWER(name) = LOWER(?)'
    const s = p.exact.includes(p.project) ? null : squeeze(p.project)
    // 글자 그대로 같은 이름이 있으면 그 프로젝트만 본다
    if (s && !db.get(`SELECT 1 AS x FROM projects WHERE ${named}`, [p.project, p.project])) inProject(`LOWER(replace(name, ' ', '')) = LOWER(?)`, s)
    else inProject(named, p.project, p.project)
  }
  const tag = (q.tag ?? p.tag)?.toLowerCase()
  if (tag) {
    where.push(`EXISTS (SELECT 1 FROM entry_tags et JOIN tags t ON t.id = et.tag_id WHERE et.entry_id = e.id AND (LOWER(t.name) = ? OR t.name LIKE ? ESCAPE '\\'))`)
    args.push(tag, `${likeEscape(tag)}/%`)
  }
  eq('e.entry_date >= ?', q.after ?? p.after)
  eq('e.entry_date <= ?', q.before ?? p.before)
  eq('substr(e.updated_at,1,10) >= ?', p.updatedAfter)
  eq('substr(e.updated_at,1,10) <= ?', p.updatedBefore)
  eq('EXISTS (SELECT 1 FROM scheduled_tasks s WHERE s.entry_id = e.id AND s.due_date = ?)', p.due)
  eq('e.status = ?', q.status ?? p.status)
  eq('e.priority = ?', q.priority ?? p.priority)
  if (q.favoriteOnly || p.favorite) where.push('e.is_favorite = 1')
  if (q.hasAttachment || p.attachment) where.push('EXISTS (SELECT 1 FROM attachments a WHERE a.entry_id = e.id)')
  const arch = p.archive !== 'active' ? p.archive : (q.archiveMode ?? 'active')
  if (arch !== 'all') where.push(`e.is_archived = ${arch === 'archived' ? 1 : 0}`)
  return { where, args }
}
