/** 가져오기 창에 파일과 폴더를 끌어 놓는다 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { createLegacyData } from '../legacy-fixture'
import { launchApp } from './launch'

let root: string
let app: ElectronApplication
let page: Page
let errors: string[]
test.beforeEach(async () => {
  root = mkdtempSync(join(tmpdir(), 'snotion-drop-'))
  mkdirSync(join(root, 'data'))
  ;({ app, page, errors } = await launchApp(join(root, 'data')))
  page.setDefaultTimeout(8000)
  await page.waitForFunction(() => (window as { __snotionReady?: boolean }).__snotionReady)
  const w = await app.browserWindow(page)
  await w.evaluate((x) => x.webContents.send('snotion:event', 'command', { id: 'import_md' }))
})
test.afterEach(async () => {
  expect(errors).toEqual([])
  await app.close()
  rmSync(root, { recursive: true, force: true })
})
/** 탐색기에서 끌어 온 것과 같은 이벤트. 화면에서 만든 File에는 경로가 없어 CDP로 보낸다 */
async function drop(files: string[], end: 'drop' | 'dragCancel' = 'drop'): Promise<void> {
  const box = (await page.getByRole('dialog', { name: '가져오기' }).boundingBox())!
  const cdp = await page.context().newCDPSession(page)
  for (const type of ['dragEnter', 'dragOver', end] as const) {
    await cdp.send('Input.dispatchDragEvent', { type, x: box.x + box.width / 2, y: box.y + box.height / 2, data: { items: [], files, dragOperationsMask: 1 } })
  }
}

test('문서를 놓으면 문서로, 폴더를 놓으면 DotMemo 데이터로 살펴본다', async () => {
  const files = ['회의 메모.md', '수량.csv', '그림.png'].map((n) => join(root, n))
  writeFileSync(files[0]!, '# 회의 메모\n\n상자를 다시 센다.\n')
  writeFileSync(files[1]!, '품목,수량\n상자,3\n')
  writeFileSync(files[2]!, 'x')
  const legacy = join(root, 'legacy')
  mkdirSync(legacy)
  createLegacyData(legacy)
  const d = page.getByRole('dialog', { name: '가져오기' })

  await drop([legacy])
  await expect(d.getByRole('radio', { name: '합치기' })).toBeChecked()
  await drop(files, 'dragCancel')
  await expect(d.getByRole('radio', { name: '합치기' })).toBeChecked()

  await drop(files)
  await expect(d.getByRole('radio', { name: '문서 파일' })).toBeChecked()
  await expect(d.getByRole('button', { name: /파일 2개를 골랐습니다/ })).toContainText('회의 메모.md, 수량.csv')
  await expect(d).toContainText('가져올 수 없는 파일 1개는 뺐습니다.')
  await d.getByRole('button', { name: '가져오기', exact: true }).click()
  await expect(page.getByRole('dialog', { name: '가져왔습니다' })).toBeVisible()
  await expect.poll(() => page.evaluate(() => window.snotion.entries.findByTitle('회의 메모').then((e) => e && window.snotion.entries.get(e.id)).then((e) => e?.content))).toContain('상자를 다시 센다.')
})
