/** AI 도구가 이미 있는 기록을 찾고 고치는 일 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { Core } from '../../../src/main/core'
import { baseOf, undoEdit } from '../../../src/main/services/order-edit'
import { openDocument } from '../../../src/main/services/order-file'
import { AGENT_EDIT } from '../../../src/shared/agent-guide'
import { readSpans, SPAN_SCOPE } from '../../../src/shared/span'
import type { OpenedFile } from '../../../src/shared/types'
import { openCore, PNG, tempDir } from './helpers'

const allowed = async (): Promise<Core> => { const c = await openCore(); c.settings.setMany({ [AGENT_EDIT]: 'true' }); return c }
interface Ran { r: OpenedFile | null; text: string; error: string }
let n = 0
/** 파일을 만들어 열고 결과 파일까지 읽는다 */
async function run(c: Core, head: string, body = '', dir = tempDir(), noAi?: () => string | null): Promise<Ran> {
  const p = join(dir, `order-${n++}.md`)
  writeFileSync(p, `---\n${head}\n---\n${body}`)
  let error = ''
  const r = await openDocument(c, p, noAi).catch((e: unknown) => { error = (e as Error).message; return null })
  return { r, error, text: readFileSync(`${p}.result.txt`, 'utf8') }
}
const value = (text: string, key: string): string => new RegExp(`^${key}: (.*)$`, 'm').exec(text)?.[1] ?? ''
const bodyIn = (text: string): string => /\n=== body ===\n([\s\S]*)\n— DotMemo\n$/.exec(text)![1]!
const count = (c: Core): number => c.db.get<{ n: number }>('SELECT count(*) n FROM entries WHERE deleted_at IS NULL')!.n

describe('허락', () => {
  it('허락하기 전에는 찾지도 고치지도 않고, 물어보라고 알린다. 허락하면 같은 파일이 결과로 바뀐다', async () => {
    const c = await openCore()
    const e = c.entries.create({ title: '점검 보고', content: '비밀 본문\n' })
    const dir = tempDir()
    for (const head of ['dotmemo: find\ntitle: 점검 보고', `dotmemo: edit\nid: ${e.id}\ntitle: 바뀜`]) {
      const { r, text } = await run(c, head, '', dir)
      expect(r).toMatchObject({ id: '', isNew: false, ask: true })
      expect(text).toMatch(/^ERROR\n[\s\S]*허락/)
      expect(text).not.toContain('비밀')
    }
    expect(c.entries.require(e.id).title).toBe('점검 보고')
    const p = join(dir, 'again.md')
    writeFileSync(p, '---\ndotmemo: find\ntitle: 점검 보고\n---\n')
    await openDocument(c, p)
    c.settings.setMany({ [AGENT_EDIT]: 'true' })
    await openDocument(c, p)
    expect(readFileSync(`${p}.result.txt`, 'utf8')).toMatch(/^OK\n[\s\S]*비밀 본문/)
  })
  it('회사 정책이 AI를 껐으면 허락했어도 하지 않는다', async () => {
    const c = await allowed()
    c.entries.create({ title: '점검 보고', content: '비밀 본문\n' })
    const { error, text } = await run(c, 'dotmemo: find\ntitle: 점검', '', undefined, () => '회사 정책으로 AI를 쓸 수 없습니다.')
    expect(error).toContain('회사 정책')
    expect(text).toMatch(/^ERROR\n회사 정책/)
  })
})

describe('찾기', () => {
  it('제목의 일부나 날짜로 찾아 하나면 본문과 지문까지, 여럿이면 제목과 날짜만 준다', async () => {
    const c = await allowed()
    const project = c.projects.create({ name: '설비' }).id
    const a = c.entries.create({ title: '주간 회의', content: '- 첫째\n', entryDate: '2026-12-21' })
    const b = c.entries.create({ title: '주간 회의', content: '- 둘째 ![그림](attachments/a.png)\n', entryDate: '2026-12-28', startTime: '14:00', endTime: '15:00', tags: ['회의'], projectId: project })
    const both = await run(c, 'dotmemo: find\ntitle: 주간')
    expect(both.text).toContain(`- id: ${a.id} · 2026-12-21 · 주간 회의`)
    expect(both.text).toContain(`- id: ${b.id} · 2026-12-28 14:00 · 주간 회의 · 설비`)
    expect(both.text).not.toContain('첫째')
    const one = await run(c, 'dotmemo: find\ntitle: 주간 회의\ndate: 2026-12-28')
    expect(['id', 'base', 'title', 'date', 'start', 'end', 'project', 'tags', 'status'].map((k) => value(one.text, k)))
      .toEqual([b.id, baseOf(b.content), '주간 회의', '2026-12-28', '"14:00"', '"15:00"', '설비', '[회의]', '진행'])
    expect(bodyIn(one.text)).toBe(b.content)
    // 앱의 알림에는 본문이 없다
    expect(one.r).toMatchObject({ id: '', isNew: false, kind: 'find', said: 'AI 도구가 ‘주간 회의’ 기록을 읽었습니다.' })
    expect(value((await run(c, `dotmemo: find\nid: ${a.id}`)).text, 'id')).toBe(a.id)
    expect(value((await run(c, 'dotmemo: find\ntext: 둘째')).text, 'id')).toBe(b.id)
    expect(value((await run(c, 'dotmemo: find\nsince: 2026-12-20\nuntil: 2026-12-22')).text, 'id')).toBe(a.id)
  })
  it('제목이 꼭 같은 것이 하나면 그것을 주고, 비슷한 것이 더 있다고 알린다. 날짜로 적은 제목은 그날의 일지다', async () => {
    const c = await allowed()
    const e = c.entries.create({ title: '점검', content: 'ㄱ\n' })
    c.entries.create({ title: '점검 준비', content: 'ㄴ\n' })
    const r = await run(c, 'dotmemo: find\ntitle: 점검')
    expect([value(r.text, 'id'), r.text.includes('1건 더')]).toEqual([e.id, true])
    const day = c.entries.journal('2026-12-27', true)!
    const j = await run(c, 'dotmemo: find\ntitle: 2026-12-27')
    expect([value(j.text, 'id'), j.text.includes('그날의 일지')]).toEqual([day.id, true])
  })
  it('보내지 않을 태그가 붙은 기록과 휴지통의 기록은 제목도 알리지 않는다', async () => {
    const c = await allowed()
    c.settings.setMany({ v5_ai_skip_tags: '비공개' })
    const e = c.entries.create({ title: '인사 평가', content: '비밀\n', tags: ['비공개/인사'] })
    const t = c.entries.create({ title: '인사 옛것', content: '지움\n' })
    c.entries.remove([t.id])
    for (const head of ['title: 인사', `id: ${e.id}`, `id: ${t.id}`, `date: ${e.entryDate}`]) {
      const r = await run(c, `dotmemo: find\n${head}`)
      expect(r.text).toMatch(/^ERROR\n조건에 맞는 기록이 없습니다/)
      expect(r.text).not.toContain('평가')
    }
    for (const id of [e.id, t.id]) expect((await run(c, `dotmemo: edit\nid: ${id}\ntitle: 바뀜`)).error).toContain('id에 맞는 기록이 없습니다')
  })
  it('찾을 것을 적지 않으면 모두 주지 않고 까닭을 알린다', async () => {
    const c = await allowed()
    c.entries.create({ title: '가', content: '' })
    expect((await run(c, 'dotmemo: find')).error).toContain('찾을 제목')
  })
})

describe('고치기', () => {
  it('본문을 통째로 바꾸고 앞의 글은 버전 기록에 남긴다. 적지 않은 값은 그대로다', async () => {
    const c = await allowed()
    const e = c.entries.create({ title: '점검 보고', content: '앞의 글\n', entryDate: '2026-12-28', tags: ['보고'], priority: 'High' })
    const { r, text } = await run(c, `dotmemo: edit\nid: ${e.id}\nbase: ${baseOf(e.content)}\nput: replace`, '\n| 가 | 나 |\n|---|---|\n| 1 | 2 |\n')
    const now = c.entries.require(e.id)
    expect(now).toMatchObject({ title: '점검 보고', entryDate: '2026-12-28', priority: 'High', content: '| 가 | 나 |\n|---|---|\n| 1 | 2 |\n' })
    expect(now.tags.map((t) => t.name)).toEqual(['보고'])
    expect(c.snapshots.list(e.id).map((s) => s.content)).toContain('앞의 글\n')
    expect(text).toMatch(/^OK\n고쳤습니다: ‘점검 보고’ · 2026-12-28 · 본문 5자 → 30자/)
    expect(value(text, 'base')).toBe(baseOf(now.content))
    expect(count(c)).toBe(1)
    expect(undoEdit(c, r!.undo!.edit!)).toBe(true)
    expect(c.entries.require(e.id).content).toBe('앞의 글\n')
  })
  it('찾은 뒤에 바뀌었거나 base가 없으면 본문을 바꾸지 않는다', async () => {
    const c = await allowed()
    const e = c.entries.create({ title: '점검 보고', content: '앞의 글\n' })
    c.entries.update(e.id, { content: '사용자가 그사이 고친 글\n' })
    for (const base of [`base: ${baseOf(e.content)}\n`, '']) {
      const r = await run(c, `dotmemo: edit\nid: ${e.id}\n${base}put: replace`, '새 글\n')
      expect(r.error).toContain('dotmemo: find로 다시 읽고')
      expect(r.text).toMatch(/^ERROR\n/)
    }
    expect(c.entries.require(e.id).content).toBe('사용자가 그사이 고친 글\n')
  })
  it('본문만 적고 put을 빼거나, put만 적고 본문을 빼면 아무것도 바꾸지 않는다', async () => {
    const c = await allowed()
    const e = c.entries.create({ title: '점검 보고', content: '앞의 글\n' })
    expect((await run(c, `dotmemo: edit\nid: ${e.id}\nbase: ${baseOf(e.content)}`, '일부만\n')).error).toContain('put에 replace')
    expect((await run(c, `dotmemo: edit\nid: ${e.id}\nbase: ${baseOf(e.content)}\nput: replace\ntitle: 바뀜`)).error).toContain('본문이 없습니다')
    expect(c.entries.require(e.id)).toMatchObject({ title: '점검 보고', content: '앞의 글\n' })
  })
  it('끝에 더하면 앞의 글은 한 글자도 바뀌지 않는다', async () => {
    const c = await allowed()
    const old = '첫 줄  \r\n- [ ] 할 일 >2026-12-30\r\n'
    const e = c.entries.create({ title: '회의', content: old })
    await run(c, `dotmemo: edit\nid: ${e.id}\nput: append`, '## 정한 것\n- 배포는 월요일\n')
    const now = c.entries.require(e.id).content
    expect(now.startsWith(old.trimEnd())).toBe(true)
    expect(now).toMatch(/## 정한 것\r\n- 배포는 월요일\r\n$/)
    expect(now).not.toMatch(/[^\r]\n/)
  })
  it('제목, 날짜, 시각, 프로젝트, 태그를 바꾸고 되돌린다', async () => {
    const c = await allowed()
    const e = c.entries.create({ title: '회의', content: '글\n', entryDate: '2026-12-28', startTime: '14:00', endTime: '15:00', tags: ['가'] })
    const { r } = await run(c, `dotmemo: edit\nid: ${e.id}\ntitle: 설비 회의\ndate: 2026-12-30\nstart: "16:00"\nend: "17:00"\nproject: 설비\ntags: [나, 가]\nstatus: 완료\npriority: 긴급`)
    const after = c.entries.require(e.id)
    expect(after).toMatchObject({ title: '설비 회의', entryDate: '2026-12-30', startTime: '16:00', endTime: '17:00', status: 'Done', priority: 'Critical', content: '글\n' })
    expect(after.projectId).toBe(c.projects.list()[0]!.id)
    expect(after.tags.map((t) => t.name).sort()).toEqual(['가', '나'])
    expect(undoEdit(c, r!.undo!.edit!)).toBe(true)
    const back = c.entries.require(e.id)
    expect(back).toMatchObject({ title: '회의', entryDate: '2026-12-28', startTime: '14:00', endTime: '15:00', projectId: null, status: 'Active', priority: 'Normal' })
    expect(back.tags.map((t) => t.name)).toEqual(['가'])
    await run(c, `dotmemo: edit\nid: ${e.id}\nstart: 없음`)
    expect(c.entries.require(e.id)).toMatchObject({ startTime: null, endTime: null })
  })
  it('되돌리기 전에 사용자가 더 고쳤으면 되돌리지 않는다', async () => {
    const c = await allowed()
    const e = c.entries.create({ title: '회의', content: '글\n' })
    const { r } = await run(c, `dotmemo: edit\nid: ${e.id}\nput: append`, '더한 글\n')
    c.entries.update(e.id, { content: `${c.entries.require(e.id).content}사용자의 글\n` })
    expect(undoEdit(c, r!.undo!.edit!)).toBe(false)
    expect(c.entries.require(e.id).content).toContain('사용자의 글')
  })
  it('여러 날 일정은 달력의 띠도 함께 옮기고, 되돌리면 띠도 돌아온다', async () => {
    const c = await allowed()
    await run(c, 'dotmemo: event\ntitle: 부산 출장\ndate: 2027-01-04\nuntil: 2027-01-06')
    const e = c.entries.list({ text: '부산' })[0]!
    expect(value((await run(c, 'dotmemo: find\ntitle: 부산')).text, 'until')).toBe('2027-01-06')
    const { r } = await run(c, `dotmemo: edit\nid: ${e.id}\ntitle: 대구 출장\ndate: 2027-01-11`)
    const spans = (): unknown[] => readSpans(c.views.list(SPAN_SCOPE)).map((s) => [s.title, s.from, s.to])
    expect(spans()).toEqual([['대구 출장', '2027-01-11', '2027-01-13']])
    expect(undoEdit(c, r!.undo!.edit!)).toBe(true)
    expect(spans()).toEqual([['부산 출장', '2027-01-04', '2027-01-06']])
    await run(c, `dotmemo: edit\nid: ${e.id}\nuntil: 2027-01-08`)
    expect(spans()).toEqual([['부산 출장', '2027-01-04', '2027-01-08']])
  })
  it('편집을 막은 기록과 일지의 날짜는 고치지 않는다. 일지의 본문은 고친다', async () => {
    const c = await allowed()
    const e = c.entries.create({ title: '확정본', content: '글\n' })
    c.entries.update(e.id, { isLocked: true })
    expect((await run(c, `dotmemo: edit\nid: ${e.id}\nput: append`, '더\n')).error).toContain('편집을 막아')
    const day = c.entries.journal('2026-12-27', true)!
    expect((await run(c, `dotmemo: edit\nid: ${day.id}\ndate: 2026-12-28`)).error).toContain('그날의 일지')
    await run(c, `dotmemo: edit\nid: ${day.id}\nput: append`, '- [ ] 견적서 >2026-12-31\n')
    expect(c.entries.require(day.id).content).toContain('- [ ] 견적서 >2026-12-31\n')
  })
  it('새 그림은 붙이고 있던 그림의 주소는 그대로 둔다. 빠진 그림은 알린다. 되돌리면 새 그림도 뺀다', async () => {
    const c = await allowed()
    const dir = tempDir()
    writeFileSync(join(dir, '새.png'), PNG)
    const e = c.entries.create({ title: '그림 글', content: '' })
    const [a] = await c.attachments.addFiles(e.id, [join(dir, '새.png')])
    const old = `![있던 것](${a!.ref})\n`
    c.entries.update(e.id, { content: old })
    const { r, text } = await run(c, `dotmemo: edit\nid: ${e.id}\nbase: ${baseOf(old)}\nput: replace`, `${old}\n![새것](새.png)\n`, dir)
    expect(text).toMatch(/^OK\n/)
    expect(text).not.toContain('찾지 못했습니다')
    expect(c.attachments.list(e.id)).toHaveLength(2)
    const now = c.entries.require(e.id).content
    expect(now).toContain(old)
    expect(now).not.toContain('](새.png)')
    expect(undoEdit(c, r!.undo!.edit!)).toBe(true)
    expect(c.attachments.list(e.id).map((x) => x.id)).toEqual([a!.id])
    expect((await run(c, `dotmemo: edit\nid: ${e.id}\nbase: ${baseOf(old)}\nput: replace`, '그림이 없는 글\n')).text).toContain('1개가 빠졌습니다')
  })
  it('같은 값이면 고치지 않고, 모르는 항목이나 틀린 값이 있으면 아무것도 바꾸지 않는다', async () => {
    const c = await allowed()
    const e = c.entries.create({ title: '회의', content: '글\n', entryDate: '2026-12-28' })
    const same = await run(c, `dotmemo: edit\nid: ${e.id}\ntitle: 회의\ndate: 2026-12-28`)
    expect([same.r!.isNew, same.text.startsWith('OK\n이미 그대로')]).toEqual([false, true])
    for (const bad of ['date: 내일', 'delete: true', 'start: "25:00"', 'put: remove']) expect((await run(c, `dotmemo: edit\nid: ${e.id}\ntitle: 바뀜\n${bad}`)).text).toMatch(/^ERROR\n/)
    expect(c.entries.require(e.id)).toMatchObject({ title: '회의', entryDate: '2026-12-28' })
    expect(c.snapshots.list(e.id)).toHaveLength(0)
  })
})

describe('검토에서 찾은 것', () => {
  /** 파일을 붙이는 동안 사용자가 하는 일을 끼워 넣는다 */
  const during = (c: Core, act: () => void): void => {
    const real = c.attachments.addFiles.bind(c.attachments)
    c.attachments.addFiles = async (...a) => { const r = await real(...a); act(); return r }
  }
  const withPicture = (): string => { const dir = tempDir(); writeFileSync(join(dir, 'a.png'), PNG); return dir }
  const spans = (c: Core): unknown[] => readSpans(c.views.list(SPAN_SCOPE)).map((s) => [s.title, s.from, s.to, s.memo])
  const band = (c: Core, name: string, from: string, to: string) => c.views.save({ name, scope: SPAN_SCOPE, type: 'list', config: { span: { from, to, color: '#3B82F6' } } })

  it('AI가 파일을 붙이는 동안 사용자가 붙인 그림은 실패해도, 되돌려도 남는다', async () => {
    for (const typed of [true, false]) {
      const c = await allowed()
      const e = c.entries.create({ title: '회의', content: '글\n' })
      let mine = ''
      during(c, () => {
        mine = c.attachments.addBytes(e.id, PNG, '내것.png', 'image/png').id
        if (typed) c.entries.update(e.id, { content: '글\n사용자의 글\n' })
      })
      const { r, error } = await run(c, `dotmemo: edit\nid: ${e.id}\nput: append`, '![](a.png)\n', withPicture())
      if (typed) expect(error).toContain('찾은 뒤에 기록이 바뀌었거나')
      else expect(undoEdit(c, r!.undo!.edit!)).toBe(true)
      expect(c.attachments.list(e.id).map((a) => a.id)).toEqual([mine])
      expect(c.entries.require(e.id).content).toBe(typed ? '글\n사용자의 글\n' : '글\n')
    }
  })
  it('그사이 사용자가 잠그거나 지우거나 보내지 않을 태그를 붙였으면 고치지 않는다', async () => {
    const acts: ((c: Core, id: string) => void)[] = [
      (c, id) => c.entries.update(id, { isLocked: true }), (c, id) => c.entries.remove([id]),
      (c, id) => { c.settings.setMany({ v5_ai_skip_tags: '비공개' }); c.entries.update(id, { tags: ['비공개'] }) }
    ]
    for (const act of acts) {
      const c = await allowed()
      const e = c.entries.create({ title: '회의', content: '글\n' })
      during(c, () => act(c, e.id))
      expect((await run(c, `dotmemo: edit\nid: ${e.id}\nput: append`, '![](a.png)\n', withPicture())).error).toContain('찾은 뒤에 기록이 바뀌었거나')
      expect(c.entries.require(e.id).content).toBe('글\n')
      expect(c.attachments.list(e.id)).toEqual([])
    }
  })
  it('제목과 날짜가 같은 기록이 둘이면 누구의 띠인지 몰라 건드리지 않는다', async () => {
    const c = await allowed()
    c.entries.create({ title: '출장', content: '', entryDate: '2027-01-05' })
    band(c, '출장', '2027-01-05', '2027-01-07')
    const b = c.entries.create({ title: '출장', content: '', entryDate: '2027-01-05', startTime: '10:00' })
    expect(value((await run(c, `dotmemo: find\nid: ${b.id}`)).text, 'until')).toBe('')
    await run(c, `dotmemo: edit\nid: ${b.id}\ndate: 2027-02-01`)
    expect(spans(c)).toEqual([['출장', '2027-01-05', '2027-01-07', '']])
  })
  it('고친 뒤에 사용자가 띠를 옮기거나 지웠으면 되돌리지 않는다', async () => {
    for (const gone of [false, true]) {
      const c = await allowed()
      const e = c.entries.create({ title: '출장', content: '', entryDate: '2027-01-05' })
      const v = band(c, '출장', '2027-01-05', '2027-01-07')
      const { r } = await run(c, `dotmemo: edit\nid: ${e.id}\nuntil: 2027-01-08`)
      if (gone) c.views.remove(v.id)
      else c.views.save({ ...v, config: { span: { from: '2027-01-05', to: '2027-01-20', color: '#3B82F6', memo: '늘림' } } })
      expect(undoEdit(c, r!.undo!.edit!)).toBe(false)
      expect(spans(c)).toEqual(gone ? [] : [['출장', '2027-01-05', '2027-01-20', '늘림']])
    }
  })
  it('제목이 같아도 적은 날짜나 기간의 것이 아니면 주지 않는다', async () => {
    const c = await allowed()
    c.entries.create({ title: '회의', content: '옛 비밀\n', entryDate: '2026-01-01' })
    for (const when of ['date: 2027-01-05', 'since: 2026-12-01', 'until: 2025-12-31']) {
      const r = await run(c, `dotmemo: find\ntitle: 회의\n${when}`)
      expect(r.text).toMatch(/^ERROR\n/)
      expect(r.text).not.toContain('비밀')
    }
  })
  it('파일이 있는 폴더 밖의 것은 옆의 attachments 폴더라도 붙이지 않는다', async () => {
    const c = await allowed()
    const root = tempDir()
    for (const d of ['orders', 'attachments']) mkdirSync(join(root, d))
    writeFileSync(join(root, 'attachments', '남.png'), PNG)
    const e = c.entries.create({ title: '회의', content: '글\n' })
    const { text } = await run(c, `dotmemo: edit\nid: ${e.id}\nput: append`, '![](../attachments/남.png)\n', join(root, 'orders'))
    expect(text).toContain('찾지 못했습니다')
    expect(c.attachments.list(e.id)).toEqual([])
  })
})
