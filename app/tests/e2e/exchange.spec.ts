/** 다른 앱의 자료를 가져오고, 다른 앱의 모양으로 내보내는 화면. 글은 지어낸 것이다 */
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { launchApp } from './launch'

const SHOTS = process.env['SNOTION_SHOTS']
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')
let root: string
let app: ElectronApplication
let page: Page
let errors: string[]
test.use({ actionTimeout: 8000 })
test.beforeEach(async () => {
  root = mkdtempSync(join(tmpdir(), 'snotion-exchange-'))
  mkdirSync(join(root, 'data'))
  ;({ app, page, errors } = await launchApp(join(root, 'data')))
  await page.waitForFunction(() => (window as { __snotionReady?: boolean }).__snotionReady)
})
test.afterEach(async () => {
  expect(errors).toEqual([])
  await app.close()
  rmSync(root, { recursive: true, force: true })
})
const shot = async (name: string): Promise<void> => {
  if (!SHOTS) return
  mkdirSync(SHOTS, { recursive: true })
  await page.waitForTimeout(300)
  await page.screenshot({ path: join(SHOTS, `${name}.png`) })
}
const command = (id: string): Promise<void> => app.evaluate(({ BrowserWindow }, c) => BrowserWindow.getAllWindows()[0]!.webContents.send('snotion:event', 'command', { id: c }), id)
const pick = (path: string): Promise<void> => app.evaluate(({ dialog }, p) => {
  dialog.showOpenDialog = (async () => ({ canceled: false, filePaths: [p] })) as never
}, path)
function vault(): string {
  const at = join(root, '업무 보관함')
  for (const d of ['.obsidian', '설비', '첨부']) mkdirSync(join(at, d), { recursive: true })
  writeFileSync(join(at, '설비/점검.md'), '---\ntags: [점검]\ndate: 2026-04-13\n---\n![[사진.png]]\n\n[[부품]]을 본다\n\n- [ ] 도면 받기 📅 2026-04-20\n')
  writeFileSync(join(at, '설비/부품.md'), '압력 게이지\n')
  writeFileSync(join(at, '첨부/사진.png'), PNG)
  return at
}
const call = <T>(fn: string, ...args: unknown[]): Promise<T> => page.evaluate(({ f, a }) => {
  const [group, name] = f.split('.') as [string, string]
  return (window as unknown as { snotion: Record<string, Record<string, (...x: unknown[]) => unknown>> }).snotion[group]![name]!(...a)
}, { f: fn, a: args }) as Promise<T>

test('Obsidian 보관함을 골라 가져오고, 한꺼번에 휴지통으로 보낸다', async () => {
  await pick(vault())
  await command('import_md')
  const box = page.getByRole('dialog', { name: '가져오기' })
  await box.getByRole('radio', { name: '다른 앱' }).click()
  await expect(box.getByRole('radio', { name: '다른 앱' })).toBeChecked()
  await shot('import-1')
  await box.getByRole('button', { name: /폴더 고르기/ }).click()
  await expect(box.getByText('Obsidian', { exact: true })).toBeVisible()
  await expect(box.getByText(/맨 위 폴더나 노트북의 이름으로 프로젝트를 찾고.*설비/)).toBeVisible()
  await shot('import-2')
  await box.getByRole('button', { name: '가져오기', exact: true }).click()
  const done = page.getByRole('dialog', { name: '가져왔습니다' })
  await expect(done).toBeVisible()
  await shot('import-3')
  const list = await call<{ title: string; projectName?: string }[]>('entries.list', {})
  expect(list.map((e) => e.title)).toEqual(expect.arrayContaining(['점검', '부품']))
  await done.getByRole('button', { name: '가져온 기록 모두 휴지통으로' }).click()
  await expect(page.getByText('가져온 기록 2개를 휴지통으로 옮겼습니다.')).toBeVisible()
  expect((await call<{ title: string }[]>('entries.list', {})).map((e) => e.title)).not.toContain('점검')
})

test('모든 기록을 Obsidian 모양의 폴더로 내보낸다. 키보드로 고른다', async () => {
  await call('entries.create', { title: '회의', content: '[[부품]]\n\n- [ ] 도면 받기 >2026-04-20\n', entryDate: '2026-04-13' })
  await call('entries.create', { title: '부품', content: '게이지\n', entryDate: '2026-04-13' })
  const out = join(root, '내보낸 곳')
  mkdirSync(out)
  await pick(out)
  await command('export')
  const box = page.getByRole('dialog', { name: '내보내기' })
  const kinds = box.getByRole('radiogroup', { name: '형식' })
  await kinds.getByRole('radio', { name: 'Markdown' }).focus()
  await page.keyboard.press('ArrowLeft')
  await expect(kinds.getByRole('radio', { name: '다른 앱' })).toBeChecked()
  await expect(box.getByText(/보관함 고르기에서/)).toBeVisible()
  await expect(box.getByText('파일 하나로 합치기')).toHaveCount(0)
  await shot('export-1')
  await box.getByRole('button', { name: '내보내기…' }).click()
  await expect(box).toHaveCount(0)
  const [made] = readdirSync(out)
  expect(readFileSync(join(out, made!, '회의.md'), 'utf8')).toContain('[[부품]]\n\n- [ ] 도면 받기 📅 2026-04-20\n')
})
