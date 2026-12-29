/** 달력의 주차: 켜고 끄기, 회사 숫자에 맞추기, 주차를 눌러 주 보기로 가기, 키보드, 720px, 어두운 화면 */
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Locator, type Page } from '@playwright/test'
import type { SNotionBridge } from '../../src/shared/api'
import { addDays, localDate } from '../../src/shared/text'
import { DEFAULT_RULE, rowMonday, rowStart, weekOf } from '../../src/shared/week'
import { launchApp } from './launch'

declare const window: Window & { snotion: SNotionBridge }
const today = localDate()
// 이번 주 칸, 보고서, 기준 설정은 월요일부터 세고, 달력의 줄은 일요일부터다. 일요일이면 오늘이 든 달력의 줄은 다음 주다
const monday = rowMonday(today, 1)
const now = weekOf(monday, DEFAULT_RULE, 1)
const row = rowMonday(today, 0)
const shown = weekOf(row, DEFAULT_RULE, 1)
const ahead = row === monday ? 0 : 1
// 오늘의 줄이 그 달 격자의 첫 줄이면 위로 갈 곳이 없어 아래로 다녀온다
const top = rowStart(today, 0) <= `${today.slice(0, 8)}01`
const [away, back] = top ? (['ArrowDown', 'ArrowUp'] as const) : (['ArrowUp', 'ArrowDown'] as const)
let dir: string
let app: ElectronApplication
let page: Page
let errors: string[]
test.use({ actionTimeout: 5000 })
test.beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'snotion-week-'))
  ;({ app, page, errors } = await launchApp(dir))
  await side().waitFor()
})
test.afterEach(async () => {
  expect(errors).toEqual([])
  await app.close()
  rmSync(dir, { recursive: true, force: true })
})
const side = () => page.getByRole('navigation', { name: '사이드바' })
const nav = (label: string): Promise<void> => side().getByRole('button', { name: new RegExp(`^${label}( \\d+)?$`) }).first().click()
const set = (v: Record<string, string>): Promise<unknown> => page.evaluate((x) => window.snotion.settings.setMany(x), v)
const get = (k: string): Promise<string | undefined> => page.evaluate((x) => window.snotion.settings.all().then((s) => s[x]), k)
const size = (w: number, h: number): Promise<void> => app.evaluate(({ BrowserWindow }, [a, b]) => BrowserWindow.getAllWindows()[0]!.setContentSize(a!, b!), [w, h])
const item = (name: string): Locator => page.getByRole('menuitemcheckbox', { name }).or(page.getByRole('menuitemradio', { name }))
const grid = (): Locator => page.getByRole('grid')
const no = (from: Locator, week: number): Locator => from.getByRole('button', { name: new RegExp(`^${week}주차`) })

test('달력의 보기 메뉴에서 주차를 켜고 끄며, 끄면 격자가 처음과 같다', async () => {
  await nav('달력')
  const shape = (): Promise<string> => grid().evaluate((g) => `${getComputedStyle(g).gridTemplateColumns.split(' ').length} ${g.children.length}`)
  await expect(grid()).toBeVisible()
  const before = await shape()
  expect(before.startsWith('7 ')).toBe(true)
  await page.getByRole('button', { name: '달력에 보일 것' }).click()
  await item('주차 보이기').click()
  await expect(no(grid(), shown.week)).toBeVisible()
  await expect(no(grid(), shown.week)).toHaveAccessibleName(new RegExp(`^${shown.week}주차, .*주 보기로 가기$`))
  expect((await shape()).startsWith('8 ')).toBe(true)

  await page.getByRole('button', { name: '달력에 보일 것' }).click()
  await item('주차 보이기').click()
  await expect(no(grid(), shown.week)).toHaveCount(0)
  expect(await shape()).toBe(before)
})

test('주차를 누르면 그 주의 주 보기로 가고, 오늘 화면과 보고서에도 같은 숫자가 보인다', async () => {
  await set({ v5_week_numbers: 'true' })
  await page.evaluate((d) => window.snotion.entries.create({ title: '회의', content: '- [x] 자료 보내기\n', entryDate: d }), monday)
  await nav('달력')
  await no(grid(), shown.week).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText(`${Number(row.slice(5, 7))}월 ${Number(row.slice(8))}일`)
  await expect(page.getByText(`${shown.week}주차`, { exact: true })).toBeVisible()
  await nav('오늘')
  await page.getByRole('button', { name: `${now.week}주차`, exact: true }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('–')
  await nav('보고서')
  await expect(page.getByText(new RegExp(`^${now.week}주차, `))).toBeVisible()
})

test('한 주를 월요일에 시작하게 바꿔도 평일의 주차는 그대로다', async () => {
  await set({ v5_week_numbers: 'true' })
  await nav('달력')
  const line = async (): Promise<string[]> => grid().evaluate((g, d) => {
    const all = [...g.querySelectorAll('[data-week], [data-date]')]
    const at = all.findIndex((e) => (e as HTMLElement).dataset['date'] === d)
    const w = all.slice(0, at).reverse().find((e) => (e as HTMLElement).dataset['week'])!
    return [(all[all.indexOf(w) + 1] as HTMLElement).dataset['date']!, w.textContent!]
  }, row)
  expect(await line()).toEqual([addDays(row, -1), String(shown.week)])
  await page.getByRole('button', { name: '달력에 보일 것' }).click()
  await item('월요일').click()
  await expect.poll(line).toEqual([row, String(shown.week)])
})

test('키보드만으로: 날짜에서 주차로 가서 그 주를 열고, 설정에서 회사 숫자에 맞춘다', async () => {
  await set({ v5_week_numbers: 'true' })
  await nav('달력')
  await grid().locator(`[data-date="${today}"]`).focus()
  await page.keyboard.press('Shift+Tab')
  await expect(page.locator('[data-week]:focus')).toHaveText(String(shown.week))
  await page.keyboard.press(away)
  const next = weekOf(addDays(row, top ? 7 : -7), DEFAULT_RULE, 1)
  await expect(page.locator('[data-week]:focus')).toHaveText(String(next.week))
  await page.keyboard.press(back)
  await page.keyboard.press('ArrowRight')
  await expect(page.locator('[data-date]:focus')).toHaveCount(1)
  await page.keyboard.press('Shift+Tab')
  await page.keyboard.press('Enter')
  await expect(page.getByText(`${shown.week}주차`, { exact: true })).toBeVisible()

  // 메뉴에서 기준을 정하는 줄을 바로 연다
  await page.getByRole('button', { name: '달력에 보일 것' }).focus()
  await page.keyboard.press('Enter')
  await expect(item('주차 보이기')).toBeFocused()
  await expect(item('주차 보이기')).toBeChecked()
  await page.keyboard.press('End')
  await expect(page.getByRole('menuitem', { name: /^회사 쉬는 날/ })).toBeFocused()
  await page.keyboard.press('ArrowUp')
  await expect(page.getByRole('menuitem', { name: /^1주차 기준/ })).toBeFocused()
  await page.keyboard.press('Enter')
  const radio = (name: RegExp): Locator => page.getByRole('radio', { name })
  await expect(radio(/^4일 이상/)).toBeFocused()
  await page.keyboard.press('ArrowUp') // 맨 위에서 위로 가면 맨 아래의 회사 기준
  await expect(radio(/^회사 기준/)).toBeChecked()
  // 처음에는 쓰던 숫자에서 이어 간다
  const field = page.getByRole('textbox', { name: '이번 주는' })
  await expect(field).toHaveValue(String(now.week))
  await field.focus()
  await page.keyboard.type('20')
  await expect(page.getByText(/1주차는 .*에 시작합니다/)).toBeVisible()
  // 치는 동안에는 바꾸지 않고 Enter로 저장한다
  expect(await get('v5_week_firsts')).not.toContain(addDays(monday, -19 * 7))
  await page.keyboard.press('Enter')
  await expect(radio(/^회사 기준.*20주차$/)).toBeVisible()
  expect(await get('v5_week_firsts')).toContain(addDays(monday, -19 * 7))
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: `${20 + ahead}주차`, exact: true })).toBeVisible()
})

test('적지 않은 해는 짐작이라고 알리고 달력에서 바로 맞춘다', async () => {
  // 올해의 시작일만 적어 두고 다음 해의 둘째 달을 본다
  await set({ v5_week_numbers: 'true', v5_week_basis: 'company', v5_week_firsts: addDays(row, -9 * 7) })
  await nav('달력')
  await expect(no(grid(), 10).first()).toBeVisible()
  await expect(page.getByRole('button', { name: /주차는 짐작$/ })).toHaveCount(0)
  for (let i = 0; i < 14; i++) await page.getByRole('button', { name: '다음 달' }).click()
  const guess = page.getByRole('button', { name: /주차는 짐작$/ })
  await guess.click()
  const field = page.getByRole('dialog').getByRole('textbox')
  const was = Number(await field.inputValue())
  await field.fill(String(was + 1))
  await field.press('Enter')
  await expect(guess).toHaveCount(0)
  expect((await get('v5_week_firsts'))!.split(',')).toHaveLength(2)
})

test('시작일을 달력에서 골라 고치고 지운다', async () => {
  await set({ v5_week_basis: 'company', v5_week_firsts: '2025-12-29,2027-01-04' })
  await side().getByRole('button', { name: '설정' }).click()
  await page.getByRole('textbox', { name: '설정 찾기' }).fill('1주차')
  await expect(page.getByRole('row', { name: /^2027년/ })).toContainText('2027년 1월 3일(일)')
  await page.getByRole('button', { name: '2027년 시작일 지우기' }).click()
  await expect(page.getByRole('row', { name: /^2027년/ })).toContainText('짐작')
  await page.getByRole('button', { name: '2027년 시작일 정하기' }).click()
  const box = page.getByRole('dialog').last().getByRole('textbox').first()
  await box.fill('2027-01-11')
  await box.press('Enter')
  await expect(page.getByRole('row', { name: /^2027년/ })).toContainText('2027년 1월 10일(일)')
  expect(await get('v5_week_firsts')).toBe('2025-12-29,2027-01-11')
})

test('720px과 어두운 화면에서도 날짜 칸과 머리글이 밀리지 않는다', async () => {
  await set({ v5_week_numbers: 'true', theme: 'DiamondDark' })
  await nav('달력')
  await size(720, 800)
  await expect.poll(() => page.evaluate(() => innerWidth)).toBe(720)
  const wide = await grid().evaluate((g) => {
    const cells = [...g.querySelectorAll('[data-week], [data-date]')].slice(0, 8).map((e) => Math.round((e.closest('[role="gridcell"], [role="rowheader"]') ?? e).getBoundingClientRect().width))
    return { no: cells[0]!, day: Math.min(...cells.slice(1)), over: document.documentElement.scrollWidth - innerWidth }
  })
  expect(wide.no).toBeLessThanOrEqual(40)
  expect(wide.day).toBeGreaterThanOrEqual(80)
  expect(wide.over).toBe(0)
  const y = async (l: Locator): Promise<number> => { const b = (await l.boundingBox())!; return b.y + b.height / 2 }
  const head = page.getByRole('heading', { level: 1 })
  const add = page.getByRole('button', { name: '새 기록', exact: true }).last()
  expect(Math.abs((await y(head)) - (await y(add)))).toBeLessThan(8)
  await no(grid(), shown.week).click()
  await expect(page.getByText(`${shown.week}주차`, { exact: true })).toBeVisible()
  // 해를 넘기는 주는 제목에 연도가 두 번 붙어 원래 두 줄이다
  if (row.slice(0, 4) === addDays(row, 6).slice(0, 4)) expect(Math.abs((await y(head)) - (await y(add)))).toBeLessThan(8)
})
