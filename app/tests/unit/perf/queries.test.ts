// 기록이 많을 때 목록 조회가 프로젝트·태그 수에 비례해 느려지지 않는지 확인한다.
// 시간은 컴퓨터에 따라 흔들리므로, 고치기 전의 1/5도 안 되는 넉넉한 한도로만 본다
import { beforeAll, expect, test } from 'vitest'
import type { Core } from '../../../src/main/core'
import { localDate } from '../../../src/shared/text'
import { openCore } from '../services/helpers'

let core: Core
const filler = '회의에서 정한 내용을 적는다. '.repeat(80)
beforeAll(async () => {
  core = await openCore()
  const { db } = core
  db.tx(() => {
    for (let i = 0; i < 50; i++) db.run('INSERT INTO projects (id, name) VALUES (?, ?)', [`p${i}`, `프로젝트 ${i}`])
    for (let i = 0; i < 200; i++) db.run('INSERT INTO tags (id, name) VALUES (?, ?)', [`t${i}`, `태그${i}`])
    for (let i = 0; i < 10_000; i++) {
      const date = localDate(new Date(2026, 0, 1 + (i % 700)))
      db.run('INSERT INTO entries (id, title, content, entry_date, project_id, is_archived, is_favorite, deleted_at) VALUES (?,?,?,?,?,?,?,?)',
        [`e${i}`, `기록 ${i}`, `본문 ${i} ${filler}`, date, i % 10 ? `p${i % 50}` : null, +(i % 20 === 1), +(i % 100 === 2), i % 25 === 3 ? '2026-01-01T00:00:00.000Z' : null])
      db.run('INSERT INTO entry_tags (entry_id, tag_id) VALUES (?, ?)', [`e${i}`, `t${i % 200}`])
      if (i % 3 === 0) db.run('INSERT INTO entry_tags (entry_id, tag_id) VALUES (?, ?)', [`e${i}`, `t${(i + 7) % 200}`])
    }
  })
}, 60_000)

const best = (f: () => unknown): number => Math.min(...Array.from({ length: 3 }, () => { const t = performance.now(); f(); return performance.now() - t }))
const count = (sql: string): number => core.db.get(sql)!['n'] as number

test('프로젝트와 태그의 개수가 정확하고 빠르다', () => {
  for (const p of core.projects.list()) expect(p.entryCount).toBe(count(`SELECT COUNT(*) AS n FROM entries WHERE project_id = '${p.id}' AND deleted_at IS NULL AND is_archived = 0`))
  for (const t of core.tags.list()) expect(t.entryCount).toBe(count(`SELECT COUNT(*) AS n FROM entry_tags et JOIN entries e ON e.id = et.entry_id WHERE et.tag_id = '${t.id}' AND e.deleted_at IS NULL`))
  const ms = { projects: best(() => core.projects.list()), tags: best(() => core.tags.list()), project: best(() => core.entries.list({ projectId: 'p1' })), day: best(() => core.entries.list({ dateFrom: '2026-03-01', dateTo: '2026-03-01' })), month: best(() => core.entries.calendar('2026-03-01', '2026-04-11')), all: best(() => core.entries.list()) }
  console.log(Object.fromEntries(Object.entries(ms).map(([k, v]) => [k, `${v.toFixed(1)}ms`])))
  expect(ms.projects).toBeLessThan(100)
})
