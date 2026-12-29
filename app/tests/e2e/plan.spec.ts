/** 여러 할 일 고르기와 순서, 회의 시간과 주간 시간표 */
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Locator, type Page } from '@playwright/test'
import { addDays, localDate } from '../../src/shared/text'
import { launchApp } from './launch'

const today = localDate()
let dir: string
let app: ElectronApplication
let page: Page
let errors: string[]
test.use({ actionTimeout: 5000 })
test.beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'snotion-plan-'))
  ;({ app, page, errors } = await launchApp(dir))
  await page.getByRole('navigation', { name: '사이드바' }).waitFor()
})
test.afterEach(async () => {
  expect(errors).toEqual([])
  await app.close()
  rmSync(dir, { recursive: true, force: true })
})
const add = (title: string, content = '', o: { day?: number; startTime?: string; endTime?: string } = {}): Promise<string> =>
  page.evaluate((d) => window.snotion.entries.create(d).then((e) => e.id), { title, content, entryDate: addDays(today, o.day ?? 0), startTime: o.startTime, endTime: o.endTime })
const body = (id: string): Promise<string> => page.evaluate((x) => window.snotion.entries.get(x).then((e) => e!.content), id)
const time = (id: string): Promise<string> => page.evaluate((x) => window.snotion.entries.get(x).then((e) => `${e!.entryDate} ${e!.startTime}-${e!.endTime}`), id)
const nav = (label: string): Promise<void> => page.getByRole('navigation', { name: '사이드바' }).getByRole('button', { name: new RegExp(`^${label}( \\d+)?$`) }).first().click()
const undo = (): Promise<void> => page.getByRole('button', { name: '실행 취소' }).last().click()
const region = (name: string): Locator => page.getByRole('region', { name, exact: true })
const row = (name: string): Locator => page.locator('[data-task]', { hasText: name })
const bar = (): Locator => page.getByRole('toolbar', { name: '고른 할 일 바꾸기' })

test('여러 할 일을 골라 날짜, 시간, 맡긴 사람을 한 번에 바꾸고 되돌린다', async () => {
  const was = `- [ ] 견적 확인 >${today}\n- [ ] 도면 검토\n- [ ] 자료 정리 >${today}\n`
  const a = await add('회의', was)
  const b = await add('점검', `- [ ] 전기 점검 >${today}\n`)
  await nav('할 일')
  await expect(bar()).toHaveCount(0)
  // 고르기 단추로 하나, Shift를 누른 채 그 사이를 모두 고른다
  await region('오늘').getByRole('button', { name: '견적 확인 고르기' }).click()
  await expect(bar()).toContainText('1개 고름')
  await row('도면 검토').click({ modifiers: ['Shift'] })
  await expect(bar()).toContainText('4개 고름')
  await row('전기 점검').click({ modifiers: ['ControlOrMeta'] })
  await expect(bar()).toContainText('3개 고름')

  await bar().getByRole('button', { name: '날짜' }).click()
  await page.getByRole('menuitem', { name: '내일' }).click()
  const next = addDays(today, 1)
  await expect.poll(() => body(a)).toBe(`- [ ] 견적 확인 >${next}\n- [ ] 도면 검토 >${next}\n- [ ] 자료 정리 >${next}\n`)
  expect(await body(b)).toContain(`>${today}`)
  await expect(bar()).toHaveCount(0)
  await undo()
  await expect.poll(() => body(a)).toBe(was)

  await row('견적 확인').click({ modifiers: ['ControlOrMeta'] })
  await row('자료 정리').click({ modifiers: ['ControlOrMeta'] })
  await bar().getByRole('button', { name: '시간' }).click()
  await page.getByRole('dialog').getByRole('textbox', { name: '시작 시간' }).fill('오후 2시')
  await page.keyboard.press('Enter')
  await expect.poll(() => body(a)).toContain(`- [ ] 견적 확인 14:00 >${today}\n- [ ] 도면 검토\n- [ ] 자료 정리 14:00 >${today}`)

  await row('견적 확인').click({ modifiers: ['ControlOrMeta'] })
  await row('도면 검토').click({ modifiers: ['ControlOrMeta'] })
  await bar().getByRole('button', { name: '맡긴 사람' }).click()
  await expect(page.getByRole('dialog', { name: '맡긴 사람' }).getByRole('combobox')).toBeFocused()
  await page.keyboard.type('정서연')
  await page.keyboard.press('Enter')
  await expect.poll(() => body(a)).toContain(`- [ ] 견적 확인 @정서연 14:00 >${today}\n- [ ] 도면 검토 @정서연\n`)
  await page.getByRole('tab', { name: '기다리는 일 2' }).click()
  await expect(region('정서연').locator('[data-task]')).toHaveCount(2)

  // 띄어 쓴 이름은 _로 적고 띄어 보인다. 붙여 쓴 이름이 있으면 그 이름을 쓴다
  const person = async (task: string, name: string): Promise<void> => {
    await row(task).click({ modifiers: ['ControlOrMeta'] })
    await bar().getByRole('button', { name: '맡긴 사람' }).click()
    await page.getByRole('dialog', { name: '맡긴 사람' }).getByRole('combobox').fill(name)
    await page.keyboard.press('Enter')
  }
  await person('도면 검토', '김 대리')
  await expect.poll(() => body(a)).toContain('- [ ] 도면 검토 @김_대리\n')
  await expect(region('김 대리').getByText('@김 대리', { exact: true })).toBeVisible()
  await person('견적 확인', '김대리')
  await expect.poll(() => body(a)).toContain('- [ ] 견적 확인 @김_대리 14:00')
  await expect(region('김 대리').locator('[data-task]')).toHaveCount(2)
  await person('견적 확인', '정서연')
  await expect.poll(() => body(a)).toContain('- [ ] 견적 확인 @정서연 14:00')

  // 끝내면 '끝낸 일'로 가고, 거기서는 되살릴 수만 있다. Esc로 고르기를 끝낸다
  await row('견적 확인').click({ modifiers: ['ControlOrMeta'] })
  await bar().getByRole('button', { name: '끝냄' }).click()
  await expect.poll(() => body(a)).toContain(`- [x] 견적 확인 ✅ ${today} @정서연`)
  await page.getByRole('tab', { name: '끝낸 일' }).click()
  await region('오늘').getByRole('button', { name: '견적 확인 고르기' }).click()
  await expect(bar().getByRole('button', { name: '날짜' })).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(bar()).toHaveCount(0)
})

test('할 일을 끌거나 Alt+화살표로 순서를 바꾸고, 다시 열어도 그대로다', async () => {
  const id = await add('회의', `- [ ] 첫째 >${today}\n- [ ] 둘째 >${today}\n- [ ] 셋째 >${today}\n- [ ] 다음 일 >${addDays(today, 1)}\n`)
  const was = await body(id)
  await nav('할 일')
  const list = region('오늘').locator('[data-task]')
  await expect(list).toHaveText([/첫째/, /둘째/, /셋째/])
  await row('셋째').dragTo(row('첫째'), { sourcePosition: { x: 200, y: 12 }, targetPosition: { x: 200, y: 4 }, steps: 6 })
  await expect(list).toHaveText([/셋째/, /첫째/, /둘째/])
  await region('오늘').getByRole('button', { name: '첫째 고르기' }).focus()
  await page.keyboard.press('Alt+ArrowDown')
  await expect(list).toHaveText([/셋째/, /둘째/, /첫째/])
  await expect(page.getByRole('button', { name: '첫째 고르기' })).toBeFocused()
  await page.keyboard.press('Alt+ArrowUp')
  await page.keyboard.press('Alt+ArrowUp')
  await expect(list).toHaveText([/첫째/, /셋째/, /둘째/])
  // 순서만 바꾸면 본문은 그대로다
  expect(await body(id)).toBe(was)
  await page.reload()
  await nav('오늘')
  await expect(page.locator('[data-stack][data-task]').first()).toContainText('첫째')
  await nav('할 일')
  await expect(list).toHaveText([/첫째/, /셋째/, /둘째/])

  // 내일 할 일 옆에 놓으면 내일로 옮긴다. 내일이 다음 주면 '이후'에 있다
  await row('셋째').dragTo(row('다음 일'), { sourcePosition: { x: 200, y: 12 }, targetPosition: { x: 200, y: 32 }, steps: 6 })
  await expect.poll(() => body(id)).toContain(`- [ ] 셋째 >${addDays(today, 1)}`)
  await expect(list).toHaveText([/첫째/, /둘째/])
})

test('기록에 시간을 정하면 오늘 시간표에 보이고, 끌거나 키보드로 옮긴다', async () => {
  const id = await add('설계 회의', '회의 내용')
  await page.evaluate(() => window.snotion.settings.set('v5_home_layout', 'plan'))
  await page.evaluate((x) => window.snotion.entries.update(x, { isFavorite: true }), id)
  await page.getByRole('navigation', { name: '사이드바' }).getByText('설계 회의').first().click()
  await page.getByRole('button', { name: '시간: 없음' }).click()
  await page.getByRole('dialog', { name: '시간 정하기' }).getByRole('textbox', { name: '시작 시간' }).fill('10시-11시 반')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: '시간: 10:00-11:30' })).toBeVisible()
  await expect.poll(() => time(id)).toBe(`${today} 10:00-11:30`)

  await nav('오늘')
  const block = page.locator(`[data-timetable] [data-ev="e:${id}"]`)
  await expect(block.getByRole('button')).toHaveAccessibleName('기록: 설계 회의, 10:00, 1시간 30분')
  // 창이 낮으면 놓을 자리가 아래쪽 알림에 가린다
  await page.locator('[data-timetable]').evaluate((el) => el.scrollIntoView())
  await block.dragTo(page.locator('[data-timetable]'), { sourcePosition: { x: 100, y: 2 }, targetPosition: { x: 200, y: 58 * 5 + 2 }, steps: 8 })
  await expect.poll(() => time(id)).toBe(`${today} 14:00-15:30`)
  await block.getByRole('button').focus()
  for (let i = 0; i < 3; i++) await page.keyboard.press('Alt+ArrowDown')
  await expect.poll(() => time(id)).toBe(`${today} 15:30-17:00`)
  await expect(block.getByRole('button')).toBeFocused()
  expect(await body(id)).toBe('회의 내용')

  // 오른쪽 단추 메뉴로 시간을 뺀다
  await block.click({ button: 'right' })
  await page.getByRole('menuitem', { name: '시간 바꾸기' }).click()
  await page.getByRole('button', { name: '시간 빼기' }).click()
  await expect(block).toHaveCount(0)
  await undo()
  await expect(block).toBeVisible()

  // 빈 칸을 눌러 회의 기록을 만든다
  await page.locator('[data-timetable]').click({ position: { x: 200, y: 58 * 2 + 10 } })
  await page.keyboard.type('업체 미팅')
  await page.getByRole('button', { name: '회의 기록 만들기' }).click()
  await expect(page.getByLabel('제목', { exact: true })).toHaveValue('업체 미팅')
  await expect(page.getByRole('button', { name: '시간: 11:00' })).toBeVisible()
  expect(await page.evaluate((d) => window.snotion.entries.journal(d).then((e) => e?.content ?? null), today)).toBeNull()
})

test('주간 시간표에서 요일과 시간을 옮긴다', async () => {
  const wd = (new Date(`${today}T12:00`).getDay() + 6) % 7
  // 이번 주 안의 다른 날
  const by = wd === 6 ? -1 : 1
  const id = await add('설계 회의', '', { startTime: '10:00', endTime: '11:00' })
  const tasks = await add('할 일 모음', `- [ ] 도면 확인 >${today}\n- [ ] 업체 전화 13:00 >${today}\n`)
  await nav('달력')
  await page.getByRole('radio', { name: '주', exact: true }).click()
  const col = (n: number): Locator => page.locator(`[data-timetable="${addDays(today, n)}"]`)
  const cell = (n: number): Locator => page.locator(`[role="gridcell"][data-date="${addDays(today, n)}"]`)
  await expect(page.locator('[data-timetable]')).toHaveCount(7)
  await expect(cell(0).getByRole('button', { name: '도면 확인' })).toBeVisible()

  // 회의를 다른 날 13시로
  await col(0).locator(`[data-ev="e:${id}"]`).dragTo(col(by), { sourcePosition: { x: 40, y: 2 }, targetPosition: { x: 50, y: 52 * 4 + 2 }, steps: 8 })
  await expect.poll(() => time(id)).toBe(`${addDays(today, by)} 13:00-14:00`)
  await expect(col(by).locator(`[data-ev="e:${id}"]`)).toBeVisible()
  // 종일 칸의 할 일을 시간표로, 시간표의 할 일을 종일 칸으로
  await cell(0).locator('[data-task]', { hasText: '도면 확인' }).dragTo(col(0), { sourcePosition: { x: 50, y: 10 }, targetPosition: { x: 50, y: 52 * 6 + 2 }, steps: 8 })
  await expect.poll(() => body(tasks)).toContain(`- [ ] 도면 확인 15:00 >${today}`)
  await col(0).locator('[data-task]', { hasText: '업체 전화' }).dragTo(cell(by), { sourcePosition: { x: 50, y: 10 }, steps: 8 })
  await expect.poll(() => body(tasks)).toContain(`- [ ] 업체 전화 >${addDays(today, by)}`)

  // 키보드로 원래 날로
  await col(by).locator(`[data-ev="e:${id}"]`).getByRole('button').focus()
  await page.keyboard.press(by > 0 ? 'Alt+ArrowLeft' : 'Alt+ArrowRight')
  await expect.poll(() => time(id)).toBe(`${today} 13:00-14:00`)
  await expect(col(0).locator(`[data-ev="e:${id}"]`).getByRole('button')).toBeFocused()
  // 날짜를 눌러 하루만 보고, 고른 단위는 다시 켜도 남는다
  await page.getByRole('button', { name: /^오늘.*하루만 보기$/ }).click()
  await expect(page.locator('[data-timetable]')).toHaveCount(1)
  await expect(page.getByRole('radio', { name: '일', exact: true })).toBeChecked()
  await page.reload()
  await nav('달력')
  await expect(page.locator('[data-timetable]')).toHaveCount(1)
})

test('달력과 시간표에서 끝낸 할 일의 시간과 맡긴 사람도 바꾼다', async () => {
  const done = `- [x] 도면 확인 ✅ ${today}`
  const was = `- [ ] 도면 확인 >${today}\n${done} >${today}\n- [x] 업체 전화 13:00 >${today}\n`
  const id = await add('할 일 모음', was)
  const setTime = async (value: string): Promise<void> => {
    await page.getByRole('dialog', { name: '시간 정하기' }).getByRole('textbox', { name: '시작 시간' }).fill(value)
    await page.keyboard.press('Enter')
  }
  // 고른 날의 할 일 목록. 이름이 같은 끝내지 않은 할 일은 건드리지 않는다
  await nav('달력')
  const finished = page.locator('[data-task][data-stack]', { has: page.getByRole('checkbox', { name: '도면 확인 완료 취소' }) })
  await finished.getByRole('button', { name: /^날짜 바꾸기/ }).click()
  await page.getByRole('menuitem', { name: '시간 정하기' }).click()
  await setTime('14:00')
  await expect.poll(() => body(id)).toBe(was.replace(done, `${done} 14:00`))
  await undo()
  await expect.poll(() => body(id)).toBe(was)
  await finished.getByRole('button', { name: /^날짜 바꾸기/ }).click()
  await page.getByRole('menuitem', { name: '맡긴 사람 정하기' }).click()
  await page.getByRole('dialog', { name: '맡긴 사람' }).getByRole('combobox').fill('정서연')
  await page.keyboard.press('Enter')
  await expect.poll(() => body(id)).toBe(was.replace(done, `${done} @정서연`))
  await undo()
  await expect.poll(() => body(id)).toBe(was)

  // 시간표의 메뉴로 바꾼다
  await page.getByRole('radio', { name: '일', exact: true }).click()
  const call = page.locator('[data-timetable] [data-ev]', { hasText: '업체 전화' })
  await call.click({ button: 'right' })
  await page.getByRole('menuitem', { name: '시간 바꾸기' }).click()
  await setTime('15:00')
  await expect.poll(() => body(id)).toContain(`- [x] 업체 전화 15:00 >${today}`)
  await call.click({ button: 'right' })
  await page.getByRole('menuitem', { name: '시간 빼기' }).click()
  await expect.poll(() => body(id)).toBe(was.replace(' 13:00', ''))
})
