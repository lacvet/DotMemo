import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { type ElectronApplication, expect, type Locator, type Page, test } from '@playwright/test'
import { launchApp } from './launch'

let app: ElectronApplication
let page: Page
let dir: string
let errors: string[]
let id: string
const shots = process.env['SNOTION_SHOTS']
const look = async (name: string): Promise<void> => { if (shots) await page.screenshot({ path: join(shots, `${name}.png`) }) }
const BODY = `# 점검 순서\n\n첫 문단입니다\n\n- 하나\n- 둘\n\n> 옮긴 말\n\n${Array.from({ length: 60 }, (_, i) => `줄 ${i + 1}`).join('\n\n')}\n\n마지막 문단\n`
const prose = (): Locator => page.locator('[data-body] .ProseMirror')
const saved = (): Promise<string> => page.evaluate((x) => window.snotion.entries.get(x).then((e) => e!.content), id)
const size = (what: Locator): Promise<number> => what.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))
const zoom = (): Promise<string> => page.evaluate(() => window.snotion.settings.all().then((s) => s['v5_body_zoom'] ?? '100'))
const openNote = async (): Promise<void> => {
  await page.getByRole('navigation', { name: '사이드바' }).getByRole('button', { name: '모든 기록', exact: true }).click()
  await page.getByRole('button', { name: /설비 점검/ }).first().click()
  await expect(prose()).toContainText('첫 문단입니다')
}
test.use({ actionTimeout: 4000 })
test.setTimeout(20_000)
test.beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'snotion-format-'))
  ;({ app, page, errors } = await launchApp(dir))
  id = await page.evaluate((content) => window.snotion.entries.create({ title: '설비 점검', content, entryDate: '2026-12-28' }).then((e) => e.id), BODY)
  await openNote()
})
test.afterEach(async () => {
  expect(errors).toEqual([])
  await app.close()
  rmSync(dir, { recursive: true, force: true })
})
const wheel = async (y: number, key: 'Control' | 'Meta' | null = 'Control'): Promise<void> => {
  if (key) await page.keyboard.down(key)
  await page.mouse.wheel(0, y)
  if (key) await page.keyboard.up(key)
}

test('Ctrl을 누른 채 휠을 굴리면 본문과 제목이 함께 커지고, 다시 켜도 남고, 한 번에 되돌린다', async () => {
  const [p, h] = [prose().locator('p').first(), prose().locator('h1')]
  await p.hover()
  const [was, head] = [await size(p), await size(h)]
  const side = await size(page.getByRole('navigation', { name: '사이드바' }))
  await wheel(-100)
  await expect(page.getByText('본문 110%')).toBeVisible()
  await wheel(-100)
  await wheel(-100, 'Meta')
  await expect(page.getByText('본문 130%')).toBeVisible()
  expect(await size(p)).toBeCloseTo(was * 1.3, 1)
  expect(await size(h)).toBeCloseTo(head * 1.3, 1)
  // 다른 화면의 글자는 그대로다
  expect(await size(page.getByRole('navigation', { name: '사이드바' }))).toBe(side)
  await look('zoom-130')
  await expect.poll(zoom).toBe('130')
  await app.close()
  ;({ app, page, errors } = await launchApp(dir))
  await openNote()
  const again = prose().locator('p').first()
  expect(await size(again)).toBeCloseTo(was * 1.3, 1)
  await again.hover()
  await wheel(100)
  await page.getByRole('button', { name: '원래 크기로' }).click()
  await expect.poll(() => size(again)).toBe(was)
  expect(await saved()).toBe(BODY)
})
test('그냥 굴리면 화면만 움직이고, 움직이던 중에 키를 눌러도 크기는 그대로다', async () => {
  const p = prose().locator('p').first()
  const was = await size(p)
  await p.hover()
  await wheel(300, null)
  await page.keyboard.down('Control')
  await page.mouse.wheel(0, 100)
  await page.keyboard.up('Control')
  await page.waitForTimeout(700)
  expect(await size(p)).toBe(was)
  expect(await zoom()).toBe('100')
})
test('가리킨 줄은 확대해도 제자리에 있다', async () => {
  const line = prose().getByText('줄 30', { exact: true })
  await line.scrollIntoViewIfNeeded()
  await line.hover()
  const top = (await line.boundingBox())!.y
  await page.waitForTimeout(200)
  for (let i = 0; i < 5; i++) await wheel(-100)
  await expect(page.getByText('본문 150%')).toBeVisible()
  expect(Math.abs((await line.boundingBox())!.y - top)).toBeLessThan(16)
})
test('여러 줄을 골라 종류, 굵기, 크기를 한 번에 바꾸고 한 번에 되돌린다', async () => {
  const bar = page.getByRole('toolbar', { name: '서식' })
  const from = (await prose().getByText('첫 문단입니다').boundingBox())!
  const to = (await prose().getByText('옮긴 말').boundingBox())!
  await page.mouse.move(from.x + 1, from.y + from.height / 2)
  await page.mouse.down()
  await page.mouse.move(to.x + 200, to.y + to.height / 2, { steps: 8 })
  await page.mouse.up()
  await expect(bar.getByRole('button', { name: '블록 종류' })).toHaveText('여러 종류')
  await look('mixed-bar')
  await bar.getByRole('button', { name: '블록 종류' }).click()
  await page.getByRole('menuitemcheckbox', { name: '체크리스트' }).or(page.getByRole('menuitem', { name: '체크리스트' })).click()
  await expect.poll(saved).toContain('- [ ] 첫 문단입니다\n- [ ] 하나\n- [ ] 둘\n- [ ] 옮긴 말\n')
  await expect(bar.getByRole('button', { name: '블록 종류' })).toHaveText('체크리스트')
  await bar.getByRole('button', { name: '굵게' }).click()
  await expect.poll(saved).toContain('- [ ] **첫 문단입니다**\n- [ ] **하나**\n- [ ] **둘**\n- [ ] **옮긴 말**\n')
  const p = prose().getByText('첫 문단입니다')
  const was = await size(p)
  await bar.getByRole('button', { name: '글자 크기' }).click()
  await look('size-menu')
  await page.getByRole('menuitemcheckbox', { name: '150%' }).or(page.getByRole('menuitem', { name: '150%' })).click()
  await expect.poll(() => size(prose().getByText('첫 문단입니다'))).toBeCloseTo(was * 1.5, 1)
  await expect(bar.getByRole('button', { name: '글자 크기' })).toHaveText('150%')
  await look('sized')
  await prose().press('ControlOrMeta+z')
  await prose().press('ControlOrMeta+z')
  await prose().press('ControlOrMeta+z')
  await expect.poll(saved).toBe(BODY)
})
test('모두 고르면 막대가 뜨고 문서 전체가 바뀐다', async () => {
  await prose().getByText('첫 문단입니다').click()
  await page.keyboard.press('ControlOrMeta+a')
  const bar = page.getByRole('toolbar', { name: '서식' })
  await expect(bar).toBeVisible()
  await bar.getByRole('button', { name: '굵게' }).click()
  await expect.poll(saved).toContain('**마지막 문단**')
  expect(await saved()).toContain('# **점검 순서**')
})
test('원문 편집과 편집을 막은 기록에서도 확대된다', async () => {
  await prose().getByText('첫 문단입니다').click()
  await page.keyboard.press('ControlOrMeta+Alt+e')
  const source = page.locator('.cm-content')
  await expect(source).toBeVisible()
  const was = await size(source)
  await source.hover()
  await wheel(-100)
  await wheel(-100)
  await expect(page.getByText('본문 120%')).toBeVisible()
  expect(await size(source)).toBeCloseTo(was * 1.2, 1)
  await expect.poll(zoom).toBe('120')
  await page.keyboard.press('ControlOrMeta+Alt+e')
  await page.evaluate((x) => window.snotion.entries.update(x, { isLocked: true }), id)
  await expect(prose()).toHaveAttribute('contenteditable', 'false')
  const p = prose().locator('p').first()
  const now = await size(p)
  await p.hover()
  await wheel(100)
  await expect.poll(() => size(p)).toBeCloseTo((now * 11) / 12, 1)
})
test('좁은 어두운 창에서 키보드만으로 여러 줄의 크기를 바꾼다', async () => {
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.setContentSize(720, 640))
  await page.evaluate(() => window.snotion.settings.set('theme', 'Dark'))
  await expect(page.locator('[data-theme=dark]').first()).toBeAttached()
  await prose().getByText('첫 문단입니다').click()
  await page.keyboard.press('Home')
  for (let i = 0; i < 3; i++) await page.keyboard.press('Shift+ArrowDown')
  const bar = page.getByRole('toolbar', { name: '서식' })
  await expect(bar).toBeVisible()
  const box = (await bar.boundingBox())!
  expect(box.x).toBeGreaterThanOrEqual(0)
  expect(box.x + box.width).toBeLessThanOrEqual(720)
  // 막대로 들어갔다가 돌아와도 고른 것이 그대로다
  await page.keyboard.press('Alt+F10')
  await expect(bar.getByRole('button', { name: '블록 종류' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(prose()).toBeFocused()
  await page.keyboard.press('Alt+F10')
  const sizes = bar.getByRole('button', { name: '글자 크기' })
  for (let i = 0; i < 8; i++) await page.keyboard.press('ArrowRight')
  await expect(sizes).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('menuitemcheckbox', { name: '200%' }).or(page.getByRole('menuitem', { name: '200%' }))).toBeVisible()
  await look('narrow-dark-menu')
  // 메뉴만 닫으면 막대에 남는다
  await page.keyboard.press('Escape')
  await expect(sizes).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('menu')).toBeVisible()
  await page.keyboard.press('End')
  await expect(page.getByRole('menuitemcheckbox', { name: '200%' }).or(page.getByRole('menuitem', { name: '200%' }))).toBeFocused()
  await page.keyboard.press('Enter')
  await expect.poll(saved).toContain('<span style="font-size:2em">첫 문단입니다</span>')
  expect(await saved()).toContain('- <span style="font-size:2em">하나</span>')
  await look('narrow-dark')
})
