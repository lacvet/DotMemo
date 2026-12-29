/**
 * 예전 앱(4.x)의 저장한 검색을 스마트 폴더로 옮긴다. 원래 설정 값은 읽기만 해서 예전 앱으로 돌아가도 그대로다.
 * 형식: 항목은 U+001F로 나누고, 항목 하나는 `표시이름 U+001E 검색어|프로젝트 id|태그|부터|까지`다. 더 옛 키는 검색어만 적었다.
 * 폴더의 id는 저장한 값에서 정해져 두 컴퓨터가 각자 옮겨도 맞추면 하나다. 한 번 다룬 것은 적어 두어, 지운 폴더를 다시 만들지 않는다.
 */
import { createHash } from 'node:crypto'
import type { Sqlite } from '../db/sqlite'
import { parseQuery } from './search'

export const MOVED_KEY = 'v5_saved_searches'
/** 예전 앱이 남기던 수 */
const MAX = 10

export interface SavedSearch { name: string; query: string; project: string; tag: string; after: string; before: string; source: string }
export interface Moved {
  made: number
  /** 옮기지 못한 검색의 이름. 깨졌거나, 없는 프로젝트나 태그를 가리키거나, 옮길 조건이 하나도 없다 */
  skipped: string[]
  /** 옮겼지만 빠지거나 뜻이 달라진 조건이 있는 검색의 이름 */
  partly: string[]
}

export function readSavedSearches(v2: string, old: string): SavedSearch[] {
  const items = (raw: string): string[] => raw.split('\u001F').filter((x) => x !== '').slice(0, MAX)
  const bare = (query: string): SavedSearch => ({ name: query, query, project: '', tag: '', after: '', before: '', source: query })
  if (!v2) return items(old).map(bare)
  return items(v2).map((source) => {
    const at = source.indexOf('\u001E')
    if (at <= 0) return bare(source)
    const parts = source.slice(at + 1).split('|')
    // 검색어에 '|'가 있을 수 있어 뒤의 네 칸을 먼저 뗀다
    const [project = '', tag = '', after = '', before = ''] = parts.length > 4 ? parts.splice(-4) : parts.splice(1)
    return { name: source.slice(0, at), query: parts.join('|'), project, tag, after, before, source }
  })
}

const idOf = (source: string): string => {
  const h = createHash('sha256').update(`saved-search\u0000${source}`).digest('hex')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`
}
/** 이미 다룬 id. 값이 깨졌으면 없는 것으로 읽는다. 폴더의 id가 같아 둘로 늘지는 않는다 */
const handledIn = (raw: string): string[] => {
  try {
    const list: unknown = JSON.parse(raw || '[]')
    return Array.isArray(list) ? list.filter((x): x is string => typeof x === 'string') : []
  } catch { return [] }
}
const day = (s: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(s)

interface Named { id: string; name: string }
/** projectOf: 저장한 프로젝트 id가 지금 DB의 어느 것인지. 합친 뒤에는 id가 바뀌었을 수 있다. handled: 가져온 데이터가 이미 다룬 것 */
export function moveSavedSearches(db: Sqlite, list: readonly SavedSearch[], projectOf: (id: string) => string = (id) => id, handled: readonly string[] = []): Moved {
  const out: Moved = { made: 0, skipped: [], partly: [] }
  const done = new Set<string>([...handledIn(setting(db, MOVED_KEY)), ...handled])
  const projects = db.all<Named>('SELECT id, name FROM projects')
  const tags = db.all<Named>('SELECT id, name FROM tags')
  const same = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase()
  list.forEach((s, i) => {
    const id = idOf(s.source)
    if (done.has(id)) return
    done.add(id)
    const q = parseQuery(s.query)
    const wanted = s.project ? projects.find((p) => p.id === projectOf(s.project)) : undefined
    const written = q.project ? projects.find((p) => p.id === q.project || same(p.name, q.project!)) : undefined
    const tagWanted = s.tag || q.tag || ''
    const tag = tagWanted ? tags.find((t) => same(t.name, tagWanted))?.name ?? (tags.some((t) => t.name.toLowerCase().startsWith(`${tagWanted.toLowerCase()}/`)) ? tagWanted : undefined) : undefined
    const after = s.after || q.after || ''
    const before = s.before || q.before || ''
    if ((s.project && !wanted) || (q.project && !written) || (tagWanted && !tag) || (after && !day(after)) || (before && !day(before))) return void out.skipped.push(s.name)
    const project = wanted ?? written
    const keyword = [...q.terms, ...q.title, ...q.body].join(' ')
    if (!project && !tag && !after && !before && !keyword && !q.status && !q.priority) return void out.skipped.push(s.name)
    // 스마트 폴더에 없는 조건, 같은 종류를 둘 다 적은 것, 낱말 여럿(폴더는 적은 그대로의 말을 찾는다)
    const lost = q.not.length || q.title.length || q.body.length || q.due || q.updatedAfter || q.updatedBefore || q.favorite || q.attachment || q.archive !== 'active'
      || q.terms.length + q.title.length + q.body.length > 1 || (wanted && written && wanted.id !== written.id) || (s.tag && q.tag && !same(s.tag, q.tag))
    if (lost) out.partly.push(s.name)
    // 같은 이름의 프로젝트가 있으면 id로 적는다. 예전 앱처럼 이름으로 적는 것이 기본이다
    const filterProject = project ? (projects.filter((p) => same(p.name, project.name)).length > 1 ? project.id : project.name) : null
    const name = (project ? s.name.replace(' [프로젝트]', ` [${project.name}]`) : s.name).trim() || s.source
    out.made += db.run(
      `INSERT OR IGNORE INTO smart_folders (id,name,filter_project,filter_tags,filter_date_from,filter_date_to,filter_keyword,filter_status,filter_priority,sort_order)
       VALUES (?,?,?,?,?,?,?,?,?,?)`, [id, name, filterProject, tag ?? null, after || null, before || null, keyword || null, q.status ?? null, q.priority ?? null, 1000 + i])
  })
  db.run('INSERT INTO app_settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', [MOVED_KEY, JSON.stringify([...done])])
  return out
}
/** 글이 아닌 값(숫자, 이진 자료)은 없는 것으로 읽는다 */
function setting(db: Sqlite, key: string, from = 'main'): string {
  const value = db.get<{ value: unknown }>(`SELECT value FROM ${from}.app_settings WHERE key = ?`, [key])?.value
  return typeof value === 'string' ? value : ''
}
const saved = (db: Sqlite, from?: 'src'): SavedSearch[] => readSavedSearches(setting(db, 'saved_searches_v2', from), setting(db, 'saved_searches', from))

/** 앱이 처음 열 때 한 번. 표시가 있으면 아무것도 읽지 않는다. 옮기지 못해도 앱은 열린다. 표시가 남지 않아 다음에 열 때 다시 한다 */
export function moveOwnSavedSearches(db: Sqlite): void {
  if (db.get('SELECT 1 AS x FROM app_settings WHERE key = ?', [MOVED_KEY])) return
  try {
    db.tx(() => void moveSavedSearches(db, saved(db)))
  } catch (e) {
    console.error('[saved-search] 저장한 검색을 옮기지 못했습니다', e)
  }
}
/** 다른 데이터를 합칠 때. 원본은 src로 붙어 있고 pmap이 원본의 프로젝트 id를 지금의 것으로 바꾼다 */
export function moveMergedSearches(db: Sqlite): Moved {
  return moveSavedSearches(db, saved(db, 'src'), (id) => db.get<{ dst: string }>('SELECT dst FROM pmap WHERE src = ?', [id])?.dst ?? id, handledIn(setting(db, MOVED_KEY, 'src')))
}
