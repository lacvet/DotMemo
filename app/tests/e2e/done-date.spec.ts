/** 할 일을 끝낸 날: 적기, 되돌리기, '끝낸 일', 보고서 */
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Locator, type Page } from '@playwright/test'
import { addDays, localDate } from '../../src/shared/text'
import { launchApp } from './launch'

const today = localDate()
const day = (n: number): string => addDays(today, -n)
let dir: string
let app: ElectronApplication
let page: Page
let errors: string[]
test.use({ actionTimeout: 5000 })
test.beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'snotion-done-'))
  ;({ app, page, errors } = await launchApp(dir))
  await page.getByRole('navigation', { name: '사이드바' }).waitFor()
})
test.afterEach(async () => {
  expect(errors).toEqual([])
  await app.close()
  rmSync(dir, { recursive: true, force: true })
})
const add = (title: string, daysAgo: number, content: string): Promise<string> =>
  page.evaluate((d) => window.snotion.entries.create(d).then((e) => e.id), { title, content, entryDate: day(daysAgo) })
const body = (id: string): Promise<string | undefined> => page.evaluate((x) => window.snotion.entries.get(x).then((e) => e?.content), id)
const nav = (label: string): Promise<void> => page.getByRole('navigation', { name: '사이드바' }).getByRole('button', { name: new RegExp(`^${label}( \\d+)?$`) }).first().click()
const region = (name: string): Locator => page.getByRole('region', { name, exact: true })
const row = (text: string): Locator => page.locator('[data-task]', { hasText: text })
const undo = (): Promise<void> => page.getByRole('button', { name: '실행 취소' }).last().click()
const openEntry = (id: string): Promise<void> => app.evaluate(({ BrowserWindow }, arg) => BrowserWindow.getAllWindows()[0]!.webContents.send('snotion:event', 'command', { id: 'open_entry', arg }), id)

test("끝낸 일을 끝낸 날로 나누고, 끝낸 날을 바꾸고, 되돌리면 원래 글이다", async () => {
  const src = `- [ ] 업체 전화 @정서연 14:00 >${today}\r\n- [ ] 메일  보내기\r\n- [x] 지난 일 ✅ ${day(30)}\r\n- [x] 옛날 일 >${day(40)}\r\n- [x] 날짜도 없는 일`
  const id = await add('업무', 40, src)
  await nav('할 일')
  await page.getByRole('checkbox', { name: '업체 전화 완료' }).click()
  await page.getByRole('checkbox', { name: '메일 보내기 완료' }).click()
  await expect.poll(() => body(id)).toContain(`- [x] 업체 전화 ✅ ${today} @정서연 14:00 >${today}\r\n- [x] 메일  보내기 ✅ ${today}\r\n`)

  await page.getByRole('tab', { name: '끝낸 일' }).click()
  await expect(region('오늘').locator('[data-task]')).toHaveCount(2)
  await expect(region('그 전').locator('[data-task]')).toHaveText([/지난 일/])
  await expect(region('끝낸 날 없음').locator('[data-task]')).toHaveText([/옛날 일/])
  await expect(page.getByText('✅')).toHaveCount(0)

  await row('메일 보내기').getByRole('button', { name: /끝낸 날 바꾸기/ }).click()
  await page.getByRole('menuitem', { name: '날짜 선택…' }).click()
  const ask = page.getByRole('dialog', { name: '끝낸 날' })
  await ask.getByRole('textbox').fill('내일')
  await page.keyboard.press('Enter')
  await expect(ask.getByRole('alert')).toHaveText('오늘이나 지난 날짜를 고르세요.')
  await ask.getByRole('textbox').fill(day(20))
  await page.keyboard.press('Enter')
  await expect.poll(() => body(id)).toContain(`- [x] 메일  보내기 ✅ ${day(20)}\r\n`)
  await expect(region('그 전').locator('[data-task]')).toHaveText([/메일 {2}보내기/, /지난 일/])
  await undo()
  await expect(region('오늘').locator('[data-task]')).toHaveCount(2)

  await row('옛날 일').getByRole('button', { name: /끝낸 날 적기/ }).click()
  await page.getByRole('menuitem', { name: '어제' }).click()
  await expect.poll(() => body(id)).toContain(`- [x] 옛날 일 ✅ ${day(1)} >${day(40)}\r\n`)
  await undo()
  await expect.poll(() => body(id)).toContain(`- [x] 옛날 일 >${day(40)}\r\n`)

  // 다시 할 일로 바꿨다가 되돌리면 끝낸 날까지 돌아온다
  await page.getByRole('checkbox', { name: '지난 일 완료 취소' }).click()
  await expect.poll(() => body(id)).toContain('- [ ] 지난 일\r\n')
  await undo()
  await expect.poll(() => body(id)).toContain(`- [x] 지난 일 ✅ ${day(30)}\r\n`)
  for (const t of ['업체 전화', '메일 보내기']) {
    await page.getByRole('checkbox', { name: `${t} 완료 취소` }).click()
    await expect(row(t)).toHaveCount(0)
  }
  await expect.poll(() => body(id)).toBe(src)
})

test('편집기에서 끝내면 끝낸 날이 옅게 보이고, Ctrl+Z 한 번으로 돌아간다. 설정을 끄면 적지 않는다', async () => {
  const src = '- [ ] 업체  전화 @정서연 14:00\n- [ ] 메일\n'
  const id = await add('업무', 0, src)
  await openEntry(id)
  const doc = page.locator('[data-body] .prose').first()
  await doc.locator('li input').first().click()
  await expect.poll(() => body(id)).toBe(`- [x] 업체  전화 ✅ ${today} @정서연 14:00\n- [ ] 메일\n`)
  const mark = doc.locator('.finished')
  await expect(mark).toHaveAttribute('data-text', '오늘 끝냄')
  await expect(mark).toHaveCSS('font-size', '0px')
  // 그 줄을 고칠 때는 적힌 그대로 보인다
  await doc.locator('li p').first().click()
  await expect(mark).not.toHaveCSS('font-size', '0px')
  await page.keyboard.press('ControlOrMeta+z')
  await expect.poll(() => body(id)).toBe(src)

  await page.keyboard.press('ControlOrMeta+,')
  const settings = page.getByRole('dialog', { name: '설정' })
  await settings.getByLabel('설정 찾기').fill('끝낸 날')
  await settings.getByRole('switch', { name: '할 일을 끝낸 날 적기' }).click()
  await expect(settings.getByRole('switch', { name: '할 일을 끝낸 날 적기' })).not.toBeChecked()
  await page.keyboard.press('Escape')
  await expect(settings).toBeHidden()
  await doc.locator('li input').last().click()
  await expect.poll(() => body(id)).toBe('- [ ] 업체  전화 @정서연 14:00\n- [x] 메일\n')
})

test('지난달 기록의 할 일도 이번 주에 끝내면 이번 주 보고서에 나온다', async () => {
  await add('지난달 회의', 40, `- [ ] 계약서 검토 >${day(35)}\n- [x] 지난달에 끝낸 일 ✅ ${day(38)}\n`)
  await nav('할 일')
  await page.getByRole('checkbox', { name: '계약서 검토 완료' }).click()
  await nav('보고서')
  const paper = region('보고서').getByRole('article')
  await expect(paper.getByText('계약서 검토')).toBeVisible()
  await expect(paper.getByText('지난달에 끝낸 일')).toHaveCount(0)
  await expect(paper.getByText('✅')).toHaveCount(0)
})

test('끝낸 일의 메뉴에서 시간과 맡긴 사람을 정하고 뺀다. 날짜가 없으면 시간은 없다', async () => {
  const src = `- [x] 지난 일 ✅ ${day(3)} >${day(3)}\r\n- [x] 날짜도 없는 일 ✅ ${day(3)}`
  const id = await add('업무', 40, src)
  await nav('할 일')
  await page.getByRole('tab', { name: '끝낸 일' }).click()
  const menu = (text: string): Promise<void> => row(text).getByRole('button', { name: /끝낸 날 바꾸기/ }).click()
  const pick = (name: string): Promise<void> => page.getByRole('menuitem', { name }).click()

  await menu('지난 일')
  await pick('시간 정하기…')
  await page.getByRole('dialog', { name: '시간 정하기' }).getByRole('textbox', { name: '시작 시간' }).fill('15:00')
  await page.keyboard.press('Enter')
  await expect.poll(() => body(id)).toContain(`- [x] 지난 일 ✅ ${day(3)} 15:00 >${day(3)}\r\n`)
  await menu('지난 일')
  await pick('맡긴 사람 정하기…')
  await page.getByRole('dialog', { name: '맡긴 사람' }).getByRole('combobox').fill('정서연')
  await page.keyboard.press('Enter')
  await expect.poll(() => body(id)).toContain('@정서연')
  await menu('지난 일')
  await pick('시간 빼기')
  await expect.poll(() => body(id)).not.toContain('15:00')
  await menu('지난 일')
  await pick('맡긴 사람 빼기')
  await expect.poll(() => body(id)).toBe(src)

  await menu('날짜도 없는 일')
  await expect(page.getByRole('menuitem', { name: '맡긴 사람 정하기…' })).toBeVisible()
  await expect(page.getByRole('menuitem', { name: '시간 정하기…' })).toHaveCount(0)
})
