/** 검색, 할 일, 정한 것, 백링크에서 찾은 자리로 바로 가기 */
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Locator, type Page } from '@playwright/test'
import type { SNotionBridge } from '../../src/shared/api'
import { localDate } from '../../src/shared/text'
import { launchApp } from './launch'

declare const window: Window & { snotion: SNotionBridge }
const today = localDate()
let dir: string
let app: ElectronApplication
let page: Page
let errors: string[]
test.beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'snotion-jump-'))
  ;({ app, page, errors } = await launchApp(dir))
  page.setDefaultTimeout(5000)
  await page.getByRole('navigation', { name: '사이드바' }).waitFor()
})
test.afterEach(async () => {
  expect(errors).toEqual([])
  await app.close()
  rmSync(dir, { recursive: true, force: true })
})

const add = (title: string, content: string): Promise<string> => page.evaluate((d) => window.snotion.entries.create(d).then((e) => e.id), { title, content, entryDate: today })
const read = (id: string): Promise<unknown> => page.evaluate((x) => window.snotion.entries.get(x).then((e) => [e?.content, e?.updatedAt]), id)
const nav = (label: string): Promise<void> => page.getByRole('navigation', { name: '사이드바' }).getByRole('button', { name: new RegExp(`^${label}( \\d+)?$`) }).first().click()
const search = async (text: string, key = 'Enter'): Promise<void> => {
  await page.keyboard.press('ControlOrMeta+Shift+f')
  await page.getByRole('dialog').getByRole('combobox').fill(text)
  await expect(page.getByRole('dialog').getByRole('option').first()).toContainText('긴 회의록')
  await page.keyboard.press(key)
}
const find = (): Locator => page.getByRole('search', { name: '기록 내 검색' })
/** 잠깐 칠한 자리의 글 */
const lit = (): Promise<string> => page.evaluate(() => document.getAnimations().filter((a) => a.id === 'spot').map((a) => ((a.effect as KeyframeEffect).target as HTMLElement).innerText.trim()).join('|'))
const scrollTop = (): Promise<number> => page.locator('[data-body]').evaluate((el) => { for (let p = el.parentElement; p; p = p.parentElement) if (/auto|scroll/.test(getComputedStyle(p).overflowY)) return p.scrollTop; return -1 })
const long = [...Array.from({ length: 300 }, (_, i) => (i % 3 ? `${i}번째 줄에 적은 내용이다.` : '')), '- 앞 항목', ...Array.from({ length: 60 }, (_, i) => `- [ ] 할 일 ${i}`), `- [ ] 견적 받기 >2020-01-01`, `- [ ] 견적 받기 >${today}`, `- [ ] 견적 받기 >${today}`, '', '맨 끝의 파란고래 이야기', '', '파란고래가 또 나온다', '', '> [!SUCCESS] 결정: 초록거북으로 한다', '> 값이 싸다'].join('\n')

test('찾기 하나로 본문에 있는 말까지 찾아 그 자리로 간다', async () => {
  await add('긴 회의록', long)
  await add('파란고래 관찰', '제목에만 있는 말')
  const count = (): Promise<number> => page.evaluate(() => window.snotion.entries.counts().then((c) => c.all))
  const before = await count()
  const box = page.getByRole('dialog').getByRole('combobox')
  // 제목에 없는 말: 결과를 기다리지 않고 바로 누른 Enter도 새 기록을 만들지 않는다
  await page.keyboard.press('ControlOrMeta+O')
  await expect(box).toBeFocused()
  await page.keyboard.insertText('견적 받기')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.locator('.foundNow')).toBeInViewport()
  await expect(find().getByLabel('찾기', { exact: true })).toHaveValue('견적 받기')
  await page.keyboard.press('Escape')
  expect(await count()).toBe(before)

  // 제목이 맞는 기록이 먼저고, 본문은 그다음 묶음에 문장과 함께 보인다. 늦게 온 결과가 고른 줄을 바꾸지 않는다
  await nav('오늘')
  await page.keyboard.press('ControlOrMeta+O')
  await box.fill('파란고래')
  const option = page.getByRole('option')
  await expect(option.first()).toContainText('파란고래 관찰')
  await page.keyboard.press('ArrowDown')
  const picked = page.locator('[role="option"][aria-selected="true"]')
  await expect(option.filter({ hasText: '긴 회의록' })).toContainText('맨 끝의 파란고래 이야기')
  await expect(picked).toHaveText('모든 결과 보기')
  // 한글을 조합하는 중의 Enter는 아무것도 열지 않는다
  await box.evaluate((el) => el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true, cancelable: true })))
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog').getByRole('button', { name: '보관 포함' })).toBeVisible()
  await page.keyboard.press('Escape')
})

test('검색 결과는 첫 일치로 가고 찾기 막대로 이어 찾는다', async () => {
  const id = await add('긴 회의록', long)
  const before = await read(id)
  await search('파란고래')
  await expect(find().getByLabel('찾기', { exact: true })).toHaveValue('파란고래')
  await expect(find().getByRole('status')).toHaveText('1 / 2')
  await expect(page.locator('.foundNow')).toBeInViewport()
  await page.keyboard.press('Enter')
  await expect(find().getByRole('status')).toHaveText('2 / 2')
  await page.keyboard.press('Escape')
  await expect(find()).toHaveCount(0)

  // 같은 기록이 열려 있어도, 다른 자리를 보고 있어도 다시 간다
  await page.locator('[data-body]').hover()
  await page.mouse.wheel(0, -50_000)
  await expect.poll(scrollTop).toBe(0)
  await search('파란고래')
  await expect(find().getByRole('status')).toHaveText('1 / 2')
  await expect(page.locator('.foundNow')).toBeInViewport()
  await page.keyboard.press('Escape')

  // 새 탭으로 열어도 간다. 예전 스크롤 자리는 되살리지 않는다
  await nav('오늘')
  await search('파란고래', 'ControlOrMeta+Enter')
  await page.getByRole('tab', { name: '긴 회의록' }).last().click()
  await expect(page.locator('.foundNow')).toBeInViewport()
  await page.keyboard.press('Escape')

  // 콜아웃 제목은 찾기 막대가 찾지 못하므로 그 줄로 간다
  await search('초록거북')
  await expect.poll(lit).toContain('초록거북')
  await expect(page.locator('.callout')).toBeInViewport()
  await expect(find()).toHaveCount(0)

  // 제목에만 있는 낱말이면 막대 없이 처음을 연다
  await search('회의록')
  await expect.poll(scrollTop).toBe(0)
  await expect(find()).toHaveCount(0)
  expect(await read(id)).toEqual(before)
})

test('할 일은 날짜가 같은 첫 줄로 가고, 원문 편집과 잠근 기록에서도 간다', async () => {
  const id = await add('긴 회의록', long)
  const before = await read(id)
  await nav('할 일')
  const row = page.getByRole('region', { name: '오늘' }).locator('[data-task]').first()
  await row.getByRole('button', { name: '견적 받기', exact: true }).click()
  await expect.poll(lit).toContain('견적 받기')
  const items = page.locator('.prose li', { hasText: '견적 받기' })
  await expect(items.nth(1)).toBeInViewport()
  // 앞의 두 줄과 날짜로 구별했는지는 커서가 있는 줄로 본다
  const cursor = (): Promise<number> => page.evaluate(() => { const li = getSelection()?.anchorNode?.parentElement?.closest('li'); return [...document.querySelectorAll('.prose li')].filter((x) => x.textContent?.includes('견적 받기')).indexOf(li!) })
  expect(await cursor()).toBe(1)
  expect(await read(id)).toEqual(before)

  await page.evaluate((x) => window.snotion.entries.update(x, { isLocked: true }), id)
  await nav('할 일')
  await row.getByRole('button', { name: '견적 받기', exact: true }).click()
  await expect.poll(lit).toContain('견적 받기')
  await expect(items.nth(1)).toBeInViewport()
  await page.evaluate((x) => window.snotion.entries.update(x, { isLocked: false }), id)

  await page.keyboard.press('ControlOrMeta+Alt+e')
  await expect(page.locator('.cm-editor')).toBeVisible()
  await nav('할 일')
  await row.getByRole('button', { name: '견적 받기', exact: true }).click()
  await expect.poll(lit).toContain(`견적 받기 >${today}`)
  await expect(page.locator('.cm-activeLine')).toBeInViewport()
  expect((await read(id) as string[])[0]).toBe(long)
})

test('정한 것과 백링크는 적힌 줄로 가고, 접혀 있으면 편다', async () => {
  const pad = Array.from({ length: 120 }, (_, i) => (i % 2 ? `${i}번째 줄` : '')).join('\n')
  const id = await add('업체 회의', `${pad}\n> [!SUCCESS] 결정: 두 곳으로 줄인다\n> 값 차이가 작다\n\n${pad}\n<details>\n<summary>자세히</summary>\n\n- 앞 항목\n- [[A 업체]]에 물어본다\n</details>\n`)
  const before = await read(id)
  await add('A 업체', '소개')
  await page.getByRole('button', { name: '정한 것, 파일, 통계' }).click()
  await page.getByRole('menuitem', { name: '정한 것' }).click()
  await page.getByRole('button', { name: /두 곳으로 줄인다/ }).click()
  await expect.poll(lit).toContain('두 곳으로 줄인다')
  await expect(page.locator('.callout')).toBeInViewport()

  await page.keyboard.press('ControlOrMeta+o')
  await page.getByRole('dialog').getByRole('combobox').fill('A 업체')
  await page.keyboard.press('Enter')
  await page.getByRole('button', { name: '정보 패널' }).click()
  const panel = page.getByRole('complementary', { name: '정보 패널' })
  await panel.getByRole('button', { name: '링크' }).click()
  await panel.getByRole('button', { name: /업체 회의/ }).first().click()
  await expect.poll(lit).toContain('물어본다')
  await expect(page.locator('.toggle')).toHaveAttribute('data-open', '')
  await expect(page.locator('.toggle li').nth(1)).toBeInViewport()
  expect(await read(id)).toEqual(before)
})
