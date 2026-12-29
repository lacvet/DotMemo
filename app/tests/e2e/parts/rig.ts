/** 부품 모음 화면을 묶어 여는 시험 도구 */
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { _electron, type ElectronApplication, type Page } from '@playwright/test'
import react from '@vitejs/plugin-react'
import { build } from 'vite'

interface View { theme?: string; motion?: string; width?: number; height?: number; query?: string }
export interface Parts { page: Page; errors: string[]; open: (view: string, o?: View) => Promise<void>; close: () => Promise<void> }
export async function openParts(): Promise<Parts> {
  const dir = mkdtempSync(join(tmpdir(), 'snotion-parts-'))
  await build({ configFile: false, root: import.meta.dirname, base: './', logLevel: 'error',
    plugins: [react()], build: { outDir: join(dir, 'page'), emptyOutDir: true } })
  const app: ElectronApplication = await _electron.launch({
    args: [
      ...(process.env['SNOTION_TEST_SCREEN'] ? ['-r', resolve(import.meta.dirname, '../screen.cjs')] : []),
      resolve(import.meta.dirname, 'main.cjs'), join(dir, 'page')
    ],
    env: { ...process.env, SNOTION_DATA_DIR: join(dir, 'data') } as Record<string, string>
  })
  const page = await app.firstWindow()
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  await page.waitForLoadState('domcontentloaded')
  const url = page.url().split('#')[0]!
  return {
    page, errors,
    open: async (view, { theme = 'light', motion = 'off', width = 1440, height = 900, query = '' } = {}) => {
      await app.evaluate(({ BrowserWindow }, [w, h]) => BrowserWindow.getAllWindows()[0]!.setContentSize(w!, h!), [width, height])
      await page.goto(`${url}${query}#${view}/${theme}/${motion}`)
      await page.reload()
      await page.locator('#root > *').first().waitFor({ timeout: 8000 })
        .catch((e: unknown) => { throw new Error(`부품 모음이 뜨지 않았습니다: ${errors.join(' / ') || e}`) })
      await page.evaluate(() => document.fonts.ready)
    },
    close: async () => {
      const timer = setTimeout(() => app.process().kill('SIGKILL'), 3000)
      await app.close().finally(() => clearTimeout(timer))
      rmSync(dir, { recursive: true, force: true })
    }
  }
}
