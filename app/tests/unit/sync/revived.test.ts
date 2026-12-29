/**
 * 지운 것을 가리키는 기록을 받으면 그 연결을 비운다.
 * 그런데 다른 컴퓨터가 그것을 고쳐 되살아나면, 비운 연결도 돌아와야 두 컴퓨터가 같아진다
 */
import { describe, expect, it } from 'vitest'
import { type Pc, settle, team } from './team'

const builtin = (p: Pc): string => p.core.templates.list()[0]!.id
interface Case {
  make(a: Pc): string
  point(a: Pc, id: string): void
  erase(b: Pc, id: string): void
  edit(a: Pc, id: string): void
  see(p: Pc): unknown
}
const cases: Record<string, Case> = {
  '상위 기록': {
    make: (a) => a.core.entries.create({ title: '상위' }).id,
    point: (a, id) => { a.core.entries.create({ title: '하위', content: '글', parentId: id }) },
    erase: (b, id) => { b.core.entries.remove([id]); b.core.purge([id]) },
    edit: (a, id) => { a.core.entries.update(id, { content: '고침' }) },
    see: (p) => p.core.db.all("SELECT parent_id AS x, content FROM entries WHERE title = '하위'")
  },
  '기록의 프로젝트': {
    make: (a) => a.core.projects.create({ name: '과제' }).id,
    point: (a, id) => { a.core.entries.create({ title: '하위', content: '글', projectId: id }) },
    erase: (b, id) => { b.core.projects.remove(id) },
    edit: (a, id) => { a.core.projects.update(id, { name: '고침' }) },
    see: (p) => p.core.db.all("SELECT project_id AS x, content FROM entries WHERE title = '하위'")
  },
  '상위 프로젝트': {
    make: (a) => a.core.projects.create({ name: '과제' }).id,
    point: (a, id) => { a.core.projects.create({ name: '하위', parentId: id }) },
    erase: (b, id) => { b.core.projects.remove(id) },
    edit: (a, id) => { a.core.projects.update(id, { name: '고침' }) },
    see: (p) => p.core.db.all("SELECT parent_id AS x FROM projects WHERE name = '하위'")
  },
  '반복 틀의 프로젝트': {
    make: (a) => a.core.projects.create({ name: '과제' }).id,
    point: (a, id) => { a.core.recurring.create({ templateId: builtin(a), projectId: id, recurType: 'daily' }) },
    erase: (b, id) => { b.core.projects.remove(id) },
    edit: (a, id) => { a.core.projects.update(id, { name: '고침' }) },
    see: (p) => p.core.recurring.list().map((r) => ({ x: r.projectId, type: r.recurType }))
  },
  '반복 틀의 템플릿': {
    make: (a) => a.core.templates.save({ name: '틀', content: '내용' }).id,
    point: (a, id) => { a.core.recurring.create({ templateId: id, recurType: 'daily' }) },
    erase: (b, id) => { b.core.templates.remove(id) },
    edit: (a, id) => { a.core.templates.save({ id, name: '고침', content: '내용' }) },
    // 템플릿이 없으면 반복 틀도 있을 수 없다
    see: (p) => [{ x: p.core.recurring.list()[0]?.templateId ?? null, n: p.core.recurring.list().length }]
  },
  '기록의 속성': {
    make: (a) => a.core.properties.saveDef({ name: '담당', type: 'text' }).id,
    point: (a, id) => { a.core.properties.setValue(a.core.entries.create({ title: '하위', content: '글' }).id, id, '값') },
    erase: (b, id) => { b.core.properties.removeDef(id) },
    edit: (a, id) => { a.core.properties.saveDef({ id, name: '고침', type: 'text' }) },
    see: (p) => [{ x: p.core.db.get('SELECT property_id AS x FROM property_values')?.['x'] ?? null, v: p.core.db.all('SELECT value FROM property_values') }]
  }
}
/** 비운 채로 남아 있는 것 */
const kept = (p: Pc): number => p.store.metas('cut/').size
async function begin(name: string): Promise<{ a: Pc; b: Pc; id: string }> {
  const { make, point, erase, see } = cases[name]!
  const [a, b] = await team(['a', 'b']) as [Pc, Pc]
  const id = make(a)
  await settle(a, b)
  point(a, id)
  await a.sync()
  erase(b, id)
  await b.sync()
  expect(see(b)).toMatchObject([{ x: null }])
  expect(kept(b)).toBe(1)
  return { a, b, id }
}
const same = async (a: Pc, b: Pc): Promise<void> => {
  await settle(a, b)
  expect(texts(b)).toEqual(texts(a))
  for (const p of [a, b]) {
    expect((await p.sync()).sent).toBe(0)
    expect(p.store.dirty(10)).toEqual([])
  }
}
const texts = (p: Pc): unknown => ['entries', 'projects', 'recurring_templates', 'property_values'].map((t) => p.core.db.all(`SELECT * FROM ${t} ORDER BY 1`)
  .map(({ created_at: _c, updated_at: _u, ...r }) => r))

describe('지운 것이 되살아날 때', () => {
  it.each(Object.keys(cases))('%s: 다른 컴퓨터가 고쳐 되살아나면 비워 둔 것이 돌아온다', async (name) => {
    const { a, b, id } = await begin(name)
    const { edit, see } = cases[name]!
    edit(a, id)
    await same(a, b)
    expect(see(a)).toMatchObject([{ x: id }])
    expect(see(b)).toEqual(see(a))
    const edited = (p: Pc): unknown => p.core.db.all('SELECT updated_at FROM entries')
    expect(edited(b)).toEqual(edited(a))
    expect(kept(b)).toBe(0)
  })
  it.each(Object.keys(cases))('%s: 되살아나지 않으면 어디에서나 비워진다', async (name) => {
    const { a, b } = await begin(name)
    await same(a, b)
    expect(cases[name]!.see(a)).toMatchObject([{ x: null }])
  })
  it('지운 컴퓨터에서 프로젝트 지우기를 실행 취소해도 돌아온다', async () => {
    const [a, b] = await team(['a', 'b']) as [Pc, Pc]
    const id = a.core.projects.create({ name: '과제' }).id
    await settle(a, b)
    a.core.entries.create({ title: '하위', content: '글', projectId: id })
    await a.sync()
    const undo = b.core.projects.remove(id)!
    await b.sync()
    b.core.projects.undoRemove(undo)
    await same(b, a)
    for (const p of [a, b]) expect(cases['기록의 프로젝트']!.see(p)).toEqual([{ x: id, content: '글' }])
  })
  it('비운 뒤에 이 컴퓨터에서 고친 기록은 고친 대로 둔다', async () => {
    const { a, b, id } = await begin('기록의 프로젝트')
    const entry = b.core.entries.list({})[0]!.id
    b.core.entries.update(entry, { content: '글\nb에서 더 씀' })
    a.core.projects.update(id, { name: '고침' })
    await same(a, b)
    expect(b.core.entries.get(entry)!.content).toBe('글\nb에서 더 씀')
  })
  it('되돌리는 도중에 꺼져도 다음에 이어서 되돌린다', async () => {
    const { a, b, id } = await begin('기록의 프로젝트')
    a.core.projects.update(id, { name: '고침' })
    await a.sync()
    let cut = true
    for (let k = 1; cut; k++) {
      let n = 0
      b.stop = () => ++n >= k
      cut = await b.sync().then(() => false, () => true)
      b.stop = () => false
      if (cut && !kept(b)) break
    }
    await same(a, b)
    expect(cases['기록의 프로젝트']!.see(b)).toEqual([{ x: id, content: '글' }])
  })
})
