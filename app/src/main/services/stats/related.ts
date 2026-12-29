/** 관련 기록 점수: 직접 링크 > 드문 태그 공유 > 제목 단어 > 상위·하위 관계 > 같은 프로젝트 */
import type { RelatedEntry } from '../../../shared/types'
import type { Core } from '../../core'
import { titleForms } from './words'

export function related(core: Core, entryId: string, limit = 10): RelatedEntry[] {
  const { db } = core
  const self = db.get('SELECT id, title, project_id, parent_id FROM entries WHERE id = ?', [entryId])
  if (!self) return []
  const rows = db.all<{ id: string; title: string; icon: string | null; project_id: string | null; parent_id: string | null }>('SELECT id, title, icon, project_id, parent_id FROM entries WHERE deleted_at IS NULL AND id <> ?', [entryId])
  const total = rows.length + 1
  const score = new Map<string, number>()
  const add = (id: string, n: number): void => void score.set(id, (score.get(id) ?? 0) + n)
  // 흔한 것일수록 점수가 낮다. 모두가 가진 태그는 0에 가깝다.
  const rarity = (df: number): number => Math.max(0, Math.log(total / df)) / Math.log(total + 1)

  const links = core.links.forEntry(entryId)
  for (const id of new Set(links.outgoing.map((l) => l.entryId))) add(id, 1)
  for (const id of new Set(links.backlinks.map((l) => l.entryId))) add(id, 1)

  for (const t of db.all<{ tag_id: string }>('SELECT tag_id FROM entry_tags WHERE entry_id = ?', [entryId])) {
    const shared = db.all<{ entry_id: string }>('SELECT et.entry_id FROM entry_tags et JOIN entries e ON e.id = et.entry_id AND e.deleted_at IS NULL WHERE et.tag_id = ?', [t.tag_id])
    for (const s of shared) if (s.entry_id !== entryId) add(s.entry_id, 0.1 + 0.7 * rarity(shared.length))
  }

  const mine = titleForms(self['title'])
  if (mine.length) {
    const forms = rows.map((r) => ({ id: r.id, set: new Set(titleForms(r.title).flat()) }))
    for (const word of mine) {
      const hits = forms.filter((f) => word.some((w) => f.set.has(w)))
      if (!hits.length || hits.length > Math.max(3, total * 0.3)) continue
      for (const h of hits) add(h.id, 0.6 * rarity(hits.length + 1))
    }
  }
  for (const r of rows) {
    if (r.parent_id === entryId || r.id === self['parent_id']) add(r.id, 0.6)
    else if (r.parent_id && r.parent_id === self['parent_id']) add(r.id, 0.3)
    // 같은 프로젝트라는 이유만으로는 추천하지 않는다
    if (r.project_id && r.project_id === self['project_id'] && score.has(r.id)) add(r.id, 0.15)
  }
  return rows
    .filter((r) => (score.get(r.id) ?? 0) >= 0.15)
    .map((r) => ({ entryId: r.id, title: r.title, icon: r.icon || null, score: Math.round((1 - Math.exp(-score.get(r.id)!)) * 1000) / 1000 }))
    .sort((a, b) => b.score - a.score || (a.title < b.title ? -1 : 1))
    .slice(0, limit)
}
