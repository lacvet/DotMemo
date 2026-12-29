/** 화면 확인과 성능 측정에 쓰는 표본 데이터. 앱을 켜기 전에 DB에 직접 넣는다. */
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { addDays, localDate } from '../../../src/shared/text'
import { createLegacyData } from '../../legacy-fixture'

const TOPICS = ['주간 회의', '설계 검토', '공정 개선', '시험 결과', '고객 요청', '일정 조정', '분기 계획', '장애 분석', '교육 자료', '인수인계']
const STATUS = ['Active', 'Active', 'Waiting', 'Done', 'Done', 'Hold']
const PRIORITY = ['Normal', 'Normal', 'High', 'Low', 'Critical']
export const seedId = (i: number): string => `cccccccc-0000-4000-8000-${String(i).padStart(12, '0')}`

export function seed(dir: string, count: number): void {
  createLegacyData(dir)
  const db = new DatabaseSync(join(dir, 'snotion.db'))
  // 같은 입력이면 같은 데이터가 나오도록 한다
  let x = 42
  const rnd = (n: number): number => { x = (x * 1103515245 + 12345) % 2147483648; return Math.floor((x / 2147483648) * n) }
  db.exec("PRAGMA foreign_keys = OFF; BEGIN")
  const p = db.prepare('INSERT INTO projects (id,name,parent_id,color,status,is_pinned,sort_order) VALUES (?,?,?,?,?,?,?)')
  const projects = ['패널 설계', '신뢰성 시험', '생산 이관', '연구 과제', '팀 운영'].map((name, i) => {
    const id = `dddddddd-0000-4000-8000-${String(i).padStart(12, '0')}`
    p.run(id, name, i === 1 ? 'dddddddd-0000-4000-8000-000000000000' : null, ['#6C63FF', '#F59E0B', '#3B82F6', '#EC4899', '#14B8A6'][i]!, 'active', 0, i + 2)
    return id
  })
  const t = db.prepare('INSERT INTO tags (id,name,color) VALUES (?,?,?)')
  const tags = ['긴급', '보고', '실험', '업무/메일', '아이디어', '참고'].map((name, i) => { t.run(`tag-${i}`, name, ['#EF4444', '#3B82F6', '#10B981', '#F59E0B', '#A78BFA', '#64748B'][i]!); return `tag-${i}` })
  const e = db.prepare('INSERT INTO entries (id,title,content,entry_date,project_id,is_pinned,is_favorite,word_count,status,priority,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)')
  const et = db.prepare('INSERT OR IGNORE INTO entry_tags VALUES (?,?)')
  const st = db.prepare('INSERT INTO scheduled_tasks (id,entry_id,task_text,due_date,is_done) VALUES (?,?,?,?,?)')
  const today = localDate()
  const title = (i: number): string => `${TOPICS[i % TOPICS.length]} ${i + 1}`
  for (let i = 0; i < count; i++) {
    const date = addDays(today, 12 - Math.floor((rnd(1000) / 1000) ** 1.6 * 380))
    const lines = [`# ${title(i)}`, '', '패널 두께 측정값과 공정 온도를 비교하고 다음 단계 일정을 정리했다.', '', '## 결정 사항', '', '- 시험 조건을 다시 맞춘다', '- 결과는 금요일까지 공유한다']
    if (i % 3 === 0) lines.push('', `이전 내용은 [[${title(rnd(Math.min(count, 60)))}]] 참고`)
    if (i % 4 === 0) {
      const due = addDays(today, rnd(30) - 8)
      const done = rnd(3) === 0
      lines.push('', '## 할 일', '', `- [${done ? 'x' : ' '}] 자료 정리 ${i + 1} >${due}`)
      st.run(`task-${i}`, seedId(i), `자료 정리 ${i + 1}`, due, Number(done))
    }
    const day = date > today ? today : date
    const at = `${day}T0${rnd(9)}:${String(rnd(60)).padStart(2, '0')}:00.000Z`
    e.run(seedId(i), title(i), lines.join('\n'), date, rnd(6) ? projects[rnd(5)]! : null, Number(i % 97 === 3), Number(i % 23 === 5), 40 + rnd(600), STATUS[rnd(6)]!, PRIORITY[rnd(5)]!, at, at)
    for (let k = rnd(4); k > 0; k--) et.run(seedId(i), tags[rnd(6)]!)
  }
  const r = db.prepare('INSERT INTO reminders (id,entry_id,title,remind_at) VALUES (?,?,?,?)')
  r.run('rem-s1', seedId(0), '주간 회의 준비', `${addDays(today, 1)}T09:30:00`)
  r.run('rem-s2', seedId(1), '시험 결과 공유', `${addDays(today, 3)}T14:00:00`)
  db.exec('COMMIT')
  db.close()
}
