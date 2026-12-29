import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { projectMarks, shareMarks } from '../../../src/shared/project-line'
import type { Shift } from '../../../src/shared/repeat'
import { putDone, readDone } from '../../../src/shared/task-done'
import { nextDue } from '../../../src/shared/task-repeat'
import { placeMarks, taskParts, type TaskParts, withPerson, withProject, withShift, withTime } from '../../../src/shared/task-time'
import { PUBLIC_DAYS } from '../../../src/shared/workdays'
import { PROJECTS } from './project-names'
import * as old from './v528/task-done'
import * as older from './v528/task-time'

const marks = projectMarks(PROJECTS)
const MARK = '#프레스_교체'
// 앱에서는 저장소와 화면이 지금의 프로젝트를 나눠 준다
let release = (): void => {}
beforeAll(() => { release = shareMarks(() => marks) })
afterAll(() => release())

const NAMES = ['업체 전화', `${MARK} 업체 전화`, `업체 전화 ${MARK}`, `업체 ${MARK} 전화`, `업체 전화 ${MARK} #긴급`, '업체 전화 #3라인_설비/점검.', '업체 전화 #회의']
const PEOPLE = [null, '정서연', 'kim.sj', '김_대리']
const TIMES: ([number, number | null] | null)[] = [null, [840, null], [540, 630], [1380, 1440]]
const RULES = [null, '매일', '매주 금', '2주마다', '매달 말일']
const SHIFTS_: (Shift | null)[] = [null, 'before', 'skip']

/** 5.28.0과 5.29.0이 같은 글에서 같은 것을 읽는다. 다른 것은 화면의 이름뿐이다 */
function same(text: string): TaskParts {
  const a = older.taskParts(old.readDone(text).text)
  const bare = readDone(text).text
  const b = taskParts(bare)
  const pick = (p: older.TaskParts | TaskParts): unknown[] => [p.head, p.person, p.start, p.end, p.rule, p.shift]
  expect(pick(b), text).toEqual(pick(a))
  expect(readDone(text), text).toEqual(old.readDone(text))
  return b
}

describe('앱이 적은 글은 5.28.0이 똑같이 읽는다', () => {
  it('사람, 시간, 반복, 쉬는 날, 끝낸 날, 프로젝트를 여러 순서로 넣고 뺀다', () => {
    let n = 0
    for (const name of NAMES)
      for (const person of PEOPLE)
        for (const time of TIMES)
          for (const rule of RULES) {
            let text = rule ? `${name} (${rule})` : name
            if (person) text = withPerson(text, person)
            if (time) text = withTime(text, ...time)
            const shift = SHIFTS_[n++ % SHIFTS_.length]!
            if (rule && shift) text = withShift(text, shift)
            const done = putDone(text, '2026-12-27')
            const p = same(text)
            expect([p.person, p.start, p.end, p.rule], text).toEqual([person, time?.[0] ?? null, time?.[1] ?? null, rule])
            expect(same(done).head).toBe(p.head)
            expect(readDone(done)).toEqual({ text, on: '2026-12-27' })
            expect(putDone(done, null)).toBe(text)
            for (const other of [withProject(text, 'line3', marks), withProject(done, 'line3', marks), withProject(text, null, marks)]) same(other)
            const set = same(withProject(text, 'line3', marks))
            expect([set.person, set.start, set.end, set.rule, set.shift, set.project], text).toEqual([p.person, p.start, p.end, p.rule, p.shift, 'line3'])
          }
  })
  it('표시 말고는 읽는 결과가 바뀌지 않는다', () => {
    for (const text of ['업체 전화 @정서연 14:00 (매주 금)', '전화 @김 #회의', '14:00 #회의', '보고 (매주 금) #회의', '메일 a@b.co', '`#프레스_교체` @김 `x`', '전화 #2027 @김']) same(text)
  })
})

describe('사용자가 표시를 뒤에 적은 줄', () => {
  const parts = (text: string): unknown[] => { const p = taskParts(text, marks); return [p.name, p.person, p.start, p.rule, p.project, p.head] }
  it('표시 앞의 사람, 시간, 반복 규칙도 읽는다', () => {
    expect(parts(`업체 전화 @정서연 14:00 ${MARK}`)).toEqual(['업체 전화', '정서연', 840, null, 'press', `업체 전화 ${MARK}`])
    expect(parts(`업체 전화 ${MARK} #긴급`)).toEqual(['업체 전화 #긴급', null, null, null, 'press', `업체 전화 ${MARK} #긴급`])
    expect(parts(`전화 @김 #긴급 ${MARK}`)).toEqual(['전화 #긴급', '김', null, null, 'press', `전화 #긴급 ${MARK}`])
    expect(parts(`보고 @김 ${MARK} (매주 금)`)).toEqual(['보고', '김', null, '매주 금', 'press', `보고 ${MARK}`])
    expect(parts(`보고 (매주 금) ${MARK}`)).toEqual(['보고', null, null, '매주 금', 'press', `보고 ${MARK}`])
    expect(parts(`보고 (쉬는 날 빼고) ${MARK} @김 (매일)`)).toEqual(['보고', '김', null, '매일', 'press', `보고 ${MARK} (쉬는 날 빼고)`])
    expect(taskParts(`보고 (쉬는 날 빼고) ${MARK} @김 (매일)`, marks).shift).toBe('skip')
  })
  it('앱이 그 줄을 다시 적을 때는 표시를 이름 바로 뒤로 옮긴다', () => {
    const line = `업체 전화 @정서연 14:00 ${MARK}`
    expect(placeMarks(line, marks)).toBe(`업체 전화 ${MARK} @정서연 14:00`)
    expect(placeMarks(`${line}\\`, marks)).toBe(`업체 전화 ${MARK} @정서연 14:00\\`)
    expect(placeMarks(`업체 전화 @정서연 #회의`, marks)).toBe('업체 전화 @정서연 #회의')
    expect(withPerson(line, '박_과장')).toBe(`업체 전화 ${MARK} @박_과장 14:00`)
    expect(withTime(line, null)).toBe(`업체 전화 ${MARK} @정서연`)
    for (const text of [withPerson(line, '박'), withTime(line, 600), putDone(line, '2026-12-27')]) same(text)
    expect(older.taskParts(old.readDone(putDone(line, '2026-12-27')).text).person).toBe('정서연')
  })
  it('끝낸 날 뒤에 적은 표시도 읽고, 반복을 이어 간다', () => {
    expect(readDone(`전화 ✅ 2026-12-27 ${MARK}`)).toEqual({ text: `전화 ${MARK}`, on: '2026-12-27' })
    expect(putDone(`전화 ✅ 2026-12-20 ${MARK}`, '2026-12-27')).toBe(`전화 ${MARK} ✅ 2026-12-27`)
    expect(nextDue(`보고 (매일) ${MARK}`, '2026-12-27', PUBLIC_DAYS, '2026-12-27')).toBe('2026-12-28')
  })
})

describe('프로젝트를 정하고 바꾸고 뺀다', () => {
  it('이름 바로 뒤, 쉬는 날 표시와 끝낸 날과 사람 앞에 적는다', () => {
    expect(withProject('보고 (쉬는 날 빼고) @김 14:00 (매일)', 'press', marks)).toBe(`보고 ${MARK} (쉬는 날 빼고) @김 14:00 (매일)`)
    expect(withProject('전화 ✅ 2026-12-27 @김', 'press', marks)).toBe(`전화 ${MARK} ✅ 2026-12-27 @김`)
    expect(withProject(`전화 ${MARK} @김`, 'check4', marks)).toBe('전화 #4라인/점검 @김')
    expect(withProject(`#3라인_설비 전화 ${MARK} #긴급 @김`, null, marks)).toBe('전화 #긴급 @김')
    expect(withProject('전화 `#프레스_교체` @김', null, marks)).toBe('전화 `#프레스_교체` @김')
    // 적을 수 없는 이름은 글을 그대로 둔다
    expect(withProject('전화', 'y2028', marks)).toBe('전화')
  })
})
