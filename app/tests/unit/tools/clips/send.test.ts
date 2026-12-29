/** 기록, 할 일, 스니펫으로 보내기와 되돌리기. 있던 글은 한 글자도 바뀌지 않아야 한다 */
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { Core } from '../../../../src/main/core'
import { Outbox, UNDO_MS } from '../../../../src/main/tools/clips/outbox'
import { dueOf, type Part, recordPlaces, saveSnippet, takeBack, toRecord, toTask } from '../../../../src/main/tools/clips/send'
import type { Clip, ClipKind } from '../../../../src/shared/tools/clips'
import { openCore, PNG } from '../../services/helpers'

const now = new Date(2026, 11, 24, 9, 5, 7)
const DAY = '2026-12-24'
let n = 0
const part = (text: string, kind: ClipKind = 'text', more: Partial<Clip> = {}): Part => ({ clip: { id: `c${++n}`, at: 0, kind, text, ...more } })
const image = (): Part => ({ ...part('', 'image', { picture: { width: 1, height: 1, size: PNG.length } as never }), png: new Uint8Array(PNG) })
const OLD = '# 회의\r\n\r\n- [ ] 할 일  \r\n'
const made = (c: Core, content = OLD) => c.entries.create({ title: '보고', content })
const read = (c: Core, id: string): string => c.entries.require(id).content
const lock = (c: Core, id: string): void => void c.entries.update(id, { isLocked: true })

describe('기록으로 보내기', () => {
  it('표는 Markdown 표로 붙고 있던 글과 줄바꿈 방식은 그대로다', async () => {
    const c = await openCore()
    const e = made(c)
    toRecord(c, [part('품목\t수량\r\n패널\t3\r\n', 'table')], { type: 'entry', id: e.id }, 'line', now)
    const after = read(c, e.id)
    expect(after.startsWith(OLD)).toBe(true)
    expect(after).toMatch(/\| 품목\s*\| 수량\s*\|\r\n\|\s*-+\s*\|\s*-+\s*\|\r\n\| 패널\s*\| 3\s*\|/)
  })
  it('여러 개는 고른 차례로 붙는다. 글끼리는 고른 것을, 표와 그림은 빈 줄을 사이에 둔다', async () => {
    const c = await openCore()
    const e = made(c, '')
    toRecord(c, [part('둘째로 복사'), part('첫째로 복사'), part('a\tb\nc\td', 'table'), image(), part('https://example.com', 'link')], { type: 'entry', id: e.id }, 'comma', now)
    const after = read(c, e.id)
    expect(after.startsWith('둘째로 복사, 첫째로 복사\n\n|')).toBe(true)
    expect(after).toContain('![clip_20261224_090507](')
    expect(after.indexOf('![')).toBeLessThan(after.indexOf('https://example.com'))
    const file = c.attachments.list(e.id)[0]!
    expect(existsSync(join(c.paths.attachments, e.id, file.fileName))).toBe(true)
  })
  it('오늘 일지에는 시각을 적고 붙인다', async () => {
    const c = await openCore()
    const sent = toRecord(c, [part('가린 900101-XXXXXXX', 'text', { masked: true })], { type: 'journal' }, 'line', now)
    const e = c.entries.journal(DAY)!
    expect(e.content).toContain('> ⚡ 09:05\n\n가린 900101-XXXXXXX')
    expect(sent.said).toContain('오늘 일지')
  })
  it('새 기록은 첫 글의 첫 줄을 제목으로 한다', async () => {
    const c = await openCore()
    const sent = toRecord(c, [image(), part('회의 자료\n둘째 줄')], { type: 'new' }, 'line', now)
    const e = c.entries.require(sent.back.entryId)
    expect(e.title).toBe('회의 자료')
    expect(e.content).toMatch(/^!\[clip_[^\]]+\]\([^)]+\)\n\n회의 자료\n둘째 줄$/)
  })
  it('잠긴 일지에는 넣지 않고 다른 기록도 만들지 않는다', async () => {
    const c = await openCore()
    const today = c.entries.journal(DAY, true)!
    lock(c, today.id)
    const before = [c.entries.titles().length, read(c, today.id)]
    expect(() => toRecord(c, [part('글')], { type: 'journal' }, 'line', now)).toThrow('오늘 일지가 잠겨 있습니다')
    expect(() => toTask(c, '할 일', now)).toThrow('오늘 일지가 잠겨 있습니다')
    expect([c.entries.titles().length, read(c, today.id)]).toEqual(before)
  })
  it('잠긴 기록과 지운 기록에는 넣지 않고 첨부도 만들지 않는다', async () => {
    const c = await openCore()
    const e = made(c)
    lock(c, e.id)
    expect(() => toRecord(c, [image()], { type: 'entry', id: e.id }, 'line', now)).toThrow('‘보고’ 기록이 잠겨 있습니다')
    expect(c.attachments.list(e.id)).toEqual([])
    expect(recordPlaces(c, '보고')).toEqual([{ id: e.id, title: '보고', locked: true }])
    const gone = made(c)
    c.entries.remove([gone.id])
    expect(() => toRecord(c, [part('글')], { type: 'entry', id: gone.id }, 'line', now)).toThrow('휴지통에 있는 기록')
    expect(read(c, e.id)).toBe(OLD)
  })
  it('도중에 실패하면 먼저 만든 첨부와 새 기록을 치운다', async () => {
    const c = await openCore()
    const e = made(c)
    const broken: Part = { ...image(), png: undefined as never }
    expect(() => toRecord(c, [image(), broken], { type: 'entry', id: e.id }, 'line', now)).toThrow()
    expect(c.attachments.list(e.id)).toEqual([])
    expect(read(c, e.id)).toBe(OLD)
    const count = c.entries.titles().length
    expect(() => toRecord(c, [image(), broken], { type: 'new' }, 'line', now)).toThrow()
    expect(c.entries.titles().length).toBe(count)
  })
  it('붙이기 전의 본문을 버전으로 남긴다', async () => {
    const c = await openCore()
    const e = made(c)
    toRecord(c, [part('글')], { type: 'entry', id: e.id }, 'line', now)
    expect(c.snapshots.list(e.id).map((x) => x.content)).toContain(OLD)
  })
})

describe('할 일로 보내기', () => {
  it('날짜를 읽어 오늘 일지에 적고, 없으면 오늘로 한다', async () => {
    const c = await openCore()
    toTask(c, '  견적서  확인 12월 31일까지 ', now)
    toTask(c, '전화', now)
    const content = c.entries.journal(DAY)!.content
    expect(content).toContain('- [ ] 견적서 확인 >2026-12-31')
    expect(content).toContain(`- [ ] 전화 >${DAY}`)
    expect(dueOf(c, '보고 12월 31일까지', now)).toBe('2026-12-31')
    expect(dueOf(c, '보고', now)).toBeNull()
    expect(() => toTask(c, '  ', now)).toThrow('할 일을 입력하세요')
  })
})

describe('되돌리기', () => {
  it('본문을 앞의 것으로 돌리고 만든 첨부를 지운다', async () => {
    const c = await openCore()
    const e = made(c)
    const sent = toRecord(c, [image(), part('글')], { type: 'entry', id: e.id }, 'line', now)
    takeBack(c, sent.back)
    expect(read(c, e.id)).toBe(OLD)
    expect(c.attachments.list(e.id)).toEqual([])
  })
  it('새로 만든 기록은 휴지통으로 보낸다', async () => {
    const c = await openCore()
    const sent = toRecord(c, [part('글')], { type: 'new' }, 'line', now)
    takeBack(c, sent.back)
    expect(c.entries.get(sent.back.entryId)?.deletedAt).toBeTruthy()
  })
  it('보낸 뒤에 기록을 고쳤으면 건드리지 않는다', async () => {
    const c = await openCore()
    const e = made(c)
    const sent = toRecord(c, [image()], { type: 'entry', id: e.id }, 'line', now)
    const typed = `${read(c, e.id)}\n더 적은 글`
    c.entries.update(e.id, { content: typed })
    expect(() => takeBack(c, sent.back)).toThrow('되돌리지 않았습니다')
    expect(read(c, e.id)).toBe(typed)
    expect(c.attachments.list(e.id)).toHaveLength(1)
  })
})

describe('스니펫', () => {
  it('줄임말로 저장하고, 있는 줄임말의 글은 덮지 않는다', async () => {
    const c = await openCore()
    saveSnippet(c, '안녕하세요', ' 인사 ')
    expect(c.snippets.stored()['인사']).toBe('안녕하세요')
    expect(() => saveSnippet(c, '다른 글', '인사')).toThrow('같은 줄임말')
    expect(() => saveSnippet(c, '글', '  ')).toThrow()
    expect(c.snippets.stored()['인사']).toBe('안녕하세요')
  })
})

describe('보내는 흐름', () => {
  const box = (c: Core, o: { flush?: () => Promise<string | null>; clock?: () => number } = {}) => {
    const seen: (string | number)[] = []
    const panel = { open: () => {}, close: () => void seen.push('close'), tell: () => {}, stay: () => {}, said: (x: number) => void seen.push(x) }
    const out = new Outbox({ records: { core: () => c, flush: o.flush ?? (async () => null) }, panel, now: o.clock ?? (() => now.getTime()) })
    return { out, seen }
  }
  it('편집 중인 글을 먼저 저장시킨 뒤에 그 뒤에 붙인다', async () => {
    const c = await openCore()
    const e = made(c, '저장한 글')
    const { out, seen } = box(c, { flush: async () => (c.entries.update(e.id, { content: '저장한 글\n방금 친 글' }), null) })
    await out.send([part('붙일 글')], { type: 'entry', id: e.id }, 'line')
    expect(read(c, e.id)).toBe('저장한 글\n방금 친 글\n\n붙일 글')
    expect(seen).toEqual(['close', 0])
  })
  it('저장하지 못하면 아무것도 적지 않고 창을 닫지 않는다', async () => {
    const c = await openCore()
    const e = made(c)
    const { out, seen } = box(c, { flush: async () => '디스크가 가득 찼습니다' })
    await expect(out.send([part('글')], { type: 'entry', id: e.id }, 'line')).rejects.toThrow('디스크가 가득 찼습니다')
    await expect(out.task('할 일')).rejects.toThrow('저장하지 못해')
    expect(read(c, e.id)).toBe(OLD)
    expect(c.entries.journal(DAY)).toBeNull()
    expect(seen).toEqual([])
  })
  it('잠깐 동안만 되돌릴 수 있다', async () => {
    const c = await openCore()
    const e = made(c)
    let clock = now.getTime()
    const { out } = box(c, { clock: () => clock })
    await out.send([part('글')], { type: 'entry', id: e.id }, 'line')
    expect(out.undoable).toContain('보고')
    clock += UNDO_MS
    expect(out.undoable).toBeNull()
    await out.undo(true)
    expect(read(c, e.id)).toBe(`${OLD}\r\n글`)
    await out.send([part('또')], { type: 'entry', id: e.id }, 'line')
    await out.undo(true)
    expect(read(c, e.id)).toBe(`${OLD}\r\n글`)
  })
})
