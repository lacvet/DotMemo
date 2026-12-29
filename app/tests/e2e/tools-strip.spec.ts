/** 오늘 화면의 도구 띠와 사이드바 '도구' 줄의 화살표 */
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, type Locator, type Page, test } from '@playwright/test'
import * as rig from './capture-rig'
import { launchApp } from './launch'
import { openParts } from './parts/rig'

const strip = (page: Page): Locator => page.getByRole('main').getByRole('region', { name: '도구', exact: true })
/** 기록이 하나도 없으면 오늘 화면 대신 '첫 기록을 시작하세요'가 나온다 */
const first = async (page: Page): Promise<void> => {
  await page.evaluate(() => window.snotion.entries.create({ title: '주간 회의', content: '# 주간 회의' }))
  await expect(strip(page).getByRole('button').first()).toBeVisible()
}
const side = (page: Page): Locator => page.getByRole('navigation', { name: '사이드바' })
const goOn = (page: Page): Locator => strip(page).getByRole('group', { name: '이어서 고치기' })
/** 날짜 띠의 끝에서 아래 제목까지. 띠가 없으면 40px이다 */
const below = (page: Page): Promise<number> => page.evaluate(() =>
  document.querySelector('[data-layout]')!.getBoundingClientRect().top - document.querySelector('[aria-label="이번 주"]')!.getBoundingClientRect().bottom)

test.describe('찍어서 붙인 뒤', () => {
  rig.captureTests()
  const attach = async (): Promise<string> => {
    await strip(rig.page).getByRole('button', { name: '화면 캡처' }).click()
    const [w] = await rig.covers()
    await rig.drag(w, [100, 100], [420, 300])
    const [panel] = await rig.tool('panel')
    // 기록 창에서 켰으므로 첫 단추는 일지다
    await expect(panel!.getByRole('button', { name: '오늘 일지에 붙이기' })).toBeFocused()
    await panel!.keyboard.press('Enter')
    await rig.tool('panel', 0)
    return (await rig.today()).id
  }
  test('띠에서 찍어 일지에 붙이면 이어서 고치기에 나오고, 누르면 그 그림이 그림 편집에 열린다', async () => {
    const { page } = rig
    await rig.fake(() => {})
    await first(page)
    await expect(goOn(page).getByText('찍거나 녹화한 것이 여기에 모입니다')).toBeVisible()
    const id = await attach()
    const last = goOn(page).getByRole('button', { name: /^이어서 고치기: capture_/ })
    await expect(last).toContainText(/캡처 · 방금|캡처 · \d+분 전/)
    await expect(last.locator('img').first()).toHaveAttribute('src', /^data:image/)
    // 도구 화면에서도 기록의 이름과 함께 보인다
    await side(page).getByRole('button', { name: '도구', exact: true }).click()
    await expect(page.getByRole('region', { name: '최근 작업' }).getByRole('listitem')).toContainText('에 붙임')
    await side(page).getByRole('button', { name: /^오늘/ }).first().click()
    const opened = rig.app.waitForEvent('window')
    await last.click()
    const paint = await opened
    await expect.poll(() => paint.url()).toContain('#paint/')
    await paint.waitForFunction(() => (window as unknown as { paintRig?: { state: { getState(): { doc: unknown } } } }).paintRig?.state.getState().doc)
    // 그림을 지우면 빠지고, 되살리면 다시 나온다
    const undo = await page.evaluate(async (e) => window.snotion.attachments.remove((await window.snotion.attachments.list(e))[0]!.id), id)
    await expect(last).toHaveCount(0)
    await page.evaluate((u) => window.snotion.attachments.undoRemove(u!), undo)
    await expect(last).toBeVisible()
    await page.evaluate((e) => window.snotion.entries.remove([e]), id)
    await expect(last).toHaveCount(0)
  })
})

test.describe('앱에서', () => {
  let dir: string
  test.beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'snotion-strip-')) })
  test.afterEach(() => rmSync(dir, { recursive: true, force: true }))
  const open = async (policy?: object): ReturnType<typeof launchApp> => {
    if (policy) {
      writeFileSync(join(dir, 'policy.json'), JSON.stringify({ version: 1, ...policy }))
      process.env['SNOTION_POLICY'] = join(dir, 'policy.json')
    }
    const s = await launchApp(join(dir, 'data')).finally(() => delete process.env['SNOTION_POLICY'])
    await first(s.page)
    return s
  }

  test('숨기면 자리도 사라지고, 실행 취소와 설정에서 다시 켠다', async () => {
    const { app, page, errors } = await open()
    expect(await below(page)).toBe(104)
    await strip(page).getByRole('button', { name: '도구 띠 더 보기' }).click()
    await page.getByRole('menuitem', { name: '오늘 화면에서 숨기기' }).click()
    await expect(strip(page)).toHaveCount(0)
    expect(await below(page)).toBe(40)
    await page.getByRole('button', { name: '실행 취소' }).click()
    await expect(strip(page)).toBeVisible()
    await page.evaluate(() => window.snotion.settings.set('v5_home_tools', 'false'))
    await expect(strip(page)).toHaveCount(0)
    await page.keyboard.press('ControlOrMeta+,')
    const d = page.getByRole('dialog', { name: '설정' })
    await d.getByRole('navigation', { name: '설정 분류' }).getByRole('button', { name: '도구', exact: true }).click()
    await d.getByRole('switch', { name: '오늘 화면에 도구 보이기' }).click()
    await page.keyboard.press('Escape')
    await expect(strip(page).getByRole('button', { name: '그림 편집' })).toBeVisible()
    expect(errors).toEqual([])
    await app.close()
  })
  test('화살표는 화면을 옮기지 않고 메뉴만 열며, 키보드만으로 도구를 켠다', async () => {
    const { app, page, errors } = await open()
    const row = side(page).getByRole('button', { name: '도구', exact: true })
    await row.focus()
    await page.keyboard.press('Tab')
    await expect(side(page).getByRole('button', { name: '도구 바로 켜기' })).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('menuitem')).toHaveText([/^화면 캡처/, '그림 편집', '화면 녹화', '동영상 편집', '회의 녹음', '절차 기록', '클립보드 모음', '도구 화면 열기'])
    await expect(page.getByRole('button', { name: /^오늘/, includeHidden: true }).first()).toHaveAttribute('aria-current', 'page')
    await expect(page.getByRole('menuitem').first()).toBeFocused()
    const opened = app.waitForEvent('window')
    await page.keyboard.press('ArrowDown')
    await expect(page.getByRole('menuitem', { name: '그림 편집' })).toBeFocused()
    await page.keyboard.press('Enter')
    expect((await opened).url()).toContain('paint')
    await side(page).getByRole('button', { name: '도구 바로 켜기' }).click()
    await page.getByRole('menuitem', { name: '도구 화면 열기' }).click()
    await expect(row).toHaveAttribute('aria-current', 'page')
    expect(errors).toEqual([])
    await app.close()
  })
  test('회사가 끈 도구는 띠에도 메뉴에도 없다', async () => {
    const { app, page, errors } = await open({ capture: 'off', recording: 'off', video: 'off' })
    await expect(strip(page).getByRole('button')).toHaveCount(2)
    await expect(strip(page).getByRole('button', { name: '그림 편집' })).toBeVisible()
    await expect(strip(page).getByRole('group', { name: '영상' })).toHaveCount(0)
    await side(page).getByRole('button', { name: '도구 바로 켜기' }).click()
    await expect(page.getByRole('menuitem')).toHaveText(['그림 편집', '클립보드 모음', '도구 화면 열기'])
    expect(errors).toEqual([])
    await app.close()
  })
})

test('도구가 하나도 없으면 띠도 자리도 없고, 폭마다 넘치지 않는다', async () => {
  const p = await openParts()
  try {
    await p.open('strip-0', { width: 1180 })
    await expect(p.page.getByRole('region')).toHaveCount(0)
    expect(await p.page.evaluate(() => document.querySelector('main')!.offsetHeight)).toBe(0)
    for (const width of [480, 560, 640, 720, 820, 900, 1000, 1100, 1400]) {
      for (const n of [1, 2, 3, 4]) {
        await p.open(`strip-${n}`, { width })
        await expect(p.page.getByRole('button', { name: '도구 띠 더 보기' })).toBeVisible()
        await expect(p.page.getByRole('button', { name: /^이어서 고치기/ }).first()).toBeVisible()
        const bad = await p.page.evaluate(() => {
          const box = document.querySelector('section')!
          const own = box.getBoundingClientRect()
          const items = [...box.children].map((e) => e.getBoundingClientRect())
          const over = items.some((r) => r.right > own.right + 1) || items.some((r, i) => i > 0 && r.left < items[i - 1]!.right)
          const cut = [...box.querySelectorAll('button')].some((b) => b.offsetWidth > 0 && b.scrollWidth > b.clientWidth + 1 && !b.querySelector('.truncate'))
          const go = [...box.lastElementChild!.children].map((e) => e.getBoundingClientRect()).filter((r) => r.width)
          const hidden = go.some((r) => r.right > own.right + 1) || go.some((r, i) => i > 0 && r.left < go[i - 1]!.right - 1)
          return { over, cut, hidden, height: own.height }
        })
        expect(bad, `폭 ${width}, 도구 ${n}개`).toEqual({ over: false, cut: false, hidden: false, height: 56 })
      }
    }
    expect(p.errors).toEqual([])
  } finally {
    await p.close()
  }
})
