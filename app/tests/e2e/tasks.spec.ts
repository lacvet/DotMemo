import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import type { SNotionBridge } from '../../src/shared/api'
import { addDays, localDate } from '../../src/shared/text'
import { launchApp } from './launch'

declare const window: Window & { snotion: SNotionBridge }
const today = localDate()
const dayTitle = today.replace(/^(\d+)-(\d+)-(\d+)$/, '$1년 $2월 $3일')
const link = `[[${dayTitle}]]`
let dir: string
let app: ElectronApplication
let page: Page
let errors: string[]
test.use({ actionTimeout: 5000 })
test.beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'snotion-tasks-'))
  ;({ app, page, errors } = await launchApp(dir))
  await page.getByRole('navigation', { name: '사이드바' }).waitFor()
})
test.afterEach(async () => {
  expect(errors).toEqual([])
  await app.close()
  rmSync(dir, { recursive: true, force: true })
})

const add = (title: string, daysAgo: number, content: string): Promise<string> =>
  page.evaluate((d) => window.snotion.entries.create(d).then((e) => e.id), { title, content, entryDate: addDays(today, -daysAgo) })
const body = (id: string): Promise<string | undefined> => page.evaluate((x) => window.snotion.entries.get(x).then((e) => e?.content), id)
const nav = (label: string): Promise<void> => page.getByRole('navigation', { name: '사이드바' }).getByRole('button', { name: new RegExp(`^${label}( \\d+)?$`) }).first().click()
/** 오늘 화면을 열고 일지를 기록 화면으로 크게 연다 */
const openToday = async (): Promise<void> => {
  await page.keyboard.press('ControlOrMeta+t')
  await page.getByRole('button', { name: '크게 열기' }).click()
}
const undo = (): Promise<void> => page.getByRole('button', { name: '실행 취소' }).last().click()
const notice = () => page.getByRole('status').filter({ hasText: '못 끝낸 할 일이' })
const dialog = () => page.getByRole('dialog', { name: '못 끝낸 할 일 가져오기' })

test('날짜 없는 할 일을 모아 보여 주고, 완료와 날짜가 본문에 반영된다', async () => {
  await add('옛 기록', 40, '- [ ] 오래된 일')
  const id = await add('회의', 1, '- [ ] 견적 확인\r\n- [ ] 도면 검토\r\n```\r\n- [ ] 코드\r\n```')
  await nav('할 일')
  const group = page.getByRole('region', { name: '날짜 없음' })
  await expect(group.locator('[data-task]')).toHaveText([/견적 확인회의/, /도면 검토회의/, /오래된 일옛 기록/])

  await group.getByRole('checkbox', { name: '견적 확인 완료' }).click()
  await expect.poll(() => body(id)).toContain(`- [x] 견적 확인 ✅ ${today}\r\n`)
  await expect(group.getByText('견적 확인')).toHaveCount(0)
  await undo()
  await expect(group.getByText('견적 확인')).toBeVisible()

  await group.locator('[data-task]', { hasText: '도면 검토' }).getByRole('button', { name: '날짜 정하기' }).click()
  await page.getByRole('menuitem', { name: '오늘' }).click()
  await expect(page.getByRole('region', { name: '오늘' }).getByText('도면 검토')).toBeVisible()
  expect(await body(id)).toBe(`- [ ] 견적 확인\r\n- [ ] 도면 검토 >${today}\r\n\`\`\`\r\n- [ ] 코드\r\n\`\`\``)
  await undo()
  await expect.poll(() => body(id)).toContain('- [ ] 도면 검토\r\n')
})

test('못 끝낸 할 일을 골라 오늘 일지로 옮기고 되돌린다', async () => {
  const was = `- [ ] 견적 확인\r\n- [ ] 도면 검토 >${addDays(today, -1)}\r\n- [ ] 나중 일 >${addDays(today, 5)}`
  const a = await add('어제 회의', 1, was)
  const b = await add('지난주', 7, '- [ ] 메일 회신\n')
  await openToday()
  await expect(notice()).toContainText('3개')
  // 저장하기 전에 쓴 글도 함께 남아야 한다
  await page.locator('[data-body] [contenteditable="true"]').click()
  await page.keyboard.press('ControlOrMeta+ArrowDown')
  await page.keyboard.type('오늘 쓴 글')
  await notice().getByRole('button', { name: '골라서 가져오기' }).click()
  await expect(dialog().getByRole('group')).toHaveCount(2)
  await dialog().getByRole('checkbox', { name: '메일 회신' }).uncheck()
  await dialog().getByRole('button', { name: '2개 가져오기' }).click()
  await expect(dialog()).toBeHidden()

  const day = await page.evaluate(() => window.snotion.entries.ensureToday())
  expect(day.title).toBe(dayTitle)
  expect(day.content).toMatch(new RegExp(`오늘 쓴 글\\n+- \\[ \\] 견적 확인 >${today}\\n- \\[ \\] 도면 검토 >${today}\\n?$`))
  expect(await body(a)).toBe(`- 견적 확인 → ${link}\r\n- 도면 검토 >${addDays(today, -1)} → ${link}\r\n- [ ] 나중 일 >${addDays(today, 5)}`)
  expect(await body(b)).toBe('- [ ] 메일 회신\n')
  await expect(page.locator('[data-body] li', { hasText: '견적 확인' })).toBeVisible()
  await expect(notice()).toContainText('1개')

  await undo()
  await expect.poll(() => body(a)).toBe(was)
  await expect(page.locator('[data-body] li', { hasText: '견적 확인' })).toHaveCount(0)
  await expect(page.locator('[data-body]')).toContainText('오늘 쓴 글')

  // 오늘은 닫아 두면 다시 열어도 나오지 않는다
  await notice().getByRole('button', { name: '오늘은 그만 보기' }).click()
  await page.reload()
  await openToday()
  await expect(page.getByLabel('제목', { exact: true })).toHaveValue(dayTitle)
  await expect(notice()).toHaveCount(0)
})

test('명령 팔레트에서 열고, 원래 줄을 지우도록 설정한다', async () => {
  const id = await add('어제 회의', 1, '앞\n- [ ] 견적 확인\n뒤')
  await page.keyboard.press('ControlOrMeta+,')
  await page.getByRole('button', { name: '오늘로 옮긴 할 일의 원래 줄' }).click()
  await page.getByRole('menuitem', { name: '지우기' }).click()
  await page.keyboard.press('Escape')
  await openToday()
  const run = async (): Promise<void> => {
    await page.keyboard.press('ControlOrMeta+Shift+p')
    await page.keyboard.type('못 끝낸')
    await page.keyboard.press('Enter')
  }
  await expect(notice()).toBeVisible()
  await run()
  await expect(dialog()).toContainText('지난 기록에서는 지웁니다.')
  await page.keyboard.press('Enter')
  await expect.poll(() => body(id)).toBe('앞\n뒤')
  await run()
  await expect(page.getByText('못 끝낸 할 일이 없습니다')).toBeVisible()
})

test('못 끝낸 일을 오늘로 가져오면 오늘 할 일에 나오고, 날짜 없는 일이 남아 있으면 다 끝냈다고 하지 않는다', async () => {
  const id = await add('어제 회의', 1, `- [ ] 업체 전화 14:00 >${addDays(today, -1)}`)
  await openToday()
  await notice().getByRole('button', { name: '골라서 가져오기' }).click()
  await dialog().getByRole('button', { name: '1개 가져오기' }).click()
  await expect(dialog()).toBeHidden()
  await nav('오늘')
  await expect(page.getByRole('region', { name: '할 일', exact: true }).locator('[data-task]', { hasText: '업체 전화' })).toBeVisible()
  expect(await page.evaluate((d) => window.snotion.entries.journal(d).then((e) => e?.content), today)).toContain(`- [ ] 업체 전화 14:00 >${today}\n`)
  expect(await body(id)).toBe(`- 업체 전화 14:00 >${addDays(today, -1)} → ${link}`)
  await page.getByRole('radio', { name: '계획표' }).click()
  await expect(page.locator('[data-timetable] [data-task]', { hasText: '업체 전화' })).toBeVisible()
  await expect(page.getByText('모두 시간을 정했습니다.')).toBeVisible()

  // 오늘 기록에 날짜 없이 적은 할 일은 숨지 않고 개수로 보인다
  await add('오늘 회의', 0, '- [ ] 자료 정리\n- [ ] 도면 받기 @정서연')
  const free = page.getByRole('button', { name: '오늘 기록에 날짜 없이 적은 할 일 1개' })
  await expect(free).toBeVisible()
  await expect(page.getByText('모두 시간을 정했습니다.')).toHaveCount(0)
  await page.getByRole('radio', { name: '일지' }).click()
  await page.getByRole('checkbox', { name: '업체 전화 완료' }).first().click()
  await expect(free).toBeVisible()
  await expect(page.getByText('오늘까지 할 일을 모두 마쳤습니다')).toHaveCount(0)
  await nav('할 일')
  await page.getByRole('tab', { name: '오늘' }).click()
  await expect(page.getByText('오늘까지 날짜를 정한 할 일이 없습니다')).toBeVisible()
  await nav('오늘')
  await free.click()
  await expect(page.getByRole('tab', { name: /^날짜 없음/ })).toHaveAttribute('aria-selected', 'true')
  await page.getByRole('checkbox', { name: '자료 정리 완료' }).click()
  await page.getByRole('checkbox', { name: /도면 받기.* 완료/ }).click()
  await nav('오늘')
  await expect(page.getByText('오늘까지 할 일을 모두 마쳤습니다.')).toBeVisible()
})
