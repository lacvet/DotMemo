import { describe, expect, it } from 'vitest'
import { decisions } from '../../../src/main/services/stats/decisions'
import { checkLine, editTaskLine } from '../../../src/main/repos/task-lines'
import { parseTasks } from '../../../src/main/repos/tasks'
import { markDone, plainLine, scanTasks } from '../../../src/shared/task-scan'
import { putDone, readDone } from '../../../src/shared/task-done'
import { taskParts } from '../../../src/shared/task-time'
import { addDays, localDate } from '../../../src/shared/text'
import { rescheduleTask } from '../../../src/renderer/src/features/views/model/dates'
import { doneTasks } from '../../../src/renderer/src/features/views/model/task-order'
import { openCore } from '../services/helpers'

const ON = '2026-12-23'
const today = localDate()

describe('그날 끝낸 일', () => {
  it('기한이 다른 날이어도, 기한이 없어도 그날 끝냈으면 모은다', async () => {
    const c = await openCore()
    const day = addDays(today, -1)
    c.entries.create({ title: '가', content: [`- [x] 기한 없음 ✅ ${today}`, `- [x] 밀린 일 ✅ ${today} >${addDays(today, -9)}`, `- [x] 미리 끝낸 일 ✅ ${today} >${addDays(today, 3)}`, `- [x] 어제 끝낸 오늘 일 ✅ ${day} >${today}`, `- [x] 날을 적지 않은 오늘 일 >${today}`, `- [ ] 남은 일 >${today}`].join('\n') })
    const gone = c.entries.create({ title: '나', content: `- [x] 지운 기록 ✅ ${today} >${today}` })
    c.entries.remove([gone.id])
    const { saved, finished } = c.tasks.finishedOn(today)
    expect(finished.map((t) => [t.text, t.dueDate])).toEqual([['기한 없음', null], ['밀린 일', addDays(today, -9)], ['미리 끝낸 일', addDays(today, 3)]])
    expect(saved.map((t) => t.text)).toEqual(['밀린 일', '날을 적지 않은 오늘 일', '미리 끝낸 일'])
    expect(doneTasks(saved, finished).map((t) => t.text)).toEqual(['기한 없음', '밀린 일', '미리 끝낸 일', '날을 적지 않은 오늘 일'])
    expect(c.tasks.finishedOn(day).finished.map((t) => t.text)).toEqual(['어제 끝낸 오늘 일'])
  })
})

describe('끝낸 날 적기', () => {
  it('이름 바로 뒤에 적어 구버전이 사람, 시간, 반복, 기한을 그대로 읽는다', () => {
    expect(putDone('업체 전화 @정서연 14:00 (매주 금)', ON)).toBe(`업체 전화 ✅ ${ON} @정서연 14:00 (매주 금)`)
    expect(taskParts(`업체 전화 ✅ ${ON} @정서연 14:00 (매주 금)`)).toMatchObject({ name: `업체 전화 ✅ ${ON}`, person: '정서연', start: 840, end: null, rule: '매주 금' })
    expect(markDone('업체 전화 >2026-12-25', ON)).toBe(`업체 전화 ✅ ${ON} >2026-12-25`)
    // 이미 적은 날은 바꾸고 두 번 적지 않는다
    expect(putDone('업체 전화 ✅ 2026-12-01 14:00', ON)).toBe(`업체 전화 ✅ ${ON} 14:00`)
    expect(putDone('업체 전화 ✅ 2026-12-01 ✅ 2026-12-02', ON)).toBe(`업체 전화 ✅ ${ON}`)
  })
  it.each([
    '- [ ] 업체 전화', '- [ ]   빈칸   여러  개   @정서연   14:00   >2026-12-25  ', '\t* [ ]\t탭\t이름\t14:00\t>2026-12-25\r', '  3) [ ] 번호  목록 @정서연 >2026-12-25\r', '- [ ] 시간이 먼저 14:00 @정서연 >2026-12-25',
    '- [ ] 반복 09:30 (매주 금) >2026-12-25', '- [ ] **굵은 이름** @정서연', '- [ ] [링크](https://a.b/c) 확인', '- [ ] 줄바꿈\\', '- [ ] 역슬래시 두 개\\\\', '- [ ] @정서연', '- [ ] 14:00', '- [ ] ✅ 표시로 시작', '- [ ] 앱 ✅ 2026-12-01 이후 할 일', '- [ ] 👍🏽 이모지 😀'
  ])('끝냈다가 되돌리면 한 글자도 다르지 않다: %j', (line) => {
    const done = checkLine(line, true, ON)
    expect(done).toContain(` ✅ ${ON}`)
    expect(done.replace(` ✅ ${ON}`, '').replace('[x]', '[ ]')).toBe(line)
    expect(scanTasks(done)).toEqual([{ ...scanTasks(line)[0]!, done: true, doneOn: ON }])
    expect(checkLine(done, false, ON)).toBe(line)
    // 설정을 끄면 표시만 바뀐다
    expect(checkLine(line, true, null)).toBe(line.replace('[ ]', '[x]'))
  })
  it('두 읽기가 같은 글을 내고, 끝나지 않은 줄에 남은 날은 이름에서 뗀다', () => {
    const md = `- [x] 가 ✅ ${ON} @정서연 14:00 >2026-12-25\r\n1. [ ] 나 ✅ ${ON} >2026-12-26\r\n* [x] 다 ✅️ ${ON} >2026-12-27\n- [x] 라 ✅ 2026-13-40 >2026-12-28\n- [X] 마 ✅${ON} >2026-12-29`
    expect(scanTasks(md).map((t) => [t.text, t.done, t.doneOn])).toEqual([['가 @정서연 14:00', true, ON], ['나', false, null], ['다', true, ON], ['라 ✅ 2026-13-40', true, null], ['마', true, ON]])
    expect(parseTasks(md).map((t) => [t.text, t.due, t.done])).toEqual(scanTasks(md).map((t) => [t.text, t.due, t.done]))
    // 이름 가운데 쓴 날짜는 사용자의 글이다
    expect(readDone('✅ 2026-12-01 회의')).toEqual({ text: '✅ 2026-12-01 회의', on: null })
    expect(readDone('배포 ✅ 2026-12-01 이후 점검')).toEqual({ text: '배포 ✅ 2026-12-01 이후 점검', on: null })
  })
  it('끝낸 날만 바꾸거나, 글과 기한을 고쳐도 끝낸 날이 남는다', () => {
    const at = { line: 0, text: '가 @정서연', dueDate: '2026-12-25' }
    const line = `- [x] 가 ✅ ${ON} @정서연  >2026-12-25\r`
    expect(editTaskLine(line, at, { doneOn: '2026-12-21' })).toBe('- [x] 가 ✅ 2026-12-21 @정서연  >2026-12-25\r')
    expect(editTaskLine('- [x] 가', { line: 0, text: '가', dueDate: null }, { doneOn: ON })).toBe(`- [x] 가 ✅ ${ON}`)
    // 끝내지 않은 줄에는 끝낸 날을 적지 않는다
    expect(editTaskLine('- [ ] 가', { line: 0, text: '가', dueDate: null }, { doneOn: ON })).toBeNull()
    expect(rescheduleTask(line, '가 @정서연', '2026-12-25', '2026-12-30')).toBe(`- [x] 가 ✅ ${ON} @정서연  >2026-12-30\r`)
  })
  it('끝낸 할 일의 시간, 맡긴 사람, 날짜를 바꿔도 끝낸 날과 완료 표시가 그대로다', () => {
    const text = `- [ ] 가 >2026-12-25\r\n- [x] 가 ✅ ${ON}  >2026-12-25\r\n끝`
    const at = { line: 0, text: '가', dueDate: '2026-12-25', done: true }
    const timed = editTaskLine(text, at, { text: '가 14:00', due: '2026-12-25' })!
    expect(timed).toBe(`- [ ] 가 >2026-12-25\r\n- [x] 가 ✅ ${ON} 14:00 >2026-12-25\r\n끝`)
    expect(editTaskLine(timed, { ...at, text: '가 14:00' }, { text: '가 14:00 @정서연' })).toBe(`- [ ] 가 >2026-12-25\r\n- [x] 가 ✅ ${ON} 14:00 @정서연 >2026-12-25\r\n끝`)
    expect(editTaskLine('- [X] 가 >2026-12-25', at, { due: '2026-12-26' })).toBe('- [X] 가 >2026-12-26')
    // done이 없으면 지금처럼 끝내지 않은 줄만 고친다
    expect(editTaskLine('- [x] 가 >2026-12-25', { ...at, done: undefined }, { text: '나' })).toBeNull()
    expect(editTaskLine('- [ ] 가 >2026-12-25', at, { text: '나' })).toBeNull()
  })
  it('반복 할 일의 다음 줄에는 끝낸 날이 없고, 되돌리면 원래 글이다', () => {
    const line = '- [ ] 보고  (매일) >2030-01-01\r\n끝'
    const at = { line: 0, text: '보고  (매일)', dueDate: '2030-01-01' }
    const done = editTaskLine(line, at, { done: true }, ON)!
    expect(done).toBe(`- [ ] 보고  (매일) >2030-01-02\r\n- [x] 보고 ✅ ${ON}  (매일) >2030-01-01\r\n끝`)
    expect(editTaskLine(done, { ...at, line: 1 }, { done: false }, ON)).toBe(line)
  })
  it('목록과 검색에 보일 글에서만 떼고, 할 일이 아닌 줄은 그대로다', () => {
    expect(plainLine(`- [x] **가** ✅ ${ON} >2026-12-25`)).toBe(plainLine('- [x] **가** >2026-12-25'))
    expect(plainLine(`배포 ✅ ${ON}`)).toBe(`배포 ✅ ${ON}`)
  })
})

describe('끝낸 날(DB)', () => {
  it('할 일을 끝내면 본문에 적고, 목록과 요약과 검색에는 이름만 보인다', async () => {
    const c = await openCore()
    const body = '- [ ] 업체  전화 @정서연 14:00 >2026-12-25\r\n- [ ] 메일\r\n끝'
    const id = c.entries.create({ title: '업무', content: body, entryDate: '2026-12-20' }).id
    const t = c.tasks.list()[0]!
    c.toggleTask(t.id, true)
    c.editTask({ entryId: id, line: 1, text: '메일', dueDate: null }, { done: true })
    expect(c.entries.require(id).content).toBe(`- [x] 업체  전화 ✅ ${today} @정서연 14:00 >2026-12-25\r\n- [x] 메일 ✅ ${today}\r\n끝`)
    expect(c.tasks.list({ includeDone: true })).toEqual([{ ...t, isDone: true }])
    expect(c.db.all('SELECT task_text FROM scheduled_tasks')).toEqual([{ task_text: `업체  전화 ✅ ${today} @정서연 14:00` }])
    expect(c.tasks.finished().map((x) => [x.text, x.dueDate, x.doneOn, x.line])).toEqual([['업체  전화 @정서연 14:00', '2026-12-25', today, 0], ['메일', null, today, 1]])
    expect(c.entries.list({})[0]!.preview).not.toContain('✅')
    expect(JSON.stringify(c.search.query({ text: '메일' }))).not.toContain('✅')
    // 할 일의 끝낸 날은 결정이나 이슈가 아니다
    expect(decisions(c.db)).toEqual([])
    c.toggleTask(t.id, false)
    c.editTask({ entryId: id, line: 1, text: '메일', dueDate: null }, { done: false })
    expect(c.entries.require(id).content).toBe(body)
    expect(c.tasks.finished()).toEqual([])
  })
  it('설정을 끄면 표시만 바꾸고, 이미 적힌 끝낸 날은 읽는다', async () => {
    const c = await openCore()
    c.settings.setMany({ v5_done_date: 'false' })
    const id = c.entries.create({ content: `- [ ] 가 >2026-12-25\n- [ ] 나\n- [x] 다 ✅ ${ON}` }).id
    c.toggleTask(c.tasks.list()[0]!.id, true)
    c.editTasks([{ task: { entryId: id, line: 1, text: '나', dueDate: null }, change: { done: true } }])
    expect(c.entries.require(id).content).toBe(`- [x] 가 >2026-12-25\n- [x] 나\n- [x] 다 ✅ ${ON}`)
    expect(c.tasks.finished().map((t) => [t.text, t.doneOn])).toEqual([['다', ON]])
  })
  it('표에는 구버전이 읽는 글을 적고, 화면에는 이름만 보인다. 끝내기와 취소도 된다', async () => {
    const c = await openCore()
    // 구버전은 끝낸 날까지 이름으로 적고, 완료를 취소하면 끝낸 날을 남긴다. 표의 글이 본문과 같아야 구버전이 줄을 찾는다
    const old = (content: string): string => c.entries.create({ content, entryDate: '2026-12-20' }).id
    const a = old(`- [x] 가 ✅ 2026-12-01 14:00 >${today}\r\n끝`)
    const b = old(`- [ ] 나 ✅ 2026-12-01 09:00 >${today}`)
    const get = (id: string) => c.tasks.list({ includeDone: true }).find((t) => t.entryId === id)!
    expect(c.db.all('SELECT task_text FROM scheduled_tasks ORDER BY task_text')).toEqual([{ task_text: '가 ✅ 2026-12-01 14:00' }, { task_text: '나 ✅ 2026-12-01 09:00' }])
    expect([get(a), get(b)].map((t) => [t.text, t.isDone])).toEqual([['가 14:00', true], ['나 09:00', false]])
    // 달력과 알림
    const plan = c.tasks.timed(today, today)
    expect(plan.map((p) => [p.title, p.task?.text])).toEqual([['나', '나 09:00']])
    const ids = [get(a).id, get(b).id]
    c.toggleTask(ids[0]!, false)
    c.toggleTask(ids[1]!, true)
    expect([c.entries.require(a).content, c.entries.require(b).content]).toEqual([`- [ ] 가 14:00 >${today}\r\n끝`, `- [x] 나 ✅ ${today} 09:00 >${today}`])
    // 같은 할 일로 남는다
    expect([get(a).id, get(b).id]).toEqual(ids)
    expect(c.db.get('SELECT task_text FROM scheduled_tasks WHERE id = ?', [ids[1]!])).toEqual({ task_text: `나 ✅ ${today} 09:00` })
    // 다른 곳만 고치면 그 줄은 그대로다
    c.entries.update(b, { content: `${c.entries.require(b).content}\n덧붙임` })
    expect(c.entries.require(b).content).toBe(`- [x] 나 ✅ ${today} 09:00 >${today}\n덧붙임`)
    expect([get(b).id, get(b).text]).toEqual([ids[1], '나 09:00'])
  })
  it('못 끝낸 일을 가져올 때 남은 끝낸 날을 옮기지 않는다', async () => {
    const c = await openCore()
    const id = c.entries.create({ title: '어제', content: '- [ ] 가 ✅ 2026-12-01 @정서연', entryDate: addDays(today, -1) }).id
    const list = c.tasks.carryList().tasks
    expect(list.map((t) => t.text)).toEqual(['가 @정서연'])
    c.carryOver(list)
    expect(c.entries.require(c.entries.journalId(today)!).content).toContain('- [ ] 가 @정서연')
    expect(c.entries.require(id).content).not.toContain('✅')
  })
})
