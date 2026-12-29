/** 맞추는 순서와 때를 모두 바꿔 가며, 다른 줄에 쓴 글이 본문에 남는지 본다 */
import { randomUUID } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { Core } from '../../../src/main/core'
import { DataPaths } from '../../../src/main/db/paths'
import { SyncEngine, type SyncResult } from '../../../src/main/services/sync/engine'
import { SyncFolder } from '../../../src/main/services/sync/folder'
import { SyncStore } from '../../../src/main/services/sync/store'

interface Pc { core: Core; sync(): Promise<SyncResult>; body(id: string): string; add(id: string, line: string, word: string): void }
let root: string
let clock: number
const open: Core[] = []
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'snotion-order-'))
  clock = Date.parse('2026-12-24T00:00:00Z')
})
afterEach(() => {
  for (const c of open.splice(0)) c.close()
  rmSync(root, { recursive: true, force: true })
})
async function start(name: string): Promise<Pc> {
  const core = await Core.open(new DataPaths('', join(root, name)))
  open.push(core)
  const store = new SyncStore(core)
  const folder = new SyncFolder(join(root, 'shared'), randomUUID().replaceAll('-', '').slice(0, 12))
  const engine = new SyncEngine(core, store, folder, { name, platform: 'test', flush: async () => {}, now: () => new Date((clock += 1000)) })
  const mark = await folder.create()
  store.setup('t')
  const body = (id: string): string => core.entries.require(id).content
  return {
    core, body, sync: () => engine.run(mark),
    // 그 줄 끝에 덧붙인다
    add: (id, line, word) => void core.entries.update(id, { content: body(id).split('\n').map((l) => (l.startsWith(line) ? l + word : l)).join('\n') })
  }
}
const START = '맥 줄\n\n가운데\n\n회사 줄'

describe('받기 전에 다시 고치기', () => {
  it('상대가 합쳐 올린 것을 받기 전에 다른 줄을 또 고쳐도 상대의 글이 본문에 남는다', async () => {
    const [a, b] = [await start('맥'), await start('회사')]
    const id = a.core.entries.create({ title: '견적', content: START }).id
    for (const p of [a, b, a, b]) await p.sync()
    a.add(id, '맥 줄', ' 하나')
    await a.sync()
    b.add(id, '회사 줄', ' 셋')
    await b.sync()
    a.add(id, '맥 줄', ' 둘')
    expect(await a.sync()).toMatchObject({ kept: [], conflicts: [] })
    await b.sync()
    for (const p of [a, b]) expect(p.body(id)).toBe('맥 줄 하나 둘\n\n가운데\n\n회사 줄 셋')
    for (const p of [a, b]) expect(await p.sync()).toMatchObject({ received: 0, sent: 0 })
  })
  it('본문 말고 상태와 태그도 서로 지우지 않는다', async () => {
    const [a, b] = [await start('맥'), await start('회사')]
    const id = a.core.entries.create({ title: '견적', content: START, tags: ['업무'] }).id
    for (const p of [a, b, a, b]) await p.sync()
    a.core.entries.update(id, { status: 'Done' })
    await a.sync()
    b.core.entries.update(id, { tags: [] })
    b.add(id, '회사 줄', ' 셋')
    await b.sync()
    a.add(id, '맥 줄', ' 하나')
    for (const p of [a, b, a, b]) await p.sync()
    for (const p of [a, b]) {
      expect(p.core.entries.require(id)).toMatchObject({ status: 'Done', tags: [] })
      expect(p.body(id)).toBe('맥 줄 하나\n\n가운데\n\n회사 줄 셋')
    }
  })
})

/** 네 번에 걸쳐 누가 고치고(기록마다 다르게) 누가 맞추는지(전체가 함께)를 모두 해 본다. 한 번에 256가지, 모두 4,096가지다 */
const STEPS = 4
async function everyOrder(line: { mac: string; pc: string }, check: (pcs: Pc[], id: string, title: string, words: string[]) => void): Promise<SyncResult[]> {
  const pcs = [await start('맥'), await start('회사')]
  const results: SyncResult[] = []
  const settle = async (): Promise<void> => { for (let i = 0; i < 4; i++) for (const p of pcs) results.push(await p.sync()) }
  for (let who = 0; who < 2 ** STEPS; who++) {
    const notes = pcs[0]!.core.db.tx(() => Array.from({ length: 4 ** STEPS }, (_, n) => {
      const title = `${who}-${n}.`
      return { n, title, id: pcs[0]!.core.entries.create({ title, content: START }).id, words: [] as string[] }
    }))
    await settle()
    for (let t = 0; t < STEPS; t++) {
      for (const [i, p] of pcs.entries()) {
        p.core.db.tx(() => {
          for (const x of notes) {
            if (!((x.n >> (t * 2 + i)) & 1)) continue
            const word = ` [${i}${t}]`
            x.words.push(word)
            p.add(x.id, i ? line.pc : line.mac, word)
          }
        })
      }
      results.push(await pcs[(who >> t) & 1]!.sync())
    }
    await settle()
    for (const x of notes) check(pcs, x.id, x.title, x.words)
    for (const p of pcs) p.core.db.tx(() => p.core.db.run('DELETE FROM entries'))
    await settle()
  }
  return results
}
const sum = (list: SyncResult[], key: 'kept' | 'conflicts'): number => list.reduce((n, r) => n + r[key].length, 0)

describe('모든 순서', () => {
  it('저마다 다른 줄을 고치면 어떤 순서로 맞춰도 모두 본문에 남고 사본이 생기지 않는다', async () => {
    const results = await everyOrder({ mac: '맥 줄', pc: '회사 줄' }, ([a, b], id, title, words) => {
      expect(b!.body(id), title).toBe(a!.body(id))
      for (const w of words) expect(a!.body(id), title).toContain(w)
    })
    expect([sum(results, 'kept'), sum(results, 'conflicts')]).toEqual([0, 0])
  }, 180_000)
  it('같은 줄을 고치면 어떤 순서로 맞춰도 본문이나 충돌 사본에 모두 남는다', async () => {
    const results = await everyOrder({ mac: '가운데', pc: '가운데' }, (pcs, id, title, words) => {
      for (const p of pcs) {
        const all = p.core.db.all<{ content: string }>('SELECT content FROM entries WHERE substr(title, 1, ?) = ?', [title.length, title]).map((r) => r.content).join('\n')
        expect(p.body(id), title).toBe(pcs[0]!.body(id))
        for (const w of words) expect(all, title).toContain(w)
      }
    })
    expect(sum(results, 'kept')).toBe(0)
    expect(sum(results, 'conflicts')).toBeGreaterThan(0)
  }, 180_000)
})
