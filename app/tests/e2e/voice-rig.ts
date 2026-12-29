/** 회의 녹음 시험의 준비. 진짜 마이크는 켜지 않는다. 크로미움이 만든 '삐' 소리를 마이크 대신 받고, 소리는 내보내지 않는다 */
import { mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { type ElectronApplication, expect, type Page, test } from '@playwright/test'
import type { FakeVoice } from '../../src/main/tools/voice/fake'
import type { Voices } from '../../src/shared/tools/voice'
import { launchApp } from './launch'
import { ARGS } from './record-rig'

export let app: ElectronApplication
export let page: Page
export let errors: string[]
export let dir: string
const shots = process.env['SNOTION_SHOTS']

export async function open(args: string[] = []): Promise<void> {
  ;({ app, page, errors } = await launchApp(dir, [...ARGS, ...args]))
  await page.waitForFunction(() => document.querySelector('[data-theme]') !== null)
}
/** 시험마다 앱을 새로 켠다. told: 처음 한 번의 안내를 이미 읽었다 */
export function voiceTests({ told = true, args = [] as string[] } = {}): void {
  test.beforeEach(async () => {
    dir = mkdtempSync(join(tmpdir(), 'snotion-voice-'))
    await open(args)
    if (told) await page.evaluate(() => window.snotion.settings.set('v5_tool_voice_told', 'true'))
  })
  test.afterEach(async () => {
    await app.close()
    rmSync(dir, { recursive: true, force: true })
    expect(errors).toEqual([])
  })
}
export const fake = <T>(f: (s: FakeVoice) => T): Promise<T> =>
  app.evaluate((_, code) => {
    const g = globalThis as { __snotionVoice?: FakeVoice }
    g.__snotionVoice ??= {} as FakeVoice
    return new Function('s', `return (${code})(s)`)(g.__snotionVoice) as T
  }, f.toString())
export const files = (folder: 'media' | 'attachments'): string[] => {
  try {
    return readdirSync(join(dir, folder), { recursive: true, encoding: 'utf8' }).filter((f) => f.includes('.m4a')).sort()
  } catch {
    return []
  }
}
/** 녹음하는 창. 숨어 있어도 돈다 */
export async function dock(): Promise<Page> {
  const find = (): Page | undefined => app.windows().find((w) => w.url().includes('#voice/dock'))
  await expect.poll(() => !!find(), { timeout: 15_000 }).toBe(true)
  return find()!
}
/** 새 기록을 만들고 그 id를 준다 */
export const note = (title: string, content = ''): Promise<string> =>
  page.evaluate(async ([t, c]) => {
    const e = await window.snotion.entries.create({ title: t })
    if (c) await window.snotion.entries.saveContent(e.id, e.content, c)
    return e.id
  }, [title, content] as const)
export const phase = (): Promise<string | null> => page.evaluate(() => window.snotion.voice.live().then((x) => x?.live.phase ?? null))
export const until = (want: string | null, timeout = 15_000): Promise<void> => expect.poll(phase, { timeout }).toBe(want)
export const now = (): Promise<number> => page.evaluate(() => window.snotion.voice.live().then((x) => x?.pulse.now ?? 0))
/** 이만큼(ms) 녹음될 때까지 */
export const till = (ms: number): Promise<void> => expect.poll(now, { timeout: ms + 15_000, intervals: [100] }).toBeGreaterThanOrEqual(ms)
export const voices = (id: string): Promise<Voices> => page.evaluate((x) => window.snotion.voice.list(x), id)
export const look = async (w: Page, name: string): Promise<void> => {
  if (shots) await w.screenshot({ path: join(shots, `${name}.png`), omitBackground: true })
}
/** 앱을 갑자기 끝낸다 */
export async function crash(): Promise<void> {
  const gone = new Promise((r) => { app.process().once('exit', r) })
  app.process().kill('SIGKILL')
  await gone
}
export interface Sound {
  duration: number
  channels: number
  /** 0.1초마다 가장 큰 값 */
  peaks: number[]
}
/** 소리 파일을 풀어 본다 */
export const hear = (base64: string): Promise<Sound> => page.evaluate(async (data) => {
  const ac = new OfflineAudioContext(1, 1, 48_000)
  const got = await ac.decodeAudioData(Uint8Array.from(atob(data), (c) => c.charCodeAt(0)).buffer)
  const x = got.getChannelData(0)
  const peaks: number[] = []
  for (let i = 0; i < x.length; i += 4800) {
    let most = 0
    for (let k = i; k < Math.min(x.length, i + 4800); k++) most = Math.max(most, Math.abs(x[k]!))
    peaks.push(Math.round(most * 1000) / 1000)
  }
  return { duration: got.duration, channels: got.numberOfChannels, peaks }
}, base64)
