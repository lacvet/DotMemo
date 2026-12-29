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
  dir = mkdtempSync(join(tmpdir(), 'snotion-daily-'))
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
const entries = () => page.evaluate(() => window.snotion.entries.list({}))
const todays = async (): Promise<string> => {
  const e = (await entries()).find((x) => x.entryDate.startsWith(today))
  return e ? ((await page.evaluate((id) => window.snotion.entries.get(id), e.id))?.content ?? '') : ''
}

test('오늘 화면에서 할 일을 적으면 날짜를 알아듣고, 반복 할 일은 끝낼 때 다음 할 일이 생긴다', async () => {
  // 첫 실행 안내 대신 오늘 화면을 보려면 기록이 하나 있어야 한다
  await page.evaluate((d) => window.snotion.entries.create({ title: d, entryDate: d }), today)
  await nav('오늘')
  const input = page.getByRole('combobox', { name: '할 일 추가' })
  await input.fill('내일까지 견적서')
  await input.press('Enter')
  await expect(input).toHaveValue('')
  await expect.poll(todays).toContain(`- [ ] 견적서 >${addDays(today, 1)}`)
  await page.getByRole('button', { name: '실행 취소' }).last().click()
  await expect.poll(todays).not.toContain('견적서')

  await input.fill('매일 일지 쓰기')
  await input.press('Enter')
  const row = page.locator('div[data-task]', { hasText: '일지 쓰기' })
  await expect(row).toHaveCount(1)
  await row.getByRole('checkbox').click()
  await expect.poll(todays).toContain(`- [ ] 일지 쓰기 (매일) >${addDays(today, 1)}\n- [x] 일지 쓰기 ✅ ${today} (매일) >${today}`)
  await expect(page.getByText(/다음 할 일은 내일/)).toBeVisible()
  await page.getByRole('button', { name: '실행 취소' }).last().click()
  await expect.poll(todays).toContain(`- [ ] 일지 쓰기 (매일) >${today}`)
  expect(await todays()).not.toContain(addDays(today, 1))
})

test('본문에서 반복을 고르고 체크하면 다음 할 일이 생긴다', async () => {
  await page.evaluate((d) => window.snotion.entries.create({ title: d, entryDate: d, content: '- [ ] 보고\n' }), today)
  await page.keyboard.press('ControlOrMeta+t')
  await page.locator('[data-body] li p').click()
  await page.keyboard.press('End')
  await page.keyboard.type(' >매일')
  await expect(page.getByRole('option', { name: /매일/ })).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(page.locator('[data-body] .repeat')).toHaveText('(매일)')
  await page.locator('[data-body] li > input').click()
  await expect(page.locator('[data-body] li')).toHaveCount(2)
  await expect.poll(todays).toBe(`- [ ] 보고 (매일) >${addDays(today, 1)}\n- [x] 보고 ✅ ${today} (매일) >${today}\n`)
  await page.keyboard.press('ControlOrMeta+z')
  await expect(page.locator('[data-body] li')).toHaveCount(1)
})

test('오늘 일지를 열자마자 본문을 누르면 누른 자리에 커서가 있고, 누르지 않으면 글 끝에 있다', async () => {
  await page.evaluate((d) => window.snotion.entries.create({ title: d, entryDate: d, content: '- [ ] 보고\n' }), today)
  const li = page.locator('[data-body] li p')
  const inList = (): Promise<boolean> => page.evaluate(() => !!document.getSelection()?.anchorNode?.parentElement?.closest('li'))
  await page.keyboard.press('ControlOrMeta+t')
  await expect(page.locator('[data-body] .prose')).toBeFocused()
  expect(await inList()).toBe(false)
  const at = (await li.boundingBox())!
  for (let i = 0; i < 5; i++) {
    await nav('할 일')
    await expect(li).toHaveCount(0)
    await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2)
    await page.keyboard.press('ControlOrMeta+t')
    await li.waitFor()
    // 위치를 다시 재지 않고 바로 눌러야 커서를 끝으로 보내기 전에 닿는다
    await page.mouse.down()
    await page.mouse.up()
    await page.waitForTimeout(80)
    expect(await inList()).toBe(true)
  }
})

test('본문의 할 일에 적은 내일 14시를 알아듣고, 고를 때만 바꾼다', async () => {
  const id = await page.evaluate((d) => window.snotion.entries.create({ title: '업무', entryDate: d, content: '- [ ] 할 일\n' }), today).then((e) => e.id)
  const body = () => page.evaluate((x) => window.snotion.entries.get(x).then((e) => e?.content), id)
  await nav('모든 기록')
  await page.locator(`[data-entry-id="${id}"]`).first().click()
  await page.locator('[data-body] li p').click()
  await page.keyboard.press('End')
  for (let i = 0; i < 3; i++) await page.keyboard.press('Backspace')
  await page.keyboard.type('내일 14시 업체 전화')
  // 알아들은 것은 옅은 글씨로만 보이고 본문은 적은 그대로다
  const line = page.locator('[data-body] li p')
  await expect(line).toHaveAttribute('data-read', '> 내일 14:00')
  await expect.poll(body).toBe('- [ ] 내일 14시 업체 전화\n')
  await page.keyboard.type(' >')
  await expect(page.getByRole('option').first()).toContainText('내일 14:00')
  await page.keyboard.press('Enter')
  await expect.poll(body).toBe(`- [ ] 업체 전화 14:00 >${addDays(today, 1)}\n`)
  await page.keyboard.press('ControlOrMeta+z')
  await expect.poll(body).toBe('- [ ] 내일 14시 업체 전화 >\n')
  await page.keyboard.press('ControlOrMeta+Shift+z')
  await expect.poll(body).toBe(`- [ ] 업체 전화 14:00 >${addDays(today, 1)}\n`)
  await nav('할 일')
  await expect(page.locator('div[data-task]', { hasText: '업체 전화' })).toContainText('내일')
})

test('새 회의를 바로 시작하고, 다음 회의로 못 끝낸 할 일을 골라 옮겼다 되돌린다', async () => {
  const was = '## 할 일\n- [ ] 도면 검토\n- [ ] 견적 확인\n- [x] 끝난 일\n\n지난 메모\n'
  const last = addDays(today, -7)
  const old = await page.evaluate((d) => window.snotion.entries.create({ title: `주간 회의 ${d}`, entryDate: d, startTime: '14:00', endTime: '15:00', content: '' }), last).then((e) => e.id)
  await page.evaluate(([id, content]) => window.snotion.entries.update(id!, { content }), [old, was])
  const body = (id: string) => page.evaluate((x) => window.snotion.entries.get(x).then((e) => e?.content), id)
  await nav('오늘')
  await page.getByRole('button', { name: '다른 새 기록' }).click()
  await page.getByRole('menuitem', { name: '새 회의' }).click()
  // 제목에 커서가 있어 바로 적는다
  await expect(page.getByLabel('제목', { exact: true })).toBeFocused()
  await page.keyboard.type('공정 점검')
  await expect(page.locator('[data-body]')).toContainText('결정 사항')
  await expect.poll(async () => (await entries()).find((e) => e.title === '공정 점검')).toMatchObject({ entryDate: today, startTime: expect.stringMatching(/:(00|30)$/), endTime: expect.any(String) })

  await nav('모든 기록')
  await page.locator(`[data-entry-id="${old}"]`).first().click({ button: 'right' })
  await page.getByRole('menuitem', { name: '다음 회의 쓰기' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('checkbox')).toHaveCount(3)
  await dialog.getByRole('checkbox', { name: '견적 확인' }).uncheck()
  await dialog.getByRole('button', { name: '1개 가져오기' }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByLabel('제목', { exact: true })).toHaveValue(`주간 회의 ${today}`)
  const made = (await entries()).find((e) => e.title === `주간 회의 ${today}`)!.id
  const next = await body(made)
  expect(next).toMatch(new RegExp(`^지난 회의: \\[\\[주간 회의 ${last}\\]\\]\\n`))
  expect(next).toMatch(/## 할 일\n\n- \[ \] 도면 검토\n$/)
  await expect(page.locator('[data-body] li', { hasText: '도면 검토' })).toBeVisible()
  expect(await body(old)).toBe(was.replace('- [ ] 도면 검토', `- 도면 검토 → [[주간 회의 ${today}]]`))
  await page.getByRole('button', { name: '실행 취소' }).last().click()
  await expect.poll(() => body(old)).toBe(was)
  expect(await body(made)).toMatch(/## 할 일\n\n- \[ \] \n$/)
})

test('빈 기록이 있으면 새 기록은 그 기록을 연다', async () => {
  const count = async (): Promise<number> => (await entries()).length
  await page.keyboard.press('ControlOrMeta+n')
  await expect.poll(count).toBe(1)
  await nav('모든 기록')
  await page.keyboard.press('ControlOrMeta+n')
  await expect(page.locator('[data-body]')).toBeVisible()
  expect(await count()).toBe(1)
})

test('달력에 공휴일을 보이고 설정으로 끈다', async () => {
  await page.evaluate((d) => window.snotion.entries.create({ title: d, entryDate: d }), today)
  // 달력은 오늘에서 시작하므로 공휴일이 있는 달까지 넘긴다
  await nav('달력')
  const holiday = page.locator('[data-off="true"]').first()
  for (let i = 0; i < 6 && !(await holiday.count()); i++) await page.getByRole('button', { name: '다음 달' }).first().click()
  await expect(holiday).toBeVisible()
  await page.evaluate(() => window.snotion.settings.set('v5_holidays', 'false'))
  await expect(page.locator('[data-off="true"]')).toHaveCount(0)
})

test('팔레트는 최근에 쓴 명령을 맨 위에 보인다', async () => {
  const palette = page.getByRole('dialog')
  await page.keyboard.press('ControlOrMeta+Shift+p')
  await palette.getByRole('combobox').fill('>달력')
  await page.keyboard.press('Enter')
  await expect(palette).toHaveCount(0)
  await page.keyboard.press('ControlOrMeta+Shift+p')
  await expect(palette.getByText('최근', { exact: false }).first()).toBeVisible()
  await expect(palette.getByRole('option').first()).toContainText('달력')
})

test('빠른 메모에서 할 일을 한 줄에 하나씩 남긴다', async () => {
  await page.evaluate((d) => window.snotion.entries.create({ title: d, entryDate: d }), today)
  await nav('오늘')
  const [w] = await Promise.all([app.waitForEvent('window'), page.keyboard.press('ControlOrMeta+Shift+n')])
  await w.getByRole('button', { name: '저장할 곳', exact: true }).click()
  await w.getByRole('menuitem', { name: '할 일', exact: true }).click()
  await w.getByLabel('메모 내용').fill('내일 회신\n매일 점검')
  await w.getByRole('button', { name: '저장', exact: true }).click()
  await expect.poll(todays).toContain(`- [ ] 회신 >${addDays(today, 1)}\n- [ ] 점검 (매일) >${today}`)
})

test('할 일 화면에서 바로 더하고, 지난 일을 모두 오늘로 옮겼다 되돌린다', async () => {
  const late = [addDays(today, -3), addDays(today, -1)]
  await page.evaluate(([d, a, b]) => window.snotion.entries.create({ title: d, entryDate: d!, content: `- [ ] 견적 >${a}\n- [ ] 회신 >${b}\n` }), [today, ...late])
  await nav('할 일')
  const input = page.getByRole('combobox', { name: '할 일 추가' })
  await input.fill('자료 정리')
  await input.press('Enter')
  await expect(page.getByRole('region', { name: '오늘' }).getByText('자료 정리')).toBeVisible()
  await page.getByRole('button', { name: '모두 오늘로' }).click()
  await expect(page.getByRole('region', { name: '지남' })).toHaveCount(0)
  await expect.poll(todays).toContain(`- [ ] 견적 >${today}\n- [ ] 회신 >${today}`)
  await page.getByRole('button', { name: '실행 취소' }).last().click()
  await expect.poll(todays).toContain(`- [ ] 견적 >${late[0]}\n- [ ] 회신 >${late[1]}`)
})

test('따로 연 창에서 막 쓴 글도 저장한 뒤 할 일을 더하고, 점검하는 동안 그 창의 편집을 막는다', async () => {
  const id = await page.evaluate((d) => window.snotion.entries.create({ title: d, entryDate: d, content: '처음\n' }).then((e) => e.id), today)
  await nav('오늘')
  const [w] = await Promise.all([app.waitForEvent('window'), page.evaluate((x) => window.snotion.window.openEntry(x), id)])
  await w.locator('[data-body] p').first().click()
  await w.keyboard.press('End')
  await w.keyboard.type(' 창에서 쓴 글')
  const input = page.getByRole('combobox', { name: '할 일 추가' })
  await input.fill('회신')
  await input.press('Enter')
  await expect.poll(todays).toBe(`처음 창에서 쓴 글\n\n- [ ] 회신 >${today}\n`)
  await expect(w.locator('[data-body] li')).toHaveCount(1)
  await expect(w.getByText('바뀐 본문 불러오기')).toHaveCount(0)

  const progress = (percent: number): Promise<void> =>
    app.evaluate(({ BrowserWindow }, p) => { for (const x of BrowserWindow.getAllWindows()) x.webContents.send('snotion:event', 'progress', { task: 'maintenance', percent: p, message: '' }) }, percent)
  await progress(10)
  await expect(w.getByRole('dialog', { name: '데이터베이스를 점검하는 중' })).toBeVisible()
  await w.keyboard.press('Escape')
  await expect(w.getByRole('dialog')).toBeVisible()
  await progress(100)
  await expect(w.getByRole('dialog')).toHaveCount(0)
  await page.evaluate(() => window.snotion.backup.runMaintenance())
  await expect(w.getByRole('dialog')).toHaveCount(0)
})
