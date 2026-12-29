/** 제목과 태그의 이름이 달라질 때 다른 기록의 글과 저장해 둔 조건이 상하지 않는지 */
import { describe, expect, it } from 'vitest'
import type { Core } from '../../src/main/core'
import { applyReplace } from '../../src/main/repos/replace'
import { openCore } from './services/helpers'

const BODY = '참고 [[견적 검토]], [[견적 검토|표]], [[견적 검토#1절]]\r\n```\n[ -f x ]\n```'
async function linked(): Promise<{ c: Core; a: string; b: string; rename(from: string, to: string): void }> {
  const c = await openCore()
  const a = c.entries.create({ title: '견적 검토' }).id
  const b = c.entries.create({ title: '회의', content: BODY }).id
  return { c, a, b, rename: (from, to) => { c.entries.update(a, { title: to }); c.renameReferences(from, to) } }
}

describe('제목에 대괄호나 |를 넣을 때', () => {
  it('어떤 제목으로 바꿨다가 되돌려도 링크를 적은 글이 처음과 같다', async () => {
    for (const next of ['[완료] 견적 검토', '견적 [2차] 검토', '견적 검토 [2차]', '견적 | 검토', '[견적 검토]', 'a[[b', 'a]]b', '견적 검토 (2차)', '$& [x] 견적']) {
      const { c, b, rename } = await linked()
      rename('견적 검토', next)
      rename(next, '견적 검토')
      expect(c.entries.require(b).content, next).toBe(BODY)
    }
  })
  it('대괄호로 시작하는 제목의 링크도 백링크로 이어지고, 다음에 바꾼 제목을 따라간다', async () => {
    const { c, a, b, rename } = await linked()
    rename('견적 검토', '[완료] 견적 검토')
    expect(c.entries.require(b).content).toContain('[[[완료] 견적 검토]], [[[완료] 견적 검토|표]]')
    expect(c.links.forEntry(a).backlinks.map((x) => x.entryId)).toEqual([b])
    rename('[완료] 견적 검토', '견적 확정')
    expect(c.entries.require(b).content).toBe(BODY.replaceAll('견적 검토', '견적 확정'))
  })
  it('여러 기록에서 바꾸기는 그런 제목을 가리키는 링크도 그대로 둔다', async () => {
    const c = await openCore()
    c.entries.create({ title: '[완료] 견적 검토' })
    const b = c.entries.create({ title: '회의', content: '견적 [[[완료] 견적 검토]]' }).id
    await applyReplace(c, { find: '견적', replace: '단가', matchCase: false, wholeWord: false, titles: false, projectId: null }, [b])
    expect(c.entries.require(b).content).toBe('단가 [[[완료] 견적 검토]]')
  })
})

describe('제목에 #이 있을 때', () => {
  const TEXT = '[[회의 #1]] [[회의]] [[회의 #결정|표]] [[ 회의#결정]]'
  const note = async (): Promise<{ c: Core; a: string; one: string; m: string }> => {
    const c = await openCore()
    const [a, one] = ['회의', '회의 #1'].map((title) => c.entries.create({ title }).id) as [string, string]
    return { c, a, one, m: c.entries.create({ title: '메모', content: TEXT }).id }
  }
  it('이름이 같은 말로 시작하는 다른 기록의 링크는 두고, 되돌리면 글이 처음과 같다', async () => {
    const { c, a, one, m } = await note()
    c.entries.update(a, { title: '주간 회의' })
    c.renameReferences('회의', '주간 회의')
    expect(c.entries.require(m).content).toBe('[[회의 #1]] [[주간 회의]] [[주간 회의 #결정|표]] [[ 주간 회의#결정]]')
    expect(c.links.forEntry(one).backlinks.map((x) => x.entryId)).toEqual([m])
    c.entries.update(a, { title: '회의' })
    c.renameReferences('주간 회의', '회의')
    expect(c.entries.require(m).content).toBe(TEXT)
  })
  it('#이 든 제목으로 바꿨다가 되돌려도 처음과 같고, #이 든 기록의 이름을 바꾸면 그 링크만 따라간다', async () => {
    const { c, a, one, m } = await note()
    c.entries.update(a, { title: '회의 #2' })
    c.renameReferences('회의', '회의 #2')
    c.entries.update(a, { title: '회의' })
    c.renameReferences('회의 #2', '회의')
    expect(c.entries.require(m).content).toBe(TEXT)
    c.entries.update(one, { title: '첫 회의' })
    c.renameReferences('회의 #1', '첫 회의')
    expect(c.entries.require(m).content).toBe(TEXT.replace('회의 #1', '첫 회의'))
  })
  it('여러 기록에서 바꾸기도 #이 든 다른 기록의 링크는 그대로 둔다', async () => {
    const { c, a, one, m } = await note()
    c.entries.update(a, { title: '견적' })
    c.entries.update(one, { title: '견적 #1' })
    c.entries.update(m, { content: '[[견적 #1]] [[견적]]' })
    await applyReplace(c, { find: '견적', replace: '단가', matchCase: false, wholeWord: false, titles: true, projectId: null }, [a])
    expect(c.entries.require(m).content).toBe('[[견적 #1]] [[단가]]')
  })
})

describe('이름 바꾸기를 취소할 때', () => {
  /** 바꾼 뒤 edit으로 본문을 고치고 취소한다. 남긴 기록 수와 본문을 돌려준다 */
  async function undone(from: string, to: string, bodies: string[], edit?: (body: string) => string, others: string[] = []): Promise<{ left: number; renamed: string[]; now: string[]; kept: number }> {
    const c = await openCore()
    const id = c.entries.create({ title: from }).id
    for (const title of others) c.entries.create({ title })
    const ids = bodies.map((content, i) => c.entries.create({ title: `글 ${i}`, content }).id)
    const read = (): string[] => ids.map((x) => c.entries.require(x).content)
    c.entries.update(id, { title: to })
    const r = c.renameReferences(from, to)
    const renamed = read()
    if (edit) for (const x of ids) c.entries.update(x, { content: edit(c.entries.require(x).content) })
    c.entries.update(id, { title: from })
    return { left: c.undoRename(r.undo), kept: r.kept, renamed, now: read() }
  }
  const MIXED = ['[[견적]] 과 [[견적서]]\r\n- [ ] [[견적서#1절|표]]\n[[견적#1절]]\n[[견적서]]\n[[견적]]\n[[견적서]]', '[[견적서]]', '[[ 견적 ]] [[견적 | 표]]', '견적서와 견적']

  it('전부터 새 제목을 적어 둔 링크는 그대로 두고, 바뀐 것만 되돌린다', async () => {
    for (const others of [[], ['견적서']]) {
      const x = await undone('견적', '견적서', MIXED, undefined, others)
      expect(x.renamed[0]).toBe(MIXED[0]!.replaceAll('[[견적]]', '[[견적서]]').replace('[[견적#', '[[견적서#'))
      expect(x).toMatchObject({ left: 0, kept: 0, now: MIXED })
    }
  })
  it('제목의 대소문자를 다르게 적은 링크도 처음 글자로 돌아온다', async () => {
    const bodies = ['[[spec]] [[SPEC#a]]', '[[Guide]] [[spec]]']
    expect((await undone('Spec', 'guide', bodies)).now).toEqual(bodies)
  })
  it('그사이 다른 줄을 고쳤거나 줄을 옮겨도 되돌리고, 고친 줄은 전부터 있던 링크와 섞였을 때만 남긴다', async () => {
    const add = await undone('견적', '견적서', MIXED, (b) => `맨 위에 쓴 글\n${b}\n아래에 쓴 글`)
    expect(add).toMatchObject({ left: 0, now: MIXED.map((b) => `맨 위에 쓴 글\n${b}\n아래에 쓴 글`) })
    // 전부터 있던 링크가 없으면 고친 줄의 링크도 되돌린다
    expect(await undone('견적', '견적서', ['[[견적]] 확인'], (b) => `${b}함 [[견적서]]`)).toMatchObject({ left: 0, now: ['[[견적]] 확인함 [[견적]]'] })
    const line = await undone('견적', '견적서', ['[[견적]] 확인\n[[견적서]] 발송\n[[견적]] 끝'], (b) => b.replace('확인', '검토').replace('발송', '보냄'))
    expect(line).toMatchObject({ left: 1, now: ['[[견적서]] 검토\n[[견적서]] 보냄\n[[견적]] 끝'] })
  })
  it('링크를 적은 글을 아무렇게나 섞어도 바꿨다가 취소하면 처음과 같다', async () => {
    let seed = 512
    const pick = <T,>(list: readonly T[]): T => list[(seed = (seed * 1103515245 + 12345) & 0x7fffffff) % list.length]!
    const titles = ['견적', '견적서', '견적 #1', '회의', '[완료] 견적', 'Plan', 'plan b', 'a]b']
    let changed = 0
    for (let i = 0; i < 60; i++) {
      const from = pick(titles)
      const to = pick(titles.filter((t) => t.toLowerCase() !== from.toLowerCase()))
      const link = (): string => { const t = pick(titles); return `[[${pick([t, t.toUpperCase(), ` ${t} `])}${pick(['', '', '#절', '|표시', ' | 표'])}]]` }
      const bodies = Array.from({ length: 4 }, () => Array.from({ length: 6 }, () => Array.from({ length: 1 + (seed % 3) }, () => pick([link, link, () => '글', () => '\r'])()).join('')).join('\n'))
      const x = await undone(from, to, bodies, undefined, titles.filter((t) => t !== from && pick([true, false])))
      expect({ from, to, now: x.now }).toEqual({ from, to, now: bodies })
      expect(x.left).toBe(0)
      if (x.renamed.join() !== bodies.join()) changed++
    }
    expect(changed).toBeGreaterThan(20)
  })
})

describe('링크로 적을 수 없는 제목으로 바꿀 때', () => {
  it('옛 제목으로 남은 기록 수와 이유를 알린다', async () => {
    for (const [to, why] of [['견적 | 검토', '‘|’가 든'], ['a[[b', '‘[[’가 든'], ['a]]b', '‘]]’가 든'], ['견적 [2차]', '‘]’로 끝나는']] as const) {
      const { c, b } = await linked()
      const r = c.renameReferences('견적 검토', to)
      expect(r).toMatchObject({ changed: 0, kept: 1 })
      expect(r.why).toContain(why)
      expect(c.entries.require(b).content).toBe(BODY)
    }
  })
  it('#이 든 제목은 절까지 적은 링크만 남긴다', async () => {
    const { c, b } = await linked()
    expect(c.renameReferences('견적 검토', '견적 #2')).toMatchObject({ changed: 1, kept: 1, why: expect.stringContaining('절까지 적은 링크') })
    expect(c.entries.require(b).content).toContain('[[견적 #2]], [[견적 #2|표]], [[견적 검토#1절]]')
  })
  it('가리키는 링크가 없거나 대소문자만 바꾸면 알리지 않는다', async () => {
    const { c } = await linked()
    expect(c.renameReferences('회의', '회의 | 주간')).toMatchObject({ changed: 0, kept: 0, why: null })
    expect(c.renameReferences('견적 검토', ' 견적 검토 ')).toMatchObject({ changed: 0, kept: 0, why: null })
  })
})

describe('태그를 합칠 때', () => {
  it('없어진 태그로 모으던 스마트 폴더와 저장한 보기가 남은 태그를 따라간다', async () => {
    const c = await openCore()
    for (const [title, tags] of [['하나', ['업무']], ['둘', ['일']]] as const) c.entries.create({ title, tags: [...tags] })
    const folder = c.smartFolders.save({ name: '업무 모음', filterTags: '업무,일' }).id
    const only = c.smartFolders.save({ name: '업무만', filterTags: '업무' }).id
    const other = c.smartFolders.save({ name: '상관없음', filterTags: '중요' }).id
    c.views.save({ scope: 'all', name: '표', type: 'table', config: { filters: [{ field: 'tags', op: 'contains', value: ['업무', '일'] }] } as never })
    const id = (n: string): string => c.tags.list().find((t) => t.name === n)!.id
    c.tags.merge(id('업무'), id('일'))
    expect([folder, only, other].map((f) => c.smartFolders.get(f).filterTags)).toEqual(['일', '일', '중요'])
    expect(c.smartFolderEntries(only).map((e) => e.title).sort()).toEqual(['둘', '하나'])
    expect(JSON.stringify(c.views.list('all')[0]!.config)).toContain('"value":["일"]')
  })
  it('하위 태그가 남으면 남은 하위 태그와 합친 태그를 함께 모은다', async () => {
    const c = await openCore()
    for (const [title, tags] of [['하나', ['업무']], ['둘', ['일']], ['셋', ['업무/회의']], ['넷', ['중요']]] as const) c.entries.create({ title, tags: [...tags] })
    const f = c.smartFolders.save({ name: '업무', filterTags: '업무' }).id
    const id = (n: string): string => c.tags.list().find((t) => t.name === n)!.id
    c.tags.merge(id('업무'), id('일'))
    expect(c.smartFolders.get(f).filterTags).toBe('업무,일')
    expect(c.smartFolderEntries(f).map((e) => e.title).sort()).toEqual(['둘', '셋', '하나'])
  })
})
