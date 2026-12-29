/** AI가 넣는 글을 있는 것에 맞춘다: 제목, 프로젝트, 태그, 연관된 기록, 말투. 직접 쓴 기록의 태그 추천도 본다 */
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
  root = mkdtempSync(join(tmpdir(), 'snotion-ai-fit-'))
  process.env['SNOTION_AGENT_HOME'] = join(root, 'home')
  ;({ app, page, errors } = await launchApp(join(root, 'data')))
  await page.waitForFunction(() => (window as { __snotionReady?: boolean }).__snotionReady)
  await page.evaluate(async () => {
    const s = window.snotion
    const projectId = (await s.projects.create({ name: '2공장 설비' })).id
    await s.entries.create({ title: '2호기 압력 초과 원인', content: '밸브가 낡았다.\n', projectId, tags: ['점검', '압력'] })
    for (const [title, tag] of [['식당 메뉴', '생활'], ['주간 계획', '계획'], ['사내 교육', '교육']] as const) await s.entries.create({ title, content: '', tags: [tag] })
  })
})
test.afterEach(async () => {
  expect(errors).toEqual([])
  await app.close()
  delete process.env['SNOTION_AGENT_HOME']
  rmSync(root, { recursive: true, force: true })
})
const shot = async (name: string): Promise<void> => { if (SHOTS) await page.screenshot({ path: join(SHOTS, `${name}.png`) }) }
const order = (name: string, text: string): Promise<unknown> => {
  const p = join(root, name)
  writeFileSync(p, text)
  return app.evaluate(({ app: a }, f) => a.emit('open-file', { preventDefault: () => {} }, f), p)
}
const result = (name: string): string => { try { return readFileSync(join(root, `${name}.result.txt`), 'utf8') } catch { return '' } }
const settings = async () => {
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.webContents.send('snotion:event', 'command', { id: 'settings', arg: 'ai' }))
  return page.getByRole('dialog', { name: '설정' })
}

test('AI가 조금 다르게 적어도 있는 프로젝트와 태그에 넣고, 연관된 기록을 잇는다. 알림에서 모두 되돌린다', async () => {
  // 머리글 앞에 빈 줄이 있고 파일 이름이 날짜다. 전에는 제목이 2026-12-29가 되고 프로젝트가 하나 더 생겼다
  await order('2026-12-29.md', '\n---\ndotmemo: note\ntitle: 2호기 압력 다시 잼\nproject: 2공장설비\n---\n점검하고 압력을 다시 쟀다. 압력은 정상이다. 압력계도 바꿨다.\n')
  await expect(page.getByText('넣었습니다: 기록 ‘2호기 압력 다시 잼’', { exact: false })).toBeVisible()
  await expect(page.getByText('연관된 기록 1건을 끝에 이었습니다.', { exact: false })).toBeVisible()
  await expect(page.locator('.ProseMirror').first()).toContainText('이어진 기록: 2호기 압력 초과 원인')
  await shot('ai-fit-note')
  const got = await page.evaluate(async () => {
    const s = window.snotion
    const e = (await s.entries.list({})).find((x) => x.title === '2호기 압력 다시 잼')!
    return { projects: (await s.projects.list()).map((p) => p.name), mine: (await s.projects.list()).find((p) => p.id === e.projectId)?.name, tags: e.tags.map((t) => t.name).sort() }
  })
  expect(got).toEqual({ projects: ['2공장 설비'], mine: '2공장 설비', tags: ['압력'] })
  await page.locator('div', { hasText: /^넣었습니다: / }).getByRole('button', { name: '실행 취소' }).last().click()
  await expect.poll(() => page.evaluate(() => window.snotion.entries.list({}).then((l) => l.length))).toBe(4)
})

test('없는 프로젝트는 만들지 않고 AI에게 알린다', async () => {
  await page.evaluate(() => window.snotion.settings.set('v5_ai_agent_edit', 'true'))
  await order('a.md', '---\ndotmemo: note\ntitle: 물류 회의\nproject: 물류\n---\n글\n')
  await expect.poll(() => result('a.md')).toContain('있는 프로젝트: 2공장 설비')
  expect(await page.evaluate(() => window.snotion.projects.list().then((l) => l.length))).toBe(1)
})

test('설정에서 말투를 고르면 넣어 둔 안내도 바뀌고, 다른 말투로 쓴 글을 AI에게 알린다', async () => {
  await page.evaluate(() => window.snotion.agentGuide.install('claude'))
  const skill = (): string => readFileSync(join(root, 'home/.claude/skills/dotmemo/SKILL.md'), 'utf8')
  expect(skill()).not.toContain('**합니다체**')
  const dialog = await settings()
  const tone = dialog.getByRole('button', { name: /^AI가 쓰는 말투/ })
  await tone.scrollIntoViewIfNeeded()
  await tone.click()
  await page.getByRole('menuitem', { name: '합니다체' }).or(page.getByRole('menuitemcheckbox', { name: '합니다체' })).or(page.getByRole('menuitemradio', { name: '합니다체' })).click()
  await expect(dialog.locator('[data-tone-sample]')).toHaveText('2호기를 점검했습니다. 압력이 기준을 넘어 다시 재야 합니다.')
  await expect.poll(skill).toContain('**합니다체**')
  await expect(page.getByText('Claude Code의 안내에도 이 말투를 적었습니다.', { exact: false })).toBeVisible()
  await shot('ai-fit-tone')
  await page.setViewportSize({ width: 720, height: 700 })
  await page.emulateMedia({ colorScheme: 'dark' })
  await shot('ai-fit-tone-dark-720')
  await page.keyboard.press('Escape')
  await order('b.md', '---\ndotmemo: note\ntitle: 압력 보고\n---\n압력을 쟀습니다. 값이 높다.\n')
  await expect.poll(() => result('b.md')).toContain('고른 말투와 다른 문장이 1개 있습니다: “값이 높다.”')
})

test('직접 쓴 기록에서도 태그 창이 이 글에 맞는 태그를 먼저 보인다', async () => {
  const id = await page.evaluate(() => window.snotion.entries.create({ title: '3호기 압력 점검', content: '압력이 낮다.\n' }).then((e) => e.id))
  await app.evaluate(({ BrowserWindow }, arg) => BrowserWindow.getAllWindows()[0]!.webContents.send('snotion:event', 'command', { id: 'open_entry', arg }), id)
  await page.getByRole('button', { name: '태그 추가' }).click()
  const options = page.getByRole('listbox', { name: '태그 추천' }).getByRole('option')
  await expect(options.first()).toContainText('이 글에 맞음')
  expect((await options.allTextContents()).filter((t) => t.includes('이 글에 맞음')).map((t) => t.replace('이 글에 맞음', '')).sort()).toEqual(['압력', '점검'])
  await shot('ai-fit-tags')
  await options.first().click()
  await expect.poll(() => page.evaluate((x) => window.snotion.entries.get(x).then((e) => e!.tags.length), id)).toBe(1)
})
