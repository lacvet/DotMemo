/** 화면 캡처 시험의 준비. 진짜 화면은 읽지 않고, 점마다 색이 정해진 가짜 화면(main/tools/capture/fake.ts)을 찍는다 */
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { type ElectronApplication, expect, type Page, test } from '@playwright/test'
import type { FakeScreen } from '../../src/main/tools/capture/fake'
import type { Begin } from '../../src/shared/tools/capture-modes'
import { launchApp } from './launch'

export let app: ElectronApplication
export let page: Page
let errors: string[]
let dir: string
const shots = process.env['SNOTION_SHOTS']

/** 시험마다 앱을 새로 켠다 */
export function captureTests(): void {
  test.beforeEach(async () => {
    dir = mkdtempSync(join(tmpdir(), 'snotion-capture-'))
    ;({ app, page, errors } = await launchApp(dir))
    await page.waitForFunction(() => document.querySelector('[data-theme]') !== null)
  })
  test.afterEach(async () => {
    await app.close()
    rmSync(dir, { recursive: true, force: true })
    expect(errors).toEqual([])
  })
}

/** 도구 창 하나를 기다린다 */
export async function tool(name: 'cover' | 'panel' | 'count' | 'edge', n = 1): Promise<Page[]> {
  const find = (): Page[] => app.windows().filter((w) => w.url().includes(`#capture/${name}`))
  await expect.poll(() => find().length, { timeout: 10_000 }).toBe(n)
  for (const w of find()) await w.waitForLoadState('domcontentloaded')
  return find()
}
export const start = (mode: Begin): Promise<void> =>
  page.evaluate((m) => void window.snotion.capture.start(m).catch((e) => console.error(String(e))), mode)
export const fake = <T>(f: (s: FakeScreen) => T): Promise<T> =>
  app.evaluate((_, code) => {
    const g = globalThis as { __snotionScreen?: FakeScreen }
    // 도구를 처음 부르기 전에는 아직 없다. 여기에 적어 두면 가짜 화면이 따른다
    g.__snotionScreen ??= {} as FakeScreen
    return new Function('s', `return (${code})(s)`)(g.__snotionScreen) as T
  }, f.toString())
/** 덮는 창. 0은 640×400에 배율 1, 1은 480×300에 배율 1.5(그림은 720×450) */
export async function covers(): Promise<[Page, Page]> {
  const list = await tool('cover', 2)
  const widths = await Promise.all(list.map((w) => w.waitForFunction(() => document.querySelector('canvas')?.width).then((h) => h.jsonValue())))
  return [list[widths.indexOf(640)]!, list[widths.indexOf(720)]!]
}
export async function drag(w: Page, from: [number, number], to: [number, number]): Promise<void> {
  await w.mouse.move(...from)
  await w.mouse.down()
  await w.mouse.move(...to, { steps: 4 })
  await w.mouse.up()
}
/** 누르면 창이 닫히는 키. 떼는 것을 기다리다 창이 먼저 없어진다 */
export const last = (w: Page, key: string): Promise<void> => w.keyboard.press(key).catch(() => {})
export const look = async (w: Page, name: string): Promise<void> => { if (shots) await w.screenshot({ path: join(shots, `${name}.png`) }) }

/** 마지막으로 붙인 파일을 읽어 점의 색을 본다 */
export async function colorsOf(id: string, at: [number, number][]): Promise<{ size: number[]; colors: number[][] }> {
  const ref = await page.evaluate((e) => window.snotion.attachments.list(e).then((l) => l.at(-1)!.ref), id)
  return app.evaluate(({ nativeImage }, [file, points]) => {
    const image = nativeImage.createFromPath(file)
    const { width, height } = image.getSize()
    const data = image.toBitmap()
    return { size: [width, height], colors: points.map(([x, y]) => [2, 1, 0].map((c) => data[(y * width + x) * 4 + c]!)) }
  }, [join(dir, 'attachments', ref), at] as const)
}
export const today = (): Promise<{ id: string; content: string }> => page.evaluate(async () => (await window.snotion.entries.journal(new Date().toLocaleDateString('sv')))!)
