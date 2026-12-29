/** AI 도구가 머리글에 dotmemo를 적어 넘긴 파일. 안내에 적은 보기를 그대로 열어 본다 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { Core } from '../../../src/main/core'
import { AgentGuide } from '../../../src/main/services/agent-guide'
import { openDocument, readOrder } from '../../../src/main/services/order-file'
import { LEAVE_SCOPE, readLeave } from '../../../src/shared/leave'
import { readSpans, SPAN_SCOPE } from '../../../src/shared/span'
import { openCore, PNG, tempDir } from './helpers'

const NOW = new Date(2026, 11, 29, 9)
const write = (text: string, dir = tempDir(), name = 'a.md'): string => { const p = join(dir, name); writeFileSync(p, text); return p }
const order = (head: string, body = ''): string => `---\n${head}\n---\n${body}`
const said = (p: string): string => readFileSync(`${p}.result.txt`, 'utf8')
const count = (c: Core): number => c.db.get<{ n: number }>('SELECT count(*) n FROM entries WHERE deleted_at IS NULL')!.n
const leave = (c: Core) => readLeave(c.views.list(LEAVE_SCOPE)).days

const EXAMPLES = [...new AgentGuide({ home: '/none', env: {}, place: { platform: 'darwin', app: '/Applications/DotMemo.app' } }).text().matchAll(/^(`{3,})markdown\n([\s\S]*?)^\1$/gm)].map((m) => m[2]!)

describe('안내의 보기', () => {
  it('여섯 가지를 그대로 열면 적은 대로 들어간다', async () => {
    const c = await openCore()
    const opened = []
    for (const text of EXAMPLES) opened.push(await openDocument(c, write(text)))
    expect(opened.map((r) => [r.kind, r.isNew, r.warnings])).toEqual(['note', 'event', 'event', 'journal', 'leave', 'note'].map((k) => [k, true, []]))
    const [note, meeting, trip, journal, , report] = opened.map((r) => (r.id ? c.entries.require(r.id) : null))
    expect(note).toMatchObject({ title: '작업 정리 - 로그인 오류 고침', entryDate: '2026-12-27', startTime: null })
    expect(note!.content.startsWith('## 한 일')).toBe(true)
    expect(note!.tags.map((t) => t.name).sort()).toEqual(['개발', '작업기록'])
    expect(meeting).toMatchObject({ title: '설비 점검 회의', entryDate: '2026-12-30', startTime: '14:00', endTime: '15:30', projectId: note!.projectId })
    expect(readSpans(c.views.list(SPAN_SCOPE))).toMatchObject([{ title: '부산 출장', from: '2027-01-04', to: '2027-01-06' }])
    expect(trip!.content).toBe('- 묵는 곳과 만날 사람\n')
    expect(journal!.entryDate).toBe('2026-12-29')
    expect(journal!.content).toContain('- [ ] 업체 전화 @정서연 14:00-15:00 >2026-12-30\n')
    expect(leave(c).map((d) => [d.date, d.kind, d.memo])).toEqual([['2027-01-11', 'day', '이사'], ['2027-01-12', 'day', '이사']])
    expect(report!.content).toContain('```mermaid\nflowchart LR')
    expect(c.projects.list().map((p) => p.name)).toEqual(['고객 포털'])
  })
  it('같은 파일을 다시 열어도 늘지 않는다', async () => {
    const c = await openCore()
    for (const text of EXAMPLES) await openDocument(c, write(text))
    const before = [count(c), leave(c).length, c.views.list(SPAN_SCOPE).length]
    for (const text of EXAMPLES) {
      const p = write(text)
      expect((await openDocument(c, p)).isNew).toBe(false)
      expect(said(p)).toMatch(/^OK\n/)
    }
    expect([count(c), leave(c).length, c.views.list(SPAN_SCOPE).length]).toEqual(before)
  })
})

describe('AI가 넘긴 파일', () => {
  it('dotmemo가 없는 파일은 전과 같이 기록으로 가져오고 결과 파일을 만들지 않는다', async () => {
    const c = await openCore()
    const p = write(order('title: 휴가\nleave: 연차\ndate: 2027-01-11', '글\n'))
    const r = await openDocument(c, p)
    expect(r).toMatchObject({ isNew: true })
    expect(r.kind).toBeUndefined()
    expect(c.entries.require(r.id).content).toContain('leave: 연차')
    expect([leave(c), existsSync(`${p}.result.txt`)]).toEqual([[], false])
  })
  it('상태, 중요도, 알림, 하루 종일 일정을 넣고 결과를 적는다', async () => {
    const c = await openCore()
    const p = write(order('dotmemo: event\ntitle: 납품\ndate: 2099-01-05\nstatus: 대기\npriority: 높음\nremind: "2099-01-05 08:30"', '- 확인\n'))
    const r = await openDocument(c, p)
    expect(c.entries.require(r.id)).toMatchObject({ status: 'Waiting', priority: 'High', entryDate: '2099-01-05' })
    expect(c.reminders.list()).toMatchObject([{ entryId: r.id, title: '납품', remindAt: new Date(2099, 0, 5, 8, 30).toISOString() }])
    expect(readSpans(c.views.list(SPAN_SCOPE))).toMatchObject([{ from: '2099-01-05', to: '2099-01-05' }])
    expect(said(p)).toMatch(/^OK\n넣었습니다: 일정 ‘납품’ · 2099-01-05 · 알림 있음\n— DotMemo\n$/)
    expect(r.undo).toMatchObject({ views: [expect.any(String)], reminders: [expect.any(String)] })
  })
  it('같은 이름의 회의를 다른 날과 다른 시각에 따로 넣는다', async () => {
    const c = await openCore()
    for (const at of ['date: 2027-01-05\nstart: "10:00"', 'date: 2027-01-12\nstart: "10:00"', 'date: 2027-01-12\nstart: "15:00"'])
      expect((await openDocument(c, write(order(`dotmemo: event\ntitle: 주간 회의\n${at}`)))).isNew).toBe(true)
    expect(count(c)).toBe(3)
  })
  it('시각이나 알림만 다르게 다시 시키면 새로 넣고, 넣지 않은 것을 넣었다고 적지 않는다', async () => {
    const c = await openCore()
    const head = 'dotmemo: event\ntitle: 점검\ndate: 2099-01-05'
    await openDocument(c, write(order(head, '글\n')))
    const p = write(order(`${head}\nuntil: 2099-01-07\nremind: "2099-01-05 08:00"`, '글\n'))
    expect(await openDocument(c, p)).toMatchObject({ isNew: true })
    expect([c.reminders.list().length, readSpans(c.views.list(SPAN_SCOPE)).length]).toEqual([1, 2])
    await openDocument(c, p)
    expect(said(p)).toContain('이미 있어 다시 넣지 않았습니다')
    expect(said(p)).not.toContain('알림')
  })
  it('글과 할 일을 함께 더한 뒤 일지를 고쳤으면 일부만 되돌리지 않고 알린다', async () => {
    const c = await openCore()
    const r = await openDocument(c, write(order('dotmemo: journal\ndate: 2026-12-29', '점검 결과 정상\n- [ ] 보고\n')))
    const later = `${c.entries.require(r.id).content}저녁에 적은 글\n`
    c.entries.update(r.id, { content: later })
    expect(c.undoCarry(r.undo!.carry!)).toHaveLength(1)
    expect(c.entries.require(r.id).content).toBe(later)
  })
  it('일지의 적혀 있던 글을 바꾸지 않고 끝에 더하며, 되돌리면 그 글만 남는다', async () => {
    const c = await openCore()
    const day = c.entries.journal('2026-12-29', true)!
    const mine = '# 오늘\r\n- 아침에 적은 글\r\n'
    c.entries.update(day.id, { content: mine })
    const r = await openDocument(c, write(order('dotmemo: journal\ndate: 2026-12-29', '- [ ] 견적서 >2026-12-31\n')))
    expect(r.id).toBe(day.id)
    expect(c.entries.require(day.id).content.startsWith(mine.trimEnd())).toBe(true)
    expect(c.entries.require(day.id).content).toContain('- [ ] 견적서 >2026-12-31')
    expect(c.undoCarry(r.undo!.carry!)).toEqual([])
    expect(c.entries.require(day.id).content).toBe(mine)
  })
  it('연차에서 주말과 이미 있는 날을 빼고, 반차도 넣는다', async () => {
    const c = await openCore()
    await openDocument(c, write(order('dotmemo: leave\nleave: 오후 반차\ndate: 2027-01-15\nmemo: 병원')))
    const r = await openDocument(c, write(order('dotmemo: leave\ndate: 2027-01-14\nuntil: 2027-01-18')))
    expect(leave(c).map((d) => [d.date, d.kind])).toEqual([['2027-01-14', 'day'], ['2027-01-15', 'pm'], ['2027-01-18', 'day']])
    expect(r.undo!.views).toHaveLength(2)
    const p = write(order('dotmemo: leave\ndate: 2027-01-16'))
    await expect(openDocument(c, p)).rejects.toThrow('쉬는 날')
    expect(said(p)).toMatch(/^ERROR\n/)
  })
  it.each([
    ['dotmemo: 회의\ntitle: 가', 'note, event, journal, leave'], ['dotmemo: event\ntitle: 가', 'date'], ['dotmemo: event\ntitle: 가\ndate: 내일', '내일'], ['dotmemo: event\ntitle: 가\ndate: 2027-02-30', '2027-02-30'],
    ['dotmemo: event\ntitle: 가\ndate: 2027-01-05\nstart: 두시', '두시'], ['dotmemo: event\ntitle: 가\ndate: 2027-01-05\nstart: "15:00"\nend: "14:00"', 'end'], ['dotmemo: event\ntitle: 가\ndate: 2027-01-05\nuntil: 2027-01-04', 'until'],
    ['dotmemo: note\ntitle: 가\nstatus: 아무거나', '아무거나'], ['dotmemo: note\ntitle: 가\nstatus: constructor', 'constructor'], ['dotmemo: note\ntitle: 가\nplace: 3층', 'place'], ['dotmemo: note\ntitle: 가\nremind: "2020-01-01 09:00"', '지났'],
    ['dotmemo: leave\nleave: 병가\ndate: 2027-01-11', '병가'], ['dotmemo: leave\nleave: 오전 반차\ndate: 2027-01-11\nuntil: 2027-01-12', '하루씩'], ['dotmemo: journal\ntitle: 가', 'title'], ['dotmemo: note', 'title']
  ])('틀린 값은 넣지 않고 까닭을 적는다: %s', async (head, why) => {
    const c = await openCore()
    const p = write(order(head, '글\n'))
    await expect(openDocument(c, p)).rejects.toThrow(why)
    expect(said(p)).toContain(why)
    expect([count(c), leave(c)]).toEqual([0, []])
  })
  it('틀린 것이 여럿이면 한 번에 모두 알린다', () => {
    expect(() => readOrder(order('dotmemo: event\nstart: 두시\npriority: 급함'), NOW)).toThrow(/두시.*급함|급함.*두시/)
  })
  it('같은 폴더의 그림을 붙이고, 이미 있는 다른 결과 파일은 덮지 않는다', async () => {
    const c = await openCore()
    const dir = tempDir()
    writeFileSync(join(dir, '구성도.svg'), '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="20" viewBox="0 0 40 20"><rect width="40" height="20" fill="#fff"/></svg>')
    writeFileSync(join(dir, '화면.png'), PNG)
    writeFileSync(join(dir, 'a.md.result.txt'), 'OK\n내 글\n')
    const p = write(order('dotmemo: note\ntitle: 그림', '![구성도](구성도.svg)\n\n![화면](화면.png)\n'), dir)
    const r = await openDocument(c, p)
    expect(c.attachments.list(r.id).map((a) => a.mimeType).sort()).toEqual(['image/png', 'image/svg+xml'])
    expect(readFileSync(join(dir, `${basename(p)}.result.txt`), 'utf8')).toBe('OK\n내 글\n')
  })
})
