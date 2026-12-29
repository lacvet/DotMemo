/** 오늘 화면: 일지형과 계획표형 */
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { addDays, localDate } from '../../src/renderer/src/lib/format'
import { launchApp } from './launch'

const today = localDate()
let dir: string
let app: ElectronApplication
let page: Page
let errors: string[]
test.use({ actionTimeout: 5000 })
test.beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'snotion-home-'))
  ;({ app, page, errors } = await launchApp(dir))
  await page.getByRole('navigation', { name: '사이드바' }).waitFor()
})
test.afterEach(async () => {
  expect(errors).toEqual([])
  await app.close()
  rmSync(dir, { recursive: true, force: true })
})
const add = (title: string, content = '', day = 0): Promise<string> =>
  page.evaluate((d) => window.snotion.entries.create(d).then((e) => e.id), { title, content, entryDate: addDays(today, day) })
const body = (id: string): Promise<string> => page.evaluate((x) => window.snotion.entries.get(x).then((e) => e!.content), id)
const journal = (day = 0): Promise<string | null> => page.evaluate((d) => window.snotion.entries.journal(d).then((e) => e?.content ?? null), addDays(today, day))
const nav = (label: string): Promise<void> => page.getByRole('navigation', { name: '사이드바' }).getByRole('button', { name: new RegExp(`^${label}( \\d+)?$`) }).first().click()
const layout = (name: '일지' | '계획표'): Promise<void> => page.getByRole('radiogroup', { name: '오늘 화면의 배치' }).getByRole('radio', { name }).click()
const block = (name: string) => page.locator('[data-timetable] [data-task]', { hasText: name })

test('단축키로 오늘 일지에 바로 쓰고, 회의록은 일지로 보지 않는다', async () => {
  const note = await add('설계 회의', '회의 내용')
  await nav('오늘')
  await expect(page.getByRole('button', { name: /오늘 있었던 일을 적어 보세요/ })).toBeVisible()
  expect(await journal()).toBeNull()

  await page.keyboard.press('ControlOrMeta+t')
  const editor = page.locator('[data-body] [contenteditable="true"]')
  await expect(editor).toBeFocused()
  await page.keyboard.type('오늘 한 일')
  await expect.poll(() => journal()).toContain('오늘 한 일')
  expect(await body(note)).toBe('회의 내용')

  // 두 번째부터는 이어서 쓴다
  await nav('할 일')
  await page.keyboard.press('ControlOrMeta+t')
  await expect(editor).toBeFocused()
  await page.keyboard.type(' 하나 더')
  await expect.poll(() => journal()).toMatch(/오늘 한 일 하나 더\s*$/)
  await page.getByRole('button', { name: '크게 열기' }).click()
  await expect(page.getByLabel('제목', { exact: true })).toBeVisible()
})

test('날짜를 눌러 다른 날의 일지와 할 일을 보고, 사이드바로 오늘에 돌아온다', async () => {
  // 이번 주 안의 다른 날
  const other = new Date(`${today}T12:00`).getDay() === 1 ? 1 : -1
  await add('회의', `- [ ] 견적 확인 >${addDays(today, other)}\n- [x] 자료 정리 >${addDays(today, other)}\n`)
  await nav('오늘')
  const week = page.getByRole('group', { name: '이번 주' })
  await week.locator('button').nth((new Date(`${today}T12:00`).getDay() + 6) % 7 + other).click()
  await expect(page.locator('[data-task]', { hasText: '견적 확인' })).toBeVisible()
  await page.getByRole('button', { name: /일지가 없습니다/ }).click()
  await expect(page.locator('[data-body] [contenteditable="true"]')).toBeFocused()
  await page.keyboard.type('그날 있었던 일')
  await expect.poll(() => journal(other)).toContain('그날 있었던 일')
  expect(await journal()).toBeNull()
  await nav('오늘')
  await expect(week.locator('[aria-current="date"]')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('button', { name: '오늘로' })).toHaveCount(0)
})

test('시간을 적은 할 일이 시간표에 놓이고, 끌기·메뉴·키보드로 시간을 바꾼다', async () => {
  const id = await add('회의', `- [ ] 자료 정리 >${today}\n- [ ] 도면 확인 >${today}\n`)
  await nav('오늘')
  await layout('계획표')
  await expect.poll(() => page.evaluate(() => window.snotion.settings.all().then((s) => s['v5_home_layout']))).toBe('plan')
  await expect(page.locator('[data-timetable]')).toBeVisible()
  const input = page.getByRole('combobox', { name: '할 일 추가' })
  await input.fill('14시 업체 전화')
  await input.press('Enter')
  await expect(block('업체 전화').getByRole('button')).toHaveAccessibleName('업체 전화, 14:00, 1시간')
  await expect.poll(() => journal()).toContain(`- [ ] 업체 전화 14:00 >${today}`)

  // 끌어서 10시에 놓는다
  const row = page.locator('[data-stack]', { hasText: '자료 정리' })
  const grid = (await page.locator('[data-timetable]').boundingBox())!
  await row.dragTo(page.locator('[data-timetable]'), { targetPosition: { x: 200, y: 58 + 2 }, sourcePosition: { x: 200, y: 8 }, steps: 8 })
  expect(grid.height).toBeGreaterThan(400)
  await expect.poll(() => body(id)).toContain(`- [ ] 자료 정리 10:00 >${today}`)
  await expect(row).toHaveCount(0)

  // 키보드로 30분 뒤로, 되돌리기
  await block('자료 정리').getByRole('button').focus()
  await page.keyboard.press('Alt+ArrowDown')
  await expect.poll(() => body(id)).toContain('자료 정리 10:30 >')
  // 옮긴 뒤에도 초점이 남아 이어서 옮긴다. 14시의 업체 전화를 지나 순서가 바뀌어도 같다
  for (const at of ['11:00', '11:30', '12:00']) {
    await expect(block('자료 정리').getByRole('button')).toBeFocused()
    await page.keyboard.press('Alt+ArrowDown')
    await expect.poll(() => body(id)).toContain(`자료 정리 ${at} >`)
  }
  // 저장을 기다리지 않고 빠르게 눌러도 모두 센다
  for (let i = 0; i < 5; i++) await page.keyboard.press('Alt+ArrowDown')
  await expect.poll(() => body(id)).toContain('자료 정리 14:30 >')
  await expect(block('자료 정리').getByRole('button')).toBeFocused()
  // 알림은 저장한 뒤에 뜬다. 기다리지 않으면 바로 앞 단계의 '실행 취소'를 누를 수 있다
  await expect(page.getByText('‘자료 정리’ 시간을 14:30로 정했습니다.')).toBeVisible()
  await page.getByRole('button', { name: '실행 취소' }).last().click()
  await expect.poll(() => body(id)).toContain('자료 정리 14:00 >')

  // 메뉴로 시간과 길이를 정하고 뺀다
  const other = page.locator('[data-stack]', { hasText: '도면 확인' })
  await other.hover()
  await other.getByRole('button', { name: '날짜 바꾸기' }).click()
  await page.getByRole('menuitem', { name: '시간 정하기' }).click()
  const dialog = page.getByRole('dialog', { name: '시간 정하기' })
  await expect(dialog.getByRole('textbox', { name: '시작 시간' })).toBeFocused()
  await page.keyboard.type('언젠가')
  await page.keyboard.press('Enter')
  await expect(dialog.getByRole('alert')).toBeVisible()
  await dialog.getByRole('textbox', { name: '시작 시간' }).fill('오후 3시 반-5시')
  await page.keyboard.press('Enter')
  await expect.poll(() => body(id)).toContain(`- [ ] 도면 확인 15:30-17:00 >${today}`)
  await block('도면 확인').click({ button: 'right' })
  await page.getByRole('menuitem', { name: '시간 빼기' }).click()
  await expect.poll(() => body(id)).toContain(`- [ ] 도면 확인 >${today}`)
  await expect(other).toBeVisible()

  // 시간표에서 바로 끝낸다
  await block('업체 전화').getByRole('checkbox').click()
  await expect.poll(() => journal()).toContain(`- [x] 업체 전화 ✅ ${today} 14:00 >${today}`)

  // 빈 칸을 눌러 그 시간에 적는다
  await page.locator('[data-timetable]').click({ position: { x: 200, y: 58 * 3 + 20 } })
  await page.keyboard.type('점심 약속')
  await page.keyboard.press('Enter')
  await expect.poll(() => journal()).toContain(`- [ ] 점심 약속 12:00 >${today}`)
})

test('배치는 설정에서도 바꾸고, 다시 켜도 남는다', async () => {
  await add('회의')
  await page.keyboard.press('ControlOrMeta+,')
  await page.getByRole('button', { name: '오늘 화면의 배치' }).click()
  await page.getByRole('menuitem', { name: '계획표형' }).click()
  await page.keyboard.press('Escape')
  await nav('오늘')
  await expect(page.locator('[data-timetable]')).toBeVisible()
  await page.reload()
  await nav('오늘')
  await expect(page.locator('[data-timetable]')).toBeVisible()
  // 계획표형에서는 단축키가 일지를 새로 만들지 않는다
  await page.keyboard.press('ControlOrMeta+t')
  await page.getByRole('button', { name: '오늘 일지' }).click()
  await expect(page.getByLabel('제목', { exact: true })).toBeVisible()
})
