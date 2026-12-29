/**
 * 표의 줄을 기록으로 만들고 되돌린다. 화면이 계획을 만들고, 여기서 다시 확인한 뒤 쓴다.
 * 되돌리기는 이 가져오기가 만든 것만 지운다. 만든 때의 모습을 적어 두고, 그 뒤에 고치거나 다른 것이 쓰게 된 것은 남긴다.
 */
import { createHash, randomUUID } from 'node:crypto'
import { tr } from '../../shared/i18n'
import { type TableCreate, type TableFile, type TableMade, type TableProblem, type TableUndone, TABLE_COLS, TABLE_ROWS } from '../../shared/tables'
import type { PropertyDef, PropertyOption, PropertyType, PropertyValue } from '../../shared/types'
import { ENTRY_PRIORITIES, ENTRY_STATUSES } from '../../shared/types'
import type { Core, Held } from '../core'
import type { Runner } from './jobs'

/** 한 트랜잭션에서 쓰는 시간. 저장하는 시간까지 40ms를 넘기지 않게 한다 */
const BATCH_MS = 25
const READ_LIMIT_MS = 30_000
const TYPES: readonly PropertyType[] = ['text', 'number', 'select', 'multiSelect', 'date', 'checkbox', 'url']
const DATE = /^\d{4}-\d{2}-\d{2}$/

export interface TableHost {
  core: Core
  /** 파일을 읽을 작업자. 메모리를 막은 것을 새로 만든다 */
  reader(): Runner
  progress(percent: number, message: string): void
  /** 묶음 사이에 다른 일에 차례를 준다 */
  pause?(): Promise<void>
  now?(): number
}

/** 만든 때의 기록. 속성 값과 태그는 나중에 정의가 지워지면 견주지 않아서 따로 둔다 */
interface Look { row: string; project: string | null; tags: string[]; props: [defId: string, value: string][] }
interface Made {
  id: string
  file: string
  projectId: string | null
  /** 새로 만든 프로젝트와 표 보기의 만든 때 모습 */
  project?: { id: string; look: string }
  view?: { id: string; look: string }
  defs: { id: string; name: string; look: string }[]
  options: { defId: string; ids: string[] }[]
  entries: Map<string, Look>
}

type Choice = { type: PropertyType; ids: Set<string> }
const word = (x: unknown): boolean => typeof x === 'string' && !!x
const isOption = (o: PropertyOption): boolean => !!o && word(o.id) && word(o.label) && typeof o.color === 'string'
function fits(value: PropertyValue, { type, ids }: Choice): boolean {
  if (type === 'number') return typeof value === 'number' && Number.isFinite(value)
  if (type === 'checkbox') return typeof value === 'boolean'
  if (type === 'multiSelect') return Array.isArray(value) && value.every((x) => ids.has(x))
  return typeof value === 'string' && (type === 'select' ? ids.has(value) : type !== 'date' || DATE.test(value))
}
const defLook = (d: PropertyDef): string => JSON.stringify([d.projectId, d.name, d.type, d.options])
const hash = (text: string): string => createHash('sha1').update(text).digest('base64')
const bad = (): Error => new Error(tr('가져올 내용이 올바르지 않습니다. 파일을 다시 고르세요.'))

export class TableImport {
  private made: Made | null = null
  /** 마지막으로 읽은 파일. 첨부는 이것만 한다 */
  private source: string | null = null
  /** 만들거나 되돌리는 중 */
  private busy: { cancelled: boolean } | null = null

  constructor(private host: TableHost) {}

  async read(path: unknown, sheet: unknown = 0): Promise<TableFile | { problem: TableProblem }> {
    if (typeof path !== 'string') throw bad()
    const runner = this.host.reader()
    let late = false
    const timer = setTimeout(() => { late = true; void runner.stop() }, READ_LIMIT_MS)
    try {
      const out = await runner.run('readTable', { path, sheet: typeof sheet === 'number' ? sheet : 0 })
      if (!('problem' in out)) this.source = path
      return out
    } catch (e) {
      // 시간이나 메모리를 넘긴 파일
      if (late || (e as NodeJS.ErrnoException).code === 'ERR_WORKER_OUT_OF_MEMORY') return { problem: 'big' }
      throw e
    } finally {
      clearTimeout(timer)
    }
  }

  last(): TableMade | null {
    return this.made && { undo: this.made.id, entries: this.made.entries.size, projectId: this.made.projectId, file: this.made.file }
  }

  cancel(): void {
    if (this.busy) this.busy.cancelled = true
  }

  /** 도중에 실패하거나 취소하면 만든 것을 모두 되돌린다. 취소하면 null */
  async create(req: TableCreate): Promise<TableMade | null> {
    if (this.busy) throw new Error(tr('이미 가져오는 중입니다.'))
    this.check(req)
    const busy = (this.busy = { cancelled: false })
    const { core } = this.host
    const held: Held = new Map()
    const made: Made = { id: randomUUID(), file: String(req.file), projectId: null, defs: [], options: [], entries: new Map() }
    try {
      const keys = core.collect(held, () => this.setUp(req, made))
      // 정렬 값이 같으면 나중에 만든 것이 위에 온다. 아래 줄부터 만들고, 만든 때를 1ms씩 늘려 파일의 차례를 지킨다
      const n = req.rows.length
      const start = (this.host.now?.() ?? Date.now()) - n
      const finished = await this.inBatches(n, held, (i) => this.addRow(req.rows[n - 1 - i]!, made, keys, start + i + 1, start + n - 1 - i), {
        report: (i) => this.host.progress(Math.round((100 * i) / n), tr('기록을 만드는 중 {i}/{n}', { i, n })),
        stop: () => busy.cancelled
      })
      if (!finished) {
        await this.revert(made, held)
        return null
      }
      if (req.whole?.attach && this.source) await this.attach(made, this.source)
      this.made = made
      return this.last()
    } catch (e) {
      // 되돌리다가 난 오류가 처음 까닭을 가리지 않게 한다
      await this.revert(made, held).catch(() => {})
      throw e
    } finally {
      this.busy = null
      core.announce(held)
    }
  }

  async undo(id: unknown): Promise<TableUndone> {
    const made = this.made
    if (!made || made.id !== id || this.busy) throw new Error(tr('되돌릴 가져오기가 없습니다.'))
    this.busy = { cancelled: false }
    const held: Held = new Map()
    try {
      const result = await this.revert(made, held)
      this.made = null
      return result
    } finally {
      this.busy = null
      this.host.core.announce(held)
    }
  }

  /**
   * 차례대로 하나씩 하되 BATCH_MS마다 트랜잭션을 끊고 쉰다. 하나의 확인과 쓰기는 같은 트랜잭션에 있다.
   * stop을 준 일만 쉬는 사이에 그만둘 수 있고, 그만두면 false. 되돌리기는 주지 않는다: 중간에 멈추면 남은 것을 다시 되돌릴 길이 없다
   */
  private async inBatches(
    count: number, held: Held, one: (i: number) => void, { report, stop }: { report?(done: number): void; stop?(): boolean } = {}
  ): Promise<boolean> {
    for (let i = 0; i < count;) {
      this.host.core.collect(held, () => {
        const until = performance.now() + BATCH_MS
        do one(i++)
        while (i < count && performance.now() < until)
      })
      report?.(i)
      await this.pause()
      if (stop?.()) return false
    }
    return true
  }

  private pause(): Promise<void> {
    // setImmediate만으로는 Electron의 다른 일(창, IPC)에 차례가 가지 않을 수 있다
    return this.host.pause?.() ?? new Promise((r) => setTimeout(r, 1))
  }

  private async attach(made: Made, file: string): Promise<void> {
    const [id] = made.entries.keys()
    await this.host.core.attachments.addFiles(id!, [file])
    made.entries.set(id!, this.look(id!)!)
  }

  private check(req: TableCreate): void {
    const list = (x: unknown, most: number): x is unknown[] => Array.isArray(x) && x.length <= most
    if (!req || !list(req.rows, TABLE_ROWS) || !req.rows.length || !list(req.defs, TABLE_COLS)) throw bad()
    if (!Array.isArray(req.options) || !Array.isArray(req.columns) || (req.whole && req.rows.length !== 1)) throw bad()
    this.checkProject(req)
    const choices = this.checkProps(req)
    for (const row of req.rows) {
      const d = row?.data
      if (!d || !Array.isArray(row.props) || typeof (d.title ?? '') !== 'string' || typeof (d.content ?? '') !== 'string') throw bad()
      if (d.entryDate !== undefined && !(typeof d.entryDate === 'string' && DATE.test(d.entryDate))) throw bad()
      if (d.status !== undefined && !ENTRY_STATUSES.includes(d.status)) throw bad()
      if (d.priority !== undefined && !ENTRY_PRIORITIES.includes(d.priority)) throw bad()
      if (d.tags !== undefined && !(Array.isArray(d.tags) && d.tags.every((t) => typeof t === 'string'))) throw bad()
      if (!row.props.every((p) => choices.has(p?.key) && fits(p.value, choices.get(p.key)!))) throw bad()
    }
  }

  private checkProject(req: TableCreate): void {
    const to = req.project
    if (!to) throw bad()
    if ('name' in to) {
      if (typeof to.name !== 'string' || !to.name.trim()) throw bad()
    } else if (to.id !== null && !this.host.core.projects.get(to.id)) throw bad()
    // '미분류'에는 새 속성을 만들지 않는다
    else if (to.id === null && req.defs.length) throw bad()
  }

  /** 값을 넣을 수 있는 속성과 새 속성의 key → 종류와 선택지 */
  private checkProps(req: TableCreate): Map<string, Choice> {
    const choices = new Map<string, Choice>()
    const known = new Map(this.host.core.properties.defs().map((d) => [d.id, d]))
    const here = 'name' in req.project ? null : req.project.id
    const choice = (type: PropertyType, options: PropertyOption[]): Choice => ({ type, ids: new Set(options.map((o) => o.id)) })
    for (const d of known.values()) if (d.projectId === null || d.projectId === here) choices.set(d.id, choice(d.type, d.options))
    for (const d of req.defs) {
      if (!d || typeof d.key !== 'string' || !d.key || choices.has(d.key)) throw bad()
      if (typeof d.name !== 'string' || !d.name.trim() || d.name.length > 100) throw bad()
      if (!TYPES.includes(d.type) || !Array.isArray(d.options) || !d.options.every(isOption)) throw bad()
      choices.set(d.key, choice(d.type, d.options))
    }
    for (const add of req.options) {
      const def = known.get(add?.defId)
      if (!def || (def.type !== 'select' && def.type !== 'multiSelect') || !choices.has(def.id)) throw bad()
      if (!Array.isArray(add.add) || !add.add.every(isOption)) throw bad()
      for (const o of add.add) choices.get(def.id)!.ids.add(o.id)
    }
    return choices
  }

  /** 프로젝트, 속성, 선택지, 표 보기를 만든다. 돌려주는 것은 rows의 key → 속성 id */
  private setUp(req: TableCreate, made: Made): Map<string, string> {
    const { core } = this.host
    const to = req.project
    if ('name' in to) {
      const project = core.renaming.create({ name: to.name.trim() })
      made.projectId = project.id
      made.project = { id: project.id, look: this.projectLook(project.id)! }
    } else made.projectId = to.id
    const keys = new Map<string, string>()
    for (const d of req.defs) {
      const options = d.options.map(({ id, label, color }) => ({ id, label, color }))
      const def = core.properties.saveDef({ name: d.name.trim(), type: d.type, projectId: made.projectId, options })
      keys.set(d.key, def.id)
      made.defs.push({ id: def.id, name: def.name, look: defLook(def) })
    }
    for (const { defId, add } of req.options) {
      const def = core.properties.defs().find((x) => x.id === defId)!
      const fresh = add.filter((o) => !def.options.some((x) => x.id === o.id))
      if (!fresh.length) continue
      core.properties.saveDef({ ...def, options: [...def.options, ...fresh.map(({ id, label, color }) => ({ id, label, color }))] })
      made.options.push({ defId, ids: fresh.map((o) => o.id) })
    }
    // 도중에 앱이 꺼져도 표로 보이게 줄보다 먼저 만든다
    if (made.project && !req.whole) {
      const shown = req.columns.flatMap((c) => (['status', 'priority', 'tags', 'entryDate'].includes(c) ? [c] : keys.has(c) ? [`prop:${keys.get(c)}`] : []))
      const view = core.views.save({ scope: `project:${made.project.id}`, name: tr('표'), type: 'table', config: { visibleProps: shown } })
      made.view = { id: view.id, look: JSON.stringify(view) }
    }
    return keys
  }

  private addRow(row: TableCreate['rows'][number], made: Made, keys: Map<string, string>, at: number, order: number): void {
    const { core } = this.host
    const { title, content, entryDate, status, priority, tags } = row.data
    const entry = core.entries.create({ title, content, entryDate, status, priority, tags, projectId: made.projectId })
    for (const p of row.props) core.properties.setValue(entry.id, keys.get(p.key) ?? p.key, p.value)
    // 만든 때는 파일의 위 줄일수록 늦고, 손으로 정한 차례는 위 줄일수록 앞이다
    core.db.run('UPDATE entries SET created_at = ?, sort_order = ? WHERE id = ?', [new Date(at).toISOString(), order, entry.id])
    made.entries.set(entry.id, this.look(entry.id)!)
  }

  /** 지금의 모습. 없으면 null */
  private look(id: string): (Look & { trashed: boolean }) | null {
    const { db } = this.host.core
    const row = db.get(
      `SELECT title, content, entry_date, start_time, end_time, project_id, parent_id, icon, cover, status, priority,
        is_pinned, is_favorite, is_archived, is_locked, word_goal, deleted_at,
        (SELECT COUNT(*) FROM attachments WHERE entry_id = e.id) AS files, (SELECT COUNT(*) FROM entries WHERE parent_id = e.id) AS children,
        (SELECT COUNT(*) FROM reminders WHERE entry_id = e.id) AS reminders, (SELECT COUNT(*) FROM drafts WHERE entry_id = e.id) AS drafts
       FROM entries e WHERE id = ?`, [id])
    if (!row) return null
    const { project_id: project, deleted_at: deleted, ...rest } = row
    return {
      trashed: !!deleted, row: hash(JSON.stringify(rest)), project: project as string | null,
      tags: db.all('SELECT tag_id FROM entry_tags WHERE entry_id = ? ORDER BY tag_id', [id]).map((r) => String(r['tag_id'])),
      props: db.all('SELECT property_id, value FROM property_values WHERE entry_id = ? ORDER BY property_id', [id])
        .map((r) => [String(r['property_id']), hash(String(r['value']))])
    }
  }

  /** 만든 뒤에 사용자가 고쳤는지. 지워진 속성, 태그, 프로젝트 때문에 달라진 것은 고친 것으로 보지 않는다 */
  private changed(before: Look, now: Look, alive: { defs: Set<string>; tags: Set<string>; project: boolean }): boolean {
    const props = before.props.filter(([d]) => alive.defs.has(d))
    const tags = before.tags.filter((t) => alive.tags.has(t))
    const moved = now.project !== before.project && !(now.project === null && !alive.project)
    return moved || now.row !== before.row || JSON.stringify(tags) !== JSON.stringify(now.tags) || JSON.stringify(props) !== JSON.stringify(now.props)
  }

  private projectLook(id: string): string | null {
    const r = this.host.core.db.get('SELECT name, parent_id, color, icon, status, is_pinned, default_template_id FROM projects WHERE id = ?', [id])
    return r ? JSON.stringify(r) : null
  }

  /** 만든 것 가운데 그대로인 것을 지운다. 기록은 휴지통으로 옮긴다 */
  private async revert(made: Made, held: Held): Promise<TableUndone> {
    const { core } = this.host
    const result: TableUndone = { entries: 0, edited: 0, kept: [], cleared: false }
    /** 그대로여서 휴지통에 있는 것. 속성과 프로젝트를 지울 때 쓰는 것으로 치지 않는다 */
    const gone = new Set<string>()
    const ids = [...made.entries.keys()]
    // 되돌리는 사이에 지운 속성이나 태그가 있으면 그 기록은 고친 것으로 보여 남는다
    const alive = {
      defs: new Set(core.db.all('SELECT id FROM property_defs').map((r) => String(r['id']))),
      tags: new Set(core.db.all('SELECT id FROM tags').map((r) => String(r['id']))),
      project: !!made.projectId && !!core.projects.get(made.projectId)
    }
    const report = (i: number): void => this.host.progress(Math.round((100 * i) / ids.length), tr('되돌리는 중 {i}/{n}', { i, n: ids.length }))
    await this.inBatches(ids.length, held, (i) => {
      const id = ids[i]!
      const now = this.look(id)
      if (!now) return
      if (this.changed(made.entries.get(id)!, now, alive)) {
        if (!now.trashed) result.edited++
        return
      }
      gone.add(id)
      if (now.trashed) return
      core.entries.remove([id])
      result.entries++
    }, { report })
    core.collect(held, () => this.removeOptions(made, gone, result))
    await this.clearValues(made, gone, held)
    await this.inBatches(made.defs.length, held, (i) => this.removeDef(made.defs[i]!, gone, result))
    core.collect(held, () => this.removeProject(made, gone, result))
    return result
  }

  private def(id: string): PropertyDef | undefined {
    return this.host.core.properties.defs().find((d) => d.id === id)
  }

  /** 그대로 지운 것이 아닌 기록이 가진 값 */
  private used(defId: string, gone: Set<string>): string[] {
    const rows = this.host.core.db.all('SELECT entry_id, value FROM property_values WHERE property_id = ?', [defId])
    return rows.filter((r) => !gone.has(String(r['entry_id']))).map((r) => String(r['value']))
  }

  private removeOptions(made: Made, gone: Set<string>, result: TableUndone): void {
    for (const { defId, ids } of made.options) {
      const def = this.def(defId)
      if (!def) continue
      const values = this.used(defId, gone)
      const inUse = new Set(ids.filter((id) => values.some((v) => v.includes(JSON.stringify(id)))))
      for (const o of def.options) if (inUse.has(o.id)) result.kept.push(`${def.name}: ${o.label}`)
      const options = def.options.filter((o) => !ids.includes(o.id) || inUse.has(o.id))
      if (options.length !== def.options.length) this.host.core.properties.saveDef({ ...def, options })
    }
  }

  private removable(mine: Made['defs'][number], def: PropertyDef, gone: Set<string>): boolean {
    return defLook(def) === mine.look && !this.used(mine.id, gone).length
  }

  /**
   * 지울 속성의 값은 기록 차례로 먼저 비운다. 속성을 하나씩 지우기만 하면 같은 쪽을 속성마다 다시 써서 열이 많을 때 한 번에 오래 멈춘다.
   * 그사이 휴지통에서 되살린 기록은 값을 남기고, 그 속성도 남는다
   */
  private async clearValues(made: Made, gone: Set<string>, held: Held): Promise<void> {
    const { db } = this.host.core
    const doomed: string[] = []
    await this.inBatches(made.defs.length, held, (i) => {
      const mine = made.defs[i]!
      const def = this.def(mine.id)
      if (def && this.removable(mine, def, gone)) doomed.push(mine.id)
    })
    if (!doomed.length) return
    const ids = [...gone]
    const marks = doomed.map(() => '?').join(',')
    await this.inBatches(ids.length, held, (i) => {
      const id = ids[i]!
      if (!db.get('SELECT 1 AS x FROM entries WHERE id = ? AND deleted_at IS NOT NULL', [id])) gone.delete(id)
      else db.run(`DELETE FROM property_values WHERE entry_id = ? AND property_id IN (${marks})`, [id, ...doomed])
    })
  }

  private removeDef(mine: Made['defs'][number], gone: Set<string>, result: TableUndone): void {
    const def = this.def(mine.id)
    if (!def) return
    if (!this.removable(mine, def, gone)) {
      result.kept.push(def.name)
      return
    }
    this.host.core.properties.removeDef(mine.id)
    result.cleared = true
  }

  private removeProject(made: Made, gone: Set<string>, result: TableUndone): void {
    if (!made.project) return
    const { core } = this.host
    const { id, look } = made.project
    const now = this.projectLook(id)
    if (!now) return
    const view = core.views.list(`project:${id}`)
    const ours = view.every((v) => v.id === made.view?.id && JSON.stringify(v) === made.view.look)
    const count = (sql: string): number => core.db.all(sql, [id]).filter((r) => !gone.has(String(r['id']))).length
    const users = [
      'SELECT id FROM entries WHERE project_id = ?', 'SELECT id FROM projects WHERE parent_id = ?', 'SELECT id FROM property_defs WHERE project_id = ?',
      'SELECT id FROM recurring_templates WHERE project_id = ?', 'SELECT id FROM smart_folders WHERE filter_project = ?'
    ]
    if (now !== look || !ours || users.some((sql) => count(sql) > 0)) {
      result.kept.push(core.projects.get(id)!.name)
      return
    }
    for (const v of view) core.views.remove(v.id)
    core.projects.remove(id)
  }
}
