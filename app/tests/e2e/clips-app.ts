/** 클립보드 모음의 화면 시험이 함께 쓰는 것. 언제나 가짜 클립보드이고, 진짜 클립보드와 키체인은 부르면 던진다 */
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { type ElectronApplication, expect, type Page, test as base } from '@playwright/test'
import { launchApp } from './launch'

export type Session = Awaited<ReturnType<typeof launchApp>>
export interface Held {
  __snotionClips?: { clipboard: { set(d: object): void; notifies(): boolean; calls: string[] }; canKeep: boolean }
  __touched: string[]
  __snotionOs: { shortcuts: Record<string, unknown> }
}

/** 진짜 클립보드와 키체인을 부르면 적고 던진다 */
const guard = (app: ElectronApplication): Promise<void> => app.evaluate(({ clipboard, safeStorage }) => {
  const g = globalThis as unknown as Held
  g.__touched = []
  for (const [name, target] of [['clipboard', clipboard], ['safeStorage', safeStorage]] as const) {
    const t = target as unknown as Record<string, unknown>
    for (const key of [
      'read', 'readText', 'write', 'writeText', 'has',
      'encryptString', 'decryptString', 'encryptStringAsync', 'decryptStringAsync', 'isEncryptionAvailable', 'isAsyncEncryptionAvailable'
    ]) {
      if (typeof t[key] === 'function') t[key] = () => { g.__touched.push(`${name}.${key}`); throw new Error('real') }
    }
  }
})
export const touched = (app: ElectronApplication): Promise<string[]> => app.evaluate(() => (globalThis as unknown as Held).__touched)

export const test = base.extend<{ root: string; start: (data?: string) => Promise<Session> }>({
  // biome-ignore lint/correctness/noEmptyPattern: playwright는 첫 인자를 구조 분해로만 받는다
  root: async ({}, use) => {
    const root = mkdtempSync(join(tmpdir(), 'snotion-clips-'))
    mkdirSync(join(root, 'data'))
    await use(root)
    rmSync(root, { recursive: true, force: true })
  },
  start: async ({ root }, use) => {
    const open: Session[] = []
    await use(async (data = 'data') => {
      const s = await launchApp(join(root, data))
      open.push(s)
      await s.page.waitForFunction(() => (window as { __snotionReady?: boolean }).__snotionReady)
      await guard(s.app)
      expect(await s.app.evaluate(({ clipboard }) => { try { clipboard.readText(); return 'read' } catch { return 'refused' } })).toBe('refused')
      await s.app.evaluate(() => { (globalThis as unknown as Held).__touched = [] })
      return s
    })
    for (const s of open) await s.app.close().catch(() => {})
    expect(open.flatMap((s) => s.errors)).toEqual([])
  }
})

export const state = (page: Page) => page.evaluate(() => window.snotion.clips.state())
export const count = (page: Page): Promise<number> => state(page).then((s) => s.count)
/** 숨은 알림 창. 없으면 null */
export const watching = (app: ElectronApplication): Promise<number> =>
  app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().filter((w) => w.webContents.getURL().includes('clips-watch')).length)
/**
 * 클립보드가 바뀌었다고 숨은 창에 알린다. 맥처럼, 앱이 형식을 들여다본 뒤일 때만 한 번 간다.
 * 알림을 받은 앱이 다시 들여다볼 틈을 두고 돌아온다
 */
export const announce = (app: ElectronApplication): Promise<void> => app.evaluate(async ({ BrowserWindow }) => {
  const w = BrowserWindow.getAllWindows().find((x) => x.webContents.getURL().includes('clips-watch'))
  if (!w || !(globalThis as unknown as Held).__snotionClips!.clipboard.notifies()) return
  await w.webContents.executeJavaScript("void dispatchEvent(new Event('clipboardchange'))")
  await new Promise((done) => setTimeout(done, 50))
})
/** 가짜 클립보드에 담고 알린다 */
export async function copy(app: ElectronApplication, data: object): Promise<void> {
  await app.evaluate((_e, d) => (globalThis as unknown as Held).__snotionClips!.clipboard.set(d), data)
  await announce(app)
}
export const calls = (app: ElectronApplication): Promise<string[]> => app.evaluate(() => (globalThis as unknown as Held).__snotionClips!.clipboard.calls)
export const key = (app: ElectronApplication): Promise<boolean> => app.evaluate(() => {
  const held = (globalThis as unknown as Held).__snotionOs.shortcuts
  return 'Control+Alt+B' in held || 'Command+Alt+B' in held
})
/** 알림 뒤의 기다림(0.3초)이 지나도록 */
export const settle = (page: Page): Promise<void> => page.waitForTimeout(700)
export async function openPanel({ app, page }: Session): Promise<Page> {
  const next = app.waitForEvent('window', (p) => p.url().includes('#clips/panel'))
  await page.evaluate(() => window.snotion.clips.open())
  const panel = await next
  await panel.getByRole('dialog', { name: '클립보드 모음' }).waitFor()
  return panel
}
export async function turnOn(s: Session): Promise<Page> {
  const panel = await openPanel(s)
  await panel.getByRole('button', { name: '켜기', exact: true }).click()
  await expect(panel.getByText('모으는 중')).toBeVisible()
  await expect.poll(() => watching(s.app)).toBe(1)
  return panel
}
export const shot = async (page: Page, name: string): Promise<void> => {
  if (!process.env['SNOTION_SHOTS']) return
  await page.waitForTimeout(500)
  await page.screenshot({ path: join(process.env['SNOTION_SHOTS'], `${name}.png`) })
}
/** 키를 누른 채로 있는 것처럼 되풀이해 누른다 */
export async function hold(page: Page, key: string, times = 6): Promise<void> {
  for (let i = 0; i < times; i++) await page.keyboard.down(key)
  await page.keyboard.up(key)
}
