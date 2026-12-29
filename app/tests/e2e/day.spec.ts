/** 하루를 한눈에 보는 것과 읽기 쉬운 글: 진행 고리, 오늘 일정, 끝낸 일, 날짜 칩, 목록의 미리 보기 */
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import type { SNotionBridge } from '../../src/shared/api'
import { addDays, localDate } from '../../src/shared/text'
import { launchApp } from './launch'

declare const window: Window & { snotion: SNotionBridge }
const today = localDate()
let dir: string
let app: ElectronApplication
let page: Page
let errors: string[]
test.use({ actionTimeout: 5000 })
test.beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'snotion-day-'))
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
type Draft = Parameters<SNotionBridge['entries']['create']>[0]
const add = (title: string, content: string, more: Partial<Draft> = {}): Promise<string> => page.evaluate((d) => window.snotion.entries.create(d).then((e) => e.id), { title, content, entryDate: today, ...more })
const body = (id: string): Promise<string | undefined> => page.evaluate((x) => window.snotion.entries.get(x).then((e) => e?.content), id)
const check = (name: string) => page.getByRole('checkbox', { name: new RegExp(`^${name} 완료`) })
const sum = (text: string) => page.getByRole('status').filter({ hasText: text })

test('할 일을 끝내면 진행이 늘고, 줄은 끝낸 일로 내려가며, 다시 누르면 돌아온다', async () => {
  const id = await add('목록', `- [ ] 견적 확인 >${today}\n- [ ] 사진 고르기 >${today}\n`)
  await nav('오늘')
  await expect(sum('할 일 2개 가운데 0개를 끝냈습니다')).toBeVisible()
  const over = page.getByRole('region', { name: '끝낸 일' })
  await expect(over).toHaveCount(0)

  await check('견적 확인').click()
  await expect(sum('할 일 2개 가운데 1개를 끝냈습니다')).toBeVisible()
  await expect(over.getByText('견적 확인')).toBeVisible()
  expect(await body(id)).toBe(`- [x] 견적 확인 ✅ ${today} >${today}\n- [ ] 사진 고르기 >${today}\n`)

  await check('사진 고르기').click()
  await expect(sum('할 일 2개를 모두 끝냈습니다')).toBeVisible()

  await over.getByRole('checkbox', { name: /^견적 확인/ }).click()
  await expect(sum('할 일 2개 가운데 1개를 끝냈습니다')).toBeVisible()
  await expect(over.getByText('견적 확인')).toHaveCount(0)
  await expect.poll(() => body(id)).toBe(`- [ ] 견적 확인 >${today}\n- [x] 사진 고르기 ✅ ${today} >${today}\n`)
})

test('할 일 화면에서도 끝낸 줄이 맨 아래에 남고, 어제 끝낸 일은 섞이지 않는다', async () => {
  const yesterday = addDays(today, -1)
  await add('목록', `- [ ] 견적 확인 >${today}\n- [ ] 날짜 없는 일\n- [x] 어제 끝낸 일 ✅ ${yesterday} >${yesterday}\n`)
  await nav('할 일')
  await check('견적 확인').click()
  await check('날짜 없는 일').click()
  const over = page.getByRole('region', { name: '오늘 끝낸 일' })
  await expect(over.getByText('견적 확인')).toBeVisible()
  await expect(over.getByText('날짜 없는 일')).toBeVisible()
  await expect(page.getByText('어제 끝낸 일')).toHaveCount(0)
})

test('오늘 화면에 시간을 정한 기록이 시간순으로 보이고, 누르면 그 기록이 열린다', async () => {
  await add('오후 회의', '', { startTime: '15:00', endTime: '16:00' })
  await add('아침 회의', '', { startTime: '09:00' })
  await add('시간 없는 기록', '글')
  await nav('오늘')
  const plan = page.getByRole('region', { name: '오늘 일정' })
  await expect(plan.getByRole('button')).toHaveText([/09:00.*아침 회의/, /15:00-16:00.*오후 회의/])
  await expect(sum('일정 2개')).toBeVisible()
  await plan.getByRole('button', { name: /오후 회의/ }).click()
  await expect(page.getByLabel('제목', { exact: true })).toHaveValue('오후 회의')
})

test('날짜와 맡긴 사람은 읽기 쉬운 말로 보이고, 저장한 글자는 그대로다', async () => {
  const md = `- [ ] 초안 쓰기 📅 ${today}\n- [ ] 검토 부탁 @박_과장 >${addDays(today, 1)}\n- [x] 견적 ✅ ${today} >${today}\n`
  const id = await add('안내문', md)
  await nav('모든 기록')
  await page.getByText('안내문', { exact: true }).first().click()
  const chip = (cls: string) => page.locator(`[data-body] .${cls}`).evaluateAll((all) => all.map((el) => getComputedStyle(el, '::before').content))
  await expect.poll(() => chip('due.other')).toEqual(['"마감 오늘"'])
  expect(await chip('person')).toEqual(['"@박 과장"'])
  // 마감일에 끝낸 줄은 끝낸 날만 보인다
  expect(await chip('due:not(.other)')).toEqual(['"내일"', 'none'])
  expect(await chip('finished')).toEqual(['"오늘 끝냄"'])
  // 고치는 줄에서는 적힌 그대로 보인다
  await page.locator('[data-body] p', { hasText: '초안 쓰기' }).click()
  await expect.poll(() => chip('due.other')).toEqual(['none'])
  expect(await body(id)).toBe(md)
  // 할 일 목록에서도 같은 말로 보이고, 끝내도 적힌 날짜는 남는다
  await nav('할 일')
  await expect(page.getByRole('main').getByText('마감 오늘', { exact: true })).toBeVisible()
  await page.getByRole('checkbox', { name: '초안 쓰기 완료', exact: true }).click()
  await expect.poll(() => body(id)).toBe(md.replace(`- [ ] 초안 쓰기 📅 ${today}`, `- [x] 초안 쓰기 📅 ${today} ✅ ${today}`))
})

test('목록의 미리 보기는 줄을 나누고 표를 풀어 쓰며, 기본 상태는 적지 않는다', async () => {
  await add('비용', '| 업체 | 비용 |\n| --- | --- |\n| 가 | 120 |\n\n- [ ] 업체 고르기 @박_과장 >2026-04-06\n- 둘째 줄')
  await add('기다리는 기록', '답을 기다린다', { status: 'Waiting' })
  await nav('모든 기록')
  await expect(page.getByText('표(업체, 비용) · 업체 고르기 @박 과장 · 둘째 줄')).toBeVisible()
  const main = page.getByRole('main')
  await expect(main.getByText('대기', { exact: true })).toBeVisible()
  await expect(main.getByText('진행', { exact: true })).toHaveCount(0)
})

test('이번 주 칸, 오늘 일정, 모든 기록에 프로젝트 색이 보인다. 화면 낭독기에는 글로만 읽힌다', async () => {
  const projectId = await page.evaluate(() => window.snotion.projects.create({ name: '출시', color: '#2e9e6b' }).then((p) => p.id))
  const [meeting, plain] = [await add('출시 회의', '', { projectId, startTime: '23:58', endTime: '23:59' }), await add('혼자 쓴 글', '글')]
  await nav('오늘')
  const cell = page.getByRole('group', { name: '이번 주' }).locator('[aria-current="date"]')
  await expect(cell.locator('i')).toHaveCount(2)
  await expect(cell.locator('i[style*="#2e9e6b"]')).toHaveCount(1)
  await expect(cell.locator('span:has(> i)')).toHaveAttribute('aria-hidden', 'true')
  await expect(cell).toHaveAccessibleName(/기록 2/)
  const event = page.getByRole('region', { name: '오늘 일정' }).getByRole('button', { name: /출시 회의/ })
  await expect(event).toHaveAttribute('data-next', 'true')
  expect(await event.evaluate((e) => getComputedStyle(e, '::before').backgroundColor)).toBe('rgb(46, 158, 107)')
  await nav('모든 기록')
  const icon = (id: string) => page.locator(`main [data-entry-id="${id}"] svg`).first()
  await expect(icon(meeting)).toHaveCSS('color', 'rgb(46, 158, 107)')
  await expect(icon(plain)).not.toHaveCSS('color', 'rgb(46, 158, 107)')
})

test('빈 화면에 그림이 있고, 할 일을 모두 끝내면 알린다', async () => {
  await nav('할 일')
  const none = page.locator('main').getByText('할 일이 없습니다', { exact: true })
  await expect(none).toBeVisible()
  await expect(none.locator('xpath=preceding-sibling::*[1]')).toHaveAttribute('aria-hidden', 'true')
  await add('일지', `- [ ] 하나뿐인 일 >${today}`)
  await nav('오늘')
  await check('하나뿐인 일').click()
  const done = page.getByRole('region', { name: '할 일' }).getByText('오늘까지 할 일을 모두 마쳤습니다.')
  await expect(done).toBeVisible()
  await expect(done.locator('[data-tone="good"]')).toBeVisible()
})
