/** 기록 링크 미리 보기와 '/' 메뉴의 치는 글 */
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { launchApp } from './launch'

const BODY = '앞 글 [[출시 회의|회의록]] 과 [[없는 기록]] 뒤 글\n'
let dir: string
let app: ElectronApplication
let page: Page
let errors: string[]
let id: string
test.beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'snotion-preview-'))
  ;({ app, page, errors } = await launchApp(dir))
  page.setDefaultTimeout(5000)
  await page.getByRole('navigation', { name: '사이드바' }).waitFor()
  id = await page.evaluate(async (content) => {
    const { id: projectId } = await window.snotion.projects.create({ name: '출시', color: '#2563EB' })
    await window.snotion.entries.create({ title: '출시 회의', projectId, content: '## 논의\n\n인쇄를 먼저 맡긴다.\n\n- [x] 견적\n- [ ] 시안\n' })
    return (await window.snotion.entries.create({ title: '여는 기록', content })).id
  }, BODY)
  await page.getByRole('navigation', { name: '사이드바' }).getByRole('button', { name: /^모든 기록/ }).click()
  await page.locator(`main [data-entry-id="${id}"]`).click()
  await expect(page.locator('.ProseMirror .wiki')).toHaveCount(2)
})
test.afterEach(async () => {
  expect(errors).toEqual([])
  await app.close()
  rmSync(dir, { recursive: true, force: true })
})
const content = (): Promise<string> => page.evaluate((x) => window.snotion.entries.get(x).then((e) => e!.content), id)

test('링크에 마우스를 올리면 그 기록을 보여 주고, 본문은 그대로다', async () => {
  const link = page.locator('.ProseMirror .wiki', { hasText: '회의록' })
  const card = page.getByRole('group', { name: '출시 회의 미리 보기' })
  // 시험하는 동안 진짜 마우스가 창 위를 지나가면 카드가 닫힌다. 그때는 다시 올린다
  const peek = (then: () => Promise<void>): Promise<void> => expect(async () => {
    await page.mouse.move(2, 2)
    await link.hover()
    await then()
  }).toPass({ timeout: 20_000 })
  await peek(() => expect(card).toContainText('인쇄를 먼저 맡긴다.', { timeout: 2000 }))
  await expect(card).toContainText('할 일 2개 가운데 1개 끝냄')
  // 카드로 옮겨 가도 닫히지 않는다
  await peek(async () => {
    await card.hover({ timeout: 2000 })
    await page.waitForTimeout(400)
    await expect(card).toBeVisible({ timeout: 1 })
  })
  await page.keyboard.press('Escape')
  await expect(card).toHaveCount(0)
  // 스치고 지나가거나 없는 기록이면 뜨지 않는다
  await link.hover()
  await page.waitForTimeout(80)
  await page.locator('.ProseMirror .wiki', { hasText: '없는 기록' }).hover()
  await page.waitForTimeout(800)
  await expect(page.getByRole('group', { name: /미리 보기$/ })).toHaveCount(0)
  await peek(() => card.getByRole('button', { name: '출시 회의' }).click({ timeout: 2000 }))
  await expect(page.getByRole('tablist', { name: '열린 탭' }).getByRole('tab', { selected: true })).toHaveText('출시 회의')
  expect(await content()).toBe(BODY)
})

test("'/' 메뉴에 적힌 글을 치면 메뉴 없이 바로 바뀐다", async () => {
  await page.locator('.ProseMirror p').first().click()
  await page.keyboard.press('ControlOrMeta+End')
  await page.keyboard.press('Enter')
  await page.keyboard.type('/')
  const menu = page.getByRole('listbox', { name: '블록 넣기' })
  const keys = await menu.locator('[role="option"]:has(kbd)').evaluateAll((els) => els.map((e) => [e.children[1]!.textContent, e.querySelector('kbd')!.textContent] as const))
  const of = Object.fromEntries(keys)
  expect(Object.keys(of)).toEqual(expect.arrayContaining(['제목 1', '제목 2', '제목 3', '체크리스트', '글머리 목록', '번호 목록', '인용', '구분선', '코드 블록', '수식 (블록)', '굵게', '기울임', '인라인 코드', '기록 링크']))
  await page.keyboard.press('Escape')
  await page.keyboard.press('Backspace')
  const body = page.locator('.ProseMirror')
  for (const [name, sel] of [['제목 2', 'h2'], ['체크리스트', 'li[data-task]'], ['글머리 목록', 'ul li:not([data-task])'], ['번호 목록', 'ol li'], ['인용', 'blockquote']] as const) {
    await page.keyboard.type(`${of[name]} ${name}`)
    await expect(body.locator(sel).last(), name).toContainText(name)
    for (let i = 0; i < 3; i++) await page.keyboard.press('Enter')
  }
  await page.keyboard.type(of['구분선']!)
  await page.keyboard.press('Enter')
  await expect(body.locator('hr')).toHaveCount(1)
  for (const [name, sel] of [['굵게', 'strong'], ['기울임', 'em'], ['인라인 코드', ':not(pre) > code']] as const) {
    await page.keyboard.type(`${of[name]} `)
    await expect(body.locator(sel), name).toHaveText('글')
  }
})
