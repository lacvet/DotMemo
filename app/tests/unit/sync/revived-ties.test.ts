/** 되살아난 기록의 연결(상위, 프로젝트, 속성), 어긋난 시계, 지운 뒤 다시 만든 일지, 합치기 */
import { existsSync, renameSync, rmSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { todayId } from '../../../src/main/repos/entries'
import { mergeEntries } from '../../../src/main/repos/merge-entries'
import { age, purge, remind, same, see } from './revived-kit'
import { attach, home, later, type Pc, settle, team, view, write } from './team'

const two = async (): Promise<[Pc, Pc]> => await team(['a', 'b']) as [Pc, Pc]
/** 만든 때를 적는 컴퓨터의 시계가 어긋났다 */
const born = (p: Pc, id: string, hours: number): void => {
  const at = Date.parse(p.core.db.get<{ created_at: string }>('SELECT created_at FROM entries WHERE id = ?', [id])!.created_at)
  p.core.db.run('UPDATE entries SET created_at = ? WHERE id = ?', [new Date(at + hours * 3_600_000).toISOString(), id])
}

describe('지운 컴퓨터에서 가리키던 것까지 지웠을 때', () => {
  const field = (p: Pc, id: string, name: string): unknown => p.core.db.get<Record<string, unknown>>(`SELECT ${name} AS x FROM entries WHERE id = ?`, [id])?.['x']
  it('상위 기록이 나중에 되살아나면 다시 그 아래에 놓인다', async () => {
    const [a, b] = await two()
    const top = write(a, { title: '상위', content: '상위 글' })
    const id = write(a, { title: '하위', content: '글' })
    a.core.entries.update(id, { parentId: top })
    await settle(a, b)
    purge(b, id)
    purge(b, top)
    a.core.entries.update(id, { content: '고침' })
    await a.sync()
    await b.sync()
    a.core.entries.update(top, { content: '상위도 고침' })
    await same(a, b)
    for (const p of [a, b]) expect([see(p, id), field(p, id, 'parent_id')]).toEqual([['고침', [], []], top])
  })
  it('프로젝트가 나중에 되살아나면 다시 그 프로젝트에 놓인다', async () => {
    const [a, b] = await two()
    const top = a.core.projects.create({ name: '과제' }).id
    const id = write(a, { title: '하위', content: '글' })
    a.core.entries.update(id, { projectId: top })
    await settle(a, b)
    purge(b, id)
    b.core.db.run('DELETE FROM projects WHERE id = ?', [top])
    a.core.entries.update(id, { content: '고침' })
    await a.sync()
    await b.sync()
    a.core.projects.update(top, { name: '과제 고침' })
    await same(a, b)
    for (const p of [a, b]) expect([see(p, id), field(p, id, 'project_id')]).toEqual([['고침', [], []], top])
  })
  it('속성이 나중에 되살아나면 값도 돌아온다', async () => {
    const [a, b] = await two()
    const id = write(a, { title: '회의', content: '글' })
    a.core.db.run("INSERT INTO property_defs (id, name, type) VALUES ('p1', '담당', 'text')")
    a.core.db.run("INSERT INTO property_values (entry_id, property_id, value) VALUES (?, 'p1', '김')", [id])
    await settle(a, b)
    purge(b, id)
    b.core.db.run("DELETE FROM property_defs WHERE id = 'p1'")
    a.core.entries.update(id, { content: '고침' })
    await a.sync()
    await b.sync()
    a.core.db.run("UPDATE property_defs SET name = '담당자' WHERE id = 'p1'")
    await same(a, b)
    for (const p of [a, b]) expect(p.core.db.all('SELECT value FROM property_values WHERE entry_id = ?', [id])).toEqual([{ value: '김' }])
  })
})

describe('컴퓨터의 시계가 어긋났을 때', () => {
  it('지운 컴퓨터의 시계가 늦어도 첨부와 알림이 남는다', async () => {
    for (const first of ['a', 'b'] as const) for (const isToday of [false, true]) {
      const [a, b] = await two()
      const id = write(a, { ...(isToday && { id: todayId('2026-01-05') }), title: '회의', content: '글' })
      born(a, id, 24 * 30)
      attach(a, id, '원본', '메모.txt')
      remind(a, id)
      await settle(a, b)
      a.core.entries.update(id, { content: '고침' })
      if (first === 'a') await a.sync()
      purge(b, id)
      await same(b, a)
      for (const p of [a, b]) expect(see(p, id), `${first} ${isToday}`).toEqual(['고침', ['메모.txt=원본'], ['회신']])
    }
  })
  it('일지를 다시 만든 컴퓨터의 시계가 늦어도 예전 첨부가 붙지 않는다', async () => {
    for (const maker of [0, 1]) {
      const pcs = await two()
      const [a, b] = pcs
      const id = write(a, { id: todayId('2026-01-05'), title: '일지', content: '글' })
      attach(a, id, '예전')
      remind(a, id)
      await settle(a, b)
      purge(b, id)
      await same(b, a)
      write(pcs[maker]!, { id, title: '일지', content: '새 일지' })
      born(pcs[maker]!, id, -24 * 30)
      await same(a, b)
      for (const p of pcs) expect(see(p, id)).toEqual(['새 일지', [], []])
    }
  })
})

describe('지운 뒤 다시 만든 일지', () => {
  it('셋째 컴퓨터가 다시 만들고 다시 지워도, 되살아난 일지에 예전 첨부가 붙지 않는다', async () => {
    const [a, b, c] = await team(['a', 'b', 'c']) as [Pc, Pc, Pc]
    const id = write(a, { id: todayId('2026-01-05'), title: '일지', content: '글' })
    attach(a, id, '예전')
    remind(a, id)
    await settle(a, b, c)
    purge(b, id)
    await same(b, a, c)
    later(1)
    write(c, { id, title: '일지', content: '새 일지' })
    attach(c, id, '새 첨부')
    await same(c, a, b)
    later(2)
    a.core.entries.update(id, { content: '새 일지 고침' })
    purge(c, id)
    await c.sync()
    await b.sync()
    await same(a, b, c)
    for (const p of [a, b, c]) expect(see(p, id)).toEqual(['새 일지 고침', ['표.xlsx=새 첨부'], []])
  })
  it('두 컴퓨터가 모두 지웠고 한쪽 파일이 늦게 와도, 다시 만든 일지에 예전 첨부가 붙지 않는다', async () => {
    for (const count of [2, 3]) for (const isBack of [false, true]) {
      const pcs = await team(['a', 'b', 'c'].slice(0, count))
      const [first, b, last] = [pcs[0]!, pcs[1]!, pcs.at(-1)!]
      const id = write(first, { id: todayId('2026-01-05'), title: '일지', content: '글' })
      attach(first, id, '예전')
      remind(first, id)
      await settle(...pcs)
      later(1)
      // 두 대면 A와 B가, 세 대면 C와 B가 지운다. 늦는 쪽은 B가 지운 것도 안다
      const [late, maker] = count === 2 ? [first, b] : [last, first]
      purge(late, id)
      purge(b, id)
      for (const p of new Set([b, first, late])) await p.sync()
      later(1)
      write(maker, { id, title: '일지', content: '새 일지' })
      attach(maker, id, '새 첨부', '새.txt')
      renameSync(home(late), `${home(late)}-늦음`)
      await maker.sync()
      renameSync(`${home(late)}-늦음`, home(late))
      await same(...(isBack ? pcs.toReversed() : pcs))
      for (const p of pcs) expect(see(p, id), `${count}대 ${p.name} ${isBack}`).toEqual(['새 일지', ['새.txt=새 첨부'], []])
    }
  })
  it('다시 만든 일지를 만든 컴퓨터가 고치는 동안 다른 컴퓨터가 지우면, 새 첨부가 남는다', async () => {
    const [a, b] = await two()
    const id = write(a, { id: todayId('2026-01-05'), title: '일지', content: '글' })
    attach(a, id, '예전')
    await settle(a, b)
    purge(b, id)
    await same(b, a)
    write(a, { id, title: '일지', content: '새 일지' })
    attach(a, id, '새 첨부')
    await a.sync()
    await b.sync()
    // A는 B가 받은 줄 모른 채 고친다
    a.core.entries.update(id, { content: '새 일지 고침' })
    await a.sync()
    purge(b, id)
    await same(b, a)
    for (const p of [a, b]) expect(see(p, id)).toEqual(['새 일지 고침', ['표.xlsx=새 첨부'], []])
  })
})

describe('파일이 아직 없는 첨부', () => {
  it('그 기록을 다른 기록에 합쳐도 파일이 오면 두 컴퓨터에서 모두 열린다', async () => {
    const [a, b] = await two()
    const id = write(a, { title: '회의', content: '글' })
    attach(a, id, '원본', '메모.txt')
    await settle(a, b)
    a.core.entries.update(id, { content: '고침' })
    await a.sync()
    purge(b, id)
    const files = [a, b].map((p) => home(p, 'files')).filter(existsSync)
    for (const f of files) renameSync(f, `${f}-없음`)
    await b.sync()
    const into = write(b, { title: '모음', content: '모음 글' })
    mergeEntries(b.core, [into, id])
    for (const f of files) {
      rmSync(f, { recursive: true, force: true })
      renameSync(`${f}-없음`, f)
    }
    for (let i = 0; i < 4; i++) for (const p of [b, a]) {
      later(1)
      for (const x of [id, into]) age(p, x)
      await p.sync()
    }
    await same(b, a)
    for (const p of [a, b]) expect([view(p, into), view(p, id)]).toEqual([['메모.txt=원본'], ['메모.txt=원본']])
  })
})
