/** 설정의 '도구' 쪽: 켜기 전에는 한 줄, 켜면 기간, 그림, 번호, 단축키, 모은 것. 언제나 가짜 클립보드다 */
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { expect, type Locator, type Page } from '@playwright/test'
import { CLIPS_ON } from '../../src/shared/tools/clips'
import { copy, count, hold, openPanel, type Session, settle, shot, state, test, turnOn } from './clips-app'

async function openSettings({ app, page }: Session): Promise<Locator> {
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes('index.html'))!.webContents.send('snotion:event', 'command', { id: 'settings', arg: 'tools/clips' }))
  const dialog = page.getByRole('dialog', { name: '설정' })
  // 이 줄을 바로 열었으므로 스크롤하지 않아도 보이고 초점이 있다
  const toggle = dialog.getByRole('switch', { name: '복사한 것 모으기' })
  await expect(toggle).toBeInViewport({ ratio: 1 })
  await expect(toggle).toBeFocused()
  await expect(dialog.getByRole('heading', { name: '클립보드 모음' })).toBeInViewport({ ratio: 1 })
  return dialog
}
const saved = (page: Page, key: string): Promise<string | undefined> => page.evaluate((k) => window.snotion.settings.all().then((x) => (x as Record<string, string>)[k]), key)

test('꺼져 있으면 한 줄만 보이고, 스위치는 켜는 화면을 연다', async ({ start }) => {
  const s = await start()
  const dialog = await openSettings(s)
  await expect(dialog.getByText('두는 기간')).toHaveCount(0)
  await shot(s.page, 'settings-off')
  const next = s.app.waitForEvent('window', (p) => p.url().includes('#clips/panel'))
  await dialog.getByRole('switch', { name: '복사한 것 모으기' }).click()
  const panel = await next
  await expect(panel.getByRole('button', { name: '켜기', exact: true })).toBeVisible()
  expect((await state(s.page)).on).toBe(false)
})

test('켜면 기간, 그림, 번호, 모은 것을 바꾼다. 기간을 줄이면 지워질 수를 먼저 묻는다', async ({ start }) => {
  const s = await start()
  const first = await turnOn(s)
  await copy(s.app, { text: '사흘 전의 글' })
  await expect.poll(() => count(s.page)).toBe(1)
  await s.app.evaluate(() => {
    const store = (globalThis as unknown as { __snotionClipsStore: { items: { at: number }[] } }).__snotionClipsStore
    for (const c of store.items) c.at -= 3 * 86_400_000
  })
  await first.close().catch(() => {})
  const dialog = await openSettings(s)
  await expect(dialog.getByText('1개 가운데 고정 0개')).toBeVisible()
  await expect(dialog.getByText('여는 단축키')).toBeVisible()
  await dialog.getByRole('switch', { name: '복사한 것 모으기' }).scrollIntoViewIfNeeded()
  await shot(s.page, 'settings-on')
  // 좁고 어두운 화면에서도 넘치지 않는다
  await s.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes('index.html'))!.setContentSize(720, 780))
  await s.page.evaluate(() => window.snotion.settings.set('theme', 'Dark'))
  await expect.poll(() => s.page.evaluate(() => document.documentElement.dataset['theme'])).toBe('dark')
  await dialog.getByRole('button', { name: '모두 지우기…' }).scrollIntoViewIfNeeded()
  await expect.poll(() => dialog.evaluate((el) => [...el.querySelectorAll('[data-spot="clips"] ~ div')].every((row) => row.scrollWidth <= row.clientWidth))).toBe(true)
  await shot(s.page, 'settings-narrow-dark')

  await dialog.getByRole('switch', { name: '그림도 모으기' }).click()
  await expect.poll(() => saved(s.page, 'v5_tool_clips_pictures')).toBe('false')
  await dialog.getByRole('switch', { name: '휴대전화 번호도 가리기' }).click()
  await expect.poll(() => saved(s.page, 'v5_tool_clips_mobile')).toBe('true')

  const day = dialog.getByRole('radio', { name: '1일' })
  await day.click()
  const ask = s.page.getByRole('dialog', { name: '두는 기간을 1일로 줄일까요?' })
  await expect(ask).toContainText('기간이 지난 1개를 바로 지웁니다')
  await expect(ask.getByRole('button', { name: '취소' })).toBeFocused()
  await shot(s.page, 'settings-shorten')
  await ask.getByRole('button', { name: '취소' }).click()
  expect([await count(s.page), await saved(s.page, 'v5_tool_clips_period')]).toEqual([1, '7'])
  await day.click()
  await ask.getByRole('button', { name: '줄이기' }).click()
  await expect.poll(() => count(s.page)).toBe(0)
  expect(await saved(s.page, 'v5_tool_clips_period')).toBe('1')
  await expect(dialog.getByRole('button', { name: '모두 지우기…' })).toBeDisabled()
})

test('모두 지우기는 묻고 지운다. 켜 둔 채다', async ({ start }) => {
  const s = await start()
  const first = await turnOn(s)
  await copy(s.app, { text: '지울 글' })
  await expect.poll(() => count(s.page)).toBe(1)
  await first.close().catch(() => {})
  const dialog = await openSettings(s)
  await dialog.getByRole('button', { name: '모두 지우기…' }).click()
  const ask = s.page.getByRole('dialog', { name: '모두 지울까요?' })
  await expect(ask).toContainText('모두 1개를 지웁니다')
  await ask.getByRole('button', { name: '모두 지우기' }).click()
  await expect.poll(() => count(s.page)).toBe(0)
  expect((await state(s.page)).on).toBe(true)
  const panel = await openPanel(s)
  await expect(panel.getByText('아직 모은 것이 없습니다')).toBeVisible()
})

test('지우기를 묻는 칸은 취소에 초점이 있다. Enter를 누르고 있어도 지워지지 않는다', async ({ start }) => {
  const s = await start()
  const first = await turnOn(s)
  await copy(s.app, { text: '남아야 하는 글' })
  await expect.poll(() => count(s.page)).toBe(1)
  await first.close().catch(() => {})
  const dialog = await openSettings(s)
  const kept = async (): Promise<unknown[]> => [(await state(s.page)).on, await count(s.page)]

  const toggle = dialog.getByRole('switch', { name: '복사한 것 모으기' })
  await toggle.click()
  const off = s.page.getByRole('dialog', { name: '클립보드 모음을 끌까요?' })
  await expect(off.getByRole('button', { name: '취소' })).toBeFocused()
  await expect(off).toContainText('고정한 것까지 모두 지우고 클립보드 모음을 끕니다. 되돌릴 수 없습니다.')
  await shot(s.page, 'settings-off-ask')
  await off.getByRole('button', { name: '취소' }).click()
  await expect(off).toHaveCount(0)
  await toggle.focus()
  await hold(s.page, 'Enter')
  await settle(s.page)
  expect(await kept()).toEqual([true, 1])

  // 누르고 있으면 묻는 칸이 열리고 닫히기를 되풀이한다. 열린 채 끝났으면 닫는다
  if (await off.isVisible()) await s.page.keyboard.press('Escape')
  await expect(off).toHaveCount(0)
  const erase = dialog.getByRole('button', { name: '모두 지우기…' })
  await erase.scrollIntoViewIfNeeded()
  await erase.focus()
  await s.page.keyboard.press('Enter')
  const all = s.page.getByRole('dialog', { name: '모두 지울까요?' })
  await expect(all.getByRole('button', { name: '취소' })).toBeFocused()
  // 뜨자마자의 Esc는 대화상자가 아직 듣지 않는다
  await settle(s.page)
  await s.page.keyboard.press('Escape')
  await expect(all).toHaveCount(0)
  await erase.focus()
  await hold(s.page, 'Enter')
  await settle(s.page)
  expect(await kept()).toEqual([true, 1])
})

test('다른 데이터에서 모은 것이 남아 있으면 지우기 전에 묻는다. 취소하면 그대로다', async ({ start, root }) => {
  const s = await start()
  const first = await turnOn(s)
  await copy(s.app, { text: '첫 데이터에서 모은 글' })
  await expect.poll(() => count(s.page)).toBe(1)
  await first.close().catch(() => {})
  await s.app.close()
  // 데이터 폴더가 바뀌면 설정은 비어 있고, 이 컴퓨터의 모음은 남아 있다
  const set = (value: string): string => {
    const db = new DatabaseSync(join(root, 'data', 'snotion.db'))
    const was = db.prepare('SELECT value FROM app_settings WHERE key = ?').get(CLIPS_ON) as { value: string }
    db.prepare('UPDATE app_settings SET value = ? WHERE key = ?').run(value, CLIPS_ON)
    db.close()
    return was.value
  }
  const mine = set('')
  const other = await start()
  let panel = await openPanel(other)
  await panel.getByRole('button', { name: '켜기', exact: true }).click()
  let ask = panel.getByRole('dialog', { name: '전에 모은 것을 지우고 켤까요?' })
  await expect(ask.getByRole('button', { name: '취소' })).toBeFocused()
  // 투명한 창이어도 확인 창은 바탕이 있어야 읽힌다
  expect(await ask.evaluate((d) => getComputedStyle(d).backgroundColor)).not.toBe('rgba(0, 0, 0, 0)')
  await shot(panel, 'enable-over-old')
  await panel.keyboard.press('Enter')
  await expect(ask).toHaveCount(0)
  await expect(panel.getByRole('button', { name: '켜기', exact: true })).toBeEnabled()
  expect((await state(other.page)).on).toBe(false)
  await other.app.close()

  // 첫 데이터로 돌아가면 그대로 있다
  set(mine)
  const back = await start()
  await expect.poll(() => count(back.page)).toBe(1)
  await back.app.close()

  set('')
  const again = await start()
  panel = await openPanel(again)
  await panel.getByRole('button', { name: '켜기', exact: true }).click()
  ask = panel.getByRole('dialog', { name: '전에 모은 것을 지우고 켤까요?' })
  await ask.getByRole('button', { name: '지우고 켜기' }).click()
  await expect(panel.getByText('모으는 중')).toBeVisible()
  expect(await count(again.page)).toBe(0)
})
