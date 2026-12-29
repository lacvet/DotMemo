import { describe, expect, it } from 'vitest'
import { appendItems, editTaskLine, takeTasks } from '../../../src/main/repos/task-lines'
import { dayTitle, parseTasks } from '../../../src/main/repos/tasks'
import { scanTasks } from '../../../src/shared/task-scan'
import { addDays, localDate } from '../../../src/shared/text'
import type { OpenTask } from '../../../src/shared/types'
import { openCore } from '../services/helpers'

const today = localDate()
const ago = (n: number): string => addDays(today, -n)
const link = `[[${dayTitle(today)}]]`

describe('할 일 줄 찾기', () => {
  it('코드 블록과 빈 항목을 빼고, 날짜는 구버전과 같은 규칙으로 읽는다', () => {
    const md = ['- [ ] 하나', '* [x] 둘', '  + [ ] 셋 >2026-01-02  ', '- [ ] ', '- [ ]', '- [ ] >2026-01-02', '```', '- [ ] 코드', '~~~', '```', '~~~md', '- [ ] 코드2', '```', '~~~~', '- [ ] 넷',
      '- ```', '  - [ ] 코드3', '  ```', '- [ ] 다섯', '``` 한 줄 ```', '- [ ] 여섯', '1. [ ] 번호 목록', '- 그냥 [ ] 글', '````', '```', '- [ ] 코드4'].join('\r\n')
    expect(scanTasks(md).map((t) => [t.text, t.due, t.done])).toEqual([['하나', null, false], ['둘', null, true], ['셋', '2026-01-02', false], ['넷', null, false], ['다섯', null, false], ['여섯', null, false], ['번호 목록', null, false]])
    // 날짜를 붙이면 구버전 문법으로도 읽힌다
    const dated = editTaskLine(md, { line: 0, text: '하나', dueDate: null }, { due: '2026-03-04' })!
    expect(parseTasks(dated)).toContainEqual(expect.objectContaining({ text: '하나', due: '2026-03-04' }))
  })
  it('고른 줄만 고치고, 줄이 밀렸으면 가장 가까운 같은 줄을 고친다', () => {
    const md = '- [ ] 같은 일\r\n\t* [ ]  같은 일  \r\n- [ ] 다른 일'
    const at = { text: '같은 일', dueDate: null }
    expect(editTaskLine(md, { line: 1, ...at }, { done: true })).toBe('- [ ] 같은 일\r\n\t* [x]  같은 일  \r\n- [ ] 다른 일')
    expect(editTaskLine(`새 줄\n${md}`, { line: 0, ...at }, { due: '2026-05-01' })).toBe('새 줄\n- [ ] 같은 일 >2026-05-01\r\n\t* [ ]  같은 일  \r\n- [ ] 다른 일')
    expect(editTaskLine('- [X] 끝 >2026-05-01', { line: 0, text: '끝', dueDate: '2026-05-01' }, { done: false })).toBe('- [ ] 끝 >2026-05-01')
    expect(editTaskLine('- [ ] 일 >2026-05-01', { line: 0, text: '일', dueDate: '2026-05-01' }, { due: null })).toBe('- [ ] 일')
    expect(editTaskLine(md, { line: 0, text: '없는 일', dueDate: null }, { done: true })).toBeNull()
  })
})

describe('번호 목록의 할 일', () => {
  const md = '# 순서\r\n1. [ ] 견적 >2026-12-30\r\n  2) [ ]  발주 >2026-12-31  \r\n10. [x] 검수 >2026-12-29\r\n11. 그냥 번호\r\n12.[ ] 붙임 >2026-12-30\r\n```\r\n1. [ ] 코드 안\r\n```\r\n'
  it('글머리표와 같게 읽고, 코드 블록 안은 뺀다', () => {
    expect(scanTasks(md).map((t) => [t.text, t.due, t.done])).toEqual([['견적', '2026-12-30', false], ['발주', '2026-12-31', false], ['검수', '2026-12-29', true]])
    expect(parseTasks(md).map((t) => [t.text, t.due, t.done])).toEqual([['견적', '2026-12-30', false], ['발주', '2026-12-31', false], ['검수', '2026-12-29', true]])
  })
  it('끝내거나 날짜를 옮기면 그 줄만 바뀌고 번호, 들여쓰기, 줄바꿈이 그대로다', () => {
    const at = { line: 2, text: '발주', dueDate: '2026-12-31' }
    expect(editTaskLine(md, at, { done: true })).toBe(md.replace('2) [ ]  발주', '2) [x]  발주'))
    expect(editTaskLine(md, at, { due: '2027-01-04' })).toBe(md.replace('2026-12-31', '2027-01-04'))
  })
  it('반복 할 일을 끝내면 같은 번호로 다음 줄이 생기고 다른 번호는 고치지 않는다', () => {
    const r = '1. [ ] 보고 (매일) >2030-01-01\r\n2. [ ] 다음\r\n'
    const done = editTaskLine(r, { line: 0, text: '보고 (매일)', dueDate: '2030-01-01' }, { done: true })!
    expect(done).toBe('1. [ ] 보고 (매일) >2030-01-02\r\n1. [x] 보고 (매일) >2030-01-01\r\n2. [ ] 다음\r\n')
    expect(editTaskLine(done, { line: 1, text: '보고 (매일)', dueDate: '2030-01-01' }, { done: false })).toBe(r)
  })
  it('오늘로 가져오면 글머리표로 적고, 번호 목록 뒤에는 빈 줄 없이 잇는다', () => {
    const t = takeTasks('1. [ ] 가\n2. [ ] 나', [{ line: 0, text: '가', dueDate: null }], { today, link, remove: false })
    expect(t).toEqual({ content: `1. 가 → ${link}\n2. [ ] 나`, items: ['- [ ] 가'], lines: [0] })
    expect(appendItems('1. [ ] 앞', ['- [ ] 뒤'])).toBe('1. [ ] 앞\n- [ ] 뒤')
  })
  it('업데이트 전에 적은 것도 처음 열 때 한 번 모으고, 본문과 수정한 때는 그대로 둔다', async () => {
    const c = await openCore()
    const { id } = c.entries.create({ title: '순서', content: md })
    const plain = c.entries.create({ title: '보통', content: '- [ ] 원래 있던 일 >2026-12-30' })
    const rows = () => c.db.all('SELECT id, content, updated_at FROM entries ORDER BY id')
    const [before, kept] = [rows(), c.tasks.list({ includeDone: true }).filter((t) => t.entryId === plain.id)]
    // 5.6이 만든 표에는 번호 할 일이 없다
    c.db.run('DELETE FROM scheduled_tasks WHERE entry_id = ?', [id])
    c.db.run("DELETE FROM app_settings WHERE key = 'v5_tasks_numbered'")
    await c.withClosedDb(() => {})
    expect(c.tasks.list({ includeDone: true }).filter((t) => t.entryId === id).map((t) => t.text)).toEqual(['검수', '견적', '발주'])
    expect(c.tasks.list({ includeDone: true }).filter((t) => t.entryId === plain.id)).toEqual(kept)
    expect(rows()).toEqual(before)
    // 한 번만 한다
    c.db.run('DELETE FROM scheduled_tasks WHERE entry_id = ?', [id])
    await c.withClosedDb(() => {})
    expect(c.tasks.list({ includeDone: true }).some((t) => t.entryId === id)).toBe(false)
  })
})

describe('옮기기', () => {
  const pick = (md: string, ...texts: string[]) => scanTasks(md).filter((t) => texts.includes(t.text)).map((t) => ({ line: t.line, text: t.text, dueDate: t.due }))
  it('흔적을 남기고, 함께 고른 상위 항목 아래에 둔다', () => {
    const md = '# 제목\r\n- [ ] 부모 >2026-01-01\r\n  메모\r\n\t- [ ] 자식\r\n- 묶음\r\n  - [ ] 혼자 >2026-02-01\r\n- [ ] 안 고름\r\n끝  '
    const r = takeTasks(md, pick(md, '부모', '자식', '혼자'), { today: '2026-01-10', link: '[[오늘]]', remove: false })
    expect(r.items).toEqual(['- [ ] 부모', '  - [ ] 자식', '- [ ] 혼자 >2026-02-01'])
    expect(r.content).toBe('# 제목\r\n- 부모 >2026-01-01 → [[오늘]]\r\n  메모\r\n\t- 자식 → [[오늘]]\r\n- 묶음\r\n  - 혼자 >2026-02-01 → [[오늘]]\r\n- [ ] 안 고름\r\n끝  ')
  })
  it('지우기를 골라도 하위 내용이 남는 줄은 흔적으로 남긴다', () => {
    const md = 'a\r\n- [ ] 부모\r\n  - [ ] 자식\r\n- [ ] 메모 있음\r\n  메모\r\n- [ ] 끝'
    const o = { today: '2026-01-10', link: '[[오늘]]', remove: true }
    expect(takeTasks(md, pick(md, '부모', '자식', '메모 있음', '끝'), o).content).toBe('a\r\n- 메모 있음 → [[오늘]]\r\n  메모\r\n')
    expect(takeTasks(md, pick(md, '부모'), o).content).toContain('- 부모 → [[오늘]]\r\n  - [ ] 자식')
  })
  it('본문 끝에 잇는 모양', () => {
    const x = ['- [ ] 가', '- [ ] 나']
    expect(appendItems('', x)).toBe('- [ ] 가\n- [ ] 나')
    expect(appendItems('# 제목\n\n', x)).toBe('# 제목\n\n- [ ] 가\n- [ ] 나\n')
    expect(appendItems('# 제목\r\n', x)).toBe('# 제목\r\n\r\n- [ ] 가\r\n- [ ] 나\r\n')
    expect(appendItems('글\r\n글', x)).toBe('글\r\n글\r\n\r\n- [ ] 가\r\n- [ ] 나')
    expect(appendItems('- [ ] 앞', x)).toBe('- [ ] 앞\n- [ ] 가\n- [ ] 나')
    // 닫지 않은 코드 블록 안에 넣으면 할 일로 읽히지 않는다
    expect(scanTasks(appendItems('```\n코드\n', x))).toHaveLength(2)
  })
})

describe('날짜 없는 할 일과 옮기기(DB)', () => {
  it('휴지통과 보관함을 빼고 최근 기록부터 모으며, 구버전 표에는 넣지 않는다', async () => {
    const c = await openCore()
    const add = (title: string, date: string, content = `- [ ] ${title} 일`): string => c.entries.create({ title, content, entryDate: date }).id
    add('옛', ago(100))
    const b = add('새', ago(1), '- [ ] 날짜 있음 >2099-01-01\r\n- [ ] 새 일\r\n- [x] 끝난 일')
    c.entries.remove([add('버림', ago(1))])
    c.entries.update(add('보관', ago(1)), { isArchived: true })
    expect(c.tasks.undated()).toEqual([{ entryId: b, entryTitle: '새', entryDate: ago(1), line: 1, text: '새 일', dueDate: null, projectId: null }, expect.objectContaining({ text: '옛 일' })])
    expect(c.db.all('SELECT * FROM scheduled_tasks')).toHaveLength(1)

    const t = c.tasks.undated()[0]!
    c.editTask(t, { due: today })
    expect(c.tasks.list({ from: today, to: today }).map((x) => x.text)).toEqual(['새 일'])
    c.editTask({ ...t, dueDate: today }, { due: null })
    c.editTask(t, { done: true })
    expect(c.entries.require(b).content).toBe(`- [ ] 날짜 있음 >2099-01-01\r\n- [x] 새 일 ✅ ${today}\r\n- [x] 끝난 일`)
    expect(() => c.editTask(t, { done: true })).toThrow('찾지 못했습니다')
    c.editTask(t, { done: false })
    expect(c.tasks.undated()).toHaveLength(2)
  })

  const setup = async (mode?: string) => {
    const c = await openCore()
    if (mode) c.settings.setMany({ v5_carry_over: mode })
    const a = c.entries.create({ title: '어제', entryDate: ago(1), content: `앞\r\n- [ ] 날짜 없음\r\n- [ ] 지남 >${ago(1)}\r\n- [ ] 오늘까지 >${today}\r\n- [ ] 나중 >${addDays(today, 3)}\r\n뒤` })
    const b = c.entries.create({ title: '2주 전', entryDate: ago(14), content: '- [ ] 오래된 일\n' })
    c.entries.create({ title: '더 전', entryDate: ago(15), content: '- [ ] 너무 오래된 일' })
    c.entries.update(c.entries.create({ title: '잠금', entryDate: ago(2), content: '- [ ] 잠긴 일' }).id, { isLocked: true })
    const other = c.entries.create({ title: '오늘 회의', entryDate: today, content: '- [ ] 오늘 일' })
    return { c, a, b, other }
  }
  it('최근 14일의 날짜 없는 일과 지난 일만 고르고, 한 번에 옮기고 되돌린다', async () => {
    const { c, a, b } = await setup()
    // 그날 쓴 회의록은 일지가 아니다
    expect(c.tasks.carryList()).toMatchObject({ todayId: null, tasks: [{ text: '날짜 없음' }, { text: '지남' }, { text: '오래된 일' }] })
    const day = c.entries.create({ title: dayTitle(today), entryDate: today, content: `# ${dayTitle(today)}\n\n` })
    const { todayId, tasks } = c.tasks.carryList()
    expect(todayId).toBe(day.id)

    const r = c.carryOver(tasks)
    expect(r.moved).toBe(3)
    expect(c.entries.require(day.id).content).toBe(`# ${dayTitle(today)}\n\n- [ ] 날짜 없음 >${today}\n- [ ] 지남 >${today}\n- [ ] 오래된 일 >${today}\n`)
    expect(c.entries.require(a.id).content).toBe(`앞\r\n- 날짜 없음 → ${link}\r\n- 지남 >${ago(1)} → ${link}\r\n- [ ] 오늘까지 >${today}\r\n- [ ] 나중 >${addDays(today, 3)}\r\n뒤`)
    expect(c.tasks.carryList().tasks).toEqual([])
    expect(c.tasks.list({ to: ago(1) })).toEqual([])
    // 오늘 할 일에 나온다
    expect(c.tasks.list({ from: today, to: today }).map((t) => t.text).sort()).toEqual(['날짜 없음', '오늘까지', '오래된 일', '지남'].sort())
    expect(c.links.forEntry(day.id).backlinks.map((l) => l.entryId).sort()).toEqual([a.id, b.id].sort())

    expect(c.undoCarry(r.undo)).toEqual([])
    for (const e of [a, b, day]) expect(c.entries.require(e.id).content).toBe(e.content)
    expect(c.tasks.list({ to: ago(1) }).map((t) => t.text)).toEqual(['지남'])
  })
  it('그 뒤에 고친 기록은 되돌리지 않고, 그 할 일은 오늘 일지에 남긴다', async () => {
    const { c, a, b } = await setup('remove')
    const other = c.entries.create({ title: today, entryDate: today, content: '- [ ] 오늘 일' })
    const r = c.carryOver(c.tasks.carryList().tasks)
    expect(c.entries.require(b.id).content).toBe('')
    expect(c.entries.require(a.id).content).toBe(`앞\r\n- [ ] 오늘까지 >${today}\r\n- [ ] 나중 >${addDays(today, 3)}\r\n뒤`)
    c.entries.update(b.id, { content: '새로 씀' })
    expect(c.undoCarry(r.undo)).toEqual(['2주 전'])
    expect(c.entries.require(a.id).content).toBe(a.content)
    expect(c.entries.require(other.id).content).toBe(`- [ ] 오늘 일\n- [ ] 오래된 일 >${today}`)
    // 오늘 일지을 고쳤으면 그대로 둔다
    const again = c.carryOver(c.tasks.carryList().tasks)
    c.entries.update(other.id, { content: '고침' })
    expect(c.undoCarry(again.undo)).toEqual([today])
    expect(c.entries.require(other.id).content).toBe('고침')
  })
  it('실패하면 아무것도 바꾸지 않고, 오늘 일지이 없으면 만든다', async () => {
    const { c, a } = await setup()
    const other = c.entries.create({ title: today, entryDate: today })
    const { tasks } = c.tasks.carryList()
    c.entries.update(other.id, { isLocked: true })
    expect(() => c.carryOver(tasks)).toThrow('잠겨')
    c.entries.remove([other.id])
    const gone = tasks.map((t): OpenTask => ({ ...t, text: `${t.text}?` }))
    expect(() => c.carryOver(gone)).toThrow('찾지 못했습니다')
    expect(c.entries.journalId(today)).toBeNull()
    expect(c.entries.require(a.id).content).toBe(a.content)
    c.carryOver([tasks[0]!])
    expect(c.entries.require(c.entries.journalId(today)!)).toMatchObject({ title: dayTitle(today), content: `# ${dayTitle(today)}\n\n- [ ] 날짜 없음 >${today}\n` })
  })
  it('오늘로 가져온 일은 시각·맡긴 사람·반복·하위 항목을 지키고 오늘 날짜만 적는다', async () => {
    const c = await openCore()
    const was = `- [ ] 업체 전화 14:00 >${ago(2)}\r\n- [ ] 자료 받기 @정서연 >${ago(2)}\r\n- [ ] 주간 보고 (매주 금) >${ago(1)}\r\n- [ ] 부모\r\n  - [ ] 자식\r\n  - [ ] 앞으로 >${addDays(today, 3)}`
    const { id } = c.entries.create({ title: '어제', entryDate: ago(1), content: was })
    const { undo } = c.carryOver(scanTasks(was).map((t) => ({ entryId: id, line: t.line, text: t.text, dueDate: t.due })))
    const day = c.entries.journalId(today)!
    expect(c.entries.require(day).content).toBe(`# ${dayTitle(today)}\n\n- [ ] 업체 전화 14:00 >${today}\n- [ ] 자료 받기 @정서연 >${today}\n- [ ] 주간 보고 (매주 금) >${today}\n- [ ] 부모 >${today}\n  - [ ] 자식 >${today}\n  - [ ] 앞으로 >${addDays(today, 3)}\n`)
    // 시각을 적은 일은 오늘 알림에 든다
    expect(c.tasks.timed(today, today).filter((x) => x.entryId === day)).toMatchObject([{ title: '업체 전화', start: new Date(`${today}T14:00`).toISOString() }])
    // 끝내면 다음 반복이 오늘 다음의 금요일로 생긴다
    const repeat = c.tasks.list({ from: today, to: today }).find((t) => t.text.startsWith('주간 보고'))!
    c.editTask({ entryId: day, line: 4, text: repeat.text, dueDate: today }, { done: true })
    const next = c.tasks.list({ from: addDays(today, 1), to: addDays(today, 7) }).find((t) => t.text.startsWith('주간 보고'))!
    expect(new Date(`${next.dueDate}T00:00`).getDay()).toBe(5)
    c.editTask({ entryId: day, line: 5, text: repeat.text, dueDate: today }, { done: false })
    expect(c.undoCarry(undo)).toEqual([])
    expect(c.entries.require(id).content).toBe(was)
    expect(c.entries.require(day).content).toBe(undo.before)
  })
  it('오늘 기록에 날짜 없이 적은 할 일을 센다. 맡긴 일과 끝낸 일, 다른 날의 기록은 빼고 센다', async () => {
    const c = await openCore()
    expect(c.tasks.carryList().undatedToday).toBe(0)
    c.entries.create({ title: '오늘 회의', entryDate: today, content: `- [ ] 가\n- [ ] 나 @정서연\n- [x] 다\n- [ ] 라 >${today}\n- [ ] 마` })
    c.entries.create({ title: '어제', entryDate: ago(1), content: '- [ ] 바' })
    c.entries.create({ title: '내일', entryDate: addDays(today, 1), content: '- [ ] 사' })
    c.entries.update(c.entries.create({ title: '보관', entryDate: today, content: '- [ ] 아' }).id, { isArchived: true })
    expect(c.tasks.carryList()).toMatchObject({ undatedToday: 2, tasks: [{ text: '바' }] })
  })
})

describe('할 일 더하기', () => {
  it('오늘 일지 끝에 더하고, 고치지 않았으면 되돌린다', async () => {
    const core = await openCore()
    const u = core.addTasks([{ text: '  견적서\n보내기 ', due: addDays(today, 1) }, { text: ' ', due: null }])
    const id = core.entries.journalId(today)!
    expect(u.todayId).toBe(id)
    expect(core.entries.get(id)!.content.trimEnd().endsWith(`- [ ] 견적서 보내기 >${addDays(today, 1)}`)).toBe(true)
    expect(core.tasks.list({}).map((t) => t.text)).toEqual(['견적서 보내기'])
    expect(core.undoCarry(u)).toEqual([])
    expect(core.entries.get(id)!.content).toBe(u.before)
    expect(() => core.addTasks([{ text: '  ', due: null }])).toThrow()
  })
  it('그 뒤에 더 적었으면 더한 줄만 뺀다. 여럿을 더한 것은 앞의 것부터도 되돌린다', async () => {
    const core = await openCore()
    const first = core.addTasks([{ text: '첫째', due: today }])
    const second = core.addTasks([{ text: '둘째', due: today }])
    const id = first.todayId
    core.entries.update(id, { content: `${core.entries.get(id)!.content}\n직접 적은 글\n` })
    expect(core.undoCarry(first)).toEqual([])
    expect(core.tasks.list({}).map((t) => t.text)).toEqual(['둘째'])
    expect(core.undoCarry(second)).toEqual([])
    expect(core.tasks.list({})).toEqual([])
    expect(core.entries.get(id)!.content).toContain('직접 적은 글')
  })
  it('더한 줄을 고쳤거나 아래에 하위 항목을 달았으면 그대로 두고 알린다. 같은 글의 예전 줄을 대신 빼지 않는다', async () => {
    const core = await openCore()
    const day = core.entries.journal(today, true)!
    core.entries.update(day.id, { content: '- [ ] 전화\n' })
    const same = core.addTasks([{ text: '전화', due: null }])
    core.entries.update(day.id, { content: '- [ ] 전화\n- [x] 전화\n' })
    expect(core.undoCarry(same)).toHaveLength(1)
    expect(core.entries.get(day.id)!.content).toBe('- [ ] 전화\n- [x] 전화\n')

    const parent = core.addTasks([{ text: '묶음', due: null }])
    const content = `${core.entries.get(day.id)!.content.trimEnd()}\n  - [ ] 아래\n`
    core.entries.update(day.id, { content })
    expect(core.undoCarry(parent)).toHaveLength(1)
    expect(core.entries.get(day.id)!.content).toBe(content)
  })
  it('줄 끝이 CRLF인 일지에서도 그 줄만 뺀다', async () => {
    const core = await openCore()
    const day = core.entries.journal(today, true)!
    core.entries.update(day.id, { content: '- [ ] 하나\r\n' })
    const u = core.addTasks([{ text: '둘', due: null }])
    core.entries.update(day.id, { content: `${core.entries.get(day.id)!.content}끝\r\n` })
    expect(core.undoCarry(u)).toEqual([])
    expect(core.entries.get(day.id)!.content).toBe('- [ ] 하나\r\n끝\r\n')
  })
})

describe('반복 할 일', () => {
  it('끝내면 바로 위에 다음 할 일이 생기고, 되돌리면 사라진다', async () => {
    const c = await openCore()
    const e = c.entries.create({ title: '업무', content: '앞\r\n\t* [ ] 보고 (매일) >' + today + '\r\n\t  - [ ] 자식\r\n끝' })
    const find = () => c.tasks.list({ includeDone: true }).filter((t) => t.entryId === e.id && t.text === '보고 (매일)')
    const id = find()[0]!.id
    c.toggleTask(id, true)
    expect(c.entries.require(e.id).content).toBe(`앞\r\n\t* [ ] 보고 (매일) >${addDays(today, 1)}\r\n\t* [x] 보고 ✅ ${today} (매일) >${today}\r\n\t  - [ ] 자식\r\n끝`)
    expect(find().map((t) => [t.dueDate, t.isDone])).toEqual([[today, true], [addDays(today, 1), false]])
    c.toggleTask(find()[0]!.id, false)
    expect(c.entries.require(e.id).content).toBe(e.content)
  })
  it('날짜가 없어도 다음 날짜를 정하고, 같은 다음 할 일이 있으면 또 만들지 않는다', () => {
    const at = { line: 0, text: '정리 (매일)', dueDate: null }
    const once = editTaskLine('- [ ] 정리 (매일)', at, { done: true })!
    expect(once).toBe(`- [ ] 정리 (매일) >${addDays(today, 1)}\n- [x] 정리 (매일)`)
    expect(editTaskLine(`- [ ] 정리 (매일)\n- [ ] 정리 (매일) >${addDays(today, 1)}`, at, { done: true })).toBe(`- [x] 정리 (매일)\n- [ ] 정리 (매일) >${addDays(today, 1)}`)
  })
})

it('할 일 하나의 시간이나 날짜를 고치면 id가 남는다', async () => {
  const c = await openCore()
  const e = c.entries.create({ title: '일지', content: '- [ ] 전화 10:00 >2026-12-24\n- [ ] 정리 >2026-12-24\n', entryDate: '2026-12-24' })
  const ids = (): Record<string, string> => Object.fromEntries(c.tasks.list({ includeDone: true }).map((t) => [t.text, t.id]))
  const before = ids()
  c.entries.update(e.id, { content: '- [ ] 전화 10:30 >2026-12-25\n- [ ] 정리 >2026-12-24\n' })
  expect(ids()).toEqual({ '전화 10:30': before['전화 10:00'], 정리: before['정리'] })
  c.entries.update(e.id, { content: '- [ ] 새 일 >2026-12-24\n- [ ] 다른 일 >2026-12-24\n' })
  expect(Object.values(ids()).some((id) => Object.values(before).includes(id))).toBe(false)
})
