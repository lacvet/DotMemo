/** 캡처에서 그림 편집으로 넘긴 그림이 빠지지 않는지: 잇달아 넘기기, 넘기는 사이에 잠그기, 끝내기, 창 닫기, 창이 죽기 */
import { mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { type ElectronApplication, expect, type Page, test } from '@playwright/test'
import type { PaintState } from '../../src/renderer/src/features/tools/paint/store'
import { launchApp } from './launch'

let dir: string
let app: ElectronApplication
let page: Page
const shots = process.env['SNOTION_SHOTS']
type Shots = { shots: Uint8Array<ArrayBuffer>[] }
test.beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'snotion-paint-hand-'))
  await open()
})
test.afterEach(async () => {
  await app.close().catch(() => {})
  rmSync(dir, { recursive: true, force: true })
})
async function open(): Promise<void> {
  ;({ app, page } = await launchApp(dir))
  await page.waitForFunction(() => (window as { __snotionReady?: boolean }).__snotionReady)
}
const seen = (name: string): Page[] => app.windows().filter((w) => w.url().includes(`#${name}`))
async function editor(): Promise<Page> {
  await expect.poll(() => seen('paint/editor').length, { timeout: 15_000 }).toBe(1)
  const [w] = seen('paint/editor')
  await w!.waitForFunction(() => window.paintRig?.state.getState().ready)
  return w!
}
const state = <T>(w: Page, pick: (x: PaintState) => T): Promise<T> => w.evaluate(`(${pick.toString()})(window.paintRig.state.getState())`) as Promise<T>
/** 연 그림의 폭. 넘긴 차례를 폭으로 안다 */
const widths = (w: Page): Promise<number[]> => w.evaluate(async () => {
  const { state: s, paint } = window.paintRig
  const out: number[] = []
  for (const f of s.getState().files) {
    await paint.files.show(f.id)
    out.push(await new Promise<number>((done) => {
      const look = (): void => { const { doc } = s.getState(); if (doc?.file === f.id) done(doc.w); else setTimeout(look, 20) }
      look()
    }))
  }
  return out
})
const visible = (): Promise<boolean> => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().some((w) => w.webContents.getURL().includes('#paint/') && w.isVisible()))
/** 화면을 한 번 찍고, 넘길 그림을 폭 300, 310, 320…으로 만들어 둔다 */
async function shoot(count: number): Promise<Page> {
  await page.evaluate(() => void window.snotion.capture.start('palette'))
  await expect.poll(() => seen('capture/cover').length, { timeout: 15_000 }).toBe(2)
  for (const c of seen('capture/cover')) await c.waitForFunction(() => document.querySelector('canvas')?.width)
  let cover: Page | null = null
  for (const c of seen('capture/cover')) if (await c.getByRole('toolbar', { name: '화면 캡처' }).count()) cover = c
  await cover!.mouse.move(60, 160)
  await cover!.mouse.down()
  await cover!.mouse.move(260, 300, { steps: 4 })
  await cover!.mouse.up().catch(() => {})
  await expect.poll(() => seen('capture/panel').length, { timeout: 15_000 }).toBe(1)
  const [panel] = seen('capture/panel')
  await expect(panel!.getByRole('button', { name: '전문가' })).toBeVisible()
  await panel!.evaluate(async (n) => {
    const all: Uint8Array<ArrayBuffer>[] = []
    for (let i = 0; i < n; i++) {
      const c = new OffscreenCanvas(300 + i * 10, 200)
      const g = c.getContext('2d')!
      g.fillStyle = ['#e5484d', '#30a46c', '#0090ff'][i % 3]!
      g.fillRect(0, 0, c.width, c.height)
      all.push(new Uint8Array(await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer()))
    }
    Object.assign(window, { shots: all } satisfies Shots)
  }, count)
  return panel!
}
/** 앞의 답을 기다리지 않고 잇달아 넘긴다 */
const hand = (panel: Page, from: number, to: number): Promise<void> => panel.evaluate(([a, b]) => {
  for (const png of (window as unknown as Shots).shots.slice(a, b)) void window.snotion.capture.edit(100, png, null)
}, [from, to] as const)
const drafts = (w: Page): Promise<number> => w.evaluate(() => window.snotion.paint.drafts().then((x) => x.length))

test('그림 편집을 처음 켜는 사이에 세 장을 잇달아 넘겨도 모두 차례대로 열리고, 저마다 이어 하기에 적힌다', async () => {
  const panel = await shoot(4)
  await hand(panel, 0, 3)
  const w = await editor()
  await expect.poll(() => state(w, (x) => x.files.length)).toBe(3)
  expect(await widths(w)).toEqual([300, 310, 320])
  expect(await state(w, (x) => x.files.every((f) => f.changed))).toBe(true)
  await expect.poll(() => state(w, (x) => x.kept.size)).toBe(3)
  expect(readdirSync(join(dir, 'PictureDrafts')).filter((f) => f.endsWith('.draft'))).toHaveLength(3)
  // 떠 있는 창에도 이어서 온다
  await hand(panel, 3, 4)
  await expect.poll(() => state(w, (x) => x.files.length)).toBe(4)
  // 쉬는 동안 탭마다 작은 그림을 만든다
  await expect.poll(() => state(w, (x) => x.files.every((f) => x.thumbs.has(`${f.id}`)))).toBe(true)
  if (shots) await w.screenshot({ path: join(shots, 'hand-three.png') })
})

for (const when of ['처음 켤 때', '전에 켰다가 닫은 뒤']) test(`넘기자마자 앱을 잠그면 잠긴 동안에는 보이지 않고, 풀면 모두 열린다: ${when}`, async () => {
  await page.evaluate(() => window.snotion.lock.enable('시험-1234'))
  if (when !== '처음 켤 때') {
    await page.evaluate(() => window.snotion.paint.start())
    await (await editor()).evaluate(() => void window.snotion.paint.close()).catch(() => {})
    await expect.poll(() => seen('paint/editor').length).toBe(0)
  }
  const panel = await shoot(2)
  await hand(panel, 0, 2)
  await page.evaluate(() => window.snotion.lock.lockNow())
  await page.waitForTimeout(1500)
  expect(await visible()).toBe(false)
  expect(await page.evaluate(() => window.snotion.lock.unlock('시험-1234'))).toBe(true)
  const w = await editor()
  await expect.poll(() => state(w, (x) => x.files.length)).toBe(2)
  await expect.poll(visible).toBe(true)
  expect(await widths(w)).toEqual([300, 310])
})

test('넘기자마자 앱을 끝내도 이어 하기에 남아, 다시 켜면 이어서 한다', async () => {
  const panel = await shoot(2)
  const end = new Promise<void>((r) => app.process().once('exit', () => r()))
  await hand(panel, 0, 2)
  await app.evaluate(({ app: a }) => { setImmediate(() => a.quit()) }).catch(() => {})
  await end
  await open()
  await page.evaluate(() => window.snotion.paint.start('alone'))
  const w = await editor()
  expect(await drafts(w)).toBe(2)
  await expect(w.getByText('저장하지 않은 그림이 있습니다')).toBeVisible()
})

test('창을 닫을지 묻는 사이에 넘긴 그림은 함께 버리지 않는다', async () => {
  const panel = await shoot(2)
  await hand(panel, 0, 1)
  const w = await editor()
  await expect.poll(() => state(w, (x) => x.files.length)).toBe(1)
  const close = (): Promise<void> => app.evaluate(({ BrowserWindow }) => { BrowserWindow.getAllWindows().find((x) => x.webContents.getURL().includes('#paint/'))!.close() })
  const drop = w.getByRole('button', { name: '버리고 닫기' })
  await close()
  await expect(w.getByText('저장하지 않은 그림이 1장 있습니다')).toBeVisible()
  await hand(panel, 1, 2)
  await w.waitForTimeout(300)
  await drop.click()
  await expect.poll(() => state(w, (x) => x.doc?.w)).toBe(310)
  expect(await widths(w)).toEqual([310])
  expect(seen('paint/editor')).toHaveLength(1)
  // 온 것까지 보고 닫으면 닫힌다
  await close()
  await drop.click()
  await expect.poll(() => seen('paint/editor').length).toBe(0)
})

test('그림을 받는 도중에 창이 죽으면 새 창에 다시 열고 알린다', async () => {
  const panel = await shoot(2)
  await app.evaluate(({ app: a }) => {
    a.once('browser-window-created', (_e, w) => w.webContents.once('did-finish-load', () => w.webContents.forcefullyCrashRenderer()))
  })
  await hand(panel, 0, 2)
  await expect.poll(async () => {
    const [w] = seen('paint/editor')
    return w ? await state(w, (x) => x.files.length).catch(() => 0) : 0
  }, { timeout: 20_000 }).toBe(2)
  const w = await editor()
  await expect(w.getByText('그림 편집이 갑자기 꺼져 다시 열었습니다.')).toBeVisible()
  expect(await widths(w)).toEqual([300, 310])
})
