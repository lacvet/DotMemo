// 보던 자리: 숫자만 적고, 줄이 밀려도 찾고, 지운 기록과 오래된 값은 남기지 않는다
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { savePlace } from '../../src/main/repos/places'
import { mergeInto } from '../../src/main/services/data/merge'
import { stageSource } from '../../src/main/services/data/source'
import { dayNumber, hashLine, keepPlaces, lineOfPlace, placeOf, putPlace } from '../../src/shared/places'
import { localDate } from '../../src/shared/text'
import { openCore, service, tempDir } from './services/helpers'

const at = (line: number, text: string, part = 0) => ({ line, part, hash: hashLine(text) })
describe('값의 모양', () => {
  it('적고, 바꾸고, 지운다', () => {
    let raw = putPlace('', 'a', at(3, '가'), 100)
    raw = putPlace(raw, 'b', at(5, '나', 500), 100)
    expect(placeOf(raw, 'a', 100)).toEqual(at(3, '가'))
    expect(placeOf(raw, 'b', 100)).toEqual(at(5, '나', 500))
    raw = putPlace(raw, 'a', at(9, '다'), 101)
    expect(placeOf(raw, 'a', 101)).toEqual(at(9, '다'))
    expect(JSON.parse(raw)).toHaveLength(2)
    expect(putPlace(putPlace(raw, 'a', null, 101), 'b', null, 101)).toBe('')
  })
  it('200개까지, 30일 동안만 남긴다', () => {
    let raw = ''
    for (let i = 0; i < 250; i++) raw = putPlace(raw, `n${i}`, at(i, 'x'), 100)
    expect(JSON.parse(raw)).toHaveLength(200)
    expect(placeOf(raw, 'n49', 100)).toBeNull()
    expect(placeOf(raw, 'n50', 100)).not.toBeNull()
    expect(placeOf(raw, 'n50', 130)).not.toBeNull()
    expect(placeOf(raw, 'n50', 131)).toBeNull()
    expect(JSON.parse(putPlace(raw, 'new', at(1, 'x'), 131))).toHaveLength(1)
  })
  it('깨진 값이 있어도 멈추지 않는다', () => {
    for (const raw of [undefined, '', '{', 'null', '{"a":1}', '[1,"x",["a"],["a",1,2,3,"본문"],["a",-1,0,0,100]]']) expect(placeOf(raw, 'a', 100)).toBeNull()
    expect(keepPlaces('[["a",1,2,3,100],["b",1,2,3,100]]', (id) => id === 'b', 100)).toBe('[["b",1,2,3,100]]')
  })
  it('줄이 밀리면 같은 글이 있는 가까운 줄을, 없어졌으면 null을 준다', () => {
    const p = at(2, '셋째 줄')
    expect(lineOfPlace('하나\n둘\n셋째 줄\n넷', p)).toBe(2)
    expect(lineOfPlace('하나\r\n둘\r\n셋째 줄\r\n넷', p)).toBe(2)
    expect(lineOfPlace('새 줄\n새 줄\n하나\n둘\n셋째 줄', p)).toBe(4)
    expect(lineOfPlace('셋째 줄', p)).toBe(0)
    expect(lineOfPlace('셋째 줄\n가\n나\n셋째 줄', p)).toBe(3)
    expect(lineOfPlace('하나\n둘\n바뀐 줄', p)).toBeNull()
    expect(lineOfPlace('', p)).toBeNull()
  })
})

describe('저장', () => {
  it('숫자만 적고 본문과 고친 때를 건드리지 않는다', async () => {
    const c = await openCore()
    const e = c.entries.create({ title: '비밀 회의', content: '남에게 보이면 안 되는 글' })
    savePlace(c, e.id, { ...at(0, e.content, 20), text: '새어 나간 글' } as never)
    const raw = c.settings.get('v5_places')
    expect(JSON.parse(raw)).toEqual([[e.id, 0, 20, hashLine(e.content), dayNumber()]])
    expect(raw).not.toMatch(/[가-힣]/)
    expect(c.entries.get(e.id)).toMatchObject({ content: e.content, updatedAt: e.updatedAt })
  })
  it('오늘 일지의 자리는 적지 않는다', async () => {
    const c = await openCore()
    const today = c.entries.journal(localDate(), true)!
    savePlace(c, today.id, at(4, '글'))
    expect(c.settings.get('v5_places')).toBe('')
    c.entries.update(today.id, { title: '바꾼 제목' })
    savePlace(c, today.id, at(4, '글'))
    expect(c.settings.get('v5_places')).toBe('')
  })
  it('영구 삭제하면 함께 지우고, 휴지통에 있는 동안에는 남긴다', async () => {
    const c = await openCore()
    const [a, b] = [c.entries.create({ title: 'a' }), c.entries.create({ title: 'b' })]
    for (const e of [a, b]) savePlace(c, e.id, at(1, '글'))
    c.entries.remove([a.id])
    expect(placeOf(c.settings.get('v5_places'), a.id)).not.toBeNull()
    c.purge([a.id])
    expect(c.settings.get('v5_places')).not.toContain(a.id)
    expect(placeOf(c.settings.get('v5_places'), b.id)).not.toBeNull()
    // 늦게 온 저장도 없는 기록의 자리를 되살리지 않는다
    savePlace(c, a.id, at(1, '글'))
    expect(c.settings.get('v5_places')).not.toContain(a.id)
    c.entries.remove([b.id])
    c.emptyTrash()
    expect(c.settings.get('v5_places')).toBe('')
  })
})

it('다른 컴퓨터의 자료를 가져와도 보던 자리는 가져오지 않는다', async () => {
  const src = await openCore()
  const e = src.entries.create({ title: '긴 기록', content: '글' })
  savePlace(src, e.id, at(0, '글'))
  src.settings.setMany({ v5_link_check: '예' })
  const zip = join(tempDir(), '백업.zip')
  await service(src).create(zip)
  const dst = await openCore()
  await mergeInto({ dataDir: dst.paths.dataDir, source: (await stageSource(zip, tempDir()))! })
  expect(dst.entries.get(e.id)?.content).toBe('글')
  expect(dst.settings.get('v5_link_check')).toBe('예')
  expect(dst.settings.get('v5_places')).toBe('')
})
