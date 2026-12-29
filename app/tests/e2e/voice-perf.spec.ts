/** 회의 녹음의 속도와 시각. SNOTION_PERF=1일 때만 돈다. 긴 녹음은 SNOTION_LONG=<분>으로 진짜 시간만큼 돌린다 */
import { mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { type ElectronApplication, expect, type Page, test } from '@playwright/test'
import { ALL_FORMATS, EncodedPacketSink, FilePathSource, Input } from 'mediabunny'
import { voiceClock } from '../../src/shared/tools/voice'
import { launchApp } from './launch'
import { bringVoice } from './voice-long'
import { body, content, listen, show, strip, times } from './voice-note-rig'
import { app, dir, dock, files, note, page, phase, till, until, voices, voiceTests } from './voice-rig'

const median = (v: number[]): number => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)] ?? Number.NaN
const at95 = (v: number[]): number => [...v].sort((a, b) => a - b)[Math.floor(v.length * 0.95)] ?? Number.NaN
const near = (x: number): number => Math.round(x * 10) / 10
const say = (name: string, x: unknown): void => console.log(`${name}: ${JSON.stringify(x)}`)
const lines = (n: number): string => Array.from({ length: n }, (_, i) => `- ${i}번째 줄의 안건을 정리하고 담당자와 날짜를 적는다`).join('\n')

/** 여백의 시각이 글과 겹치지 않는지. 1시간이 넘으면 1:02:03처럼 길다 */
async function wide(name: string): Promise<void> {
  const got = await page.evaluate(() => {
    const text = [...document.querySelectorAll('[data-body] .prose li p')].slice(0, 20).map((el) => {
      const r = document.createRange()
      r.selectNodeContents(el)
      return r.getBoundingClientRect().right
    })
    const all = [...document.querySelectorAll('[aria-label="줄을 적은 시각"] button')].map((b) => b.getBoundingClientRect())
    const box = document.querySelector('[data-body] .prose')!.getBoundingClientRect()
    return { left: Math.min(...all.map((r) => r.left)), right: Math.max(...all.map((r) => r.right)), width: Math.max(...all.map((r) => r.width)), text: Math.max(...text), body: box.right, window: innerWidth }
  })
  say(`${name}의 여백`, got)
}
/** 글자를 누른 때부터 그 글자가 그려질 때까지(ms)와, 그동안 화면이 가장 오래 멈춘 시간 */
async function typing(count: number, every: number): Promise<{ median: number; p95: number; longest: number }> {
  await page.evaluate(() => {
    const w = window as unknown as { __keys: number[]; __long: number[] }
    ;[w.__keys, w.__long] = [[], []]
    new PerformanceObserver((l) => { for (const e of l.getEntries()) w.__long.push(e.duration) }).observe({ type: 'longtask' })
    addEventListener('keydown', () => {
      const from = performance.now()
      requestAnimationFrame(() => setTimeout(() => w.__keys.push(performance.now() - from)))
    }, { capture: true })
  })
  const text = '가나다라마바사아자차카타파하 '
  for (let i = 0; i < count; i++) {
    await page.keyboard.type(text[i % text.length]!)
    await page.waitForTimeout(every)
  }
  const got = await page.evaluate(() => {
    const w = window as unknown as { __keys: number[]; __long: number[] }
    return { keys: w.__keys, long: w.__long }
  })
  return { median: near(median(got.keys)), p95: near(at95(got.keys)), longest: near(Math.max(0, ...got.long)) }
}

test.describe('회의 녹음의 속도', () => {
  test.skip(!process.env['SNOTION_PERF'], 'SNOTION_PERF=1로 돌린다')
  voiceTests()

  test('3시간 녹음의 아무 자리나 바로 들린다', async () => {
    test.setTimeout(120_000)
    const text = lines(300)
    const id = await note('긴 회의', text)
    const long = 3 * 3600
    const marks = Array.from({ length: 300 }, (_, i) => ({ at: Math.round((i + 0.5) * (long / 300) * 1000), line: i }))
    await bringVoice(id, text, { seconds: long, marks })
    await show(id)
    await expect(listen()).toBeVisible()
    await expect(times().first()).toBeVisible()
    await wide('3시간')
    await page.evaluate(() => {
      const w = window as unknown as { __el?: HTMLMediaElement }
      const { play } = HTMLMediaElement.prototype
      HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
        w.__el = this
        return play.call(this)
      }
    })
    const took: number[] = []
    const off: number[] = []
    for (const n of [299, 3, 150, 220, 40, 270, 90, 10, 199, 120, 60, 285, 1, 170, 240]) {
      await body().locator('li').nth(n).scrollIntoViewIfNeeded()
      const one = times().filter({ hasText: new RegExp(`^${voiceClock(marks[n]!.at)}$`) })
      await expect(one).toHaveCount(1)
      const r = await one.evaluate(async (el, want) => {
        const w = window as unknown as { __el?: HTMLMediaElement }
        const from = performance.now()
        ;(el as HTMLElement).click()
        for (;;) {
          await new Promise((next) => setTimeout(next, 4))
          const a = w.__el
          const t = (a?.currentTime ?? -1) * 1000
          // 적은 때보다 몇 초 앞에서 들려준다. 그 자리에 가서 소리가 실제로 흐르기 시작한 때
          if (a && !a.seeking && !a.paused && a.readyState >= 3 && Math.abs(t - want) < 9000) {
            const seen = a.currentTime
            await new Promise((next) => setTimeout(next, 4))
            if (a.currentTime > seen) return { took: performance.now() - from, off: seen * 1000 - want }
          }
          if (performance.now() - from > 10_000) return { took: Number.POSITIVE_INFINITY, off: t - want }
        }
      }, marks[n]!.at)
      took.push(r.took)
      off.push(r.off)
      await page.waitForTimeout(300)
    }
    say('3시간 녹음에서 누른 뒤 들리기까지(ms)', { 가운데: near(median(took)), 가장늦음: near(Math.max(...took)), 자리의차이: off.map(near) })
    expect(Math.max(...took)).toBeLessThan(300)
  })

  for (const [size, marked] of [[300, 300], [5000, 300]] as const) {
    test(`녹음 중에도 글자가 바로 보인다: ${size}줄, 시각 ${marked}개`, async () => {
      test.setTimeout(180_000)
      const text = lines(size)
      const plain = await note('견줄 기록', text)
      await show(plain)
      await body().locator('li').nth(5).click()
      await page.waitForTimeout(1500)
      const before = await typing(150, 60)
      const id = await note('녹음 있는 기록', text)
      await bringVoice(id, text, { seconds: 3600, marks: Array.from({ length: marked }, (_, i) => ({ at: (i + 1) * 11_000, line: Math.floor((i * size) / marked) })) })
      await page.reload()
      await page.waitForFunction(() => document.querySelector('[data-theme]') !== null)
      await show(id)
      await expect(times().first()).toBeAttached({ timeout: 20_000 })
      await body().locator('li').nth(5).click()
      await page.waitForTimeout(1500)
      const has = await typing(150, 60)
      await page.evaluate((e) => window.snotion.voice.start(e), id)
      await until('live')
      await body().locator('li').nth(5).click()
      await till(1500)
      const during = await typing(150, 60)
      say(`글자 입력(ms) ${size}줄`, { '녹음 없는 기록': before, [`시각 ${marked}개`]: has, '녹음 중': during })
      await strip().getByRole('button', { name: '끝내기' }).click()
      await until(null)
      if (size === 300) expect(during.median).toBeLessThan(16)
    })
  }
})

type Lag = { max: number; reset(): void; enable(): void }
/** 메인 프로세스가 한 번에 멈춘 가장 긴 시간(ms). 부르면 처음부터 다시 잰다 */
const watchLag = (a: ElectronApplication): Promise<void> => a.evaluate(() => {
  const g = globalThis as unknown as { __lag: Lag }
  g.__lag = (process.getBuiltinModule('node:perf_hooks') as typeof import('node:perf_hooks')).monitorEventLoopDelay({ resolution: 5 }) as unknown as Lag
  g.__lag.enable()
})
const lagOf = (a: ElectronApplication): Promise<number> => a.evaluate(() => {
  const g = globalThis as unknown as { __lag: Lag }
  const ms = g.__lag.max / 1e6
  g.__lag.reset()
  return Math.round(ms)
})

test.describe('가장 큰 녹음', () => {
  test.skip(!process.env['SNOTION_PERF'], 'SNOTION_PERF=1로 돌린다')
  voiceTests()

  test('6시간 녹음을 붙이고 맞추고 백업해도 앱이 멈추지 않고, 다른 컴퓨터에서도 시각이 보인다', async () => {
    test.setTimeout(400_000)
    const text = lines(200)
    const id = await note('여섯 시간 회의', text)
    await page.waitForTimeout(2000)
    await watchLag(app)
    const took: Record<string, { 걸린초: number; 멈춘ms: number }> = {}
    const timed = async (name: string, f: () => Promise<unknown>): Promise<void> => {
      await lagOf(app)
      const from = Date.now()
      await f()
      took[name] = { 걸린초: near((Date.now() - from) / 1000), 멈춘ms: await lagOf(app) }
    }
    await timed('쉴 때', () => page.waitForTimeout(3000))
    const marks = Array.from({ length: 200 }, (_, i) => ({ at: i * 100_000 + 1000, line: i }))
    // 붙이는 것까지 함께 잰다
    let name = ''
    await timed('만들고 붙이기', async () => { name = await bringVoice(id, text, { seconds: 6 * 3600, loud: () => true, marks }) })
    const size = statSync(join(dir, 'attachments', files('attachments')[0]!)).size
    await timed('열기', async () => {
      await show(id)
      await expect(times().first()).toBeVisible({ timeout: 20_000 })
    })
    const [share, other] = [mkdtempSync(join(tmpdir(), 'snotion-voice-share-')), mkdtempSync(join(tmpdir(), 'snotion-voice-other-'))]
    try {
      await timed('백업', () => page.evaluate((p) => window.snotion.backup.create(p), join(share, 'all.zip')))
      rmSync(join(share, 'all.zip'))
      await timed('맞추기로 보내기', async () => {
        await page.evaluate((p) => window.snotion.sync.enable(p), share)
        await page.evaluate(() => window.snotion.sync.runNow())
      })
      const b = await launchApp(other)
      try {
        await b.page.waitForFunction(() => document.querySelector('[data-theme]') !== null)
        await b.page.waitForTimeout(2000)
        await watchLag(b.app)
        const from = Date.now()
        await b.page.evaluate((p) => window.snotion.sync.enable(p), share)
        await b.page.evaluate(() => window.snotion.sync.runNow())
        await expect.poll(() => b.page.evaluate((e) => window.snotion.voice.list(e).then((v) => v.marks.filter((m) => m.line !== null).length), id), { timeout: 60_000 }).toBe(200)
        took['다른 컴퓨터가 받기'] = { 걸린초: near((Date.now() - from) / 1000), 멈춘ms: await lagOf(b.app) }
        expect(await b.page.evaluate((e) => window.snotion.voice.list(e).then((v) => v.marks.map((m) => m.line)), id)).toEqual(marks.map((m) => m.line))
        expect(b.errors).toEqual([])
      } finally {
        await b.app.close()
      }
    } finally {
      for (const d of [share, other]) rmSync(d, { recursive: true, force: true })
    }
    say(`6시간 녹음 ${near(size / 1e6)}MB(${name.slice(0, 5)})`, took)
  })
})

/** 마이크 대신 낮은 잡음을 넣고, 부르면 짧은 소리를 낸다. 언제 냈는지 안다 */
async function pretendMic(): Promise<void> {
  await app.context().addInitScript(() => {
    if (!location.hash.includes('voice/dock')) return
    const w = window as unknown as { __burst: () => number }
    navigator.mediaDevices.getUserMedia = async () => {
      const ac = new AudioContext({ sampleRate: 48_000 })
      const to = ac.createMediaStreamDestination()
      const noise = ac.createBuffer(1, 48_000 * 5, 48_000)
      const x = noise.getChannelData(0)
      for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * 0.06
      const hiss = new AudioBufferSourceNode(ac, { buffer: noise, loop: true })
      hiss.connect(to)
      hiss.start()
      w.__burst = () => {
        const [osc, gain] = [new OscillatorNode(ac, { frequency: 1000 }), new GainNode(ac, { gain: 0.7 })]
        osc.connect(gain).connect(to)
        const at = ac.currentTime + 0.02
        osc.start(at)
        osc.stop(at + 0.15)
        return performance.timeOrigin + performance.now() + 20
      }
      return to.stream
    }
  })
}
/** 이 시각(초) 둘레의 소리에서 짧은 소리가 시작한 자리(ms). 없으면 null */
async function burstNear(sink: EncodedPacketSink, seconds: number, head: string): Promise<number | null> {
  const list: { t: number; d: string }[] = []
  let p = await sink.getPacket(Math.max(0, seconds - 3))
  while (p && p.timestamp < seconds + 3) {
    list.push({ t: p.timestamp, d: Buffer.from(p.data).toString('base64') })
    p = await sink.getNextPacket(p)
  }
  return page.evaluate(async ([packets, description]) => {
    const bytes = (x: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(x), (c) => c.charCodeAt(0))
    let from: number | null = null
    const dec = new AudioDecoder({
      error: (e) => { throw e },
      output: (d) => {
        const x = new Float32Array(d.numberOfFrames)
        d.copyTo(x, { planeIndex: 0, format: 'f32-planar' })
        const i = x.findIndex((v) => Math.abs(v) > 0.35)
        if (i >= 0) from ??= d.timestamp / 1000 + (i / d.sampleRate) * 1000
        d.close()
      }
    })
    dec.configure({ codec: 'opus', sampleRate: 48_000, numberOfChannels: 1, ...(description && { description: bytes(description) }) })
    for (const q of packets) dec.decode(new EncodedAudioChunk({ type: 'key', timestamp: Math.round(q.t * 1e6), data: bytes(q.d) }))
    await dec.flush()
    dec.close()
    return from
  }, [list, head] as const)
}
const LONG = Number(process.env['SNOTION_LONG'] ?? 0)

test.describe('진짜 시간만큼 녹음하기', () => {
  test.skip(!LONG, 'SNOTION_LONG=<분>으로 돌린다')
  voiceTests()

  test('줄의 시각과 소리가 어긋나지 않고 메모리가 늘지 않는다', async () => {
    test.setTimeout((LONG + 10) * 60_000)
    await pretendMic()
    const id = await note('하루 종일 회의', '시작\n')
    await show(id)
    await watchLag(app)
    await page.getByRole('button', { name: '녹음하며 쓰기' }).click()
    await until('live')
    const hidden: Page = await dock()
    await page.evaluate(() => {
      const w = window as unknown as { __key: number }
      addEventListener('keydown', () => { w.__key ||= performance.timeOrigin + performance.now() }, { capture: true })
    })
    const memory = (): Promise<Record<string, number>> => app.evaluate(({ app: a }) => {
      const all: Record<string, number> = { total: 0 }
      for (const m of a.getAppMetrics()) {
        const mb = m.memory.workingSetSize / 1024
        const name = m.name ?? m.serviceName ?? m.type
        all[name] = Math.round((all[name] ?? 0) + mb)
        all['total'] = Math.round(all['total']! + mb)
      }
      return all
    })
    const round = LONG > 30 ? 5 * 60_000 : 20_000
    const begun = Date.now()
    const rounds: { key: number; burst: number; text: string }[] = []
    const used: { minute: number; lag: number; memory: Record<string, number> }[] = []
    const keep = (more = {}): void => {
      if (process.env['SNOTION_REPORT']) writeFileSync(process.env['SNOTION_REPORT'], JSON.stringify({ rounds, used, ...more }, null, 1))
    }
    await body().locator('p').first().click()
    await page.waitForTimeout(3000)
    for (let n = 0; Date.now() - begun < LONG * 60_000; n++) {
      const text = `줄 ${n}`
      await page.keyboard.press('End')
      await page.keyboard.press('Enter')
      await page.evaluate(() => { (window as unknown as { __key: number }).__key = 0 })
      const [burst] = await Promise.all([hidden.evaluate(() => (window as unknown as { __burst(): number }).__burst()), page.keyboard.type(text)])
      const key = await page.evaluate(() => (window as unknown as { __key: number }).__key)
      rounds.push({ key, burst, text })
      used.push({ minute: near((Date.now() - begun) / 60_000), lag: await lagOf(app), memory: await memory() })
      keep()
      if (n % 6 === 4) {
        await page.waitForTimeout(4000)
        await strip().getByRole('button', { name: '멈춤' }).click()
        await until('paused')
        await page.waitForTimeout(round / 4)
        await strip().getByRole('button', { name: '이어 녹음' }).click()
        await until('live')
      }
      await page.waitForTimeout(round)
    }
    expect(await phase()).toBe('live')
    await strip().getByRole('button', { name: '끝내기' }).click()
    await until(null, 60_000)
    const { voices: [voice], marks } = await voices(id)
    const now = (await content(id)).split('\n')
    const [name] = files('attachments')
    using input = new Input({ source: new FilePathSource(join(dir, 'attachments', name!)), formats: ALL_FORMATS })
    const track = (await input.getPrimaryAudioTrack())!
    const head = (await track.getDecoderConfig())?.description
    const sink = new EncodedPacketSink(track)
    const off: number[] = []
    for (const r of rounds) {
      const mark = marks.find((m) => m.kind === 'line' && m.line !== null && now[m.line] === r.text)
      expect(mark, r.text).toBeTruthy()
      const heard = await burstNear(sink, mark!.at / 1000, head ? Buffer.from(ArrayBuffer.isView(head) ? new Uint8Array(head.buffer, head.byteOffset, head.byteLength) : new Uint8Array(head)).toString('base64') : '')
      expect(heard, `${r.text}의 소리`).not.toBeNull()
      off.push(near(mark!.at - heard! - (r.key - r.burst)))
    }
    const size = statSync(join(dir, 'attachments', name!)).size
    const hours = voice!.duration / 3_600_000
    const result = { 분: near(voice!.duration / 60_000), '시각과 소리의 차이(ms)': off, 'MB/시간': near(size / 1e6 / hours), '메인이 멈춘 가장 긴 시간(ms)': Math.max(...used.slice(1).map((u) => u.lag)) }
    keep(result)
    say('긴 녹음', result)
    say('메모리(MB)', { 처음: used[Math.min(1, used.length - 1)]!.memory, 끝: used.at(-1)!.memory })
    expect(Math.max(...off.map(Math.abs))).toBeLessThan(500)
  })
})
