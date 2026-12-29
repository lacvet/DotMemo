/**
 * Electron에 의존하지 않는 데이터 코어. 단위 테스트는 이 모듈만으로 실제 DB를 열어 검증한다.
 */
import { tr } from '../shared/i18n'
import { existsSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { backup } from 'node:sqlite'
import type { DataScope } from '../shared/api'
import { countryFor, readCountry } from '../shared/holidays'
import { lang } from '../shared/i18n'
import { LANG_KEY } from '../shared/i18n/langs'
import { keepOldLook } from '../shared/settings'
import { freeTitle, lengthOf, MEETING_BODY, meetingTime, nextTitle, titleLink } from '../shared/meeting'
import { localDate } from '../shared/text'
import type { CarryUndo, Entry, EntryCreate, EntrySummary, RenamedLinks, RenameUndo, SaveResult, TaskChange, TaskRef, TaskUndo } from '../shared/types'
import { OFF_SCOPE, readDaysOff, workDays, type WorkDays } from '../shared/workdays'
import type { AppContext } from './context'
import { applyPragmas, migrate, needsMigration } from './db/migrate'
import type { DataPaths } from './db/paths'
import { Sqlite } from './db/sqlite'
import { AttachmentRepo } from './repos/attachments'
import { BlockRepo } from './repos/blocks'
import { EntryRepo } from './repos/entries'
import { LinkRepo } from './repos/links'
import { DraftRepo, PropertyRepo, RecurringRepo, ReminderRepo, SettingsRepo, SmartFolderRepo, SnapshotRepo, SnippetRepo, TemplateRepo, ViewRepo } from './repos/misc'
import { PictureDrafts } from './repos/picture-drafts'
import { forgetPlaces } from './repos/places'
import { ProjectRename } from './repos/project-rename'
import { moveOwnSavedSearches } from './repos/saved-searches'
import { ProjectRepo } from './repos/projects'
import { parsePriority, parseStatus, SearchRepo } from './repos/search'
import { StepDrafts } from './repos/step-drafts'
import { TagRepo } from './repos/tags'
import { appendItems, dropAdded, editTaskLine, fillTasks, keepProjects, takeTasks } from './repos/task-lines'
import { lineProjects } from '../shared/project-scope'
import { TaskRepo } from './repos/tasks'
import { VoiceRepo } from './repos/voice'

/** 아직 보내지 않은 바뀜의 알림 */
export type Held = Map<DataScope, Set<string>>

export class Core implements AppContext {
  db!: Sqlite
  readonly tags = new TagRepo(this)
  readonly entries = new EntryRepo(this, this.tags)
  readonly properties = new PropertyRepo(this)
  readonly projects = new ProjectRepo(this, this.properties)
  readonly attachments = new AttachmentRepo(this)
  readonly settings = new SettingsRepo(this)
  readonly snapshots = new SnapshotRepo(this, this.entries)
  readonly drafts = new DraftRepo(this, this.entries, this.snapshots)
  readonly templates = new TemplateRepo(this)
  readonly snippets = new SnippetRepo(this)
  readonly reminders = new ReminderRepo(this)
  readonly recurring = new RecurringRepo(this, this.templates, this.entries)
  readonly smartFolders = new SmartFolderRepo(this)
  readonly views = new ViewRepo(this)
  readonly tasks = new TaskRepo(this, this.entries)
  readonly blocks = new BlockRepo(this)
  readonly voices = new VoiceRepo(this)
  readonly search = new SearchRepo(this)
  readonly pictureDrafts = new PictureDrafts(() => this.paths.pictureDrafts, () => this.paths.strayDrafts)
  readonly stepDrafts = new StepDrafts(() => this.paths.stepDrafts)
  readonly links = new LinkRepo(this)
  readonly renaming = new ProjectRename(this, this.projects, this.entries, this.snapshots, this.tasks)

  private constructor(
    readonly paths: DataPaths,
    readonly userName: string,
    private notify: (scope: DataScope, ids?: string[]) => void
  ) {}

  static async open(paths: DataPaths, opts: { userName?: string; notify?: (scope: DataScope, ids?: string[]) => void } = {}): Promise<Core> {
    const c = new Core(paths, opts.userName ?? '', opts.notify ?? (() => {}))
    await c.openDb()
    return c
  }

  private async openDb(): Promise<void> {
    mkdirSync(this.paths.attachments, { recursive: true })
    const existed = existsSync(this.paths.db)
    const db = new Sqlite(this.paths.db)
    try {
      applyPragmas(db)
      // 구버전 DB를 처음 여는 경우: 스키마를 바꾸기 전에 원본을 통째로 보관한다
      if (existed && needsMigration(db)) {
        const dir = join(this.paths.autoBackups, 'Migration')
        mkdirSync(dir, { recursive: true })
        const stamp = new Date().toISOString().replace(/[-:]/g, '').replace('T', '_').slice(0, 15)
        await backup(db.raw, join(dir, `pre_v5_${stamp}.db`))
      }
      migrate(db)
      // 정전으로 꺼져도 '저장됨'으로 보인 글이 되돌아가지 않게 저장할 때마다 디스크에 쓴다. 스키마 구문이 NORMAL로 되돌리므로 그 뒤에 정한다
      db.exec('PRAGMA synchronous = FULL')
      // 본 파일로 옮기는 일은 services/checkpoint가 한다. 그것이 못 하고 있을 때만 저장하면서 옮긴다(16MB)
      db.exec('PRAGMA wal_autocheckpoint = 4000')
    } catch (e) {
      db.close()
      throw e
    }
    this.db = db
    this.tasks.memo.start()
    this.entries.resetCache()
    const old = keepOldLook(this.settings.all())
    if (Object.keys(old).length) this.settings.setMany(old)
    moveOwnSavedSearches(db)
    // 새로 설치했다. 쓰던 데이터에는 적지 않아 한국어로 남는다
    if (!existed) this.settings.setMany({ [LANG_KEY]: 'system', v5_holiday_country: countryFor(lang()) })
  }

  private held: Held | null = null
  changed(scope: DataScope, ids?: string[]): void {
    // 알림을 모으는 동안에도 기억한 답은 바로 버린다
    this.tasks.memo.changed(scope, ids)
    if (this.held) {
      const all = this.held.get(scope) ?? new Set()
      for (const id of ids ?? []) all.add(id)
      this.held.set(scope, all)
    } else this.notify(scope, ids)
  }
  /** 여러 기록을 한꺼번에 고친다. 전부 되거나 전부 안 되고, 알림은 끝난 뒤 한 번만 보낸다 */
  bulk<R>(fn: () => R): R {
    const held: Held = new Map()
    const r = this.collect(held, fn)
    this.announce(held)
    return r
  }
  /** 알림을 모으는 중이면 그 안에서, 아니면 bulk로 한다 */
  together<R>(fn: () => R): R {
    return this.held ? this.db.tx(fn) : this.bulk(fn)
  }
  /** bulk와 같되 알림은 into에 모으기만 한다. 나누어 쓰는 긴 작업이 끝에 한 번 announce로 알린다 */
  collect<R>(into: Held, fn: () => R): R {
    // 안에서 bulk를 부르면 그 알림이 into에 모이도록 되돌려 둔다
    const before = this.held
    this.held = into
    try {
      return this.db.tx(fn)
    } finally {
      this.held = before
    }
  }
  announce(held: Held): void {
    for (const [scope, ids] of held) this.notify(scope, ids.size ? [...ids] : undefined)
  }

  /** DB를 닫기 전에 멈춰야 하는 작업 */
  beforeClose: () => Promise<unknown> = async () => {}

  async withClosedDb<R>(fn: () => Promise<R> | R): Promise<R> {
    await this.beforeClose()
    // 디스크에 쓰느라 열어 둔 WAL이 있으면 윈도우에서는 파일을 바꾸지 못한다. 쓰지 못했으면 바로 아래에서 알게 된다
    await this.db.settle().catch(() => {})
    this.db.exec('PRAGMA wal_checkpoint(TRUNCATE)')
    this.db.close()
    try {
      return await fn()
    } finally {
      await this.openDb()
      this.changed('all')
    }
  }

  // ── 여러 저장소에 걸친 작업 ──
  /** 편집기의 저장. 읽기·비교·버전·쓰기를 한 트랜잭션에서 하므로 그 사이에 다른 곳의 글이 끼어들 수 없다 */
  saveContent(id: string, base: string, content: string): SaveResult {
    return this.bulk(() => {
      const now = this.entries.get(id)
      if (!now) return { state: 'gone' }
      if (now.content !== content && now.content !== base) return { state: 'conflict', content: now.content }
      this.drafts.saved(id)
      if (now.content === content) return { state: 'saved', entry: now }
      this.snapshots.keepRecent(id, now.content)
      return { state: 'saved', entry: this.entries.update(id, { content }) }
    })
  }
  keepVersion(id: string, content: string): void {
    this.entries.require(id)
    this.snapshots.keep(id, content)
    this.changed('content', [id])
  }
  purge(ids: string[]): void {
    const gone = this.entries.purge(ids)
    this.attachments.cleanup(gone)
    forgetPlaces(this, gone)
  }
  emptyTrash(olderThanDays?: number): number {
    const ids = this.entries.trashedIds(olderThanDays)
    if (ids.length) this.purge(ids)
    return ids.length
  }
  /** 지금 끝낸 할 일에 적을 날. 설정에서 껐으면 null */
  private doneToday(): string | null {
    return this.settings.get('v5_done_date') === 'false' ? null : localDate()
  }
  /** 회사가 쉬는 날까지 넣은 영업일 달력 */
  workDays(): WorkDays {
    return workDays(readDaysOff(this.views.list(OFF_SCOPE), readCountry(this.settings.get('v5_holiday_country'))))
  }
  toggleTask(id: string, done: boolean): void {
    const next = this.tasks.toggledContent(id, done, this.doneToday(), this.workDays())
    if (next) this.entries.update(next.entryId, { content: next.content })
    else this.changed('tasks')
  }
  editTask(t: TaskRef, change: TaskChange): void {
    const content = editTaskLine(this.entries.require(t.entryId).content, t, change, this.doneToday(), this.workDays())
    if (content === null) throw new Error(tr('본문에서 이 할 일을 찾지 못했습니다. 기록을 열어 확인하세요.'))
    this.entries.update(t.entryId, { content })
  }
  /** 여러 할 일을 한 번에 고친다. 전부 되거나 전부 안 되고, 본문에서 찾지 못한 할 일은 건너뛴다 */
  editTasks(items: { task: TaskRef; change: TaskChange }[]): { changed: number; undo: TaskUndo } {
    const [on, cal] = [this.doneToday(), this.workDays()]
    const r = this.bulk(() => {
      let changed = 0
      const undo: TaskUndo = []
      for (const [id, list] of Map.groupBy(items, (i) => i.task.entryId)) {
        const e = this.entries.get(id)
        if (!e || e.deletedAt) continue
        let content = e.content
        // 아래 줄부터 고친다. 반복 할 일을 끝내면 줄이 늘어 뒤의 줄 번호가 밀린다
        for (const { task, change } of list.toSorted((a, b) => b.task.line - a.task.line)) {
          const next = editTaskLine(content, task, change, on, cal)
          if (next === null) continue
          content = next
          changed++
        }
        if (content === e.content) continue
        this.entries.update(id, { content })
        undo.push({ id, title: e.title, before: e.content, after: content })
      }
      return { changed, undo }
    })
    if (items.length && !r.changed) throw new Error(tr('본문에서 고른 할 일을 찾지 못했습니다. 기록을 열어 확인하세요.'))
    return r
  }
  undoEdits(undo: TaskUndo): string[] {
    return this.bulk(() => this.revert(undo))
  }
  /** 그 뒤에 고치지 않은 본문만 되돌리고, 되돌리지 못한 기록의 제목을 돌려준다 */
  revert(undo: TaskUndo): string[] {
    const kept: string[] = []
    for (const u of undo) {
      if (this.entries.get(u.id)?.content === u.after) this.entries.update(u.id, { content: u.before })
      else kept.push(u.title)
    }
    return kept
  }
  /** 할 일을 오늘 일지 끝에 더한다. 오늘 일지가 없으면 만든다 */
  addTasks(items: { text: string; due: string | null }[]): CarryUndo {
    const lines = items.map((t) => ({ text: t.text.replace(/\s+/g, ' ').trim(), due: t.due })).filter((t) => t.text)
    if (!lines.length) throw new Error(tr('할 일을 입력하세요.'))
    return this.db.tx(() => {
      const today = this.entries.journal(localDate(), true)!
      if (today.isLocked) throw new Error(tr('오늘 일지가 잠겨 있습니다. 잠금을 해제한 뒤 다시 하세요.'))
      const after = appendItems(today.content, lines.map((t) => `- [ ] ${t.text}${t.due ? ` >${t.due}` : ''}`))
      this.entries.update(today.id, { content: after })
      return { todayId: today.id, before: today.content, after, sources: [] }
    })
  }
  /** 새 회의 기록. from을 주면 그 회의에서 이어 쓴다 */
  startMeeting(o: Pick<EntryCreate, 'projectId' | 'tags' | 'entryDate'> & { from?: string } = {}, now = new Date()): Entry {
    const today = localDate(now)
    const was = o.from ? this.entries.require(o.from) : null
    const projectId = was ? was.projectId : (o.projectId ?? null)
    const template = this.settings.get('v5_meeting_template')
    // 정해 둔 템플릿을 지웠으면 앱의 틀로 시작한다
    const body = template && this.templates.list().some((t) => t.id === template) ? this.templates.render(template, projectId, now) : tr(MEETING_BODY)
    if (!was) {
      const time = meetingTime(now)
      const entryDate = o.entryDate ?? today
      // 만들고 아무것도 쓰지 않은 회의가 있으면 또 만들지 않는다
      const blank = o.tags?.length ? undefined : this.db.get(
        "SELECT id FROM entries WHERE deleted_at IS NULL AND title = '' AND created_at = updated_at AND is_locked = 0 AND is_archived = 0 AND entry_date = ? AND start_time = ? AND end_time = ? AND project_id IS ? AND content = ?",
        [entryDate, time.startTime, time.endTime, projectId, body])
      return blank ? this.entries.require(blank['id'] as string) : this.entries.create({ projectId, tags: o.tags, entryDate, content: body, ...time })
    }
    const title = freeTitle(nextTitle(was.title, was.entryDate, today), (t) => !!this.entries.findByTitle(t))
    return this.entries.create({
      title, projectId, parentId: was.parentId, icon: was.icon, tags: was.tags.map((t) => t.name), entryDate: today, ...meetingTime(now, lengthOf(was.startTime, was.endTime)),
      content: `${tr('지난 회의: {link}', { link: titleLink(was.title, was.entryDate) })}\n\n${body}`
    })
  }
  /** 지난 기록의 할 일을 오늘 할 일로 바꿔 오늘 일지 끝에 두거나, 정한 기록(toId)의 '할 일' 아래로 옮긴다. 전부 되거나 전부 안 된다 */
  carryOver(tasks: TaskRef[], toId?: string): { moved: number; undo: CarryUndo } {
    return this.db.tx(() => {
      const today = toId ? this.entries.require(toId) : this.entries.journal(localDate(), true)!
      if (today.isLocked) throw new Error(toId ? tr('옮길 기록이 잠겨 있습니다. 잠금을 해제한 뒤 다시 하세요.') : tr('오늘 일지가 잠겨 있습니다. 잠금을 해제한 뒤 다시 하세요.'))
      const o = { today: localDate(), link: titleLink(today.title, localDate()), remove: this.settings.get('v5_carry_over') === 'remove', ...(!toId && { due: localDate() }) }
      const sources: CarryUndo['sources'] = []
      /** 옮기는 줄이 원래 따르던 프로젝트. sources의 items와 같은 차례다 */
      const wanted: (string | null)[] = []
      for (const [id, picks] of Map.groupBy(tasks, (t) => t.entryId)) {
        const e = this.entries.get(id)
        if (!e || e.deletedAt || e.isLocked || id === today.id) continue
        const { content, items, lines } = takeTasks(e.content, picks, o)
        if (!items.length) continue
        this.entries.update(id, { content })
        sources.push({ id, title: e.title, before: e.content, after: content, items })
        const at = lineProjects(e.content)
        wanted.push(...lines.map((line) => at.get(line) ?? e.projectId ?? null))
      }
      const fill = toId ? fillTasks : appendItems
      const items = keepProjects(sources.flatMap((s) => s.items), wanted, (x) => fill(today.content, x), today.projectId ?? null)
      if (!items.length) throw new Error(tr('옮길 할 일을 본문에서 찾지 못했습니다. 창을 닫고 다시 골라 주세요.'))
      const after = fill(today.content, items)
      // 옮긴 곳을 되돌리지 못할 때 다시 넣는 줄도 표시를 적은 것이다
      let next = 0
      for (const s of sources) s.items = items.slice(next, (next += s.items.length))
      this.entries.update(today.id, { content: after })
      return { moved: items.length, undo: { todayId: today.id, before: today.content, after, sources } }
    })
  }
  undoCarry(u: CarryUndo): string[] {
    return this.db.tx(() => {
      if (!u.sources.length) return this.undoAdded(u)
      const same = (id: string, after: string): boolean => this.entries.get(id)?.content === after
      const kept = u.sources.filter((s) => !same(s.id, s.after))
      for (const s of u.sources) if (!kept.includes(s)) this.entries.update(s.id, { content: s.before })
      const titles = kept.map((s) => s.title)
      // 원본을 되돌리지 못한 할 일은 오늘 일지에 남겨야 사라지지 않는다
      if (same(u.todayId, u.after)) this.entries.update(u.todayId, { content: kept.length ? appendItems(u.before, kept.flatMap((s) => s.items)) : u.before })
      else titles.push(this.entries.get(u.todayId)?.title ?? tr('오늘 일지'))
      return titles
    })
  }
  /** 더한 뒤에 일지를 더 고쳤으면 더한 줄만 뺀다. 그 줄을 고쳤으면 그대로 두고 일지의 제목을 돌려준다 */
  private undoAdded(u: CarryUndo): string[] {
    const day = this.entries.get(u.todayId)
    const content = day?.content === u.after ? u.before : day && !day.isLocked && !day.deletedAt ? dropAdded(day.content, u.before, u.after) : null
    if (content === null) return [day?.title ?? tr('오늘 일지')]
    this.entries.update(u.todayId, { content })
    return []
  }
  renameReferences(oldTitle: string, newTitle: string, id?: string): RenamedLinks {
    const { items, ...result } = this.links.renamed(oldTitle, newTitle, id && this.entries.get(id)?.entryDate)
    this.db.tx(() => items.forEach((i) => this.entries.update(i.id, { content: i.content }, 'replaced')))
    return { changed: items.length, ...result }
  }
  undoRename(u: RenameUndo): number {
    const { items, left } = this.links.unrenamed(u)
    this.db.tx(() => items.forEach((i) => this.entries.update(i.id, { content: i.content }, 'replaced')))
    return left
  }
  smartFolderEntries(id: string): EntrySummary[] {
    const f = this.smartFolders.get(id)
    const project = f.filterProject ? this.projects.list().find((p) => p.name === f.filterProject || p.id === f.filterProject) : undefined
    const status = parseStatus(f.filterStatus)
    const priority = parsePriority(f.filterPriority)
    const list = this.entries.list({
      projectId: project?.id, dateFrom: f.filterDateFrom ?? undefined, dateTo: f.filterDateTo ?? undefined, text: f.filterKeyword ?? undefined,
      status: status && [status], priority: priority && [priority], sort: 'updatedAt'
    })
    const tags = (f.filterTags ?? '').split(',').map((t) => t.trim().toLowerCase()).filter(Boolean)
    return tags.length ? list.filter((e) => e.tags.some((t) => tags.some((w) => t.name === w || t.name.startsWith(`${w}/`)))) : list
  }

  close(): void {
    this.tasks.memo.stop()
    this.db.close()
  }
}
