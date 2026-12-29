import { describe, expect, it } from 'vitest'
import { blockId } from '../../../src/main/repos/blocks'
import { applyReplace, compileRule, contextLines, findSpots, NOTE_KEY, previewReplace, refsIn, replaceSpots, undoReplace } from '../../../src/main/repos/replace'
import type { Core } from '../../../src/main/core'
import type { ReplaceQuery } from '../../../src/shared/types'
import { dump, openCore, tempDir } from './helpers'

const q = (find: string, replace: string, o: Partial<ReplaceQuery> = {}): ReplaceQuery => ({ find, replace, matchCase: false, wholeWord: false, titles: false, projectId: null, ...o })
const run = (text: string, query: ReplaceQuery, titles: string[] = []): string => {
  const rule = compileRule(query)!
  return replaceSpots(text, findSpots(text, rule, (t) => titles.includes(t.trim())).spots, rule.to)
}
const nfd = (s: string): string => s.normalize('NFD')

describe('글자 바꾸기', () => {
  it('찾은 곳만 바꾸고 나머지는 바이트까지 그대로 둔다', () => {
    const text = `\ufeff# 회의  \r\n\r\n${nfd('한글')} 회의\t\n- [ ] 회의 😀\r`
    expect(run(text, q('회의', '미팅'))).toBe(`\ufeff# 미팅  \r\n\r\n${nfd('한글')} 미팅\t\n- [ ] 미팅 😀\r`)
  })
  it('글자 그대로 찾고 넣는다', () => {
    expect(run('a.b axb (a.b)* $1', q('a.b', '$&\\n$1'))).toBe('$&\\n$1 axb ($&\\n$1)* $1')
    expect(run('[x] ^{2} a-b/c|d', q('^{2} a-b/c|d', ''))).toBe('[x] ')
    expect(run('두  칸  씩', q('  ', ' '))).toBe('두 칸 씩')
  })
  it('풀어쓴 한글도 찾되 다른 글자의 앞부분은 찾지 않는다', () => {
    expect(run(`${nfd('회의록')} 회의록`, q('회의', '미팅'))).toBe(`미팅${nfd('록')} 미팅록`)
    expect(run('회의', q(nfd('회의'), '미팅'))).toBe('미팅')
    expect(run(`${nfd('각')} ${nfd('가')} 각`, q('가', 'X'))).toBe(`${nfd('각')} X 각`)
    // 이미 바꿀 말과 같은 글자는 세지 않는다
    expect(findSpots('회의 회의', compileRule(q('회의', '회의'))!, () => false).spots).toEqual([])
  })
  it('대소문자와 온전한 낱말을 가린다', () => {
    expect(run('API api Api', q('api', 'REST'))).toBe('REST REST REST')
    expect(run('API api Api', q('api', 'REST', { matchCase: true }))).toBe('API REST Api')
    expect(run('API api', q('api', 'API'))).toBe('API API')
    expect(run('회의 회의록 (회의) 주간회의 회의_1', q('회의', '미팅', { wholeWord: true }))).toBe('미팅 회의록 (미팅) 주간회의 회의_1')
    expect(run(`${nfd('회의')} ${nfd('회의록')}`, q('회의', '미팅', { wholeWord: true }))).toBe(`미팅 ${nfd('회의록')}`)
  })
  it('첨부와 링크의 주소는 바꾸지 않는다', () => {
    for (const keep of [
      '![회](a/old.png)', '![회](old (1).png "x")', '[회](<old 파일.pdf>)', '[회](https://old.kr/old_(1)?q=old)', '![회](my old.png)', '![회](a.old =300x200)', '![회](id/old.png#snotion-width=300)',
      '[회](C:\\Users\\old user\\attachments\\old\\보고 (old).pdf)', '<img src="old.png" width="3">', '[r]: http://old.kr/old', '[![회](old.png)](old.md)'
    ]) expect(run(`old ${keep} old`, q('old', 'NEW'))).toBe(keep.startsWith('[r]') ? `NEW ${keep.replaceAll('old', 'NEW')} NEW` : `NEW ${keep} NEW`)
    expect(run('[r]: http://old.kr/old\nold', q('old', 'NEW'))).toBe('[r]: http://old.kr/old\nNEW')
    // 보이는 글자와 제목, 주소만 적은 글, 링크가 아닌 괄호는 바꾼다
    expect(run('[old](old.md "old") https://old.kr [할 일](old 참석)', q('old', 'NEW'))).toBe('[NEW](old.md "NEW") https://NEW.kr [할 일](NEW 참석)')
    expect(run('![](old.png', q('old', 'NEW'))).toBe('![](NEW.png')
  })
  it('블록 id는 바꾸지 않는다', () => {
    expect(run('abc ((abc123)) 문단 ^abc123\r\nabc ((abc 참고))', q('abc', 'X'))).toBe('X ((abc123)) 문단 ^abc123\r\nX ((X 참고))')
  })
  it('코드 블록 안도 바꾸고, 그림과 첨부 주소만 지킨다', () => {
    const id = '0b6f1c1e-7a55-4c7a-9f0e-0123456789ab'
    expect(run('```js\nhandlers[key](old)\n![](old.png)\n```\n[a](old)', q('old', 'NEW'))).toBe('```js\nhandlers[key](NEW)\n![](old.png)\n```\n[a](old)')
    expect(run(`~~~\n[old](${id}/old.pdf)\n~~~`, q('old', 'NEW'))).toBe(`~~~\n[NEW](${id}/old.pdf)\n~~~`)
  })
  it('있는 기록을 가리키는 링크는 두고, 표시 이름과 없는 제목은 바꾼다', () => {
    const text = '[[알파 회의]] [[알파 회의|알파]] [[알파 회의#알파]] [[알파 메모]] 알파'
    const rule = compileRule(q('알파', '베타'))!
    const isTitle = (t: string): boolean => t.split('#')[0]!.trim() === '알파 회의'
    const f = findSpots(text, rule, isTitle)
    expect(replaceSpots(text, f.spots, '베타')).toBe('[[알파 회의]] [[알파 회의|베타]] [[알파 회의#알파]] [[베타 메모]] 베타')
    expect(f.kept).toBe(4)
  })
  it('앞뒤 문맥을 줄 안에서 자른다', () => {
    const text = `앞줄\r\n  ${'가'.repeat(40)} 회의와 회의 ${'나'.repeat(200)} 회의\r\n뒷줄`
    const lines = contextLines(text, findSpots(text, compileRule(q('회의', 'X'))!, () => false).spots)
    expect(lines).toHaveLength(2)
    expect(lines[0]!.filter((p) => p.hit)).toHaveLength(2)
    expect(lines[0]![0]!.text).toMatch(/^…가+ $/)
    expect(lines[0]!.at(-1)!.text).toMatch(/나…$/)
    expect(lines.flat().map((p) => p.text).join('')).not.toMatch(/줄|\r|\n/)
  })
})

const body = (c: Core, id: string): string => c.entries.require(id).content
describe('여러 기록에서 바꾸기', () => {
  it('미리 보고, 고른 기록만 바꾸고, 버전을 남기고, 되돌린다', async () => {
    const events: string[] = []
    const c = await openCore(undefined, (s) => events.push(s))
    const p = c.projects.create({ name: '과제' })
    const a = c.entries.create({ title: '가', content: '회의\r\n회의', entryDate: '2026-04-03', projectId: p.id })
    const b = c.entries.create({ title: '나', content: nfd('회의'), entryDate: '2026-04-02', isArchived: true })
    const d = c.entries.create({ title: '다', content: '회의', entryDate: '2026-04-01' })
    const lock = c.entries.create({ title: '잠금', content: '회의' })
    c.entries.update(lock.id, { isLocked: true })
    const gone = c.entries.create({ title: '지움', content: '회의' })
    c.entries.remove([gone.id])
    c.entries.create({ title: '회의', content: '없음' })

    const pre = await previewReplace(c, q('회의', '미팅'), 2)
    expect(pre).toMatchObject({ counts: [[a.id, 2], [b.id, 1], [d.id, 1]], places: 4, locked: 1, trashed: 1, kept: 0 })
    expect(pre.entries.map((e) => [e.title, e.isArchived, e.projectName, e.lines.length])).toEqual([['가', false, '과제', 2], ['나', true, null, 1]])
    expect((await previewReplace(c, q('회의', '미팅', { projectId: p.id }))).counts).toEqual([[a.id, 2]])
    expect((await previewReplace(c, q('', ''))).counts).toEqual([])

    // 미리 본 뒤 바뀐 기록은 지금 본문에서 다시 찾는다
    c.entries.update(a.id, { content: '새 줄\r\n회의' })
    c.entries.update(d.id, { content: '없어짐' })
    events.length = 0
    const r = await applyReplace(c, q('회의', '미팅'), [a.id, b.id, d.id, lock.id, gone.id])
    expect(r).toMatchObject({ entries: 2, places: 2, links: 0, skipped: 3 })
    expect(events).toEqual(['entries'])
    expect([a, b, d, lock, gone].map((e) => body(c, e.id))).toEqual(['새 줄\r\n미팅', '미팅', '없어짐', '회의', '회의'])
    expect(c.snapshots.list(a.id)[0]!.content).toBe('새 줄\r\n회의')

    c.entries.update(b.id, { content: '미팅 고침' })
    expect(await undoReplace(c, r.undo)).toEqual(['나'])
    expect(body(c, a.id)).toBe('새 줄\r\n회의')
    expect(body(c, b.id)).toBe('미팅 고침')
  })
  it('바꿀 곳이 없으면 아무것도 바꾸지 않는다', async () => {
    const c = await openCore()
    const a = c.entries.create({ title: '가', content: '회의' })
    await expect(applyReplace(c, q('없는 말', 'x'), [a.id])).rejects.toThrow('찾지 못했습니다')
    await expect(applyReplace(c, q('', 'x'), [a.id])).rejects.toThrow('입력')
    expect(c.snapshots.list(a.id)).toHaveLength(0)
  })
  it('제목을 바꾸면 링크도 고치고, 함께 되돌린다', async () => {
    const c = await openCore()
    const one = c.entries.create({ title: '알파', content: '본문' })
    const two = c.entries.create({ title: '알파알파', content: '[[알파]] 알파' })
    const link = c.entries.create({ title: '링크', content: '[[알파]] [[알파알파|별명]]\r\n[[알파#머리]]' })
    c.entries.update(link.id, { isLocked: true })
    const blank = c.entries.create({ title: '삭제할 말', content: '' })
    const query = q('알파', '알파알파', { titles: true })
    expect((await previewReplace(c, query)).entries.find((e) => e.id === one.id)!.titleParts).toEqual([{ text: '알파', hit: true }])
    const r = await applyReplace(c, query, [one.id, two.id])
    expect(r).toMatchObject({ entries: 2, places: 4, links: 2 })
    // 새 제목이 다른 기록의 옛 제목과 같아도 섞이지 않는다
    expect(c.entries.require(one.id).title).toBe('알파알파')
    expect(c.entries.require(two.id)).toMatchObject({ title: '알파알파알파알파', content: '[[알파알파]] 알파알파' })
    expect(body(c, link.id)).toBe('[[알파알파]] [[알파알파알파알파|별명]]\r\n[[알파알파#머리]]')
    expect(await undoReplace(c, r.undo)).toEqual([])
    expect(c.entries.require(two.id)).toMatchObject({ title: '알파알파', content: '[[알파]] 알파' })
    expect(body(c, link.id)).toBe('[[알파]] [[알파알파|별명]]\r\n[[알파#머리]]')

    // 제목이 비게 되면 그대로 둔다
    expect(await previewReplace(c, q('삭제할 말', '', { titles: true }))).toMatchObject({ counts: [], kept: 0, blank: 1 })
    expect(blank.title).toBe('삭제할 말')
    // 설정을 끄면 링크는 그대로 둔다
    c.settings.setMany({ v5_update_links_on_rename: 'false' })
    expect(await applyReplace(c, query, [one.id])).toMatchObject({ places: 1, links: 0 })
    expect(body(c, link.id)).toContain('[[알파]]')
  })
  it('같은 제목의 기록이 남으면 링크를 두고, 일부만 되돌려도 링크가 맞는다', async () => {
    const c = await openCore()
    const a = c.entries.create({ title: '주간', content: '' })
    const same = c.entries.create({ title: '주간', content: '' })
    const link = c.entries.create({ title: '링크', content: '[[주간]]' })
    const query = q('주간', '월간', { titles: true })
    const first = await applyReplace(c, query, [a.id])
    expect(first.links).toBe(0)
    await undoReplace(c, first.undo)
    c.entries.remove([same.id])
    const r = await applyReplace(c, query, [a.id])
    expect(body(c, link.id)).toBe('[[월간]]')
    c.entries.update(link.id, { content: '[[월간]] 덧붙임' })
    expect(await undoReplace(c, r.undo)).toEqual(['링크'])
    expect(body(c, link.id)).toBe('[[주간]] 덧붙임')
    const again = await applyReplace(c, query, [a.id])
    c.entries.update(a.id, { content: '고침' })
    expect(await undoReplace(c, again.undo)).toEqual(['월간'])
    expect(body(c, link.id)).toBe('[[월간]] 덧붙임')
  })
})

describe('문단 링크', () => {
  const ref = (text: string): string => `((${blockId(text)}))`
  const target = (c: Core, text: string): string | undefined => c.blocks.resolve(blockId(text))?.entryId
  /** 본문의 모든 문단 링크가 가리키는 문단. 끊겼으면 null */
  const shown = (c: Core, id: string): (string | null)[] => refsIn(body(c, id)).map((r) => c.blocks.resolve(r.id)?.content ?? null)
  const content = (c: Core): unknown => c.db.all('SELECT id, title, content, word_count FROM entries ORDER BY id')

  it('문단이 바뀌면 그 문단을 가리키는 링크도 따라가고, 되돌리면 글자까지 처음과 같다', async () => {
    const c = await openCore()
    const a = c.entries.create({ title: '일정', content: '# 일정\r\n\r\n- 설계팀 회의\r\n- 준비\r\n\r\n그대로인 문단' })
    const p = '- 설계팀 회의\n- 준비'
    // 링크를 고친 문단도 id가 바뀐다. 그 문단을 가리키는 링크까지 따라간다
    const mid = c.entries.create({ title: '중간', content: `참고 ${ref(p)} 끝\n\n다른 글 ${ref('그대로인 문단')}` })
    const p2 = `참고 ${ref(p)} 끝`
    const end = c.entries.create({ title: '끝', content: `${ref(p2)}\r\n\`${ref(p)}\` \\${ref(p)}\r\n\r\n\`\`\`\r\n${ref(p)}\r\n\`\`\`\r\n\r\n${ref(p)} 설계팀` })
    c.entries.update(mid.id, { isLocked: true })
    const [before, tables] = [content(c), dump(c, ['entries', 'snapshots', 'blocks'])]
    const r = await applyReplace(c, q('설계팀', '개발팀'), [a.id, end.id])
    expect(r).toMatchObject({ entries: 2, places: 2, links: 2, broken: 0 })
    expect(shown(c, mid.id)).toEqual(['- 개발팀 회의\n- 준비', '그대로인 문단'])
    expect(shown(c, end.id)).toEqual([`참고 ${ref('- 개발팀 회의\n- 준비')} 끝`, '- 개발팀 회의\n- 준비'])
    // 코드와 이스케이프한 글자는 링크가 아니므로 그대로다
    expect(body(c, end.id)).toContain(`\r\n\`${ref(p)}\` \\${ref(p)}\r\n\r\n\`\`\`\r\n${ref(p)}\r\n\`\`\`\r\n\r\n`)
    expect(c.snapshots.list(mid.id)[0]!.content).toBe(mid.content)
    expect(await undoReplace(c, r.undo)).toEqual([])
    expect(content(c)).toEqual(before)
    expect(dump(c, ['entries', 'snapshots', 'blocks'])).toEqual(tables)
    expect([target(c, p), target(c, p2)]).toEqual([a.id, mid.id])
  })
  it('제목을 바꾸면서 [[링크]]가 든 문단이 바뀌어도 이어진다', async () => {
    const c = await openCore()
    const a = c.entries.create({ title: '알파', content: '본문' })
    const link = c.entries.create({ title: '모음', content: '[[알파]] 참고' })
    const far = c.entries.create({ title: '멀리', content: ref('[[알파]] 참고') })
    const r = await applyReplace(c, q('알파', '베타', { titles: true }), [a.id])
    expect(r).toMatchObject({ links: 2, broken: 0 })
    expect(shown(c, far.id)).toEqual(['[[베타]] 참고'])
    await undoReplace(c, r.undo)
    expect(shown(c, far.id)).toEqual(['[[알파]] 참고'])
    expect(body(c, link.id)).toBe('[[알파]] 참고')
  })
  it('같은 문단이 든 다른 기록의 링크를 빼앗거나 끊지 않는다', async () => {
    const c = await openCore()
    const a = c.entries.create({ title: '가', content: '설계팀 회의' })
    const b = c.entries.create({ title: '나', content: '개발팀 회의' })
    const keep = c.entries.create({ title: '다', content: '설계팀 회의' })
    const link = c.entries.create({ title: '링크', content: `${ref('개발팀 회의')} ${ref('설계팀 회의')}` })
    const r = await applyReplace(c, q('설계팀', '개발팀'), [a.id])
    // 가리키던 것은 '다'의 문단이므로 고칠 것이 없다
    expect(body(c, link.id)).toBe(link.content)
    expect([target(c, '개발팀 회의'), target(c, '설계팀 회의')]).toEqual([b.id, keep.id])
    await undoReplace(c, r.undo)
    expect([target(c, '개발팀 회의'), target(c, '설계팀 회의')]).toEqual([b.id, keep.id])
  })
  it('같은 문단이 든 두 기록을 함께 바꿔도 이어진다', async () => {
    const c = await openCore()
    const pair = ['가', '나'].map((title) => c.entries.create({ title, content: '설계팀 회의' }).id)
    const link = c.entries.create({ title: '링크', content: ref('설계팀 회의') })
    for (const ids of [pair, [...pair].reverse()]) {
      const r = await applyReplace(c, q('설계팀', '개발팀'), ids)
      expect(r).toMatchObject({ links: 1, broken: 0 })
      expect(shown(c, link.id)).toEqual(['개발팀 회의'])
      await undoReplace(c, r.undo)
      expect(shown(c, link.id)).toEqual(['설계팀 회의'])
    }
  })
  it('문단이 없어지면 링크를 그대로 두고 알린다', async () => {
    const c = await openCore()
    const a = c.entries.create({ title: '가', content: '지울 말\n\n남는 글\n지울 말\n\n끝' })
    const link = c.entries.create({ title: '링크', content: `${ref('지울 말')} ${ref('남는 글\n지울 말')}` })
    const r = await applyReplace(c, q('지울 말', ''), [a.id])
    expect(r.broken).toBe(1)
    expect(shown(c, link.id)).toEqual([null, '남는 글'])
    expect(body(c, link.id)).toContain(ref('지울 말'))
    await undoReplace(c, r.undo)
    expect(shown(c, link.id)).toEqual(['지울 말', '남는 글\n지울 말'])
  })
  it('일부만 되돌려도 링크가 지금 있는 문단을 가리킨다', async () => {
    const c = await openCore()
    const a = c.entries.create({ title: '가', content: '설계팀 회의' })
    const link = c.entries.create({ title: '링크', content: `${ref('설계팀 회의')} 참고` })
    const last = c.entries.create({ title: '끝', content: ref(link.content) })
    const query = q('설계팀', '개발팀')
    const r = await applyReplace(c, query, [a.id])
    c.entries.update(link.id, { content: `${body(c, link.id)} 덧붙임` })
    expect(await undoReplace(c, r.undo)).toEqual(['링크'])
    expect(body(c, link.id)).toBe(`${ref('설계팀 회의')} 참고 덧붙임`)
    c.entries.update(link.id, { content: link.content })
    c.entries.update(last.id, { content: last.content })
    const again = await applyReplace(c, query, [a.id])
    c.entries.update(a.id, { content: '개발팀 회의\n\n덧붙임' })
    expect(await undoReplace(c, again.undo)).toEqual(['가'])
    expect(shown(c, link.id)).toEqual(['개발팀 회의'])
    expect(shown(c, last.id)).toEqual([body(c, link.id)])
  })
})

describe('나누어 바꾸기', () => {
  const fillMany = (c: Core, n: number): string[] => c.db.tx(() => Array.from({ length: n }, (_, i) => c.entries.create({ title: `기록 ${i}`, content: `설계팀 ${i}\n\n${'본문을 적는다. '.repeat(100)}설계팀\n- [ ] 설계팀 확인 >2026-12-${10 + (i % 20)}`, entryDate: '2026-03-02' }).id))
  const state = (c: Core): unknown => [c.db.all('SELECT id, title, content, word_count FROM entries ORDER BY id'), c.db.all('SELECT entry_id, task_text, due_date, is_done FROM scheduled_tasks ORDER BY entry_id, task_text')]
  const many = q('설계팀', '개발팀')
  const pause = (): Promise<void> => new Promise((r) => setImmediate(r))
  const partly = (c: Core): number => c.db.get("SELECT COUNT(*) AS n FROM entries WHERE content LIKE '%개발팀%'")!['n'] as number

  it('할 일과 검색 색인도 함께 바뀌고, 바꾸는 동안 다른 요청을 받는다', async () => {
    const c = await openCore()
    const ids = fillMany(c, 400)
    const tasks = c.tasks.list().map((t) => t.id).sort()
    const seen: number[] = []
    const work = applyReplace(c, many, ids, (p) => seen.push(p))
    await pause()
    expect(c.entries.list({ limit: 1 })).toHaveLength(1)
    await expect(applyReplace(c, many, ids)).rejects.toThrow('다른 바꾸기를 하는 중')
    const r = await work
    expect(r).toMatchObject({ entries: 400, places: 1200, skipped: 0 })
    expect(seen.length).toBeGreaterThan(3)
    expect(seen).toEqual([...seen].sort((a, b) => a - b))
    expect(c.tasks.list().map((t) => t.id).sort()).toEqual(tasks)
    expect(c.tasks.list().every((t) => t.text === '개발팀 확인')).toBe(true)
    expect(c.search.query({ text: '설계팀' })).toEqual([])
    expect(c.blocks.resolve(blockId('개발팀 7'))!.entryId).toBe(ids[7])
    for (const id of ids) expect(c.snapshots.list(id)).toHaveLength(1)
    expect(Object.keys(c.settings.all()).filter((k) => k.startsWith('v5_replace'))).toEqual([])
  })
  it('바꾸는 동안 고친 글은 덮지 않는다', async () => {
    const c = await openCore()
    const ids = fillMany(c, 400)
    const work = applyReplace(c, many, ids)
    while (!partly(c)) await pause()
    // 아직 차례가 오지 않은 기록과 이미 바꾼 기록
    c.entries.update(ids[399]!, { content: '새로 쓴 설계팀 글' })
    c.entries.update(ids[0]!, { content: `${body(c, ids[0]!)} 덧붙임` })
    const r = await work
    expect(body(c, ids[399]!)).toBe('새로 쓴 개발팀 글')
    expect(body(c, ids[0]!)).toMatch(/^개발팀 0[\s\S]* 덧붙임$/)
    expect(await undoReplace(c, r.undo)).toEqual(['기록 0'])
    expect(body(c, ids[399]!)).toBe('새로 쓴 설계팀 글')
    expect(partly(c)).toBe(1)
  })
  it('도중에 앱이 꺼지면 다음에 열 때 처음으로 되돌린다', async () => {
    const dir = tempDir()
    const c = await openCore(dir)
    const ids = fillMany(c, 400)
    const before = state(c)
    const work = applyReplace(c, many, ids)
    const end = expect(work).rejects.toThrow('앱을 다시 켜면')
    while (!partly(c)) await pause()
    expect(partly(c)).toBeLessThan(400)
    c.close()
    await end
    const again = await openCore(dir)
    expect(state(again)).toEqual(before)
    expect(JSON.parse(again.settings.get(NOTE_KEY))).toMatchObject({ kept: [] })
    expect(again.blocks.resolve(blockId('설계팀 3'))!.entryId).toBe(ids[3])
    // 되돌리는 도중에 꺼져도 마저 되돌린다
    const r = await applyReplace(again, many, ids)
    const undo = undoReplace(again, r.undo)
    const stop = expect(undo).rejects.toThrow()
    while (partly(again) === 400) await pause()
    expect(partly(again)).toBeGreaterThan(0)
    again.close()
    await stop
    expect(state(await openCore(dir))).toEqual(before)
  })
  it('도중에 실패하면 되돌리고, 그사이 고친 기록만 알린다', async () => {
    const events: string[] = []
    const c = await openCore(undefined, (x) => events.push(x))
    const ids = fillMany(c, 400)
    const before = state(c)
    c.db.exec(`CREATE TRIGGER boom BEFORE UPDATE ON entries WHEN new.id = '${ids[399]}' BEGIN SELECT RAISE(ABORT, '흉내 낸 실패'); END`)
    events.length = 0
    await expect(applyReplace(c, many, ids)).rejects.toThrow(/바꾸기 전으로 되돌렸습니다\. \(흉내 낸 실패\)/)
    expect(state(c)).toEqual(before)
    expect(events).toEqual(['entries'])
    const work = applyReplace(c, many, ids)
    const end = expect(work).rejects.toThrow('바뀐 채로 두었습니다: 기록 0')
    while (!partly(c)) await pause()
    c.entries.update(ids[0]!, { content: '개발팀이 다시 씀' })
    await end
    expect(partly(c)).toBe(1)
  })
  it('데이터를 새로 열면 멈추고 되돌린다', async () => {
    const c = await openCore()
    const ids = fillMany(c, 400)
    const before = state(c)
    const work = applyReplace(c, many, ids)
    const end = expect(work).rejects.toThrow()
    while (!partly(c)) await pause()
    await c.withClosedDb(() => {})
    await end
    expect(state(c)).toEqual(before)
  })
})
