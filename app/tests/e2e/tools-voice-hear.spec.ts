/**
 * 받아쓰기가 처음부터 끝까지 도는 것. 엔진과 받아쓰기 파일은 가짜고, 소리를 풀고 자르는 숨은 창은 진짜다.
 * 끝내기 시험은 강제 종료 없이 프로세스가 스스로 사라지는 것을 본다(launch.ts의 close()는 3초 뒤 죽인다).
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import type { FakeVoice } from '../../src/main/tools/voice/fake'
import { PRETEND_MODEL_TEXT } from '../../src/shared/tools/speech'
import { app, dir, note, open, page, till, until, voices, voiceTests } from './voice-rig'

test.describe.configure({ timeout: 120_000 })
test.beforeEach(() => { delete process.env['SNOTION_E2E_LATER'] })
voiceTests()

const engine = (x: Partial<FakeVoice['hear']>): Promise<void> => app.evaluate((_, more) => {
  const g = globalThis as { __snotionVoice?: Partial<FakeVoice> }
  g.__snotionVoice ??= {}
  g.__snotionVoice.hear = Object.assign(g.__snotionVoice.hear ?? { ms: 50, battery: false, free: 8 * 1024 ** 3, fail: null, opened: 0, lines: [] }, more)
}, x)
const opened = (): Promise<number> => app.evaluate(() => (globalThis as { __snotionVoice?: FakeVoice }).__snotionVoice?.hear?.opened ?? 0)
/** 가짜 받아쓰기 파일을 골라 둔다 */
async function model(): Promise<void> {
  const file = join(dir, 'pretend.gguf')
  writeFileSync(file, PRETEND_MODEL_TEXT)
  await app.evaluate((_, path) => {
    const g = globalThis as { __snotionVoice?: Partial<FakeVoice> }
    g.__snotionVoice ??= {}
    g.__snotionVoice.model = path
  }, file)
  expect(await page.evaluate(() => window.snotion.voice.pickModel())).toMatchObject({ ready: true })
}
/** 3초를 녹음한 기록. 녹음의 id를 준다 */
async function recorded(title: string): Promise<{ entry: string; voice: string }> {
  const entry = await note(title)
  await page.evaluate((x) => window.snotion.voice.start(x), entry)
  await until('live')
  await till(3000)
  await page.evaluate(() => window.snotion.voice.order({ what: 'stop' }))
  await until(null)
  return { entry, voice: (await voices(entry)).voices[0]!.id }
}
const hear = (voice: string): Promise<void> => page.evaluate((v) => window.snotion.voice.hear(v, 'start'), voice)
const job = () => page.evaluate(() => window.snotion.voice.hearing().then((x) => x.jobs[0] ?? null))
const texts = (): string[] => readdirSync(join(dir, 'attachments'), { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.vtt'))
const windows = (): Promise<string[]> => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().map((w) => w.webContents.getURL().split('#')[1] ?? ''))

/** 끝내라고 한 뒤 프로세스가 스스로 사라지는가 */
async function exits(ask: () => Promise<unknown>): Promise<boolean> {
  const child = app.process()
  let timer: NodeJS.Timeout | undefined
  const gone = new Promise<boolean>((done) => {
    child.once('exit', () => done(true))
    timer = setTimeout(() => done(false), 30_000)
  })
  await ask().catch(() => {})
  const out = await gone
  clearTimeout(timer)
  if (!out) child.kill('SIGKILL')
  return out
}
const quit = (): Promise<unknown> => app.evaluate(({ app: a }) => void setTimeout(() => a.quit(), 50))
const closeMain = (): Promise<unknown> => app.evaluate(({ BrowserWindow }) => {
  setTimeout(() => BrowserWindow.getAllWindows().find((w) => /index\.html(#|$)/.test(w.webContents.getURL()))?.close(), 50)
})

const jobs = (): string[] => readdirSync(join(dir, '.profile', 'Speech', 'jobs')).filter((f) => f.endsWith('.jsonl'))

test('받아쓰면 녹음 곁에 글이 생기고, 글은 로그에 남지 않고, 숨은 창과 이어 하기 파일이 남지 않는다', async () => {
  let out = ''
  for (const stream of [app.process().stdout, app.process().stderr]) stream?.on('data', (d: Buffer) => { out += String(d) })
  await model()
  await engine({ lines: ['회의를 시작하겠습니다.'] })
  const { entry, voice } = await recorded('받아쓸 회의')
  await hear(voice)
  await expect.poll(() => texts().length, { timeout: 30_000 }).toBe(1)
  const vtt = readFileSync(join(dir, 'attachments', texts()[0]!), 'utf8')
  expect(vtt).toContain('NOTE sntn-transcript 1')
  expect(vtt).toContain('00:00:01.000 --> 00:00:02.000')
  expect(vtt).toContain('회의를 시작하겠습니다.')
  expect((await voices(entry)).voices[0]!.transcript).not.toBeNull()
  await expect.poll(job).toBeNull()
  await expect.poll(windows).not.toContain('voice/hear')
  expect(jobs()).toEqual([])
  const logs = join(dir, '.profile', 'logs')
  const written = existsSync(logs) ? readdirSync(logs).map((f) => readFileSync(join(logs, f), 'utf8')).join('') : ''
  expect(out + written).not.toContain('시작하겠습니다')
})

test('기록이 휴지통에 가면 기다리고, 되살리면 잇고, 녹음을 지우면 맡긴 것도 지운다', async () => {
  await model()
  const { entry, voice } = await recorded('지울 회의')
  await engine({ ms: 600_000 })
  await hear(voice)
  await expect.poll(async () => (await job())?.checking, { timeout: 30_000 }).toBe(false)
  await page.evaluate((x) => window.snotion.entries.remove([x]), entry)
  await expect.poll(windows, { timeout: 15_000 }).not.toContain('voice/hear')
  expect(jobs()).toHaveLength(1)
  await page.evaluate((x) => window.snotion.entries.restore([x]), entry)
  await expect.poll(windows, { timeout: 15_000 }).toContain('voice/hear')
  await page.evaluate((v) => window.snotion.voice.toss(v, 'sound'), voice)
  await expect.poll(jobs).toEqual([])
  expect(await job()).toBeNull()
  await expect.poll(windows).not.toContain('voice/hear')
  expect(texts()).toEqual([])
})

test('녹음을 시작하면 엔진을 끄고 기다렸다가, 끝나면 잇는다', async () => {
  await model()
  const { voice } = await recorded('먼저 녹음한 회의')
  await engine({ ms: 600_000 })
  await hear(voice)
  await expect.poll(async () => (await job())?.checking, { timeout: 30_000 }).toBe(false)
  await expect.poll(windows).toContain('voice/hear')
  const other = await note('새 회의')
  await page.evaluate((x) => window.snotion.voice.start(x), other)
  await expect.poll(async () => (await job())?.wait).toBe('voice')
  expect(await windows()).not.toContain('voice/hear')
  await until('live')
  await till(1500)
  await engine({ ms: 50 })
  await page.evaluate(() => window.snotion.voice.order({ what: 'stop' }))
  await until(null)
  await expect.poll(() => texts().length, { timeout: 30_000 }).toBe(1)
  expect(await opened()).toBe(2)
})

test('받아쓰는 중에 끝내도 스스로 끝나고, 다시 켜면 이어서 마친다', async () => {
  await model()
  const { entry, voice } = await recorded('끄는 회의')
  await engine({ ms: 600_000 })
  await hear(voice)
  await expect.poll(async () => (await job())?.checking, { timeout: 30_000 }).toBe(false)
  // 이어 할지는 설정에 적지 않는다. 백업을 합치거나 되돌려도 바뀌지 않게, 다음에 켤 때 jobs 폴더의 이름을 본다
  expect(await page.evaluate(() => window.snotion.settings.all().then((s) => Object.keys(s).filter((k) => k.includes('hearing'))))).toEqual([])
  expect(await exits(quit)).toBe(true)
  process.env['SNOTION_E2E_LATER'] = '500'
  await open()
  await expect.poll(() => texts().length, { timeout: 30_000 }).toBe(1)
  expect((await voices(entry)).voices[0]!.transcript).not.toBeNull()
})

test('지운 녹음의 것이 남아 있으면, 멈춰 둔 것이어도 다시 켤 때 지운다', async () => {
  // 맡긴 것이 있어야 데이터 폴더를 적는 법이 같다
  await model()
  const { voice } = await recorded('남을 회의')
  await engine({ battery: true })
  await hear(voice)
  await page.evaluate((v) => window.snotion.voice.hear(v, 'pause'), voice)
  const folder = join(dir, '.profile', 'Speech', 'jobs')
  const head = JSON.parse(readFileSync(join(folder, `${voice}.jsonl`), 'utf8').split('\n')[0]!) as Record<string, unknown>
  expect(await exits(quit)).toBe(true)
  mkdirSync(folder, { recursive: true })
  writeFileSync(join(folder, 'erased.jsonl'), `${JSON.stringify({ ...head, voice: 'erased' })}\n{"state":{"paused":true}}\n`)
  process.env['SNOTION_E2E_LATER'] = '500'
  await open()
  await expect.poll(jobs).toEqual([`${voice}.jsonl`])
})

test('기다리는 중에도, 소리를 푸는 중에도 스스로 끝난다', async () => {
  await model()
  const { voice } = await recorded('기다리는 회의')
  await engine({ battery: true })
  await hear(voice)
  expect(await job()).toMatchObject({ state: 'waiting', wait: 'battery' })
  expect(await exits(quit)).toBe(true)

  await open()
  await engine({ ms: 600_000 })
  await page.evaluate((v) => window.snotion.voice.hear(v, 'resume'), voice)
  // 숨은 창이 뜬 바로 뒤는 녹음을 열고 푸는 중이다
  await expect.poll(windows, { intervals: [20] }).toContain('voice/hear')
  expect(await exits(quit)).toBe(true)
  await open()
})

test('트레이에 남지 않는 설정에서 기록 창을 닫으면, 받아쓰는 중이어도 끝난다', async () => {
  await model()
  const { voice } = await recorded('창을 닫는 회의')
  await page.evaluate(() => window.snotion.settings.set('minimize_to_tray', 'false'))
  await engine({ ms: 600_000 })
  await hear(voice)
  await expect.poll(async () => (await job())?.checking, { timeout: 30_000 }).toBe(false)
  expect(await exits(closeMain)).toBe(true)
  await open()
})
