/** 맞출 항목을 DB에서 읽고 쓴다. 컴퓨터마다 다른 값(경로, 수정 시각, 파생 값)은 비교에서 뺀다. */
import { createHash, randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { basename } from 'node:path'
import { countWords } from '../../../shared/text'
import type { Core } from '../../core'
import type { Row } from '../../db/sqlite'
import { safeFileName } from '../../repos/attachments'
import { forgetPlaces } from '../../repos/places'
import { seedTemplates } from '../data/source'
import { type Fields, stable, type Value } from './merge'
import type { Kind, SyncStore } from './store'
import type { Wire } from './folder'

/** 비교하지 않고 함께 보내는 값 */
export interface Item {
  fields: Fields
  /** 기록에만 있다 */
  content?: string
  created?: string
  updated?: string
}
export const itemOf = (w: Wire): Item | null =>
  w.fields && { fields: w.fields, ...(w.kind === 'entry' && { content: w.content ?? '' }), created: w.created, updated: w.updated }
export const DELETED = 'deleted'
/**
 * 맞추기가 나온 뒤에 늘어난 기록의 값. 기록에 맞출 값을 더할 때는 **새 묶음으로 맨 뒤에** 넣는다. 묶음의 수가 '아는 값의 세대'다.
 *
 * 이 값을 모르는 버전에서 받은 기록은 앱을 올린 뒤에도 비어 있다. 그대로 올리면 상대의 값을 지우므로 '모름'과 '비어 있음'을 나눈다.
 * 묶음의 이름이 하나도 없으면 모르는 것이고, 이름이 있고 null이면 지운 것이다.
 */
const ADDED: Record<string, string>[] = [
  // 5.4의 회의 시간
  { start: 'start_time', end: 'end_time' },
  // 5.12.3에서 늘어난 값은 없다. 고친 첨부를 새 첨부로 바꾸어 알리는 것을 안다(edited.ts)
  {},
  // 5.12.4에서 늘어난 값은 없다. 알린 첨부의 파일이 폴더에서 없어졌으면 날마다 한 번 보고 다시 올린다
  {}
]
const GROUPS = ADDED.map((g) => Object.keys(g))
const LATER = new Set(GROUPS.flat())
/** 상대의 세대가 올라가면 상대가 버렸던 값을 한 번 다시 올린다 */
export const KNOWS = ADDED.length
/** 고친 첨부를 주고받을 수 있는 세대 */
export const SWAPS = 2
/** 없어진 파일을 스스로 다시 올리는 세대. 모두 이 세대여야 폴더의 파일을 치운다 */
export const REFILLS = 3
/** 한 세대에서 다른 세대로 올라가며 기록의 값이 늘었는지 */
export const grown = (from: number, to: number): boolean => GROUPS.slice(from, to).some((g) => g.length)
const without = (f: Fields, drop: (k: string, v: Value) => boolean): Fields => Object.fromEntries(Object.entries(f).filter(([k, v]) => !drop(k, v)))

/** 모두 비어 있고, 전에 알던 내용(seen)에도 없던 묶음은 모르는 것이므로 뺀다 */
export function trim<T extends Item | null>(i: T, ...seen: (Fields | null | undefined)[]): T {
  if (!i) return i
  const unknown = GROUPS.filter((g) => g.some((k) => k in i.fields) && g.every((k) => (i.fields[k] ?? null) === null) && !seen.some((f) => f && g.some((k) => k in f))).flat()
  return unknown.length ? { ...i, fields: without(i.fields, (k) => unknown.includes(k)) } : i
}
/** 모르는 묶음은 상대의 값으로 채운다. 속성(props)은 이름이 없는 것이 지웠다는 뜻이라 mergeFields에서 할 수 없다 */
export function fill(f: Fields, other: Fields): Fields {
  const missing = GROUPS.filter((g) => !g.some((k) => k in f)).flat()
  return { ...f, ...without(other, (k) => !missing.includes(k)) }
}
/** 상대가 모르는 값을 이 컴퓨터가 갖고 있는지 */
export const holdsMore = (mine: Fields, theirs: Fields): boolean => GROUPS.some((g) => !g.some((k) => k in theirs) && g.some((k) => (mine[k] ?? null) !== null))

/** 같은 첨부의 파일이 이 컴퓨터에는 있고(mine) 상대에게는 없는지(theirs) */
export const lacksFile = (mine: Fields | null | undefined, theirs: Fields): boolean =>
  theirs['path'] === null && typeof mine?.['path'] === 'string' && typeof theirs['sha'] === 'string' && mine['sha'] === theirs['sha']

/** 늘어난 값은 비어 있으면 요약값에 넣지 않는다. 값을 모르는 버전이 올린 기록과 같은 것으로 보아야 한다 */
const known = (f: Fields): Fields => without(f, (k, v) => v === null && LATER.has(k))
export const hashOf = (i: Item | null): string => (i ? createHash('sha1').update(stable(known(i.fields))).update('\0').update(i.content ?? '').digest('hex') : DELETED)

interface Table {
  name: string
  /** 이름 → 컬럼 */
  cols: Record<string, string>
  /** 다른 항목을 가리키는 값 */
  refs?: Record<string, Kind>
}
const TABLES: Partial<Record<Kind, Table>> = {
  template: { name: 'templates', cols: { name: 'name', content: 'content' } },
  project: { name: 'projects', cols: { name: 'name', parent: 'parent_id', color: 'color', icon: 'icon', status: 'status', pinned: 'is_pinned', order: 'sort_order', template: 'default_template_id' }, refs: { parent: 'project', template: 'template' } },
  property: { name: 'property_defs', cols: { project: 'project_id', name: 'name', type: 'type', options: 'options', order: 'sort_order' }, refs: { project: 'project' } },
  reminder: { name: 'reminders', cols: { entry: 'entry_id', title: 'title', at: 'remind_at', done: 'is_done' }, refs: { entry: 'entry' } },
  recurring: { name: 'recurring_templates', cols: { template: 'template_id', project: 'project_id', type: 'recur_type', days: 'recur_days', enabled: 'is_enabled' }, refs: { template: 'template', project: 'project' } },
  folder: {
    name: 'smart_folders',
    cols: { name: 'name', project: 'filter_project', tags: 'filter_tags', from: 'filter_date_from', to: 'filter_date_to', keyword: 'filter_keyword', status: 'filter_status', priority: 'filter_priority', order: 'sort_order' }
  },
  view: { name: 'saved_views', cols: { scope: 'scope', name: 'name', type: 'type', config: 'config', order: 'sort_order' } },
  entry: {
    name: 'entries',
    cols: {
      title: 'title', date: 'entry_date', project: 'project_id', parent: 'parent_id', icon: 'icon', cover: 'cover', status: 'status', priority: 'priority', pinned: 'is_pinned', favorite: 'is_favorite',
      archived: 'is_archived', locked: 'is_locked', goal: 'word_goal', order: 'sort_order', trashed: 'deleted_at',
      ...Object.assign({}, ...ADDED)
    },
    refs: { project: 'project', parent: 'entry' }
  }
}
const HAS_UPDATED = new Set<Kind>(['project', 'entry'])
const seeds = seedTemplates()

export class Items {
  /** 새 첨부 파일의 요약값. 큰 파일일 수 있어 미리 계산해 둔다 */
  readonly shas = new Map<string, string | null>()
  /** 지금 받는 묶음에서 생기거나 되살아날 항목(`종류:id`). 가리키는 값을 비우지 않는다 */
  coming = new Set<string>()

  constructor(private core: Core, private store: SyncStore) {}

  read(kind: Kind, id: string): Item | null {
    const { db } = this.core
    if (kind === 'tag') {
      const r = db.get('SELECT color, created_at FROM tags WHERE LOWER(name) = ?', [id])
      return r ? { fields: { color: r['color'] }, created: r['created_at'] } : null
    }
    if (kind === 'snippet') {
      const body = existsSync(this.core.paths.snippets) ? this.core.snippets.stored()[id] : undefined
      return body === undefined ? null : { fields: { body } }
    }
    if (kind === 'attachment') {
      const r = db.get('SELECT * FROM attachments WHERE id = ?', [id])
      if (!r) return null
      const file = this.core.attachments.resolvePath(r['file_path'], r['entry_id'])
      // 첨부 하나의 내용은 바뀌지 않는다. 고친 파일은 새 첨부가 되므로 처음 계산한 요약값을 계속 쓴다
      const sha = this.shas.get(id) ?? this.store.get(kind, id)?.fields?.['sha'] ?? null
      return { fields: { entry: r['entry_id'], name: r['file_name'], path: file ? this.core.attachments.toRef(file).normalize('NFC') : null, type: r['mime_type'], size: r['file_size'], sha }, created: r['created_at'] }
    }
    const t = TABLES[kind]!
    const r = db.get(`SELECT * FROM ${t.name} WHERE id = ?`, [id])
    if (!r) return null
    const fields: Fields = {}
    for (const [k, c] of Object.entries(t.cols)) fields[k] = r[c] === '' && c !== 'title' && c !== 'name' && c !== 'content' ? null : (r[c] ?? null)
    const item: Item = { fields, created: r['created_at'], ...(HAS_UPDATED.has(kind) && { updated: r['updated_at'] }) }
    if (kind === 'entry') {
      fields['tags'] = db.all('SELECT LOWER(t.name) AS n FROM entry_tags et JOIN tags t ON t.id = et.tag_id WHERE et.entry_id = ? ORDER BY 1', [id]).map((x) => x['n'] as string)
      fields['props'] = Object.fromEntries(db.all('SELECT property_id, value FROM property_values WHERE entry_id = ? ORDER BY 1', [id]).map((x) => [x['property_id'], x['value']]))
      item.content = r['content']
    }
    return item
  }

  /**
   * 알릴 내용. was: 마지막으로 맞춘 내용. known: 다른 컴퓨터도 아는 첨부인지. 그런 첨부의 파일이 이 컴퓨터에만 없으면 알고 있던 자리를 그대로 적는다.
   * 그러지 않으면 새로 잇는 컴퓨터가 파일 없는 첨부를 받는다
   */
  current(kind: Kind, id: string, was: Fields | null | undefined, known: boolean): Item | null {
    const cur = trim(this.read(kind, id), was)
    return cur && known && lacksFile(was, cur.fields) ? { ...cur, fields: { ...cur.fields, path: was?.['path'] ?? null } } : cur
  }

  /** 첨부의 지금 요약값 */
  shaOf(id: string): string | null {
    const sha = this.shas.get(id) ?? this.store.get('attachment', id)?.fields?.['sha']
    return typeof sha === 'string' ? sha : null
  }

  /** 새 첨부와, 지웠다가 되돌려 요약값이 남아 있지 않은 첨부 */
  unhashed(id: string): boolean {
    return !this.shas.has(id) && (this.store.get('attachment', id)?.hash ?? DELETED) === DELETED
      && !!this.core.db.get('SELECT 1 AS x FROM attachments WHERE id = ?', [id])
  }

  /** 늘어난 값이 채워진 기록 */
  withAdded(): string[] {
    return this.core.db.all<{ id: string }>(`SELECT id FROM entries WHERE ${ADDED.flatMap((g) => Object.values(g)).map((c) => `${c} IS NOT NULL`).join(' OR ')}`).map((r) => r.id)
  }

  /** 손대지 않은 기본 템플릿은 어느 컴퓨터에나 있으므로 보내지 않는다 */
  isSeed(kind: Kind, id: string, i: Item | null): boolean {
    return kind === 'template' && !!i && seeds.get(id) === `${i.fields['name']}\n${i.fields['content']}`
  }

  /**
   * 받은 내용을 DB에 쓴다. 외래 키 검사를 끈 상태에서 부른다: 가리키는 항목이 아직 도착하지 않았을 수 있다.
   * 이미 지워진 항목을 가리키는 값만 비우고, 비운 것(`종류:id`)을 돌려준다.
   */
  write(kind: Kind, id: string, i: Item): string[] {
    const { db } = this.core
    const f = i.fields
    const gone: string[] = []
    const isGone = (k: Kind, x: string): boolean => this.isGone(k, x) && !!gone.push(`${k}:${x}`)
    if (kind === 'tag') {
      if (!db.run('UPDATE tags SET color = ? WHERE LOWER(name) = ?', [text(f['color'], '#94A3B8'), id])) db.run('INSERT INTO tags (id,name,color) VALUES (?,?,?)', [randomUUID(), id, text(f['color'], '#94A3B8')])
      return gone
    }
    if (kind === 'snippet') {
      this.core.snippets.put(id, text(f['body']))
      return gone
    }
    const t = TABLES[kind]!
    const row: Row = {}
    for (const [k, c] of Object.entries(t.cols)) {
      if (f[k] === undefined) continue // 더 새 버전에서 없앴거나 상대가 모르는 값
      const v = f[k] as string | number | null
      row[c] = t.refs?.[k] && typeof v === 'string' && isGone(t.refs[k], v) ? null : v
    }
    const cur = db.get(`SELECT * FROM ${t.name} WHERE id = ?`, [id])
    for (const [c, v] of Object.entries(row)) if (v === null && NOT_NULL.has(c)) delete row[c]
    if (kind === 'recurring' && !row['template_id']) {
      db.run('DELETE FROM recurring_templates WHERE id = ?', [id])
      return gone
    }
    if (kind === 'entry') row['word_count'] = countWords(i.content ?? '')
    if (kind === 'entry') row['content'] = i.content ?? ''
    if (cur) {
      const changed = Object.entries(row).filter(([c, v]) => cur[c] !== v)
      if (changed.length) db.run(`UPDATE ${t.name} SET ${changed.map(([c]) => `"${c}" = ?`).join(', ')} WHERE id = ?`, [...changed.map(([, v]) => v), id])
    } else {
      if (i.created) row['created_at'] = i.created
      const c = ['id', ...Object.keys(row)]
      db.run(`INSERT INTO ${t.name} (${c.map((x) => `"${x}"`).join(',')}) VALUES (${c.map(() => '?').join(',')})`, [id, ...Object.values(row)])
    }
    if (kind === 'entry') this.writeEntry(id, i, isGone, (cur?.['content'] as string | undefined) ?? null)
    if (i.updated && HAS_UPDATED.has(kind)) db.run(`UPDATE ${t.name} SET updated_at = ? WHERE id = ?`, [i.updated, id])
    return gone
  }

  /** 첨부는 파일을 제자리에 둔 뒤에 적는다. file이 null이면 원본 컴퓨터에도 파일이 없다 */
  writeAttachment(id: string, i: Item, file: string | null): void {
    const f = i.fields
    const name = safeFileName(text(f['name']))
    this.core.db.run('INSERT OR REPLACE INTO attachments (id,entry_id,file_name,file_path,mime_type,file_size,created_at) VALUES (?,?,?,?,?,?,?)', [
      id, text(f['entry']), file ? basename(file) : name, file ?? `${safeFileName(text(f['entry']))}/${name}`, text(f['type'], 'application/octet-stream'), Number(f['size']) || 0, i.created ?? new Date().toISOString()
    ])
  }

  private writeEntry(id: string, i: Item, isGone: (kind: Kind, id: string) => boolean, before: string | null): void {
    const { db } = this.core
    const have = db.all('SELECT LOWER(t.name) AS n FROM entry_tags et JOIN tags t ON t.id = et.tag_id WHERE et.entry_id = ? ORDER BY 1', [id]).map((x) => x['n'] as string)
    const want = (i.fields['tags'] ?? []) as string[]
    if (stable(have) !== stable(want)) this.core.tags.setForEntry(id, want)
    const props = (i.fields['props'] ?? {}) as Record<string, string>
    for (const r of db.all('SELECT property_id FROM property_values WHERE entry_id = ?', [id])) if (!(r['property_id'] in props)) db.run('DELETE FROM property_values WHERE entry_id = ? AND property_id = ?', [id, r['property_id']])
    for (const [p, v] of Object.entries(props)) if (!isGone('property', p)) db.run('INSERT INTO property_values (entry_id, property_id, value) VALUES (?,?,?) ON CONFLICT(entry_id, property_id) DO UPDATE SET value = excluded.value WHERE value <> excluded.value', [id, p, v])
    this.core.entries.contentReplaced(id, i.content ?? '', before)
  }

  private isGone(kind: Kind, id: string): boolean {
    return !this.coming.has(`${kind}:${id}`) && this.store.get(kind, id)?.hash === DELETED
  }

  /** 다른 컴퓨터에서 지운 항목을 지운다. 외래 키 검사를 켠 상태에서 부른다. */
  erase(kind: Kind, id: string): void {
    const { db } = this.core
    if (kind === 'tag') db.run('DELETE FROM tags WHERE LOWER(name) = ? AND NOT EXISTS (SELECT 1 FROM entry_tags WHERE tag_id = tags.id)', [id])
    else if (kind === 'snippet') {
      if (this.read(kind, id)) this.core.snippets.remove(id)
    } else if (kind === 'attachment') this.core.attachments.remove(id)
    else if (kind === 'entry') {
      db.run('DELETE FROM entries WHERE id = ?', [id])
      this.core.attachments.cleanup([id])
      forgetPlaces(this.core, [id])
    } else db.run(`DELETE FROM ${TABLES[kind]!.name} WHERE id = ?`, [id])
  }

  private parentOf(kind: 'entry' | 'project', id: string): string | null {
    return this.core.db.get<{ parent_id: string | null }>(`SELECT parent_id FROM ${TABLES[kind]!.name} WHERE id = ?`, [id])?.parent_id ?? null
  }
  /** 위로 몇 단계가 있는지. 서로의 하위인 것이 있어도 끝난다 */
  depth(kind: Kind, id: string): number {
    if (kind !== 'entry' && kind !== 'project') return 0
    const seen = new Set([id])
    for (let p = this.parentOf(kind, id); p && !seen.has(p); p = this.parentOf(kind, p)) seen.add(p)
    return seen.size - 1
  }
  /** 두 컴퓨터에서 동시에 옮겨 서로의 하위가 된 기록·프로젝트를 풀어 준다 */
  breakCycles(kind: 'entry' | 'project', ids: Iterable<string>): void {
    const table = TABLES[kind]!.name
    const parent = (id: string): string | null => this.parentOf(kind, id)
    for (const id of [...ids].sort()) {
      const seen = new Set([id])
      for (let p = parent(id); p; p = parent(p)) {
        if (!seen.has(p)) { seen.add(p); continue }
        // 순환하는 무리에서 id가 가장 작은 것만 최상위로 올린다. 어느 컴퓨터에서나 같다
        const loop = [p]
        for (let q = parent(p); q && q !== p; q = parent(q)) loop.push(q)
        this.core.db.run(`UPDATE ${table} SET parent_id = NULL WHERE id = ?`, [loop.sort()[0]!])
        break
      }
    }
  }
}

/** 비울 수 없는 컬럼. 빈 값이 오면 지금 값이나 기본값을 쓴다 */
const NOT_NULL = new Set(['title', 'name', 'content', 'color', 'options', 'config', 'sort_order', 'status', 'priority', 'entry_date', 'type', 'recur_type'])
const text = (v: Value | undefined, fallback = ''): string => (typeof v === 'string' ? v : fallback)
