/** AI 도구가 이미 있는 기록을 찾아 고친다: 처음에 묻기, 결과 파일, 알림에서 되돌리기, 설정 */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { type ElectronApplication, expect, type Page, test } from '@playwright/test'
import { launchApp } from './launch'

const SHOTS = process.env['SNOTION_SHOTS']
let root: string
let app: ElectronApplication
let page: Page
let errors: string[]
test.use({ actionTimeout: 8000 })
test.beforeEach(async () => {
  root = mkdtempSync(join(tmpdir(), 'snotion-ai-edit-'))
  ;({ app, page, errors } = await launchApp(join(root, 'data')))
  await page.waitForFunction(() => (window as { __snotionReady?: boolean }).__snotionReady)
})
test.afterEach(async () => {
  expect(errors).toEqual([])
  await app.close()
  rmSync(root, { recursive: true, force: true })
})
const shot = async (name: string): Promise<void> => { if (SHOTS) await page.screenshot({ path: join(SHOTS, `${name}.png`) }) }
/** AI 도구가 하듯이 파일을 만들어 앱으로 연다 */
const order = (name: string, text: string): Promise<unknown> => {
  const p = join(root, name)
  writeFileSync(p, text)
  return app.evaluate(({ app: a }, f) => a.emit('open-file', { preventDefault: () => {} }, f), p)
}
const result = (name: string): string => { try { return readFileSync(join(root, `${name}.result.txt`), 'utf8') } catch { return '' } }
const value = (text: string, key: string): string => new RegExp(`^${key}: (.*)$`, 'm').exec(text)?.[1] ?? ''
const make = (title: string, content: string): Promise<string> => page.evaluate((d) => window.snotion.entries.create(d).then((e) => e.id), { title, content, entryDate: '2026-04-13' })
const entry = (id: string): Promise<{ title: string; content: string }> => page.evaluate((x) => window.snotion.entries.get(x).then((e) => ({ title: e!.title, content: e!.content })), id)
const ask = () => page.getByRole('dialog', { name: 'AI 도구가 기록을 찾고 고치게 할까요?' })

test('처음에는 묻고, 허락하면 이어서 찾는다. 고친 것은 알림에서 되돌린다', async () => {
  const id = await make('점검 보고', '압력이 높았다.\n')
  const other = await make('다음 일', '[[점검 보고]]를 본다.\n')
  await order('find.md', '---\ndotmemo: find\ntitle: 점검\ndate: 2026-04-13\n---\n')
  await expect(ask()).toBeVisible()
  await shot('ai-edit-ask')
  expect(result('find.md')).toMatch(/^ERROR\n/)
  expect(result('find.md')).not.toContain('압력')
  await ask().getByRole('button', { name: '허락' }).click()
  await expect.poll(() => result('find.md')).toMatch(/^OK\n[\s\S]*압력이 높았다\./)
  await expect(page.getByText('AI 도구가 ‘점검 보고’ 기록을 읽었습니다.')).toBeVisible()
  const base = value(result('find.md'), 'base')
  await order('edit.md', `---\ndotmemo: edit\nid: ${id}\nbase: ${base}\nput: replace\ntitle: 4월 점검 보고\n---\n**압력이 높았다.**\n\n| 곳 | 값 |\n|---|---|\n| 1호기 | 8.2 |\n`)
  await expect(page.getByText('고쳤습니다: ‘4월 점검 보고’', { exact: false })).toBeVisible()
  await expect(page.locator('.ProseMirror table').first()).toContainText('1호기')
  await shot('ai-edit-done')
  expect((await entry(id)).title).toBe('4월 점검 보고')
  // 다른 기록의 링크도 새 제목을 따라간다
  await expect.poll(async () => (await entry(other)).content).toBe('[[4월 점검 보고]]를 본다.\n')
  await page.locator('div', { hasText: /^고쳤습니다: / }).getByRole('button', { name: '실행 취소' }).last().click()
  await expect.poll(() => entry(id)).toEqual({ title: '점검 보고', content: '압력이 높았다.\n' })
  await expect.poll(async () => (await entry(other)).content).toBe('[[점검 보고]]를 본다.\n')
})

test('허락하지 않으면 아무것도 넘기지 않고, 설정에서 켜고 끈다', async () => {
  const id = await make('점검 보고', '압력이 높았다.\n')
  await order('find.md', '---\ndotmemo: find\ntitle: 점검\n---\n')
  await ask().getByRole('button', { name: '취소' }).click()
  await expect(ask()).toHaveCount(0)
  expect(result('find.md')).toMatch(/^ERROR\n/)
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.webContents.send('snotion:event', 'command', { id: 'settings', arg: 'ai' }))
  const settings = page.getByRole('dialog', { name: '설정' })
  const sw = settings.getByRole('switch', { name: 'AI 도구가 있는 기록을 찾고 고치기' })
  await sw.scrollIntoViewIfNeeded()
  await expect(sw).not.toBeChecked()
  await sw.click()
  await expect(sw).toBeChecked()
  await shot('ai-edit-settings')
  await page.keyboard.press('Escape')
  await order('add.md', `---\ndotmemo: edit\nid: ${id}\nput: append\n---\n- [ ] 다시 재기 >2026-04-17\n`)
  await expect.poll(() => result('add.md')).toMatch(/^OK\n/)
  expect((await entry(id)).content).toMatch(/^압력이 높았다\.\n[\s\S]*- \[ \] 다시 재기 >2026-04-17\n$/)
})

test('편집하던 글은 먼저 저장하고, 그 글이 바뀌었으면 AI의 낡은 글로 덮지 않는다', async () => {
  await page.evaluate(() => window.snotion.settings.set('v5_ai_agent_edit', 'true'))
  const id = await make('점검 보고', '압력이 높았다.\n')
  await order('find.md', `---\ndotmemo: find\nid: ${id}\n---\n`)
  await expect.poll(() => result('find.md')).toMatch(/^OK\n/)
  const base = value(result('find.md'), 'base')
  await app.evaluate(({ BrowserWindow }, arg) => BrowserWindow.getAllWindows()[0]!.webContents.send('snotion:event', 'command', { id: 'open_entry', arg }), id)
  await page.locator('.ProseMirror p').first().click()
  await page.keyboard.press('End')
  await page.keyboard.type(' 온도도 높았다.')
  await order('edit.md', `---\ndotmemo: edit\nid: ${id}\nbase: ${base}\nput: replace\n---\nAI가 쓴 글\n`)
  await expect.poll(() => result('edit.md')).toMatch(/^ERROR\n/)
  expect((await entry(id)).content).toBe('압력이 높았다. 온도도 높았다.\n')
  await expect(page.locator('.ProseMirror').first()).toContainText('온도도 높았다.')
})
