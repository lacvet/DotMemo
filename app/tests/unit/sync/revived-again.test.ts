/** 되살아난 기록의 첨부와 알림: 맞추는 도중에 지우거나, 파일이 늦거나, 같은 기록을 다시 지울 때 */
import { cpSync, existsSync, renameSync, rmSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import { todayId } from '../../../src/main/repos/entries'
import { age, purge, remind, same, see } from './revived-kit'
import { attach, home, later, link, type Pc, settle, team, view, write } from './team'

async function begin(names = ['a', 'b']): Promise<{ pcs: Pc[]; id: string }> {
  const pcs = await team(names)
  const id = write(pcs[0]!, { title: '회의', content: '글' })
  attach(pcs[0]!, id, '원본', '메모.txt')
  remind(pcs[0]!, id)
  await settle(...pcs)
  return { pcs, id }
}
/** 맞추다가 k번째로 차례를 넘길 때 한다. 거기까지 가지 않았으면 false */
async function during(p: Pc, k: number, act: () => void): Promise<boolean> {
  let n = 0
  p.stop = () => {
    if (++n === k) act()
    return false
  }
  await p.sync()
  p.stop = () => false
  return n >= k
}

describe('맞추는 도중에 영구 삭제할 때', () => {
  it('다른 컴퓨터가 고친 것을 받는 어느 순간에 지워도 첨부와 알림이 남는다', async () => {
    let tried = 0
    for (let k = 1; ; k++) {
      const { pcs: [a, b], id } = await begin() as { pcs: [Pc, Pc]; id: string }
      a.core.entries.update(id, { content: '고침' })
      await a.sync()
      let isBefore = false
      const done = await during(b, k, () => {
        isBefore = b.core.entries.get(id)?.content === '글'
        purge(b, id)
      })
      if (!done) break
      await same(b, a)
      // 고친 것을 이미 받은 뒤에 지웠으면 알고 지운 것이다
      for (const p of [a, b]) expect(see(p, id), `${k}번째`).toEqual(isBefore ? ['고침', ['메모.txt=원본'], ['회신']] : [null, [], []])
      if (isBefore) tried++
    }
    expect(tried).toBeGreaterThan(1)
  })
  it('올릴 것을 고르는 사이에 지운 것도 잊지 않는다', async () => {
    // 하나를 고를 때마다 차례를 넘기게 한다
    let clock = 0
    const spy = vi.spyOn(performance, 'now').mockImplementation(() => (clock += 1000))
    try {
      for (let k = 1; ; k++) {
        const { pcs: [a, b], id } = await begin() as { pcs: [Pc, Pc]; id: string }
        b.core.entries.update(id, { content: 'B가 고침' })
        b.core.reminders.update(b.core.reminders.list({ entryId: id })[0]!.id, { title: '회신 고침' })
        if (!(await during(b, k, () => purge(b, id)))) break
        await same(b, a)
        for (const p of [a, b]) expect(see(p, id), `${k}번째`).toEqual([null, [], []])
      }
    } finally {
      spy.mockRestore()
    }
  })
})

describe('파일이 늦게 돌아올 때', () => {
  it('그사이 같은 이름의 새 파일을 붙여도 원본과 새 파일이 모두 남는다', async () => {
    for (const first of [0, 1]) {
      const { pcs, id } = await begin()
      const [a, b] = pcs as [Pc, Pc]
      a.core.entries.update(id, { content: '고침' })
      await a.sync()
      purge(b, id)
      const files = [a, b].map((p) => home(p, 'files')).filter(existsSync)
      for (const f of files) renameSync(f, `${f}-없음`)
      await b.sync()
      attach(b, id, '새 파일', '메모.txt')
      for (const f of files) {
        if (existsSync(f)) cpSync(f, `${f}-없음`, { recursive: true })
        rmSync(f, { recursive: true, force: true })
        renameSync(`${f}-없음`, f)
      }
      for (let i = 0; i < 3; i++) for (const p of [pcs[first]!, pcs[1 - first]!]) {
        later(1)
        age(p, id)
        await p.sync()
      }
      await same(a, b)
      for (const p of [a, b]) {
        expect(view(p, id).map((x) => x.split('=')[1]).sort()).toEqual(['새 파일', '원본'])
        expect(new Set(p.core.attachments.list(id).map((x) => x.filePath)).size).toBe(2)
        expect(p.core.attachments.trash()).toEqual([])
      }
    }
  })
})

describe('같은 기록을 다시 만들고 다시 지울 때', () => {
  const old = '일지의 첨부'
  async function journal(): Promise<{ a: Pc; b: Pc; id: string; again(p: Pc): void }> {
    const [a, b] = await team(['a', 'b']) as [Pc, Pc]
    const id = todayId('2026-01-05')
    const again = (p: Pc): void => { write(p, { id, title: '일지', content: '글' }) }
    again(a)
    attach(a, id, old, '메모.txt')
    remind(a, id)
    await settle(a, b)
    purge(b, id)
    await same(b, a)
    later(1)
    return { a, b, id, again }
  }
  it('예전에 함께 지운 것이 새 기록에 붙지 않는다', async () => {
    for (const maker of ['a', 'b'] as const) {
      const { a, b, id, again } = await journal()
      again(maker === 'a' ? a : b)
      await same(a, b)
      for (const p of [a, b]) expect(see(p, id)).toEqual(['글', [], []])
      later(3)
      a.core.entries.update(id, { content: '고침' })
      purge(b, id)
      await same(b, a)
      for (const p of [a, b]) expect(see(p, id)).toEqual(['고침', [], []])
    }
  })
  it('되살리다 꺼진 뒤 다시 지워도, 또 고치면 첨부가 남는다', async () => {
    for (let k = 1; k <= 30; k++) {
      const { pcs: [a, b], id } = await begin() as { pcs: [Pc, Pc]; id: string }
      a.core.entries.update(id, { content: '고침' })
      await a.sync()
      purge(b, id)
      let n = 0
      b.stop = () => ++n >= k
      const done = await b.sync().then(() => true, () => false)
      b.stop = () => false
      later(1)
      if (b.core.entries.get(id)) purge(b, id)
      a.core.entries.update(id, { content: '또 고침' })
      await same(b, a)
      for (const p of [a, b]) expect(see(p, id), `${k}번째`).toEqual(['또 고침', ['메모.txt=원본'], ['회신']])
      if (done) break
    }
  })
})

describe('다시 이은 컴퓨터가 남긴 기록', () => {
  it('셋째 컴퓨터도 첨부와 함께 받는다', async () => {
    for (const order of [[0, 1, 2], [1, 0, 2], [1, 2, 0], [2, 1, 0], [0, 2, 1], [2, 0, 1]]) for (let i = 0; i < 4; i++) {
      const { pcs: [a, b, c], id } = await begin(['a', 'b', 'c']) as { pcs: [Pc, Pc, Pc]; id: string }
      a.core.entries.update(id, { content: '고침' })
      purge(b, id)
      await b.sync()
      // 셋째 컴퓨터가 지웠다는 말과 남겼다는 말을 따로 받거나 한꺼번에 받는다
      if (i % 2) await c.sync()
      rmSync(home(a), { recursive: true })
      const pcs = [await link('a', a.core, a.folder.root), b, c]
      await same(...order.map((x) => pcs[x]!))
      for (const p of pcs) expect(see(p, id)).toEqual(['고침', ['메모.txt=원본'], ['회신']])
    }
  })
})

describe('본문', () => {
  it('지운 컴퓨터가 되살린 글과 셋째 컴퓨터가 합친 글이 끝내 같아진다', async () => {
    const { pcs: [a, b, c], id } = await begin(['a', 'b', 'c']) as { pcs: [Pc, Pc, Pc]; id: string }
    const before = `${home(a)}-전`
    cpSync(home(a), before, { recursive: true })
    a.core.entries.update(id, { content: '글\nA' })
    await a.sync()
    await c.sync()
    // B는 A가 고친 것을 받지 못한 채 고쳐 올린다
    renameSync(home(a), `${home(a)}-후`)
    renameSync(before, home(a))
    b.core.entries.update(id, { content: '글\nB' })
    await b.sync()
    rmSync(home(a), { recursive: true })
    renameSync(`${home(a)}-후`, home(a))
    purge(a, id)
    await a.sync()
    await c.sync()
    await same(a, b, c)
    const [text] = see(a, id) as [string]
    expect(text).toContain('B')
    for (const p of [b, c]) expect(see(p, id)).toEqual([text, ['메모.txt=원본'], ['회신']])
  })
})
