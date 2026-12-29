/** 회사가 막았을 때: 분명히 껐으면 지우고, 확인하지 못했으면 모으지 않되 파일은 둔다. 가짜 클립보드로 돌린다 */
import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FakeClipboard } from '../../../../src/main/tools/clips/fake'
import type { Rule } from '../../../../src/main/tools/clips/gate'
import { ClipsService } from '../../../../src/main/tools/clips/service'
import type { KeyGuard } from '../../../../src/main/tools/clips/vault'
import { CLIPS_ON, CLIPS_PERIOD } from '../../../../src/shared/tools/clips'

let dir = ''
let company: Rule = null
let windows: Rule = null
let asked = 0
let settings: Map<string, string>
let clipboard: FakeClipboard
let changed: () => void
let listening = false
let held = false
const HOUR = 3_600_000
const TODAY = new Date(2026, 11, 26, 12).getTime()
let now = TODAY
let read: Promise<unknown> = Promise.resolve()
let opens = true

const guard: KeyGuard = {
  available: async () => true,
  wrap: async (plain) => Buffer.from(`w:${[...plain].reverse().join('')}`),
  unwrap: async (data) => {
    if (!opens) throw new Error('denied')
    return { value: [...data.toString().slice(2)].reverse().join(''), rewrap: false }
  }
}
const service = (): ClipsService => new ClipsService({
  host: {
    isLocked: () => false, isQuitting: () => false, isOff: () => false, holdKey: () => { held = true; return null }, letKey: () => { held = false },
    core: { settings: { get: (k, fallback) => settings.get(k) ?? fallback, setMany: (v) => { for (const [k, x] of Object.entries(v)) settings.set(k, x) } } }
  },
  company: () => company, policyRead: () => read, windows: async () => { asked++; return windows },
  dir: () => dir, source: () => clipboard, write: (out) => clipboard.write(out), guard, now: () => now, delay: 300, startDelay: 0,
  records: { core: () => ({ snippets: { all: () => ({}) } }) as never, flush: async () => null }, mac: false, openPaste: () => {}, showKeys: () => {}, showCompany: () => {},
  notices: { again: () => {}, async start(on) { changed = on; listening = true }, stop: () => { listening = false } },
  panel: { open: () => {}, close: () => {}, tell: () => {}, stay: () => {}, said: () => {} }
})

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] })
  dir = join(mkdtempSync(join(tmpdir(), 'clips-b-')), 'Clips')
  company = null
  windows = null
  asked = 0
  settings = new Map()
  clipboard = new FakeClipboard()
  changed = () => {}
  listening = false
  held = false
  now = TODAY
  read = Promise.resolve()
  opens = true
})
afterEach(() => {
  vi.useRealTimers()
  rmSync(join(dir, '..'), { recursive: true, force: true })
})

async function copy(s: ClipsService, text: string): Promise<void> {
  clipboard.set({ text })
  changed()
  await vi.advanceTimersByTimeAsync(300)
  await s.idle()
}
const files = (): string[] => (existsSync(dir) ? readdirSync(dir).sort() : [])
/** 어제 켜서 하나 모은 컴퓨터 */
async function used(): Promise<string[]> {
  const s = service()
  await s.enable('7')
  await copy(s, '어제의 글')
  changed = () => {}
  listening = false
  held = false
  clipboard.calls.length = 0
  asked = 0
  return files()
}

describe('켤 때', () => {
  it.each([
    ['company', 'off', 'company'], ['company', 'unread', 'company-unread'], ['windows', 'off', 'windows'], ['windows', 'unread', 'windows-unread']
  ] as const)('%s 정책이 %s이면 켜지 않고 까닭을 알린다', async (which, rule, block) => {
    if (which === 'company') company = rule
    else windows = rule
    const s = service()
    await s.enable('7')
    expect(await s.state()).toMatchObject({ on: false, block, stored: false })
    expect([files(), listening, held, settings.get(CLIPS_ON) ?? '']).toEqual([[], false, false, ''])
  })
})

describe('켜 둔 앱을 시작할 때', () => {
  it('윈도우의 정책은 켤 때와 시작할 때 한 번씩 읽는다', async () => {
    await used()
    const s = service()
    await s.resume()
    await s.resume()
    await copy(s, '오늘의 글')
    expect([asked, (await s.state()).block, s.store.list().length]).toEqual([1, null, 2])
  })
  it('회사 정책이 분명히 껐으면 멈추고 지운다', async () => {
    await used()
    company = 'off'
    const s = service()
    await s.resume()
    expect(await s.state()).toMatchObject({ on: false, block: 'company', stored: false, count: 0 })
    expect([files(), settings.get(CLIPS_ON), listening, clipboard.calls]).toEqual([[], '', false, []])
  })
  it.each([
    ['company', 'unread', 'company-unread'], ['windows', 'off', 'windows'], ['windows', 'unread', 'windows-unread']
  ] as const)('%s 정책이 %s이면 모으지 않고 파일은 그대로 둔다', async (which, rule, block) => {
    const before = await used()
    if (which === 'company') company = rule
    else windows = rule
    const s = service()
    await s.resume()
    expect(await s.state()).toMatchObject({ on: false, block, stored: true, count: 0 })
    expect([files(), listening, held, clipboard.calls]).toEqual([before, false, false, []])
    expect(await s.list('', 'all')).toEqual({ rows: [], total: 0 })
    await expect(s.copy(['x'], 'rich')).rejects.toThrow('복사할 수 없는 것입니다.')
    // 볼 수는 없어도 지울 수는 있다
    await s.disable()
    expect([files(), settings.get(CLIPS_ON), (await s.state()).stored]).toEqual([[], '', false])
  })
  it('다시 쓸 수 있게 되면 있던 것을 그대로 읽는다', async () => {
    await used()
    windows = 'unread'
    await service().resume()
    windows = null
    const s = service()
    await s.resume()
    expect(s.store.list().map((c) => c.text)).toEqual(['어제의 글'])
  })
})

describe('켜 둔 동안 회사 정책이 바뀌면', () => {
  it('바로 읽기를 멈추고 목록을 감춘다. 지우는 것은 다음에 켤 때다', async () => {
    const s = service()
    await s.enable('7')
    await copy(s, '앞의 글')
    const before = files()
    company = 'off'
    clipboard.calls.length = 0
    await copy(s, '뒤의 글')
    expect([clipboard.calls, files(), (await s.list('', 'all')).total]).toEqual([[], before, 0])
    expect(await s.state()).toMatchObject({ block: 'company', stored: true })
  })
})

describe('까닭을 다시 볼 때', () => {
  it('켜지 않은 컴퓨터는 창을 다시 열면 다시 확인한다', async () => {
    windows = 'unread'
    const s = service()
    await s.enable('7')
    s.opened()
    expect((await s.state()).block).toBeNull()
    windows = null
    await s.enable('7')
    expect((await s.state()).on).toBe(true)
  })
  it('켜 둔 컴퓨터는 창을 다시 열어도 까닭이 남는다', async () => {
    await used()
    windows = 'off'
    const s = service()
    await s.resume()
    s.opened()
    expect((await s.state()).block).toBe('windows')
  })
})

/** 열지 않고도 이름으로 아는 것들. 내용은 읽지 않으므로 아무 바이트다 */
const PIC = '00000000-0000-0000-0000-000000000000.pic'
const OLD = ['2026-12-01.clips', '2026-12-18.clips', '2026-12-18.clips.tmp']
const STAY = ['2026-12-19.clips', PIC, 'pins.clips']
async function aged(period = '7'): Promise<void> {
  await used()
  for (const name of [...OLD, ...STAY]) writeFileSync(join(dir, name), 'x')
  settings.set(CLIPS_PERIOD, period)
}
const has = (names: readonly string[]): boolean[] => names.map((n) => files().includes(n))

describe('막혔거나 열지 못한 동안에도 기간은 지킨다', () => {
  it.each([
    ['company', 'unread'], ['windows', 'off'], ['windows', 'unread']
  ] as const)('%s 정책이 %s이면 날짜가 지난 파일을 이름만 보고 지운다. 고정한 것과 그림은 둔다', async (which, rule) => {
    await aged()
    if (which === 'company') company = rule
    else windows = rule
    await service().resume()
    expect([has(OLD), has(STAY), clipboard.calls, listening]).toEqual([[false, false, false], [true, true, true], [], false])
  })
  it('고른 기간 안의 것은 둔다', async () => {
    await aged('30')
    windows = 'off'
    await service().resume()
    expect(has(OLD)).toEqual([true, true, true])
  })
  it('켜 둔 채 시간이 지나면 한 시간마다 지운다', async () => {
    await aged()
    windows = 'off'
    const s = service()
    await s.resume()
    now = TODAY + 7 * 24 * HOUR
    await vi.advanceTimersByTimeAsync(HOUR)
    await s.idle()
    expect([files().includes('2026-12-19.clips'), has(['pins.clips', PIC])]).toEqual([false, [true, true]])
  })
  it('열쇠를 열지 못해도 지운다', async () => {
    await aged()
    opens = false
    const s = service()
    await s.resume()
    expect([(await s.state()).shut, has(OLD), has(STAY)]).toEqual([true, [false, false, false], [true, true, true]])
  })
  it('다시 막히지 않고 켜면 한 시간마다 하는 일은 하나다', async () => {
    await aged()
    windows = 'unread'
    const s = service()
    // used()가 켠 서비스의 것은 그대로 남아 있다
    const before = vi.getTimerCount()
    await s.resume()
    await s.resume()
    expect(vi.getTimerCount()).toBe(before + 1)
    await s.disable()
    expect(vi.getTimerCount()).toBe(before)
  })
})

describe('정책을 읽기 전에 다시 시작하라고 하면', () => {
  it('다 읽을 때까지 기다린 뒤에 정한다. 껐으면 시작하지 않고 지운다', async () => {
    await used()
    let done = (): void => {}
    read = new Promise<void>((r) => { done = r })
    const s = service()
    const resumed = s.resume()
    // 파일 읽기는 진짜 시간이 걸린다. 기다리지 않는 코드라면 그사이에 시작한다
    await sleep(100)
    expect([listening, clipboard.calls, asked]).toEqual([false, [], 0])
    company = 'off'
    done()
    await resumed
    expect([files(), listening, settings.get(CLIPS_ON), asked]).toEqual([[], false, '', 0])
  })
})
