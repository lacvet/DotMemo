/** 이어 하기에 적을 것 고르기: 적는 사이에 되돌리고 고쳐도 파일의 마지막 문서와 되돌리기 타일이 온전하다 */
import { mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { PictureDrafts } from '../../../../src/main/repos/picture-drafts'
import { Keeper } from '../../../../src/renderer/src/features/tools/paint/engine/keeper'
import type { Session } from '../../../../src/renderer/src/features/tools/paint/engine/session'
import type { Ask } from '../../../../src/renderer/src/features/tools/paint/engine/state'
import type { Tile } from '../../../../src/renderer/src/features/tools/paint/engine/tiles'
import { tilesIn } from '../../../../src/renderer/src/features/tools/paint/file'

let dir: string
let drafts: PictureDrafts
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'snotion-keeper-'))
  drafts = new PictureDrafts(() => dir)
})
afterEach(async () => {
  await drafts.letGo()
  rmSync(dir, { recursive: true, force: true })
})
const wait = (ms = 60): Promise<void> => new Promise((r) => setTimeout(r, ms))
let seq = 0
/** 점 대신 바이트만 가진 타일 */
class Fake {
  id = ++seq
  ready = true
  packed: Blob | null = null
  away: (() => Promise<Blob>) | null = null
  get alive(): boolean {
    return this.ready || !!this.packed || !!this.away
  }
  async pack(): Promise<Blob> {
    return (this.packed ??= new Blob([new Uint8Array(3000).fill(this.id)]))
  }
}
const layer = (tiles: Fake[]) => ({ kind: 'pixels', id: 1, name: '바탕', hidden: false, locked: false, opacity: 1, blend: 'normal', tiles: new Map(tiles.map((t, i) => [i, t])) })
/** 되돌리기 목록만 있는 그림. 문서마다 타일이 한 장이다 */
class Picture {
  id = 7
  docs: { w: number; h: number; active: number; sel: null; layers: ReturnType<typeof layer>[] }[] = []
  at = 0
  constructor(...tiles: Fake[]) {
    this.docs = tiles.map((t) => this.of(t))
  }
  of(t: Fake): Picture['docs'][number] {
    return { w: 512, h: 512, active: 1, sel: null, layers: [layer([t])] }
  }
  get doc(): Picture['docs'][number] {
    return this.docs[this.at]!
  }
  get changed(): boolean {
    return this.at > 0
  }
  cold(): Fake[] {
    return this.docs.flatMap((d) => [...d.layers[0]!.tiles.values()])
  }
  get away(): boolean {
    return this.cold().some((t) => !t.ready && !t.packed)
  }
}
/** 화면과 주 프로세스 사이. before는 그 부탁을 들어주기 바로 앞에 한 번 불린다 */
function wired(s: Picture): { keeper: Keeper; log: string[]; id(): string; before: Partial<Record<Ask['what'], () => void>>; failed: string[]; stop(): void } {
  let id = ''
  let stopped = false
  const [log, failed]: [string[], string[]] = [[], []]
  const before: Partial<Record<Ask['what'], () => void>> = {}
  const ask = async (a: Ask): Promise<unknown> => {
    if (stopped) return new Promise(() => {})
    log.push(a.what)
    const first = before[a.what]
    delete before[a.what]
    first?.()
    if (a.what === 'start') return void (id = await drafts.start('그림'))
    if (a.what === 'tile') return drafts.tile(id, a.n, a.bytes)
    if (a.what === 'read') return drafts.read(id, a.n)
    if (a.what === 'tidy') return drafts.tidy(id, a.keep)
    return a.what === 'state' ? drafts.state(id, a.json) : drafts.drop(id)
  }
  const keeper = new Keeper(() => [s as unknown as Session], async () => new Blob(), ask, (m) => failed.push(m))
  keeper.slack = 1
  return { keeper, log, id: () => id, before, failed, stop: () => { stopped = true } }
}

it('문서를 적는 사이에 되돌리고 새로 그려도, 줄인 파일로 마지막에 적은 문서를 열 수 있다', async () => {
  const [base, first, next] = [new Fake(), new Fake(), new Fake()]
  const s = new Picture(base, first)
  s.at = 1
  const w = wired(s)
  // 줄일 만큼 쌓이게 버린 타일을 먼저 적는다
  const dead = [new Fake(), new Fake(), new Fake()]
  s.docs.push(...dead.map((t) => s.of(t)))
  for (const t of dead) expect(await w.keeper.shelve(await packed(t) as unknown as Tile)).toBe(true)
  s.docs.length = 2
  w.before.state = () => {
    s.docs = [s.docs[0]!, s.of(next)]
  }
  w.before.tidy = () => w.stop.call(null)
  w.keeper.rest()
  await wait()
  await drafts.letGo()
  expect(w.failed).toEqual([])
  const got = await drafts.open(w.id())
  const need = tilesIn(got.state)
  expect(need.length).toBeGreaterThan(0)
  for (const n of need) expect((await drafts.read(w.id(), n)).byteLength).toBe(3000)
})
async function packed(t: Fake): Promise<Fake> {
  await t.pack()
  t.ready = false
  return t
}
it('파일을 줄이거나 지우는 사이에 내린 되돌리기 타일도 다시 읽힌다', async () => {
  for (const what of ['state', 'tidy'] as const) {
    const [base, old, now] = [new Fake(), await packed(new Fake()), new Fake()]
    const s = new Picture(base, old, now)
    s.at = 2
    const w = wired(s)
    const dead = await packed(new Fake())
    const kept = s.docs
    s.docs = [...kept, ...[dead, await packed(new Fake()), await packed(new Fake())].map((t) => s.of(t))]
    for (const t of s.cold().slice(3)) await w.keeper.shelve(t as unknown as Tile)
    s.docs = kept
    let shelved: Promise<boolean> | null = null
    w.before[what] = () => { shelved = w.keeper.shelve(old as unknown as Tile) }
    w.keeper.rest()
    // 바쁜 컴퓨터에서는 정해진 시간 안에 끝나지 않는다
    await vi.waitFor(() => expect(w.log).toContain('tidy'), 5000)
    await wait()
    expect(await shelved).toBe(true)
    expect((await old.away!()).size).toBe(3000)
  }
})
it('저장한 때로 되돌아가 파일을 지우는 사이에 타일을 내려도 잃지 않는다', async () => {
  const [base, now] = [new Fake(), new Fake()]
  const s = new Picture(base, now)
  s.at = 1
  const w = wired(s)
  w.keeper.rest()
  await wait()
  await packed(now)
  s.at = 0
  let shelved: Promise<boolean> | null = null
  w.before.drop = () => { shelved = w.keeper.shelve(now as unknown as Tile) }
  w.keeper.rest()
  await wait()
  expect(await shelved).toBe(true)
  expect((await now.away!()).size).toBe(3000)
  // 내려 둔 것이 없으면 파일도 없다
  now.packed = await now.away!()
  now.away = null
  w.keeper.forget(s as unknown as Session)
  await drafts.drop(w.id())
  expect(readdirSync(dir)).toEqual([])
})
it('끄기 전에 부르면 지금 모습까지 다 적고 돌아온다', async () => {
  const s = new Picture(new Fake(), new Fake())
  s.at = 1
  const w = wired(s)
  await w.keeper.finish()
  await drafts.letGo()
  expect(tilesIn((await drafts.open(w.id())).state)).toEqual([s.cold()[1]!.id])
})
