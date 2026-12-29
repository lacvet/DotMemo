/** 흐름: 가짜 클립보드, 가짜 알림, 가짜 암호로 돌린다. 진짜 클립보드는 부르지 않는다 */
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FakeClipboard, type FakeData } from '../../../../src/main/tools/clips/fake'
import { ClipsService } from '../../../../src/main/tools/clips/service'
import type { KeyGuard } from '../../../../src/main/tools/clips/vault'
import { CLIPS_KEY, CLIPS_ON, CLIPS_PERIOD, HIDE_MS } from '../../../../src/shared/tools/clips'

let dir = ''
let clock = 0
let usable = true
let locked = false
let quitting = false
let settings: Map<string, string>
let clipboard: FakeClipboard
let notices: { changed: () => void; gone: (why: string) => void; starts: number; on: boolean; fail: boolean }
let held: (() => void) | null
let opened: (string | undefined)[]

const guard: KeyGuard = {
  available: async () => usable,
  wrap: async (plain) => Buffer.from(`w:${[...plain].reverse().join('')}`),
  unwrap: async (data) => ({ value: [...data.toString().slice(2)].reverse().join(''), rewrap: false })
}

const REAL = { ...guard }

let mac = false
function service(): ClipsService {
  return new ClipsService({
    host: {
      isLocked: () => locked,
      isQuitting: () => quitting,
      isOff: () => false,
      holdKey: (_setting, run) => { held = run; return null },
      letKey: () => { held = null },
      core: {
        settings: {
          get: (k, fallback) => settings.get(k) ?? fallback,
          setMany: (v) => { for (const [k, x] of Object.entries(v)) settings.set(k, x) }
        }
      }
    },
    dir: () => dir, source: () => clipboard, write: (out) => clipboard.write(out), guard, now: () => clock, delay: 300, startDelay: 0,
    records: { core: () => ({ snippets: { all: () => ({}) } }) as never, flush: async () => null }, mac, openPaste: () => {}, showKeys: () => {}, showCompany: () => {}, policyRead: async () => {}, company: () => null, windows: async () => null,
    notices: {
      async start(changed, gone) {
        notices.starts++
        if (notices.fail) throw new Error('no window')
        Object.assign(notices, { changed, gone, on: true })
      },
      stop: () => { notices.on = false },
      again: () => {}
    },
    panel: { open: (from) => void opened.push(from), close: () => void opened.push('close'), tell: () => {}, stay: () => {}, said: () => {} }
  })
}

beforeEach(() => {
  mac = false
  Object.assign(guard, REAL)
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] })
  dir = join(mkdtempSync(join(tmpdir(), 'clips-s-')), 'Clips')
  clock = Date.UTC(2026, 11, 26, 3)
  usable = true
  locked = false
  quitting = false
  settings = new Map()
  clipboard = new FakeClipboard()
  notices = { changed: () => {}, gone: () => {}, starts: 0, on: false, fail: false }
  held = null
  opened = []
})
afterEach(() => {
  vi.useRealTimers()
  rmSync(join(dir, '..'), { recursive: true, force: true })
})

/** 무언가를 복사하고 읽기가 끝날 때까지 */
async function copy(s: ClipsService, text: string): Promise<void> {
  clipboard.set({ text })
  notices.changed()
  await vi.advanceTimersByTimeAsync(300)
  await s.idle()
}
const texts = (s: ClipsService): string[] => s.store.list().map((c) => c.text)
const disk = (): string => (existsSync(dir) ? readdirSync(dir).map((f) => readFileSync(join(dir, f), 'latin1')).join('') : '')

describe('켜고 모으기', () => {
  it('켜면 설정과 이 컴퓨터에 같은 번호를 적고, 알림이 오면 조금 기다렸다 읽어 암호로 적는다', async () => {
    const s = service()
    await s.enable('7')
    expect(readFileSync(join(dir, 'on'), 'utf8')).toBe(settings.get(CLIPS_ON))
    expect([settings.get(CLIPS_PERIOD), notices.on, !!held]).toEqual(['7', true, true])
    clipboard.set({ text: 'Plain meeting note' })
    notices.changed()
    await vi.advanceTimersByTimeAsync(299)
    expect(clipboard.calls).toEqual([])
    await vi.advanceTimersByTimeAsync(1)
    await s.idle()
    expect(texts(s)).toEqual(['Plain meeting note'])
    expect(disk()).not.toContain('Plain meeting note')
    expect((await s.state())).toMatchObject({ on: true, count: 1, files: true, period: '7', canKeep: true })
  })
  it('읽는 동안 또 바뀌면 읽은 것을 버린다', async () => {
    const s = service()
    await s.enable('7')
    clipboard.set({ text: '먼저 것' })
    const read = clipboard.text.bind(clipboard)
    clipboard.text = async () => {
      clipboard.text = read
      notices.changed()
      return '먼저 것'
    }
    notices.changed()
    await vi.advanceTimersByTimeAsync(300)
    await s.idle()
    expect(texts(s)).toEqual([])
  })
  it('비밀번호로 보이는 것은 메모리에만 10분 두고, 표시가 있는 것은 세기만 한다', async () => {
    const s = service()
    await s.enable('7')
    await copy(s, 'Summer74#')
    expect([texts(s), s.hidden.map((h) => h.text), disk().includes('Summer74#')]).toEqual([[], ['Summer74#'], false])
    clipboard.set({ formats: ['org.nspasteboard.ConcealedType', 'text/plain'], text: 'x' })
    notices.changed()
    await vi.advanceTimersByTimeAsync(300)
    await s.idle()
    expect([clipboard.calls, (await s.state()).skipped]).toEqual([['formats'], 1])
    clock += HIDE_MS
    await s.expire()
    expect(s.hidden).toEqual([])
  })
  it('암호를 쓸 수 없으면 앱을 끌 때까지로 켜고 파일을 만들지 않는다', async () => {
    usable = false
    const s = service()
    await s.enable('30')
    await copy(s, '메모리에만 두는 글')
    expect([settings.get(CLIPS_PERIOD), readdirSync(dir), texts(s)]).toEqual(['quit', ['on'], ['메모리에만 두는 글']])
    expect((await s.state())).toMatchObject({ files: false, canKeep: false })
  })
})

describe('느린 클립보드', () => {
  it('읽는 데 1초가 넘은 일이 하루 세 번이면 그날은 글만 읽는다', async () => {
    const s = service()
    await s.enable('7')
    const slow = async (n: number): Promise<string[]> => {
      clipboard.set({ text: `느린 글 ${n}`, html: '<b>글</b>' })
      const read = FakeClipboard.prototype.text
      clipboard.text = async function (this: FakeClipboard) {
        clock += 1001
        return read.call(clipboard)
      }
      notices.changed()
      await vi.advanceTimersByTimeAsync(300)
      await s.idle()
      return clipboard.calls
    }
    for (let i = 0; i < 3; i++) expect(await slow(i)).toContain('html')
    expect(await slow(3)).not.toContain('html')
    clock += 86_400_000
    expect(await slow(4)).toContain('html')
  })
})

describe('읽는 사이에 바뀐 클립보드', () => {
  const marked = { formats: ['org.nspasteboard.ConcealedType', 'text/plain'], text: 'Manager-Secret-1' }
  it('글을 읽는 동안 알림 없이 비밀번호 앱의 것으로 바뀌면, 적기 전에 다시 보고 버린다', async () => {
    const s = service()
    await s.enable('7')
    const ASK = 'CanIncludeInClipboardHistory'
    const allowed = { formats: ['text/plain', ASK], flags: { [ASK]: [1, 0, 0, 0] } }
    const cases: [before: FakeData, after: FakeData][] = [
      [{ text: '평범한 글' }, marked],
      [{ text: 'Summer74#' }, marked],
      // 표시는 없어도 형식 목록이 달라졌으면 버린다
      [{ text: '평범한 글 둘' }, { text: '다른 글', html: '<b>다른 글</b>' }],
      // 목록은 같고 값만 바뀐 윈도우의 표시
      [{ text: '평범한 글 셋', ...allowed }, { ...allowed, text: 'x', flags: { [ASK]: [0, 0, 0, 0] } }]
    ]
    for (const [before, after] of cases) {
      clipboard.set(before)
      clipboard.whileReading(after)
      notices.changed()
      await vi.advanceTimersByTimeAsync(300)
      await s.idle()
      expect([before.text, texts(s), s.hidden]).toEqual([before.text, [], []])
    }
  })
})

describe('어긋난 채 남은 폴더', () => {
  it('설정이 비었거나 번호가 다르면, 다시 켤 때 먼저 묻고 아무것도 바꾸지 않는다', async () => {
    for (const other of ['', 'another-id']) {
      const first = service()
      await first.enable('7')
      await copy(first, '다른 데이터 폴더에서 모은 글')
      const mine = settings.get(CLIPS_ON)!
      settings.set(CLIPS_ON, other)
      const before = disk()
      const again = service()
      await again.resume()
      expect(await again.enable('7')).toBe(false)
      expect([(await again.state()).on, settings.get(CLIPS_ON), disk()]).toEqual([false, other, before])
      // 첫 데이터로 돌아가면 그대로 있다
      settings.set(CLIPS_ON, mine)
      const back = service()
      await back.resume()
      await vi.advanceTimersByTimeAsync(0)
      await back.idle()
      expect(texts(back)).toEqual(['다른 데이터 폴더에서 모은 글'])
      await back.disable()
    }
  })
  it('모은 것이 없으면 번호가 달라도 묻지 않는다. 지우다 만 것은 마저 지우고 켠다', async () => {
    const first = service()
    await first.enable('7')
    settings.set(CLIPS_ON, '')
    expect(await service().enable('7')).toBe(true)
    const second = service()
    await second.enable('7', true)
    await copy(second, '지우던 글')
    writeFileSync(join(dir, 'on'), 'off')
    settings.set(CLIPS_ON, '')
    const third = service()
    expect(await third.enable('7')).toBe(true)
    expect(texts(third)).toEqual([])
  })
  it('지우고 켜겠다고 하면 있던 것을 읽지 않고 비우고 시작한다', async () => {
    for (const restored of ['', 'another-id']) {
      const first = service()
      await first.enable('7')
      await copy(first, '꺼진 줄 알았던 때의 글')
      settings.set(CLIPS_ON, restored)
      const again = service()
      await again.resume()
      expect((await again.state()).on).toBe(false)
      expect(await again.enable('7', true)).toBe(true)
      expect(texts(again)).toEqual([])
      expect(texts(await restarted())).toEqual([])
    }
  })
  it('설정만 넘어온 컴퓨터에는 남은 것이 있다고 하지 않는다', async () => {
    settings.set(CLIPS_ON, 'from-another-computer')
    const s = service()
    await s.resume()
    const stored = async (): Promise<boolean> => (await s.state()).stored
    expect([await stored(), existsSync(dir)]).toEqual([false, false])
    // 이 컴퓨터의 표시나 남은 파일이 있으면 지울 수 있게 알린다
    mkdirSync(dir, { recursive: true })
    for (const left of ['on', '2026-12-01.clips', 'pins.clips', 'key']) {
      writeFileSync(join(dir, left), 'old')
      expect([left, await stored()]).toEqual([left, true])
      rmSync(join(dir, left))
    }
    writeFileSync(join(dir, 'other.txt'), '우리 것이 아니다')
    expect(await stored()).toBe(false)
  })
  it('설정과 표시가 맞으면 다시 켜도 그대로다', async () => {
    const first = service()
    await first.enable('7')
    await copy(first, '있던 글')
    const again = service()
    await again.enable('30')
    expect(texts(again)).toEqual(['있던 글'])
  })
  async function restarted(): Promise<ClipsService> {
    const s = service()
    await s.resume()
    return s
  }
})

describe('열쇠를 풀지 못할 때', () => {
  it('창에 알릴 상태가 되고, 메모리에만 모으다가, 다시 시도해 열리면 합친다', async () => {
    const first = service()
    await first.enable('7')
    await copy(first, '어제의 글')
    const unwrap = guard.unwrap
    guard.unwrap = async () => { throw new Error('denied') }
    const s = service()
    await s.resume()
    expect(await s.state()).toMatchObject({ on: true, shut: true, lost: false, files: false, count: 0 })
    const files = disk()
    await copy(s, '오늘의 글')
    expect([texts(s), disk()]).toEqual([['오늘의 글'], files])
    await s.retry()
    expect((await s.state()).shut).toBe(true)
    guard.unwrap = unwrap
    await s.retry()
    expect([(await s.state()).shut, texts(s)]).toEqual([false, ['오늘의 글', '어제의 글']])
  })
  it('비우고 새로 시작은 누를 때만 비운다', async () => {
    const first = service()
    await first.enable('7')
    await copy(first, '어제의 글')
    const unwrap = guard.unwrap
    guard.unwrap = async () => { throw new Error('denied') }
    const s = service()
    await s.resume()
    await copy(s, '오늘의 글')
    await s.reset()
    expect([(await s.state()).shut, texts(s)]).toEqual([false, ['오늘의 글']])
    guard.unwrap = unwrap
  })
})

describe('암호를 묻는 때', () => {
  it('켜기 전에는 묻지 않고, 상태를 볼 때마다 다시 묻지 않는다', async () => {
    const asked = vi.spyOn(guard, 'available')
    const s = service()
    expect([(await s.state()).canKeep, (await s.state()).on, asked.mock.calls.length]).toEqual([true, false, 0])
    await s.enable('7')
    const after = asked.mock.calls.length
    await s.state()
    await s.state()
    expect(asked.mock.calls.length).toBe(after)
    usable = false
    await s.disable()
    await s.enable('7')
    expect((await s.state()).canKeep).toBe(false)
    asked.mockRestore()
  })
})

describe('읽지 않는 동안', () => {
  it('다음 한 번만 빼기는 한 번 복사에 알림이 여러 번 와도 아무것도 읽지 않고, 그다음부터 다시 모은다', async () => {
    const s = service()
    await s.enable('7')
    s.pause('once')
    clipboard.set({ text: '빼는 글' })
    notices.changed()
    await vi.advanceTimersByTimeAsync(50)
    notices.changed()
    await vi.advanceTimersByTimeAsync(300)
    await s.idle()
    expect([clipboard.calls, (await s.state()).once]).toEqual([[], false])
    await copy(s, '그다음 글')
    expect(texts(s)).toEqual(['그다음 글'])
  })
  it('멈춘 동안과 멈추기 직전에 온 것은 읽지 않고, 시간이 지나면 다시 모은다', async () => {
    const s = service()
    await s.enable('7')
    clipboard.set({ text: '누르기 직전의 것' })
    notices.changed()
    s.pause('10')
    await copy(s, '멈춘 동안의 것')
    expect([clipboard.calls, texts(s), (await s.state()).paused]).toEqual([[], [], { until: clock + 600_000 }])
    clock += 600_000
    await copy(s, '10분 뒤')
    expect([texts(s), (await s.state()).paused]).toEqual([['10분 뒤'], null])
    s.pause('toggle')
    expect((await s.state()).paused).toEqual({ until: null })
    s.pause('toggle')
    expect((await s.state()).paused).toBeNull()
  })
  it('잠그면 창을 닫고 읽지 않으며 메모리를 비우고, 풀면 있던 것을 읽어 이어 모은다', async () => {
    const s = service()
    await s.enable('7')
    await copy(s, '잠그기 전')
    await copy(s, 'Summer74#')
    locked = true
    await s.lock()
    expect([texts(s), s.hidden, notices.on, held, opened.at(-1)]).toEqual([[], [], false, null, 'close'])
    clipboard.set({ text: '잠긴 동안' })
    notices.changed()
    await vi.advanceTimersByTimeAsync(1000)
    await s.idle()
    expect(clipboard.calls).toEqual([])
    locked = false
    await s.unlock()
    expect([texts(s), notices.on, !!held]).toEqual([['잠그기 전'], true, true])
    expect(clipboard.calls).toEqual([])
  })
})

describe('켜는 도중의 잠금', () => {
  it('단축키를 잡지 않고 알림도 띄우지 않으며, 풀면 이어서 시작한다', async () => {
    const s = service()
    const available = guard.available
    guard.available = async () => {
      guard.available = available
      locked = true
      void s.lock()
      return true
    }
    await s.enable('7')
    await s.idle()
    expect([held, notices.on]).toEqual([null, false])
    locked = false
    await s.unlock()
    expect([!!held, notices.on]).toEqual([true, true])
  })
})

describe('끄기와 다시 켜기', () => {
  it('끄면 폴더를 없애고 설정을 비운다', async () => {
    const s = service()
    await s.enable('7')
    await copy(s, '지울 글')
    await s.disable()
    expect([existsSync(dir), settings.get(CLIPS_ON), notices.on, held]).toEqual([false, '', false, null])
    await copy(s, '끈 뒤의 글')
    expect(clipboard.calls).toEqual([])
  })
  it('다시 켠 앱은 설정과 이 컴퓨터의 번호가 같을 때만 모은다', async () => {
    const first = service()
    await first.enable('7')
    await copy(first, '어제의 글')
    const again = service()
    await again.resume()
    expect([(await again.state()).on, texts(again)]).toEqual([true, ['어제의 글']])
    // 백업을 되돌린 다른 컴퓨터: 설정만 넘어왔다
    rmSync(dir, { recursive: true })
    notices.starts = 0
    const other = service()
    await other.resume()
    expect([(await other.state()).on, notices.starts, existsSync(dir)]).toEqual([false, 0, false])
    // 이 컴퓨터에서 따로 켠 번호와 다른 번호
    await first.enable('7')
    settings.set(CLIPS_ON, 'from-another-computer')
    const third = service()
    await third.resume()
    expect((await third.state()).on).toBe(false)
  })
  it('지우다가 꺼졌으면 다시 켤 때 마저 지운다', async () => {
    const s = service()
    await s.enable('7')
    await copy(s, '지우던 글')
    writeFileSync(join(dir, 'on'), 'off')
    const again = service()
    await again.resume()
    expect([existsSync(dir), settings.get(CLIPS_ON), (await again.state()).on]).toEqual([false, '', false])
  })
  it('잠긴 채 켠 앱은 풀 때 시작한다', async () => {
    const first = service()
    await first.enable('7')
    await copy(first, '있던 글')
    locked = true
    notices.starts = 0
    const s = service()
    await s.resume()
    expect([notices.starts, texts(s)]).toEqual([0, []])
    locked = false
    await s.unlock()
    expect([notices.starts, texts(s)]).toEqual([1, ['있던 글']])
  })
})

describe('알림과 단축키', () => {
  it('창이 죽으면 세 번까지 다시 띄우고, 그래도 안 되면 멈췄다고 알린다', async () => {
    const s = service()
    await s.enable('7')
    for (let i = 0; i < 3; i++) {
      notices.gone('crashed')
      await vi.advanceTimersByTimeAsync(0)
    }
    expect([notices.starts, (await s.state()).stopped]).toEqual([4, false])
    notices.gone('crashed')
    expect((await s.state()).stopped).toBe(true)
    await s.restart()
    expect([notices.starts, (await s.state()).stopped]).toEqual([5, false])
  })
  it('앱이 끝나는 중에 닫힌 알림 창은 다시 띄우지 않는다', async () => {
    const s = service()
    await s.enable('7')
    quitting = true
    notices.gone('closed')
    await s.restart()
    expect([notices.starts, (await s.state()).stopped]).toEqual([1, false])
  })
  it('띄우지 못해도 끝없이 되풀이하지 않는다', async () => {
    const s = service()
    notices.fail = true
    await s.enable('7')
    await vi.advanceTimersByTimeAsync(10)
    expect([notices.starts, (await s.state()).stopped]).toEqual([4, true])
  })
  it('단축키는 여는 것이고 다시 누르면 닫는다', async () => {
    const s = service()
    await s.enable('7')
    held!()
    expect(opened).toEqual(['key'])
    expect(CLIPS_KEY).toBe('v5_tool_clips_key')
  })
})

describe('운영체제가 읽지 못하게 할 때', () => {
  const refuse = async (): Promise<never> => {
    throw new Error('NotAllowedError')
  }
  it('맥에서 두 번 잇달아 읽지 못하면 멈추고, 다시 시작하면 이어 모은다', async () => {
    mac = true
    const s = service()
    await s.enable('7')
    const formats = clipboard.formats.bind(clipboard)
    clipboard.formats = refuse
    await copy(s, 'one')
    expect((await s.state()).blocked).toBe(false)
    await copy(s, 'two')
    expect((await s.state()).blocked).toBe(true)
    expect(notices.on).toBe(false)
    clipboard.formats = formats
    await s.restart()
    expect((await s.state()).blocked).toBe(false)
    await copy(s, 'three')
    expect(texts(s)).toEqual(['three'])
  })
  it('읽히는 것이 사이에 있거나 맥이 아니면 멈추지 않는다', async () => {
    const s = service()
    await s.enable('7')
    const formats = clipboard.formats.bind(clipboard)
    clipboard.formats = refuse
    await copy(s, 'one')
    await copy(s, 'two')
    expect((await s.state()).blocked).toBe(false)
    mac = true
    const t = service()
    await t.enable('7')
    await copy(t, 'three')
    clipboard.formats = formats
    await copy(t, 'four')
    clipboard.formats = refuse
    await copy(t, 'five')
    expect((await t.state()).blocked).toBe(false)
  })
})
