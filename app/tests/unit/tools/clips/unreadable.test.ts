/**
 * 파일을 잠깐 읽지 못할 때(회사 PC의 보안 프로그램이 잠그는 때). 모은 것은 지어낸 것이다.
 * 있던 파일은 한 바이트도 바꾸지 않고 메모리에 모으다가, 다시 읽히면 모두 합친다
 */
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, appendFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FakeClipboard } from '../../../../src/main/tools/clips/fake'
import { ClipsService } from '../../../../src/main/tools/clips/service'
import { ClipStore } from '../../../../src/main/tools/clips/store'
import type { KeyGuard } from '../../../../src/main/tools/clips/vault'
import { CLIPS_ON, CLIPS_PERIOD, type NewClip, type Picture } from '../../../../src/shared/tools/clips'

/** 그 일과 이름이 맞으면 그 까닭으로 실패한다. times가 있으면 그만큼만 실패한다 */
const disk = vi.hoisted(() => ({ deny: null as null | { code: string; op: string; name: RegExp; times?: number } }))
vi.mock('node:fs/promises', async (original) => {
  const real = await original<typeof import('node:fs/promises')>()
  const guarded = <F extends (...x: never[]) => unknown>(op: string, work: F): F => (async (...x: unknown[]) => {
    const d = disk.deny
    if (d && d.op === op && d.name.test(basename(String(x[0])))) {
      if (d.times !== undefined && --d.times <= 0) disk.deny = null
      throw Object.assign(new Error(d.code), { code: d.code })
    }
    return (work as unknown as (...y: unknown[]) => unknown)(...x)
  }) as unknown as F
  return {
    ...real,
    readFile: guarded('read', real.readFile), readdir: guarded('list', real.readdir),
    rename: guarded('rename', real.rename), rm: guarded('remove', real.rm)
  }
})

const guard: KeyGuard = {
  available: async () => true,
  wrap: async (plain) => Buffer.from([...Buffer.from(plain)].reverse()),
  unwrap: async (data) => ({ value: Buffer.from([...data].reverse()).toString(), rewrap: false })
}
const DAY = 86_400_000
let dir: string
let clock: number
beforeEach(() => {
  dir = join(mkdtempSync(join(tmpdir(), 'clips-u-')), 'Clips')
  clock = new Date(2026, 11, 20, 9, 0).getTime()
  disk.deny = null
})
afterEach(() => {
  disk.deny = null
  rmSync(join(dir, '..'), { recursive: true, force: true })
})

const make = (): ClipStore => new ClipStore({ dir: () => dir, guard, now: () => clock })
const text = (t: string): NewClip => ({ kind: 'text', text: t })
const picture: Picture = { png: new Uint8Array(16).fill(7), thumb: new Uint8Array([7]), width: 4, height: 4 }
const texts = (s: ClipStore): string[] => s.list().map((c) => c.text).sort()
const snapshot = (): Record<string, string> => Object.fromEntries(readdirSync(dir).sort().map((f) => [f, readFileSync(join(dir, f)).toString('base64')]))
const ALL = ['고정한 글', '그저께 글', '그림', '어제 글'].sort()

/** 이틀 치와 고정한 것과 그림 */
async function filled(): Promise<ClipStore> {
  const s = make()
  await s.open('7')
  const pinned = await s.add(text('고정한 글'))
  await s.pin(pinned!.id, true)
  await s.add(text('그저께 글'))
  clock += DAY
  await s.add(text('어제 글'))
  await s.add({ kind: 'image', text: '그림' }, picture)
  clock += DAY
  return s
}

describe('저장소', () => {
  const locked = [['날짜 파일', /^2026-12-20\.clips$/], ['고정한 것', /^pins\.clips$/], ['표시', /^on$/]] as const
  for (const code of ['EACCES', 'EBUSY', 'EPERM']) {
    it.each(locked)(`%s을 ${code}로 읽지 못하면 파일을 그대로 두고 메모리에만 모으고, 읽히면 모두 합친다`, async (_what, name) => {
      await filled()
      appendFileSync(join(dir, 'on'), 'mine')
      // 잘린 다른 파일이 있어도, 모두 읽기 전에는 다시 적지 않는다
      appendFileSync(join(dir, '2026-12-21.clips'), Buffer.from([1, 2, 3]))
      const before = snapshot()
      disk.deny = { code, op: 'read', name }
      const s = make()
      expect(await s.open('7')).toEqual({ problem: 'shut' })
      expect([s.shut, s.files, s.list()]).toEqual([true, false, []])
      await s.add(text('잠긴 동안 글'))
      await s.expire()
      expect(await s.retry()).toBe(false)
      expect([snapshot(), texts(s), s.shut]).toEqual([before, ['잠긴 동안 글'], true])
      disk.deny = null
      expect(await s.retry()).toBe(true)
      expect(texts(s)).toEqual([...ALL, '잠긴 동안 글'].sort())
      const again = make()
      await again.open('7')
      expect(texts(again)).toEqual(texts(s))
    })
  }
  it('폴더의 목록을 읽지 못해도 던지지 않고, 아무것도 지우지 않는다', async () => {
    await filled()
    const before = snapshot()
    disk.deny = { code: 'EPERM', op: 'list', name: /^Clips$/ }
    const s = make()
    expect(await s.open('7')).toEqual({ problem: 'shut' })
    await s.sweep('1').catch(() => {})
    await s.add(text('잠긴 동안 글'))
    disk.deny = null
    expect(snapshot()).toEqual(before)
    expect(await s.retry()).toBe(true)
    expect(texts(s)).toEqual([...ALL, '잠긴 동안 글'].sort())
  })
  it('읽은 뒤의 정리를 하지 못해도 열고, 그 파일은 다음에 통째로 다시 적는다', async () => {
    await filled()
    appendFileSync(join(dir, '2026-12-21.clips'), Buffer.from([1, 2, 3]))
    clock -= DAY
    disk.deny = { code: 'EBUSY', op: 'rename', name: /2026-12-21\.clips\.tmp$/ }
    const s = make()
    expect(await s.open('7')).toEqual({})
    expect(texts(s)).toEqual(ALL)
    disk.deny = null
    // 잘린 끝 뒤에 덧붙이면 새것이 함께 버려진다
    await s.add(text('새 글'))
    const again = make()
    await again.open('7')
    expect(texts(again)).toEqual([...ALL, '새 글'].sort())
  })
  it('기간이 지난 그림을 지우지 못해도 연다', async () => {
    await filled()
    clock += 30 * DAY
    disk.deny = { code: 'EBUSY', op: 'remove', name: /\.pic$/ }
    const s = make()
    expect(await s.open('7')).toEqual({})
    expect(texts(s)).toEqual(['고정한 글'])
  })
})

describe('흐름', () => {
  let settings: Map<string, string>
  function service(): ClipsService {
    const clipboard = new FakeClipboard()
    return new ClipsService({
      host: {
        isLocked: () => false, isQuitting: () => false, isOff: () => false, holdKey: () => null, letKey: () => {},
        core: { settings: { get: (k, fallback) => settings.get(k) ?? fallback, setMany: (v) => { for (const [k, x] of Object.entries(v)) settings.set(k, x) } } }
      },
      dir: () => dir, source: () => clipboard, write: (out) => clipboard.write(out), guard, now: () => clock, delay: 0, startDelay: 0,
      records: { core: () => ({ snippets: { all: () => ({}) } }) as never, flush: async () => null }, mac: false,
      openPaste: () => {}, showKeys: () => {}, showCompany: () => {}, policyRead: async () => {}, company: () => null, windows: async () => null,
      notices: { again: () => {}, start: async () => {}, stop: () => {} },
      panel: { open: () => {}, close: () => {}, tell: () => {}, stay: () => {}, said: () => {} }
    })
  }
  beforeEach(() => { settings = new Map() })
  const used = async (): Promise<Record<string, string>> => {
    const s = service()
    await s.enable('7')
    await s.store.add(text('어제의 글'))
    return snapshot()
  }

  it.each([['날짜 파일', /\.clips$/], ['표시', /^on$/]] as const)('%s을 읽지 못한 채 켜지면 꺼진 것이 아니라 열지 못한 것이다', async (_what, name) => {
    const before = await used()
    disk.deny = { code: 'EBUSY', op: 'read', name }
    const s = service()
    await s.resume()
    expect(await s.state()).toMatchObject({ on: true, shut: true, stored: true, files: false, count: 0 })
    expect(snapshot()).toEqual(before)
    disk.deny = null
    await s.retry()
    expect(await s.state()).toMatchObject({ on: true, shut: false, files: true, count: 1 })
  })
  it('폴더를 읽지 못해도 켜기가 던지지 않고 열지 못한 것으로 둔다', async () => {
    const before = await used()
    disk.deny = { code: 'EACCES', op: 'list', name: /^Clips$/ }
    const s = service()
    await s.resume()
    expect(await s.state()).toMatchObject({ on: true, shut: true })
    disk.deny = null
    expect(snapshot()).toEqual(before)
  })
  it('표시를 읽지 못하면 켜기를 눌러도 비우지 않고 까닭을 알린다', async () => {
    const before = await used()
    disk.deny = { code: 'EPERM', op: 'read', name: /^on$/ }
    await expect(service().enable('7')).rejects.toThrow('EPERM')
    disk.deny = null
    expect(snapshot()).toEqual(before)
    expect([existsSync(join(dir, 'key')), settings.get(CLIPS_PERIOD)]).toEqual([true, '7'])
    expect(settings.get(CLIPS_ON)).toBe(readFileSync(join(dir, 'on'), 'utf8'))
  })

  /** 표시를 한 번 읽지 못하고 곧바로 읽힌다 */
  const once = (): void => { disk.deny = { code: 'EBUSY', op: 'read', name: /^on$/, times: 1 } }
  const mark = (value: string): void => writeFileSync(join(dir, 'on'), value)
  const kept = (): Record<string, string> => Object.fromEntries(Object.entries(snapshot()).filter(([f]) => f !== 'on'))

  for (const period of ['7', 'quit'] as const) {
    it(`표시가 곧바로 읽혔는데 설정과 다르면 읽지도 지우지도 않고 모으지 않는다(기간 ${period})`, async () => {
      await used()
      settings.set(CLIPS_PERIOD, period)
      mark('another-folder')
      const before = snapshot()
      once()
      const s = service()
      await s.resume()
      expect(await s.state()).toMatchObject({ on: false, shut: false, count: 0 })
      expect([snapshot(), s.store.list()]).toEqual([before, []])
    })
  }
  it('표시가 곧바로 읽혔는데 지우다 만 것이면 읽지 않고 마저 지운다', async () => {
    await used()
    mark('off')
    once()
    const s = service()
    await s.resume()
    expect(await s.state()).toMatchObject({ on: false, stored: false, count: 0 })
    expect([existsSync(dir), settings.get(CLIPS_ON), s.store.list()]).toEqual([false, '', []])
  })
  it.each([['다시 시도', 'retry'], ['비우고 새로 시작', 'reset']] as const)('%s도 표시가 설정과 다르면 읽지도 지우지도 않고 모으기를 그만둔다', async (_what, how) => {
    await used()
    disk.deny = { code: 'EBUSY', op: 'read', name: /^on$/ }
    const s = service()
    await s.resume()
    disk.deny = null
    mark('another-folder')
    const before = snapshot()
    await s[how]()
    expect(await s.state()).toMatchObject({ on: false, shut: false, count: 0 })
    expect(snapshot()).toEqual(before)
  })
  it('다시 시도할 때 지우다 만 것이면 마저 지운다', async () => {
    await used()
    disk.deny = { code: 'EBUSY', op: 'read', name: /^on$/ }
    const s = service()
    await s.resume()
    disk.deny = null
    mark('off')
    await s.retry()
    expect(await s.state()).toMatchObject({ on: false, stored: false })
    expect([existsSync(dir), settings.get(CLIPS_ON)]).toEqual([false, ''])
  })
  it('잠금을 푼 뒤 다시 여는 길도 표시를 견준다', async () => {
    await used()
    const s = service()
    await s.resume()
    await s.lock()
    mark('another-folder')
    const before = kept()
    await s.unlock()
    expect(await s.state()).toMatchObject({ on: false, count: 0 })
    expect([kept(), s.store.list()]).toEqual([before, []])
  })
})
