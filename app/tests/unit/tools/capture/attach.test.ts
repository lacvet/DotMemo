/** 찍은 그림 붙이기. 이미 있는 글은 한 글자도 바뀌지 않아야 한다 */
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { attach, checkPng, mention, mentionOrDrop, store } from '../../../../src/main/tools/capture/attach'
import { places } from '../../../../src/main/tools/common/attach'
import { openCore, PNG } from '../../services/helpers'

const png = new Uint8Array(PNG)
const now = new Date(2026, 11, 24, 9, 5, 7)
const DAY = '2026-12-24'
const NAME = 'capture_20261224_090507'

describe('찍은 그림 붙이기', () => {
  it('오늘 일지가 없으면 만들고 끝에 붙인다', async () => {
    const c = await openCore()
    const { place } = attach(c, { png, layers: null }, { type: 'journal' }, now)
    const e = c.entries.journal(DAY)!
    expect(place).toEqual({ id: e.id, title: e.title })
    expect(e.content.endsWith(`> ⚡ 09:05\n\n![${NAME}](${e.id}/${NAME}.png)`)).toBe(true)
    expect(existsSync(join(c.paths.attachments, e.id, `${NAME}.png`))).toBe(true)
  })
  it('있던 글과 줄바꿈 방식은 그대로다', async () => {
    const c = await openCore()
    const old = '첫 줄\r\n\r\n- [ ] 할 일  \r\n'
    const e = c.entries.create({ title: '보고', content: old })
    attach(c, { png, layers: null }, { type: 'entry', id: e.id }, now)
    const after = c.entries.require(e.id).content
    expect(after).toBe(`${old}\r\n![${NAME}](${e.id}/${NAME}.png)`)
  })
  it('같은 때에 두 번 붙여도 앞의 그림을 덮지 않는다', async () => {
    const c = await openCore()
    const e = c.entries.create({ title: '보고', content: '' })
    attach(c, { png, layers: null }, { type: 'entry', id: e.id }, now)
    attach(c, { png, layers: null }, { type: 'entry', id: e.id }, now)
    expect(new Set(c.attachments.list(e.id).map((a) => a.ref)).size).toBe(2)
  })
  it('할 일은 글만 목록에 보이고 그림은 다음 줄에 있다', async () => {
    const c = await openCore()
    attach(c, { png, layers: null }, { type: 'task', text: ' 견적서  확인 ' }, now)
    const e = c.entries.journal(DAY)!
    expect(e.content).toContain(`- [ ] 견적서 확인 >${DAY}\n  ![${NAME}](${e.id}/${NAME}.png)`)
    expect(c.tasks.list({}).map((t) => t.text)).toEqual(['견적서 확인'])
    expect(() => attach(c, { png, layers: null }, { type: 'task', text: '  ' }, now)).toThrow('할 일을 입력하세요')
  })
  it('편집을 막아 둔 일지는 두고 새 기록에 남긴다', async () => {
    const c = await openCore()
    const day = c.entries.journal(DAY, true)!
    c.entries.update(day.id, { isLocked: true })
    const before = c.entries.require(day.id).content
    const { place } = attach(c, { png, layers: null }, { type: 'journal' }, now)
    expect(place.id).not.toBe(day.id)
    expect(c.entries.require(place.id).content).toBe(`> ⚡ 09:05\n\n![${NAME}](${place.id}/${NAME}.png)`)
    expect(c.entries.require(day.id).content).toBe(before)
    expect(() => attach(c, { png, layers: null }, { type: 'task', text: '확인' }, now)).toThrow('잠겨')
  })
  it('막아 둔 기록과 휴지통의 기록에는 붙이지 않고 파일도 남기지 않는다', async () => {
    const c = await openCore()
    const locked = c.entries.create({ title: '막음', content: '' })
    c.entries.update(locked.id, { isLocked: true })
    const gone = c.entries.create({ title: '버림', content: '' })
    c.entries.remove([gone.id])
    expect(() => attach(c, { png, layers: null }, { type: 'entry', id: locked.id }, now)).toThrow('막아 둔')
    expect(() => attach(c, { png, layers: null }, { type: 'entry', id: gone.id }, now)).toThrow('휴지통')
    expect(c.attachments.list(locked.id)).toEqual([])
    expect(c.attachments.list(gone.id)).toEqual([])
  })
  it('본문에 적지 못하면 찍은 그림을 휴지통에도 남기지 않는다', async () => {
    const c = await openCore()
    const e = c.entries.create({ title: '회의', content: '' })
    vi.spyOn(c.entries, 'update').mockImplementation(() => { throw new Error('저장 실패') })
    expect(() => attach(c, { png, layers: null }, { type: 'entry', id: e.id }, now)).toThrow('저장 실패')
    expect(c.attachments.list(e.id)).toEqual([])
    expect(c.attachments.trash()).toEqual([])
  })
  it('그림이 아니면 받지 않는다', () => {
    expect(() => checkPng(new Uint8Array([1, 2, 3]))).toThrow('그림을 받지 못했습니다')
    expect(() => checkPng('png')).toThrow()
    expect(() => checkPng(png)).not.toThrow()
  })
})

describe('붙일 기록 찾기', () => {
  it('적은 글이 없으면 최근에 본 것부터, 있으면 제목에서 찾는다', async () => {
    const c = await openCore()
    const [a, b] = ['주간 보고', '월간 보고'].map((title) => c.entries.create({ title, content: '' }))
    c.entries.create({ title: '회의', content: '' })
    c.settings.setMany({ recent_entry_ids: b!.id })
    expect(places(c, '')[0]).toEqual({ id: b!.id, title: '월간 보고' })
    expect(places(c, '주간보고').map((x) => x.id)).toEqual([a!.id])
    expect(places(c, '없는 말')).toEqual([])
  })
})
describe('넣으려던 본문이 없어졌을 때', () => {
  const made = async (): Promise<{ c: Awaited<ReturnType<typeof openCore>>; id: string; a: ReturnType<typeof store> }> => {
    const c = await openCore()
    const { id } = c.entries.create({ title: '보고', content: '글\r\n' })
    return { c, id, a: store(c, id, { png, layers: null }, now) }
  }
  it('이미 저장한 그림을 그 기록의 끝에 적는다', async () => {
    const { c, id, a } = await made()
    expect(mention(c, a)).toEqual({ id, title: '보고' })
    expect(c.entries.require(id).content).toBe(`글\r\n\r\n![${NAME}](${id}/${NAME}.png)`)
  })
  it('편집을 막아 두었으면 본문은 그대로다. 그림을 만든 창이 남아 있을 때만 첨부를 치운다', async () => {
    const { c, id, a } = await made()
    c.entries.update(id, { isLocked: true })
    expect(() => mention(c, a)).toThrow('편집을 막아 둔 기록입니다')
    expect(c.attachments.list(id)).toHaveLength(1)
    expect(() => mentionOrDrop(c, a)).toThrow('편집을 막아 둔 기록입니다')
    expect(c.attachments.list(id)).toHaveLength(0)
    expect(existsSync(join(c.paths.attachments, id, `${NAME}.png`))).toBe(false)
    expect(c.entries.require(id).content).toBe('글\r\n')
  })
})
