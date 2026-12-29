/** 받아쓰기의 차례, 기다림, 이어 하기, 실패(계획 6절, 8절). 엔진과 숨은 창은 가짜로, 조각을 시험이 보낸다 */
import * as fs from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { capturing } from '../../../../src/main/tools/common/busy'
import { SpeechError } from '../../../../src/main/tools/common/speech/engine'
import { type Ear, type Hands, type HearEvent, Hearer, transcriptOf } from '../../../../src/main/tools/common/speech/job'
import { JobFiles, type PieceRow } from '../../../../src/main/tools/common/speech/job-file'
import type { Transcript } from '../../../../src/shared/tools/transcript'
import { tempDir } from '../../services/helpers'

// 이어 하기 파일을 몇 번 읽는지 센다
vi.mock('node:fs', async (original) => {
  const real = await original<typeof fs>()
  return { ...real, readFileSync: vi.fn(real.readFileSync) }
})

const GB = 1024 ** 3
interface Heard {
  voice: string
  from: number
  threads: number
  closed: boolean
  on(e: HearEvent): void
  /** 27초 조각 n개를 차례로 보낸다 */
  say(n?: number, words?: (from: number) => string[]): void
  open(): Promise<void>
  refuse(e: Error): Promise<void>
}
const settle = (): Promise<void> => new Promise((r) => setImmediate(r))
function world(dir = tempDir()) {
  const heard: Heard[] = []
  const kept: { voice: string; transcript: Transcript }[] = []
  const state = {
    look: {} as Record<string, 'gone' | 'later' | 'ready'>, condition: { battery: false, idleSeconds: 0, free: 8 * GB, cpus: 10 },
    ready: true, off: false, booted: 1000, done: [] as string[], keep: null as Error | null, now: 100
  }
  const files = new JobFiles(() => join(dir, 'jobs'), () => 'data')
  const hands: Hands = {
    look: (voice) => state.look[voice] ?? 'ready',
    condition: () => state.condition,
    listen(voice, from, threads, on) {
      const { promise, resolve, reject } = Promise.withResolvers<void>()
      let at = from
      const one: Heard = {
        voice, from, threads, closed: false, on,
        say(n = 1, words = (s) => [`말${s}.`]) {
          for (let i = 0; i < n; i++) {
            const piece = { from: at, to: at + 27 }
            on({ type: 'start', ...piece })
            on({ type: 'piece', ...piece, words: words(at).map((text, k) => ({ start: 1 + k, end: 1.5 + k, text })), quiet: false, took: 13.5 })
            at += 27
          }
        },
        open: async () => (resolve(), settle()),
        refuse: async (e) => (reject(e), settle())
      }
      heard.push(one)
      const ear: Ear = { ready: promise, close: async () => void (one.closed = true) }
      return ear
    },
    keep(voice, transcript) {
      if (state.keep) throw state.keep
      kept.push({ voice, transcript })
    },
    modelReady: async () => state.ready,
    off: () => state.off,
    booted: () => state.booted,
    now: () => state.now++,
    changed: () => {},
    done: (voice) => void state.done.push(voice)
  }
  const hearer = new Hearer(files, hands)
  const made = { hearer, files, hands, heard, kept, state, dir, last: () => heard.at(-1)!, job: (v = 'a') => hearer.status().jobs.find((j) => j.voice === v)! }
  worlds.push(made)
  return made
}
const worlds: { hearer: Hearer }[] = []
const holds: (() => void)[] = []
afterEach(() => {
  for (const w of worlds.splice(0)) w.hearer.stop()
  for (const release of holds.splice(0)) release()
})
const hold = (what: 'voice' | 'screen' | 'video'): (() => void) => {
  const release = capturing.hold(what)
  holds.push(release)
  return release
}
const start = (w: ReturnType<typeof world>, voice = 'a', total = 270) => w.hearer.order(voice, 'start', { entry: `e-${voice}`, total })

describe('녹음이 먼저', () => {
  it.each(['voice', 'screen', 'video'] as const)('%s가 시작하면 여는 중이어도 바로 닫고, 끝나면 하던 조각부터 잇는다', async (what) => {
    const w = world()
    await start(w)
    const first = w.last()
    const release = hold(what)
    expect(first.closed).toBe(true)
    expect(w.job()).toMatchObject({ state: 'waiting', wait: what })
    release()
    expect(w.heard).toHaveLength(2)
    expect(w.last()).toMatchObject({ from: 0, closed: false })
    await w.last().open()
    w.last().say(2)
    hold(what)
    expect(w.last().closed).toBe(true)
    w.last().say(1)
    expect(w.job().at).toBe(54)
  })
  it('잡고 있는 동안에는 새로 시작하지 않는다', async () => {
    const w = world()
    hold('voice')
    await start(w)
    w.hearer.tick()
    expect(w.heard).toEqual([])
    expect(w.job()).toMatchObject({ state: 'waiting', wait: 'voice' })
  })
})

describe('끝까지', () => {
  it('조각을 적고, 끝나면 글을 두고 이어 하기 파일을 지운다', async () => {
    const w = world()
    await start(w)
    expect(w.job()).toMatchObject({ state: 'running', checking: true, at: 0, total: 270, entry: 'e-a' })
    await w.last().open()
    w.last().say(3)
    expect(w.job()).toMatchObject({ checking: false, at: 81, left: null })
    expect(w.hearer.heard('a')!.lines).toHaveLength(3)
    w.last().say(1)
    expect(w.job().left).toBe(300)
    w.last().on({ type: 'end' })
    expect(w.kept).toHaveLength(1)
    expect(w.kept[0]!.transcript.lines.map((l) => l.text)).toEqual(['말0.', '말27.', '말54.', '말81.'])
    expect(w.state.done).toEqual(['a'])
    expect(w.hearer.status().jobs).toEqual([])
    expect(w.last().closed).toBe(true)
    expect(w.files.memo().ratio).toBe(0.5)
  })
  it('글을 두지 못하면 이어 하기 파일이 남고, 다시 시도하면 끝에서 두기만 한다', async () => {
    const w = world()
    await start(w)
    await w.last().open()
    w.last().say(2)
    w.state.keep = new Error('디스크가 참')
    w.last().on({ type: 'end' })
    expect(w.job()).toMatchObject({ state: 'failed', fail: 'engine', detail: '디스크가 참', at: 54 })
    w.state.keep = null
    await w.hearer.order('a', 'retry')
    expect(w.last().from).toBe(54)
    w.last().on({ type: 'end' })
    expect(w.kept[0]!.transcript.lines).toHaveLength(2)
  })
  it('차례대로 하나씩 한다', async () => {
    const w = world()
    await start(w, 'a')
    await start(w, 'b')
    expect(w.job('b')).toMatchObject({ state: 'waiting', wait: 'queue' })
    expect(w.heard).toHaveLength(1)
    w.last().on({ type: 'end' })
    expect(w.last().voice).toBe('b')
  })
})

describe('멈추고 다시', () => {
  const whole = async (cut: (w: ReturnType<typeof world>) => Promise<ReturnType<typeof world>>): Promise<string[]> => {
    let w = world()
    await start(w)
    await w.last().open()
    w.last().say(2)
    w = await cut(w)
    expect(w.last().from).toBe(54)
    await w.last().open()
    w.last().say(2)
    w.last().on({ type: 'end' })
    return w.kept[0]!.transcript.lines.map((l) => `${l.from} ${l.text}`)
  }
  const want = ['1000 말0.', '28000 말27.', '55000 말54.', '82000 말81.']
  it('멈췄다 이어도 같은 글이다. 멈춘 것은 저절로 이어지지 않는다', async () => {
    expect(await whole(async (w) => {
      await w.hearer.order('a', 'pause')
      expect(w.last().closed).toBe(true)
      expect(w.job()).toMatchObject({ state: 'paused', at: 54 })
      w.hearer.tick()
      expect(w.heard).toHaveLength(1)
        await w.hearer.order('a', 'resume')
      return w
    })).toEqual(want)
  })
  it('앱을 끄고 다시 켜도 같은 글이다', async () => {
    expect(await whole(async (w) => {
      w.hearer.stop()
      expect(w.last().closed).toBe(true)
      const next = world(w.dir)
      await next.hearer.wake()
      return next
    })).toEqual(want)
  })
  it('엔진이 한 번 죽어도 같은 글이다', async () => {
    expect(await whole(async (w) => {
      w.last().on({ type: 'start', from: 54, to: 81 })
      w.last().on({ type: 'broke', detail: 'ended' })
      return w
    })).toEqual(want)
  })
  it('받아쓰기 파일이 없으면 켤 때 시작하지 않는다', async () => {
    const w = world()
    await start(w)
    w.hearer.stop()
    const next = world(w.dir)
    next.state.ready = false
    await next.hearer.wake()
    expect(next.heard).toEqual([])
  })
})

describe('다시 켰을 때 지운 녹음', () => {
  it.each(['아무 일 없음', '정책이 껐음', '받아쓰기 파일 없음', '쓸 수 없는 컴퓨터'])('%s: 멈춘 것과 실패한 것까지 지우고, 있는 것은 둔다', async (when) => {
    const w = world()
    for (const voice of ['a', 'b', 'c']) await start(w, voice)
    await w.hearer.order('a', 'pause')
    w.files.mark('b', { fail: 'gave-up' })
    await w.hearer.order('c', 'pause')
    w.hearer.stop()
    const next = world(w.dir)
    next.state.look = { a: 'gone', b: 'gone', c: 'later' }
    next.state.off = when === '정책이 껐음'
    next.state.ready = when !== '받아쓰기 파일 없음'
    if (when === '쓸 수 없는 컴퓨터') next.files.note({ unsupported: true })
    await next.hearer.wake()
    expect(next.files.list().map((j) => j.voice)).toEqual(['c'])
    expect(next.heard).toEqual([])
  })
})

describe('데이터 폴더를 옮긴 뒤', () => {
  const DAY = 86_400_000
  /** 옛 폴더에서 맡긴 것. 앞의 조각 하나를 받아쓴 채다 */
  function moved(): { dir: string; path: (voice: string) => string } {
    const dir = tempDir()
    const before = new JobFiles(() => join(dir, 'jobs'), () => 'old-data')
    for (const [order, voice] of ['a', 'b', 'c'].entries()) {
      before.create({ voice, entry: `e-${voice}`, data: 'old-data', order, total: 270 })
      before.add(voice, { from: 0, to: 27, words: [{ start: 1, end: 2, text: '말.' }] })
    }
    const path = (voice: string): string => join(dir, 'jobs', `${voice}.jsonl`)
    const long = new Date(Date.now() - 31 * DAY)
    fs.utimesSync(path('c'), long, long)
    return { dir, path }
  }
  it.each([true, false])('지금 있는 녹음의 것은 이어받고, 없는 것은 두었다가 30일이 지나면 지운다(받아쓸 수 있음: %s)', async (ready) => {
    const x = moved()
    fs.writeFileSync(`${x.path('a')}.tmp`, '바꾸다 만 것')
    const w = world(x.dir)
    w.state.now = Date.now()
    w.state.ready = ready
    w.state.look = { b: 'gone', c: 'gone' }
    await w.hearer.wake()
    expect(w.files.list()).toMatchObject([{ voice: 'a', at: 27 }])
    expect([fs.existsSync(x.path('b')), fs.existsSync(x.path('c')), fs.existsSync(`${x.path('a')}.tmp`)]).toEqual([true, false, false])
    // 다시 켜도 지금 폴더의 것이다
    expect(new JobFiles(() => join(x.dir, 'jobs'), () => 'data').list()).toMatchObject([{ voice: 'a', at: 27 }])
    expect(w.heard.map((h) => [h.voice, h.from])).toEqual(ready ? [['a', 27]] : [])
  })
})

describe('녹음이 그사이 없어지면', () => {
  it('지운 녹음은 하던 것도 지운다', async () => {
    const w = world()
    await start(w)
    w.state.look['a'] = 'gone'
    w.hearer.tick()
    expect(w.last().closed).toBe(true)
    expect(w.files.list()).toEqual([])
  })
  it('휴지통에 간 기록은 두고 건너뛴다. 되살리면 잇는다', async () => {
    const w = world()
    await start(w, 'a')
    await start(w, 'b')
    w.state.look['a'] = 'later'
    w.hearer.tick()
    expect(w.last().voice).toBe('b')
    expect(w.files.list().map((j) => j.voice)).toEqual(['a', 'b'])
    w.state.look['a'] = 'ready'
    w.hearer.tick()
    expect(w.last().voice).toBe('a')
  })
  it('그만두면 이어 하기 파일까지 지운다. 다시 받아쓰면 처음부터다', async () => {
    const w = world()
    await start(w)
    await w.last().open()
    w.last().say(2)
    await w.hearer.order('a', 'again', { entry: 'e-a', total: 270 })
    expect(w.last().from).toBe(0)
    await w.hearer.order('a', 'cancel')
    expect(w.last().closed).toBe(true)
    expect(w.files.list()).toEqual([])
    expect(w.kept).toEqual([])
  })
})

describe('긴 녹음을 여럿 맡긴 때', () => {
  const HOURS = 6 * 3600
  /** 6시간짜리 셋. 앞의 둘은 거의 끝까지 받아쓴 것 */
  function long(): ReturnType<typeof world> {
    const w = world()
    for (const [order, voice] of ['a', 'b', 'c'].entries()) {
      w.files.create({ voice, entry: `e-${voice}`, data: 'data', order, total: HOURS })
      for (let at = 0; order < 2 && at < HOURS - 54; at += 27) w.files.add(voice, { from: at, to: at + 27, words: [{ start: at + 1, end: at + 2, text: '말.' }] })
    }
    w.hearer.stop()
    return world(w.dir)
  }
  const reads = (): number => vi.mocked(fs.readFileSync).mock.calls.filter(([path]) => String(path).endsWith('.jsonl')).length

  it('처음 읽은 뒤에는 다시 보기, 화면이 묻기, 조각 하나에 파일을 읽지 않는다', async () => {
    const w = long()
    w.hearer.tick()
    await w.last().open()
    vi.mocked(fs.readFileSync).mockClear()
    w.hearer.tick()
    w.hearer.status()
    w.last().say(1)
    w.hearer.heard('b')
    expect(reads()).toBe(0)
    expect(w.job('a')).toMatchObject({ state: 'running', at: HOURS - 27 })
  })
  it('지금 할 것은 한 번만 고른다', async () => {
    const w = long()
    // 앞의 둘이 기다리면 고를 때마다 셋을 다 본다
    w.state.look = { a: 'later', b: 'later' }
    w.hearer.tick()
    const look = vi.spyOn(w.hands, 'look')
    expect(w.hearer.status().jobs).toHaveLength(3)
    expect(look.mock.calls.length).toBeLessThanOrEqual(3)
  })
})

describe('조각에서 죽으면', () => {
  const die = (w: ReturnType<typeof world>, from: number): void => {
    w.last().on({ type: 'start', from, to: from + 27 })
    w.last().on({ type: 'broke', detail: 'ended (133)' })
  }
  it('두 번 죽은 조각은 받아쓰지 못한 구간으로 두고 넘어간다', async () => {
    const w = world()
    await start(w)
    die(w, 0)
    expect(w.last().from).toBe(0)
    die(w, 0)
    expect(w.last().from).toBe(27)
    w.last().say(1)
    w.last().on({ type: 'end' })
    expect(w.kept[0]!.transcript.gaps).toEqual([{ kind: 'unheard', from: 0, to: 27_000 }])
  })
  it('세 조각이 잇달아 그러면 멈추고, 앞의 것은 남는다. 이어서 하면 그다음부터다', async () => {
    const w = world()
    await start(w)
    w.last().say(1)
    for (const from of [27, 54, 81]) {
      die(w, from)
      die(w, from)
    }
    expect(w.job()).toMatchObject({ state: 'failed', fail: 'gave-up', at: 108, detail: 'ended (133)' })
    const tries = w.heard.length
    w.hearer.tick()
    expect(w.heard).toHaveLength(tries)
    await w.hearer.order('a', 'resume')
    expect(w.last().from).toBe(108)
  })
  it('조각을 받기 전에 두 번 죽으면 시작하지 못한 것이다', async () => {
    const w = world()
    await start(w)
    for (let i = 0; i < 2; i++) w.last().on({ type: 'broke', detail: '읽지 못함' })
    expect(w.job()).toMatchObject({ state: 'failed', fail: 'engine', detail: '읽지 못함' })
  })
})

describe('열지 못하면', () => {
  it('2GB를 거절당하면 저절로 다시 하지 않는다. 다시 켠 뒤에도 그러면 이 컴퓨터에서는 쓰지 않는다', async () => {
    const w = world()
    await start(w)
    await w.last().refuse(new SpeechError('memory', 'no'))
    expect(w.job()).toMatchObject({ state: 'failed', fail: 'memory' })
    w.hearer.tick()
    expect(w.heard).toHaveLength(1)
    await w.hearer.order('a', 'retry')
    await w.last().refuse(new SpeechError('memory', 'no'))
    expect(w.job().fail).toBe('memory')
    w.state.booted += 1000
    await w.hearer.order('a', 'retry')
    await w.last().refuse(new SpeechError('memory', 'no'))
    expect(w.job().fail).toBe('memory')
    w.state.booted += 3_600_000
    await w.hearer.order('a', 'retry')
    await w.last().refuse(new SpeechError('memory', 'no'))
    expect(w.job().fail).toBe('unsupported')
    expect(w.hearer.status().unsupported).toBe(true)
    await expect(start(w, 'b')).rejects.toThrow()
    await w.hearer.order(null, 'retry')
    expect(w.hearer.status().unsupported).toBe(false)
    await w.hearer.order('a', 'retry')
    await w.last().open()
    expect(w.files.memo().refused).toBeUndefined()
  })
  it.each(['model', 'engine'] as const)('%s', async (reason) => {
    const w = world()
    await start(w)
    await w.last().refuse(new SpeechError(reason, '까닭'))
    expect(w.job()).toMatchObject({ state: 'failed', fail: reason, detail: '까닭' })
    expect(w.last().closed).toBe(true)
  })
  it('파일을 다시 고르면 파일 때문에 멈춘 것만 저절로 잇는다', async () => {
    const w = world()
    await start(w)
    await w.last().refuse(new SpeechError('model', ''))
    await start(w, 'b')
    await w.last().refuse(new SpeechError('engine', ''))
    w.hearer.modelBack()
    expect(w.job()).toMatchObject({ state: 'running', fail: null })
    expect(w.job('b')).toMatchObject({ state: 'failed', fail: 'engine' })
  })
  it('받아쓰기 파일이 없거나 정책이 끄면 맡지 않는다', async () => {
    const w = world()
    w.state.off = true
    await expect(start(w)).rejects.toThrow()
    w.state.off = false
    w.state.ready = false
    await expect(start(w)).rejects.toThrow()
    expect(w.files.list()).toEqual([])
  })
})

describe('기다림과 스레드', () => {
  it('배터리와 메모리를 기다린다. 빨리 하면 배터리로도 한다', async () => {
    const w = world()
    w.state.condition.battery = true
    await start(w)
    expect(w.job()).toMatchObject({ state: 'waiting', wait: 'battery' })
    await w.hearer.order('a', 'rush')
    expect(w.last().threads).toBe(4)
    w.state.condition = { ...w.state.condition, battery: false, free: 0.4 * GB }
    w.hearer.tick()
    expect(w.last().closed).toBe(true)
    expect(w.job()).toMatchObject({ wait: 'memory', rush: true })
  })
  it('스레드는 조각이 끝난 자리에서 바꾼다', async () => {
    const w = world()
    await start(w)
    await w.last().open()
    expect(w.last().threads).toBe(2)
    w.state.condition.idleSeconds = 90
    w.hearer.tick()
    expect(w.heard).toHaveLength(1)
    w.last().say(1)
    expect(w.last()).toMatchObject({ threads: 4, from: 27 })
    expect(w.heard).toHaveLength(2)
  })
  it('기다리는 동안은 때가 되면 스스로 다시 본다', async () => {
    vi.useFakeTimers()
    const w = world()
    w.state.condition.battery = true
    await start(w)
    await vi.advanceTimersByTimeAsync(20_000)
    expect(w.heard).toEqual([])
    w.state.condition.battery = false
    await vi.advanceTimersByTimeAsync(5000)
    expect(w.heard).toHaveLength(1)
    vi.useRealTimers()
  })
})

describe('글로 만들기', () => {
  const row = (from: number, x: Partial<PieceRow> = {}): PieceRow => ({ from, to: from + 30, ...x })
  it('5분 넘게 이어 조용한 곳만 적고, 못 받아쓴 구간은 이어 붙인다', () => {
    const quiet = (from: number, n: number): PieceRow[] => Array.from({ length: n }, (_, i) => row(from + i * 30, { gap: 'quiet' }))
    expect(transcriptOf(quiet(0, 10)).gaps).toEqual([])
    expect(transcriptOf(quiet(0, 11)).gaps).toEqual([{ kind: 'quiet', from: 0, to: 330_000 }])
    expect(transcriptOf([row(0, { gap: 'unheard' }), row(30, { gap: 'unheard' }), row(60), row(90, { gap: 'unheard' })]).gaps).toEqual([
      { kind: 'unheard', from: 0, to: 60_000 }, { kind: 'unheard', from: 90_000, to: 120_000 }
    ])
  })
  it('줄은 조각을 넘어 이어지고, 빈 구간에서는 끊는다', () => {
    const say = (from: number, text: string, x: Partial<PieceRow> = {}): PieceRow => row(from, { words: [{ start: from + 29.5, end: from + 30, text }], ...x })
    const words = (from: number, text: string): PieceRow => row(from, { words: [{ start: from, end: from + 0.5, text }] })
    expect(transcriptOf([say(0, '앞'), words(30, '뒤')]).lines).toEqual([{ from: 29_500, to: 30_500, text: '앞 뒤' }])
    expect(transcriptOf([say(0, '앞'), row(30, { gap: 'unheard' }), words(60, '뒤')]).lines.map((l) => l.text)).toEqual(['앞', '뒤'])
  })
  it('1초에 열두 글자를 넘거나 같은 줄이 네 번 이어진 조각은 받아쓰지 못한 것이다', async () => {
    const w = world()
    await start(w)
    await w.last().open()
    w.last().say(1, () => Array(4).fill('네.'))
    w.last().say(1, () => ['가'.repeat(27 * 12 + 1)])
    w.last().say(1, () => Array(3).fill('네.'))
    w.last().on({ type: 'end' })
    expect(w.kept[0]!.transcript.gaps).toEqual([{ kind: 'unheard', from: 0, to: 54_000 }])
    expect(w.kept[0]!.transcript.lines).toHaveLength(3)
  })
})
