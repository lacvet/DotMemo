/** 그림 편집 시험의 준비. 점은 작업자에게 물어 읽는다(windows/editor.tsx의 고리) */
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { type ElectronApplication, expect, type Locator, type Page, test } from '@playwright/test'
import type { usePaint } from '../../src/renderer/src/features/tools/paint/store'
import type { Remote } from '../../src/renderer/src/features/tools/paint/adapter'
import { launchApp, SHARP } from './launch'

declare global {
  interface Window {
    paintRig: { paint: Remote; state: typeof usePaint }
  }
}
export let app: ElectronApplication
export let page: Page
/** 편집 창 */
export let w: Page
let errors: string[]
export let dir: string
const shots = process.env['SNOTION_SHOTS']

async function start(args: string[]): Promise<void> {
  ;({ app, page, errors } = await launchApp(dir, [SHARP, ...args]))
  await page.waitForFunction(() => document.querySelector('[data-theme]') !== null)
  // 쓰는 사람의 클립보드를 건드리지 않는다
  await app.evaluate(({ clipboard }) => {
    let held: Electron.ClipboardItem[] = []
    clipboard.write = (async (items: Electron.ClipboardItem[]) => { held = items }) as typeof clipboard.write
    clipboard.read = (async () => held) as typeof clipboard.read
  })
}
/** 편집 창이 뜨는 일을 하고 그 창을 기다린다 */
export async function openEditor(work: () => Promise<unknown> = () => page.evaluate(() => window.snotion.paint.start())): Promise<void> {
  const opened = app.waitForEvent('window')
  await work()
  w = await opened
  w.on('pageerror', (e) => errors.push(String(e)))
  w.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  await w.waitForFunction(() => window.paintRig?.state.getState().ready)
}
export async function closeEditor(): Promise<void> {
  const closed = w.waitForEvent('close')
  // 창이 답하기 전에 사라진다
  await w.evaluate(() => void window.snotion.paint.close())
  await closed
}
/** 일부러 낸 오류를 뺀다. 그 밖의 것은 시험이 끝날 때 떨어진다 */
export const forgive = (text: string): void => { errors = errors.filter((e) => !e.includes(text)) }
/** 정전처럼 갑자기 끄고 다시 켠다 */
export async function crash(args: string[] = []): Promise<void> {
  expect(errors).toEqual([])
  const gone = new Promise((r) => app.process().once('exit', r))
  app.process().kill('SIGKILL')
  await gone
  await start(args)
}
/** 메뉴로 끄듯이 끝내고 다시 켠다. between은 꺼져 있는 동안에 할 일 */
export async function restart(between: () => void): Promise<void> {
  const gone = new Promise((r) => app.process().once('exit', r))
  await app.evaluate(({ app: a }) => { setTimeout(() => a.quit()) })
  await gone
  expect(errors).toEqual([])
  between()
  await start([])
}
/** 시험마다 앱을 새로 켜고 편집 창을 연다. 처음 쓰는 사람에게 권하는 안내는 이미 답한 것으로 둔다(tools-help.spec.ts에서 본다) */
export function paintTests(args: string[] = [], open = true, fresh = false): void {
  test.beforeEach(async () => {
    dir = mkdtempSync(join(tmpdir(), 'snotion-paint-'))
    await start(args)
    if (!fresh) await page.evaluate(() => window.snotion.settings.toured('paint'))
    if (open) await openEditor()
  })
  test.afterEach(async () => {
    await app.close()
    rmSync(dir, { recursive: true, force: true })
    expect(errors).toEqual([])
  })
}
export const look = async (name: string): Promise<void> => { if (shots) await w.screenshot({ path: join(shots, `${name}.png`) }) }
export const create = (width: number, height: number, fill: string | null = '#ffffff'): Promise<void> =>
  w.evaluate(async ([a, b, c]) => {
    await window.paintRig.paint.files.create('시험', a, b, c)
    await new Promise<void>((done) => {
      const { state } = window.paintRig
      const check = (): void => { if (state.getState().doc) done() }
      state.subscribe(check)
      check()
    })
  }, [width, height, fill] as const)
/** 합친 그림의 점 하나 */
export const dot = (x: number, y: number): Promise<number[] | null> =>
  w.evaluate(async ([a, b]) => { const d = await window.paintRig.paint.read.dot(a, b); return d && [...d] }, [x, y] as const)
/** 화면에 보이는 점 하나. 비추기만 하는 것도 보인다 */
export const seen = (x: number, y: number): Promise<number[]> => w.evaluate(([a, b]) => window.paintRig.paint.read.seen(a, b), [x, y] as const)
export const digest = (): Promise<string> => w.evaluate(() => window.paintRig.paint.read.digest())
/** 그림의 점이 있는 화면의 자리 */
export const at = (x: number, y: number): Promise<[number, number]> =>
  w.evaluate(([a, b]) => {
    const { view } = window.paintRig.state.getState()
    const box = document.querySelector('[data-ring]')!.getBoundingClientRect()
    return [box.left + view.x + a * view.z, box.top + view.y + b * view.z] as [number, number]
  }, [x, y] as const)
export async function drag(...points: [number, number][]): Promise<void> {
  const [first, ...rest] = await Promise.all(points.map(([x, y]) => at(x, y)))
  await w.mouse.move(...first!)
  await w.mouse.down()
  for (const p of rest) await w.mouse.move(...p, { steps: 4 })
  await w.mouse.up()
}
/** 미끄럼 막대 옆의 숫자 칸에 적는다 */
export async function put(from: Page | Locator, label: string, value: number): Promise<void> {
  const box = from.getByRole('spinbutton', { name: `${label} 숫자`, exact: true })
  await box.fill(String(value))
  await box.press('Enter')
}
