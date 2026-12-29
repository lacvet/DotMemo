import { describe, expect, it } from 'vitest'
import { fillTasks } from '../../../src/main/repos/task-lines'
import { decisionsOf } from '../../../src/main/services/stats/decisions'
import { tr } from '../../../src/shared/i18n'
import { MEETING_BODY as BODY } from '../../../src/shared/meeting'
import { scanTasks } from '../../../src/shared/task-scan'
import { addDays, localDate } from '../../../src/shared/text'
import { openCore } from '../services/helpers'

const MEETING_BODY = tr(BODY)

const today = localDate()
const at = (h: number, m: number): Date => { const d = new Date(); d.setHours(h, m, 0, 0); return d }

describe('새 회의', () => {
  it('프로젝트를 이어받아 앱의 틀로 시작하고, 빈 칸은 할 일과 정한 것에 나오지 않는다', async () => {
    const c = await openCore()
    const p = c.projects.create({ name: '패널' })
    const e = c.startMeeting({ projectId: p.id, tags: ['업무'] }, at(23, 40))
    expect(e).toMatchObject({ title: '', content: MEETING_BODY, projectId: p.id, entryDate: today, startTime: '23:30', endTime: '24:00' })
    expect(e.tags.map((t) => t.name)).toEqual(['업무'])
    expect(scanTasks(MEETING_BODY)).toEqual([])
    expect(decisionsOf(MEETING_BODY)).toEqual([])
    expect(c.startMeeting({ entryDate: addDays(today, 3) }, at(9, 0)).entryDate).toBe(addDays(today, 3))
  })
  it('아무것도 쓰지 않은 회의는 다시 연다', async () => {
    const c = await openCore()
    const a = c.startMeeting({}, at(9, 0))
    expect(c.startMeeting({}, at(9, 10)).id).toBe(a.id)
    expect(c.startMeeting({}, at(10, 0)).id).not.toBe(a.id)
    c.entries.update(a.id, { title: '주간 회의' })
    expect(c.startMeeting({}, at(9, 0)).id).not.toBe(a.id)
  })
  it('정한 템플릿으로 채우고, 그 템플릿을 지웠으면 앱의 틀로 시작한다', async () => {
    const c = await openCore()
    const t = c.templates.save({ name: '우리 회의', content: '# {{날짜}} 회의\n' })
    c.settings.setMany({ v5_meeting_template: t.id })
    expect(c.startMeeting({}, at(9, 0)).content).toBe(`# ${today} 회의\n`)
    c.templates.remove(t.id)
    expect(c.startMeeting({}, at(9, 0)).content).toBe(MEETING_BODY)
  })
})

describe('다음 회의', () => {
  const was = `지난 메모\r\n- [ ] 도면 검토 @정서연\r\n- [x] 끝난 일\r\n- [ ] 견적 >${addDays(today, -1)}\r\n- [ ] 나중 >${addDays(today, 5)}\r\n끝 줄`
  const setup = async (mode = 'trace') => {
    const c = await openCore()
    c.settings.setMany({ v5_carry_over: mode })
    const p = c.projects.create({ name: '패널' })
    const old = c.entries.create({ title: `주간 회의 ${addDays(today, -7)}`, entryDate: addDays(today, -7), startTime: '14:00', endTime: '15:30', projectId: p.id, tags: ['회의'], content: was })
    const refs = scanTasks(was).filter((t) => !t.done).map((t) => ({ entryId: old.id, line: t.line, text: t.text, dueDate: t.due }))
    return { c, old, refs }
  }
  it('같은 프로젝트와 태그, 길이로 만들고 지난 회의를 링크한다', async () => {
    const { c, old } = await setup()
    const e = c.startMeeting({ from: old.id }, at(10, 5))
    expect(e).toMatchObject({ title: `주간 회의 ${today}`, projectId: old.projectId, entryDate: today, startTime: '10:00', endTime: '11:30', content: `지난 회의: [[${old.title}]]\n\n${MEETING_BODY}` })
    expect(e.tags.map((t) => t.name)).toEqual(['회의'])
    expect(c.links.forEntry(old.id).backlinks.map((l) => l.entryId)).toEqual([e.id])
    // 같은 날 또 이어 쓰면 제목이 겹치지 않는다
    expect(c.startMeeting({ from: e.id }, at(16, 0)).title).toBe(`주간 회의 ${today} (2)`)
    expect(c.entries.require(old.id).content).toBe(was)
  })
  it.each(['trace', 'remove'])('고른 할 일만 새 회의로 옮기고, 되돌리면 두 기록이 처음과 같다: %s', async (mode) => {
    const { c, old, refs } = await setup(mode)
    const e = c.startMeeting({ from: old.id }, at(10, 0))
    const { moved, undo } = c.carryOver([refs[0]!, refs[1]!], e.id)
    expect(moved).toBe(2)
    expect(c.entries.require(e.id).content).toBe(e.content.replace('- [ ] \n', '- [ ] 도면 검토 @정서연\n- [ ] 견적\n'))
    const link = `[[${e.title}]]`
    expect(c.entries.require(old.id).content).toBe(mode === 'trace'
      ? was.replace('- [ ] 도면 검토 @정서연', `- 도면 검토 @정서연 → ${link}`).replace(`- [ ] 견적 >${addDays(today, -1)}`, `- 견적 >${addDays(today, -1)} → ${link}`)
      : was.replace('- [ ] 도면 검토 @정서연\r\n', '').replace(`- [ ] 견적 >${addDays(today, -1)}\r\n`, ''))
    expect(c.entries.journalId(today)).toBeNull()
    expect(c.undoCarry(undo)).toEqual([])
    expect(c.entries.require(old.id).content).toBe(was)
    expect(c.entries.require(e.id).content).toBe(e.content)
  })
  it('지난 회의가 잠겨 있으면 본문을 고치지 않는다', async () => {
    const { c, old, refs } = await setup()
    c.entries.update(old.id, { isLocked: true })
    const e = c.startMeeting({ from: old.id }, at(10, 0))
    expect(() => c.carryOver(refs, e.id)).toThrow()
    expect(c.entries.require(old.id).content).toBe(was)
    expect(c.entries.require(e.id).content).toBe(e.content)
  })
})

describe("'할 일' 제목 아래에 넣기", () => {
  it.each([
    ['빈 칸을 채운다', '## 할 일\n\n- [ ] \n\n## 메모\n글\n', '## 할 일\n\n- [ ] 가\n- [ ] 나\n\n## 메모\n글\n'],
    ['있던 목록에 잇는다', '## 할 일\n- [ ] 전\n\n## 메모\n', '## 할 일\n- [ ] 전\n- [ ] 가\n- [ ] 나\n\n## 메모\n'],
    ['표 뒤에는 한 줄 띄운다', '## Action Item\n| 가 |\n|---|\n', '## Action Item\n| 가 |\n|---|\n\n- [ ] 가\n- [ ] 나\n'],
    ['줄바꿈을 따른다', '## 할 일\r\n- [ ] \r\n끝', '## 할 일\r\n- [ ] 가\r\n- [ ] 나\r\n끝'],
    ['다른 곳의 빈 칸은 두고 끝에 잇는다', '- [ ] \n\n글', '- [ ] \n\n글\n\n- [ ] 가\n- [ ] 나'],
    ['코드 안의 제목은 제목이 아니다', '```\n## 할 일\n```\n', '```\n## 할 일\n```\n\n- [ ] 가\n- [ ] 나\n']
  ])('%s', (_name, body, want) => {
    expect(fillTasks(body, ['- [ ] 가', '- [ ] 나'])).toBe(want)
  })
})
