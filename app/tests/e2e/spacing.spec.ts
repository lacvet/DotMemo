/** 띄어쓰기가 달라도 기록을 찾고 그 자리로 가기 */
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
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
  dir = mkdtempSync(join(tmpdir(), 'snotion-spacing-'))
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
const count = (): Promise<number> => page.evaluate(() => window.snotion.entries.counts().then((c) => c.all))
const read = (id: string): Promise<unknown> => page.evaluate((x) => window.snotion.entries.get(x).then((e) => [e?.content, e?.updatedAt]), id)
const box = () => page.getByRole('dialog').getByRole('combobox')
const option = () => page.getByRole('option')
const filler = Array.from({ length: 200 }, (_, i) => (i % 2 ? '' : `${i}번째 줄에 적은 내용이다.`)).join('\n')

test('찾기 창에서 붙여 써도 띄어 쓴 기록이 열리고 빈 기록이 생기지 않는다', async () => {
  const id = await add('3월 정리', `${filler}\n세금 계산서 발행일을 정했다.`)
  const before = [await count(), await read(id)]
  await page.keyboard.press('ControlOrMeta+O')
  await expect(box()).toBeFocused()
  await page.keyboard.insertText('세금계산서발행일')
  await expect(option().first()).toContainText('세금 계산서 발행일을 정했다')
  await expect(option().first().locator('mark')).toHaveText('세금 계산서 발행일')
  await expect(page.getByRole('heading', { name: '띄어쓰기가 다른 기록' })).toBeVisible()
  // 새로 만들려던 사람도 스크롤하지 않고 만들 수 있다
  await expect(option().filter({ hasText: '‘세금계산서발행일’ 새 기록 만들기' })).toBeInViewport({ ratio: 1 })
  await page.keyboard.press('Enter')
  await expect(page.getByRole('textbox', { name: '제목' })).toHaveValue('3월 정리')
  await expect(page.locator('.foundNow')).toHaveText('세금 계산서 발행일')
  await expect(page.locator('.foundNow')).toBeInViewport()
  await page.keyboard.press('Escape')
  expect([await count(), await read(id)]).toEqual(before)
})

test('찾기 창에 띄어쓰기가 다른 기록이 많아도 새 기록 만들기가 보인다', async () => {
  for (let i = 1; i < 8; i++) await add(`${i}월 정리`, '오전에 견적서 검토 회의를 했다')
  const make = option().filter({ hasText: '‘견적서검토’ 새 기록 만들기' })
  await page.keyboard.press('ControlOrMeta+O')
  await box().fill('견적서검토')
  await expect(option().filter({ hasText: '견적서 검토 회의' })).toHaveCount(4)
  await expect(make).toBeInViewport({ ratio: 1 })
  await page.keyboard.press('Escape')
  // 글자 그대로 맞는 것이 먼저다
  await add('협력사 연락', '견적서검토 결과를 보냈다')
  await page.keyboard.press('ControlOrMeta+O')
  await box().fill('견적서검토')
  await expect(option().first()).toContainText('협력사 연락')
  await expect(page.locator('[role="listbox"] h4')).toHaveText(['본문', '띄어쓰기가 다른 기록', '다른 방법'])
  await expect(option().filter({ hasText: '견적서 검토 회의' })).toHaveCount(3)
  await expect(make).toBeInViewport({ ratio: 1 })
  const before = await count()
  await make.click()
  await expect(page.getByRole('textbox', { name: '제목' })).toHaveValue('견적서검토')
  expect(await count()).toBe(before + 1)
})

test('전체 검색은 글자 그대로 맞는 기록을 먼저, 띄어쓰기만 다른 기록을 그 아래에 놓는다', async () => {
  await add('주간 업무 보고 양식', '표를 채운다')
  await add('양식 모음', '주간업무보고 양식을 모았다')
  await add('영문', 'weekly report')
  await page.keyboard.press('ControlOrMeta+Shift+f')
  await box().fill('주간업무보고')
  await expect(option()).toHaveCount(2)
  await expect(option().nth(0)).toContainText('양식 모음')
  await expect(option().nth(1)).toContainText('주간 업무 보고 양식')
  await expect(option().nth(1).locator('mark')).toHaveText('주간 업무 보고')
  await expect(page.locator('[role="listbox"] h4')).toHaveText(['띄어쓰기가 다른 기록'])
  // 따옴표로 묶으면 글자 그대로만 찾는다
  await box().fill('"주간업무보고"')
  await expect(option()).toHaveCount(1)
  await expect(page.locator('[role="listbox"] h4')).toHaveCount(0)
  await box().fill('weeklyreport')
  await expect(page.getByText('맞는 기록과 파일이 없습니다')).toBeVisible()
  await page.keyboard.press('Escape')
})

test('링크를 넣을 때 띄어쓰기가 다른 제목도 고를 수 있다', async () => {
  await add('공정개선 회의록', '')
  const id = await add('오늘 메모', '')
  await page.keyboard.press('ControlOrMeta+O')
  await page.keyboard.insertText('오늘 메모')
  await page.keyboard.press('Enter')
  await page.locator('.prose').click()
  await page.keyboard.type('[[공정 개선')
  const list = page.getByRole('listbox')
  await expect(list.getByRole('option').first()).toContainText('공정개선 회의록')
  await expect(list.getByRole('option').last()).toContainText("'공정 개선' 새 기록으로 잇기")
  await page.keyboard.press('Enter')
  await expect.poll(() => read(id).then((r) => (r as string[])[0])).toBe('[[공정개선 회의록]]')
})
