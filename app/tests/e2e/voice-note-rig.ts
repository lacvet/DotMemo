/** 기록 화면에서 녹음하는 시험의 준비 */
import { expect, type Locator } from '@playwright/test'
import { app, page } from './voice-rig'

/** 앱의 명령을 부른다 */
export const command = (id: string, arg?: string): Promise<void> =>
  app.evaluate(({ BrowserWindow }, x) => {
    BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes('index.html'))!.webContents.send('snotion:event', 'command', x)
  }, { id, arg })
/** 기록을 열고 본문이 뜰 때까지 */
export async function show(id: string): Promise<void> {
  await command('open_entry', id)
  await expect(body()).toBeVisible()
}
export const body = (): Locator => page.locator('[data-body] [contenteditable="true"]')
/** 녹음하는 띠 */
export const strip = (): Locator => page.getByRole('region', { name: '회의 녹음', exact: true })
/** 듣는 띠 */
export const listen = (): Locator => page.getByRole('region', { name: '회의 녹음 듣기' })
/** 여백의 시각 */
export const times = (): Locator => page.getByRole('group', { name: '줄을 적은 시각' }).getByRole('button')
export const content = (id: string): Promise<string> => page.evaluate((x) => window.snotion.entries.get(x).then((e) => e!.content), id)
/** 이 글이 있는 줄의 끝에서 새 줄을 만든다 */
export async function newLine(after: string): Promise<void> {
  await body().getByText(after, { exact: true }).click()
  await page.keyboard.press('Enter')
}
