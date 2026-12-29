import { tr } from '../../../shared/i18n'
import { ENTRY_STATUSES, type StatsOverview } from '../../../shared/types'
import { addDays, localDate } from '../../../shared/text'
import type { Sqlite } from '../../db/sqlite'
import { IS_VOICE } from '../../repos/voice'

const DAYS = 371
/** 휴지통은 빼고 보관함은 포함한다 */
export function overview(db: Sqlite, now = new Date()): StatsOverview {
  const today = localDate(now)
  const from = addDays(today, 1 - DAYS)
  const one = (sql: string): Record<string, number> => db.get<Record<string, number>>(sql)!
  const byDate = db.all<{ date: string; entries: number; words: number }>(
    'SELECT entry_date AS date, COUNT(*) AS entries, SUM(word_count) AS words FROM entries WHERE deleted_at IS NULL GROUP BY entry_date ORDER BY entry_date')
  const map = new Map(byDate.map((d) => [d.date, d]))
  const months = new Map<string, { entries: number; words: number }>()
  const byWeekday = [0, 0, 0, 0, 0, 0, 0]
  for (const d of byDate) {
    const m = months.get(d.date.slice(0, 7)) ?? { entries: 0, words: 0 }
    m.entries += d.entries
    m.words += d.words
    months.set(d.date.slice(0, 7), m)
    const day = new Date(`${d.date}T12:00:00`).getDay()
    if (day >= 0) byWeekday[day]! += d.entries
  }
  const status = new Map(db.all<{ s: string; n: number }>('SELECT status AS s, COUNT(*) AS n FROM entries WHERE deleted_at IS NULL GROUP BY status').map((r) => [r.s, r.n]))
  const totals = one('SELECT COUNT(*) AS n, IFNULL(SUM(word_count),0) AS w FROM entries WHERE deleted_at IS NULL')
  const files = one('SELECT COUNT(*) AS n, IFNULL(SUM(a.file_size),0) AS b FROM attachments a JOIN entries e ON e.id = a.entry_id AND e.deleted_at IS NULL')
  const voices = one(`SELECT IFNULL(SUM(a.file_size),0) AS b FROM attachments a JOIN entries e ON e.id = a.entry_id AND e.deleted_at IS NULL WHERE ${IS_VOICE}`)
  return {
    totalEntries: totals['n']!, totalWords: totals['w']!,
    totalProjects: one('SELECT COUNT(*) AS n FROM projects')['n']!,
    totalTags: one('SELECT COUNT(*) AS n FROM tags')['n']!,
    totalAttachments: files['n']!, attachmentBytes: files['b']!, voiceBytes: voices['b']!,
    ...streaks(byDate.map((d) => d.date).filter((d) => d <= today), today),
    daily: Array.from({ length: DAYS }, (_, i) => addDays(from, i)).map((date) => ({ date, entries: map.get(date)?.entries ?? 0, words: map.get(date)?.words ?? 0 })),
    byProject: db.all(`SELECT e.project_id AS projectId, IFNULL(p.name,?) AS name, IFNULL(p.color,'#94A3B8') AS color, COUNT(*) AS entries, SUM(e.word_count) AS words
      FROM entries e LEFT JOIN projects p ON p.id = e.project_id WHERE e.deleted_at IS NULL GROUP BY e.project_id ORDER BY entries DESC, name`, [tr('미분류')]),
    byTag: db.all(`SELECT t.name, t.color, COUNT(*) AS entries FROM entry_tags et JOIN tags t ON t.id = et.tag_id JOIN entries e ON e.id = et.entry_id AND e.deleted_at IS NULL
      GROUP BY t.id ORDER BY entries DESC, t.name`),
    byStatus: ENTRY_STATUSES.map((s) => ({ status: s, entries: status.get(s) ?? 0 })),
    byWeekday,
    byMonth: Array.from({ length: 12 }, (_, i) => localDate(new Date(now.getFullYear(), now.getMonth() - 11 + i, 1)).slice(0, 7)).map((month) => ({ month, ...(months.get(month) ?? { entries: 0, words: 0 }) }))
  }
}

/** 오늘 아직 기록이 없으면 어제까지 이어진 날수를 보여 준다 */
export function streaks(dates: string[], today: string): { currentStreak: number; longestStreak: number } {
  const has = new Set(dates)
  let currentStreak = 0
  for (let d = has.has(today) ? today : addDays(today, -1); has.has(d); d = addDays(d, -1)) currentStreak++
  let longestStreak = 0
  let run = 0
  let prev = ''
  for (const d of dates) {
    run = prev && addDays(prev, 1) === d ? run + 1 : 1
    longestStreak = Math.max(longestStreak, run)
    prev = d
  }
  return { currentStreak, longestStreak }
}
