/** 움직임: 화면은 먼저 바뀌고 움직임은 덧그려진다. 다른 화면 시험은 움직임을 끄고 돈다(launch.ts) */
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import type { SNotionBridge } from '../../src/shared/api'
import { addDays, localDate } from '../../src/shared/text'
import { launchApp } from './launch'

interface Move { key: string; from: string; pseudo: string }
declare const window: Window & { snotion: SNotionBridge; moves: Move[] }
const today = localDate()
let dir: string
let app: ElectronApplication
let page: Page
let errors: string[]

test.use({ actionTimeout: 5000 })
test.beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'snotion-motion-'))
  const was = process.env['SNOTION_STILL']
  process.env['SNOTION_STILL'] = ''
  ;({ app, page, errors } = await launchApp(dir).finally(() => { if (was === undefined) delete process.env['SNOTION_STILL']; else process.env['SNOTION_STILL'] = was }))
  await side().waitFor()
  // 운영체제의 '동작 줄이기'가 켜진 컴퓨터에서도 같게 돈다
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  // 느린 컴퓨터에서도 흔들리지 않게, 지나가는 모습을 보는 대신 시작한 움직임을 적어 둔다
  await page.evaluate(() => {
    window.moves = []
    const play = Element.prototype.animate
    Element.prototype.animate = function (frames, o) {
      const first = (frames as Keyframe[])[0]!
      window.moves.push({ key: (this as HTMLElement).dataset['flip'] ?? this.className, from: String(first['translate'] ?? ''), pseudo: (o as KeyframeAnimationOptions).pseudoElement ?? '' })
      return play.call(this, frames, o)
    }
  })
})
test.afterEach(async () => {
  expect(errors).toEqual([])
  await app.close()
  rmSync(dir, { recursive: true, force: true })
})

const side = () => page.getByRole('navigation', { name: '사이드바' })
const nav = (label: string): Promise<void> => side().getByRole('button', { name: new RegExp(`^${label}( \\d+)?$`) }).first().click()
const moves = (): Promise<Move[]> => page.evaluate(() => window.moves.splice(0))
const add = (title: string, content: string, entryDate = today): Promise<string> => page.evaluate((d) => window.snotion.entries.create(d).then((e) => e.id), { title, content, entryDate })
const body = (id: string): Promise<string | undefined> => page.evaluate((x) => window.snotion.entries.get(x).then((e) => e?.content), id)
const setMotion = async (v: string): Promise<void> => {
  await page.evaluate((x) => window.snotion.settings.set('v5_motion', x), v)
  await expect(page.locator('html')).toHaveAttribute('data-motion', v)
}
/** 할 일 화면의 줄 */
const task = (name: string) => page.locator('[data-task]', { hasText: name })
const check = (name: string) => page.getByRole('checkbox', { name: new RegExp(`^${name} 완료`) })
const three = (): Promise<string> => add('목록', `- [ ] 첫째 >${today}\n- [ ] 둘째 >${today}\n- [ ] 셋째 >${today}`)

test('할 일을 끝내면 바로 저장하고, 줄은 체크가 그려진 뒤에 옮겨 간다', async () => {
  const id = await three()
  await nav('할 일')
  await expect(task('셋째')).toBeVisible()
  await moves()
  const held = page.evaluate(() => new Promise<string[]>((done) => {
    const seen = new Set<string>()
    // 맨 아래의 ‘오늘 끝낸 일’로 내려가기 전까지, 원래 묶음에서 줄이 그어진 채 있던 것을 모은다
    const look = (): void => { for (const e of document.querySelectorAll('[data-task] [data-done="true"]')) if (!e.closest('[aria-label="오늘 끝낸 일"]')) seen.add(e.textContent!); if (document.querySelector('[aria-label="오늘 끝낸 일"] [data-task]')) { watch.disconnect(); done([...seen]) } }
    const watch = new MutationObserver(look)
    watch.observe(document.body, { subtree: true, childList: true, attributes: true })
  }))
  await check('첫째').click()
  await expect.poll(() => body(id)).toContain('- [x] 첫째')
  expect(await held).toEqual(['첫째'])
  // 끝낸 줄은 맨 아래로 내려가고, 남은 줄은 아래에서 올라온다
  await expect(page.locator('[data-task]')).toHaveText([/둘째/, /셋째/, /첫째/])
  const up = (await moves()).filter((m) => /^0px \d/.test(m.from))
  expect(up.length).toBeGreaterThanOrEqual(2)
  // 되돌리면 제자리로 온다
  await page.getByRole('button', { name: '실행 취소' }).last().click()
  await expect(page.locator('[data-task]')).toHaveText([/첫째/, /둘째/, /셋째/])
})

test('차례로 끝내는 동안 줄이 밀리지 않고, 붙들어 둔 줄을 다시 누르면 되돌아온다', async () => {
  const id = await three()
  await nav('할 일')
  await expect(task('셋째')).toBeVisible()
  // 붙들어 두는 때는 짧다. 시험이 느려도 같게 돌도록 화면 안에서 이어 누른다
  const seen = await page.evaluate(async () => {
    const row = (name: string): HTMLElement => [...document.querySelectorAll<HTMLElement>('[data-task]')].find((x) => x.textContent?.includes(name))!
    const frame = (): Promise<unknown> => new Promise((r) => requestAnimationFrame(() => setTimeout(r)))
    const press = async (name: string): Promise<void> => { row(name).querySelector<HTMLInputElement>('input[type="checkbox"]')!.click(); await frame() }
    const at = row('셋째').offsetTop
    await press('첫째')
    await press('둘째')
    const after = { moved: row('셋째').offsetTop - at, done: [...document.querySelectorAll('[data-task] [data-done="true"]')].map((x) => x.textContent) }
    await press('첫째')
    return after
  })
  expect(seen).toEqual({ moved: 0, done: ['첫째', '둘째'] })
  // 끝낸 줄은 맨 아래 묶음으로 내려가 남는다
  await expect(page.getByRole('region', { name: '오늘 끝낸 일' }).locator('[data-task]')).toHaveText([/둘째/])
  await expect(page.locator('[data-task]')).toHaveText([/첫째/, /셋째/, /둘째/])
  await expect.poll(() => body(id)).toMatch(/- \[ \] 첫째.*\n- \[x\] 둘째/)
})

test('키보드로 한 일은 움직이지 않고 바로 바뀐다', async () => {
  await three()
  await nav('할 일')
  await expect(task('셋째')).toBeVisible()
  await check('첫째').focus()
  await page.keyboard.press('Tab')
  await check('첫째').focus()
  await moves()
  await page.keyboard.press('Space')
  await expect(page.locator('[data-task]')).toHaveText([/둘째/, /셋째/, /첫째/])
  // 초점은 다음 할 일로 가서 이어서 끝낼 수 있다
  await expect(check('둘째')).toBeFocused()
  await page.keyboard.press('Space')
  await expect(check('셋째')).toBeFocused()
  await page.keyboard.press('ControlOrMeta+t')
  await expect(side().getByRole('button', { name: '오늘' }).first()).toHaveAttribute('aria-current', 'page')
  await expect(page.getByText('할 일 3개 가운데 2개를 끝냈습니다')).toBeVisible()
  // 둘째 알림이 뜨면 첫째 알림은 위로 비켜난다. 하던 일을 막지 않으므로 이것만 움직인다
  expect((await moves()).filter((m) => !/^\d+$/.test(m.key))).toEqual([])
})

test('메뉴와 창은 마우스로 열 때만 움직이고, 어떻게 열어도 바로 닫힌다', async () => {
  await add('회의록', '내용')
  await nav('모든 기록')
  const row = page.locator('main [data-entry-id]').first()
  const menu = page.getByRole('menu')
  const anim = (): Promise<string> => menu.evaluate((el) => getComputedStyle(el).animationName)
  await row.click({ button: 'right' })
  expect(await anim()).toBe('in-pop')
  await page.keyboard.press('Escape')
  await expect(menu).toHaveCount(0)
  for (const level of ['normal', 'less', 'off']) {
    await page.evaluate((x) => window.snotion.settings.set('v5_motion', x), level)
    await expect(page.locator('html')).toHaveAttribute('data-motion', level)
    for (let i = 0; i < 3; i++) {
      await row.focus()
      await page.keyboard.press('Shift+F10')
      await expect(menu).toBeVisible()
      expect(await anim()).toBe('none')
      await page.keyboard.press('Escape')
      await expect(menu).toHaveCount(0)
      await row.click({ button: 'right' })
      await expect(menu).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(menu).toHaveCount(0)
    }
  }
})

test('화면을 옮기는 도중에도 누를 수 있고, 마지막에 누른 화면이 보인다', async () => {
  for (const label of ['할 일', '달력', '모든 기록', '할 일']) await nav(label)
  await expect(page.getByRole('heading', { level: 1, name: '할 일' })).toBeVisible()
  const list = await moves()
  // 고른 자리의 배경이 미끄러지고, 화면은 메뉴에서 아래쪽 것이면 아래에서, 위쪽 것이면 위에서 들어온다
  expect(list.some((m) => m.pseudo === '::before')).toBe(true)
  const screens = list.map((m) => m.from).filter((x) => /^0 -?10px$/.test(x))
  expect([screens[0], screens.at(-1)]).toEqual(['0 10px', '0 -10px'])
})

test('탭을 오갈 때는 화면이 바로 보인다', async () => {
  const id = await add('회의록', '내용')
  await nav('모든 기록')
  await page.evaluate((x) => window.snotion.entries.get(x), id)
  await page.locator('main').getByText('회의록').click({ modifiers: ['ControlOrMeta'] })
  await expect(page.getByRole('tab', { name: '회의록' })).toBeVisible()
  await page.getByRole('tab', { name: '회의록' }).click()
  await expect(page.getByRole('textbox', { name: '제목' })).toBeVisible()
  await moves()
  await page.getByRole('tab', { name: '모든 기록' }).click()
  await expect(page.getByRole('heading', { level: 1, name: '모든 기록' })).toBeVisible()
  expect((await moves()).filter((m) => /^0 -?(8|10)px$/.test(m.from))).toEqual([])
})

test('달력은 넘긴 쪽에서 들어온다', async () => {
  await nav('달력')
  await page.getByRole('button', { name: '다음 달' }).first().waitFor()
  await moves()
  const main = page.locator('main')
  await main.getByRole('button', { name: '다음 달' }).click()
  await expect.poll(async () => (await moves()).map((m) => m.from)).toContain('24px 0px')
  await main.getByRole('button', { name: '이전 달' }).click()
  await expect.poll(async () => (await moves()).map((m) => m.from)).toContain('-24px 0px')
})

test('끌어 놓은 달력 항목은 손을 뗀 자리에서 새 칸으로 간다', async () => {
  const id = await add('옮길 기록', '내용')
  await nav('달력')
  const item = page.locator('[data-ev]', { hasText: '옮길 기록' })
  const from = (await item.boundingBox())!
  const to = localDate().slice(8) > '20' ? addDays(today, -7) : addDays(today, 7)
  const cell = (await page.locator(`[role="gridcell"][data-date="${to}"]`).boundingBox())!
  await moves()
  await page.mouse.move(from.x + 10, from.y + 8)
  await page.mouse.down()
  await page.mouse.move(from.x + 24, from.y + 20, { steps: 3 })
  await page.mouse.move(cell.x + cell.width / 2, cell.y + cell.height - 10, { steps: 6 })
  await page.mouse.up()
  await expect(page.locator(`[role="gridcell"][data-date="${to}"] [data-ev]`, { hasText: '옮길 기록' })).toBeVisible()
  await expect.poll(async () => (await moves()).filter((m) => m.key === `e:${id}`).length).toBeGreaterThan(0)
})

test('줄이면 자리를 옮기지 않고, 끄면 아무것도 움직이지 않는다', async () => {
  await three()
  await setMotion('less')
  await nav('할 일')
  await check('첫째').click()
  await expect(page.locator('[data-task]')).toHaveText([/둘째/, /셋째/, /첫째/])
  expect((await moves()).filter((m) => m.from)).toEqual([])
  await setMotion('off')
  await check('둘째').click()
  await expect(page.locator('[data-task]')).toHaveText([/셋째/, /첫째|둘째/, /첫째|둘째/])
  await nav('달력')
  await page.locator('main').getByRole('button', { name: '다음 달' }).click()
  await page.evaluate(() => window.snotion.settings.set('theme', 'Dark'))
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  expect(await moves()).toEqual([])
  expect(await page.evaluate(() => document.getAnimations().filter((a) => !(a.timeline instanceof ScrollTimeline)).length)).toBe(0)
})

test('사라지는 모습은 누를 수도 읽을 수도 없고 곧 없어진다', async () => {
  await add('목록', '- [ ] 첫째\n- [ ] 둘째')
  await nav('할 일')
  // 끝낸 일을 보이지 않는 탭에서는 줄이 사라진다
  await page.getByRole('tab', { name: /^날짜 없음/ }).click()
  await page.evaluate(() => {
    const w = window as unknown as { ghosts: { inert: boolean; hidden: string | null; named: boolean }[] }
    w.ghosts = []
    new MutationObserver((list) => {
      for (const n of list.flatMap((m) => [...m.addedNodes])) if (n instanceof HTMLElement && n.dataset['leaving'] !== undefined) w.ghosts.push({ inert: n.inert, hidden: n.getAttribute('aria-hidden'), named: !!n.querySelector('[id], [role], [data-task]') || n.hasAttribute('data-task') })
    }).observe(document.body, { subtree: true, childList: true })
  })
  await check('첫째').click()
  await expect(task('첫째')).toHaveCount(0)
  const ghosts = await page.evaluate(() => (window as unknown as { ghosts: unknown[] }).ghosts)
  expect(ghosts.length).toBeGreaterThan(0)
  for (const g of ghosts) expect(g).toEqual({ inert: true, hidden: 'true', named: false })
  await expect(page.locator('[data-leaving]')).toHaveCount(0)
})
