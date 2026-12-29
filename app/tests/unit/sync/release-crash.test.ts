/** 컴퓨터를 빼는 도중 앱이 꺼져도 내용이 남고, 다시 하면 끝나는지 */
import { readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { SyncFolder } from '../../../src/main/services/sync/folder'
import { openCore } from '../services/helpers'
import { attach, devices, fileIn, home, link, type Pc, save, settle, slot, team, view, waiting } from './team'

class Crash extends Error {}
/** k번째 폴더 작업의 앞이나 뒤에서 꺼진다. 그 뒤로는 폴더에 아무것도 하지 못한다 */
function crashing(p: Pc, k: number, after: boolean): { folder: SyncFolder; crashed: () => boolean } {
  let n = 0
  const folder = new Proxy(new SyncFolder(p.folder.root, p.folder.device), {
    get(t, key) {
      const v = Reflect.get(t, key, t) as unknown
      if (typeof v !== 'function' || key === 'isOwn') return v
      return async (...args: unknown[]) => {
        n++
        if (n > k || (n === k && !after)) throw new Crash(String(key))
        const r = await (v as (...a: unknown[]) => unknown).apply(t, args)
        if (n === k) throw new Crash(String(key))
        return r
      }
    }
  })
  return { folder, crashed: () => n >= k }
}
const all = (p: Pc): Record<string, unknown> =>
  Object.fromEntries(p.core.entries.list({}).map((e) => [e.title, [p.core.entries.get(e.id)!.content, view(p, e.id)]]))

/** b에만 있던 것: 고친 첨부, c도 쓰는 파일, 목록에 오르지 않은 마지막 기록, 끝내 오지 않은 첨부 파일 */
async function scene(): Promise<{ a: Pc; b: Pc; c: Pc; heal: () => void }> {
  const [a, b, c] = (await team(['a', 'b', 'c'])) as [Pc, Pc, Pc]
  const shared = a.core.entries.create({ title: '함께', content: '[표](표.xlsx)' }).id
  attach(a, shared, '처음')
  await settle(a, b, c)
  save(fileIn(b, shared), 'b가 고침')
  const mine = b.core.entries.create({ title: 'b의 기록', content: 'b가 씀' }).id
  attach(b, mine, 'b만의 파일')
  const erased = b.core.entries.create({ title: '지울 것' }).id
  await settle(b, c)
  attach(c, c.core.entries.create({ title: 'c의 기록' }).id, 'b만의 파일', 'c.xlsx')
  await c.sync()
  b.core.attachments.remove(b.core.attachments.list(mine)[0]!.id)
  b.core.entries.remove([erased])
  b.core.entries.purge([erased])
  await settle(b, a)
  const head = readFileSync(home(b, 'head.json'))
  const last = b.core.entries.create({ title: '마지막 날', content: '끝' }).id
  attach(b, last, '오지 않은 파일', '계약서.xlsx')
  await b.sync()
  // 동기화 프로그램이 묶음만 올리고 멈췄다
  writeFileSync(home(b, 'head.json'), head)
  const far = `${b.folder.root}.far`
  renameSync(slot(b, '오지 않은 파일'), far)
  return { a, b, c, heal: () => { if (devices(a).includes(b.folder.device)) try { renameSync(far, slot(b, '오지 않은 파일')) } catch { rmSync(far, { force: true }) } } }
}
const want = (more: string[]): Record<string, unknown> =>
  ({ 함께: ['[표](표.xlsx)', ['표.xlsx=b가 고침']], 'b의 기록': ['b가 씀', []], 'c의 기록': ['', ['c.xlsx=b만의 파일']], '마지막 날': ['끝', more] })
/** 버릴 것이 있으면 확인하고 뺀다 */
async function drop(p: Pc, b: Pc): Promise<void> {
  let r = await p.release(b)
  if (r && typeof r === 'object' && 'loss' in r) {
    expect(r.loss).toMatchObject({ files: ['계약서.xlsx (마지막 날)'], batches: 0 })
    r = await p.release(b, r.loss.keys)
  }
  expect(typeof r, String(r)).not.toBe('string')
}

describe('빼는 도중 폴더 작업마다 꺼 본다', () => {
  // 앞에서 끈 것과 뒤에서 끈 것을 번갈아 본다. 짝수째는 빼던 컴퓨터도 다시 켜지 않는다
  for (const [name, first] of [['다시 켠다', true], ['다시 켜지 않는다', false]] as const) it(name, { timeout: 170_000 }, async () => {
    let steps = 0
    for (let k = 1; !steps; k++) for (const after of [false, true]) {
      const { a, b, c, heal } = await scene()
      const { loss } = (await a.release(b)) as { loss: { files: string[]; keys: string[] } }
      expect(loss.files).toEqual(['계약서.xlsx (마지막 날)'])
      const x = crashing(a, k, after)
      const real = a.folder
      a.folder = x.folder
      await a.release(b, loss.keys).catch((e: unknown) => { if (!(e instanceof Crash)) throw e })
      a.folder = real
      if (!x.crashed()) steps = k - 1
      const d = await link('d', await openCore(), a.folder.root)
      if (first) await drop(a, b)
      else await drop(c, b)
      const rest = first ? [a, c, d] : [c, d]
      await settle(...rest)
      expect(devices(a), `${k}`).not.toContain(b.folder.device)
      for (const p of rest) expect([all(p), waiting(p)], `${k} ${after} ${p.name}`).toEqual([want([]), 0])
      heal()
      await settle(b, ...rest)
      for (const p of [b, ...rest]) expect([all(p), waiting(p)], `${k} ${after} ${p.name} 돌아온 뒤`).toEqual([want(['계약서.xlsx=오지 않은 파일']), 0])
    }
    expect(steps).toBeGreaterThan(20)
  })
})
