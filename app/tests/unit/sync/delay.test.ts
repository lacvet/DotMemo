/** 클라우드 드라이브처럼 파일이 늦게, 일부만 오갈 때에도 적은 글이 본문에 남는지 본다. 컴퓨터마다 폴더의 사본을 따로 둔다 */
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, relative } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { Core } from '../../../src/main/core'
import { DataPaths } from '../../../src/main/db/paths'
import { SyncEngine, type SyncResult } from '../../../src/main/services/sync/engine'
import { SyncFolder } from '../../../src/main/services/sync/folder'
import { SyncStore } from '../../../src/main/services/sync/store'

let root: string
let clock: number
const open: Core[] = []
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'snotion-delay-'))
  clock = Date.parse('2026-12-24T00:00:00Z')
})
afterEach(() => {
  for (const c of open.splice(0)) c.close()
  rmSync(root, { recursive: true, force: true })
})

const filesIn = (d: string): string[] => (existsSync(d) ? readdirSync(d, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => relative(d, join(e.parentPath, e.name))) : [])
class Pc {
  store!: SyncStore
  constructor(readonly core: Core, readonly name: string, readonly dir: string, readonly device: string, readonly mark: string) {
    this.store = new SyncStore(core)
    this.store.setup('t')
  }
  sync = (): Promise<SyncResult> => new SyncEngine(this.core, this.store, new SyncFolder(this.dir, this.device), { name: this.name, platform: 'test', flush: async () => {}, now: () => new Date((clock += 1000)) }).run(this.mark)
  body = (id: string): string => this.core.entries.require(id).content
  /** 이 컴퓨터의 줄 끝에 덧붙인다 */
  add(id: string, word: string): void {
    this.core.entries.update(id, { content: this.body(id).split('\n').map((l) => (l.startsWith(this.name) ? l + word : l)).join('\n') })
  }
  /** 이 컴퓨터가 올린 파일이 상대의 폴더에 도착한다. keep은 이번에 도착할 파일, cut은 덜 도착할 파일을 고른다 */
  reach(to: Pc, keep: () => boolean = () => true, cut: () => boolean = () => false): void {
    if (to.dir === this.dir) return
    const [from, into] = [this, to].map((p) => join(p.dir, 'devices', this.device)) as [string, string]
    const mine = filesIn(from)
    for (const f of mine) {
      if (!keep()) continue
      const data = readFileSync(join(from, f))
      mkdirSync(dirname(join(into, f)), { recursive: true })
      writeFileSync(join(into, f), cut() ? data.subarray(0, data.length >> 1) : data)
    }
    for (const f of filesIn(into)) if (!mine.includes(f) && keep()) rmSync(join(into, f))
  }
}
/** apart: 저마다 폴더의 사본을 본다. 아니면 NAS처럼 한 폴더를 함께 본다 */
async function start(names: string[], apart: boolean): Promise<Pc[]> {
  const first = join(root, 'shared')
  const mark = await new SyncFolder(first, '0'.repeat(12)).create()
  const pcs: Pc[] = []
  for (const [i, name] of names.entries()) {
    const dir = apart ? join(root, `drive-${i}`) : first
    if (apart) cpSync(first, dir, { recursive: true })
    const core = await Core.open(new DataPaths('', join(root, `pc-${i}`)))
    open.push(core)
    pcs.push(new Pc(core, name, dir, String(i + 1).padStart(12, 'a'), mark))
  }
  return pcs
}
const deliver = (pcs: Pc[], keep?: () => boolean, cut?: () => boolean): void => { for (const a of pcs) for (const b of pcs) if (a !== b) a.reach(b, keep, cut) }
async function settle(pcs: Pc[]): Promise<SyncResult[]> {
  const out: SyncResult[] = []
  for (let i = 0; i < pcs.length + 2; i++) for (const p of pcs) {
    deliver(pcs)
    out.push(await p.sync())
  }
  deliver(pcs)
  return out
}
const lines = (pcs: Pc[]): string => pcs.map((p) => p.name).join('\n\n가운데\n\n')
const same = (pcs: Pc[], id: string, body: string): void => { for (const p of pcs) expect(p.body(id), p.name).toBe(body) }

describe('늦게 도착하는 폴더', () => {
  it('서로 엇갈려 합친 뒤, 그 결과를 받기 전에 다시 고쳐도 모두 남는다', async () => {
    const pcs = await start(['맥', '회사'], true)
    const [a, b] = pcs as [Pc, Pc]
    const id = a.core.entries.create({ title: '견적', content: lines(pcs) }).id
    await settle(pcs)
    for (const round of ['하나', '둘', '셋']) {
      for (const p of pcs) {
        p.add(id, ` ${round}`)
        await p.sync()
      }
      deliver(pcs)
      for (const p of pcs) await p.sync()
    }
    const last = await settle(pcs)
    same(pcs, id, '맥 하나 둘 셋\n\n가운데\n\n회사 하나 둘 셋')
    expect(last.flatMap((r) => [...r.kept, ...r.conflicts])).toEqual([])
    expect([a, b].map((p) => p.core.db.all('SELECT id FROM entries').length)).toEqual([1, 1])
  })
  it('함께 알던 판이 어느 컴퓨터에도 없으면 앞의 두 판으로 다시 만든다', async () => {
    const pcs = await start(['맥', '회사'], true)
    const [a, b] = pcs as [Pc, Pc]
    const id = a.core.entries.create({ title: '견적', content: lines(pcs) }).id
    await settle(pcs)
    // 서로의 첫 수정을 모르는 채로 올린다. 맥은 회사의 것을 받기 전에 한 번 더 고친다
    a.add(id, ' 하나')
    await a.sync()
    b.add(id, ' 하나')
    await b.sync()
    a.reach(b)
    b.reach(a)
    a.add(id, ' 둘')
    await a.sync()
    // 회사는 맥의 첫 수정까지만 받고 이어서 고친다
    await b.sync()
    b.add(id, ' 둘')
    await b.sync()
    await settle(pcs)
    same(pcs, id, '맥 하나 둘\n\n가운데\n\n회사 하나 둘')
  })
})

describe('세 대', () => {
  it('두 대가 이어 고친 것을 받기 전에 처음 컴퓨터에서 또 고쳐도 모두 남는다', async () => {
    const pcs = await start(['맥', '회사', '노트북'], false)
    const [a, b, c] = pcs as [Pc, Pc, Pc]
    const id = a.core.entries.create({ title: '견적', content: lines(pcs) }).id
    await settle(pcs)
    for (const p of [a, b, c]) {
      await p.sync()
      p.add(id, ' 하나')
      await p.sync()
    }
    a.add(id, ' 둘')
    await settle(pcs)
    same(pcs, id, '맥 하나 둘\n\n가운데\n\n회사 하나\n\n가운데\n\n노트북 하나')
  })
})

/** 같은 씨앗이면 늘 같은 순서다 */
const random = (seed: number) => (): number => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
describe('무작위 순서', () => {
  const NOTES = 60
  const STEPS = 8
  for (const [names, apart, seed] of [[['맥', '회사'], true, 5], [['맥', '회사'], true, 13], [['맥', '회사', '노트북'], false, 1], [['맥', '회사', '노트북'], false, 2]] as const)
    it(`${names.length}대, ${apart ? '늦게 도착하는 폴더' : '함께 보는 폴더'} (${seed})`, async () => {
      const r = random(seed)
      const pcs = await start([...names], apart)
      const notes = pcs[0]!.core.db.tx(() => Array.from({ length: NOTES }, (_, n) => ({ id: pcs[0]!.core.entries.create({ title: `기록 ${n}`, content: lines(pcs) }).id, words: [] as string[], log: [] as string[] })))
      await settle(pcs)
      const results: SyncResult[] = []
      for (let t = 0; t < STEPS; t++) {
        for (const p of pcs) for (const x of notes) {
          if (r() > 0.35) continue
          const word = ` [${p.name}${t}]`
          x.words.push(word)
          x.log.push(`${t} ${p.name} 고침`)
          p.add(x.id, word)
        }
        // 열에 셋은 아직 도착하지 않았고, 열에 하나는 덜 도착했다
        const some = (): void => deliver(pcs, () => r() < 0.7, () => r() < 0.1)
        some()
        const p = pcs[Math.floor(r() * pcs.length)]!
        results.push(await p.sync())
        for (const x of notes) x.log.push(`${t} ${p.name} 맞춤`)
        some()
      }
      results.push(...(await settle(pcs)))
      for (const x of notes) for (const p of pcs) {
        expect(p.body(x.id)).toBe(pcs[0]!.body(x.id))
        for (const w of x.words) expect(p.body(x.id), x.log.join(', ')).toContain(w)
      }
      expect(results.flatMap((q) => [...q.kept, ...q.conflicts])).toEqual([])
    }, 60_000)
})

it('기억하는 지난 판은 기록마다 20개, 7일까지다. 상대가 같은 판을 가지면 지운다', async () => {
  const pcs = await start(['맥', '회사'], false)
  const [a, b] = pcs as [Pc, Pc]
  const id = a.core.entries.create({ title: '견적', content: lines(pcs) }).id
  await settle(pcs)
  const past = (p: Pc): number => p.core.db.all("SELECT 1 AS x FROM sync_base WHERE instr(id, '/') > 0").length
  expect(pcs.map(past)).toEqual([0, 0])
  for (let i = 0; i < 25; i++) {
    a.add(id, ` ${i}`)
    await a.sync()
  }
  expect(past(a)).toBe(20)
  await b.sync()
  b.add(id, ' 답')
  await b.sync()
  await a.sync()
  expect(past(a)).toBe(0)
  a.add(id, ' 끝')
  await a.sync()
  expect(past(a)).toBe(1)
  clock += 8 * 86_400_000
  // 고친 것이 없어도 기한이 지나면 지운다
  await a.sync()
  expect(past(a)).toBe(0)
})
it('세 번째 컴퓨터가 처음 맞출 때 기록을 한 벌 더 저장하지 않는다', async () => {
  const pcs = await start(['맥', '회사', '집'], false)
  const [a, b, c] = pcs as [Pc, Pc, Pc]
  const past = (p: Pc): number => p.core.db.all("SELECT 1 AS x FROM sync_base WHERE instr(id, '/') > 0").length
  const ids = Array.from({ length: 30 }, (_, i) => a.core.entries.create({ title: `기록 ${i}`, content: lines(pcs) }).id)
  await settle([a, b])
  await settle(pcs)
  expect(pcs.map(past)).toEqual([0, 0, 0])
  // 밀려난 판만 남긴다
  b.add(ids[0]!, ' 고침')
  await b.sync()
  await c.sync()
  expect(past(c)).toBe(1)
})
