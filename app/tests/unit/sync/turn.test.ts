/** 오래 멈추지 않게 일을 끊어도 결과가 같은지 본다. 한 건마다 차례를 넘기는 아주 느린 PC로 시험한다 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SyncEngine } from '../../../src/main/services/sync/engine'
import { takeTurn } from '../../../src/main/services/sync/turn'
import { attach, batches, fileIn, type Pc, save, settle, team, view, waiting } from './team'

/** 시계를 볼 때마다 이만큼 지난다 */
let step = 0
beforeEach(() => {
  let now = 0
  step = 100
  vi.spyOn(performance, 'now').mockImplementation(() => (now += step))
})
afterEach(() => { vi.restoreAllMocks() })

const write = (p: Pc, n: number): string[] => Array.from({ length: n }, (_, i) => p.core.entries.create({ title: `기록 ${i}`, content: `처음 ${i}` }).id)
const add = (p: Pc, id: string, text: string): void => { p.core.entries.update(id, { content: `${p.core.entries.get(id)!.content}\n${text}` }) }
const all = (p: Pc): string[] => p.core.db.all<{ title: string; content: string }>('SELECT title, content FROM entries').map((e) => `${e.title}=${e.content}`).sort()
/** 맞추는 동안 k번째로 차례가 넘어왔을 때 한 번 한다. 돌려주는 값: 그때가 있었는지 */
async function during(p: Pc, k: number, act: () => void): Promise<boolean> {
  let n = 0
  p.stop = () => { if (++n === k) act(); return false }
  await p.sync()
  p.stop = () => false
  return n >= k
}
/** k번째로 차례가 넘어왔을 때 앱이 꺼진다. 돌려주는 값: 다 맞추기 전에 꺼졌는지 */
async function stopAt(p: Pc, k: number): Promise<boolean> {
  let n = 0
  p.stop = () => ++n >= k
  const cut = await p.sync().then(() => false, () => true)
  p.stop = () => false
  return cut
}

describe('차례 넘기기', () => {
  it('오래 걸리면 멈추지만 적어도 하나는 하고, 빠르면 모두 한다', () => {
    const seen: number[] = []
    const each = (x: number): void => { seen.push(x) }
    expect(takeTurn([1, 2, 3], each)).toBe(1)
    step = 0
    expect(takeTurn([4, 5, 6], each)).toBe(3)
    expect(takeTurn([], each)).toBe(0)
    expect(seen).toEqual([1, 4, 5, 6])
  })
  it('잘게 끊어 올려도 한 묶음에 담는다', async () => {
    const [a, b] = await team(['a', 'b']) as [Pc, Pc]
    write(a, 6)
    await a.sync()
    expect(batches(a)).toHaveLength(1)
    await b.sync()
    expect(all(b)).toEqual(all(a))
  })
})

describe('끊은 사이에 사용자가 쓸 때', () => {
  it('올릴 것을 고르는 사이에 고친 글도 빠짐없이 간다', async () => {
    const [a, b] = await team(['a', 'b']) as [Pc, Pc]
    const ids = write(a, 4)
    await settle(a, b)
    let k = 1
    for (let more = true; more; k++) {
      for (const id of ids) add(a, id, `고침 ${k}`)
      more = await during(a, k, () => { for (const id of ids) add(a, id, `사이에 ${k}`) })
      await settle(a, b)
      expect(all(b)).toEqual(all(a))
      expect(b.core.entries.get(ids[0]!)!.content.includes(`사이에 ${k}`)).toBe(more)
    }
    // 기록마다 적어도 한 번씩은 끊겼다
    expect(k).toBeGreaterThan(ids.length * 2)
    expect(a.core.entries.list({})).toHaveLength(ids.length)
  })
  it('받는 사이에 고친 글은 받은 글과 합쳐진다', async () => {
    const [a, b] = await team(['a', 'b']) as [Pc, Pc]
    const ids = write(a, 3).map((id) => { a.core.entries.update(id, { content: '첫 줄\n가운데\n끝 줄' }); return id })
    await settle(a, b)
    for (let k = 1, more = true; more; k++) {
      for (const id of ids) a.core.entries.update(id, { content: a.core.entries.get(id)!.content.replace(/^.*/, `첫 줄 ${k}`) })
      await a.sync()
      more = await during(b, k, () => { for (const id of ids) add(b, id, `b ${k}`) })
      await settle(b, a)
      expect(all(b)).toEqual(all(a))
      for (const id of ids) {
        expect(a.core.entries.get(id)!.content).toContain(`첫 줄 ${k}\n`)
        expect(a.core.entries.get(id)!.content.includes(`b ${k}`)).toBe(more)
      }
    }
    expect(a.core.entries.list({})).toHaveLength(ids.length)
  })
  it('올릴 것을 고르는 사이에 되돌린 첨부를 파일이 없다고 알리지 않는다', async () => {
    let between = false
    for (let k = 1, more = true; more; k++) {
      const [a, b] = await team(['a', 'b']) as [Pc, Pc]
      const [entry] = write(a, 1) as [string]
      for (const name of ['가.txt', '나.txt']) {
        attach(a, entry, name, name)
        save(fileIn(a, entry, name), name)
      }
      await settle(a, b)
      const rows = a.core.db.all('SELECT * FROM attachments ORDER BY id')
      const back = (): void => {
        // 첨부는 id의 차례로 골라진다. 앞의 것을 고른 뒤에 뒤의 것이 돌아온다
        const row = rows[1]!
        a.core.db.run(`INSERT OR IGNORE INTO attachments (${Object.keys(row).join()}) VALUES (${Object.keys(row).map(() => '?').join()})`, Object.values(row) as string[])
        between ||= a.store.get('attachment', row['id'])!.hash === 'deleted'
      }
      a.core.db.run('DELETE FROM attachments')
      more = await during(a, k, back)
      if (!more) back()
      const sent = (await Promise.all([...await a.folder.batches(a.folder.device)].map((n) => a.folder.readBatch(a.folder.device, n)))).flatMap((l) => l ?? [])
      for (const w of sent) if (w.kind === 'attachment' && w.fields) expect(w.fields['sha']).not.toBeNull()
      await settle(a, b)
      const name = String(rows[1]!['file_name'])
      for (const p of [a, b]) expect(view(p, entry)).toEqual([`${name}=${name}`])
      expect(waiting(b)).toBe(0)
    }
    expect(between).toBe(true)
  })
  it('지우는 사이에 쓰던 글은 저장한 뒤에 보고, 고친 기록은 남긴다', async () => {
    const [a, b] = await team(['a', 'b']) as [Pc, Pc]
    const ids = write(a, 4)
    await settle(a, b)
    a.core.entries.remove(ids)
    a.core.purge(ids)
    await a.sync()
    // 하나를 지운 뒤 다른 기록의 편집기에 글을 썼고, 아직 저장하지 않았다
    let typed: string | null = null
    let unsaved = false
    const flush = async (): Promise<void> => { if (unsaved && typed) { add(b, typed, '쓰던 글'); unsaved = false } }
    const stopped = (): boolean => {
      const left = ids.filter((id) => b.core.entries.get(id))
      if (!typed && left.length < ids.length) { typed = left[0]!; unsaved = true }
      return false
    }
    await new SyncEngine(b.core, b.store, b.folder, { name: 'b', platform: 'test', flush, stopped }).run(b.mark)
    expect(typed).not.toBeNull()
    await settle(b, a)
    for (const p of [a, b]) expect(p.core.entries.list({}).map((e) => e.id)).toEqual([typed])
    expect(a.core.entries.get(typed!)!.content).toContain('쓰던 글')
  })
})

describe('끊은 사이에 꺼질 때', () => {
  /** 고치고, 만들고, 지운 것이 섞여 있다 */
  const work = (p: Pc, ids: string[]): void => {
    for (const id of ids.slice(0, 3)) add(p, id, `${p.name} 고침`)
    p.core.entries.remove(ids.slice(3, 5))
    p.core.purge(ids.slice(3, 5))
    attach(p, ids[0]!, `${p.name}의 파일`, `${p.name}.txt`)
    p.core.entries.create({ title: `${p.name}의 새 기록`, content: p.name })
  }
  it.each([['올리다', 0], ['받다', 1]])('%s 어디에서 꺼져도 이어서 똑같이 맞춘다', async (_n, who) => {
    let k = 1
    for (let cut = true; cut; k++) {
      const pcs = await team(['a', 'b']) as [Pc, Pc]
      const [a, b] = pcs
      const ids = write(a, 5)
      await settle(a, b)
      work(a, ids)
      if (who) await a.sync()
      cut = await stopAt(pcs[who]!, k)
      // 묶음의 번호가 비지 않는다
      await settle(a, b)
      const seqs = batches(a).map((x) => Number.parseInt(x, 10))
      expect(Math.max(...seqs)).toBe(Number(a.store.meta('seq')))
      expect(all(a)).toEqual(['a의 새 기록=a', ...[0, 1, 2].map((i) => `기록 ${i}=처음 ${i}\na 고침`)])
      expect(all(b)).toEqual(all(a))
      for (const p of pcs) expect(view(p, ids[0]!)).toEqual(['a.txt=a의 파일'])
      expect((await a.sync()).sent + (await b.sync()).sent).toBe(0)
    }
    expect(k).toBeGreaterThan(5)
  })
})
