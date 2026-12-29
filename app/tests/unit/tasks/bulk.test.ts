import { describe, expect, it } from 'vitest'
import { withPerson } from '../../../src/shared/task-time'
import { addDays, localDate } from '../../../src/shared/text'
import type { TaskRef } from '../../../src/shared/types'
import { openCore } from '../services/helpers'

const today = localDate()
const ref = (entryId: string, line: number, text: string, dueDate: string | null = null): TaskRef => ({ entryId, line, text, dueDate })

describe('할 일 여러 개를 한 번에 고치기', () => {
  it('여러 기록의 할 일을 한 번에 바꾸고 알림은 한 번만 보내며, 되돌리면 원래 본문이 된다', async () => {
    const seen: string[] = []
    const c = await openCore(undefined, (s) => seen.push(s))
    const one = '# 회의\r\n- [ ] 가 >2026-01-02\r\n- [ ] 나 14:00\r\n끝  '
    const two = '- [ ] 다\n- [ ] 다\n'
    const a = c.entries.create({ title: '하나', content: one }).id
    const b = c.entries.create({ title: '둘', content: two }).id
    seen.length = 0
    const list = [ref(a, 0, '가', '2026-01-02'), ref(a, 2, '나 14:00'), ref(b, 0, '다'), ref(b, 1, '다')]
    const r = c.editTasks(list.map((task) => ({ task, change: { due: '2026-05-01', text: withPerson(task.text, '정서연') } })))
    expect(seen).toEqual(['content'])
    expect(r.changed).toBe(4)
    expect(c.entries.require(a).content).toBe('# 회의\r\n- [ ] 가 @정서연 >2026-05-01\r\n- [ ] 나 @정서연 14:00 >2026-05-01\r\n끝  ')
    expect(c.entries.require(b).content).toBe('- [ ] 다 @정서연 >2026-05-01\n- [ ] 다 @정서연 >2026-05-01\n')
    expect(c.tasks.list().map((t) => t.dueDate)).toEqual(Array(4).fill('2026-05-01'))
    expect(c.undoEdits(r.undo)).toEqual([])
    expect([c.entries.require(a).content, c.entries.require(b).content]).toEqual([one, two])
  })
  it('반복 할 일이 줄을 늘려도 고른 줄을 모두 끝낸다', async () => {
    const c = await openCore()
    const id = c.entries.create({ content: `- [ ] 보고 (매일) >${today}\n- [ ] 둘\n- [ ] 셋` }).id
    c.editTasks([ref(id, 0, '보고 (매일)', today), ref(id, 1, '둘'), ref(id, 2, '셋')].map((task) => ({ task, change: { done: true } })))
    expect(c.entries.require(id).content).toBe(`- [ ] 보고 (매일) >${addDays(today, 1)}\n- [x] 보고 ✅ ${today} (매일) >${today}\n- [x] 둘 ✅ ${today}\n- [x] 셋 ✅ ${today}`)
  })
  it('찾지 못한 할 일은 건너뛰고, 그 뒤에 고친 기록은 되돌리지 않는다', async () => {
    const c = await openCore()
    const a = c.entries.create({ title: '하나', content: '- [ ] 가' }).id
    const b = c.entries.create({ title: '둘', content: '- [ ] 나' }).id
    const r = c.editTasks([ref(a, 0, '가'), ref(b, 0, '나'), ref(b, 0, '없는 일'), ref('없는 기록', 0, '가')].map((task) => ({ task, change: { done: true } })))
    expect(r.changed).toBe(2)
    c.entries.update(b, { content: '- [x] 나\n덧붙임' })
    expect(c.undoEdits(r.undo)).toEqual(['둘'])
    expect([c.entries.require(a).content, c.entries.require(b).content]).toEqual(['- [ ] 가', '- [x] 나\n덧붙임'])
    expect(() => c.editTasks([{ task: ref(a, 0, '없는 일'), change: { done: true } }])).toThrow('찾지 못했습니다')
  })
})

describe('할 일 순서', () => {
  it('정한 순서를 기억하고, 새 할 일은 뒤에 두고, 본문은 바꾸지 않는다', async () => {
    const c = await openCore()
    const body = `- [ ] 가 >${today}\n- [ ] 나 >${today}\n- [ ] 다 >${today}\n- [ ] 라\n- [ ] 마\n- [ ] 먼저 >2026-01-01`
    const id = c.entries.create({ content: body }).id
    const names = (): string[] => c.tasks.list().map((t) => t.text)
    expect(names()).toEqual(['먼저', '가', '나', '다'])
    c.tasks.reorder(['다', '가', '나'].map((text) => ({ entryId: id, text })))
    c.tasks.reorder(['마', '라'].map((text) => ({ entryId: id, text })))
    expect(names()).toEqual(['먼저', '다', '가', '나'])
    expect(c.tasks.undated().map((t) => t.text)).toEqual(['마', '라'])
    expect(c.entries.require(id).content).toBe(body)
    // 시간과 사람을 정해도 자리를 지킨다
    c.editTask(ref(id, 0, '다', today), { text: '다 @정서연 14:00' })
    c.addTasks([{ text: '새 일', due: today }])
    expect(names()).toEqual(['먼저', '다 @정서연 14:00', '가', '나', '새 일'])
    c.entries.remove([id])
    c.purge([id])
    expect(c.db.all('SELECT * FROM task_order')).toEqual([])
  })
  it('5.5까지 정한 순서를 이어서 쓰고, 처음 바꿀 때 맞추는 행을 만든다', async () => {
    const c = await openCore()
    const id = c.entries.create({ content: `- [ ] 가 >${today}\n- [ ] 나 >${today}\n- [ ] 다\n- [ ] 라` }).id
    ;[['나', 0], ['가', 1], ['라', 0], ['다', 1]].forEach(([name, pos]) => c.db.run('INSERT INTO task_order (entry_id, name, pos) VALUES (?,?,?)', [id, name!, pos!]))
    const names = (): string[] => [...c.tasks.list(), ...c.tasks.undated()].map((t) => t.text)
    expect(names()).toEqual(['나', '가', '라', '다'])
    expect(c.db.all('SELECT id FROM saved_views')).toEqual([])
    c.tasks.reorder(['가', '나'].map((text) => ({ entryId: id, text })))
    expect(names()).toEqual(['가', '나', '라', '다'])
    expect(c.views.list('task-order')[0]?.config).toEqual({ order: [[id, '가', 0], [id, '나', 1]] })
    // 새로 정한 것이 앞에 오고, 지운 기록의 것은 빠진다
    const other = c.entries.create({ content: '- [ ] 마' }).id
    c.tasks.reorder([{ entryId: other, text: '마' }])
    c.tasks.reorder([{ entryId: id, text: '나' }])
    expect(c.views.list('task-order')[0]?.config.order).toEqual([[id, '나', 0], [other, '마', 0], [id, '가', 0]])
    c.entries.remove([other])
    c.purge([other])
    c.tasks.reorder([{ entryId: '없는 기록', text: '바' }, { entryId: id, text: '가' }])
    expect(c.views.list('task-order')[0]?.config.order).toEqual([[id, '가', 1], [id, '나', 0]])
  })
  it('맡긴 사람을 자주 맡긴 순서로 준다', async () => {
    const c = await openCore()
    c.entries.create({ content: '- [ ] 가 @박도윤\n- [x] 나 @정서연 14:00\n- [ ] 다 @정서연 >2026-05-01\n- 글 @아님\n메일 a@b.com' })
    expect(c.tasks.people()).toEqual(['정서연', '박도윤'])
    // 띄어쓰기만 다르면 자주 적은 쪽 하나로 준다
    c.entries.create({ content: '- [ ] 라 @김_대리\n- [ ] 마 @김대리\n- [ ] 바 @김대리' })
    expect(c.tasks.people()).toEqual(['김대리', '정서연', '박도윤'])
  })
})

describe('기록의 시간', () => {
  it('저장하고, 시작이 없거나 늦은 끝은 버리고, 잘못된 값은 거절한다', async () => {
    const c = await openCore()
    const e = c.entries.create({ title: '회의', startTime: '10:00', endTime: '11:30' })
    expect(e).toMatchObject({ startTime: '10:00', endTime: '11:30' })
    expect(c.entries.duplicate(e.id)).toMatchObject({ startTime: '10:00', endTime: '11:30' })
    expect(c.entries.update(e.id, { startTime: '13:00' })).toMatchObject({ startTime: '13:00', endTime: null })
    expect(c.entries.update(e.id, { endTime: '24:00' })).toMatchObject({ startTime: '13:00', endTime: '24:00' })
    expect(c.entries.update(e.id, { startTime: null })).toMatchObject({ startTime: null, endTime: null })
    expect(c.entries.create({}).startTime).toBeNull()
    for (const startTime of ['9:00', '25:00', '24:00', '오후 2시']) expect(() => c.entries.update(e.id, { startTime })).toThrow()
  })
})
