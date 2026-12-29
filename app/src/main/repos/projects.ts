import { randomUUID } from 'node:crypto'
import { PROJECT_STATUSES, type Project, type ProjectCreate, type ProjectPatch, type ProjectStatus, type ProjectUndo } from '../../shared/types'
import type { AppContext } from '../context'
import { chunk, insertRow, qs, type Row } from '../db/sqlite'
import type { PropertyRepo } from './misc'
import { tr } from '../../shared/i18n'

// +는 보관 색인 대신 프로젝트 색인을 쓰게 한다. 없으면 프로젝트마다 거의 모든 기록을 훑는다 (기록 1만 개에서 0.5초)
const SEL = `SELECT p.*, (SELECT COUNT(*) FROM entries e WHERE e.project_id = p.id AND +e.deleted_at IS NULL AND +e.is_archived = 0) AS n FROM projects p`
const map = (r: Row): Project => ({
  id: r.id, name: r.name, parentId: r.parent_id, color: r.color, icon: r.icon || null,
  status: (PROJECT_STATUSES as readonly string[]).includes(r.status) ? (r.status as ProjectStatus) : 'active',
  isPinned: !!r.is_pinned, sortOrder: r.sort_order, defaultTemplateId: r.default_template_id || null, entryCount: r.n,
  createdAt: r.created_at, updatedAt: r.updated_at
})
const COLS: Record<keyof ProjectPatch, string> = {
  name: 'name', parentId: 'parent_id', color: 'color', icon: 'icon', status: 'status', isPinned: 'is_pinned',
  sortOrder: 'sort_order', defaultTemplateId: 'default_template_id'
}

export class ProjectRepo {
  constructor(private ctx: AppContext, private properties: PropertyRepo) {}

  list(): Project[] {
    return this.ctx.db.all(`${SEL} ORDER BY p.is_pinned DESC, p.sort_order, p.name`).map(map)
  }
  get(id: string): Project | null {
    const r = this.ctx.db.get(`${SEL} WHERE p.id = ?`, [id])
    return r ? map(r) : null
  }
  create(d: ProjectCreate): Project {
    const name = d.name.trim()
    if (!name) throw new Error(tr('프로젝트 이름을 입력하세요.'))
    const id = d.id ?? randomUUID()
    const order = d.sortOrder ?? (this.ctx.db.get('SELECT COALESCE(MAX(sort_order), -1) + 1 AS n FROM projects WHERE parent_id IS ?', [d.parentId ?? null])!['n'] as number)
    this.ctx.db.run(
      'INSERT INTO projects (id,name,parent_id,color,icon,status,is_pinned,sort_order,default_template_id) VALUES (?,?,?,?,?,?,?,?,?)',
      [id, name, d.parentId ?? null, d.color ?? '#6C63FF', d.icon ?? null, d.status ?? 'active', +!!d.isPinned, order, d.defaultTemplateId ?? null])
    this.ctx.changed('projects', [id])
    return this.get(id)!
  }
  update(id: string, patch: ProjectPatch): Project {
    this.apply(id, patch)
    this.ctx.changed('projects', [id])
    const p = this.get(id)
    if (!p) throw new Error(tr('프로젝트를 찾을 수 없습니다.'))
    return p
  }
  private apply(id: string, patch: ProjectPatch): void {
    if (patch.name !== undefined && !patch.name.trim()) throw new Error(tr('프로젝트 이름을 입력하세요.'))
    if (patch.parentId) {
      let cur: string | null = patch.parentId
      for (let i = 0; cur && i < 100; i++) {
        if (cur === id) throw new Error(tr('자기 자신이나 하위 프로젝트 아래로 옮길 수 없습니다.'))
        cur = this.ctx.db.get<{ parent_id: string | null }>('SELECT parent_id FROM projects WHERE id = ?', [cur])?.parent_id ?? null
      }
    }
    const e = (Object.keys(COLS) as (keyof ProjectPatch)[]).filter((k) => patch[k] !== undefined)
    if (!e.length) return
    this.ctx.db.run(`UPDATE projects SET ${e.map((k) => `${COLS[k]} = ?`).join(', ')} WHERE id = ?`,
      [...e.map((k) => { const v = patch[k]!; return typeof v === 'boolean' ? +v : v }), id])
  }
  remove(id: string): ProjectUndo | null {
    const { db } = this.ctx
    const undo = db.tx((): ProjectUndo | null => {
      const row = db.get('SELECT * FROM projects WHERE id = ?', [id])
      if (!row) return null
      const parent = row['parent_id'] as string | null
      const ids = (sql: string): string[] => db.all(sql, [id]).map((r) => r['id'])
      const children = ids('SELECT id FROM projects WHERE parent_id = ?')
      const entries = db.all('SELECT id, updated_at FROM entries WHERE project_id = ?', [id])
      const properties = ids('SELECT id FROM property_defs WHERE project_id = ?').flatMap((p) => this.properties.capture(p) ?? [])
      const recurring = ids('SELECT id FROM recurring_templates WHERE project_id = ?')
      db.run('UPDATE projects SET parent_id = ? WHERE parent_id = ?', [parent, id])
      db.run('UPDATE entries SET project_id = NULL WHERE project_id = ?', [id])
      db.run('DELETE FROM projects WHERE id = ?', [id])
      const now = new Map(chunk(entries.map((e) => e['id'] as string)).flatMap((c) => db.all(`SELECT id, updated_at FROM entries WHERE id IN (${qs(c.length)})`, c)).map((r) => [r['id'], r['updated_at']]))
      return { row: { ...row }, children, properties, recurring, entries: entries.map((e) => ({ id: e['id'], before: e['updated_at'], after: now.get(e['id']) })) }
    })
    this.notifyRemoved()
    return undo
  }
  /** 지운 뒤에 고친 것은 그대로 두고 나머지를 지우기 전으로 돌린다 */
  undoRemove(u: ProjectUndo): void {
    const { db } = this.ctx
    const id = String(u.row['id'])
    if (this.get(id)) return
    db.tx(() => {
      const exists = (table: string, x: unknown): boolean => !!x && !!db.get(`SELECT 1 AS x FROM ${table} WHERE id = ?`, [String(x)])
      const parent = u.row['parent_id']
      const template = u.row['default_template_id']
      insertRow(db, 'projects', { ...u.row, parent_id: exists('projects', parent) ? parent : null, default_template_id: exists('templates', template) ? template : null })
      // 하위 프로젝트는 지울 때 한 단계 위로 옮겨졌다. 그 자리에 그대로 있는 것만 되돌린다
      for (const c of u.children) db.run('UPDATE projects SET parent_id = ? WHERE id = ? AND parent_id IS ?', [id, c, (parent as string | null) ?? null])
      for (const e of u.entries) {
        const cur = db.get('SELECT updated_at FROM entries WHERE id = ? AND project_id IS NULL', [e.id])
        if (!cur) continue
        db.run('UPDATE entries SET project_id = ? WHERE id = ?', [id, e.id])
        // 옮기면 수정한 때가 지금이 된다. 되돌린 것은 고친 것이 아니다
        db.run('UPDATE entries SET updated_at = ? WHERE id = ?', [cur['updated_at'] === e.after ? e.before : cur['updated_at'], e.id])
      }
      for (const p of u.properties) this.properties.restore(p)
      for (const r of u.recurring) db.run('UPDATE recurring_templates SET project_id = ? WHERE id = ? AND project_id IS NULL', [id, r])
    })
    this.notifyRemoved()
  }
  private notifyRemoved(): void {
    for (const scope of ['projects', 'entries', 'properties', 'recurring'] as const) this.ctx.changed(scope)
  }
  reorder(items: { id: string; parentId: string | null; sortOrder: number }[]): void {
    this.ctx.db.tx(() => items.forEach((i) => this.apply(i.id, { parentId: i.parentId, sortOrder: i.sortOrder })))
    this.ctx.changed('projects')
  }
}
