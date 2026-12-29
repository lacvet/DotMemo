/** 분기, 반기, 연간 정리에 넣을 것을 기록에서 모은다. 한 해의 본문을 모두 읽으므로 작업자에서 돌린다(jobs.ts) */
import { tr } from '../../../shared/i18n'
import { type Found, mergeLines, NO_TITLE, SAVED_REPORT } from '../../../shared/review'
import { type ProjectMarks, stripMarks } from '../../../shared/project-line'
import { readDone } from '../../../shared/task-done'
import { scanTasks } from '../../../shared/task-scan'
import { personLabel, taskParts } from '../../../shared/task-time'
import { addDays, plainInline } from '../../../shared/text'
import type { Review } from '../../../shared/types'
import type { Sqlite } from '../../db/sqlite'
import { lineMarks } from '../../repos/line-marks'
import { savedReader } from '../../repos/task-memo'
import { decisionsOf } from './decisions'
import { clean, splitWhen } from './report'

interface Row { id: string; title: string; date: string; start: string | null; pid: string | null; content: string }
const YMD = /^\d{4}-\d{2}-\d{2}$/

/** 되풀이 규칙과 시각은 한 해를 돌아볼 때 필요 없다. 맡긴 사람은 남긴다 */
function taskName(text: string, marks: ProjectMarks): string {
  const { name, person } = taskParts(splitWhen(clean(text)).text, marks)
  const t = plainInline(name)
  return t && person ? `${t} (${personLabel(person)})` : t
}

/** 끝낸 날이 없으면 기한, 기한도 없거나 기간 밖이면 기록의 날짜로 본다. 보고서(report.ts)와 같은 일을 고른다 */
export function review(db: Sqlite, from: string, to: string, projects?: (string | null)[], hide?: ReadonlySet<string>): Review {
  if (!YMD.test(from) || !YMD.test(to) || to < from) throw new Error(tr('정리할 기간이 올바르지 않습니다.'))
  const only = projects && new Set(projects)
  const inside = (d: string | null): d is string => !!d && d >= from && d <= to
  const found = new Map<string | null, { done: Found[]; decisions: Found[]; meetings: Found[] }>()
  const at = (pid: string | null) => {
    let hit = found.get(pid)
    if (!hit) found.set(pid, (hit = { done: [], decisions: [], meetings: [] }))
    return hit
  }
  const add = (list: Found[], text: string, date: string, entryId: string): void => { if (text) list.push({ text, date, entryId }) }
  const seen = new Set<string>()
  // 기록의 프로젝트가 아니라 적은 줄의 프로젝트로 고르고 묶는다
  const { marks, known, lines } = lineMarks(db)
  const put = (pid: string | null, kind: 'done' | 'decisions' | 'meetings', text: string, date: string, entryId: string): void => {
    if (!hide?.has(entryId) && (!only || only.has(pid))) add(at(pid)[kind], text, date, entryId)
  }

  // +는 날짜 색인을 쓰게 한다.
  for (const e of db.all<Row>(`SELECT id, title, entry_date AS date, start_time AS start, project_id AS pid, content FROM entries
      WHERE +deleted_at IS NULL AND entry_date BETWEEN ? AND ? ORDER BY entry_date, created_at`, [from, to])) {
    seen.add(e.id)
    if (SAVED_REPORT.test(e.content)) continue
    const of = lines(e.content, known(e.pid))
    for (const t of scanTasks(e.content)) {
      if (!t.done || (t.doneOn && !inside(t.doneOn))) continue
      put(of(t.line), 'done', taskName(t.text, marks), t.doneOn ?? (inside(t.due) ? t.due : e.date), e.id)
    }
    for (const d of decisionsOf(e.content)) put(of(d.line), 'decisions', stripMarks(d.text, marks) || d.text, e.date, e.id)
    if (e.start) put(known(e.pid), 'meetings', plainInline(e.title) || NO_TITLE, e.date, e.id)
  }
  // 기간 밖의 기록에 있지만 기한이 이 기간이고, 끝낸 날을 적지 않은 일
  const rest = db.all<{ entry_id: string; pid: string | null; task_text: string; due_date: string; is_done: number; content: string }>(`SELECT s.entry_id, e.project_id AS pid, e.content,
      s.task_text, s.due_date, s.is_done FROM scheduled_tasks s JOIN entries e ON e.id = s.entry_id AND e.deleted_at IS NULL WHERE s.is_done = 1 AND s.due_date BETWEEN ? AND ? ORDER BY s.due_date`, [from, to])
  const marked = savedReader(rest, marks)
  for (const t of rest) {
    const pid = known(marked(t) ?? t.pid)
    const { text, on } = readDone(t.task_text)
    if (!on && !seen.has(t.entry_id)) put(pid, 'done', taskName(text, marks), t.due_date, t.entry_id)
  }
  // 기간 밖의 기록에서 이 기간에 끝낸 일. 끝낸 날을 적으면 기록도 고친 것이 되므로 그 뒤에 고친 기록만 읽는다
  for (const e of db.all<Row>(`SELECT id, project_id AS pid, content FROM entries
      WHERE +deleted_at IS NULL AND updated_at >= ? AND NOT (entry_date BETWEEN ? AND ?) AND instr(content, '✅') > 0`, [addDays(from, -1), from, to])) {
    if (SAVED_REPORT.test(e.content)) continue
    const of = lines(e.content, known(e.pid))
    for (const t of scanTasks(e.content)) if (inside(t.doneOn)) put(of(t.line), 'done', taskName(t.text, marks), t.doneOn, e.id)
  }

  const rows = [...db.all<{ id: string | null; name: string; color: string }>('SELECT id, name, color FROM projects ORDER BY sort_order, name'), { id: null, name: '미분류', color: '' }]
  return {
    from, to,
    projects: rows.flatMap((p) => {
      const x = found.get(p.id)
      if (!x || !(x.done.length || x.decisions.length || x.meetings.length)) return []
      return [{ ...p, done: mergeLines(x.done), decisions: mergeLines(x.decisions, true), meetings: mergeLines(x.meetings) }]
    })
  }
}
