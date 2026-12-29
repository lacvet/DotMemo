/**
 * 프로젝트를 만들고, 이름을 바꾸고, 옮길 때 본문의 `#이름`이 같은 프로젝트를 계속 가리키게 다시 적는다. 프로젝트와 본문이 함께 바뀌거나 함께 그대로다.
 * 사용자가 한 일에서만 부른다. 맞추기와 복원으로 받은 것은 상대가 이미 고친 본문이 따라온다.
 */
import { rewriteMarks } from '../../shared/mark-rewrite'
import { nameKey, type ProjectMarks, type ProjectName, projectMarks } from '../../shared/project-line'
import { scanTasks } from '../../shared/task-scan'
import type { MarkChange, MarkUndo, NameCheck, Project, ProjectCreate, ProjectPatch, ProjectPlace } from '../../shared/types'
import type { AppContext } from '../context'
import type { EntryRepo } from './entries'
import type { SnapshotRepo } from './misc'
import type { ProjectRepo } from './projects'
import { orderKeys, type TaskRepo } from './tasks'

interface Host extends AppContext {
  /** 알림을 모아 끝난 뒤에 보낸다. 이미 모으는 중이면 그 안에서 한다 */
  together<R>(fn: () => R): R
}
type Named = ProjectName & { sortOrder: number }
type Lines = [string, string][]

export class ProjectRename {
  constructor(private ctx: Host, private projects: ProjectRepo, private entries: EntryRepo, private snapshots: SnapshotRepo, private tasks: TaskRepo) {}

  create(d: ProjectCreate): Project & { marks?: MarkChange } {
    const { result, marks } = this.keeping(() => this.projects.create(d))
    return marks ? { ...result, marks: { ...marks, undo: null } } : result
  }
  update(id: string, patch: ProjectPatch): Project & { marks?: MarkChange } {
    const { result, marks } = this.keeping(() => this.projects.update(id, patch))
    return marks ? { ...result, marks } : result
  }
  reorder(items: { id: string; parentId: string | null; sortOrder: number }[]): MarkChange | null {
    return this.keeping(() => this.projects.reorder(items)).marks
  }
  /** 이름과 자리를 되돌린다. 그 뒤에 다시 바꿨거나 옛 상위가 없으면 아무것도 하지 않고 null이다. left는 옛 이름으로 적지 못한 기록의 수 */
  undo(u: MarkUndo): { left: number } | null {
    const now = new Map(this.named().map((p) => [p.id, p]))
    if (u.projects.some(({ id, from, to }) => now.get(id)?.name !== to.name || now.get(id)?.parentId !== to.parentId || (from.parentId && !now.has(from.parentId)))) return null
    const was = new Map(u.entries.map((e) => [e.id, pairs(e.lines)]))
    const { marks } = this.keeping(() => u.projects.forEach(({ id, from }) => this.projects.update(id, from)), was)
    return { left: marks?.missed ?? 0 }
  }
  /** 저장하기 전에 알릴 것. id가 null이면 새로 만드는 것이다 */
  check(draft: { id: string | null; name: string; parentId: string | null }): NameCheck {
    const list = this.named()
    const name = draft.name.trim()
    const key = nameKey(name)
    const out: NameCheck = { samePlace: null, other: null }
    if (!key) return out
    const id = draft.id ?? '\u2063new'
    if (list.some((p) => p.id !== id && p.parentId === draft.parentId && nameKey(p.name) === key)) out.samePlace = name.normalize('NFC').replace(/\s+/g, '_')
    // 다시 적을 것은 같은 이름의 다른 프로젝트가 있을 때만 생긴다. 없으면 본문을 읽지 않는다
    if (!list.some((p) => p.id !== id && nameKey(p.name) === key)) return out
    const next = { id, name, parentId: draft.parentId, sortOrder: 0 }
    const [before, after] = [projectMarks(list), projectMarks(draft.id ? list.map((p) => (p.id === id ? next : p)) : [...list, next])]
    const byId = new Map(list.map((p) => [p.id, p]))
    for (const e of this.marked()) {
      // 제 이름을 바꾸며 따라 바뀌는 것은 알릴 일이 아니다. 같은 이름의 다른 프로젝트 것만 말한다
      const hit = rewriteMarks(e.content, before, after).changes.find((c) => c.id !== id && nameKey(byId.get(c.id)?.name ?? '') === key)
      if (!hit) continue
      if (out.other) out.other.entries++
      else {
        const where = byId.get(byId.get(hit.id)!.parentId ?? '')?.name
        if (where) out.other = { where, mark: hit.from.slice(1), full: hit.to.slice(1), entries: 1 }
      }
    }
    return out
  }

  private named(): Named[] {
    return this.ctx.db.all<Named>('SELECT id, name, parent_id AS parentId, sort_order AS sortOrder FROM projects ORDER BY sort_order, name')
  }
  /** 표시는 '#'으로 시작하므로 '#'이 없는 기록은 읽을 것이 없다. 휴지통의 것은 제목 바꾸기처럼 두고, 잠근 것과 보관한 것은 고친다 */
  private marked(): { id: string; content: string }[] {
    return this.ctx.db.all("SELECT id, content FROM entries WHERE deleted_at IS NULL AND instr(content, '#') > 0")
  }
  /** change를 하고, 프로젝트의 이름이나 자리가 바뀌었으면 표시를 다시 적는다 */
  private keeping<R>(change: () => R, was?: ReadonlyMap<string, (line: string) => string | undefined>): { result: R; marks: MarkChange | null } {
    try {
      return this.ctx.together(() => {
        const before = this.named()
        const result = change()
        const after = this.named()
        const old = new Map(before.map((p) => [p.id, p]))
        const moved = after.filter((p) => { const o = old.get(p.id); return !o || o.name !== p.name || o.parentId !== p.parentId })
        if (!moved.length) return { result, marks: null }
        const marks = this.rewrite(projectMarks(before), projectMarks(after), was)
        marks.undo!.projects = moved.flatMap((p) => { const o = old.get(p.id); return o ? [{ id: p.id, from: place(o), to: place(p) }] : [] })
        return { result, marks: marks.changed || marks.missed ? marks : null }
      })
    } catch (e) {
      // 되돌려졌다. 바꾼 뒤의 표로 기억한 답을 버린다
      this.ctx.changed('projects')
      throw e
    }
  }
  private rewrite(before: ProjectMarks, after: ProjectMarks, was?: ReadonlyMap<string, (line: string) => string | undefined>): MarkChange {
    const out: MarkChange = { changed: 0, missed: 0, undo: { projects: [], entries: [] } }
    for (const e of this.marked()) {
      const r = rewriteMarks(e.content, before, after, was?.get(e.id))
      if (r.missed) out.missed++
      if (r.content === e.content) continue
      this.snapshots.keep(e.id, e.content)
      this.tasks.renameSaved(e.id, (text) => rewriteMarks(text, before, after).content)
      this.entries.update(e.id, { content: r.content }, 'replaced')
      this.tasks.renameOrder(orderMoves(e.id, e.content, r.content, before, after))
      out.changed++
      const [now, prior] = [r.content.split('\n'), e.content.split('\n')]
      out.undo!.entries.push({ id: e.id, lines: now.flatMap((l, i): Lines => (l === prior[i] ? [] : [[l, prior[i]!]])) })
    }
    return out
  }
}
/** 글이 바뀐 할 일 줄의 [기록, 전의 열쇠, 새 열쇠]. 줄의 차례는 그대로다 */
function orderMoves(id: string, prior: string, now: string, before: ProjectMarks, after: ProjectMarks): [string, string, string][] {
  const old = new Map(scanTasks(prior).map((t) => [t.line, t.text]))
  return scanTasks(now).flatMap((t) => {
    const was = old.get(t.line)
    if (was === undefined || was === t.text) return []
    const next = orderKeys(t.text, after)
    return orderKeys(was, before).flatMap((from, i): [string, string, string][] => {
      const to = next[i] ?? next[0]!
      return from === to ? [] : [[id, from, to]]
    })
  })
}
const place = ({ name, parentId, sortOrder }: Named): ProjectPlace => ({ name, parentId, sortOrder })
/** 다시 적은 줄 → 전의 줄. 같은 글이 된 줄이 여럿이면 적힌 차례로 돌려준다 */
function pairs(lines: Lines): (line: string) => string | undefined {
  const by = new Map<string, string[]>()
  for (const [now, prior] of lines) by.set(now, [...(by.get(now) ?? []), prior])
  const at = new Map<string, number>()
  return (line) => {
    const list = by.get(line)
    if (!list) return undefined
    const n = at.get(line) ?? 0
    at.set(line, n + 1)
    return list[n % list.length]
  }
}
