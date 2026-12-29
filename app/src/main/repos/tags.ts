import { randomUUID } from 'node:crypto'
import type { Tag } from '../../shared/types'
import type { AppContext } from '../context'
import { chunk, likeEscape, qs, type Row } from '../db/sqlite'
import { tr } from '../../shared/i18n'

const map = (r: Row): Tag => ({ id: r.id, name: r.name, color: r.color, createdAt: r.created_at })
/** 태그 조건(conditions의 field: 'tags')이 있는 설정만 고친다. 바뀐 것이 없으면 원문 그대로 둔다 */
function renameInConfig(json: string, to: (n: string) => string[]): string {
  let changed = false
  try {
    const next = JSON.stringify(JSON.parse(json, (_k, v: unknown) => {
      const c = v as { field?: unknown; value?: unknown } | null
      if (typeof c !== 'object' || c?.field !== 'tags') return v
      const value = Array.isArray(c.value) ? [...new Set(c.value.flatMap((x) => (typeof x === 'string' ? to(x) : [x])))] : typeof c.value === 'string' ? to(c.value)[0] : c.value
      if (JSON.stringify(value) !== JSON.stringify(c.value)) changed = true
      return { ...c, value }
    }))
    return changed ? next : json
  } catch {
    return json // 읽을 수 없는 설정은 건드리지 않는다
  }
}
/** 기록이 이보다 많으면 하나하나 찾지 않고 표를 통째로 한 번 읽는다 */
export const MANY = 1000
const norm = (n: string): string => n.trim().replace(/^#/, '').toLowerCase()

export class TagRepo {
  constructor(private ctx: AppContext) {}

  list(): Tag[] {
    return this.ctx.db
      // 전체 개수에서 휴지통에 든 개수를 뺀다. 태그마다 기록을 찾아보지 않는다
      .all(`SELECT t.*, IFNULL(a.n, 0) - IFNULL(d.n, 0) AS n FROM tags t
            LEFT JOIN (SELECT tag_id, COUNT(*) AS n FROM entry_tags GROUP BY tag_id) a ON a.tag_id = t.id
            LEFT JOIN (SELECT et.tag_id, COUNT(*) AS n FROM entries e INDEXED BY idx_entries_deleted CROSS JOIN entry_tags et ON et.entry_id = e.id
                       WHERE e.deleted_at IS NOT NULL GROUP BY et.tag_id) d ON d.tag_id = t.id ORDER BY t.name`)
      .map((r) => ({ ...map(r), entryCount: r.n }))
  }

  byEntries(ids: string[]): Map<string, Tag[]> {
    if (ids.length > MANY) return this.byAll()
    const out = new Map<string, Tag[]>()
    for (const part of chunk(ids)) {
      for (const r of this.ctx.db.all(
        `SELECT et.entry_id, t.* FROM entry_tags et JOIN tags t ON t.id = et.tag_id WHERE et.entry_id IN (${qs(part.length)}) ORDER BY t.name`, part)) {
        const list = out.get(r.entry_id)
        if (list) list.push(map(r))
        else out.set(r.entry_id, [map(r)])
      }
    }
    return out
  }

  /** 모든 기록의 태그. 기록을 나누어 여러 번 묻지 않고 표를 한 번씩만 읽는다. 태그의 차례는 이름 차례로 같다 */
  private byAll(): Map<string, Tag[]> {
    const tags = new Map(this.ctx.db.all('SELECT * FROM tags ORDER BY name').map((r, at) => [r.id as string, { at, tag: map(r) }]))
    const found = new Map<string, { at: number; tag: Tag }[]>()
    for (const r of this.ctx.db.all('SELECT entry_id, tag_id FROM entry_tags')) {
      const tag = tags.get(r.tag_id)
      if (!tag) continue
      const list = found.get(r.entry_id)
      if (list) list.push(tag)
      else found.set(r.entry_id, [tag])
    }
    return new Map([...found].map(([id, list]) => [id, (list.length > 1 ? list.sort((x, y) => x.at - y.at) : list).map((x) => x.tag)]))
  }

  getOrCreate(name: string): string {
    const n = norm(name)
    const found = this.ctx.db.get('SELECT id FROM tags WHERE name = ?', [n]) ?? this.ctx.db.get('SELECT id FROM tags WHERE LOWER(name) = ?', [n])
    if (found) return found.id
    const id = randomUUID()
    this.ctx.db.run('INSERT INTO tags (id, name, color) VALUES (?,?,?)', [id, n, '#94A3B8'])
    return id
  }

  setForEntry(entryId: string, names: string[]): void {
    const { db } = this.ctx
    db.tx(() => {
      const ids = [...new Set(names.filter((n) => norm(n)).map((n) => this.getOrCreate(n)))]
      db.run('DELETE FROM entry_tags WHERE entry_id = ?', [entryId])
      ids.forEach((t) => db.run('INSERT OR IGNORE INTO entry_tags (entry_id, tag_id) VALUES (?,?)', [entryId, t]))
    })
  }

  update(id: string, patch: { name?: string; color?: string }): Tag {
    const { db } = this.ctx
    db.tx(() => {
      const cur = db.get('SELECT * FROM tags WHERE id = ?', [id])
      if (!cur) throw new Error(tr('태그를 찾을 수 없습니다.'))
      const name = patch.name === undefined ? cur['name'] : norm(patch.name)
      if (!name) throw new Error(tr('태그 이름을 입력하세요.'))
      if (db.get('SELECT 1 AS x FROM tags WHERE name = ? AND id <> ?', [name, id])) throw new Error(tr('같은 이름의 태그가 있습니다. 병합을 사용하세요.'))
      db.run('UPDATE tags SET name = ?, color = ? WHERE id = ?', [name, patch.color ?? cur['color'], id])
      if (name === cur['name']) return
      // 하위 태그(업무/개발)의 접두사도 함께 변경. 같은 이름이 이미 있으면 그대로 둔다
      const kept = this.under(cur['name']).filter((c) => !db.run('UPDATE OR IGNORE tags SET name = ? WHERE id = ?', [name + c.name.slice(cur['name'].length), c.id]))
      this.renameUses(cur['name'], name, new Set(kept.map((c) => c.name)))
    })
    this.notify()
    return map(db.get('SELECT * FROM tags WHERE id = ?', [id])!)
  }

  remove(id: string): void {
    this.ctx.db.run('DELETE FROM tags WHERE id = ?', [id])
    this.notify()
  }

  merge(fromId: string, intoId: string): void {
    if (fromId === intoId) return
    const { db } = this.ctx
    const name = (id: string): string | undefined => db.get('SELECT name FROM tags WHERE id = ?', [id])?.['name']
    db.tx(() => {
      const [from, into] = [name(fromId), name(intoId)]
      db.run('INSERT OR IGNORE INTO entry_tags (entry_id, tag_id) SELECT entry_id, ? FROM entry_tags WHERE tag_id = ?', [intoId, fromId])
      db.run('DELETE FROM tags WHERE id = ?', [fromId])
      // 하위 태그가 남아 있으면 그 태그도 계속 찾도록 옛 이름을 함께 둔다
      if (from && into) this.renameUses(from, into, undefined, !!this.under(from).length)
    })
    this.notify()
  }

  /** 태그를 하위 태그와 함께 into 아래로 옮긴다. 실제 태그가 없는 상위 경로도 옮길 수 있다 */
  move(name: string, into: string | null): string {
    const { db } = this.ctx
    const from = norm(name)
    const to = into === null ? null : norm(into)
    if ([from, to ?? from].some((n) => n.split('/').some((x) => !x))) throw new Error(tr('이름에 빈 단계가 있는 태그입니다. 이름을 먼저 바꾸세요.'))
    if (to === from || to?.startsWith(`${from}/`)) throw new Error(tr('자기 자신이나 하위 태그 아래로는 옮길 수 없습니다.'))
    const next = (to === null ? '' : `${to}/`) + from.slice(from.lastIndexOf('/') + 1)
    if (next === from) return from
    db.tx(() => {
      const own = db.get('SELECT id, name FROM tags WHERE name = ?', [from])
      const list = [...(own ? [{ id: own['id'] as string, name: from }] : []), ...this.under(from)]
      if (!list.length) throw new Error(tr('태그를 찾을 수 없습니다.'))
      const names = new Map(list.map((t) => [t.name, next + t.name.slice(from.length)]))
      const taken = [...names.values()].find((n) => !names.has(n) && db.get('SELECT 1 AS x FROM tags WHERE name = ?', [n]))
      if (taken) throw new Error(tr('‘{taken}’ 태그가 이미 있습니다. 하나로 만들려면 태그 메뉴에서 ‘다른 태그와 합치기’를 고르세요.', { taken }))
      // 짧은 이름부터 바꾸면 옮기는 태그끼리 이름이 겹치지 않는다
      for (const t of list.toSorted((a, b) => a.name.length - b.name.length)) db.run('UPDATE tags SET name = ? WHERE id = ?', [names.get(t.name)!, t.id])
      this.renameUses(from, next)
    })
    this.notify()
    return next
  }
  private under(name: string): { id: string; name: string }[] {
    return this.ctx.db.all<{ id: string; name: string }>(`SELECT id, name FROM tags WHERE name LIKE ? ESCAPE '\\'`, [`${likeEscape(name)}/%`])
  }
  /** 스마트 폴더와 저장된 보기는 태그를 이름으로 적어 둔다. 이름이 바뀌면 함께 고쳐야 조건이 살아 있다 */
  private renameUses(from: string, next: string, kept: ReadonlySet<string> = new Set(), both = false): void {
    const { db } = this.ctx
    const to = (n: string): string[] => {
      const key = n.trim().toLowerCase()
      if (both) return key === from ? [n, next] : [n]
      return [!kept.has(key) && (key === from || key.startsWith(`${from}/`)) ? next + key.slice(from.length) : n]
    }
    let folders = false
    for (const f of db.all("SELECT id, filter_tags FROM smart_folders WHERE IFNULL(filter_tags,'') <> ''")) {
      const next = [...new Set(String(f['filter_tags']).split(',').flatMap(to))].join(',')
      if (next !== f['filter_tags']) folders = !!db.run('UPDATE smart_folders SET filter_tags = ? WHERE id = ?', [next, f['id']])
    }
    let views = false
    for (const v of db.all('SELECT id, scope, config FROM saved_views')) {
      const scope = String(v['scope'])
      const nextScope = scope.startsWith('tag:') ? `tag:${to(scope.slice(4))[0]}` : scope
      const nextConfig = renameInConfig(String(v['config']), to)
      if (nextScope !== scope || nextConfig !== v['config']) views = !!db.run('UPDATE saved_views SET scope = ?, config = ? WHERE id = ?', [nextScope, nextConfig, v['id']])
    }
    if (folders) this.ctx.changed('smartFolders')
    if (views) this.ctx.changed('views')
  }

  private notify(): void {
    this.ctx.changed('tags')
    this.ctx.changed('entries')
  }
}
