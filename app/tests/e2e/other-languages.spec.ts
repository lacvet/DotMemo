/** 한국어로만 되던 것이 다른 언어의 화면에서도 되는지: 말로 적는 날짜와 공휴일의 나라 */
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { addDays, localDate } from '../../src/shared/text'
import { launchApp } from './launch'

let dir: string
let app: ElectronApplication
let page: Page
let errors: string[]
test.use({ actionTimeout: 5000 })
test.beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'snotion-languages-'))
  ;({ app, page, errors } = await launchApp(dir))
  await page.getByRole('navigation', { name: '사이드바' }).waitFor()
})
test.afterEach(async () => {
  expect(errors).toEqual([])
  await app.close()
  rmSync(dir, { recursive: true, force: true })
})
/** 첫 실행 안내 대신 오늘 화면이 나오게 기록을 하나 두고 언어를 바꾼다 */
async function todayIn(v: string): Promise<void> {
  await page.evaluate((d) => window.snotion.entries.create({ title: d, entryDate: d }), localDate())
  await page.evaluate((x) => window.snotion.settings.set('v5_language', x), v)
  await expect(page.locator('html')).toHaveAttribute('lang', v)
}
const dues = (): Promise<[string, string | null][]> => page.evaluate(() => window.snotion.tasks.list().then((l) => l.map((t) => [t.text, t.dueDate] as [string, string | null])))

test('영어로 적은 할 일의 날짜와 시각이 기한이 된다', async () => {
  await todayIn('en')
  const box = page.getByRole('combobox', { name: 'Add task' }).first()
  await box.fill('Call the supplier tomorrow at 2pm')
  await box.press('Enter')
  await expect.poll(dues).toContainEqual(['Call the supplier 14:00', addDays(localDate(), 1)])
})
test('일본어로 띄지 않고 적어도 알아듣는다', async () => {
  await todayIn('ja')
  const box = page.getByRole('combobox', { name: 'タスクを追加' }).first()
  await box.fill('明日14時に業者へ電話')
  await box.press('Enter')
  await expect.poll(dues).toContainEqual(['業者へ電話 14:00', addDays(localDate(), 1)])
})
test('공휴일의 나라를 바꾸면 달력의 공휴일이 바뀐다', async () => {
  const year = localDate().slice(0, 4)
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.webContents.send('snotion:event', 'command', { id: 'settings', arg: 'general/daysoff' }))
  const settings = page.getByRole('dialog', { name: '설정' })
  const day = (d: string) => settings.locator(`[data-date="${year}-${d}"]`)
  await expect(day('10-09')).toHaveAttribute('data-off', 'holiday')
  await settings.getByRole('button', { name: '공휴일의 나라' }).click()
  await page.locator('[role^="menuitem"]', { hasText: '일본' }).click()
  await expect(day('10-09')).not.toHaveAttribute('data-off', 'holiday')
  await expect(day('11-03')).toHaveAttribute('data-off', 'holiday')
  await expect(day('11-03')).toHaveAccessibleName(/문화의 날/)
  await page.screenshot({ path: 'test-results/holiday-country.png' })
})
