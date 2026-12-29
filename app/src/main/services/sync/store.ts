/**
 * 동기화에 필요한 표와 트리거. 처음 켤 때 만들고, 꺼도 남겨 두어 그동안 바뀐 항목을 적는다.
 * 바뀐 항목은 트리거가 적어 두므로 저장소 코드를 고칠 필요가 없고, 구버전 앱에서 고친 것도 놓치지 않는다.
 */
import type { Sqlite } from '../../db/sqlite'
import { type Fields, stable, type Version } from './merge'
import type { Past } from './past'

/** 적용 순서. 다른 항목이 가리키는 것이 먼저 온다 */
export const KINDS = ['template', 'project', 'property', 'tag', 'entry', 'attachment', 'reminder', 'recurring', 'folder', 'view', 'snippet'] as const
export type Kind = (typeof KINDS)[number]

export interface State {
  version: Version
  /** 이 컴퓨터에 있는 내용의 요약값. 지운 항목은 'deleted' */
  hash: string
  /** 이 버전으로 폴더에 오간 내용의 요약값. 지워진 항목을 가리키던 값을 비우면 hash와 다르다 */
  wire: string
  fields: Fields | null
  /** 이 내용을 정한 시각 */
  at: string
  /** 다른 컴퓨터도 알고 있는 내용인지. 다음 수정의 기준이 된다 */
  shared: boolean
  /** 이 내용을 폴더에 올린 컴퓨터 */
  source: string
  /** 이 컴퓨터가 올린 묶음 번호. 0은 올려야 함, null은 다른 컴퓨터가 올린 것 */
  batch: number | null
  base: { version: Version; fields: Fields | null } | null
}

/** 기록마다 기억하는 지난 판의 수와 날 */
const PAST_COUNT = 20
const PAST_DAYS = 7

const TABLES = ['sync_meta', 'sync_state', 'sync_dirty', 'sync_base', 'sync_peers', 'sync_waiting']

const columns = (db: Sqlite, table: string, skip: string[]): string => [...db.columns(table)].filter((c) => !skip.includes(c)).map((c) => `"${c}"`).join(', ')

/** 영구 삭제하고 아직 버전을 매기지 않은 기록의 글 */
const ERASED = 'erased:'

function triggers(db: Sqlite): Record<string, string> {
  const out: Record<string, string> = {}
  // OR IGNORE로 막으면 안 된다. 상위를 지워 외래 키가 하위를 바꿀 때는 그 말이 듣지 않아, 이미 있는 것이면 지우기가 통째로 실패한다
  const isNew = (kind: Kind, id: string): string => `NOT EXISTS (SELECT 1 FROM sync_dirty d WHERE d.kind = '${kind}' AND d.id = ${id})`
  const mark = (kind: Kind, id: string): string => `INSERT INTO sync_dirty(kind, id) SELECT '${kind}', ${id} WHERE ${id} IS NOT NULL AND ${isNew(kind, id)};`
  const watch = (table: string, kind: Kind, skip: string[]): void => {
    out[`sync_${table}_insert`] = `AFTER INSERT ON ${table} BEGIN ${mark(kind, 'new.id')} END`
    out[`sync_${table}_delete`] = `AFTER DELETE ON ${table} BEGIN ${mark(kind, 'old.id')} END`
    out[`sync_${table}_update`] = `AFTER UPDATE OF ${columns(db, table, skip)} ON ${table} BEGIN ${mark(kind, 'new.id')} END`
  }
  watch('templates', 'template', ['id', 'created_at'])
  watch('projects', 'project', ['id', 'created_at', 'updated_at'])
  watch('property_defs', 'property', ['id', 'created_at'])
  watch('entries', 'entry', ['id', 'created_at', 'updated_at', 'word_count'])
  watch('attachments', 'attachment', ['id', 'created_at', 'file_path'])
  watch('reminders', 'reminder', ['id', 'created_at'])
  watch('recurring_templates', 'recurring', ['id', 'created_at', 'last_run_at'])
  watch('smart_folders', 'folder', ['id', 'created_at'])
  watch('saved_views', 'view', ['id', 'created_at'])
  // 기록을 영구 삭제할 때 함께 지워지는 것은, 지워질 때 기록이 이미 없다. 사용자가 따로 지운 것과 가려 적는다(along.ts)
  for (const [table, kind] of [['attachments', 'attachment'], ['reminders', 'reminder']] as const) {
    const key = `'with/' || old.entry_id || '/${kind}:' || old.id`
    out[`sync_${table}_along`] = `AFTER DELETE ON ${table} WHEN old.entry_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM entries WHERE id = old.entry_id)
    BEGIN DELETE FROM sync_meta WHERE key = ${key}; INSERT INTO sync_meta(key, value) VALUES (${key}, COALESCE(old.created_at, '')); END`
  }
  // 합칠 기준으로 쓸, 마지막으로 맞춘 뒤 처음 고치기 전의 본문
  out['sync_entries_base'] = `AFTER UPDATE OF content ON entries WHEN old.content <> new.content AND NOT EXISTS (SELECT 1 FROM sync_base WHERE id = old.id)
    BEGIN INSERT INTO sync_base(id, content) VALUES (old.id, old.content); END`
  // 지우고 버전을 매기기 전에 같은 id로 다시 만들 수 있다(일지). 기준과 같은 자리에 두면 5.19까지의 앱이 지운 글을 폴더에 올린다
  out['sync_entries_base_delete'] = `AFTER DELETE ON entries WHEN NOT EXISTS (SELECT 1 FROM sync_base WHERE id IN (old.id, '${ERASED}' || old.id))
    BEGIN INSERT INTO sync_base(id, content) VALUES ('${ERASED}' || old.id, old.content); END`
  // 태그는 이름으로 맞춘다. 컴퓨터마다 id가 다를 수 있다
  const entriesOf = (id: string): string =>
    `INSERT INTO sync_dirty(kind, id) SELECT 'entry', t.entry_id FROM entry_tags t WHERE t.tag_id = ${id} AND ${isNew('entry', 't.entry_id')};`
  out['sync_tags_insert'] = `AFTER INSERT ON tags BEGIN ${mark('tag', 'LOWER(new.name)')} END`
  out['sync_tags_delete'] = `AFTER DELETE ON tags BEGIN ${mark('tag', 'LOWER(old.name)')} END`
  out['sync_tags_update'] = `AFTER UPDATE OF name, color ON tags BEGIN ${mark('tag', 'LOWER(old.name)')} ${mark('tag', 'LOWER(new.name)')} ${entriesOf('new.id')} END`
  for (const table of ['entry_tags', 'property_values']) {
    out[`sync_${table}_insert`] = `AFTER INSERT ON ${table} BEGIN ${mark('entry', 'new.entry_id')} END`
    out[`sync_${table}_delete`] = `AFTER DELETE ON ${table} BEGIN ${mark('entry', 'old.entry_id')} END`
  }
  out['sync_property_values_update'] = `AFTER UPDATE ON property_values BEGIN ${mark('entry', 'new.entry_id')} END`
  return out
}

export class SyncStore {
  constructor(private host: { readonly db: Sqlite }) {}
  private get db(): Sqlite { return this.host.db }

  get ready(): boolean { return this.db.hasTable('sync_meta') }

  setup(token: string): void {
    const was = this.lastFiles()
    // 그 가운데 다른 컴퓨터도 아는 것. 폴더의 예전 파일은 지워지므로 파일이 있는지로는 알 수 없다
    const met = this.ready ? new Map([...this.metas('met/'), ...this.db.all<{ id: string; sha: string | null }>("SELECT id, json_extract(fields, '$.sha') AS sha FROM sync_state WHERE kind = 'attachment' AND fields IS NOT NULL AND (batch IS NULL OR batch > 0)").filter((r) => r.sha).map((r) => [r.id, r.sha!] as const)]) : new Map<string, string>()
    // 도중에 꺼져 아직 알리지 못한 사본
    const untold = this.ready ? this.db.all<{ key: string }>("SELECT key FROM sync_meta WHERE key LIKE 'tell/%' ORDER BY rowid") : []
    this.remove()
    this.db.tx(() => {
      this.db.exec(`
        CREATE TABLE sync_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
        CREATE TABLE sync_state (kind TEXT NOT NULL, id TEXT NOT NULL, version TEXT NOT NULL, hash TEXT NOT NULL, wire TEXT NOT NULL, fields TEXT, at TEXT NOT NULL, shared INTEGER NOT NULL,
          source TEXT NOT NULL, batch INTEGER, base_version TEXT, base_fields TEXT, PRIMARY KEY (kind, id)) WITHOUT ROWID;
        CREATE INDEX idx_sync_state_batch ON sync_state(batch);
        CREATE TABLE sync_dirty (kind TEXT NOT NULL, id TEXT NOT NULL, PRIMARY KEY (kind, id)) WITHOUT ROWID;
        CREATE TABLE sync_base (id TEXT PRIMARY KEY, content TEXT NOT NULL);
        CREATE TABLE sync_peers (device TEXT PRIMARY KEY, name TEXT NOT NULL, platform TEXT NOT NULL, cursor INTEGER NOT NULL, at TEXT NOT NULL);
        CREATE TABLE sync_waiting (kind TEXT NOT NULL, id TEXT NOT NULL, item TEXT NOT NULL, PRIMARY KEY (kind, id));
      `)
      this.setMeta('token', token)
      this.setMeta('seq', '0')
      for (const [id, sha] of was) this.setMeta(`was/${id}`, sha)
      for (const [id, sha] of met) this.setMeta(`met/${id}`, sha)
      for (const { key } of untold) this.setMeta(key, '')
      for (const [name, body] of Object.entries(triggers(this.db))) this.db.exec(`CREATE TRIGGER ${name} ${body}`)
    })
  }
  /** 새로 잇기 전에 마지막으로 맞춘 첨부의 요약값. 그 뒤에 고친 파일인지 알 수 있다 */
  private lastFiles(): Map<string, string> {
    if (!this.ready) return new Map()
    const out = new Map(this.db.all<{ key: string; value: string }>("SELECT key, value FROM sync_meta WHERE key LIKE 'was/%'").map((r) => [r.key.slice(4), r.value]))
    // 떼었다가 되돌린 첨부는 뗄 때 적어 둔 것을 쓴다
    for (const r of this.db.all<{ key: string; value: string }>("SELECT key, value FROM sync_meta WHERE key LIKE 'file/%' AND value LIKE '- %'")) out.set(r.key.slice(5), r.value.slice(2))
    for (const r of this.db.all<{ id: string; fields: string }>("SELECT id, fields FROM sync_state WHERE kind = 'attachment' AND fields IS NOT NULL")) {
      const sha = (JSON.parse(r.fields) as Fields)['sha']
      if (typeof sha === 'string') out.set(r.id, sha)
    }
    return out
  }
  /** 켜 둔 뒤에 늘어난 컬럼도 지켜보게 한다. 앱을 새 버전으로 바꾼 뒤 처음 열 때 필요하다 */
  refresh(): void {
    const now = new Map(this.db.all<{ name: string; sql: string }>("SELECT name, sql FROM sqlite_master WHERE type = 'trigger' AND name GLOB 'sync_*'").map((t) => [t.name, t.sql]))
    this.db.tx(() => {
      for (const [name, body] of Object.entries(triggers(this.db))) {
        const sql = `CREATE TRIGGER ${name} ${body}`
        if (now.get(name) === sql) continue
        this.db.exec(`DROP TRIGGER IF EXISTS ${name}`)
        this.db.exec(sql)
      }
      // 예전 앱에서 지웠으면 글이 남아 있다
      this.db.run("DELETE FROM sync_base WHERE id GLOB ? AND substr(id, ?) NOT IN (SELECT id FROM sync_dirty WHERE kind = 'entry')", [`${ERASED}*`, ERASED.length + 1])
    })
  }
  remove(): void {
    this.db.tx(() => {
      for (const t of this.db.all<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'trigger' AND name GLOB 'sync_*'")) this.db.exec(`DROP TRIGGER "${t.name}"`)
      for (const t of TABLES) this.db.exec(`DROP TABLE IF EXISTS ${t}`)
    })
  }

  meta(key: string): string | null {
    return this.db.get<{ value: string }>('SELECT value FROM sync_meta WHERE key = ?', [key])?.value ?? null
  }
  setMeta(key: string, value: string): void {
    this.db.run('INSERT OR REPLACE INTO sync_meta(key, value) VALUES (?,?)', [key, value])
  }

  dropMeta(key: string): void {
    this.db.run('DELETE FROM sync_meta WHERE key = ?', [key])
  }
  /** 이 말로 시작하는 키에서 그 말을 뗀 것과 값 */
  metas(prefix: string): Map<string, string> {
    return new Map(this.db.all<{ key: string; value: string }>('SELECT key, value FROM sync_meta WHERE key >= ? AND key < ?', [prefix, `${prefix}\u{10FFFF}`]).map((r) => [r.key.slice(prefix.length), r.value]))
  }

  /**
   * 이미 알린 기록을 새 로그에 다시 싣게 한다. 첨부는 알린 적이 있다는 것을 따로 남긴다.
   * 그러지 않으면 그 뒤에 고친 파일이 처음 올리는 것처럼 예전 id로 나가, 그 첨부를 이미 가진 컴퓨터는 받지 않는다
   */
  resend(where: string, param: number | string): void {
    this.db.run(`INSERT OR REPLACE INTO sync_meta (key, value) SELECT 'sent/' || id, '' FROM sync_state WHERE kind = 'attachment' AND batch > 0 AND ${where}`, [param])
    this.db.run(`UPDATE sync_state SET batch = 0 WHERE batch > 0 AND ${where}`, [param])
  }
  /** 묶음이 max개를 넘으면 작은 것부터 새 묶음에 다시 싣게 해 절반으로 줄인다 */
  regroup(max: number): void {
    const sizes = this.db.all<{ batch: number }>('SELECT batch, COUNT(*) AS n FROM sync_state WHERE batch > 0 GROUP BY batch ORDER BY n, batch')
    if (sizes.length > max) for (const { batch } of sizes.slice(0, sizes.length - max / 2)) this.resend('batch = ?', batch)
  }
  wasSent(id: string): boolean {
    return this.meta(`sent/${id}`) !== null
  }
  /** 첨부 파일의 크기와 고친 시각. 고친 것을 알지만 아직 보내지 못했으면 뒤에 요약값이 붙는다 */
  fileMark(id: string): string | null {
    return this.meta(`file/${id}`)
  }
  setFileMark(id: string, mark: string | null): void {
    if (mark === null) this.db.run('DELETE FROM sync_meta WHERE key IN (?, ?, ?, ?)', [`file/${id}`, `odd/${id}`, `raw/${id}`, `spared/${id}`])
    else this.setMeta(`file/${id}`, mark)
  }
  /** 처음부터 확장자와 맞지 않던 파일인지 */
  isRaw(id: string): boolean {
    return this.meta(`raw/${id}`) !== null
  }
  setRaw(id: string, raw: boolean): void {
    if (raw) this.setMeta(`raw/${id}`, '')
    else this.db.run('DELETE FROM sync_meta WHERE key = ?', [`raw/${id}`])
  }

  get(kind: Kind, id: string): State | null {
    const r = this.db.get('SELECT * FROM sync_state WHERE kind = ? AND id = ?', [kind, id])
    if (!r) return null
    return {
      version: JSON.parse(r['version']) as Version, hash: r['hash'], wire: r['wire'], fields: r['fields'] ? (JSON.parse(r['fields']) as Fields) : null, at: r['at'], shared: !!r['shared'],
      source: r['source'], batch: r['batch'], base: r['base_version'] ? { version: JSON.parse(r['base_version']) as Version, fields: r['base_fields'] ? (JSON.parse(r['base_fields']) as Fields) : null } : null
    }
  }
  put(kind: Kind, id: string, s: State): void {
    this.db.run('INSERT OR REPLACE INTO sync_state (kind,id,version,hash,wire,fields,at,shared,source,batch,base_version,base_fields) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)', [
      kind, id, JSON.stringify(s.version), s.hash, s.wire, s.fields && JSON.stringify(s.fields), s.at, +s.shared, s.source, s.batch,
      s.base && JSON.stringify(s.base.version), s.base?.fields ? JSON.stringify(s.base.fields) : null
    ])
  }

  isDirty(kind: Kind, id: string): boolean {
    return !!this.db.get('SELECT 1 AS x FROM sync_dirty WHERE kind = ? AND id = ?', [kind, id])
  }
  dirty(limit: number): { kind: Kind; id: string }[] {
    return this.db.all<{ kind: Kind; id: string }>('SELECT kind, id FROM sync_dirty LIMIT ?', [limit])
  }
  mark(kind: Kind, id: string): void {
    this.db.run('INSERT OR IGNORE INTO sync_dirty(kind, id) VALUES (?,?)', [kind, id])
  }
  clean(kind: Kind, id: string): void {
    this.db.run('DELETE FROM sync_dirty WHERE kind = ? AND id = ?', [kind, id])
  }
  baseContent(id: string): string | null {
    return this.db.get<{ content: string }>('SELECT content FROM sync_base WHERE id = ?', [id])?.content ?? null
  }
  setBase(id: string, content: string): void {
    this.db.run('INSERT OR REPLACE INTO sync_base(id, content) VALUES (?,?)', [id, content])
  }
  dropBase(id: string): void {
    this.db.run('DELETE FROM sync_base WHERE id IN (?, ?)', [id, `${ERASED}${id}`])
  }
  /** 지운 뒤 버전을 매기기 전에 다시 만들었으면, 지우기 전의 글이 기준이다 */
  baseFromErased(id: string): void {
    this.db.run('UPDATE OR IGNORE sync_base SET id = ? WHERE id = ?', [id, `${ERASED}${id}`])
    this.db.run('DELETE FROM sync_base WHERE id = ?', [`${ERASED}${id}`])
  }
  // 지난 판은 기준과 같은 표에 `기록/날짜/버전`으로 둔다. 기록의 id에는 /가 없어 섞이지 않고, 5.12까지의 앱은 읽지 않는다
  past(id: string): Past[] {
    return this.db.all<{ content: string }>('SELECT content FROM sync_base WHERE id > ? AND id < ? ORDER BY rowid', [`${id}/`, `${id}0`]).map((r) => JSON.parse(r.content) as Past)
  }
  keepPast(id: string, p: Past, now: string): void {
    const name = stable(p.version)
    const same = this.db.get<{ id: string }>('SELECT id FROM sync_base WHERE id > ? AND id < ? AND substr(id, ?) = ?', [`${id}/`, `${id}0`, -name.length, name])
    // 상대가 적어 보낸 기준에는 시각이 없다. 이미 아는 판이면 그대로 둔다
    if (same && !p.at) return
    if (same) this.db.run('DELETE FROM sync_base WHERE id = ?', [same.id])
    this.db.run('INSERT INTO sync_base(id, content) VALUES (?,?)', [`${id}/${now.slice(0, 10)}/${name}`, JSON.stringify(p)])
    this.db.run('DELETE FROM sync_base WHERE rowid IN (SELECT rowid FROM sync_base WHERE id > ? AND id < ? ORDER BY rowid DESC LIMIT -1 OFFSET ?)', [`${id}/`, `${id}0`, PAST_COUNT])
  }
  dropPast(id: string): void {
    this.db.run('DELETE FROM sync_base WHERE id > ? AND id < ?', [`${id}/`, `${id}0`])
  }
  private expired = ''
  /** 하루에 한 번 지운다 */
  expirePast(now: string): void {
    const day = new Date(Date.parse(now) - PAST_DAYS * 86_400_000).toISOString().slice(0, 10)
    if (day === this.expired) return
    this.expired = day
    this.db.run("DELETE FROM sync_base WHERE instr(id, '/') > 0 AND substr(id, instr(id, '/') + 1, 10) < ?", [day])
  }
  /** 처음 켰을 때: 지금 있는 것을 모두 맞출 대상으로 올린다 */
  markAll(): void {
    this.db.exec(`INSERT OR IGNORE INTO sync_dirty(kind, id)
      SELECT 'template', id FROM templates UNION ALL SELECT 'project', id FROM projects UNION ALL SELECT 'property', id FROM property_defs
      UNION ALL SELECT 'tag', LOWER(name) FROM tags UNION ALL SELECT 'entry', id FROM entries UNION ALL SELECT 'attachment', id FROM attachments
      UNION ALL SELECT 'reminder', id FROM reminders UNION ALL SELECT 'recurring', id FROM recurring_templates
      UNION ALL SELECT 'folder', id FROM smart_folders UNION ALL SELECT 'view', id FROM saved_views`)
  }
  /** 아직 폴더에 올리지 못한 변경 수 */
  pending(): number {
    return this.db.get<{ n: number }>('SELECT (SELECT COUNT(*) FROM sync_dirty) + (SELECT COUNT(*) FROM sync_state WHERE batch = 0) AS n')!.n
  }
}
