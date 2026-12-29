import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { projectMarks, shareMarks } from '../../../src/shared/project-line'
import { parseQuickTask, readQuickTask } from '../../../src/shared/quick-task'
import { headEnd } from '../../../src/shared/task-time'
import { PROJECTS } from './project-names'

const marks = projectMarks(PROJECTS)
const MARK = '#프레스_교체'
let release = (): void => {}
beforeAll(() => { release = shareMarks(() => marks) })
afterAll(() => release())
const TODAY = '2026-12-27'
const read = (s: string): unknown[] => { const r = parseQuickTask(s, TODAY); return [r.text, r.due] }

describe('한 줄로 적은 할 일의 프로젝트', () => {
  it('표시가 앞이나 끝에 있어도 날짜와 시간을 읽고, 표시는 이름 바로 뒤에 둔다', () => {
    expect(read(`${MARK} 내일 14시 A사 전화`)).toEqual([`${MARK} A사 전화 14:00`, '2026-12-28'])
    expect(read(`A사 전화 내일 ${MARK}`)).toEqual([`A사 전화 ${MARK}`, '2026-12-28'])
    expect(read(`내일 14시 A사 전화 ${MARK}`)).toEqual([`A사 전화 ${MARK} 14:00`, '2026-12-28'])
    expect(read(`A사 전화 @정서연 내일 14시 ${MARK}`)).toEqual([`A사 전화 ${MARK} @정서연 14:00`, '2026-12-28'])
    expect(read(`A사 전화 ${MARK} 내일`)).toEqual([`A사 전화 ${MARK}`, '2026-12-28'])
    expect(read(`매주 월요일 주간 회의 ${MARK}`)).toEqual([`주간 회의 ${MARK} (매주 월)`, '2026-12-28'])
  })
  it('읽은 말이 없거나 모르는 이름이면 적은 글 그대로다', () => {
    expect(read(`A사 전화 ${MARK}`)).toEqual([`A사 전화 ${MARK}`, null])
    expect(read('필터 갈기 내일 #점검')).toEqual(['필터 갈기 내일 #점검', null])
    expect(read('내일 필터 갈기 #점검')).toEqual(['필터 갈기 #점검', '2026-12-28'])
  })
  it('편집기에서 쓰는 남길 자리와 붙일 글', () => {
    const input = `A사 전화 내일 14시 ${MARK}`
    const r = readQuickTask(input, TODAY)
    expect([r.text, r.tail, r.due, r.keep.map((i) => input[i]).join('')]).toEqual([`A사 전화 ${MARK} 14:00`, ` ${MARK} 14:00`, '2026-12-28', 'A사 전화'])
    const lead = readQuickTask(`${MARK} 내일 업체 전화`, TODAY)
    expect([lead.text, lead.tail, lead.keep.map((i) => `${MARK} 내일 업체 전화`[i]).join('')]).toEqual([`${MARK} 업체 전화`, '', `${MARK} 업체 전화`])
  })
})

describe('쉬는 날 표시를 끼울 자리', () => {
  it('표시를 뒤에 적은 줄은 이름의 끝이다', () => {
    const at = (text: string): string => text.slice(0, headEnd(text))
    expect(at(`업체 전화 ${MARK} @김 (매주 금)`)).toBe(`업체 전화 ${MARK}`)
    expect(at(`업체 전화 @김 ${MARK} (매주 금)`)).toBe('업체 전화')
    expect(at(`업체 전화 #긴급 @김 14:00 ${MARK} (매주 금)`)).toBe('업체 전화 #긴급')
    expect(at('업체 전화 (매주 금)')).toBe('업체 전화')
  })
})
