/** 클립보드 모음의 목록 창: 글쇠만으로 찾고 고르고 넣기, 고정과 지우기, 숨긴 비밀번호, 좁은 화면과 많은 줄. 언제나 가짜 클립보드다 */
import { type ElectronApplication, expect, type Page } from '@playwright/test'
import { announce, copy, count, openPanel, settle, shot, state, test, touched, turnOn } from './clips-app'

interface Held {
  __snotionClips: { clipboard: { set(d: object): void; written: { text?: string; html?: string; png?: Uint8Array }[] } }
  __snotionClipsStore: { add(clip: object): Promise<unknown> }
}
/** 지어낸 막대 그림 */
const copyPicture = (app: ElectronApplication): Promise<void> => app.evaluate(async ({ nativeImage }) => {
  const [width, height] = [320, 180]
  const bitmap = Buffer.alloc(width * height * 4, 245)
  for (const [i, tall] of [60, 95, 80, 120, 140].entries()) {
    for (let y = height - 20 - tall; y < height - 20; y++) {
      for (let x = 30 + i * 56; x < 66 + i * 56; x++) bitmap.set([220, 130, 60, 255], (y * width + x) * 4)
    }
  }
  const image = nativeImage.createFromBitmap(bitmap, { width, height })
  const picture = { png: image.toPNG(), thumb: image.resize({ height: 84 }).toPNG(), width, height }
  ;(globalThis as unknown as Held).__snotionClips.clipboard.set({ picture })
}).then(() => announce(app))
const written = (app: ElectronApplication): Promise<{ text?: string; html?: string; image?: boolean }[]> =>
  app.evaluate(() => (globalThis as unknown as Held).__snotionClips.clipboard.written.map(({ png, ...w }) => (png ? { ...w, image: true } : w)))

/** 지어낸 자료. 새것이 뒤에 온다 */
const COPIES: object[] = [
  { text: 'https://intra.example/form/purchase', formats: ['text/plain'] },
  { text: '견적서 오류 확인 금요일까지' },
  { text: '거래처 등록 요청: 담당 이나래, 900101-1234567, 금요일까지 회신' },
  { text: 'Zebra!Pass74#' },
  { text: '품목\t3분기\t4분기\n패널 A\t1,200\t1,350\n패널 B\t980\t1,010\n포장재\t150\t140\n합계\t2,330\t2,500', html: '<table><tr><td>품목</td></tr></table>' },
  { text: '새 단가는 1월 1일부터 적용하고, 견적서 양식은 하나로 합치기로 했습니다.', html: '<b>새 단가는 1월 1일부터 적용하고, 견적서 양식은 하나로 합치기로 했습니다.</b>' }
]
async function fill({ app, page }: { app: ElectronApplication; page: Page }): Promise<void> {
  let n = await count(page)
  for (const [i, data] of COPIES.entries()) {
    await copy(app, data)
    if ((data as { text: string }).text.startsWith('Zebra')) await settle(page)
    else await expect.poll(() => count(page)).toBe(++n)
    if (i === 2) {
      await copyPicture(app)
      await expect.poll(() => count(page)).toBe(++n)
    }
  }
}
/** 닫았다가 다시 연다. 처음 모습이다 */
async function reopen(s: Parameters<typeof openPanel>[0], panel: Page): Promise<Page> {
  if (!panel.isClosed()) await panel.evaluate(() => void window.snotion.clips.close()).catch(() => {})
  await expect.poll(() => panel.isClosed()).toBe(true)
  return openPanel(s)
}
/** 누르면 창이 닫히는 글쇠. 떼는 일은 닫힌 창에 닿지 못해도 된다 */
const closing = async (panel: Page, key: string): Promise<void> => {
  await panel.keyboard.press(key).catch(() => {})
  await expect.poll(() => panel.isClosed()).toBe(true)
}
const option = (panel: Page, name: string | RegExp) => panel.getByRole('option').filter({ hasText: name })
const current = (panel: Page) => panel.locator('[role="option"][data-current]')

test('글쇠만으로 찾고, 여러 개를 골라 합쳐 넣고, 넣은 것은 다시 모으지 않는다', async ({ start }) => {
  const s = await start()
  const { app, page } = s
  let panel = await turnOn(s)
  await expect(panel.getByText('아직 모은 것이 없습니다')).toBeVisible()
  await expect(panel.getByRole('toolbar')).toHaveCount(0)
  await shot(panel, 'list-empty')
  await fill(s)
  panel = await reopen(s, panel)
  const find = panel.getByRole('combobox', { name: '클립보드 모음에서 찾기' })
  const list = panel.getByRole('listbox', { name: '모은 것' })
  await expect(find).toBeFocused()
  await expect(panel.getByRole('option')).toHaveCount(7)
  // 처음 고른 줄은 방금 복사한 것이고, 접근성으로도 그 줄이다
  await expect(current(panel)).toContainText('새 단가는')
  expect(await find.getAttribute('aria-activedescendant')).toBe(await current(panel).getAttribute('id'))
  await expect(option(panel, '비밀번호로 보여')).toContainText('13글자')
  expect(await panel.content()).not.toContain('Zebra')
  await expect(option(panel, '거래처 등록')).toContainText('900101-XXXXXXX')
  await expect(option(panel, '품목')).toContainText('5행 3열')
  await expect(panel.locator('[role="option"] img')).toHaveCount(1)
  await shot(panel, 'list-light')

  await find.press('Control+a')
  await panel.keyboard.type('견적서')
  await expect(panel.getByRole('option')).toHaveCount(2)
  await expect(current(panel).locator('mark')).toHaveText('견적서')
  await shot(panel, 'list-find')
  // 찾기 칸의 띄어쓰기는 고르기가 아니다
  await panel.keyboard.press('Space')
  await expect(find).toHaveValue('견적서 ')
  await panel.keyboard.press('Escape')
  await expect(find).toHaveValue('')
  await expect(panel.getByRole('option')).toHaveCount(7)

  await panel.keyboard.press('ArrowDown')
  await expect(list).toBeFocused()
  await expect(current(panel)).toContainText('품목')
  await expect(panel.locator('[data-preview] th').first()).toHaveText('품목')
  await shot(panel, 'list-table')
  await panel.keyboard.press('ArrowUp')
  await panel.keyboard.press('Space')
  for (let i = 0; i < 5; i++) await panel.keyboard.press('ArrowDown')
  await expect(current(panel)).toContainText('견적서 오류')
  await panel.keyboard.press('Space')
  await expect(panel.getByText('2개를 고른 차례로 합칩니다')).toBeVisible()
  await panel.getByRole('radio', { name: '빈 줄' }).click()
  await shot(panel, 'list-multi')
  await list.focus()
  const next = app.waitForEvent('window', (p) => p.url().includes('#clips/done/2'))
  await closing(panel, 'Enter')
  const pill = await next
  await expect(pill.getByRole('status')).toContainText('2개를 합쳐 복사했습니다.')
  await shot(pill, 'list-done')
  await expect.poll(() => pill.isClosed(), { timeout: 8000 }).toBe(true)
  const merged = '새 단가는 1월 1일부터 적용하고, 견적서 양식은 하나로 합치기로 했습니다.\n\n견적서 오류 확인 금요일까지'
  expect(await written(app)).toEqual([{ text: merged }])
  await announce(app)
  await settle(page)
  expect([await count(page), await state(page).then((x) => x.sep)]).toEqual([6, 'blank'])

  // Enter는 서식까지, Ctrl+Enter는 글만
  panel = await openPanel(s)
  await expect(current(panel)).toBeVisible()
  await closing(panel, 'Enter')
  panel = await openPanel(s)
  await expect(current(panel)).toBeVisible()
  await closing(panel, 'Control+Enter')
  expect((await written(app)).slice(1).map((w) => [w.text?.slice(0, 4), !!w.html])).toEqual([['새 단가', true], ['새 단가', false]])
  await announce(app)
  await settle(page)
  expect(await count(page)).toBe(6)

  // 찾는 말을 넣자마자 Enter를 눌러도 앞의 결과가 아니라 찾은 것을 넣는다
  panel = await openPanel(s)
  await expect(current(panel)).toContainText('새 단가는')
  await panel.evaluate(() => {
    const input = document.querySelector('input')!
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, '금요일까지')
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true }))
  }).catch(() => {})
  await expect.poll(() => panel.isClosed()).toBe(true)
  expect((await written(app)).at(-1)!.text).toContain('금요일까지')

  // 고른 채로 최근 것을 지우면 고르기도 풀린다
  panel = await openPanel(s)
  await expect(current(panel)).toBeVisible()
  await panel.keyboard.press('ArrowDown')
  await panel.keyboard.press('Space')
  await expect(panel.getByText('1개를 고른 차례로 합칩니다')).toBeVisible()
  await panel.getByRole('button', { name: '지우기와 설정' }).click()
  await panel.getByRole('menuitem', { name: '최근 10분 지우기' }).click()
  await expect(panel.getByText('아직 모은 것이 없습니다')).toBeVisible()
  await expect(panel.getByText('고른 차례로 합칩니다')).toHaveCount(0)
  expect(await touched(app)).toEqual([])
})

test('고정, 이름, 번호로 넣기, 지우기, 숨긴 비밀번호 남기기와 사라지기', async ({ start }) => {
  const s = await start()
  const { app, page } = s
  let panel = await turnOn(s)
  await fill(s)
  panel = await reopen(s, panel)

  await panel.keyboard.press('Control+p')
  await expect(panel.getByRole('group', { name: '고정' })).toContainText('새 단가는')
  await panel.getByRole('button', { name: '더 보기' }).click()
  await panel.getByRole('menuitem', { name: '이름 붙이기…' }).click()
  const sheet = panel.getByRole('dialog', { name: '이름 붙이기' })
  await expect(sheet.getByRole('textbox', { name: '이름' })).toBeFocused()
  await panel.keyboard.type('단가 안내')
  await shot(panel, 'list-name')
  await panel.keyboard.press('Enter')
  await expect(sheet).toHaveCount(0)
  await expect(option(panel, '단가 안내')).toBeVisible()
  await expect(panel.getByRole('combobox')).toBeFocused()

  // Ctrl을 누르고 있으면 번호가 뜬다. 숨긴 줄은 번호에서 빠진다
  await panel.keyboard.down('Control')
  await expect(panel.locator('[role="option"] kbd')).toHaveCount(6)
  await shot(panel, 'list-ctrl')
  await panel.keyboard.up('Control')
  await expect(panel.locator('[role="option"] kbd')).toHaveCount(0)
  await closing(panel, 'Control+2')
  expect((await written(app))[0]!.text).toContain('품목')

  panel = await openPanel(s)
  await option(panel, '비밀번호로 보여').click()
  await expect(panel.getByRole('button', { name: '복사' })).toHaveAttribute('aria-disabled', 'true')
  await shot(panel, 'list-hidden')
  // Enter를 눌러도 넣지 않고 '남기기'로 간다. 한 번 더 눌러야 남는다
  await panel.keyboard.press('Enter')
  const keep = panel.getByRole('button', { name: '남기기' })
  await expect(keep).toBeFocused()
  expect([await count(page), await written(app).then((w) => w.length)]).toEqual([6, 1])
  await panel.keyboard.press('Enter')
  await expect.poll(() => count(page)).toBe(7)
  await expect(option(panel, 'Zebra!Pass74#')).toBeVisible()

  await option(panel, '견적서 오류').click()
  await panel.keyboard.press('Delete')
  await expect.poll(() => count(page)).toBe(6)
  await expect(option(panel, '견적서 오류')).toHaveCount(0)

  // 숨긴 것은 10분이 지나면 없어진다. 시계를 앞으로 돌린다
  await copy(app, { text: 'Winter!Pass81#' })
  await expect(option(panel, '비밀번호로 보여')).toBeVisible()
  await app.evaluate(() => {
    const real = Date.now
    Date.now = () => real() + 11 * 60_000
  })
  await copy(app, { text: '11분 뒤의 메모' })
  await expect(option(panel, '11분 뒤의 메모')).toBeVisible()
  await expect(option(panel, '비밀번호로 보여')).toHaveCount(0)

  // 최근 지우기는 고정한 것을 두고, 모두 지우기는 묻는다
  const more = async (name: string): Promise<void> => {
    await panel.getByRole('button', { name: '지우기와 설정' }).click()
    await panel.getByRole('menuitem', { name }).click()
  }
  await more('최근 1시간 지우기')
  await expect.poll(() => count(page)).toBe(1)
  await expect(option(panel, '단가 안내')).toBeVisible()
  await more('모두 지우기…')
  const ask = panel.getByRole('dialog', { name: '모두 지울까요?' })
  await expect(ask).toContainText('고정한 것 1개까지 모두 1개를 지웁니다.')
  await expect(ask.getByRole('button', { name: '취소' })).toBeFocused()
  await shot(panel, 'list-clear')
  await panel.keyboard.press('Escape')
  await expect(ask).toHaveCount(0)
  expect(await count(page)).toBe(1)
  await more('모두 지우기…')
  await ask.getByRole('button', { name: '모두 지우기' }).click()
  await expect(panel.getByText('아직 모은 것이 없습니다')).toBeVisible()
  expect([await count(page), await state(page).then((x) => x.on)]).toEqual([0, true])
  expect(await touched(app)).toEqual([])
})

test('300개에서 바로 열리고 찾는다. 좁은 화면과 어두운 화면에서도 넘치지 않는다', async ({ start }) => {
  const s = await start()
  const { app, page } = s
  let panel = await turnOn(s)
  await fill(s)
  await app.evaluate(async () => {
    const store = (globalThis as unknown as Held).__snotionClipsStore
    for (let i = 0; i < 300; i++) await store.add({ kind: 'text', text: `회의 메모 ${i}: ${'다음 분기 계획을 정리한다. '.repeat(8)}` })
  })
  await expect.poll(() => count(page)).toBe(300)
  panel = await reopen(s, panel)
  const from = Date.now()
  await expect(current(panel)).toContainText('회의 메모 299')
  const shown = Date.now() - from
  // 화면 낭독기가 읽을 이름이 없는 조작 요소는 없다
  expect(await panel.evaluate(() => [...document.querySelectorAll('button, input, [role="listbox"], [role="option"], [role="toolbar"], [role="radiogroup"]')]
    .filter((e) => !(e.getAttribute('aria-label') || e.textContent?.trim())).map((e) => e.outerHTML.slice(0, 120)))).toEqual([])
  const typed = Date.now()
  await panel.keyboard.type('메모 123')
  await expect(panel.getByRole('option')).toHaveCount(1)
  console.log(`[clips] 300: first row ${shown} ms after window ready, six keys to one result ${Date.now() - typed} ms`)
  await panel.keyboard.press('Escape')
  await panel.keyboard.press('ArrowDown')
  await panel.keyboard.press('End')
  await expect(current(panel)).toBeInViewport()

  const resize = (width: number, height: number): Promise<void> => app.evaluate(({ BrowserWindow }, b) => {
    BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes('#clips/panel'))!.setContentSize(b.width, b.height)
  }, { width, height })
  const fits = async (): Promise<void> => {
    const over = await panel.evaluate(() => {
      const card = document.querySelector('[role="dialog"]')!
      const box = card.getBoundingClientRect()
      return [...card.querySelectorAll('button, input, [role="listbox"]')]
        .map((e) => e.getBoundingClientRect())
        .filter((r) => r.width && (r.left < box.left - 1 || r.right > box.right + 1 || r.bottom > box.bottom + 1)).length
        + Number(box.right > innerWidth || box.bottom > innerHeight)
    })
    expect(over).toBe(0)
  }
  panel = await reopen(s, panel)
  await expect(current(panel)).toBeVisible()
  await resize(380, 520)
  await settle(page)
  await fits()
  await shot(panel, 'list-narrow')
  await resize(720, 780)
  await page.evaluate(() => window.snotion.settings.set('theme', 'Dark'))
  await expect.poll(() => panel.evaluate(() => document.documentElement.dataset['theme'])).toBe('dark')
  await settle(page)
  await fits()
  await shot(panel, 'list-300-dark')
  expect(await touched(app)).toEqual([])
})

test('어두운 화면의 모습', async ({ start }) => {
  test.skip(!process.env['SNOTION_SHOTS'], '그림을 남길 때만')
  const s = await start()
  const { page } = s
  await page.evaluate(() => window.snotion.settings.set('theme', 'Dark'))
  let panel = await turnOn(s)
  await fill(s)
  panel = await reopen(s, panel)
  await expect(panel.getByRole('option')).toHaveCount(7)
  await shot(panel, 'list-dark')
  await option(panel, '비밀번호로 보여').click()
  await shot(panel, 'list-hidden-dark')
  await panel.getByRole('button', { name: '지우기와 설정' }).click()
  await shot(panel, 'list-menu-dark')
})
