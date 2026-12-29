/** 찾기 창: 화면 이름으로 가기, 적은 이름으로 새 기록, 프로젝트 색 */
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { launchApp } from './launch'

let dir: string
let app: ElectronApplication
let page: Page
let errors: string[]
test.beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'snotion-find-'))
  ;({ app, page, errors } = await launchApp(dir))
  page.setDefaultTimeout(5000)
  await page.getByRole('navigation', { name: '사이드바' }).waitFor()
})
test.afterEach(async () => {
  expect(errors).toEqual([])
  await app.close()
  rmSync(dir, { recursive: true, force: true })
})
const count = (): Promise<number> => page.evaluate(() => window.snotion.entries.counts().then((c) => c.all))
const open = async (text: string): Promise<void> => {
  await page.keyboard.press('ControlOrMeta+O')
  await expect(page.getByRole('dialog').getByRole('combobox')).toBeFocused()
  await page.keyboard.insertText(text)
}
const option = () => page.getByRole('option')

test('화면 이름을 적고 Enter를 누르면 새 기록을 만들지 않고 그 화면으로 간다', async () => {
  const before = await count()
  for (const [text, label] of [['달력', '달력'], ['할일', '할 일'], ['모든 기록', '모든 기록']] as const) {
    await open(text)
    await page.keyboard.press('Enter')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.getByRole('tablist', { name: '열린 탭' }).getByRole('tab', { selected: true })).toHaveText(label)
  }
  await open('설정')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog', { name: '설정' })).toBeVisible()
  await page.keyboard.press('Escape')
  expect(await count()).toBe(before)
})

test('화면 이름과 같은 제목의 새 기록도 만들 수 있고, 그 뒤에는 기록이 먼저 열린다', async () => {
  await open('달력')
  await expect(option().first()).toHaveAttribute('id', 'palette-0')
  await expect(option().filter({ hasText: '‘달력’ 새 기록 만들기' })).toBeVisible()
  await page.keyboard.press('Shift+Enter')
  const title = page.getByRole('textbox', { name: '제목' })
  await expect(title).toHaveValue('달력')
  await page.getByRole('navigation', { name: '사이드바' }).getByRole('button', { name: /^오늘/ }).first().click()
  await open('달력')
  await expect(page.getByRole('listbox').getByRole('heading')).toHaveText(['기록', '화면', '다른 방법'])
  await page.keyboard.press('Enter')
  await expect(title).toHaveValue('달력')
})

test('멈춘 마우스 밑에 목록이 나타나도 첫 줄을 고른 채다. 마우스를 움직이면 그 줄을 고른다', async () => {
  const make = option().filter({ hasText: '‘달력’ 새 기록 만들기' })
  await open('달력')
  const b = (await make.boundingBox())!
  const [x, y] = [b.x + b.width / 2, b.y + b.height / 2]
  await page.keyboard.press('Escape')
  await page.mouse.move(x, y)
  await open('달력')
  await expect(make).toBeVisible()
  // 자리가 그대로인 이벤트. 목록이 마우스 밑으로 들어올 때 오는 것과 같다
  await page.mouse.move(x, y)
  await expect(option().first()).toHaveAttribute('aria-selected', 'true')
  await page.mouse.move(x + 4, y)
  await expect(make).toHaveAttribute('aria-selected', 'true')
})

test('프로젝트 이름을 그대로 적으면 그 프로젝트가 먼저다. 같은 제목의 기록이 있으면 기록이 먼저다', async () => {
  await page.evaluate(async () => {
    const p = await window.snotion.projects.create({ name: '행사 준비' })
    await window.snotion.entries.create({ title: '장소 후보', projectId: p.id })
  })
  await open('행사 준비')
  await expect(option().first()).toContainText('행사 준비')
  await expect(option().filter({ hasText: '장소 후보' })).toBeVisible()
  await expect(option().filter({ hasText: '행사 준비' }).filter({ hasText: '1개' })).toHaveCount(1)
  await page.keyboard.press('Enter')
  await expect(page.getByRole('tablist', { name: '열린 탭' }).getByRole('tab', { selected: true })).toHaveText('행사 준비')
  await page.evaluate(() => window.snotion.entries.create({ title: '행사 준비', content: '첫 글' }))
  await open('행사 준비')
  await expect(page.getByRole('listbox').getByRole('heading').first()).toHaveText('기록')
})

test('창을 Esc로 닫으면 열기 전 자리로 초점이 돌아간다', async () => {
  const today = page.getByRole('navigation', { name: '사이드바' }).getByRole('button', { name: /^오늘/ }).first()
  await today.focus()
  await page.keyboard.press('ControlOrMeta+O')
  await expect(page.getByRole('dialog').getByRole('combobox')).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(today).toBeFocused()
  // 골라서 닫히면 돌려주지 않는다. 쓰던 자리로 화면이 끌려가지 않는다
  await open('달력')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(today).not.toBeFocused()
})

test('기록의 아이콘에 프로젝트 색을 입히고 이름도 함께 적는다', async () => {
  await page.evaluate(async () => {
    const p = await window.snotion.projects.create({ name: '행사', color: '#EF4444' })
    await window.snotion.entries.create({ title: '장소 후보', content: '- [ ] 장소 예약 >2020-01-02', projectId: p.id })
  })
  await open('장소')
  const row = option().filter({ hasText: '장소 후보' })
  await expect(row).toContainText('행사')
  await expect(row.locator('svg').first()).toHaveCSS('color', 'rgb(239, 68, 68)')
})
