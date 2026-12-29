/**
 * 준비된 원본(StagedSource)을 데이터 폴더에 합친다.
 * 원칙: 없는 것만 추가하고, 같은 id의 내용이 다르면 현재 것을 지키며 가져온 본문은 버전 기록으로 남긴다.
 * 여러 번 가져와도 결과가 같도록 새 id는 모두 내용에서 계산한다.
 */
import { listed as joined, tr } from '../../../shared/i18n'
import { constants, existsSync, mkdirSync, readFileSync, renameSync, rmSync, rmdirSync, writeFileSync } from 'node:fs'
import { copyFile, rm, stat } from 'node:fs/promises'
import { dirname, isAbsolute, join, parse } from 'node:path'
import type { ImportReport } from '../../../shared/types'
import { LANG_KEY } from '../../../shared/i18n/langs'
import { dirKey, globalKeysOf, TOOLS } from '../../../shared/tools/registry'
import { applyPragmas } from '../../db/migrate'
import type { Row, Sqlite } from '../../db/sqlite'
import { Sqlite as Db } from '../../db/sqlite'
import { folderUsed } from '../../repos/attachments'
import { moveMergedSearches } from '../../repos/saved-searches'
import { ensureSpace, layout, listFiles, moveFile, type ProgressFn, sha256File, stableId } from './files'
import { registerFiles, resolver, seedTemplates, type StagedSource } from './source'
import { addVideos, videoNotes } from './videos'
import { bringVoices } from './voices'
import { targetPath } from './zip'

/** 다른 컴퓨터의 값이 의미 없거나 충돌을 일으키는 설정 */
const LOCAL_KEYS = new Set([
  'schema_version', 'v5_schema_version', 'v5_recent_backups', 'v5_fts_stale', 'v5_backup_hint_closed', 'v5_tasks_numbered', 'v5_meeting_template',
  LANG_KEY, 'v5_link_servers', 'v5_tabs', 'v5_places', 'v5_sidebar', 'v5_launch_at_login', 'v5_global_capture_shortcut', 'v5_menubar', 'v5_file_search', 'v5_forms', 'last_seen_version',
  ...globalKeysOf(TOOLS).map((k) => k.setting), ...TOOLS.map((t) => dirKey(t.id))
])
const PATH_KEYS = new Set(['backup_default_path', 'auto_backup_path', 'v5_backup_second_dir', 'custom_preview_css'])
/** 새 DB를 만들 때 들어가는 값. 사용자가 고른 값이 아니므로 원본의 값으로 바꿔도 된다. */
const SEEDED: Record<string, string> = { theme: 'SystemAuto', last_project_id: '' }

export interface MergeArgs {
  /** 합칠 DB와 첨부가 있는 폴더 */
  dataDir: string
  source: StagedSource
  /** DB에 적을 첨부 경로의 기준 폴더. 준비 폴더에 합치는 경우 최종 데이터 폴더를 준다. */
  finalDir?: string
}

const listed = (names: string[], max = 5): string => more(names.slice(0, max).map((n) => `'${n || tr('제목 없음')}'`), names.length - max)
const more = (shown: string[], n: number): string => (n > 0 ? tr('{names} 외 {n}건', { names: joined(shown), n }) : joined(shown))

export async function mergeInto(a: MergeArgs, progress: ProgressFn = () => {}): Promise<ImportReport> {
  const to = layout(a.dataDir)
  const s = a.source
  const report: ImportReport = { entries: 0, projects: 0, tags: 0, attachments: 0, templates: 0, skipped: 0, warnings: [...s.warnings] }
  await registerFiles(s)
  const db = new Db(to.db)
  const copied: string[] = []
  try {
    applyPragmas(db)
    db.run('ATTACH ? AS src', [s.db])
    const conflicts = compareEntries(db, report)
    progress(5, tr('첨부 파일 복사 중'))
    const files = await copyAttachments(db, s, to.attachments, copied, report, (n) => progress(5 + Math.round(n * 0.6), tr('첨부 파일 복사 중')))
    progress(70, tr('기록 추가 중'))
    db.tx(() => {
      mapProjects(db)
      mapTags(db)
      const templates = mapTemplates(db, s.templateIds, report)
      insertAll(db, templates, report)
      bringVoices(db, 's.entry_id IN (SELECT id FROM new_e)', (id) => id, (id) => id)
      insertAttachments(db, s, to.attachments, a.finalDir ? layout(a.finalDir).attachments : to.attachments, files, report)
      for (const c of conflicts) db.run('INSERT OR IGNORE INTO snapshots (id,entry_id,content,created_at) VALUES (?,?,?,?)', [stableId('conflict', c.id, c.content), c.id, c.content, c.updated_at])
      mergeSettings(db, report)
      mergeSearches(db, report)
    })
    db.exec('DETACH src')
    db.exec('PRAGMA wal_checkpoint(PASSIVE)')
  } catch (e) {
    rmSync(copying(to.attachments), { force: true })
    for (const f of copied) {
      rmSync(f, { force: true })
      try {
        rmdirSync(dirname(f)) // 비어 있을 때만 지워진다
      } catch {
        /* 다른 파일이 남아 있는 폴더 */
      }
    }
    throw e
  } finally {
    db.close()
  }
  mergeSnippets(s.snippets, to.snippets, report)
  if (s.videos) report.warnings.push(...videoNotes(await addVideos(s.videos, a.dataDir)))
  if (s.encryption) report.warnings.push(tr('원본에 잠금 비밀번호가 설정되어 있지만 가져오지 않았습니다. 필요하면 설정에서 새로 지정하세요.'))
  progress(100, tr('가져오기 완료'))
  return report
}

// ── 기록 비교 ──
interface Conflict { id: string; content: string; updated_at: string }
function compareEntries(db: Sqlite, report: ImportReport): Conflict[] {
  const same = db.all(`SELECT s.id, s.title AS st, d.title AS dt, s.deleted_at IS NOT NULL AS sdel, d.deleted_at IS NOT NULL AS ddel,
      REPLACE(s.content, char(13), '') <> REPLACE(d.content, char(13), '') AS body, s.updated_at,
      (s.entry_date <> d.entry_date OR s.status <> d.status OR s.priority <> d.priority OR s.is_favorite <> d.is_favorite OR s.is_pinned <> d.is_pinned OR s.is_archived <> d.is_archived) AS props
    FROM src.entries s JOIN main.entries d ON d.id = s.id`)
  report.skipped = same.length
  const body = same.filter((r) => r['body'])
  const title = same.filter((r) => !r['body'] && r['st'] !== r['dt'])
  const props = same.filter((r) => !r['body'] && r['st'] === r['dt'] && r['props'])
  const trashed = same.filter((r) => r['ddel'] && !r['sdel'])
  if (body.length) report.warnings.push(tr('이미 있는 기록 {n}건은 내용이 달라 현재 내용을 지켰습니다. 가져온 내용은 각 기록의 버전 기록에 추가했습니다: {names}', { n: body.length, names: listed(body.map((r) => r['dt'])) }))
  if (title.length) report.warnings.push(tr('이미 있는 기록 {n}건은 제목이 달라 현재 제목을 지켰습니다: {names}', { n: title.length, names: more(title.slice(0, 5).map((r) => tr("'{now}' (원본: '{was}')", { now: r['dt'], was: r['st'] })), title.length - 5) }))
  if (props.length) report.warnings.push(tr('이미 있는 기록 {n}건은 날짜·상태·고정 같은 속성이 달라 현재 값을 지켰습니다: {names}', { n: props.length, names: listed(props.map((r) => r['dt'])) }))
  if (trashed.length) report.warnings.push(tr('원본에 있는 기록 {n}건은 현재 휴지통에 있어 그대로 두었습니다: {names}', { n: trashed.length, names: listed(trashed.map((r) => r['dt'])) }))
  return body.map((r) => ({ id: r['id'], updated_at: r['updated_at'], content: db.get('SELECT content FROM src.entries WHERE id = ?', [r['id']])!['content'] }))
}

// ── 첨부 ──
/** 복사하는 중인 파일. 도중에 꺼져도 덜 복사된 파일이 본문이 가리키는 이름으로 남지 않게 한다 */
export const copying = (dest: string): string => join(dest, '.copying.tmp')
/** 원본 파일 → 복사된 파일. 같은 이름의 다른 파일이 있으면 번호를 붙인다. */
async function copyAttachments(db: Sqlite, s: StagedSource, dest: string, copied: string[], report: ImportReport, progress: (percent: number) => void): Promise<Map<string, string>> {
  const map = new Map<string, string>()
  if (!s.attachments) return map
  const ids = new Set<string>(db.all('SELECT id FROM src.entries').map((r) => r['id']))
  const folders = new Map<string, boolean>()
  // 기록이 없어도 다른 곳에서 쓰는 폴더는 옮긴다
  const wanted = (dir: string): boolean => {
    let v = folders.get(dir)
    if (v === undefined) {
      v = ids.has(dir) || folderUsed(db, dir, { schema: 'src' })
      folders.set(dir, v)
    }
    return v
  }
  const all = (await listFiles(s.attachments)).filter((f) => f.rel.includes('/'))
  const files = all.filter((f) => wanted(f.rel.split('/')[0]!))
  if (files.length < all.length) report.warnings.push(tr('어느 기록에도 속하지 않는 첨부 파일 {n}개는 가져오지 않았습니다.', { n: all.length - files.length }))
  const total = files.reduce((n, f) => n + f.size, 0)
  mkdirSync(dest, { recursive: true })
  await ensureSpace(dest, total)
  let done = 0
  let renamed = 0
  for (const f of files) {
    const first = targetPath(dest, f.rel)
    const { dir, name, ext } = parse(first)
    for (let i = 0; ; i++) {
      const to = i ? join(dir, `${name}_${i}${ext}`) : first
      if (!existsSync(to)) {
        mkdirSync(dir, { recursive: true })
        copied.push(to)
        const tmp = copying(dest)
        await rm(tmp, { force: true })
        await copyFile(f.path, tmp, constants.COPYFILE_FICLONE)
        if ((await stat(tmp)).size !== f.size) throw new Error(tr('첨부 파일이 덜 복사되었습니다: {name}', { name: f.rel }))
        await moveFile(tmp, to)
        map.set(f.path, to)
        if (i) renamed++
        break
      }
      if ((await stat(to)).size === f.size && (await sha256File(to)) === (await sha256File(f.path))) {
        map.set(f.path, to)
        break
      }
    }
    done += f.size
    progress(total ? (100 * done) / total : 100)
  }
  if (renamed) report.warnings.push(tr('이름이 같지만 내용이 다른 첨부 파일 {n}개는 이름 뒤에 번호를 붙여 추가했습니다.', { n: renamed }))
  return map
}

function insertAttachments(db: Sqlite, s: StagedSource, dest: string, finalRoot: string, files: Map<string, string>, report: ImportReport): void {
  const from = resolver(s.attachments ?? dest)
  const cur = resolver(dest)
  // 구버전 ZIP에는 첨부의 id가 없어 폴더에서 다시 가져오면 id가 다르다. 같은 파일을 가리키는 행이 있으면 건너뛴다.
  const known = new Set(db.all('SELECT a.entry_id, a.file_path FROM main.attachments a WHERE a.entry_id IN (SELECT entry_id FROM src.attachments)').map((r) => cur.resolvePath(r['file_path'], r['entry_id'])))
  let missing = 0
  for (const r of db.all('SELECT * FROM src.attachments WHERE id NOT IN (SELECT id FROM main.attachments) AND entry_id IN (SELECT id FROM src.entries) ORDER BY created_at, rowid')) {
    const file = s.attachments ? from.resolvePath(r['file_path'], r['entry_id']) : null
    const to = (file && files.get(file)) ?? null
    if (to && known.has(to)) continue
    if (to) known.add(to)
    else missing++
    const path = to ? join(finalRoot, ...cur.toRef(to).split('/')) : r['file_path']
    report.attachments += db.run('INSERT INTO main.attachments (id,entry_id,file_name,file_path,mime_type,file_size,created_at) VALUES (?,?,?,?,?,?,?)', [r['id'], r['entry_id'], r['file_name'], path, r['mime_type'], r['file_size'], r['created_at']])
  }
  if (missing) report.warnings.push(tr('첨부 {n}개는 원본에서 파일을 찾을 수 없어 목록만 가져왔습니다.', { n: missing }))
}

// ── id 대응 ──
export const key = (v: unknown): string => String(v ?? '').normalize('NFC').trim().toLowerCase()

export function mapProjects(db: Sqlite): void {
  db.exec('CREATE TEMP TABLE pmap (src TEXT PRIMARY KEY, dst TEXT NOT NULL, is_new INTEGER NOT NULL)')
  const cur = db.all('SELECT id, name, parent_id FROM main.projects')
  const byId = new Set(cur.map((p) => p['id']))
  const src = new Map(db.all('SELECT id, name, parent_id FROM src.projects ORDER BY rowid').map((p) => [p['id'] as string, p]))
  const done = new Map<string, string>()
  const visit = (p: Row, trail: Set<string>): string => {
    const id = p['id'] as string
    const hit = done.get(id)
    if (hit) return hit
    if (trail.has(id)) return id // 상위 관계가 순환하는 손상된 데이터
    trail.add(id)
    const parent = src.get(p['parent_id'])
    const parentDst = parent ? visit(parent, trail) : null
    let dst = byId.has(id) ? id : undefined
    if (!dst) {
      const same = cur.filter((c) => key(c['name']) === key(p['name']))
      dst = (same.find((c) => (c['parent_id'] ?? null) === parentDst) ?? (same.length === 1 ? same[0] : undefined))?.['id']
    }
    done.set(id, dst ?? id)
    db.run('INSERT INTO pmap VALUES (?,?,?)', [id, dst ?? id, +!dst])
    return dst ?? id
  }
  for (const p of src.values()) visit(p, new Set())
}

export function mapTags(db: Sqlite): void {
  db.exec('CREATE TEMP TABLE tmap (src TEXT PRIMARY KEY, dst TEXT NOT NULL, is_new INTEGER NOT NULL)')
  const byName = new Map(db.all('SELECT id, name FROM main.tags').map((t) => [key(t['name']), t['id'] as string]))
  const ids = new Set(byName.values())
  for (const t of db.all('SELECT id, name FROM src.tags ORDER BY rowid')) {
    // 이름이 우선이다. id만 같고 이름이 다르면 지금 앱에서 이름을 바꾼 태그다.
    const hit = byName.get(key(t['name'])) ?? (ids.has(t['id']) ? t['id'] : undefined)
    db.run('INSERT INTO tmap VALUES (?,?,?)', [t['id'], hit ?? t['id'], +!hit])
    if (!hit) byName.set(key(t['name']), t['id'])
  }
}

/** 원본 템플릿 id → 현재 템플릿 id. 필요한 템플릿은 여기서 추가한다. */
function mapTemplates(db: Sqlite, originals: string[] | null, report: ImportReport): Map<string, string> {
  const seeds = seedTemplates()
  const text = (t: Row): string => `${t['name']}\n${t['content']}`
  const cur = new Map(db.all('SELECT id, name, content FROM main.templates').map((t) => [t['id'] as string, t]))
  const byText = new Map([...cur.values()].map((t) => [text(t), t['id'] as string]))
  const used = new Set(db.all('SELECT template_id AS id FROM src.recurring_templates UNION SELECT default_template_id FROM src.projects WHERE default_template_id IS NOT NULL').map((r) => r['id']))
  const out = new Map<string, string>()
  const insert = (id: string, name: string, t: Row): void => {
    report.templates += db.run('INSERT OR IGNORE INTO main.templates (id,name,content,created_at) VALUES (?,?,?,?)', [id, name, t['content'], t['created_at']])
    out.set(t['id'], id)
  }
  for (const t of db.all('SELECT * FROM src.templates ORDER BY rowid')) {
    const id = t['id'] as string
    if (originals && !originals.includes(id)) continue
    const mine = cur.get(id)
    const isSeed = seeds.get(id) === text(t)
    if (mine) {
      if (text(mine) === text(t) || isSeed) out.set(id, id)
      else if (seeds.get(id) === text(mine)) {
        // 현재 것은 손대지 않은 기본 템플릿이고 원본은 사용자가 고친 것이다
        db.run('UPDATE main.templates SET name = ?, content = ? WHERE id = ?', [t['name'], t['content'], id])
        report.templates++
        out.set(id, id)
      } else if (byText.has(text(t))) out.set(id, byText.get(text(t))!)
      else insert(stableId('template', id, text(t)), tr('{name} (가져옴)', { name: t['name'] }), t)
    } else if (byText.has(text(t))) out.set(id, byText.get(text(t))!)
    // 지금 앱에서 지운 기본 템플릿은 쓰는 곳이 있을 때만 되살린다
    else if (!isSeed || used.has(id)) insert(id, t['name'], t)
  }
  return out
}

// ── 행 추가 ──
/** src.table의 행을 main.table에 넣는다. 양쪽에 있는 컬럼만 쓰고 fix로 일부 값을 바꾼다. */
export function copyRows(db: Sqlite, table: string, where: string, fix: Record<string, string> = {}, verb = 'INSERT'): number {
  const cols = (schema: string): string[] => db.all<{ name: string }>(`PRAGMA ${schema}.table_info("${table}")`).map((c) => c.name)
  const src = new Set(cols('src'))
  const use = cols('main').filter((c) => src.has(c))
  return db.run(`${verb} INTO main.${table} (${use.map((c) => `"${c}"`).join(',')}) SELECT ${use.map((c) => fix[c] ?? `s."${c}"`).join(',')} FROM src.${table} s WHERE ${where} ORDER BY s.rowid`)
}

const PROJECT = '(SELECT dst FROM pmap WHERE src = s.project_id)'
const NEW_ENTRY = 's.entry_id IN (SELECT id FROM new_e)'
export const absent = (t: string): string => `s.id NOT IN (SELECT id FROM main.${t})`

function insertAll(db: Sqlite, templates: Map<string, string>, report: ImportReport): void {
  db.exec(`CREATE TEMP TABLE tplmap (src TEXT PRIMARY KEY, dst TEXT NOT NULL);
    CREATE TEMP TABLE new_e (id TEXT PRIMARY KEY);
    INSERT INTO new_e SELECT id FROM src.entries WHERE id NOT IN (SELECT id FROM main.entries);`)
  for (const [k, v] of templates) db.run('INSERT INTO tplmap VALUES (?,?)', [k, v])

  report.projects = copyRows(db, 'projects', 's.id IN (SELECT src FROM pmap WHERE is_new)', {
    parent_id: '(SELECT dst FROM pmap WHERE src = s.parent_id)',
    default_template_id: '(SELECT dst FROM tplmap WHERE src = s.default_template_id)',
    status: "CASE WHEN s.status IN ('active','hold','done','archive') THEN s.status ELSE 'active' END"
  })
  report.tags = copyRows(db, 'tags', 's.id IN (SELECT src FROM tmap WHERE is_new)', { name: 'LOWER(TRIM(s.name))', parent_id: '(SELECT dst FROM tmap WHERE src = s.parent_id)' })
  report.entries = copyRows(db, 'entries', 's.id IN (SELECT id FROM new_e)', {
    project_id: PROJECT, parent_id: 'CASE WHEN s.parent_id IN (SELECT id FROM src.entries) THEN s.parent_id END'
  })
  db.exec('INSERT OR IGNORE INTO main.entry_tags (entry_id, tag_id) SELECT s.entry_id, m.dst FROM src.entry_tags s JOIN tmap m ON m.src = s.tag_id WHERE s.entry_id IN (SELECT id FROM new_e)')
  copyRows(db, 'snapshots', `${absent('snapshots')} AND s.entry_id IN (SELECT id FROM src.entries)`)
  copyRows(db, 'reminders', absent('reminders'), { entry_id: 'CASE WHEN s.entry_id IN (SELECT id FROM src.entries) THEN s.entry_id END' })
  copyRows(db, 'recurring_templates', `${absent('recurring_templates')} AND s.template_id IN (SELECT src FROM tplmap)`, { template_id: '(SELECT dst FROM tplmap WHERE src = s.template_id)', project_id: PROJECT })
  const filters = ['name', 'filter_tags', 'filter_date_from', 'filter_date_to', 'filter_keyword', 'filter_status', 'filter_priority']
  copyRows(db, 'smart_folders', `${absent('smart_folders')} AND NOT EXISTS (SELECT 1 FROM main.smart_folders d WHERE ${filters.map((c) => `IFNULL(d.${c},'') = IFNULL(s.${c},'')`).join(' AND ')} AND IFNULL(d.filter_project,'') = IFNULL((SELECT dst FROM pmap WHERE src = s.filter_project), IFNULL(s.filter_project,'')))`, {
    filter_project: 'IFNULL((SELECT dst FROM pmap WHERE src = s.filter_project), s.filter_project)'
  })
  copyRows(db, 'property_defs', absent('property_defs'), { project_id: PROJECT })
  copyRows(db, 'property_values', `${NEW_ENTRY} AND s.property_id IN (SELECT id FROM main.property_defs)`)
  copyRows(db, 'scheduled_tasks', `${NEW_ENTRY} AND ${absent('scheduled_tasks')}`)
  copyRows(db, 'drafts', NEW_ENTRY, {}, 'INSERT OR IGNORE')
  // blocks.id는 자동 번호, block_id는 전체에서 유일하다. 이미 있는 블록은 현재 기록을 가리키게 둔다.
  db.exec('INSERT OR IGNORE INTO main.blocks (entry_id, block_id, line_start, content_preview) SELECT s.entry_id, s.block_id, s.line_start, s.content_preview FROM src.blocks s WHERE s.entry_id IN (SELECT id FROM new_e)')

  const moved = db.all<{ src: string; dst: string }>('SELECT src, dst FROM pmap WHERE src <> dst')
  const swap = (v: string): string => moved.reduce((t, m) => t.replaceAll(m.src, m.dst), v)
  for (const v of db.all(`SELECT * FROM src.saved_views s WHERE ${absent('saved_views')} ORDER BY rowid`))
    db.run('INSERT INTO main.saved_views (id,scope,name,type,config,sort_order,created_at) VALUES (?,?,?,?,?,?,?)', [v['id'], swap(v['scope']), v['name'], v['type'], swap(v['config']), v['sort_order'], v['created_at']])
}

// ── 설정·스니펫 ──
function mergeSettings(db: Sqlite, report: ImportReport): void {
  const cur = new Map(db.all('SELECT key, value FROM main.app_settings').map((r) => [r['key'] as string, r['value'] as string]))
  const lost: string[] = []
  for (const r of db.all<{ key: string; value: string }>('SELECT key, value FROM src.app_settings')) {
    // 진행 중인 바꾸기의 기록과 클립보드 모음의 설정은 그 컴퓨터의 것이다
    const own = LOCAL_KEYS.has(r.key) || r.key.startsWith('v5_replace_') || r.key.startsWith('v5_tool_clips_')
    if (own || (cur.has(r.key) && cur.get(r.key) !== SEEDED[r.key])) continue
    if (PATH_KEYS.has(r.key) && r.value && !(isAbsolute(r.value) && existsSync(r.value))) {
      lost.push(r.value)
      continue
    }
    const value = r.key === 'last_project_id' ? (db.get<{ dst: string }>('SELECT dst FROM pmap WHERE src = ?', [r.value])?.dst ?? '') : r.value
    db.run('INSERT OR REPLACE INTO main.app_settings (key,value) VALUES (?,?)', [r.key, value])
  }
  if (lost.length) report.warnings.push(tr('이 컴퓨터에 없는 경로라 가져오지 않은 설정이 있습니다: {names}', { names: listed(lost) }))
}

function mergeSearches(db: Sqlite, report: ImportReport): void {
  const { skipped, partly } = moveMergedSearches(db)
  if (skipped.length) report.warnings.push(tr('저장한 검색 가운데 스마트 폴더로 옮기지 못한 것이 있습니다: {names}', { names: listed(skipped) }))
  if (partly.length) report.warnings.push(tr('저장한 검색 가운데 일부 조건 없이 스마트 폴더로 옮긴 것이 있습니다: {names}', { names: listed(partly) }))
}

function mergeSnippets(from: string | null, to: string, report: ImportReport): void {
  if (!from) return
  const read = (p: string): Record<string, string> => JSON.parse(readFileSync(p, 'utf8').replace(/^\uFEFF/, '')) as Record<string, string>
  try {
    const src = read(from)
    const cur = existsSync(to) ? read(to) : {}
    const kept = Object.keys(src).filter((k) => k in cur && cur[k] !== src[k])
    // 쓰다가 끊겨도 원래 파일이 남게 한다
    writeFileSync(`${to}.tmp`, JSON.stringify({ ...src, ...cur }, null, 2))
    renameSync(`${to}.tmp`, to)
    if (kept.length) report.warnings.push(tr('단축어가 같은 스니펫 {n}개는 현재 내용을 지켰습니다: {names}', { n: kept.length, names: listed(kept) }))
  } catch {
    report.warnings.push(tr('스니펫 파일을 읽거나 쓸 수 없어 가져오지 않았습니다. 현재 스니펫은 그대로입니다.'))
  }
}
