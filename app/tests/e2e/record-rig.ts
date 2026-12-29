/**
 * 화면 녹화 시험의 준비. 진짜 화면과 마이크는 읽지 않는다. 앱이 만든 작은 창(대역)을 모니터 대신 찍고, 마이크는 크로미움의 가짜 장치를 쓴다.
 * 대역은 왼쪽 위에 몇 번째 장인지를 희고 검은 칸으로 그린다. 영상의 장을 읽어 빠지거나 뒤바뀐 것을 찾는다.
 */
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { type ElectronApplication, expect, type Page, test } from '@playwright/test'
import type { FakeRecording } from '../../src/main/tools/record/fake'
import type { What } from '../../src/shared/tools/record'
import { launchApp } from './launch'

export let app: ElectronApplication
export let page: Page
export let errors: string[]
export let dir: string
const shots = process.env['SNOTION_SHOTS']
/** 소리는 절대 내지 않는다 */
export const ARGS = ['--mute-audio', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required']
export const SIZE = { width: 960, height: 600 }

export async function open(): Promise<void> {
  ;({ app, page, errors } = await launchApp(dir, ARGS))
  await page.waitForFunction(() => document.querySelector('[data-theme]') !== null)
  await stand(app)
}
/** 시험마다 앱을 새로 켠다 */
export function recordTests(): void {
  test.beforeEach(async () => {
    dir = mkdtempSync(join(tmpdir(), 'snotion-record-'))
    await open()
  })
  test.afterEach(async () => {
    await app.close()
    rmSync(dir, { recursive: true, force: true })
    expect(errors).toEqual([])
  })
}

/** 모니터 대신 찍을 창. 시험 화면에 초점 없이 띄운다 */
export async function stand(a: ElectronApplication): Promise<void> {
  await a.evaluate(async ({ BrowserWindow, screen }, { width, height }) => {
    const at = process.env['SNOTION_TEST_SCREEN']?.split(',').map(Number)
    const { x, y } = (at ? screen.getDisplayNearestPoint({ x: at[0]!, y: at[1]! }) : screen.getPrimaryDisplay()).workArea
    const win = new BrowserWindow({
      x, y, width, height, show: false, frame: false, focusable: false, skipTaskbar: true,
      webPreferences: { backgroundThrottling: false, sandbox: true }
    })
    await win.loadURL('about:blank')
    await win.webContents.executeJavaScript(`{
      document.body.style.cssText = 'margin:0;background:#204060;overflow:hidden'
      const c = document.body.appendChild(document.createElement('canvas'))
      c.width = ${width}; c.height = ${height}
      const g = c.getContext('2d')
      let n = 0
      const draw = () => {
        n++
        g.fillStyle = '#204060'; g.fillRect(0, 0, c.width, c.height)
        g.fillStyle = '#e03030'; g.fillRect(c.width / 2, c.height / 2, c.width / 2, c.height / 2)
        for (let i = 0; i < 16; i++) { g.fillStyle = (n >> i) & 1 ? '#fff' : '#000'; g.fillRect(i * 16, 0, 16, 16) }
        g.fillStyle = '#fff'; g.fillRect((n * 4) % c.width, 100, 40, 40)
        requestAnimationFrame(draw)
      }
      draw()
    }`)
    win.showInactive()
    const g = globalThis as unknown as { __snotionRecording?: Partial<FakeRecording>; __stand?: unknown }
    g.__stand = win
    // 도구가 이미 이것을 읽고 있을 수 있어 새것으로 바꾸지 않는다
    Object.assign(g.__snotionRecording ??= {}, { stand: () => win })
  }, SIZE)
}
export const fake = <T>(f: (s: FakeRecording) => T): Promise<T> =>
  app.evaluate((_, code) => {
    const g = globalThis as { __snotionRecording?: FakeRecording }
    g.__snotionRecording ??= {} as FakeRecording
    return new Function('s', `return (${code})(s)`)(g.__snotionRecording) as T
  }, f.toString())

/** 도구 창 하나를 기다린다 */
export async function tool(name: 'bar' | 'area' | 'edge', n = 1): Promise<Page[]> {
  const find = (): Page[] => app.windows().filter((w) => w.url().includes(`#record/${name}`))
  await expect.poll(() => find().length, { timeout: 15_000 }).toBe(n)
  for (const w of find()) await w.waitForLoadState('domcontentloaded')
  return find()
}
/** 막대를 연다 */
export async function start(what: What | 'again' = 'region'): Promise<Page> {
  await page.evaluate((w) => void window.snotion.record.start(w).catch((e) => console.error(String(e))), what)
  const [bar] = await tool('bar')
  bar!.on('pageerror', (e) => errors.push(String(e)))
  bar!.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  // 그리기 전에 누른 글쇠는 듣지 않는다
  await expect(bar!.locator('[role="toolbar"], section').first()).toBeVisible()
  return bar!
}
/** 고른 것을 정해 둔다 */
export const plan = (x: object): Promise<void> => page.evaluate((v) => window.snotion.settings.set('v5_tool_record_plan', JSON.stringify(v)), x)
/** 누르면 창이 닫히는 키 */
export const last = (w: Page, key: string): Promise<void> => w.keyboard.press(key).catch(() => {})
export const look = async (w: Page, name: string): Promise<void> => {
  if (shots) await w.screenshot({ path: join(shots, `${name}.png`), omitBackground: true })
}
/** 찍는 중인 막대에서 끝까지 마친다 */
export async function finish(bar: Page): Promise<string> {
  await bar.keyboard.press('KeyR')
  await expect(bar.getByRole('button', { name: '다듬기' })).toBeEnabled({ timeout: 10_000 })
  return files().at(-1)!
}
export const files = (): string[] => {
  try {
    return readdirSync(join(dir, 'media')).sort()
  } catch {
    return []
  }
}
export const today = (): Promise<{ id: string; content: string }> =>
  page.evaluate(async () => (await window.snotion.entries.journal(new Date().toLocaleDateString('sv')))!)

export interface Read {
  width: number
  height: number
  duration: number
  /** 화면의 배율. 대역의 한 점이 영상의 몇 점인지 */
  scale: number
  /** 0.1초마다 읽은 장의 번호 */
  numbers: number[]
  /** 마지막에 읽은 장의 색. at으로 준 자리(0에서 1)의 차례대로 */
  colors: number[][]
  hasSound: boolean
}
/** 영상을 읽어 장의 번호와 색을 본다. 대역의 왼쪽 위를 함께 찍어야 번호를 읽는다. wide: 영상에 담긴 대역의 폭(점) */
interface ReadOptions { at?: [number, number][]; wide?: number; seconds?: number }
export const readVideo = (name: string, { at = [], wide = SIZE.width, seconds = 1e9 }: ReadOptions = {}): Promise<Read> =>
  page.evaluate(async ([data, points, width, limit]) => {
  const v = document.createElement('video')
  v.muted = true
  // 앱의 주소로 읽은 영상은 캔버스가 색을 내주지 않는다. 파일을 읽어 건넨다
  const url = URL.createObjectURL(new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], { type: 'video/mp4' }))
  v.src = url
  const event = (name: string): Promise<void> => new Promise((ok, no) => {
    v.addEventListener(name, () => ok(), { once: true })
    v.addEventListener('error', () => no(new Error(`영상을 읽지 못했습니다: ${v.error?.message}`)), { once: true })
  })
  await event('loadeddata')
  const c = document.createElement('canvas')
  c.width = v.videoWidth
  c.height = v.videoHeight
  const g = c.getContext('2d', { willReadFrequently: true })!
  const dot = (x: number, y: number): number[] => [...g.getImageData(x, y, 1, 1).data.slice(0, 3)]
  const numbers: number[] = []
  const scale = c.width / width
  const long = Math.min(limit, v.duration)
  for (let t = 0.05; t < long; t += 0.1) {
    const ready = event('seeked')
    v.currentTime = t
    await ready
    g.drawImage(v, 0, 0)
    numbers.push(Array.from({ length: 16 }, (_, i) => (dot((i * 16 + 8) * scale, 8 * scale)[0]! > 128 ? 1 << i : 0)).reduce((a, b) => a + b, 0))
  }
  const colors = points.map(([x, y]) => dot(x * c.width, y * c.height))
  const audio = (v as unknown as { webkitAudioDecodedByteCount: number }).webkitAudioDecodedByteCount
  const out = { width: v.videoWidth, height: v.videoHeight, duration: v.duration, scale, numbers, colors, hasSound: audio > 0 }
  v.src = ''
  URL.revokeObjectURL(url)
  return out
}, [readFileSync(join(dir, 'media', name), 'base64'), at, wide, seconds] as const)
/** 앱을 갑자기 끝낸다 */
export async function crash(): Promise<void> {
  const gone = new Promise((r) => { app.process().once('exit', r) })
  app.process().kill('SIGKILL')
  await gone
}
export const wait = (ms: number): Promise<void> => new Promise((r) => { setTimeout(r, ms) })
/** 찍기 시작할 때까지 기다린다 */
export const live = (bar: Page): Promise<void> => expect(bar.getByRole('button', { name: '끝내기' })).toBeVisible({ timeout: 10_000 })
/** 메뉴와 단축키가 하는 것처럼 주 창에 명령을 보낸다 */
export const command = (id: string, arg?: string): Promise<void> => app.evaluate(({ BrowserWindow }, sent) => {
  BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes('index.html'))!.webContents.send('snotion:event', 'command', sent)
}, { id, ...(arg !== undefined && { arg }) })
