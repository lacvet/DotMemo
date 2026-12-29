/** 구글 달력을 설정에서 잇고, 달력과 시간표에서 본다. 사내 모드를 켜면 사라진다. 구글은 이 컴퓨터 안의 가짜 서버다 */
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { addDays, localDate } from '../../src/shared/text'
import { fakeGoogle, type FakeGoogle } from '../unit/services/google/server'
import { launchApp } from './launch'

let root: string
let app: ElectronApplication
let page: Page
let errors: string[]
let g: FakeGoogle
const today = localDate()
const shot = async (name: string): Promise<void> => { if (process.env['SNOTION_SHOTS']) await page.screenshot({ path: join(process.env['SNOTION_SHOTS'], `${name}.png`) }) }
const command = (id: string, arg?: string): Promise<void> => app.evaluate(({ BrowserWindow }, a) => BrowserWindow.getAllWindows()[0]!.webContents.send('snotion:event', 'command', a), { id, arg })
const layout = (name: '일지' | '계획표'): Promise<void> => page.getByRole('radiogroup', { name: '오늘 화면의 배치' }).getByRole('radio', { name }).click()
test.use({ actionTimeout: 6000 })
test.beforeEach(async () => {
  root = mkdtempSync(join(tmpdir(), 'snotion-google-e2e-'))
  mkdirSync(join(root, 'data'))
  g = await fakeGoogle()
  g.events = {
    'me@example.com': [
      { id: 'a', summary: '납품 회의', location: '3층 회의실', start: { dateTime: `${today}T10:00:00` }, end: { dateTime: `${today}T11:30:00` } },
      { id: 'b', summary: '전시회 참관', start: { date: today }, end: { date: addDays(today, 2) } }
    ],
    team: []
  }
  process.env['SNOTION_GOOGLE'] = g.url
  try { ({ app, page, errors } = await launchApp(join(root, 'data'))) } finally { delete process.env['SNOTION_GOOGLE'] }
  await page.waitForFunction(() => (window as { __snotionReady?: boolean }).__snotionReady)
  await page.evaluate((d) => window.snotion.entries.create({ title: '자재 확인', content: '- 볼트\n', entryDate: d }), today)
  await app.evaluate(({ shell }) => { shell.openExternal = async (url) => { (globalThis as { opened?: string }).opened = url } })
})
test.afterEach(async () => {
  expect(errors).toEqual([])
  await app.close()
  await g.close()
  rmSync(root, { recursive: true, force: true })
})

test('설정에서 이으면 달력, 주간 표, 오늘 시간표에 보이고, 사내 모드를 켜면 사라진다', async () => {
  await command('settings', 'company')
  const box = page.getByRole('dialog', { name: '설정' })
  await box.getByLabel('클라이언트 ID').fill('client-1')
  await box.getByLabel('클라이언트 보안 비밀번호').fill('secret-1')
  await shot('google-connect')
  await box.getByRole('button', { name: '구글 계정 잇기' }).click()
  await expect(box.getByRole('status')).toContainText('브라우저에서')
  // 사용자가 브라우저에서 로그인한다
  await expect.poll(() => app.evaluate(() => (globalThis as { opened?: string }).opened ?? '')).toContain('/sign?')
  expect(await g.browse(await app.evaluate(() => (globalThis as { opened?: string }).opened!))).toContain('DotMemo로 돌아가세요')
  const list = box.getByRole('list', { name: '보일 달력' })
  await expect(list.getByRole('switch', { name: '내 달력' })).toBeChecked()
  await expect(list.getByRole('switch', { name: '팀 달력' })).not.toBeChecked()
  await shot('google-on')
  await page.keyboard.press('Escape')

  await command('go_calendar')
  const month = page.getByRole('main')
  const cell = month.locator(`[role=gridcell][data-date="${today}"]`)
  await expect(cell.getByRole('button', { name: /구글 일정: 납품 회의/ })).toBeVisible()
  await expect(cell.getByRole('button', { name: /구글 일정: 전시회 참관/ })).toBeVisible()
  await cell.getByRole('button', { name: /납품 회의/ }).click()
  const side = page.getByRole('complementary', { name: /상세/ })
  await expect(side.getByText('10:00 – 11:30 · 3층 회의실')).toBeVisible()
  await shot('google-month')

  await month.getByRole('radio', { name: '주', exact: true }).or(month.getByRole('button', { name: '주', exact: true })).first().click()
  const block = month.getByRole('button', { name: /구글 일정: 납품 회의/ })
  await expect(block).toBeVisible()
  await shot('google-week')
  // 구글의 일정은 옮길 수 없다. 누르면 기록으로 만들 수 있다
  await block.focus()
  await page.keyboard.press('Alt+ArrowDown')
  await expect(block).toHaveAccessibleName(/10:00/)
  await block.click()
  await page.getByRole('menuitem', { name: '회의 기록 만들기' }).click()
  await expect.poll(() => page.evaluate((d) => window.snotion.entries.list({ dateFrom: d, dateTo: d }).then((l) => l.filter((e) => e.title === '납품 회의').map((e) => [e.startTime, e.endTime])), today)).toEqual([['10:00', '11:30']])

  // 만든 기록이 열린 뒤에 옮겨 간다
  await expect(page.getByRole('tab', { name: '납품 회의', selected: true })).toBeVisible()
  await command('go_home')
  // 일지형에는 ‘오늘 일정’에, 계획표형에는 시간표에 보인다
  await expect(page.getByRole('region', { name: '오늘 일정' }).getByRole('button', { name: /구글 일정 납품 회의/ })).toBeVisible()
  await shot('google-today')
  await layout('계획표')
  await expect(page.locator('[data-timetable]').getByRole('button', { name: /구글 일정: 납품 회의/ })).toBeVisible()
  await shot('google-plan')

  const asked = g.seen.length
  await page.evaluate(() => window.snotion.settings.set('v5_company_mode', 'true'))
  await expect(page.getByRole('button', { name: /구글 일정/ })).toHaveCount(0)
  await command('settings', 'company')
  await expect(box.getByText('사내 모드에서는 구글에 연결하지 않습니다')).toBeVisible()
  await expect(box.getByRole('button', { name: '구글 계정 잇기' })).toHaveCount(0)
  // 막힌 채로도 이 컴퓨터에 둔 것을 지울 수 있다. 누르기 전에는 묻는다
  await box.getByRole('button', { name: '끊기' }).click()
  await page.getByRole('button', { name: '취소' }).last().click()
  expect(g.seen).toHaveLength(asked)
  await page.evaluate(() => window.snotion.settings.set('v5_company_mode', 'false'))
  await box.getByRole('button', { name: '끊기' }).click()
  await page.getByRole('alertdialog').or(page.getByRole('dialog', { name: /끊을까요/ })).getByRole('button', { name: '끊기' }).click()
  await expect(box.getByRole('button', { name: '구글 계정 잇기' })).toBeVisible()
  expect(g.seen.at(-1)!.path).toBe('/revoke')
  // 구글에 보낸 것은 읽기뿐이다. 앱의 기록은 어디에도 없다
  expect(JSON.stringify(g.seen.map((x) => [x.path, x.form.toString()]))).not.toMatch(/볼트|자재/)
  expect(g.seen.filter((x) => x.form.size).map((x) => x.path).every((p) => p === '/token' || p === '/revoke')).toBe(true)
})

test('이은 적이 없으면 구글에 아무것도 보내지 않는다', async () => {
  await command('go_calendar')
  await expect(page.getByRole('main').getByRole('grid')).toBeVisible()
  await command('go_home')
  await layout('계획표')
  await expect(page.locator('[data-timetable]')).toBeVisible()
  expect(g.seen).toEqual([])
})
