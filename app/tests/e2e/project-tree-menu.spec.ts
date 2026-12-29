import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Locator, type Page } from '@playwright/test'
import type { SNotionBridge } from '../../src/shared/api'
import { localDate } from '../../src/shared/text'
import { launchApp } from './launch'

declare const window: Window & { snotion: SNotionBridge }
let dir: string
let app: ElectronApplication
let page: Page
let errors: string[]
test.use({ actionTimeout: 5000 })
test.beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'snotion-tree-menu-'))
  ;({ app, page, errors } = await launchApp(dir))
  await page.getByRole('navigation', { name: '사이드바' }).waitFor()
  const line = await create('3라인 설비', null, '#3b82f6')
  const press = await create('프레스 교체', line, '#f59e0b')
  await create('견적', press, '#f43f5e')
  await create('설치 일정', press, '#10b981')
  await create('점검', line, '#06b6d4')
  const plant = await create('2공장 이전', null, '#8b5cf6', '🏭')
  await create('점검', plant, '#ec4899')
  await create('개인 정리', null, '#64748b')
  const id = await page.evaluate((d) => window.snotion.entries.create(d).then((e) => e.id), { title: '설비 회의', content: '내용\n', entryDate: localDate() })
  await page.evaluate((x) => { location.hash = ''; return window.snotion.entries.get(x) }, id)
  await page.keyboard.press('ControlOrMeta+o')
  await page.keyboard.type('설비 회의')
  await page.getByRole('option', { name: /설비 회의/ }).first().click()
  await page.getByRole('group', { name: '속성' }).waitFor()
})
test.afterEach(async () => {
  expect(errors).toEqual([])
  await app.close()
  rmSync(dir, { recursive: true, force: true })
})

const create = (name: string, parentId: string | null, color: string, icon: string | null = null): Promise<string> =>
  page.evaluate((d) => window.snotion.projects.create(d).then((p) => p.id), { name, parentId, color, icon })
const menu = (): Locator => page.getByRole('menu').last()
const item = (name: string, n = 0): Locator => menu().getByRole('menuitem', { name, exact: true }).nth(n)
const pick = (): Locator => page.getByRole('group', { name: '속성' }).getByRole('button', { name: /^프로젝트/ })
/** 줄의 색이나 아이콘이 시작하는 자리 */
const markAt = (row: Locator): Promise<number> => row.evaluate((e) => {
  const mark = [...e.children].find((x) => !x.querySelector('i') && x.getBoundingClientRect().width)!
  return Math.round(mark.getBoundingClientRect().left - e.getBoundingClientRect().left)
})

test('하위 프로젝트는 아이콘까지 들어가고 가지 선으로 상위에 이어진다', async () => {
  await pick().click()
  const [a, b, c] = [await markAt(item('3라인 설비')), await markAt(item('프레스 교체')), await markAt(item('견적'))]
  expect([b - a, c - b]).toEqual([20, 20])
  await expect(item('견적').locator('i')).toHaveCount(2)
  await expect(item('3라인 설비').locator('i')).toHaveCount(0)
  // 이름이 같은 하위도 저마다 제 상위 아래에 있다
  await expect(menu().getByRole('menuitem')).toHaveText(['프로젝트 없음', '3라인 설비', '프레스 교체', '견적', '설치 일정', '점검', '🏭2공장 이전', '점검', '개인 정리'])
  for (const name of ['프로젝트 없음', '3라인 설비', '프레스 교체', '견적']) {
    await page.keyboard.press('ArrowDown')
    await expect(item(name)).toBeFocused()
  }
  await page.keyboard.press('Enter')
  await expect(pick()).toContainText('견적')
  await pick().click()
  await expect(item('견적')).toHaveAttribute('data-on', 'true')
})

test('기록 메뉴는 창에 들어가면 스크롤 없이 마지막 줄까지 보인다', async () => {
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((w) => w.isVisible())!.setContentSize(1280, 900))
  await expect.poll(() => page.evaluate(() => innerHeight)).toBe(900)
  await page.getByRole('button', { name: '기록 메뉴' }).click()
  await expect(menu().getByRole('menuitem', { name: /^휴지통으로 이동/ })).toBeInViewport({ ratio: 1 })
  expect(await menu().evaluate((e) => e.scrollHeight - e.clientHeight)).toBe(0)
  // 창이 낮으면 창 안에서 굴린다
  await page.keyboard.press('Escape')
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((w) => w.isVisible())!.setContentSize(1280, 500))
  await expect.poll(() => page.evaluate(() => innerHeight)).toBe(500)
  await page.getByRole('button', { name: '기록 메뉴' }).click()
  await expect.poll(() => menu().evaluate((e) => e.getBoundingClientRect().bottom <= innerHeight)).toBe(true)
  await page.keyboard.press('End')
  await expect(menu().getByRole('menuitem', { name: /^휴지통으로 이동/ })).toBeInViewport({ ratio: 1 })
})
