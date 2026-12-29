/** 회사 쉬는 날과 영업일마다 되풀이하는 할 일. 어느 날에 돌려도 되도록 오늘에서 센다 */
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Locator, type Page } from '@playwright/test'
import { addDays, localDate } from '../../src/shared/text'
import { PUBLIC_DAYS } from '../../src/shared/workdays'
import { launchApp } from './launch'

const today = localDate()
/** 오늘보다 뒤의 영업일. 공휴일만 쉬는 회사다 */
const after = (n: number): string => {
  let d = today
  for (let i = 0; i < n; i++) d = PUBLIC_DAYS.toWork(addDays(d, 1), 1)
  return d
}
/** 이번 달의 평일. 공휴일이 아니다 */
const plain = Array.from({ length: 20 }, (_, i) => `${today.slice(0, 8)}${String(i + 8).padStart(2, '0')}`).find((d) => !PUBLIC_DAYS.markOf(d) && !PUBLIC_DAYS.isOff(d) && d !== today)!
let dir: string
let app: ElectronApplication
let page: Page
let errors: string[]
test.use({ actionTimeout: 5000 })
test.beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'snotion-workdays-'))
  ;({ app, page, errors } = await launchApp(dir))
  await page.getByRole('navigation', { name: '사이드바' }).waitFor()
})
test.afterEach(async () => {
  expect(errors).toEqual([])
  await app.close()
  rmSync(dir, { recursive: true, force: true })
})
const nav = (label: string): Promise<void> => page.getByRole('navigation', { name: '사이드바' }).getByRole('button', { name: new RegExp(`^${label}( \\d+)?$`) }).first().click()
const open = (arg: string): Promise<void> => app.evaluate(({ BrowserWindow }, a) => BrowserWindow.getAllWindows()[0]!.webContents.send('snotion:event', 'command', { id: 'settings', arg: a }), arg)
const settings = (): Locator => page.getByRole('dialog', { name: '설정' })
const cell = (d: string): Locator => settings().locator(`[data-date="${d}"]`)
const rows = (): Promise<string[]> => page.evaluate(() => window.snotion.views.list('days-off').then((v) => v.map((x) => `${x.config.dayOff?.from ?? '일'}~${x.config.dayOff?.to ?? '함'} ${x.name}`)))
const body = (id: string): Promise<string> => page.evaluate((x) => window.snotion.entries.get(x).then((e) => e!.content), id)
async function daysOff(): Promise<void> {
  await open('general/daysoff')
  await expect(settings()).toBeVisible()
  await expect(cell(today)).toBeVisible()
}
/** 보고 있는 해를 그 날이 있는 해로 옮긴다 */
const year = async (d: string): Promise<void> => { if (!(await cell(d).count())) await settings().getByRole('button', { name: '다음 해' }).click() }

test('쉬는 날을 정하면 영업일마다 되풀이하는 할 일이 그날을 건너뛴다', async () => {
  const [next, later] = [after(1), after(2)]
  const id = await page.evaluate((due) => window.snotion.entries.create({ title: '업무', content: `- [ ] 재고 확인 (쉬는 날 빼고) (평일마다) >${due}\n- [ ] 메일 (평일마다) >${due}` }).then((e) => e.id), today)
  await daysOff()
  await year(next)
  await cell(next).click()
  await settings().getByLabel('쉬는 날 이름').fill('임시 휴무')
  await page.keyboard.press('Enter')
  await expect.poll(rows).toEqual([`${next}~${next} 임시 휴무`])
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')

  await nav('할 일')
  await expect(page.locator('[data-task]', { hasText: '재고 확인' })).toContainText('영업일마다')
  await page.getByRole('checkbox', { name: /^재고 확인.* 완료$/ }).first().click()
  await expect.poll(() => body(id)).toContain(`- [ ] 재고 확인 (쉬는 날 빼고) (평일마다) >${later}`)
  // 예전부터 적어 둔 '평일마다'는 뜻이 그대로다
  await page.getByRole('checkbox', { name: /^메일.* 완료$/ }).first().click()
  await expect.poll(async () => /\[ \] 메일 \(평일마다\) >(\S+)/.exec(await body(id))?.[1]).not.toBe(later)

  // 지우면 되돌릴 수 있다
  await daysOff()
  await settings().getByRole('button', { name: '임시 휴무 지우기' }).first().click()
  await expect.poll(rows).toEqual([])
  await page.getByRole('button', { name: '실행 취소' }).last().click()
  await expect.poll(rows).toEqual([`${next}~${next} 임시 휴무`])
})

test('달력의 날짜에서 쉬는 날을 정하고 고치고, 표시를 꺼도 셈은 그대로다', async () => {
  await nav('달력')
  const day = page.getByRole('gridcell', { name: new RegExp(`(^|\\D)${Number(plain.slice(8))}일`) }).first()
  await day.click({ position: { x: 60, y: 8 } })
  await page.getByRole('button', { name: /쉬는 날(로 정하기| 고치기)/ }).click()
  const name = page.getByLabel('쉬는 날 이름')
  await name.fill('창립기념일')
  await page.keyboard.press('Enter')
  await expect.poll(rows).toContain(`${plain}~${plain} 창립기념일`)
  await expect(day).toContainText('창립기념일')
  await page.getByRole('button', { name: '달력에 보일 것' }).click()
  await page.getByRole('menuitemcheckbox', { name: '쉬는 날 보이기' }).click()
  await expect(day).not.toContainText('창립기념일')
  await page.keyboard.press('Escape')
  const [next, later] = [after(1), after(2)]
  await page.evaluate((d) => window.snotion.views.save({ id: `v5-off:${d}`, scope: 'days-off', name: '임시 휴무', type: 'list', sortOrder: 0, config: { dayOff: { from: d, to: d } } }), next)
  const id = await page.evaluate((due) => window.snotion.entries.create({ title: '업무', content: `- [ ] 점검 (쉬는 날 빼고) (매일) >${due}` }).then((e) => e.id), addDays(today, -1))
  await nav('할 일')
  await page.getByRole('checkbox', { name: /^점검.* 완료$/ }).first().click()
  await expect.poll(() => body(id)).toContain(`(매일) >${later}`)
})

test('글쇠만으로 며칠을 고르고, 공휴일에 일한다고 정한다', async () => {
  await daysOff()
  const y = Number(today.slice(0, 4)) + 1
  await settings().getByRole('button', { name: '다음 해' }).click()
  // 크리스마스는 모든 해에 공휴일이다
  await cell(`${y}-12-25`).focus()
  await page.keyboard.press('Enter')
  await settings().getByRole('radio', { name: '일합니다' }).click()
  await expect.poll(rows).toHaveLength(1)
  await expect(cell(`${y}-12-25`)).toHaveAccessibleName(/일하는 날/)
  await cell(`${y}-07-05`).focus()
  await page.keyboard.press('Shift+ArrowRight')
  await page.keyboard.press('Shift+ArrowRight')
  await page.keyboard.press('Shift+ArrowRight')
  await page.keyboard.press('Shift+ArrowLeft')
  await expect(cell(`${y}-07-07`)).toBeFocused()
  await page.keyboard.press('Enter')
  await settings().getByLabel('쉬는 날 이름').fill('여름휴가')
  await page.keyboard.press('Enter')
  await expect.poll(rows).toContain(`${y}-07-05~${y}-07-07 여름휴가`)
  await expect(settings()).toBeVisible()
})

test('쉬는 날 위로 기간을 끌어도 있던 날이 남고, 고친 것은 되돌린다', async () => {
  const y = Number(today.slice(0, 4)) + 1
  await page.evaluate((d) => window.snotion.views.save({ id: `v5-off:${d}`, scope: 'days-off', name: '창립기념일', type: 'list', sortOrder: 0, config: { dayOff: { from: d, to: d, yearly: true } } }), `${y - 1}-08-05`)
  await daysOff()
  await settings().getByRole('button', { name: '다음 해' }).click()
  await cell(`${y}-08-03`).focus()
  for (let i = 0; i < 4; i++) await page.keyboard.press('Shift+ArrowRight')
  await page.keyboard.press('Enter')
  const name = settings().getByLabel('쉬는 날 이름')
  await expect(name).toHaveValue('')
  await name.fill('여름휴가')
  await page.keyboard.press('Enter')
  const both = [`${y - 1}-08-05~${y - 1}-08-05 창립기념일`, `${y}-08-03~${y}-08-07 여름휴가`]
  await expect.poll(async () => (await rows()).sort()).toEqual(both)
  await expect(cell(`${y}-08-05`)).toHaveAccessibleName(/창립기념일 · 여름휴가|여름휴가 · 창립기념일/)

  // 이름을 고치면 알림에서 되돌린다
  await cell(`${y}-08-06`).click()
  await expect(name).toHaveValue('여름휴가')
  await name.fill('하계 휴무')
  await page.keyboard.press('Enter')
  await expect.poll(async () => (await rows())[1]).toBe(`${y}-08-03~${y}-08-07 하계 휴무`)
  await page.getByRole('button', { name: '실행 취소' }).last().click()
  await expect.poll(async () => (await rows()).sort()).toEqual(both)
})

test('잠갔다 풀어도 본문에서 끝낸 할 일이 회사 쉬는 날을 피한다', async () => {
  const [next, later] = [after(1), after(2)]
  await page.evaluate((d) => window.snotion.views.save({ id: `v5-off:${d}`, scope: 'days-off', name: '임시 휴무', type: 'list', sortOrder: 0, config: { dayOff: { from: d, to: d } } }), next)
  const id = await page.evaluate((due) => window.snotion.entries.create({ title: '점검표', content: `- [ ] 점검 (쉬는 날 빼고) (평일마다) >${due}` }).then((e) => e.id), today)
  await page.evaluate(() => window.snotion.lock.enable('시험-1234').then(() => window.snotion.lock.lockNow()))
  await expect(page.getByRole('navigation', { name: '사이드바' })).toHaveCount(0)
  await page.evaluate(() => window.snotion.lock.unlock('시험-1234'))
  await page.getByRole('navigation', { name: '사이드바' }).waitFor()
  await app.evaluate(({ BrowserWindow }, arg) => BrowserWindow.getAllWindows()[0]!.webContents.send('snotion:event', 'command', { id: 'open_entry', arg }), id)
  await page.locator('[data-body] li > input').first().click()
  await expect.poll(() => body(id)).toContain(`- [ ] 점검 (쉬는 날 빼고) (평일마다) >${later}`)
})
