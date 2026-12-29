/** 항목마다 우클릭 메뉴, 그리고 달력의 연차 */
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Locator, type Page } from '@playwright/test'
import { leaveYear, readLeave, yearOf } from '../../src/shared/leave'
import { addDays, localDate } from '../../src/shared/text'
import { PUBLIC_DAYS } from '../../src/shared/workdays'
import { launchApp } from './launch'

const today = localDate()
/** 이번 달의 평일 이틀. 기준일에 걸치지 않게 8일 뒤에서 고른다 */
const plain = Array.from({ length: 20 }, (_, i) => `${today.slice(0, 8)}${String(i + 8).padStart(2, '0')}`).filter((d) => !PUBLIC_DAYS.markOf(d) && !PUBLIC_DAYS.isOff(d) && d !== today)
const [one, two] = plain as [string, string]
let dir: string
let app: ElectronApplication
let page: Page
let errors: string[]
test.use({ actionTimeout: 5000 })
test.beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'snotion-menu-'))
  ;({ app, page, errors } = await launchApp(dir))
  await nav('오늘').waitFor()
})
test.afterEach(async () => {
  expect(errors).toEqual([])
  await app.close()
  rmSync(dir, { recursive: true, force: true })
})
/** 할 일 단추의 이름에는 개수가 붙는다 */
const nav = (name: string): Locator => page.getByRole('navigation', { name: '사이드바' }).getByRole('button', { name: new RegExp(`^${name}( \\d+)?$`) }).first()
const cell = (d: string): Locator => page.locator(`[role="gridcell"][data-date="${d}"]`)
const pick = (name: string | RegExp): Promise<void> => page.getByRole('menuitem', { name }).click()
/** 연차의 종류. 하나를 고르는 줄이다 */
const pickLeave = (name: RegExp): Promise<void> => page.getByRole('menuitemradio', { name }).click()
const book = async (): Promise<ReturnType<typeof readLeave>> => readLeave(await page.evaluate(() => window.snotion.views.list('leave')))
const said = async (): Promise<string[]> => (await book()).days.map((d) => [d.date, d.kind, d.memo].filter(Boolean).join(' '))
const add = (content: string, title = '업무'): Promise<string> => page.evaluate((e) => window.snotion.entries.create(e).then((x) => x.id), { title, content })
const body = (id: string): Promise<string> => page.evaluate((x) => window.snotion.entries.get(x).then((e) => e!.content), id)

test('날짜를 우클릭해 연차와 반차를 넣고, 바꾸고, 메모하고, 되돌린다', async () => {
  await nav('달력').click()
  await cell(one).click({ button: 'right', position: { x: 12, y: 60 } })
  await pickLeave(/^오전 반차/)
  await expect.poll(said).toEqual([`${one} am`])
  await expect(cell(one).locator('[data-kind="leave"]')).toHaveText('오전 반차')
  // 항목 위에서 열어도 같은 메뉴고, 지금 것에 표시가 있다
  await cell(one).locator('[data-kind="leave"]').click({ button: 'right' })
  await expect(page.getByRole('menuitemradio', { name: /^오전 반차/ })).toHaveAttribute('aria-checked', 'true')
  await pick('연차 메모…')
  await page.getByPlaceholder('예: 가족 여행').fill('병원')
  await page.keyboard.press('Enter')
  await expect.poll(said).toEqual([`${one} am 병원`])
  await cell(one).locator('[data-kind="leave"]').click({ button: 'right' })
  await pickLeave(/^연차/)
  await expect.poll(said).toEqual([`${one} day 병원`])
  // 알림은 최신이 맨 뒤다. 그 알림이 뜬 뒤에 누른다
  await page.getByText(/ 연차를 넣었습니다\.$/).last().locator('..').getByRole('button', { name: '실행 취소' }).click()
  await expect.poll(said).toEqual([`${one} am 병원`])
  await expect(cell(one).locator('[data-kind="leave"]')).toHaveText('오전 반차 병원')
  // 키로 다음 날에 옮긴다
  await cell(one).locator('[data-kind="leave"]').focus()
  await page.keyboard.press('Alt+ArrowRight')
  await expect.poll(said).toEqual([`${addDays(one, 1)} am 병원`])
  await cell(addDays(one, 1)).locator('[data-kind="leave"]').click({ button: 'right' })
  await pick('연차 지우기')
  await expect.poll(said).toEqual([])
})

test('쓴 개수와 남은 개수를 3월 1일부터 1년으로 세고, 여러 날을 한꺼번에 넣는다', async () => {
  await page.evaluate((ds) => Promise.all(ds.map((d) => window.snotion.views.save({ id: `v5-leave:${d}`, scope: 'leave', name: '연차', type: 'list', sortOrder: 0, config: { leave: { date: d, kind: 'day' } } }))), [one, `${yearOf(one, '03-01')}-02-20`])
  await nav('달력').click()
  await page.getByRole('button', { name: /^연차 .*일 씀$|^연차$/ }).first().click()
  const panel = page.getByRole('region', { name: '연차', exact: true })
  const sum = async (): Promise<void> => {
    const y = leaveYear(await book(), yearOf(today, (await book()).start), today)
    await expect(panel.locator('[data-leave="used"]')).toHaveText(`${y.used}일`)
    await expect(panel.locator('[data-leave="planned"]')).toHaveText(`${y.planned}일`)
    await expect(panel.locator('[data-leave="left"]')).toHaveText(y.left === null ? '–' : `${y.left}일`)
  }
  // 2월 20일의 것은 앞 해에 든다
  await expect(panel.getByRole('listitem')).toHaveCount(1)
  await sum()
  await panel.getByRole('spinbutton').fill('15')
  await page.keyboard.press('Enter')
  await expect.poll(async () => (await book()).given.get(yearOf(today, '03-01'))).toBe(15)
  await sum()
  await panel.getByRole('button', { name: '여러 날 한꺼번에 넣기' }).click()
  await panel.getByLabel('첫날').fill(one)
  await panel.getByLabel('마지막 날').fill(addDays(one, 7))
  await panel.getByRole('button', { name: '넣기', exact: true }).click()
  const want = Array.from({ length: 8 }, (_, i) => addDays(one, i)).filter((d) => d === one || !PUBLIC_DAYS.isOff(d))
  await expect.poll(async () => (await book()).days.map((d) => d.date).filter((d) => d >= one)).toEqual(want)
  await sum()
  // 한 해의 시작을 1월로 바꾸면 2월 20일까지 센다
  await panel.getByRole('button', { name: '시작하는 달' }).click()
  await page.getByRole('menuitem', { name: '1월', exact: true }).click()
  await expect.poll(async () => (await book()).start).toBe('01-01')
  await sum()
})

test('할 일과 휴지통의 줄에도 우클릭 메뉴가 있고, 글쇠로도 연다', async () => {
  const id = await add(`- [ ] 견적 보내기 >${today}\n- [ ] 날짜 없는 일`)
  await nav('할 일').click()
  const row = page.locator('[data-task]').filter({ hasText: '견적 보내기' })
  await row.click({ button: 'right' })
  await pick('내일')
  await expect.poll(() => body(id)).toContain(`>${addDays(today, 1)}`)
  // 줄이 다른 묶음으로 옮겨 간 뒤에 초점을 둔다
  await expect(row.getByRole('button', { name: /^날짜 바꾸기, 지금/ })).toBeVisible()
  await row.getByRole('button', { name: '견적 보내기', exact: true }).focus()
  await page.keyboard.press('Shift+F10')
  await pick('완료')
  await expect.poll(() => body(id)).toContain('- [x] 견적 보내기')
  // 기록을 휴지통에 넣고 줄에서 되살린다
  await page.evaluate((x) => window.snotion.entries.remove([x]), id)
  await nav('휴지통').click()
  await page.locator(`[data-trash-id="${id}"]`).click({ button: 'right' })
  await pick('복원')
  await expect.poll(() => page.evaluate((x) => window.snotion.entries.get(x).then((e) => e?.deletedAt ?? null), id)).toBe(null)
})

test('달력에서 기록은 기록 메뉴, 할 일은 할 일 메뉴, 빈 곳은 날짜 메뉴가 열린다', async () => {
  await page.evaluate((d) => window.snotion.entries.create({ title: '회의 메모', content: '', entryDate: d }), one)
  await add(`- [ ] 자료 정리 >${one}`, '할 일 모음')
  await nav('달력').click()
  await cell(one).locator('[data-kind="entry"]').click({ button: 'right' })
  await expect(page.getByRole('menuitem', { name: '휴지통으로 이동' })).toBeVisible()
  await page.keyboard.press('Escape')
  await cell(one).locator('[data-kind="task"]').click({ button: 'right' })
  await expect(page.getByRole('menuitem', { name: '글 복사' })).toBeVisible()
  await page.keyboard.press('Escape')
  await cell(two).click({ button: 'right', position: { x: 12, y: 60 } })
  await expect(page.getByRole('menuitem', { name: '이 날에 새 기록' })).toBeVisible()
  await pick('이 날 보기')
  await expect(page.getByRole('heading', { level: 1 })).toContainText(`${Number(two.slice(8))}일`)
})

test('이어서 쉬는 날은 하나의 띠로 보이고, 좁은 칸에서도 일정의 이름이 보인다', async () => {
  // 한 줄에 이어진 사흘: 이번 달 둘째 주의 월·화·수
  const first = Array.from({ length: 7 }, (_, i) => `${today.slice(0, 8)}${String(i + 8).padStart(2, '0')}`).find((d) => new Date(d).getUTCDay() === 1)!
  const days = [0, 1, 2].map((i) => addDays(first, i))
  await page.evaluate((ds) => Promise.all(ds.map((d) => window.snotion.views.save({ id: `v5-leave:${d}`, scope: 'leave', name: '연차', type: 'list', sortOrder: 0, config: { leave: { date: d, kind: 'day', memo: '여행' } } }))), days)
  const at = addDays(first, 3)
  await page.evaluate(async (d) => { const e = await window.snotion.entries.create({ title: '업체 미팅', content: '', entryDate: d }); await window.snotion.entries.update(e.id, { startTime: '14:00' }) }, at)
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.setSize(720, 760))
  await page.evaluate(() => window.snotion.settings.set('v5_sidebar', ''))
  await page.keyboard.press('Escape')
  if (await nav('달력').isVisible()) await nav('달력').click()
  else { await page.getByRole('button', { name: /사이드바 (열기|보이기|펼치기)/ }).first().click(); await nav('달력').click(); await page.keyboard.press('Escape') }
  const bars = days.map((d) => cell(d).locator('[data-kind="leave"]'))
  await expect(bars[2]!).toBeAttached()
  const boxes = await Promise.all(bars.map(async (b) => (await b.boundingBox())!))
  for (const i of [0, 1]) {
    expect(Math.abs(boxes[i + 1]!.x - boxes[i]!.x - boxes[i]!.width)).toBeLessThan(2)
    expect(boxes[i + 1]!.height).toBe(boxes[i]!.height)
  }
  // 이름은 띠의 첫 칸에만 보이고, 읽어 주는 이름은 칸마다 있다
  await expect(bars[1]!.locator('span')).toBeHidden()
  await expect(bars[1]!).toHaveAccessibleName(/연차.*여행/)
  const meet = cell(at).locator('[data-kind="entry"]')
  expect(await meet.locator('span').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  await expect(meet.locator('time')).toBeVisible()
  const [title, add] = [await page.getByRole('heading', { level: 1 }).boundingBox(), await page.getByRole('button', { name: '새 기록', exact: true }).last().boundingBox()]
  expect(Math.abs(title!.y + title!.height / 2 - add!.y - add!.height / 2)).toBeLessThan(12)
})
