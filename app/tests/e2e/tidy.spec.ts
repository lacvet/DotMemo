/** 새 회의의 커서, 키보드로 연 화면의 Tab, 해가 바뀐 뒤의 날짜 */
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
  dir = mkdtempSync(join(tmpdir(), 'snotion-tidy-'))
  ;({ app, page, errors } = await launchApp(dir))
  await page.getByRole('navigation', { name: '사이드바' }).waitFor()
})
test.afterEach(async () => {
  expect(errors).toEqual([])
  await app.close()
  rmSync(dir, { recursive: true, force: true })
})
const nav = (label: string): Promise<void> => page.getByRole('navigation', { name: '사이드바' }).getByRole('button', { name: new RegExp(`^${label}( \\d+)?$`) }).first().click()
const command = async (words: string): Promise<void> => {
  await page.keyboard.press('ControlOrMeta+Shift+p')
  await page.keyboard.type(words)
  await page.keyboard.press('Enter')
}

test('새 회의에서 제목을 적고 Enter를 누르면 참석자 뒤에 이어 적는다', async () => {
  const body = (title: string) => page.evaluate((t) => window.snotion.entries.list().then(async (l) => (await window.snotion.entries.get(l.find((e) => e.title === t)?.id ?? ''))?.content), title)
  for (const [title, source] of [['공정 점검', false], ['원문 점검', true]] as const) {
    await command('새 회의')
    await expect(page.getByLabel('제목', { exact: true })).toBeFocused()
    if (source) {
      await page.keyboard.press('ControlOrMeta+/')
      await page.getByLabel('제목', { exact: true }).click()
    }
    await page.keyboard.type(title)
    await page.keyboard.press('Enter')
    await page.keyboard.type('김민준')
    await expect.poll(() => body(title)).toMatch(/^참석자: 김민준\n\n## 논의\n\n- \n/)
  }
  // 느린 컴퓨터에서 바로 이어 쳐도 글자가 제목으로 되돌아가지 않는다
  const cdp = await app.context().newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 6 })
  for (const title of ['느린 점검 1', '느린 점검 2', '느린 점검 3', '느린 점검 4']) {
    await command('새 회의')
    await expect(page.getByLabel('제목', { exact: true })).toHaveValue('')
    await expect(page.getByLabel('제목', { exact: true })).toBeFocused()
    await page.keyboard.type(title)
    await page.keyboard.press('Enter')
    await page.keyboard.type('김민준')
    await expect.poll(() => body(title)).toMatch(/^참석자: 김민준\n/)
  }
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 })
  // 다른 기록은 전처럼 맨 앞에서 시작한다
  const id = await page.evaluate(() => window.snotion.entries.create({ title: '메모', content: '첫 줄' }).then((e) => e.id))
  await nav('모든 기록')
  await page.locator(`[data-entry-id="${id}"]`).first().click()
  await page.getByLabel('제목', { exact: true }).click()
  await page.keyboard.press('Enter')
  await page.keyboard.type('가')
  await expect.poll(() => body('메모')).toBe('가첫 줄')
})

test('명령으로 화면을 열면 Tab이 그 화면에서 시작하고, 초점 테두리는 그려지지 않는다', async () => {
  await page.evaluate((d) => window.snotion.entries.create({ title: '회의', content: `- [ ] 견적 확인 >${d}`, entryDate: d }), today)
  await command('할 일')
  const box = page.getByRole('checkbox', { name: '견적 확인 완료' })
  await expect(box).toBeVisible()
  await expect.poll(() => page.evaluate(() => document.querySelectorAll('[role="dialog"]').length)).toBe(0)
  await page.waitForTimeout(100)
  expect(await page.evaluate(() => [document.activeElement?.tagName, document.querySelector('main')!.hasAttribute('tabindex')])).toEqual(['BODY', false])
  let n = 0
  while (n < 40 && !(await box.evaluate((el) => el === document.activeElement))) {
    await page.keyboard.press('Tab')
    n++
    expect(await page.evaluate(() => !!document.activeElement?.closest('main'))).toBe(true)
  }
  expect(n).toBeLessThan(16)
  await page.keyboard.press('Space')
  await expect.poll(() => page.evaluate(() => window.snotion.tasks.list({ includeDone: true }).then((l) => l[0]?.isDone))).toBe(true)
})

test('해가 바뀌어도 지난해 날짜가 두 줄로 꺾이거나 잘리지 않는다', async () => {
  // 석 달 안의 날짜는 해가 달라도 연도를 적지 않으므로 여섯 달 뒤로 간다
  const [y, day] = [Number(today.slice(0, 4)) + 1, `${Number(today.slice(0, 4)) + 1}-06-05T09:00:00`]
  await page.evaluate(async (d) => {
    const p = await window.snotion.projects.create({ name: '가나상사 신규 설비 도입 검토' })
    for (const back of [0, 1, 2]) await window.snotion.entries.create({ title: `기록 ${back}`, content: `- [ ] 견적 확인 ${back} >${d[back]}`, entryDate: d[back], projectId: p.id })
  }, [0, 1, 2].map((n) => addDays(today, -n)))
  await page.clock.install({ time: new Date(day) })
  await page.reload()
  await nav('오늘')
  /** 날짜 글자가 한 줄이고, 칸 밖으로 잘린 데가 없는지 본다 */
  const check = async (n: number): Promise<void> => {
    const dates = page.locator('main').getByText(new RegExp(`^${y - 1}년 \\d+월 \\d+일`))
    await expect.poll(() => dates.count()).toBeGreaterThanOrEqual(n)
    expect(await dates.evaluateAll((list) => list.flatMap((el) => {
      const r = document.createRange()
      r.selectNodeContents(el)
      const b = r.getBoundingClientRect()
      let cut = new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size > 1
      // 옆으로 스크롤해서 볼 수 있는 곳은 잘린 것이 아니다
      for (let up: Element | null = el; up && !(['auto', 'scroll'].includes(getComputedStyle(up).overflowX) && up.scrollWidth > up.clientWidth); up = up.parentElement) if (getComputedStyle(up).overflowX !== 'visible') {
        const box = up.getBoundingClientRect()
        cut ||= b.left < box.left - 1 || b.right > box.right + 1
      }
      return cut ? [el.textContent] : []
    }))).toEqual([])
  }
  await check(6)
  await nav('할 일')
  await check(3)
  await nav('모든 기록')
  await check(3)
  await page.setViewportSize({ width: 900, height: 700 })
  await check(3)
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.getByRole('button', { name: '보기 추가' }).click()
  await page.getByRole('menuitem', { name: '표', exact: true }).click()
  await expect(page.getByRole('grid')).toBeVisible()
  await check(3)
})
