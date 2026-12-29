/** 한 컴퓨터가 영구 삭제한 기록을 다른 컴퓨터가 고쳐 되살아날 때, 첨부와 알림도 함께 남는지 본다 */
import { cpSync, existsSync, renameSync, rmSync, utimesSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { attach, days, fileIn, home, later, link, type Pc, save, settle, slot, team, view, waiting, write } from './team'
import { openCore, tempDir } from '../services/helpers'

const remind = (p: Pc, entryId: string, title: string): string => p.core.reminders.create({ entryId, title, remindAt: '2030-01-01T09:00:00Z' }).id
const reminders = (p: Pc): unknown[] => p.core.db.all('SELECT entry_id, title, remind_at, is_done FROM reminders ORDER BY title')
const purge = (p: Pc, id: string): void => {
  p.core.entries.remove([id])
  p.core.purge([id])
}
const see = (p: Pc, id: string): unknown => ({ 본문: p.core.entries.get(id)?.content ?? null, 첨부: view(p, id), 알림: reminders(p).map((r) => (r as { title: string }).title) })
/** 모두 같고, 더 오갈 것이 없다 */
const same = async (...pcs: Pc[]): Promise<void> => {
  await settle(...pcs)
  for (const p of pcs) {
    expect((await p.sync()).sent).toBe(0)
    expect(p.store.dirty(10)).toEqual([])
    expect([p.store.metas('back/').size, waiting(p)]).toEqual([0, 0])
    expect(reminders(p)).toEqual(reminders(pcs[0]!))
  }
}
/** 방금 바뀐 폴더에 없는 파일은 다른 프로그램이 저장하는 중으로 보고 기다린다. 폴더의 시각은 진짜 시계를 따른다 */
const age = (p: Pc, id: string): void => {
  const dir = join(p.core.paths.attachments, id)
  const old = Date.now() / 1000 - 600
  if (existsSync(dir)) utimesSync(dir, old, old)
}
const drop = (p: Pc, id: string, name = '표.xlsx'): void => { p.core.attachments.remove(p.core.attachments.list(id).find((x) => x.fileName === name)!.id) }
const unremind = (p: Pc, title = '회신'): void => { p.core.reminders.remove(p.core.db.get<{ id: string }>('SELECT id FROM reminders WHERE title = ?', [title])!.id) }
/** 어떤 차례로 맞춰도 같아야 한다 */
const ORDERS = [[0, 1, 2], [1, 0, 2], [1, 2, 0], [2, 1, 0], [0, 2, 1], [2, 0, 1]]
async function begin(names = ['a', 'b']): Promise<{ pcs: Pc[]; id: string }> {
  const pcs = await team(names)
  const id = write(pcs[0]!, { title: '회의', content: '글' })
  attach(pcs[0]!, id, '견적')
  attach(pcs[0]!, id, '말소리', '녹음.m4a')
  remind(pcs[0]!, id, '회신')
  await settle(...pcs)
  return { pcs, id }
}
const PARTS = ['녹음.m4a=말소리', '표.xlsx=견적']
const edited = { 본문: '고침', 첨부: PARTS, 알림: ['회신'] }

describe('영구 삭제한 기록이 되살아날 때', () => {
  for (const sent of [false, true]) for (const first of ['고친 쪽', '지운 쪽'] as const) {
    it(`${sent ? '고친 것을 올린 뒤에 지우고, ' : ''}${first}이 먼저 맞춰도 첨부와 알림이 남는다`, async () => {
      const { pcs: [a, b], id } = await begin() as { pcs: [Pc, Pc]; id: string }
      a.core.entries.update(id, { content: '고침' })
      if (sent) await a.sync()
      purge(b, id)
      await same(...(first === '고친 쪽' ? [a, b] : [b, a]))
      for (const p of [a, b]) expect(see(p, id)).toEqual(edited)
      expect(a.core.attachments.trash()).toEqual([])
      // 다시 지우면 두 컴퓨터에서 모두 없어진다
      purge(b, id)
      await same(b, a)
      for (const p of [a, b]) expect(see(p, id)).toEqual({ 본문: null, 첨부: [], 알림: [] })
    })
  }
  it('다른 컴퓨터가 휴지통에서 되돌린 기록을 30일이 지나 저절로 비워도 첨부가 남는다', async () => {
    const { pcs: [a, b], id } = await begin() as { pcs: [Pc, Pc]; id: string }
    b.core.entries.remove([id])
    b.core.db.run("UPDATE entries SET deleted_at = '2025-01-01T00:00:00.000Z' WHERE id = ?", [id])
    await settle(b, a)
    a.core.entries.restore([id])
    expect(b.core.emptyTrash(30)).toBe(1)
    await same(a, b)
    for (const p of [a, b]) expect(see(p, id)).toEqual({ ...edited, 본문: '글' })
  })
  it('아무도 고치지 않았으면 두 컴퓨터에서 모두 지운다', async () => {
    const { pcs, id } = await begin()
    purge(pcs[1]!, id)
    await same(...pcs)
    for (const p of pcs) {
      expect(see(p, id)).toEqual({ 본문: null, 첨부: [], 알림: [] })
      expect(p.core.attachments.trash()).toEqual([])
    }
  })
  it('따로 지운 첨부와 알림은 기록과 함께 돌아오지 않는다', async () => {
    const { pcs: [a, b], id } = await begin() as { pcs: [Pc, Pc]; id: string }
    b.core.attachments.remove(b.core.attachments.list(id).find((x) => x.fileName === '표.xlsx')!.id)
    const extra = remind(b, id, '지울 알림')
    await settle(b, a)
    b.core.reminders.remove(extra)
    await settle(b, a)
    later(1)
    a.core.entries.update(id, { content: '고침' })
    purge(b, id)
    await same(a, b)
    for (const p of [a, b]) expect(see(p, id)).toEqual({ ...edited, 첨부: ['녹음.m4a=말소리'] })
  })
  it('세 대가 함께 써도 같다', async () => {
    for (const order of ORDERS) {
      const { pcs, id } = await begin(['a', 'b', 'c'])
      pcs[0]!.core.entries.update(id, { content: '고침' })
      purge(pcs[1]!, id)
      await same(...order.map((i) => pcs[i]!))
      for (const p of pcs) expect(see(p, id)).toEqual(edited)
    }
  })
  it('두 컴퓨터가 서로의 것을 받기 전에 저마다 올렸어도 남는다', async () => {
    const { pcs: [a, far], id } = await begin() as { pcs: [Pc, Pc]; id: string }
    // 클라우드 드라이브처럼 컴퓨터마다 폴더의 사본을 본다
    const copy = join(tempDir(), 'copy')
    cpSync(a.folder.root, copy, { recursive: true })
    const b = await link('b', far.core, copy, far.folder.device, false)
    const deliver = (from: Pc, to: Pc): void => {
      const into = join(to.folder.root, 'devices', from.folder.device)
      rmSync(into, { recursive: true, force: true })
      cpSync(home(from), into, { recursive: true })
    }
    a.core.entries.update(id, { content: '고침' })
    purge(b, id)
    await a.sync()
    await b.sync()
    for (let i = 0; i < 4; i++) {
      deliver(a, b)
      await b.sync()
      deliver(b, a)
      await a.sync()
    }
    for (const p of [a, b]) {
      expect(see(p, id)).toEqual(edited)
      expect((await p.sync()).sent).toBe(0)
    }
  })
  it('되살리는 도중에 앱을 꺼도 다음에 이어서 되찾는다', async () => {
    let cut = 0
    for (let k = 1; k <= 40; k++) {
      const { pcs: [a, b], id } = await begin() as { pcs: [Pc, Pc]; id: string }
      a.core.entries.update(id, { content: '고침' })
      await a.sync()
      purge(b, id)
      let n = 0
      b.stop = () => ++n >= k
      const done = await b.sync().then(() => true, () => false)
      b.stop = () => false
      if (!done) cut++
      await same(a, b)
      for (const p of [a, b]) expect(see(p, id), `${k}번째에서 멈춤`).toEqual(edited)
      if (done) break
    }
    expect(cut).toBeGreaterThan(5)
  })
  it('폴더에 파일이 없으면 고친 컴퓨터가 다시 올려 준다', async () => {
    const { pcs: [a, b], id } = await begin() as { pcs: [Pc, Pc]; id: string }
    a.core.entries.update(id, { content: '고침' })
    await a.sync()
    purge(b, id)
    for (const p of [a, b]) for (const x of ['견적', '말소리']) rmSync(slot(p, x), { force: true })
    await b.sync()
    expect(b.core.entries.get(id)?.content).toBe('고침')
    for (let i = 0; i < 4; i++) {
      await days(1, a, b)
      age(b, id)
    }
    await same(a, b)
    for (const p of [a, b]) expect(see(p, id)).toEqual(edited)
  })
  it('맞추기를 새로 이은 컴퓨터도 되살아난 기록의 첨부를 받는다', async () => {
    const { pcs: [a, b], id } = await begin() as { pcs: [Pc, Pc]; id: string }
    a.core.entries.update(id, { content: '고침' })
    await a.sync()
    purge(b, id)
    await settle(b, a)
    const c = await link('c', await openCore(), a.folder.root)
    await same(c, a, b)
    expect(see(c, id)).toEqual(edited)
  })

  it('되찾을 때 폴더를 잠깐 읽지 못했어도, 읽을 수 있게 되면 파일이 돌아온다', async () => {
    const { pcs: [a, b], id } = await begin() as { pcs: [Pc, Pc]; id: string }
    a.core.entries.update(id, { content: '고침' })
    await a.sync()
    purge(b, id)
    const files = [a, b].map((p) => home(p, 'files')).filter(existsSync)
    for (const f of files) renameSync(f, `${f}-없음`)
    await b.sync()
    for (const f of files) {
      if (existsSync(f)) cpSync(f, `${f}-없음`, { recursive: true })
      rmSync(f, { recursive: true, force: true })
      renameSync(`${f}-없음`, f)
    }
    age(b, id)
    // 고친 컴퓨터가 다시 켜지지 않아도 돌아온다
    await b.sync()
    expect(see(b, id)).toEqual(edited)
    await same(a, b)
    for (const p of [a, b]) expect(see(p, id)).toEqual(edited)
  })
  it('고쳐 저장한 첨부의 예전 내용이 돌아오지 않는다', async () => {
    // 첨부의 id에 따라 차례가 달라지므로 여러 번 본다
    for (let i = 0; i < 12; i++) {
      const { pcs: [a, b], id } = await begin() as { pcs: [Pc, Pc]; id: string }
      save(fileIn(b, id), '고친 견적')
      await settle(b, a)
      a.core.entries.update(id, { content: '고침' })
      await a.sync()
      purge(b, id)
      await same(b, a)
      for (const p of [a, b]) expect(see(p, id)).toEqual({ ...edited, 첨부: ['녹음.m4a=말소리', '표.xlsx=고친 견적'] })
    }
  })
})

const rest = { 본문: '고침', 첨부: ['녹음.m4a=말소리'], 알림: [] }
describe('따로 지운 첨부와 알림은 돌아오지 않는다', () => {
  it('며칠 전에 지운 것을 모르는 컴퓨터가 기록을 고쳤을 때', async () => {
    const { pcs: [a, b], id } = await begin() as { pcs: [Pc, Pc]; id: string }
    drop(b, id)
    unremind(b)
    await b.sync()
    later(3)
    a.core.entries.update(id, { content: '고침' })
    purge(b, id)
    await same(b, a)
    for (const p of [a, b]) expect(see(p, id)).toEqual(rest)
  })
  it('맞추지 않는 동안 먼저 지우고, 나중에 기록까지 지웠을 때', async () => {
    for (const first of [0, 1]) {
      const { pcs, id } = await begin()
      const [a, b] = pcs as [Pc, Pc]
      drop(b, id)
      unremind(b)
      later(14)
      a.core.entries.update(id, { content: '고침' })
      purge(b, id)
      await same(pcs[first]!, pcs[1 - first]!)
      for (const p of [a, b]) expect(see(p, id)).toEqual(rest)
    }
  })
  it('기록이 되살아난 뒤에, 그것을 아직 모르는 컴퓨터가 지웠을 때', async () => {
    const { pcs: [a, b], id } = await begin() as { pcs: [Pc, Pc]; id: string }
    a.core.entries.update(id, { content: '고침' })
    await a.sync()
    purge(b, id)
    await b.sync()
    later(3)
    drop(a, id)
    unremind(a)
    await same(a, b)
    for (const p of [a, b]) expect(see(p, id)).toEqual(rest)
  })
  it('셋째 컴퓨터가 지웠을 때', async () => {
    const { pcs, id } = await begin(['a', 'b', 'c'])
    const [a, b, c] = pcs as [Pc, Pc, Pc]
    drop(c, id)
    unremind(c)
    a.core.entries.update(id, { content: '고침' })
    await a.sync()
    purge(b, id)
    await b.sync()
    await same(c, a, b)
    for (const p of pcs) expect(see(p, id)).toEqual(rest)
  })
})

describe('여러 컴퓨터가 얽혔을 때', () => {
  it('두 컴퓨터가 저마다 영구 삭제한 뒤에 고친 것이 도착해도 남는다', async () => {
    for (const order of ORDERS) {
      const { pcs, id } = await begin(['a', 'b', 'c'])
      const [a, b, c] = pcs as [Pc, Pc, Pc]
      a.core.entries.update(id, { content: '고침' })
      purge(b, id)
      purge(c, id)
      // 고친 것은 두 컴퓨터가 서로의 것을 받은 뒤에야 도착한다
      const before = `${home(a)}-전`
      cpSync(home(a), before, { recursive: true })
      await a.sync()
      renameSync(home(a), `${home(a)}-후`)
      renameSync(before, home(a))
      for (const p of [b, c, b]) await p.sync()
      expect(b.core.entries.get(id)).toBeNull()
      rmSync(home(a), { recursive: true })
      renameSync(`${home(a)}-후`, home(a))
      await same(...order.map((i) => pcs[i]!))
      for (const p of [a, b, c]) expect(see(p, id)).toEqual(edited)
    }
  })
  it('고친 것과 지운 것을 한꺼번에 받은 컴퓨터가 있고, 지운 컴퓨터는 다시 켜지지 않아도 남는다', async () => {
    for (let i = 0; i < 8; i++) {
      const { pcs: [a, b, c], id } = await begin(['a', 'b', 'c']) as { pcs: [Pc, Pc, Pc]; id: string }
      a.core.entries.update(id, { content: '고침' })
      purge(b, id)
      // 서로의 것을 받기 전에 저마다 올렸다
      const hidden = `${home(b)}-늦음`
      renameSync(home(b), hidden)
      await a.sync()
      renameSync(home(a), `${home(a)}-늦음`)
      renameSync(hidden, home(b))
      await b.sync()
      renameSync(`${home(a)}-늦음`, home(a))
      await c.sync()
      await settle(a, c)
      for (const p of [a, c]) expect(see(p, id)).toEqual(edited)
    }
  })
  it('많은 기록을 지우다 꺼지고 며칠 뒤에 이어도 첨부가 모두 남는다', async () => {
    const [a, b] = await team(['a', 'b']) as [Pc, Pc]
    const ids = Array.from({ length: 60 }, (_, i) => write(a, { title: `회의 ${i}`, content: '글' }))
    for (const [i, id] of ids.entries()) attach(a, id, `견적 ${i}`)
    await settle(a, b)
    a.core.db.tx(() => { for (const id of ids) a.core.entries.update(id, { content: '고침' }) })
    b.core.entries.remove(ids)
    b.core.purge(ids)
    let n = 0
    b.stop = () => ++n >= 1
    await expect(b.sync()).rejects.toThrow()
    b.stop = () => false
    later(1)
    await same(b, a)
    for (const p of [a, b]) expect(ids.map((id) => view(p, id))).toEqual(ids.map((_, i) => [`표.xlsx=견적 ${i}`]))
  })
  it('다시 이은 컴퓨터가 고친 기록도 첨부가 남는다', async () => {
    const { pcs: [a, b], id } = await begin() as { pcs: [Pc, Pc]; id: string }
    a.core.entries.update(id, { content: '고침' })
    purge(b, id)
    await b.sync()
    rmSync(home(a), { recursive: true })
    const again = await link('a', a.core, a.folder.root)
    await same(again, b)
    for (const p of [again, b]) expect(see(p, id)).toEqual(edited)
  })
})
