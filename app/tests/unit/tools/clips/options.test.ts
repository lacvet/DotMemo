/** 설정에서 바꾸는 것: 그림, 휴대전화 번호, 두는 기간. 가짜 클립보드로 돌린다 */
import { existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FakeClipboard } from '../../../../src/main/tools/clips/fake'
import { ClipsService } from '../../../../src/main/tools/clips/service'
import type { KeyGuard } from '../../../../src/main/tools/clips/vault'
import { CLIPS_MOBILE, CLIPS_PERIOD, CLIPS_PICTURES } from '../../../../src/shared/tools/clips'

const DAY = 86_400_000
let dir = ''
let clock = 0
let usable = true
let settings: Map<string, string>
let clipboard: FakeClipboard
let changed: () => void

const guard: KeyGuard = {
  available: async () => usable,
  wrap: async (plain) => Buffer.from(`w:${[...plain].reverse().join('')}`),
  unwrap: async (data) => ({ value: [...data.toString().slice(2)].reverse().join(''), rewrap: false })
}
const service = (): ClipsService => new ClipsService({
  host: {
    isLocked: () => false, isQuitting: () => false, isOff: () => false, holdKey: () => null, letKey: () => {},
    core: { settings: { get: (k, fallback) => settings.get(k) ?? fallback, setMany: (v) => { for (const [k, x] of Object.entries(v)) settings.set(k, x) } } }
  },
  policyRead: async () => {}, company: () => null, windows: async () => null,
  dir: () => dir, source: () => clipboard, write: (out) => clipboard.write(out), guard, now: () => clock, delay: 300, startDelay: 0,
  records: { core: () => ({ snippets: { all: () => ({}) } }) as never, flush: async () => null }, mac: false, openPaste: () => {}, showKeys: () => {}, showCompany: () => {},
  notices: { again: () => {}, async start(on) { changed = on }, stop: () => {} },
  panel: { open: () => {}, close: () => {}, tell: () => {}, stay: () => {}, said: () => {} }
})

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] })
  dir = join(mkdtempSync(join(tmpdir(), 'clips-o-')), 'Clips')
  clock = Date.UTC(2026, 11, 26, 3)
  usable = true
  settings = new Map()
  clipboard = new FakeClipboard()
})
afterEach(() => {
  vi.useRealTimers()
  rmSync(join(dir, '..'), { recursive: true, force: true })
})

async function copy(s: ClipsService, data: object): Promise<void> {
  clipboard.set(data)
  changed()
  await vi.advanceTimersByTimeAsync(300)
  await s.idle()
}
const texts = (s: ClipsService): string[] => s.store.list().map((c) => c.text)
const files = (): string[] => (existsSync(dir) ? readdirSync(dir) : [])
const picture = { png: Buffer.from('png-bytes'), thumb: Buffer.from('thumb'), width: 4, height: 4 }

describe('그림과 번호', () => {
  it('그림도 모으기를 끄면 그림을 읽지 않는다', async () => {
    const s = service()
    await s.enable('7')
    settings.set(CLIPS_PICTURES, 'false')
    clipboard.calls.length = 0
    await copy(s, { picture })
    expect([s.store.list(), clipboard.calls.includes('image')]).toEqual([[], false])
    // 회사가 막은 것이 아니므로 창에 그 말을 적지 않는다
    expect((await s.state()).pictures).toBe(true)
  })
  it('휴대전화 번호는 처음에는 남기고, 켜면 가린다. 가려 둔 것을 남길 때도 같다', async () => {
    const s = service()
    await s.enable('7')
    await copy(s, { text: '연락처 010-1234-5678' })
    settings.set(CLIPS_MOBILE, 'true')
    await copy(s, { text: '담당 010-9876-5432' })
    expect(texts(s)[1]).toBe('연락처 010-1234-5678')
    expect(texts(s)[0]).not.toContain('9876-5432')
    await copy(s, { text: 'Summer74#' })
    const hidden = (await s.list('', 'all')).rows.find((r) => r.kind === 'hidden')!
    await s.keep(hidden.id)
    expect(texts(s)).toContain('Summer74#')
  })
})

describe('두는 기간', () => {
  async function aged(s: ClipsService): Promise<void> {
    await s.enable('30')
    await copy(s, { text: '사흘 전' })
    clock += 3 * DAY
    await copy(s, { text: '방금' })
  }
  it('줄이면 지워질 수를 먼저 알려 주고, 바꾸면 지운다', async () => {
    const s = service()
    await aged(s)
    expect([s.expiring('1'), s.expiring('7'), texts(s)]).toEqual([1, 0, ['방금', '사흘 전']])
    expect(s.usage()).toMatchObject({ count: 2, pins: 0 })
    await s.setPeriod('1')
    expect([texts(s), settings.get(CLIPS_PERIOD), (await s.state()).period]).toEqual([['방금'], '1', '1'])
  })
  it('앱을 끌 때까지로 바꾸면 파일을 지우고, 다시 날수로 바꾸면 다시 만든다', async () => {
    const s = service()
    await aged(s)
    await s.setPeriod('quit')
    expect([files().filter((f) => f !== 'on'), texts(s), (await s.state()).files]).toEqual([[], ['방금', '사흘 전'], false])
    await s.setPeriod('7')
    expect([files().length > 1, (await s.state()).files]).toEqual([true, true])
  })
  it('암호를 쓸 수 없으면 날수를 골라도 앱을 끌 때까지로 남는다', async () => {
    usable = false
    const s = service()
    await s.enable('7')
    await s.setPeriod('30')
    expect([settings.get(CLIPS_PERIOD), (await s.state()).files, (await s.state()).canKeep]).toEqual(['quit', false, false])
  })
})
