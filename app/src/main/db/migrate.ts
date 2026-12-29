import legacySchema from './legacy-schema.sql?raw'
import { collectNumbered } from '../repos/tasks'
import type { Sqlite } from './sqlite'

/** v5 추가 스키마의 버전. 구버전의 schema_version 키는 건드리지 않는다. */
export const V5_SCHEMA = 1
const V5_KEY = 'v5_schema_version'

export function applyPragmas(db: Sqlite): void {
  db.exec('PRAGMA busy_timeout = 5000; PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA synchronous = NORMAL;')
}

export function readV5Version(db: Sqlite): number {
  if (!db.hasTable('app_settings')) return 0
  return Number(db.get<{ value: string }>('SELECT value FROM app_settings WHERE key=?', [V5_KEY])?.value ?? 0)
}

/** 구버전이 만든(아직 v5가 열지 않은) DB인지: 최초 변환 전 백업 여부 판단용 */
export function needsMigration(db: Sqlite): boolean {
  return db.hasTable('entries') && readV5Version(db) < V5_SCHEMA
}

/**
 * 구버전 C# 앱의 스키마 생성 + 마이그레이션을 동일하게 수행한 뒤 v5 확장을 추가한다.
 * 원칙: 추가만 한다. 기존 테이블/컬럼/값은 삭제·변경하지 않으므로 구버전 앱으로도 다시 열 수 있다.
 */
export function migrate(db: Sqlite): void {
  const add = (table: string, col: string, ddl: string): void => {
    if (!db.columns(table).has(col)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${ddl}`)
  }

  // 아주 오래된 DB는 entries에 컬럼이 없어 스키마의 인덱스 생성이 실패한다. 먼저 보강한다.
  if (db.hasTable('entries')) {
    add('entries', 'is_favorite', 'INTEGER NOT NULL DEFAULT 0')
    add('entries', 'is_archived', 'INTEGER NOT NULL DEFAULT 0')
  }
  if (db.hasTable('tags')) add('tags', 'parent_id', 'TEXT')

  // 기본 템플릿 시드는 INSERT OR IGNORE라 매번 실행하면 사용자가 지운 템플릿이 되살아난다.
  // 이미 v5가 연 DB라면 시드 구문은 제외한다.
  const seeded = readV5Version(db) > 0
  db.exec(seeded ? stripTemplateSeeds(legacySchema) : legacySchema)

  db.tx(() => {
    // ── 구버전 MigrateAsync와 동일 ──
    add('entries', 'deleted_at', 'TEXT DEFAULT NULL')
    db.exec('CREATE INDEX IF NOT EXISTS idx_entries_deleted ON entries(deleted_at)')
    add('entries', 'word_goal', 'INTEGER DEFAULT NULL')
    add('entries', 'icon', 'TEXT DEFAULT NULL')
    add('entries', 'status', "TEXT NOT NULL DEFAULT 'Active'")
    add('entries', 'priority', "TEXT NOT NULL DEFAULT 'Normal'")
    add('projects', 'default_template_id', 'TEXT DEFAULT NULL')
    db.exec(`
      CREATE TABLE IF NOT EXISTS smart_folders (
        id TEXT PRIMARY KEY, name TEXT NOT NULL, filter_project TEXT, filter_tags TEXT,
        filter_date_from TEXT, filter_date_to TEXT, filter_keyword TEXT, filter_status TEXT, filter_priority TEXT,
        sort_order INTEGER NOT NULL DEFAULT 0, created_at DATETIME DEFAULT CURRENT_TIMESTAMP);
      CREATE TABLE IF NOT EXISTS recurring_templates (
        id TEXT PRIMARY KEY,
        template_id TEXT NOT NULL REFERENCES templates(id) ON DELETE CASCADE,
        project_id TEXT REFERENCES projects(id) ON DELETE SET NULL,
        recur_type TEXT NOT NULL DEFAULT 'daily', recur_days TEXT,
        is_enabled INTEGER NOT NULL DEFAULT 1, last_run_at TEXT,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')));
      CREATE TABLE IF NOT EXISTS scheduled_tasks (
        id TEXT PRIMARY KEY,
        entry_id TEXT NOT NULL REFERENCES entries(id) ON DELETE CASCADE,
        task_text TEXT NOT NULL, due_date TEXT NOT NULL, is_done INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')));
      CREATE INDEX IF NOT EXISTS idx_tasks_due ON scheduled_tasks(due_date);
    `)
    add('smart_folders', 'filter_status', 'TEXT')
    add('smart_folders', 'filter_priority', 'TEXT')

    // ── v5 확장 (추가 전용) ──
    add('entries', 'parent_id', 'TEXT DEFAULT NULL REFERENCES entries(id) ON DELETE SET NULL')
    add('entries', 'sort_order', 'REAL NOT NULL DEFAULT 0')
    add('entries', 'cover', 'TEXT DEFAULT NULL')
    add('entries', 'is_locked', 'INTEGER NOT NULL DEFAULT 0')
    add('projects', 'icon', 'TEXT DEFAULT NULL')
    // 회의처럼 시간이 있는 기록. 'HH:mm'
    add('entries', 'start_time', 'TEXT DEFAULT NULL')
    add('entries', 'end_time', 'TEXT DEFAULT NULL')
    db.exec(`
      CREATE INDEX IF NOT EXISTS idx_entries_parent ON entries(parent_id);
      CREATE TABLE IF NOT EXISTS property_defs (
        id TEXT PRIMARY KEY,
        project_id TEXT REFERENCES projects(id) ON DELETE CASCADE,
        name TEXT NOT NULL, type TEXT NOT NULL, options TEXT NOT NULL DEFAULT '[]',
        sort_order INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')));
      CREATE TABLE IF NOT EXISTS property_values (
        entry_id TEXT NOT NULL REFERENCES entries(id) ON DELETE CASCADE,
        property_id TEXT NOT NULL REFERENCES property_defs(id) ON DELETE CASCADE,
        value TEXT NOT NULL, PRIMARY KEY (entry_id, property_id));
      CREATE INDEX IF NOT EXISTS idx_property_values_prop ON property_values(property_id);
      CREATE TABLE IF NOT EXISTS saved_views (
        id TEXT PRIMARY KEY, scope TEXT NOT NULL, name TEXT NOT NULL, type TEXT NOT NULL,
        config TEXT NOT NULL DEFAULT '{}', sort_order INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')));
      CREATE INDEX IF NOT EXISTS idx_saved_views_scope ON saved_views(scope);
      CREATE TABLE IF NOT EXISTS task_order (
        entry_id TEXT NOT NULL REFERENCES entries(id) ON DELETE CASCADE,
        name TEXT NOT NULL, pos INTEGER NOT NULL, PRIMARY KEY (entry_id, name)) WITHOUT ROWID;
      -- 회의 녹음. 소리는 첨부 파일이고 여기에는 시각과 숫자만 있다. 첨부는 이 표보다 늦게 오거나 id가 바뀔 수 있어 외래 키로 묶지 않는다.
      -- body: line이 맞는 본문을 줄인 수. 지금 본문과 다르면 예전 버전에서 고친 것이다
      CREATE TABLE IF NOT EXISTS v5_voice (
        id TEXT PRIMARY KEY,
        entry_id TEXT NOT NULL REFERENCES entries(id) ON DELETE CASCADE,
        attachment_id TEXT, file_name TEXT NOT NULL, started_at INTEGER NOT NULL, duration_ms INTEGER NOT NULL DEFAULT 0,
        state TEXT NOT NULL, levels BLOB, body INTEGER);
      CREATE INDEX IF NOT EXISTS idx_v5_voice_entry ON v5_voice(entry_id);
      CREATE TABLE IF NOT EXISTS v5_voice_marks (
        voice_id TEXT NOT NULL REFERENCES v5_voice(id) ON DELETE CASCADE,
        at_ms INTEGER NOT NULL, kind TEXT NOT NULL, line INTEGER, hash INTEGER,
        PRIMARY KEY (voice_id, at_ms, kind)) WITHOUT ROWID;
    `)

    // 트리거 정밀화: 고정/즐겨찾기/정렬만 바꿔도 수정일이 갱신되고 FTS가 두 번 재색인되던 문제를 없앤다.
    // 이름이 같으므로 구버전 앱의 CREATE TRIGGER IF NOT EXISTS는 이 트리거를 그대로 사용한다.
    db.exec(`
      DROP TRIGGER IF EXISTS entries_fts_update;
      CREATE TRIGGER entries_fts_update AFTER UPDATE OF title, content ON entries BEGIN
        INSERT INTO entries_fts(entries_fts, rowid, title, content) VALUES ('delete', old.rowid, old.title, old.content);
        INSERT INTO entries_fts(rowid, title, content) VALUES (new.rowid, new.title, new.content);
      END;
      DROP TRIGGER IF EXISTS entries_updated_at;
      CREATE TRIGGER entries_updated_at AFTER UPDATE OF title, content, entry_date, project_id, status, priority, icon, start_time, end_time ON entries BEGIN
        UPDATE entries SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = new.id;
      END;
    `)
    collectNumbered(db)
    db.run('INSERT OR REPLACE INTO app_settings(key,value) VALUES(?,?)', [V5_KEY, String(V5_SCHEMA)])
  })
}

/** Schema.sql의 `INSERT OR IGNORE INTO templates ... ;` 블록 제거 */
export function stripTemplateSeeds(sql: string): string {
  return sql.replace(/INSERT OR IGNORE INTO templates[\s\S]*?char\(10\)\);/g, '')
}
