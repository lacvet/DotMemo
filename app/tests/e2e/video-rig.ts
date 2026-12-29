/**
 * 동영상 편집 시험의 준비. 앱을 임시 폴더로 켜고, 만들어 낸 영상을 창에 떨어뜨린다. 소리는 내지 않는다.
 * 시험용 영상은 왼쪽 위에 몇 번째 장인지를 희고 검은 칸 아홉 개로 적고, 1초마다 소리의 높이가 100Hz씩 오른다.
 */
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { type ElectronApplication, expect, type Page, test } from '@playwright/test'
import type * as desk from '../../src/renderer/src/features/tools/video/state/desk'
import type { edit } from '../../src/renderer/src/features/tools/video/state/edit'
import type * as light from '../../src/renderer/src/features/tools/video/state/light'
import type * as screen from '../../src/renderer/src/features/tools/video/state/screen'
import type { useHead, useVideo } from '../../src/renderer/src/features/tools/video/state/store'
import { launchApp, SHARP } from './launch'

declare global {
  interface Window {
    videoRig: { state: typeof useVideo; head: typeof useHead; screen: typeof screen; desk: typeof desk; edit: typeof edit; light: typeof light }
  }
}
export let app: ElectronApplication
export let page: Page
/** 편집 창 */
export let win: Page
export let dir: string
let errors: string[] = []
const shots = process.env['SNOTION_SHOTS']
const FILES = resolve(import.meta.dirname, '../fixtures/video')
export const S = 90_000

/** fresh: 화면 안내를 아직 권하지 않은 처음 그대로 둔다 */
export async function open(args: readonly string[] = [], fresh = false): Promise<void> {
  ;({ app, page, errors } = await launchApp(join(dir, 'data'), ['--mute-audio', '--autoplay-policy=no-user-gesture-required', SHARP, ...args]))
  await page.waitForFunction(() => document.querySelector('[data-theme]') !== null)
  if (!fresh) await page.evaluate(() => window.snotion.settings.toured('video'))
}
/** 창이 뜨기를 기다린다 */
export async function editor(): Promise<Page> {
  await expect.poll(() => app.windows().some((w) => w.url().includes('video/editor'))).toBe(true)
  win = app.windows().find((w) => w.url().includes('video/editor'))!
  win.on('pageerror', (e) => errors.push(String(e)))
  win.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  await win.waitForFunction(() => window.videoRig?.state.getState().ready)
  return win
}
export async function start(): Promise<Page> {
  await page.evaluate(() => window.snotion.video.start())
  return editor()
}
/** 시험용 영상을 사용자가 고른 것처럼 임시 폴더에 둔다 */
export function lay(name: 'clip' | 'uneven' | 'large' | 'secret-a' | 'secret-b', as = `${name}.mp4`, from = `${name}.mp4`): string {
  const folder = join(dir, 'videos')
  mkdirSync(folder, { recursive: true })
  copyFileSync(join(FILES, from), join(folder, as))
  return join(folder, as)
}
/** 고르는 창에서 이 파일들을 고른 것으로 한다 */
export async function choose(...paths: string[]): Promise<void> {
  await app.evaluate(({ dialog }, list) => {
    dialog.showOpenDialog = (async () => ({ canceled: !list.length, filePaths: list })) as typeof dialog.showOpenDialog
  }, paths)
}
export async function openClip(...paths: string[]): Promise<void> {
  await choose(...paths)
  await win.getByRole('button', { name: /영상 열기/ }).click()
  await expect(win.locator('[data-paper] canvas')).toBeVisible()
  await drawn()
}
/** 미리 보기가 그려질 때까지 */
export const drawn = (): Promise<unknown> => win.waitForFunction(() => document.querySelector('canvas[data-drawn]') && window.videoRig.state.getState().busy === null)
export const state = <R>(f: (x: ReturnType<typeof useVideo.getState>) => R): Promise<R> => win.evaluate(`(${f.toString()})(window.videoRig.state.getState())`) as Promise<R>
export const look = async (name: string, of: Page = win): Promise<void> => { if (shots) await of.screenshot({ path: join(shots, `${name}.png`) }) }

/** 만든 장면에서 몇 번째 장인지 읽는다. w는 그림의 폭 */
export const frameNo = (px: { width: number; data: ArrayLike<number> }): number => {
  const k = px.width / 640
  let n = 0
  for (let i = 0; i < 9; i++) {
    const at = (Math.round(8 * k) * px.width + Math.round((i * 16 + 8) * k)) * 4
    if (px.data[at]! > 128) n |= 1 << i
  }
  return n
}
/** 지금 프로젝트의 t를 그린 그림. 미리 보기와 같은 길로 그린다 */
export const still = async (t: number, w = 640): Promise<{ width: number; height: number; data: number[] }> => win.evaluate(async ([at, wide]) => {
  const png = await window.videoRig.screen.engine().ask('still', at!, wide!, 'image/png')
  const image = await createImageBitmap(new Blob([png]))
  const g = new OffscreenCanvas(image.width, image.height).getContext('2d')!
  g.drawImage(image, 0, 0)
  const { width, height, data } = g.getImageData(0, 0, image.width, image.height)
  return { width, height, data: [...data] }
}, [t, w])

/** 일부러 낸 오류를 확인하고 지운다. 남은 것이 있으면 시험이 실패한다 */
export const forgive = (match: string): void => {
  const at = errors.findIndex((e) => e.includes(match))
  expect(at, match).toBeGreaterThanOrEqual(0)
  errors.splice(at, 1)
}
export function videoTests(fresh = false): void {
  test.beforeEach(async () => {
    dir = mkdtempSync(join(tmpdir(), 'snotion-video-'))
    await open([], fresh)
  })
  test.afterEach(async () => {
    await app.close()
    rmSync(dir, { recursive: true, force: true })
    expect(errors).toEqual([])
  })
}

type Main = { id: string; at: number; long: number; from: number }[]
export const mainOf = (): Promise<Main> => state((x) => (x.draft ?? x.history!.now.project).tracks.find((t) => t.kind === 'main')!.clips.map((c) => ({ id: c.id, at: c.at, long: c.long, from: 'from' in c ? c.from : 0 })))
export const head = (): Promise<number> => win.evaluate(() => window.videoRig.head.getState().t)
/** 지금 화면에 걸린 그림 */
export const shownNow = async (): Promise<{ width: number; height: number; data: number[] }> => win.evaluate(() => {
  const c = document.querySelector<HTMLCanvasElement>('[data-painter] canvas')!
  const g = new OffscreenCanvas(c.width, c.height).getContext('2d')!
  g.drawImage(c, 0, 0)
  return { width: c.width, height: c.height, data: [...g.getImageData(0, 0, c.width, c.height).data] }
})
/** 만들어 저장한 폴더 */
export const SAVED = (): string => join(dir, 'data', '.saved', 'videos', 'DotMemo')
/** 열린 내보내기 판에서 파일로 만들고 그 자리를 준다 */
export async function movie(): Promise<string> {
  const before = new Set(existsSync(SAVED()) ? readdirSync(SAVED()) : [])
  await win.getByRole('button', { name: '파일로 만들기' }).click()
  await expect(win.getByText('다 만들었습니다')).toBeVisible({ timeout: 60_000 })
  // 임시 파일이 남지 않는다
  const made = readdirSync(SAVED()).filter((f) => !before.has(f))
  expect(made).toHaveLength(1)
  return join(SAVED(), made[0]!)
}
/** 만든 영상의 소리를 풀어 at초마다 앞뒤 0.2초의 높이(Hz)를 잰다. 소리가 없으면 0 */
export const pitches = (file: string, at: readonly number[]): Promise<number[]> => win.evaluate(async ([b64, times]) => {
  const buf = await new OfflineAudioContext(1, 1, 48_000).decodeAudioData(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)).buffer)
  const x = buf.getChannelData(0)
  return times.map((t) => {
    const [a, b] = [Math.round((t - 0.2) * 48_000), Math.round((t + 0.2) * 48_000)]
    let [n, top] = [0, 0]
    for (let i = a + 1; i < b; i++) {
      top = Math.max(top, Math.abs(x[i]!))
      if (x[i - 1]! < 0 && x[i]! >= 0) n++
    }
    return top < 0.02 ? 0 : Math.round(n / 0.4)
  })
}, [readFileSync(file).toString('base64'), at] as const)
/** 시간 줄의 초로 누르고 끈다 */
export async function timeline(): Promise<{ drag: (lane: string, from: number, to: number) => Promise<void>; click: (lane: string, at: number) => Promise<void> }> {
  const place = async (lane: string): Promise<{ x: (s: number) => number; y: number }> => {
    const row = (await win.locator(`[data-kind="${lane}"][role="group"]`).boundingBox())!
    const long = (await state((x) => Math.max(...x.history!.now.project.tracks.flatMap((t) => t.clips.map((c) => c.at + c.long))))) / S
    return { x: (s) => row.x + (s / long) * row.width, y: row.y + row.height / 2 }
  }
  return {
    click: async (lane, at) => {
      const { x, y } = await place(lane)
      await win.mouse.click(x(at), y)
    },
    drag: async (lane, from, to) => {
      const { x, y } = await place(lane)
      await win.mouse.move(x(from), y)
      await win.mouse.down()
      await win.mouse.move(x((from + to) / 2), y, { steps: 4 })
      await win.mouse.move(x(to), y, { steps: 4 })
      await win.mouse.up()
    }
  }
}

/** 지금 프로젝트의 t를 그려 창 안에 이름으로 둔다. 그림을 시험 쪽으로 옮기면 오래 걸린다. gl: 화면에 걸린, 그래픽 카드로 그린 것 */
export const keep = (name: string, t: number, gl = false): Promise<void> => win.evaluate(async ([key, at, card]) => {
  const shown = document.querySelector<HTMLCanvasElement>('[data-painter] canvas')!
  const from = card ? shown : await createImageBitmap(new Blob([await window.videoRig.screen.engine().ask('still', at, 640, 'image/png')]))
  const g = new OffscreenCanvas(from.width, from.height).getContext('2d')!
  g.drawImage(from, 0, 0)
  ;((window as unknown as { kept: Record<string, ImageData> }).kept ??= {})[key] = g.getImageData(0, 0, from.width, from.height)
}, [name, t, gl] as const)
/** 평균 차이 (0~255) */
export const far = (a: string, b: string): Promise<number> => win.evaluate(([x, y]) => {
  const { kept } = window as unknown as { kept: Record<string, ImageData> }
  const [p, q] = [kept[x]!, kept[y]!]
  if (p.width !== q.width || p.height !== q.height) throw new Error('크기가 다릅니다')
  return p.data.reduce((sum, v, i) => sum + Math.abs(v - q.data[i]!), 0) / p.data.length
}, [a, b] as const)
