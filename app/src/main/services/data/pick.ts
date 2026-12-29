/**
 * 백업에서 기록만 골라 되살린다. 지금 있는 기록은 고치지 않고 새 기록만 더한다.
 * 한 번 연 백업은 작업 폴더에 풀어 두고 목록, 미리보기, 되살리기에 함께 쓴다.
 */
import { tr } from '../../../shared/i18n'
import { randomUUID } from 'node:crypto'
import { constants, existsSync, mkdirSync, readFileSync, rmdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { copyFile } from 'node:fs/promises'
import { dirname, join, parse } from 'node:path'
import type { BackupDiff, BackupEntry, RestoredEntries } from '../../../shared/types'
import { applyPragmas } from '../../db/migrate'
import { type Row, Sqlite } from '../../db/sqlite'
import { mimeOf } from '../../repos/attachments'
import { blockId, parseBlocks } from '../../repos/blocks'
import { syncTasks } from '../../repos/tasks'
import { MANIFEST_NAME, prepareDb, readManifest, verifyFiles } from './backup'
import { DB_NAME, ensureSpace, layout, listFiles, type ProgressFn, sha256File } from './files'
import { absent, copyRows, key, mapProjects, mapTags } from './merge'
import { openZip } from './recover'
import { copyDb, resolver, stageSource } from './source'
import { isSplitPath } from './split'
import { bringVoices } from './voices'
import { targetPath, ZipReader } from './zip'

/** 풀어 둔 백업. 첨부는 되살릴 때 필요한 것만 꺼낸다 */
interface Opened {
  db: string
  /** 첨부가 든 v5 백업 파일 */
  zip: string | null
  /** 첨부가 풀려 있는 폴더 (구버전 ZIP) */
  attachments: string | null
  /** 백업의 형식에 없어 견줄 수 없는 것 */
  lacks: BackupDiff[]
}
const NOTE = 'pick.json'
const MAX_TEXT = 50_000

/**
 * 백업의 기록을 지금 있는 기록과 견준다. 되살렸을 때 들어갈 값으로 견주므로,
 * 지금 없는 프로젝트나 속성처럼 되살릴 수 없는 것은 다르다고 하지 않는다.
 */
function compare(db: Sqlite, lacks: readonly BackupDiff[], ids?: string[]): Map<string, { state: BackupEntry['state']; differs: BackupDiff[] }> {
  mapProjects(db)
  mapTags(db)
  try {
    const word = (col: string, or: string): string => `LOWER(IFNULL(NULLIF(s.${col}, ''), '${or}')) <> LOWER(IFNULL(NULLIF(d.${col}, ''), '${or}')) AS ${col}`
    const rows = db.all(`SELECT s.id, d.id IS NULL AS missing, d.deleted_at IS NOT NULL AS gone, s.deleted_at IS NULL AS live,
        s.title <> d.title OR (s.content <> d.content AND REPLACE(s.content, char(13), '') <> REPLACE(d.content, char(13), '')) AS content,
        IFNULL((SELECT dst FROM pmap WHERE src = s.project_id AND NOT is_new), '') AS sp, s.project_id AS was, IFNULL(d.project_id, '') AS dp,
        ${word('status', 'active')}, ${word('priority', 'normal')}, IFNULL(s.icon, '') <> IFNULL(d.icon, '') AS icon
      FROM src.entries s LEFT JOIN main.entries d ON d.id = s.id ${ids ? 'WHERE s.id IN (SELECT value FROM json_each(?))' : ''}`, ids ? [JSON.stringify(ids)] : [])
    const group = (list: Row[]): Map<string, string> => {
      const out = new Map<string, Set<string>>()
      for (const r of list) out.set(r['id'], (out.get(r['id']) ?? new Set()).add(r['v']))
      return new Map([...out].map(([id, v]) => [id, JSON.stringify([...v].sort())]))
    }
    const tags = [group(db.all('SELECT s.entry_id AS id, m.dst AS v FROM src.entry_tags s JOIN tmap m ON m.src = s.tag_id')), group(db.all('SELECT entry_id AS id, tag_id AS v FROM main.entry_tags'))] as const
    const target = mapValues(db)
    const values = [
      group(db.all('SELECT entry_id AS id, property_id AS p, value FROM src.property_values').flatMap((r) => { const to = target.get(r['p']); return to ? [{ id: r['id'], v: `${to}\n${r['value']}` }] : [] })),
      group(db.all("SELECT entry_id AS id, property_id || char(10) || value AS v FROM main.property_values"))
    ] as const
    return new Map(rows.map((r) => {
      const id = r['id'] as string
      const found: Record<BackupDiff, unknown> = {
        content: r['content'], tags: tags[0].get(id) !== tags[1].get(id), project: r['sp'] !== r['dp'] && (r['sp'] || !r['was']),
        status: r['status'], priority: r['priority'], icon: r['icon'], properties: values[0].get(id) !== values[1].get(id)
      }
      const differs = r['missing'] ? [] : (Object.keys(found) as BackupDiff[]).filter((k) => found[k] && !lacks.includes(k))
      const state = r['missing'] ? 'missing' : r['gone'] && (r['live'] || differs.length) ? 'trashed' : differs.length ? 'changed' : 'same'
      return [id, { state, differs }]
    }))
  } finally {
    db.exec('DROP TABLE temp.pmap; DROP TABLE temp.tmap')
  }
}

/** 백업의 DB만 꺼내 기록 목록을 만든다 */
export async function openPick(a: { path: string; work: string; dataDir: string; password?: string }): Promise<BackupEntry[]> {
  const o = await unpack(a.path, a.work, a.password)
  writeFileSync(join(a.work, NOTE), JSON.stringify(o))
  const db = new Sqlite(layout(a.dataDir).db, { readOnly: true })
  try {
    db.exec('PRAGMA busy_timeout = 5000')
    db.run('ATTACH ? AS src', [o.db])
    const found = compare(db, o.lacks)
    return db
      .all(`SELECT s.id, s.title, substr(s.entry_date, 1, 10) AS date, p.name AS project, s.deleted_at IS NOT NULL AS trashed
        FROM src.entries s LEFT JOIN src.projects p ON p.id = s.project_id ORDER BY s.entry_date DESC, s.created_at DESC, s.id`)
      .map((r) => {
        const { state, differs } = found.get(r['id'])!
        return { id: r['id'], title: r['title'], date: r['date'], project: r['project'] ?? null, state, trashed: !!r['trashed'], ...(state === 'changed' && { differs }) }
      })
  } finally {
    db.close()
  }
}
async function unpack(path: string, work: string, password?: string): Promise<Opened> {
  if (/\.db$/i.test(path)) {
    const db = join(work, 'pick.db')
    await copyDb(path, db)
    const lacks = lacking(db)
    prepareDb(db)
    return { db, zip: null, attachments: null, lacks }
  }
  const zip = await openZip(path, work, password)
  try {
    if (zip.find(MANIFEST_NAME)) {
      const m = await readManifest(zip)
      if (m.damaged) throw new Error(tr('데이터베이스가 손상된 상태를 그대로 보관한 백업이라 열 수 없습니다.'))
      const files = m.files.filter((f) => f.path === `data/${DB_NAME}`)
      await ensureSpace(work, files.reduce((n, f) => n + f.size, 0))
      const dir = join(work, 'data')
      await verifyFiles(zip, { ...m, files }, dir)
      prepareDb(layout(dir).db)
      return { db: layout(dir).db, zip: m.includesAttachments ? (isSplitPath(path) ? join(work, 'joined.zip') : path) : null, attachments: null, lacks: [] }
    }
  } finally {
    zip.close()
  }
  const dir = join(work, 'legacy')
  mkdirSync(dir)
  const s = await stageSource(path, dir)
  if (!s) throw new Error(tr('DotMemo 백업 파일이 아닙니다.'))
  return { db: s.db, zip: null, attachments: s.attachments, lacks: s.origin === 'legacy-zip' ? ['status', 'priority', 'icon', 'properties'] : [] }
}
/** 스키마를 맞추면 없던 열이 기본값으로 채워진다. 그 값을 백업의 값으로 보지 않게 먼저 살핀다 */
function lacking(path: string): BackupDiff[] {
  const db = new Sqlite(path)
  try {
    const cols = db.columns('entries')
    return [...(['status', 'priority', 'icon'] as const).filter((c) => !cols.has(c)), ...(db.hasTable('property_values') ? [] : (['properties'] as const))]
  } catch {
    return [] // 손상된 DB는 뒤이은 prepareDb가 알맞은 문구로 알린다
  } finally {
    db.close()
  }
}
const opened = (work: string): Opened => JSON.parse(readFileSync(join(work, NOTE), 'utf8')) as Opened

/** 미리 보기용 본문 */
export function pickText(a: { work: string; id: string }): string {
  const db = new Sqlite(opened(a.work).db, { readOnly: true })
  try {
    const text = db.get<{ content: string }>('SELECT content FROM entries WHERE id = ?', [a.id])?.content ?? ''
    return text.length > MAX_TEXT ? `${text.slice(0, MAX_TEXT)}\n…` : text
  } finally {
    db.close()
  }
}

// ── 되살리기 ──
interface Pick { src: string; dst: string; state: BackupEntry['state']; content: string }
interface SourceFile {
  name: string
  size: number
  sha: () => Promise<string>
  copy: (to: string) => Promise<unknown>
}
const same = (n: string): string => n.normalize('NFC').toLowerCase()
const lastOf = (p: string): string => p.split(/[\\/]/).at(-1)!

/** 전부 되거나 전부 안 된다. date는 백업한 날(yyyy-MM-dd)이며 사본의 제목에 쓴다 */
export async function restorePick(a: { work: string; dataDir: string; ids: string[]; date: string; password?: string }, progress: ProgressFn = () => {}): Promise<RestoredEntries> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(a.date)) throw new Error(tr('날짜 형식이 올바르지 않습니다: {date}', { date: a.date }))
  const o = opened(a.work)
  const root = layout(a.dataDir).attachments
  const copied: string[] = []
  const zip = o.zip ? await ZipReader.open(o.zip, a.password) : null
  const db = new Sqlite(layout(a.dataDir).db)
  try {
    applyPragmas(db)
    db.run('ATTACH ? AS src', [o.db])
    const picks = [...compare(db, o.lacks, a.ids)]
      .filter(([, r]) => r.state !== 'same')
      .map(([id, { state }]): Pick => ({ src: id, dst: state === 'missing' ? id : randomUUID(), state, content: db.get('SELECT content FROM src.entries WHERE id = ?', [id])!['content'] }))
    if (!picks.length) throw new Error(tr('되살릴 기록이 없습니다. 지금 있는 기록과 같습니다.'))
    const files = await copyFiles(db, picks, await sourceFiles(zip, o.attachments), root, copied, progress)
    progress(85, tr('기록 추가 중'))
    let lostValues = 0
    db.tx(() => {
      lostValues = insertPicks(db, picks, a.date)
      const sounds = new Map<string, string>()
      for (const f of files.rows) {
        const id = randomUUID()
        db.run('INSERT INTO main.attachments (id,entry_id,file_name,file_path,mime_type,file_size,created_at) VALUES (?,?,?,?,?,?,?)', [id, f.entry, f.name, f.path, f.mime || mimeOf(f.path), statSync(f.path).size, f.created])
        sounds.set(f.id, id)
      }
      const to = new Map(picks.map((p) => [p.src, p.dst]))
      bringVoices(db, 's.entry_id IN (SELECT src FROM pick)', (id) => to.get(id)!, (id) => sounds.get(id) ?? id)
    })
    progress(100, tr('되살리기 완료'))
    return { ids: picks.map((p) => p.dst), lostFiles: files.lost, lostValues }
  } catch (e) {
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
    zip?.close()
    db.close()
  }
}

/** 기록 폴더 이름 → 백업에 든 파일 */
async function sourceFiles(zip: ZipReader | null, dir: string | null): Promise<Map<string, SourceFile[]>> {
  const out = new Map<string, SourceFile[]>()
  const add = (rel: string, f: Omit<SourceFile, 'name'>): void => {
    const [folder, ...rest] = rel.split('/')
    if (rest.length === 1) out.set(folder!, [...(out.get(folder!) ?? []), { name: rest[0]!, ...f }])
  }
  if (zip) {
    const byName = new Map(zip.entries.map((e) => [e.name, e]))
    for (const f of (await readManifest(zip)).files) {
      const e = byName.get(f.path)
      if (!e || !f.path.startsWith('data/attachments/')) continue
      add(f.path.slice('data/attachments/'.length), {
        size: f.size, sha: async () => f.sha256,
        copy: async (to) => { if ((await zip.hash(e, to)) !== f.sha256) throw new Error(tr('백업이 손상되었습니다. 내용이 다른 파일: {path}', { path: f.path })) }
      })
    }
  } else if (dir) for (const f of await listFiles(dir)) add(f.rel, fromDisk(f.path, f.size))
  return out
}
const fromDisk = (path: string, size: number): Omit<SourceFile, 'name'> => ({ size, sha: () => sha256File(path), copy: (to) => copyFile(path, to, constants.COPYFILE_FICLONE) })

interface FileRow { id: string; entry: string; name: string; path: string; mime: string; created: string }
/** 고른 기록의 첨부를 복사하고, 사본의 본문이 새 파일을 가리키게 고친다. 백업에 없는 파일은 지금 있는 것을 쓴다 */
async function copyFiles(db: Sqlite, picks: Pick[], source: Map<string, SourceFile[]>, root: string, copied: string[], progress: ProgressFn): Promise<{ rows: FileRow[]; lost: number }> {
  const live = resolver(root)
  const listed = Map.groupBy(db.all('SELECT * FROM src.attachments WHERE entry_id IN (SELECT value FROM json_each(?)) ORDER BY created_at, rowid', [JSON.stringify(picks.map((p) => p.src))]), (r) => r['entry_id'] as string)
  const put = async (f: SourceFile, folder: string): Promise<string> => {
    const first = targetPath(root, `${folder}/${f.name}`)
    const { dir, name, ext } = parse(first)
    for (let i = 0; ; i++) {
      const to = i ? join(dir, `${name}_${i}${ext}`) : first
      if (!existsSync(to)) {
        mkdirSync(dir, { recursive: true })
        copied.push(to)
        await f.copy(to)
        if (statSync(to).size !== f.size) throw new Error(tr('첨부 파일이 덜 복사되었습니다: {name}', { name: f.name }))
        return to
      }
      if (statSync(to).size === f.size && (await sha256File(to)) === (await f.sha())) return to
    }
  }
  mkdirSync(root, { recursive: true })
  await ensureSpace(root, picks.reduce((n, p) => n + (source.get(p.src) ?? []).reduce((k, f) => k + f.size, 0), 0))
  const rows: FileRow[] = []
  let lost = 0
  for (const [i, p] of picks.entries()) {
    progress(Math.round((80 * i) / picks.length), tr('첨부 파일 복사 중'))
    const done = new Map<string, string>()
    const bring = async (f: SourceFile): Promise<void> => {
      const to = await put(f, p.dst)
      done.set(same(f.name), to)
      p.content = pointTo(p.content, p.src, f.name, p.dst, lastOf(to))
    }
    for (const f of source.get(p.src) ?? []) await bring(f)
    const here = existsSync(join(root, p.src)) ? await listFiles(join(root, p.src)) : []
    const names = new Set((listed.get(p.src) ?? []).map((r) => same(lastOf(r['file_path']))))
    for (const f of here) if (!done.has(same(f.rel)) && !f.rel.includes('/') && (names.has(same(f.rel)) || mentions(p.content, p.src, f.rel))) await bring({ name: f.rel, ...fromDisk(f.path, f.size) })
    // 기록을 복제하면 본문이 원래 기록의 폴더를 가리킨다. 그 파일도 없어졌으면 제자리에 채운다
    for (const folder of new Set(p.content.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi)))
      if (folder !== p.src && folder !== p.dst) for (const f of source.get(folder) ?? []) if (mentions(p.content, folder, f.name) && !live.resolvePath(`${folder}/${f.name}`)) await put(f, folder)
    for (const r of listed.get(p.src) ?? []) {
      const path = done.get(same(lastOf(r['file_path'])))
      if (path) rows.push({ id: r['id'], entry: p.dst, name: r['file_name'], path, mime: r['mime_type'], created: r['created_at'] })
      else lost++
    }
  }
  return { rows, lost }
}
/** 본문에 적힐 수 있는 모양: 원문, 주소로 바꾼 것, 빈칸만 바꾼 것 */
const FORMS: ((n: string) => string)[] = [(n) => n, (n) => n.normalize('NFC'), (n) => n.normalize('NFD'), encodeURIComponent, encodeURI, (n) => n.replaceAll(' ', '%20')]
const mentions = (content: string, folder: string, name: string): boolean => FORMS.some((f) => content.includes(`${folder}/${f(name)}`) || content.includes(`${folder}\\${f(name)}`))
function pointTo(content: string, folder: string, name: string, toFolder: string, toName: string): string {
  if ((folder === toFolder && name === toName) || !content.includes(folder)) return content
  let out = content
  for (const f of FORMS) for (const sep of ['/', '\\']) out = out.replaceAll(`${folder}${sep}${f(name)}`, `${toFolder}${sep}${f(toName)}`)
  return out
}

/** SQL에 넣을 글자 */
const quoted = (s: string): string => `'${s.replaceAll("'", "''")}'`
const OF = (col: string): string => `(SELECT ${col} FROM pick WHERE src = s.id)`
/** 되살리지 못한 속성 값의 수를 돌려준다 */
function insertPicks(db: Sqlite, picks: Pick[], date: string): number {
  db.exec('CREATE TEMP TABLE pick (src TEXT PRIMARY KEY, dst TEXT NOT NULL, state TEXT NOT NULL, content TEXT NOT NULL)')
  for (const p of picks) db.run('INSERT INTO pick VALUES (?,?,?,?)', [p.src, p.dst, p.state, p.content])
  mapProjects(db)
  mapTags(db)
  const reset = Object.fromEntries(['is_pinned', 'is_favorite', 'is_archived', 'is_locked'].map((c) => [c, `IIF(${OF('state')} = 'missing', s.${c}, 0)`]))
  copyRows(db, 'entries', 's.id IN (SELECT src FROM pick)', {
    ...reset, id: OF('dst'), content: OF('content'), deleted_at: 'NULL',
    title: `IIF(${OF('state')} = 'changed', IIF(TRIM(s.title) = '', ${quoted(tr('제목 없음'))}, s.title) || ${quoted(` (${tr('백업 {date}', { date })})`)}, s.title)`,
    updated_at: `IIF(${OF('state')} = 'missing', s.updated_at, strftime('%Y-%m-%dT%H:%M:%fZ','now'))`,
    // 없어진 프로젝트는 다시 만들지 않는다
    project_id: '(SELECT dst FROM pmap WHERE src = s.project_id AND NOT is_new)',
    parent_id: 'IIF(EXISTS (SELECT 1 FROM main.entries d WHERE d.id = s.parent_id AND d.deleted_at IS NULL), s.parent_id, (SELECT dst FROM pick WHERE src = s.parent_id))'
  })
  db.exec(`CREATE TEMP TABLE used_tags AS WITH RECURSIVE u(id) AS (
    SELECT tag_id FROM src.entry_tags WHERE entry_id IN (SELECT src FROM pick) UNION SELECT t.parent_id FROM src.tags t JOIN u ON u.id = t.id WHERE t.parent_id IS NOT NULL) SELECT id FROM u`)
  copyRows(db, 'tags', 's.id IN (SELECT src FROM tmap WHERE is_new) AND s.id IN (SELECT id FROM used_tags)', { name: 'LOWER(TRIM(s.name))', parent_id: '(SELECT dst FROM tmap WHERE src = s.parent_id)' })
  db.exec('INSERT OR IGNORE INTO main.entry_tags (entry_id, tag_id) SELECT p.dst, m.dst FROM src.entry_tags s JOIN pick p ON p.src = s.entry_id JOIN tmap m ON m.src = s.tag_id')
  copyRows(db, 'snapshots', `${absent('snapshots')} AND s.entry_id IN (SELECT src FROM pick WHERE state = 'missing')`)
  for (const p of picks) {
    syncTasks(db, p.dst, p.content)
    // 같은 문단을 가리키던 링크는 지금 있는 기록에 남긴다
    for (const b of parseBlocks(p.content)) db.run('INSERT OR IGNORE INTO blocks (entry_id, block_id, line_start, content_preview) VALUES (?,?,?,?)', [p.dst, blockId(b.text), b.line, b.text.slice(0, 200)])
  }
  return insertValues(db)
}
/** 백업의 속성 → 지금 속성. 같은 id, 없으면 같은 프로젝트에서 이름과 종류가 같은 것 */
function mapValues(db: Sqlite): Map<string, string | undefined> {
  const project = new Map(db.all('SELECT src, dst FROM pmap').map((r) => [r['src'], r['dst']]))
  const defs = db.all('SELECT id, project_id, name, type FROM main.property_defs')
  const target = new Map<string, string | undefined>()
  for (const d of db.all('SELECT id, project_id, name, type FROM src.property_defs')) {
    const at = d['project_id'] ? project.get(d['project_id']) : null
    target.set(d['id'], (defs.find((x) => x['id'] === d['id']) ?? defs.find((x) => key(x['name']) === key(d['name']) && x['type'] === d['type'] && (x['project_id'] ?? null) === at))?.['id'])
  }
  return target
}
function insertValues(db: Sqlite): number {
  const target = mapValues(db)
  let lost = 0
  for (const v of db.all('SELECT p.dst, s.property_id, s.value FROM src.property_values s JOIN pick p ON p.src = s.entry_id')) {
    const to = target.get(v['property_id'])
    if (to) db.run('INSERT OR IGNORE INTO main.property_values (entry_id, property_id, value) VALUES (?,?,?)', [v['dst'], to, v['value']])
    else lost++
  }
  return lost
}
