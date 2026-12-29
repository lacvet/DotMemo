/** 누르고 있는 글쇠: 옮겨 간 단추를 누르지 않고, 한 번 누른 만큼만 지우고 보낸다. 언제나 가짜 클립보드다 */
import { expect, type Page } from '@playwright/test'
import { copy, count, openPanel, type Session, settle, test, turnOn } from './clips-app'

async function fill({ app }: Session, page: Page, texts: string[]): Promise<void> {
  let n = await count(page)
  for (const text of texts) {
    await copy(app, { text })
    await expect.poll(() => count(page)).toBe(++n)
  }
}
/** 누른 채로 두어 되풀이되게 한다. 사이마다 화면이 다시 그려질 틈을 둔다 */
async function hold(panel: Page, key: string): Promise<void> {
  for (let i = 0; i < 4; i++) {
    await panel.keyboard.down(key).catch(() => {})
    await panel.waitForTimeout(150).catch(() => {})
  }
  await panel.keyboard.up(key).catch(() => {})
}
const current = (panel: Page) => panel.locator('[role="option"][data-current]')
const open = async (s: Session): Promise<Page> => {
  const first = await turnOn(s)
  return first.isClosed() ? openPanel(s) : first
}

test('숨긴 줄에서 Enter를 누르고 있어도 남기지 않는다. 떼었다가 다시 누르면 남는다', async ({ start }) => {
  const s = await start()
  const panel = await open(s)
  await copy(s.app, { text: 'Zebra!Pass74#' })
  await expect(panel.getByRole('option')).toHaveCount(1)
  await hold(panel, 'Enter')
  await expect(panel.getByRole('button', { name: '남기기' })).toBeFocused()
  await settle(panel)
  expect(await count(s.page)).toBe(0)
  await panel.keyboard.press('Enter')
  await expect.poll(() => count(s.page)).toBe(1)
})

test('Delete를 누르고 있어도 한 줄만 지운다', async ({ start }) => {
  const s = await start()
  const panel = await open(s)
  await fill(s, s.page, ['하나', '둘', '셋', '넷'])
  await panel.getByRole('listbox', { name: '모은 것' }).focus()
  await panel.keyboard.press('Home')
  await hold(panel, 'Delete')
  await settle(panel)
  expect(await count(s.page)).toBe(3)
  // 옮기기는 누르고 있으면 이어진다
  await hold(panel, 'ArrowDown')
  await expect(current(panel)).toContainText('하나')
})

test('단추에서 Enter를 누르고 있어도 열린 칸이 그대로 보내지 않고, 메뉴의 첫 줄이 눌리지 않는다', async ({ start }) => {
  const s = await start()
  const panel = await open(s)
  await fill(s, s.page, ['첫째 일', '둘째 일'])
  const entries = (): Promise<number> => s.page.evaluate(() => window.snotion.entries.titles().then((all) => all.length))
  const before = await entries()
  for (const [button, sheet] of [['할 일로', '할 일 만들기'], ['기록으로', '어느 기록에 붙일까요?']] as const) {
    await panel.getByRole('button', { name: button }).focus()
    await hold(panel, 'Enter')
    await expect(panel.getByRole('dialog', { name: sheet })).toBeVisible()
    await settle(panel)
    expect(panel.isClosed()).toBe(false)
    await panel.keyboard.press('Escape')
  }
  expect(await entries()).toBe(before)
  // 더 보기의 첫 줄이 지우기다
  await panel.getByRole('button', { name: '더 보기' }).focus()
  await hold(panel, 'Enter')
  await settle(panel)
  expect(await count(s.page)).toBe(2)
  await panel.keyboard.press('Escape')
  // 지우기와 설정의 첫 줄은 최근 10분 지우기다
  await panel.getByRole('button', { name: '지우기와 설정' }).focus()
  await hold(panel, 'Enter')
  await settle(panel)
  expect(await count(s.page)).toBe(2)
})

test('남기기에서 Esc를 누르면 목록으로 돌아가고, 한글을 조합하다 누른 Esc는 창을 닫지 않는다', async ({ start }) => {
  const s = await start()
  const panel = await open(s)
  await fill(s, s.page, ['하나'])
  await copy(s.app, { text: 'Zebra!Pass74#' })
  await expect(panel.getByRole('option')).toHaveCount(2)
  await panel.getByRole('listbox', { name: '모은 것' }).focus()
  await panel.keyboard.press('Home')
  await panel.keyboard.press('Enter')
  await expect(panel.getByRole('button', { name: '남기기' })).toBeFocused()
  await panel.keyboard.press('Escape')
  await expect(panel.getByRole('listbox', { name: '모은 것' })).toBeFocused()
  await panel.getByRole('combobox').focus()
  await panel.getByRole('combobox').dispatchEvent('keydown', { key: 'Escape', isComposing: true, bubbles: true })
  await settle(panel)
  expect(panel.isClosed()).toBe(false)
})
