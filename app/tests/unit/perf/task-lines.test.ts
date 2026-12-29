// 줄의 프로젝트를 붙여도 할 일 읽기가 느려지지 않는지 본다. 시간은 컴퓨터에 따라 흔들리므로 넉넉한 한도로만 본다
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
    for (let i = 0; i < 10_000; i++) {
      const date = localDate(new Date(2026, 0, 1 + (i % 700)))
      const mark = i % 2 ? ` #프로젝트_${i % 50}` : ' #회의'
      // 모든 기록에 날짜 없는 할 일, 셋 가운데 하나에 날짜 있는 할 일이 있다. 절반은 줄이나 제목에 프로젝트를 적었다
      const tasks = `## 오늘${i % 5 ? '' : ` #프로젝트_${(i + 1) % 50}`}\n- [ ] 확인${mark}\n${i % 3 ? '' : `- [ ] 보고${mark} @정서연 14:00 >${date}\n`}`
      const content = `${tasks}\n본문 ${i} ${filler}`
      db.run('INSERT INTO entries (id, title, content, entry_date, project_id) VALUES (?,?,?,?,?)', [`e${i}`, `기록 ${i}`, content, date, i % 10 ? `p${i % 50}` : null])
      if (!(i % 3)) db.run('INSERT INTO scheduled_tasks (id, entry_id, task_text, due_date, is_done) VALUES (?,?,?,?,0)', [`s${i}`, `e${i}`, `보고${mark} @정서연 14:00`, date])
    }
  })
  core.changed('all')
}, 120_000)

const time = (f: () => unknown): number => { const t = performance.now(); f(); return performance.now() - t }

test('기록 1만 개에서 할 일 읽기', () => {
  const reads = { dated: () => core.tasks.list(), undated: () => core.tasks.undated() }
  const out: Record<string, string> = {}
  for (const [name, read] of Object.entries(reads)) {
    // 처음: 기억이 없다. 프로젝트가 바뀐 뒤와 같다
    const first = Math.min(...Array.from({ length: 3 }, () => { core.changed('projects'); return time(read) }))
    const next = Math.min(...Array.from({ length: 5 }, () => time(read)))
    out[name] = `처음 ${first.toFixed(1)}ms, 둘째부터 ${next.toFixed(1)}ms`
    expect(next).toBeLessThan(500)
  }
  console.log(out)
  expect(core.tasks.list()).toHaveLength(3334)
  expect(core.tasks.list().filter((t) => t.projectId === 'p1').length).toBeGreaterThan(0)
})
