import { tr } from '../../shared/i18n'
import { randomUUID } from 'node:crypto'
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import type * as T from '../../shared/types'
import { localDate, resolveTemplate } from '../../shared/text'
import { weekRule, workWeekNo } from '../../shared/week'
import type { AppContext } from '../context'
import { chunk, insertRow, qs, type Row } from '../db/sqlite'
import { stableId } from '../services/data/files'
import type { EntryRepo } from './entries'
import { seedIdOf, shownSnippets, shownTemplate, storedSnippet, storedTemplate } from './seed-texts'

export class SettingsRepo {
  constructor(private ctx: AppContext) {}
  all(): Record<string, string> {
    return Object.fromEntries(this.ctx.db.all('SELECT key, value FROM app_settings').map((r) => [r.key, r.value]))
  }
  get(key: string, fallback = ''): string {
    return this.ctx.db.get<{ value: string }>('SELECT value FROM app_settings WHERE key = ?', [key])?.value ?? fallback
  }
  setMany(values: Record<string, string>): void {
    this.ctx.db.tx(() => {
      for (const [k, v] of Object.entries(values)) this.ctx.db.run('INSERT OR REPLACE INTO app_settings(key,value) VALUES(?,?)', [k, String(v)])
    })
    this.ctx.changed('settings', Object.keys(values))
  }
}

/** 지울 버전을 고른다. 최근 것부터 받는다. 하루에 하나는 되도록 남기고, 모자라면 최근 날의 버전을 더 남긴다 */
export function surplus<X extends { createdAt: string }>(list: readonly X[], max: number): X[] {
  if (list.length <= max) return []
  const days = new Set<string>()
  const daily = list.filter((s) => { const d = localDate(new Date(s.createdAt)); return !days.has(d) && days.add(d) })
  // 절반은 가장 최근 버전, 나머지는 지난 날의 마지막 버전
  const keep = new Set<X>(list.slice(0, Math.ceil(max / 2)))
  for (const s of [...daily, ...list]) if (keep.size < max) keep.add(s)
  return list.filter((s) => !keep.has(s))
}

export class SnapshotRepo {
  static readonly MAX = 30
  /** 저절로 남기는 버전의 간격. 너무 자주 남기면 오래된 버전이 밀려난다 */
  static readonly GAP = 10 * 60_000
  constructor(private ctx: AppContext, private entries: EntryRepo) {}
  private map = (r: Row): T.Snapshot => ({ id: r.id, entryId: r.entry_id, content: r.content, createdAt: r.created_at })

  list(entryId: string): T.Snapshot[] {
    return this.ctx.db.all('SELECT * FROM snapshots WHERE entry_id = ? ORDER BY created_at DESC, rowid DESC', [entryId]).map(this.map)
  }
  /** 마지막 버전을 남긴 시각. 본문은 읽지 않는다. 컴퓨터의 시계가 앞서 있던 때의 버전은 세지 않는다. 세면 그 날이 올 때까지 버전이 남지 않는다 */
  lastAt(entryId: string, now: number): string | null {
    return this.ctx.db.get('SELECT MAX(created_at) AS t FROM snapshots WHERE entry_id = ? AND created_at <= ?', [entryId, new Date(now + SnapshotRepo.GAP).toISOString()])?.['t'] ?? null
  }
  create(entryId: string): T.Snapshot {
    const id = this.keep(entryId, this.entries.require(entryId).content)
    return this.map(this.ctx.db.get('SELECT * FROM snapshots WHERE id = ?', [id])!)
  }
  /** 덮어쓰기 전의 본문을 남긴다. 마지막 버전을 남긴 지 얼마 되지 않았거나 빈 본문이면 남기지 않는다 */
  keepRecent(entryId: string, content: string, now = Date.now()): void {
    if (content.trim() && now - (Date.parse(this.lastAt(entryId, now) ?? '') || 0) >= SnapshotRepo.GAP) this.keep(entryId, content)
  }
  /** 본문을 버전으로 남기고 그 id를 돌려준다. 직전 버전과 내용이 같으면 새로 만들지 않는다 */
  keep(entryId: string, content: string): string {
    const { db } = this.ctx
    return db.tx(() => {
      const last = db.get('SELECT id, content FROM snapshots WHERE entry_id = ? ORDER BY created_at DESC, rowid DESC LIMIT 1', [entryId])
      if (last?.['content'] === content) return last['id'] as string
      const id = randomUUID()
      db.run('INSERT INTO snapshots (id, entry_id, content) VALUES (?,?,?)', [id, entryId, content])
      const all = db.all('SELECT id, created_at FROM snapshots WHERE entry_id = ? ORDER BY created_at DESC, rowid DESC', [entryId]).map((r) => ({ id: r.id as string, createdAt: r.created_at as string }))
      for (const old of surplus(all, SnapshotRepo.MAX)) db.run('DELETE FROM snapshots WHERE id = ?', [old.id])
      return id
    })
  }
  restore(id: string): T.Entry {
    const s = this.ctx.db.get('SELECT * FROM snapshots WHERE id = ?', [id])
    if (!s) throw new Error(tr('스냅샷을 찾을 수 없습니다.'))
    this.create(s['entry_id'])
    return this.entries.update(s['entry_id'], { content: s['content'] })
  }
}

export class DraftRepo {
  /** 앱을 켠 뒤에 이 앱이 초안을 남긴 기록 */
  private own = new Set<string>()
  constructor(private ctx: AppContext, private entries: EntryRepo, private snapshots: SnapshotRepo) {}
  save(entryId: string, title: string, content: string): void {
    // 지난번에 저장하지 못한 초안을 아직 확인하지 않았다. 덮어쓰면 그 글이 사라지므로 버전 기록에 남긴다
    if (!this.own.has(entryId)) {
      const left = this.ctx.db.get('SELECT d.content FROM drafts d JOIN entries e ON e.id = d.entry_id WHERE d.entry_id = ? AND d.content <> e.content', [entryId])
      if (left) this.snapshots.keep(entryId, left['content'])
      this.own.add(entryId)
    }
    this.ctx.db.run(
      `INSERT INTO drafts(entry_id,title,content,saved_at) VALUES(?,?,?,strftime('%Y-%m-%dT%H:%M:%fZ','now'))
       ON CONFLICT(entry_id) DO UPDATE SET title=excluded.title, content=excluded.content, saved_at=excluded.saved_at`, [entryId, title, content])
  }
  clear(entryId: string): void {
    this.ctx.db.run('DELETE FROM drafts WHERE entry_id = ?', [entryId])
  }
  /** 본문을 저장했다. 이번에 남긴 초안은 이제 본문보다 오래됐으므로, 이때 앱이 갑자기 끝나도 복구하라고 하지 않게 함께 지운다 */
  saved(entryId: string): void {
    if (this.own.has(entryId)) this.clear(entryId)
  }
  /** 저장된 기록과 실제로 내용이 다른 초안만 */
  pending(): T.Draft[] {
    return this.ctx.db
      .all(`SELECT d.*, e.title AS entry_title FROM drafts d JOIN entries e ON e.id = d.entry_id
            WHERE e.deleted_at IS NULL AND (d.title <> e.title OR d.content <> e.content) ORDER BY d.saved_at DESC`)
      .map((r) => ({ entryId: r.entry_id, title: r.title, content: r.content, savedAt: r.saved_at, entryTitle: r.entry_title }))
  }
  restore(entryId: string): T.Entry | null {
    const d = this.ctx.db.get('SELECT * FROM drafts WHERE entry_id = ?', [entryId])
    if (!d) return null
    const e = this.entries.update(entryId, { title: d['title'], content: d['content'] })
    this.clear(entryId)
    return e
  }
  discardAll(): void {
    this.ctx.db.run('DELETE FROM drafts')
  }
}

export class TemplateRepo {
  constructor(private ctx: AppContext) {}
  private map = (r: Row): T.Template => ({ id: r.id, name: r.name, content: r.content, createdAt: r.created_at, isBuiltin: String(r.id).startsWith('tpl-') })
  list(): T.Template[] {
    return this.ctx.db.all('SELECT * FROM templates ORDER BY rowid').map((r) => shownTemplate(this.map(r)))
  }
  get(id: string): T.Template | null {
    const r = this.ctx.db.get('SELECT * FROM templates WHERE id = ?', [id])
    return r ? shownTemplate(this.map(r)) : null
  }
  save(d: { id?: string; name: string; content: string }): T.Template {
    if (!d.name.trim()) throw new Error(tr('템플릿 이름을 입력하세요.'))
    const id = d.id ?? randomUUID()
    const { name, content } = storedTemplate(d.id, { name: d.name.trim(), content: d.content })
    this.ctx.db.run('INSERT INTO templates (id,name,content) VALUES (?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name, content=excluded.content', [id, name, content])
    this.ctx.changed('templates', [id])
    return this.get(id)!
  }
  /** 템플릿 파일에서 없는 것만 더하고 그 id를 준다. 기본 템플릿은 어느 언어로 적혀 있어도 이미 있는 것으로 본다 */
  bring(list: readonly { name: string; content: string }[]): string[] {
    const mine = this.ctx.db.all('SELECT * FROM templates').map(this.map)
    const line = (t: { name: string; content: string }): string => `${t.name}\n${t.content}`
    const have = new Set([...mine, ...mine.map((t) => shownTemplate(t))].map(line))
    const kept = new Set(mine.filter((t) => seedIdOf(t) === t.id).map((t) => t.id))
    return list.filter((x) => !have.has(line(x)) && !kept.has(seedIdOf(x) ?? '')).map((x) => this.save({ name: x.name, content: x.content }).id)
  }
  remove(id: string): void {
    this.ctx.db.tx(() => {
      this.ctx.db.run('UPDATE projects SET default_template_id = NULL WHERE default_template_id = ?', [id])
      this.ctx.db.run('DELETE FROM templates WHERE id = ?', [id])
    })
    this.ctx.changed('templates')
    this.ctx.changed('recurring')
  }
  render(id: string, projectId?: string | null, now?: Date): string {
    const t = this.get(id)
    if (!t) throw new Error(tr('템플릿을 찾을 수 없습니다.'))
    const projectName = projectId ? (this.ctx.db.get('SELECT name FROM projects WHERE id = ?', [projectId])?.['name'] as string | undefined) : null
    const week = workWeekNo(localDate(now ?? new Date()), weekRule(new SettingsRepo(this.ctx).all()))
    return resolveTemplate(t.content, { projectName, userName: this.ctx.userName, now, week })
  }
}

const DEFAULT_SNIPPETS: Record<string, string> = {
  mtg: '## 회의록\n\n**일시**: {date}\n**참석자**: \n**안건**: \n\n### 논의 사항\n- \n\n### 결정 사항\n- \n\n### Action Items\n- [ ] ',
  daily: '## 일일 업무 보고 — {date}\n\n### 완료\n- \n\n### 진행 중\n- \n\n### 예정\n- ',
  todo: '- [ ] \n- [ ] \n- [ ] ',
  tbl3: '| 항목 | 내용 | 비고 |\n|---|---|---|\n|  |  |  |',
  tbl2: '| 항목 | 내용 |\n|---|---|\n|  |  |',
  code: '```\n\n```',
  link: '[텍스트](URL)',
  img: '![설명](이미지경로)',
  hr: '\n---\n',
  week: '## 주간 보고 — {date}\n\n### 금주 실적\n- \n\n### 차주 계획\n- \n\n### 이슈/리스크\n- '
}
/** snippets.json 형식은 구버전과 같다: { 단축어: 본문 } */
export class SnippetRepo {
  constructor(private ctx: AppContext) {}
  /** 화면에 보일 글. 손대지 않은 기본 스니펫은 화면의 언어로 옮긴다 */
  all(): Record<string, string> {
    return shownSnippets(this.stored(), DEFAULT_SNIPPETS)
  }
  /** 파일에 적힌 글. 다른 컴퓨터와 맞출 때는 이것을 쓴다 */
  stored(): Record<string, string> {
    try {
      if (existsSync(this.ctx.paths.snippets)) {
        // 구버전은 저장 시 기본값까지 모두 기록하므로, 파일이 있으면 파일이 전체 목록이다
        return JSON.parse(readFileSync(this.ctx.paths.snippets, 'utf8').replace(/^\uFEFF/, '')) as Record<string, string>
      }
    } catch (e) {
      console.error('[snippets] 읽기 실패, 기본값 사용', e)
    }
    return { ...DEFAULT_SNIPPETS }
  }
  private write(s: Record<string, string>): void {
    const file = this.ctx.paths.snippets
    // 쓰다가 끊겨도 원래 파일이 남게 한다
    writeFileSync(`${file}.tmp`, JSON.stringify(s, null, 2))
    this.keepBroken(file)
    renameSync(`${file}.tmp`, file)
    this.ctx.changed('snippets')
  }
  /** 파일의 내용이 깨졌는지. 이때 all()은 기본값을 돌려준다. 잠깐 열지 못한 것은 깨진 것이 아니므로 오류로 알린다 */
  get broken(): boolean {
    if (!existsSync(this.ctx.paths.snippets)) return false
    const text = readFileSync(this.ctx.paths.snippets, 'utf8')
    try {
      JSON.parse(text.replace(/^\uFEFF/, ''))
      return false
    } catch {
      return true
    }
  }
  /** 읽을 수 없는 파일을 덮어쓰면 만들어 둔 스니펫이 사라진다. 이름을 바꿔 남겨 둔다 */
  private keepBroken(file: string): void {
    if (this.broken) renameSync(file, file.replace(/\.json$/, `.broken-${Date.now()}.json`))
  }
  /** 파일이 깨졌거나 없다. 처음부터 없던 것인지는 부르는 쪽에서 안다 */
  get lost(): boolean {
    return !existsSync(this.ctx.paths.snippets) || this.broken
  }
  /** 깨지거나 없어진 파일을 다른 곳에 남아 있던 내용으로 바꾼다 */
  repair(s: Record<string, string>): void {
    if (this.lost) this.write(s)
  }
  save(key: string, body: string): void {
    if (!key.trim()) throw new Error(tr('단축어를 입력하세요.'))
    this.put(key.trim(), storedSnippet(key.trim(), body, DEFAULT_SNIPPETS))
  }
  /** 받은 글을 그대로 적는다 */
  put(key: string, body: string): void {
    this.write({ ...this.stored(), [key]: body })
  }
  remove(key: string): void {
    const s = this.stored()
    delete s[key]
    this.write(s)
  }
}

export class ReminderRepo {
  constructor(private ctx: AppContext) {}
  private sel = 'SELECT r.*, e.title AS entry_title FROM reminders r LEFT JOIN entries e ON e.id = r.entry_id'
  private map = (r: Row): T.Reminder => ({
    id: r.id, entryId: r.entry_id, entryTitle: r.entry_title, title: r.title,
    // 구버전 값은 .NET "O" 형식(소수 7자리, 오프셋 없으면 로컬 시간). JS Date가 동일하게 해석한다
    remindAt: new Date(r.remind_at).toISOString(), isDone: !!r.is_done, createdAt: r.created_at
  })
  list(o: { entryId?: string; includeDone?: boolean } = {}): T.Reminder[] {
    return this.ctx.db
      .all(`${this.sel} WHERE (? IS NULL OR r.entry_id = ?) AND (? = 1 OR r.is_done = 0)`, [o.entryId ?? null, o.entryId ?? null, +!!o.includeDone])
      .map(this.map)
      .sort((a, b) => +a.isDone - +b.isDone || a.remindAt.localeCompare(b.remindAt))
  }
  get(id: string): T.Reminder {
    const r = this.ctx.db.get(`${this.sel} WHERE r.id = ?`, [id])
    if (!r) throw new Error(tr('알림을 찾을 수 없습니다.'))
    return this.map(r)
  }
  due(now = new Date()): T.Reminder[] {
    return this.list().filter((r) => r.remindAt <= now.toISOString())
  }
  create(d: { entryId?: string | null; title: string; remindAt: string }): T.Reminder {
    const id = randomUUID()
    this.ctx.db.run('INSERT INTO reminders (id,entry_id,title,remind_at) VALUES (?,?,?,?)', [id, d.entryId ?? null, d.title, toLegacyLocal(d.remindAt)])
    this.ctx.changed('reminders', [id])
    return this.get(id)
  }
  update(id: string, p: { title?: string; remindAt?: string; isDone?: boolean }): T.Reminder {
    const cur = this.get(id)
    this.ctx.db.run('UPDATE reminders SET title = ?, remind_at = ?, is_done = ? WHERE id = ?',
      [p.title ?? cur.title, toLegacyLocal(p.remindAt ?? cur.remindAt), +(p.isDone ?? cur.isDone), id])
    this.ctx.changed('reminders', [id])
    return this.get(id)
  }
  remove(id: string): void {
    this.ctx.db.run('DELETE FROM reminders WHERE id = ?', [id])
    this.ctx.changed('reminders')
  }
}

/** .NET DateTime.ToString("O") (Kind=Unspecified/로컬 벽시계) 형식. 구버전 앱의 문자열 비교와 호환된다 */
export function toLegacyLocal(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) throw new Error(tr('알림 시각이 올바르지 않습니다.'))
  const p = (n: number, w = 2): string => String(n).padStart(w, '0')
  return `${localDate(d)}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}.${p(d.getMilliseconds(), 3)}0000`
}

export class RecurringRepo {
  constructor(private ctx: AppContext, private templates: TemplateRepo, private entries: EntryRepo) {}
  list(): T.RecurringTemplate[] {
    return this.ctx.db
      .all('SELECT * FROM recurring_templates ORDER BY created_at DESC')
      .map((r) => ({
        id: r.id, templateId: r.template_id, templateName: this.templates.get(r.template_id)?.name ?? '',
        projectId: r.project_id, recurType: r.recur_type, recurDays: r.recur_days, isEnabled: !!r.is_enabled, lastRunAt: r.last_run_at, createdAt: r.created_at
      }))
  }
  create(d: { templateId: string; projectId?: string | null; recurType: T.RecurType; recurDays?: string | null }): T.RecurringTemplate {
    const id = randomUUID()
    this.ctx.db.run('INSERT INTO recurring_templates (id,template_id,project_id,recur_type,recur_days) VALUES (?,?,?,?,?)', [id, d.templateId, d.projectId ?? null, d.recurType, d.recurDays ?? null])
    this.ctx.changed('recurring')
    return this.list().find((r) => r.id === id)!
  }
  setEnabled(id: string, on: boolean): void {
    this.ctx.db.run('UPDATE recurring_templates SET is_enabled = ? WHERE id = ?', [+on, id])
    this.ctx.changed('recurring')
  }
  remove(id: string): void {
    this.ctx.db.run('DELETE FROM recurring_templates WHERE id = ?', [id])
    this.ctx.changed('recurring')
  }
  /** 앱 시작/자정에 호출. 오늘 실행할 반복 템플릿으로 기록을 만든다 */
  runDue(now = new Date()): number {
    const today = localDate(now)
    let n = 0
    for (const r of this.list()) {
      if (!r.isEnabled || (r.lastRunAt && localDate(new Date(r.lastRunAt)) >= today)) continue
      const days = (r.recurDays ?? '').split(',').map((x) => parseInt(x.trim(), 10))
      const hit = r.recurType === 'daily' || (r.recurType === 'weekly' && days.includes(now.getDay())) || (r.recurType === 'monthly' && days.includes(now.getDate()))
      const t = hit ? this.templates.get(r.templateId) : null
      if (!t?.content.trim()) continue
      // 동기화하는 다른 컴퓨터가 이미 만들었으면 다시 만들지 않는다
      const id = stableId('recurring', r.id, today)
      const made = this.ctx.db.get('SELECT 1 AS x FROM entries WHERE id = ?', [id])
      this.ctx.db.tx(() => {
        if (!made) this.entries.create({ id, title: `${t.name} — ${today}`, content: this.templates.render(t.id, r.projectId, now), entryDate: today, projectId: r.projectId })
        this.ctx.db.run('UPDATE recurring_templates SET last_run_at = ? WHERE id = ?', [now.toISOString(), r.id])
      })
      if (!made) n++
    }
    if (n) this.ctx.changed('recurring')
    return n
  }
}

export class SmartFolderRepo {
  constructor(private ctx: AppContext) {}
  private map = (r: Row): T.SmartFolder => ({
    id: r.id, name: r.name, filterProject: r.filter_project || null, filterTags: r.filter_tags || null, filterDateFrom: r.filter_date_from || null,
    filterDateTo: r.filter_date_to || null, filterKeyword: r.filter_keyword || null, filterStatus: r.filter_status || null, filterPriority: r.filter_priority || null,
    sortOrder: r.sort_order, createdAt: String(r.created_at)
  })
  list(): T.SmartFolder[] {
    return this.ctx.db.all('SELECT * FROM smart_folders ORDER BY sort_order, name').map(this.map)
  }
  get(id: string): T.SmartFolder {
    const r = this.ctx.db.get('SELECT * FROM smart_folders WHERE id = ?', [id])
    if (!r) throw new Error(tr('스마트 폴더를 찾을 수 없습니다.'))
    return this.map(r)
  }
  save(d: Partial<T.SmartFolder> & { name: string }): T.SmartFolder {
    const cur = d.id ? this.map(this.ctx.db.get('SELECT * FROM smart_folders WHERE id = ?', [d.id]) ?? {}) : null
    const id = d.id ?? randomUUID()
    const v = { ...cur, ...d }
    this.ctx.db.run(
      `INSERT INTO smart_folders (id,name,filter_project,filter_tags,filter_date_from,filter_date_to,filter_keyword,filter_status,filter_priority,sort_order)
       VALUES (?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name, filter_project=excluded.filter_project, filter_tags=excluded.filter_tags,
       filter_date_from=excluded.filter_date_from, filter_date_to=excluded.filter_date_to, filter_keyword=excluded.filter_keyword,
       filter_status=excluded.filter_status, filter_priority=excluded.filter_priority, sort_order=excluded.sort_order`,
      [id, v.name, v.filterProject ?? null, v.filterTags ?? null, v.filterDateFrom ?? null, v.filterDateTo ?? null, v.filterKeyword ?? null, v.filterStatus ?? null, v.filterPriority ?? null, v.sortOrder ?? 0])
    this.ctx.changed('smartFolders', [id])
    return this.get(id)
  }
  remove(id: string): void {
    this.ctx.db.run('DELETE FROM smart_folders WHERE id = ?', [id])
    this.ctx.changed('smartFolders')
  }
}

export class PropertyRepo {
  constructor(private ctx: AppContext) {}
  private map = (r: Row): T.PropertyDef => ({ id: r.id, projectId: r.project_id, name: r.name, type: r.type, options: JSON.parse(r.options) as T.PropertyOption[], sortOrder: r.sort_order })
  /** projectId를 주면 공통 속성 + 해당 프로젝트 속성 */
  defs(projectId?: string | null): T.PropertyDef[] {
    const rows = projectId === undefined
      ? this.ctx.db.all('SELECT * FROM property_defs ORDER BY sort_order, created_at')
      : this.ctx.db.all('SELECT * FROM property_defs WHERE project_id IS NULL OR project_id = ? ORDER BY sort_order, created_at', [projectId])
    return rows.map(this.map)
  }
  saveDef(d: Partial<T.PropertyDef> & { name: string; type: T.PropertyType }): T.PropertyDef {
    const id = d.id ?? randomUUID()
    const cur = this.ctx.db.get('SELECT * FROM property_defs WHERE id = ?', [id])
    const v = { projectId: null, options: [], sortOrder: this.ctx.db.get('SELECT COUNT(*) AS n FROM property_defs')!['n'] as number, ...(cur ? this.map(cur) : {}), ...d }
    this.ctx.db.run(
      `INSERT INTO property_defs (id,project_id,name,type,options,sort_order) VALUES (?,?,?,?,?,?)
       ON CONFLICT(id) DO UPDATE SET project_id=excluded.project_id, name=excluded.name, type=excluded.type, options=excluded.options, sort_order=excluded.sort_order`,
      [id, v.projectId ?? null, v.name, v.type, JSON.stringify(v.options), v.sortOrder])
    this.ctx.changed('properties')
    return this.map(this.ctx.db.get('SELECT * FROM property_defs WHERE id = ?', [id])!)
  }
  /** 속성과 값을 지우기 전의 모습 */
  capture(id: string): T.PropertyUndo | null {
    const row = this.ctx.db.get('SELECT * FROM property_defs WHERE id = ?', [id])
    return row ? { row: { ...row }, values: this.ctx.db.all('SELECT entry_id AS entryId, value FROM property_values WHERE property_id = ?', [id]).map((r) => ({ entryId: r['entryId'], value: r['value'] })) } : null
  }
  /** 지금도 있는 기록의 값만 되돌린다 */
  restore(u: T.PropertyUndo): void {
    insertRow(this.ctx.db, 'property_defs', u.row)
    for (const v of u.values)
      this.ctx.db.run('INSERT OR IGNORE INTO property_values (entry_id, property_id, value) SELECT id, ?, ? FROM entries WHERE id = ?', [String(u.row['id']), v.value, v.entryId])
  }
  removeDef(id: string): T.PropertyUndo | null {
    const undo = this.capture(id)
    this.ctx.db.run('DELETE FROM property_defs WHERE id = ?', [id])
    this.ctx.changed('properties')
    return undo
  }
  undoRemoveDef(u: T.PropertyUndo): void {
    const project = u.row['project_id']
    if (project && !this.ctx.db.get('SELECT 1 AS x FROM projects WHERE id = ?', [String(project)])) throw new Error(tr('속성이 있던 프로젝트가 없어 되돌리지 못했습니다.'))
    this.ctx.db.tx(() => this.restore(u))
    this.ctx.changed('properties')
  }
  values(entryIds: string[]): Record<string, T.PropertyValues> {
    const out: Record<string, T.PropertyValues> = {}
    for (const ids of chunk(entryIds))
      for (const r of this.ctx.db.all(`SELECT * FROM property_values WHERE entry_id IN (${qs(ids.length)})`, ids))
        (out[r.entry_id] ??= {})[r.property_id] = JSON.parse(r.value) as T.PropertyValue
    return out
  }
  setValue(entryId: string, propertyId: string, value: T.PropertyValue): void {
    if (value === null || value === '' || (Array.isArray(value) && !value.length))
      this.ctx.db.run('DELETE FROM property_values WHERE entry_id = ? AND property_id = ?', [entryId, propertyId])
    else this.ctx.db.run('INSERT OR REPLACE INTO property_values (entry_id, property_id, value) VALUES (?,?,?)', [entryId, propertyId, JSON.stringify(value)])
    this.ctx.changed('properties', [entryId])
  }
}

export class ViewRepo {
  constructor(private ctx: AppContext) {}
  private map = (r: Row): T.SavedView => ({ id: r.id, scope: r.scope, name: r.name, type: r.type, config: JSON.parse(r.config) as T.ViewConfig, sortOrder: r.sort_order })
  list(scope: string): T.SavedView[] {
    return this.ctx.db.all('SELECT * FROM saved_views WHERE scope = ? ORDER BY sort_order, created_at', [scope]).map(this.map)
  }
  save(v: Partial<T.SavedView> & { scope: string; name: string; type: T.ViewType }): T.SavedView {
    const id = v.id ?? randomUUID()
    const cur = this.ctx.db.get('SELECT * FROM saved_views WHERE id = ?', [id])
    const n = { config: {}, sortOrder: this.list(v.scope).length, ...(cur ? this.map(cur) : {}), ...v }
    this.ctx.db.run(
      `INSERT INTO saved_views (id,scope,name,type,config,sort_order) VALUES (?,?,?,?,?,?)
       ON CONFLICT(id) DO UPDATE SET scope=excluded.scope, name=excluded.name, type=excluded.type, config=excluded.config, sort_order=excluded.sort_order`,
      [id, n.scope, n.name, n.type, JSON.stringify(n.config), n.sortOrder])
    this.ctx.changed('views')
    return this.map(this.ctx.db.get('SELECT * FROM saved_views WHERE id = ?', [id])!)
  }
  remove(id: string): void {
    this.ctx.db.run('DELETE FROM saved_views WHERE id = ?', [id])
    this.ctx.changed('views')
  }
}
