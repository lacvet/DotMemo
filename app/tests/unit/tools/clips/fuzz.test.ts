/**
 * 켜기, 끄기, 기간, 고정, 지우기, 잠금, 다시 켜기를 씨앗이 정한 순서로 섞고, 읽기·적기·지우기를 막는다.
 * 파일이 맞춰진 때에는 지운 것이 돌아오지 않고 남긴 것이 사라지지 않아야 한다. 크게 돌릴 때는 `FUZZ_RUNS=4000`
 */
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { FakeClipboard } from '../../../../src/main/tools/clips/fake'
import { ClipsService } from '../../../../src/main/tools/clips/service'
import { ClipStore } from '../../../../src/main/tools/clips/store'
import { CLIPS_ON, CLIPS_PERIOD, type ClipPeriod, type Picture } from '../../../../src/shared/tools/clips'
import { disk, guard, type Op } from './faulty'

vi.mock('node:fs/promises', async (original) => (await import('./faulty')).faulty(await original()))

const DAY = 86_400_000
const PERIODS = ['1', '7', '30', 'quit'] as const
const DATED = /^\d{4}-\d\d-\d\d\.clips$/
/** 막을 수 있는 것. 이름은 faulty가 보는 파일 이름이다 */
const FAULTS: readonly (readonly [Op, RegExp])[] = [
  ['list', /^Clips$/], ['read', /^on$/], ['read', DATED], ['read', /^pins\.clips$/], ['read', /^key$/],
  ['rename', /\.tmp$/], ['write', /\.tmp$/], ['append', DATED], ['append', /^pins\.clips$/],
  ['remove', DATED], ['remove', /^pins\.clips$/], ['remove', /^key$/], ['remove', /\.pic$/]
]
const OPS = ['enable', 'disable', 'period', 'retry', 'reset', 'removeAll', 'remove', 'pin', 'pin', 'add', 'add', 'add', 'add',
  'restart', 'restart', 'lock', 'unlock', 'clock', 'expire', 'fault', 'fault', 'fault', 'heal', 'heal', 'mark'] as const
const picture: Picture = { png: new Uint8Array(16).fill(7), thumb: new Uint8Array([7]), width: 4, height: 4 }

interface Item { where: 'disk' | 'mem'; at: number; pinned: boolean }
interface Unsynced { torn: Set<string>; junk: Set<string>; period: string }

afterEach(() => { disk.deny = null })

/** 씨앗 하나를 돌려 어긋난 것을 돌려준다. 없으면 null */
async function one(seed: number, steps: number): Promise<string | null> {
  let x = (seed * 2654435761) % 2147483647 || 1
  const rnd = (n: number): number => { x = (x * 48271) % 2147483647; return x % n }
  const pick = <T>(a: readonly T[]): T => a[rnd(a.length)]!
  const root = mkdtempSync(join(tmpdir(), 'clips-f-'))
  const dir = join(root, 'Clips')
  let clock = new Date(2026, 11, 20, 9, 0).getTime()
  disk.deny = null
  const settings = new Map<string, string>()
  const clipboard = new FakeClipboard()
  const make = (): ClipsService => new ClipsService({
    host: {
      isLocked: () => false, isQuitting: () => false, isOff: () => false, holdKey: () => null, letKey: () => {},
      core: { settings: { get: (k, f) => settings.get(k) ?? f, setMany: (v) => { for (const [k, y] of Object.entries(v)) settings.set(k, y) } } }
    },
    dir: () => dir, source: () => clipboard, write: (o) => clipboard.write(o), guard, now: () => clock, delay: 0, startDelay: 0,
    records: { core: () => ({ snippets: { all: () => ({}) } }) as never, flush: async () => null }, mac: false,
    openPaste: () => {}, showKeys: () => {}, showCompany: () => {}, policyRead: async () => {}, company: () => null, windows: async () => null,
    notices: { again: () => {}, start: async () => {}, stop: () => {} },
    panel: { open: () => {}, close: () => {}, tell: () => {}, stay: () => {}, said: () => {} }
  })
  let s = make()
  let locked = false
  let n = 0
  let failure: string | null = null
  const live = new Map<string, Item>()
  const dead = new Set<string>()
  const trace: string[] = []
  const inside = (): Unsynced => s.store as unknown as Unsynced
  const synced = (): boolean => !inside().torn.size && !inside().junk.size
  const markNow = (): string | null => { try { return readFileSync(join(dir, 'on'), 'utf8') } catch { return null } }
  const markDenied = (): boolean => !!disk.deny && disk.deny.name.test('on') && disk.deny.op === 'read'
  const forget = (w: Item['where'] | 'all'): void => { for (const [t, i] of live) if (w === 'all' || i.where === w) live.delete(t) }
  const kill = (w: Item['where'] | 'all'): void => { for (const [t, i] of live) if (w === 'all' || i.where === w) { live.delete(t); dead.add(t) } }
  const shown = (): string[] => s.store.list().map((c) => c.text)
  const toDisk = (): void => { for (const [t, i] of live) if (shown().includes(t)) i.where = 'disk' }
  /** 지금 파일을 처음부터 다시 연 것. 그림 파일의 수도 센다 */
  const peek = async (): Promise<{ texts: Set<string>; images: number; pics: number }> => {
    if (!existsSync(dir)) return { texts: new Set(), images: 0, pics: 0 }
    const held = disk.deny
    disk.deny = null
    const copy = join(root, 'peek')
    rmSync(copy, { recursive: true, force: true })
    cpSync(dir, copy, { recursive: true })
    const p = new ClipStore({ dir: () => copy, guard, now: () => clock })
    await p.open('30')
    const pics = readdirSync(copy).filter((f) => f.endsWith('.pic')).length
    disk.deny = held
    return { texts: new Set(p.list().map((c) => c.text)), images: p.list().filter((c) => c.kind === 'image').length, pics }
  }
  /** 맞추지 못한 채 메모리를 버리면, 적지 못한 것은 남지 않는다 */
  const losing = async (): Promise<void> => {
    if (synced()) return
    const { texts } = await peek()
    for (const [t, i] of live) if (i.where === 'disk' && !texts.has(t)) live.delete(t)
  }
  const wrong = (what: string): void => { failure ??= `seed=${seed} ${what}\n${trace.join('\n')}` }
  const attempt = async (work: () => Promise<unknown>): Promise<boolean> => {
    try {
      await work()
      return true
    } catch (e) {
      trace.push(`  던짐 ${(e as Error).message.slice(0, 40)}`)
      return false
    }
  }

  const act: Record<(typeof OPS)[number], (ready: boolean, st: Awaited<ReturnType<ClipsService['state']>>) => Promise<void>> = {
    async enable(_ready, st) {
      if (st.on || locked) return
      const p = pick<ClipPeriod>(PERIODS)
      trace.push(`enable(${p})`)
      const want = settings.get(CLIPS_ON)
      const wipes = !want || markNow() !== want
      if (await attempt(() => s.enable(p))) {
        forget('mem')
        if (wipes) kill('disk')
        if (p === 'quit') { for (const i of live.values()) i.where = 'mem'; forget('mem') }
      } else if (wipes) forget('disk')
    },
    async disable() {
      if (locked || !settings.get(CLIPS_ON)) return
      trace.push('disable')
      if (await attempt(() => s.disable())) kill('all')
      else forget('all')
    },
    async period(ready) {
      if (!ready) return
      const p = pick<ClipPeriod>(PERIODS)
      trace.push(`setPeriod(${p})`)
      const shut = s.store.shut
      // 실패하면 바꾸기 전 그대로여야 한다
      if (!(await attempt(() => s.setPeriod(p))) || shut) return
      if (p === 'quit') for (const [t, i] of live) { if (shown().includes(t)) i.where = 'mem'; else live.delete(t) }
      else if (s.store.files) toDisk()
    },
    async retry(ready, st) { await reopen('retry', ready && st.shut) },
    async reset(ready, st) { await reopen('reset', ready && st.shut) },
    async removeAll(ready) {
      if (!ready) return
      trace.push('removeAll')
      const shut = s.store.shut
      if (await attempt(() => s.removeAll())) kill('all')
      else if (shut) forget('all')
      else kill('all')
    },
    async remove(ready) {
      if (!ready || !s.store.list().length) return
      const c = pick(s.store.list())
      trace.push(`remove(${c.text})`)
      await attempt(() => s.remove([c.id]))
      if (shown().includes(c.text)) return wrong(`지웠는데 목록에 있음 ${c.text}`)
      live.delete(c.text)
      dead.add(c.text)
    },
    async pin(ready) {
      if (!ready || !s.store.list().length) return
      const c = pick(s.store.list())
      const on = !c.pinned
      trace.push(`pin(${c.text},${on})`)
      const done = await attempt(() => s.pin(c.id, on))
      const now = s.store.list().find((k) => k.id === c.id)
      if (!done && !!now?.pinned !== !!c.pinned) wrong(`실패했는데 고정이 바뀜 ${c.text}`)
      const i = live.get(c.text)
      if (i && done) i.pinned = on
    },
    async add(ready) {
      if (!ready) return
      const t = `t${n++}`
      const image = rnd(4) === 0
      trace.push(`add(${t}${image ? ', 그림' : ''}${s.store.files ? '' : ', 메모리'})`)
      await attempt(async () => {
        if (await s.store.add({ kind: image ? 'image' : 'text', text: t }, image ? picture : undefined)) {
          live.set(t, { where: s.store.files ? 'disk' : 'mem', at: clock, pinned: false })
        }
      })
    },
    async restart() {
      const want = settings.get(CLIPS_ON)
      const off = !!want && markNow() === 'off' && !markDenied()
      const quit = rnd(2) === 0
      trace.push(quit ? '끝내고 다시 켜기' : '죽고 다시 켜기')
      if (quit) await s.settle()
      else await s.store.idle()
      // 끝내 맞추지 못한 것은 다시 켜면 돌아올 수 있고, 적지 못한 것은 남지 않는다
      if (!synced()) { await losing(); const { texts } = await peek(); for (const t of texts) dead.delete(t) }
      forget('mem')
      s = make()
      locked = false
      await attempt(() => s.resume())
      if (off) kill('all')
      if ((await s.state()).on && settings.get(CLIPS_PERIOD) === 'quit') forget('disk')
    },
    async lock() {
      if (locked) return
      trace.push('lock')
      locked = true
      await s.lock()
      await losing()
    },
    async unlock(_ready, st) {
      if (!locked) return
      // '앱을 끌 때까지'는 잠가도 버리지 않아 다시 열지 않고, 표시도 다시 보지 않는다
      const off = st.on && (s as unknown as { dropped: boolean }).dropped && markNow() === 'off' && !markDenied()
      trace.push('unlock')
      locked = false
      await attempt(() => s.unlock())
      if (off) kill('all')
    },
    async clock() {
      const by = pick([3_600_000, 3_600_000, DAY, 2 * DAY])
      clock += by
      trace.push(`clock+${by / 3_600_000}h`)
    },
    async expire() {
      trace.push('expire')
      await attempt(() => s.expire())
    },
    async fault() {
      const [op, name] = pick(FAULTS)
      const times = rnd(3) === 0 ? 1 : undefined
      disk.deny = { code: pick(['EBUSY', 'EACCES', 'EPERM']), op, name, times }
      trace.push(`fault ${op} ${name.source}${times ? ' 한 번' : ''}`)
    },
    async heal() {
      disk.deny = null
      const want = settings.get(CLIPS_ON)
      if (want && markNow() === 'other-folder') writeFileSync(join(dir, 'on'), want)
      trace.push('heal')
    },
    async mark() {
      const m = markNow()
      if (m === null || m === 'off' || rnd(3)) return
      const v = pick(['off', 'other-folder', 'other-folder'])
      writeFileSync(join(dir, 'on'), v)
      trace.push(`표시=${v}`)
    }
  }
  async function reopen(how: 'retry' | 'reset', may: boolean): Promise<void> {
    if (!may) return
    trace.push(how)
    const before = existsSync(join(dir, 'key'))
    if (markNow() === 'off' && !markDenied()) kill('all')
    if (await attempt(() => s[how]())) {
      const now = await s.state()
      if (!now.on || now.shut) return
      if (how === 'reset') forget('disk')
      if (s.store.files) toDisk()
    } else if (how === 'reset' && before) forget('disk')
  }

  async function compare(after: string): Promise<void> {
    const period = inside().period
    // 기간이 지난 것은 사라져도 된다
    if (period && period !== 'quit') for (const [t, i] of live) if (!i.pinned && i.at < clock - Number(period) * DAY) live.delete(t)
    const on = (await s.state()).on
    const list = shown()
    // 표시가 off인 채 꺼져 있으면 지우다 막힌 것이다. 다음에 켤 때 마저 지운다
    const erasing = !on && markNow() === 'off'
    const kept = synced() && !erasing ? await peek() : null
    for (const [t, i] of live) {
      if (i.where === 'disk' && kept && !kept.texts.has(t)) wrong(`사라짐(디스크) ${t} (${after})`)
      else if (i.where === 'mem' && !list.includes(t)) {
        if (on && !locked) wrong(`사라짐(메모리) ${t} (${after})`)
        live.delete(t)
      }
    }
    for (const t of dead) if (kept?.texts.has(t) || (on && list.includes(t))) wrong(`되살아남 ${t} (${after})`)
    if (kept && s.store.files && !locked && !s.store.shut && kept.pics !== kept.images) wrong(`남은 그림 파일 ${kept.pics - kept.images} (${after})`)
  }

  for (let step = 0; step < steps && !failure; step++) {
    const st = await s.state()
    const op = pick(OPS)
    const before = trace.length
    try {
      await act[op](st.on && !locked, st)
      if (trace.length > before) await compare(op)
    } catch (e) {
      wrong(`예외가 밖으로 나옴 ${op} ${(e as Error).message.slice(0, 80)}`)
    }
  }
  // 디스크가 돌아오면 모두 맞춰져야 한다
  if (!failure) {
    await act.heal(false, await s.state())
    await act.unlock(false, await s.state())
    await s.settle()
    await compare('끝')
  }
  disk.deny = null
  await s.store.idle()
  rmSync(root, { recursive: true, force: true })
  return failure
}

describe('무작위 순서', () => {
  it('어긋나는 것이 없다', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const from = Number(process.env['FUZZ_FROM'] ?? 0)
    const runs = Number(process.env['FUZZ_RUNS'] ?? 50)
    let failure: string | null = null
    for (let seed = from; seed < from + runs && !failure; seed++) failure = await one(seed, 45)
    expect(failure).toBeNull()
  }, 1_800_000)
})
