/** 다른 컴퓨터가 영구 삭제한 기록을 아직 지워도 되는지 모를 때. 기록과 그에 달린 것, 가리키는 것을 함께 미룬다 */
import { utimesSync, writeFileSync } from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { locks } from './busy'
import { age, delayFiles, purge, remind, same, see } from './revived-kit'
import { attach, fileIn, later, type Pc, save, settle, team, waiting, write } from './team'

vi.mock('node:fs', async (load) => (await import('./busy')).busyFs(load))
afterEach(() => locks.clear())

const gone = [null, [], []]
async function begin(names: string[]): Promise<{ pcs: Pc[]; id: string }> {
  const pcs = await team(names)
  const id = write(pcs[0]!, { title: '회의', content: '글' })
  attach(pcs[0]!, id, '원본', '메모.txt')
  attach(pcs[0]!, id, '그림', '그림.png')
  remind(pcs[0]!, id)
  await settle(...pcs)
  return { pcs, id }
}
const whole = ['글', ['그림.png=그림', '메모.txt=원본'], ['회신']]

describe('첨부를 지웠다는 말이 늦게 오는 동안', () => {
  /** 기록이 가리키는 것을 만들고, 그것을 지우는 일을 돌려준다 */
  const links: Record<string, (a: Pc, id: string) => (b: Pc) => void> = {
    '상위의 상위까지': (a, id) => {
      const [top, mid] = [write(a, { title: '맨 위', content: '글' }), write(a, { title: '상위', content: '글' })]
      a.core.entries.update(mid, { parentId: top })
      a.core.entries.update(id, { parentId: mid })
      return (b) => { b.core.entries.remove([mid, top]); b.core.purge([mid, top]) }
    },
    프로젝트: (a, id) => {
      const top = a.core.projects.create({ name: '과제' }).id
      a.core.entries.update(id, { projectId: top })
      return (b) => { b.core.db.run('DELETE FROM projects WHERE id = ?', [top]) }
    },
    속성: (a, id) => {
      a.core.db.run("INSERT INTO property_defs (id, name, type) VALUES ('p1', '담당', 'text')")
      a.core.db.run("INSERT INTO property_values (entry_id, property_id, value) VALUES (?, 'p1', '김')", [id])
      return (b) => { b.core.db.run("DELETE FROM property_defs WHERE id = 'p1'") }
    }
  }
  for (const [name, make] of Object.entries(links)) for (const by of ['b', 'c']) {
    it(`가리키던 ${name} 지웠어도 지운 기록이 돌아오지 않는다 (${by}가 지움)`, async () => {
      const { pcs, id } = await begin(['a', 'b', 'c'])
      const [a, b, c] = pcs as [Pc, Pc, Pc]
      const erase = make(a, id)
      await settle(...pcs)
      later(1)
      purge(b, id)
      if (by === 'b') erase(b)
      await b.sync()
      await c.sync()
      if (by === 'c') erase(c)
      await c.sync()
      const arrive = await delayFiles(b)
      for (let i = 0; i < 2; i++) await a.sync()
      expect(see(a, id)).toEqual(whole)
      arrive()
      await same(a, b, c)
      for (const p of pcs) expect(see(p, id), p.name).toEqual(gone)
      expect(a.core.db.all('SELECT id FROM entries')).toEqual(b.core.db.all('SELECT id FROM entries'))
      for (const t of ['projects', 'property_defs']) expect(a.core.db.all(`SELECT id FROM ${t}`)).toEqual(b.core.db.all(`SELECT id FROM ${t}`))
    })
  }
})

describe('새 첨부와 지웠다는 말을 함께 받으면', () => {
  it('원래 있던 첨부와 알림도 그 자리에서 남는다', async () => {
    for (const isReleased of [false, true]) {
      const { pcs, id } = await begin(['a', 'b', 'c'])
      const [a, b, c] = pcs as [Pc, Pc, Pc]
      later(1)
      attach(a, id, '소리', '녹음.m4a')
      await a.sync()
      purge(b, id)
      await b.sync()
      await c.sync()
      const all = ['글', ['그림.png=그림', '녹음.m4a=소리', '메모.txt=원본'], ['회신']]
      expect(see(c, id)).toEqual(all)
      if (isReleased) await c.release(b)
      const left = isReleased ? [a, c] : pcs
      await same(...left)
      for (const p of left) expect(see(p, id), `${p.name} ${isReleased}`).toEqual(all)
    }
  })
  it('함께 지운 다른 컴퓨터가 있어도, 기록 없는 첨부가 남지 않는다', async () => {
    for (const order of [[0, 1, 2], [1, 2, 0], [2, 1, 0], [2, 0, 1]]) for (const first of [[], [1], [2], [2, 1]]) {
      const { pcs, id } = await begin(['a', 'b', 'c'])
      const [a, b, c] = pcs as [Pc, Pc, Pc]
      later(1)
      attach(a, id, '소리', '녹음.m4a')
      await a.sync()
      await c.sync()
      later(1)
      purge(b, id)
      purge(c, id)
      for (const x of first) await pcs[x]!.sync()
      await same(...order.map((x) => pcs[x]!))
      for (const p of pcs) expect(see(p, id)).toEqual(see(a, id))
    }
  })
})

describe('지우라는 말이 올 때 파일을 쓰고 있었으면', () => {
  const now = (f: string, seconds: number): void => utimesSync(f, Date.now() / 1000 - seconds, Date.now() / 1000 - seconds)
  it('방금 저장한 글이 기록과 함께 남는다. 그때까지 아무것도 지우지 않는다', async () => {
    for (const first of [0, 1]) {
      const { pcs, id } = await begin(['a', 'b'])
      const [a, b] = pcs as [Pc, Pc]
      later(1)
      purge(b, id)
      await b.sync()
      const file = fileIn(a, id, '메모.txt')
      writeFileSync(file, '방금 저장한 긴 글')
      now(file, 0)
      expect((await a.sync()).waiting).toBe(true)
      expect(see(a, id)).toEqual(['글', ['그림.png=그림', '메모.txt=방금 저장한 긴 글'], ['회신']])
      now(file, 60)
      await same(...(first ? [b, a] : [a, b]))
      for (const p of pcs) expect(see(p, id), p.name).toEqual(['글', ['그림.png=그림', '메모.txt=방금 저장한 긴 글'], ['회신']])
    }
  })
  it('저장만 하고 내용이 그대로면 조금 뒤에 지운다', async () => {
    const { pcs, id } = await begin(['a', 'b'])
    const [a, b] = pcs as [Pc, Pc]
    purge(b, id)
    await b.sync()
    const file = fileIn(a, id, '메모.txt')
    now(file, 0)
    await a.sync()
    expect(see(a, id)).toEqual(whole)
    now(file, 60)
    await same(a, b)
    for (const p of pcs) expect(see(p, id)).toEqual(gone)
  })
  it('다른 프로그램이 열어 둔 파일이면 닫을 때까지 기록도 남고, 고쳐 저장했으면 남긴다', async () => {
    for (const isEdited of [false, true]) {
      const { pcs, id } = await begin(['a', 'b'])
      const [a, b] = pcs as [Pc, Pc]
      const file = fileIn(a, id, '메모.txt')
      purge(b, id)
      await b.sync()
      locks.add(file)
      for (let i = 0; i < 2; i++) await a.sync()
      expect([a.core.entries.get(id)?.content, see(a, id)]).toEqual(['글', ['글', expect.arrayContaining(['메모.txt=원본']), ['회신']]])
      locks.clear()
      if (isEdited) save(file, '열어 둔 채 고침')
      await same(a, b)
      const want = isEdited ? ['글', ['그림.png=그림', '메모.txt=열어 둔 채 고침'], ['회신']] : gone
      for (const p of pcs) expect(see(p, id), `${p.name} ${isEdited}`).toEqual(want)
    }
  })
  it('오래 비어 있는 파일 때문에 지우기를 끝없이 미루지 않는다', async () => {
    const { pcs, id } = await begin(['a', 'b'])
    const [a, b] = pcs as [Pc, Pc]
    save(fileIn(a, id, '메모.txt'), '')
    now(fileIn(a, id, '메모.txt'), 3600)
    purge(b, id)
    await b.sync()
    age(a, id)
    await same(a, b)
    for (const p of pcs) expect([see(p, id), waiting(p)]).toEqual([gone, 0])
  })
  it('보낼 수 없게 바뀐 파일이면 한 번은 남기고, 다시 지우면 지운다', async () => {
    const { pcs, id } = await begin(['a', 'b'])
    const [a, b] = pcs as [Pc, Pc]
    a.core.attachments.addBytes(id, Buffer.from('89504e470d0a1a0a00000000', 'hex'), '사진.png', '')
    await settle(a, b)
    // 보안 프로그램이 그림을 그림이 아닌 것으로 바꿨다
    save(fileIn(a, id, '사진.png'), 'PNG가 아닌 글')
    for (const isLeft of [true, false]) {
      purge(b, id)
      await settle(b, a)
      for (const p of pcs) expect(!!p.core.entries.get(id), `${p.name} ${isLeft}`).toBe(isLeft)
    }
    await same(a, b)
  })
  it('그 파일이 또 바뀌면 다시 한 번 남긴다', async () => {
    const { pcs, id } = await begin(['a', 'b'])
    const [a, b] = pcs as [Pc, Pc]
    a.core.attachments.addBytes(id, Buffer.from('89504e470d0a1a0a00000000', 'hex'), '사진.png', '')
    await settle(a, b)
    for (const text of ['PNG가 아닌 글', '또 바뀐 긴 글']) {
      save(fileIn(a, id, '사진.png'), text)
      purge(b, id)
      await settle(b, a)
      for (const p of pcs) expect(!!p.core.entries.get(id), `${p.name} ${text}`).toBe(true)
    }
  })
  it('미룬 기록과 알림을 첨부로 세어 알리지 않는다', async () => {
    const { pcs, id } = await begin(['a', 'b'])
    const [a, b] = pcs as [Pc, Pc]
    purge(b, id)
    await b.sync()
    locks.add(fileIn(a, id, '메모.txt'))
    locks.add(fileIn(a, id, '그림.png'))
    await a.sync()
    expect(await a.release(b)).toMatch(/^첨부 ‘.*’ 외 1개를 아직 이 컴퓨터에서 지우지 못해 빼지 않았습니다/)
  })
})

describe('지운 글', () => {
  it('영구 삭제한 글을 폴더에 올리지 않고, 이 컴퓨터에도 남기지 않는다', async () => {
    const [a, b] = await team(['a', 'b']) as [Pc, Pc]
    const id = write(a, { title: '회의', content: '지운 글' })
    await settle(a, b)
    purge(a, id)
    // 5.19.0까지의 앱은 이 자리의 글을 지웠다는 말과 함께 올린다
    expect(a.store.baseContent(id)).toBeNull()
    await a.sync()
    const all = (await Promise.all((await a.folder.head())!.live.map((n) => a.folder.readBatch(a.folder.device, n)))).flat()
    expect(all.filter((w) => w!.id === id).map((w) => [w!.fields, w!.base?.content])).toEqual([[null, undefined]])
    await b.sync()
    for (const p of [a, b]) expect(p.core.db.all("SELECT id FROM sync_base WHERE content LIKE '%지운 글%'")).toEqual([])
  })
  it('5.19.0에서 지우고 돌아와도 다음에 열 때 치운다', async () => {
    const [a, b] = await team(['a', 'b']) as [Pc, Pc]
    const id = write(a, { title: '회의', content: '지운 글' })
    await settle(a, b)
    purge(a, id)
    // 5.19.0은 버전을 매기고 이 글은 남겨 둔다
    a.store.clean('entry', id)
    a.store.refresh()
    expect(a.core.db.all("SELECT id FROM sync_base WHERE content LIKE '%지운 글%'")).toEqual([])
  })
})
