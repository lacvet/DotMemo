/**
 * 구버전 C# 앱(v4.7)이 만드는 것과 같은 데이터 폴더를 생성한다.
 * 스키마는 src/SNotion/Services/Schema.sql + DatabaseService.MigrateAsync의 ALTER 문과 동일하다.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

export const WIN_ATTACH = 'C:\\Users\\user\\AppData\\Roaming\\SNotion\\attachments'
export const IDS = {
  projA: '11111111-1111-4111-8111-111111111111', projB: '22222222-2222-4222-8222-222222222222',
  e1: 'aaaaaaaa-0000-4000-8000-000000000001', e2: 'aaaaaaaa-0000-4000-8000-000000000002', e3: 'aaaaaaaa-0000-4000-8000-000000000003',
  e4: 'aaaaaaaa-0000-4000-8000-000000000004', tag: 'bbbbbbbb-0000-4000-8000-000000000001'
}
export const CONTENT_1 = `# 주간 회의\r\n\r\n==중요== 내용과 [[설계 문서]] 참고\r\n- [ ] 보고서 작성 >2026-04-10\r\n- [x] 메일 발송 >2026-04-09\r\n\r\n![그림 1.png](${WIN_ATTACH}\\${IDS.e1}\\그림 1.png)\r\n`

export function createLegacyData(dir: string, opts: { ancient?: boolean } = {}): void {
  mkdirSync(join(dir, 'attachments', IDS.e1), { recursive: true })
  writeFileSync(join(dir, 'attachments', IDS.e1, '그림 1.png'), Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64'))
  writeFileSync(join(dir, 'snippets.json'), JSON.stringify({ sig: '홍길동 드림 {date}' }, null, 2))
  const db = new DatabaseSync(join(dir, 'snotion.db'))
  if (opts.ancient) {
    // 초기 버전: 즐겨찾기/보관/휴지통/상태 컬럼이 없던 시절
    db.exec(`CREATE TABLE projects (id TEXT PRIMARY KEY, name TEXT NOT NULL, parent_id TEXT, color TEXT NOT NULL DEFAULT '#6C63FF', status TEXT NOT NULL DEFAULT 'active', is_pinned INTEGER NOT NULL DEFAULT 0, sort_order INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')), updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')));
      CREATE TABLE entries (id TEXT PRIMARY KEY, title TEXT NOT NULL DEFAULT '', content TEXT NOT NULL DEFAULT '', entry_date TEXT NOT NULL, project_id TEXT REFERENCES projects(id) ON DELETE SET NULL, is_pinned INTEGER NOT NULL DEFAULT 0, word_count INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')), updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')));
      CREATE TABLE tags (id TEXT PRIMARY KEY, name TEXT NOT NULL UNIQUE, color TEXT NOT NULL DEFAULT '#94A3B8', created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')));`)
    db.prepare('INSERT INTO entries (id,title,content,entry_date) VALUES (?,?,?,?)').run(IDS.e1, '옛 기록', '본문', '2026-01-02')
    db.close()
    return
  }
  db.exec(readFileSync(new URL('../src/main/db/legacy-schema.sql', import.meta.url), 'utf8'))
  db.exec(`ALTER TABLE entries ADD COLUMN deleted_at TEXT DEFAULT NULL;
    CREATE INDEX IF NOT EXISTS idx_entries_deleted ON entries(deleted_at);
    ALTER TABLE projects ADD COLUMN default_template_id TEXT DEFAULT NULL;
    ALTER TABLE entries ADD COLUMN word_goal INTEGER DEFAULT NULL;
    CREATE TABLE smart_folders (id TEXT PRIMARY KEY, name TEXT NOT NULL, filter_project TEXT, filter_tags TEXT, filter_date_from TEXT, filter_date_to TEXT, filter_keyword TEXT, filter_status TEXT, filter_priority TEXT, sort_order INTEGER NOT NULL DEFAULT 0, created_at DATETIME DEFAULT CURRENT_TIMESTAMP);
    ALTER TABLE entries ADD COLUMN icon TEXT DEFAULT NULL;
    ALTER TABLE entries ADD COLUMN status TEXT NOT NULL DEFAULT 'Active';
    ALTER TABLE entries ADD COLUMN priority TEXT NOT NULL DEFAULT 'Normal';
    CREATE TABLE recurring_templates (id TEXT PRIMARY KEY, template_id TEXT NOT NULL REFERENCES templates(id) ON DELETE CASCADE, project_id TEXT REFERENCES projects(id) ON DELETE SET NULL, recur_type TEXT NOT NULL DEFAULT 'daily', recur_days TEXT, is_enabled INTEGER NOT NULL DEFAULT 1, last_run_at TEXT, created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')));
    CREATE TABLE scheduled_tasks (id TEXT PRIMARY KEY, entry_id TEXT NOT NULL REFERENCES entries(id) ON DELETE CASCADE, task_text TEXT NOT NULL, due_date TEXT NOT NULL, is_done INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')));
    CREATE INDEX IF NOT EXISTS idx_tasks_due ON scheduled_tasks(due_date);`)
  const p = db.prepare('INSERT INTO projects (id,name,parent_id,color,status,is_pinned,sort_order) VALUES (?,?,?,?,?,?,?)')
  p.run(IDS.projA, 'ORB 업무', null, '#EF4444', 'active', 1, 0)
  p.run(IDS.projB, '개인', null, '#10B981', 'hold', 0, 1)
  const e = db.prepare('INSERT INTO entries (id,title,content,entry_date,project_id,is_pinned,is_favorite,is_archived,word_count,word_goal,icon,status,priority) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)')
  e.run(IDS.e1, '주간 회의', CONTENT_1, '2026-04-08', IDS.projA, 1, 0, 0, 20, 500, '📋', 'Waiting', 'High')
  e.run(IDS.e2, '설계 문서', '## 개요\n\n표준 회의록을 정리한다.\n\n```ts\n- [ ] 코드 안 체크박스\n```\n', '2026-04-07', null, 0, 1, 0, 9, null, null, 'Active', 'Normal')
  e.run(IDS.e3, '보관된 기록', '보관 내용', '2026-03-01', IDS.projB, 0, 0, 1, 2, null, null, 'Done', 'Low')
  e.run(IDS.e4, '지운 기록', '삭제 내용', '2026-03-02', null, 0, 0, 0, 2, null, null, 'Active', 'Normal')
  db.prepare('UPDATE entries SET deleted_at = ? WHERE id = ?').run('2026-04-20T01:02:03.1234567Z', IDS.e4)
  db.prepare('INSERT INTO tags (id,name,color) VALUES (?,?,?)').run(IDS.tag, '업무/회의', '#3B82F6')
  db.prepare('INSERT INTO entry_tags VALUES (?,?)').run(IDS.e1, IDS.tag)
  db.prepare('INSERT INTO attachments (id,entry_id,file_name,file_path,mime_type,file_size) VALUES (?,?,?,?,?,?)').run('att-1', IDS.e1, '그림 1.png', `${WIN_ATTACH}\\${IDS.e1}\\그림 1.png`, 'image/png', 70)
  db.prepare('INSERT INTO snapshots (id,entry_id,content) VALUES (?,?,?)').run('snap-1', IDS.e1, '# 이전 내용')
  db.prepare('INSERT INTO reminders (id,entry_id,title,remind_at) VALUES (?,?,?,?)').run('rem-1', IDS.e1, '회의 준비', '2026-04-08T09:30:00.0000000')
  db.prepare("INSERT INTO smart_folders (id,name,filter_project,filter_tags,filter_status) VALUES ('sf-1','대기 업무','ORB 업무','업무/회의','waiting')").run()
  // 저장한 검색. 항목은 U+001F, 표시이름과 값은 U+001E, 값은 `검색어|프로젝트 id|태그|부터|까지`다
  const search = (name: string, value: string): string => `${name}\u001E${value}`
  db.prepare("INSERT OR REPLACE INTO app_settings VALUES ('saved_searches_v2', ?)").run([
    search('회의 [프로젝트] #업무/회의', `회의|${IDS.projA}|업무/회의||`),
    search('설계 >2026-04-01 <2026-04-30', '설계|||2026-04-01|2026-04-30'),
    search('검토 -취소', '검토 -취소||||'),
    search('(필터 검색)', 'is:favorite||||'),
    search('없는 [프로젝트]', '|99999999-9999-4999-8999-999999999999|||'),
    search('#없는태그', '||없는태그||'),
    search('깨진 날짜', '글|||어제|'),
    '회의록'
  ].join('\u001F'))
  db.exec("INSERT OR REPLACE INTO app_settings VALUES ('theme','Nord'),('shortcut_new_entry','Ctrl+Shift+Y'),('sort_mode','제목순')")
  db.prepare("DELETE FROM templates WHERE id = 'tpl-study'").run()
  db.close()
}
