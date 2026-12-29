/** 회사가 막았을 때의 화면: 분명히 껐으면 지우고, 확인하지 못했으면 파일을 둔다. 정책 파일과 윈도우 정책은 시험용 값이다 */
import { existsSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, type Page } from '@playwright/test'
import { copy, count, hold, openPanel, type Session, settle, shot, state, test, touched, turnOn, watching } from './clips-app'

const folder = (root: string): string => join(root, 'data', '.profile', 'Clips')
const files = (root: string): string[] => (existsSync(folder(root)) ? readdirSync(folder(root)).sort() : [])
/** 환경 변수를 더해 켠다 */
async function launch(start: () => Promise<Session>, env: Record<string, string> = {}): Promise<Session> {
  Object.assign(process.env, env)
  try {
    return await start()
  } finally {
    for (const k of Object.keys(env)) delete process.env[k]
  }
}
const policy = (root: string, text: string): Record<string, string> => {
  writeFileSync(join(root, 'policy.json'), text)
  return { SNOTION_POLICY: join(root, 'policy.json') }
}
/** 켜서 하나 모으고 끈다 */
async function used(start: () => Promise<Session>, root: string): Promise<string[]> {
  const s = await start()
  await turnOn(s)
  await copy(s.app, { text: '어제 적은 회의 시간' })
  await expect.poll(() => count(s.page)).toBe(1)
  await s.app.close()
  return files(root)
}
/** 다시 켠 앱이 막힌 것을 알 때까지 기다리고 창을 연다 */
async function blocked(s: Session, why: string): Promise<Page> {
  await expect.poll(() => state(s.page).then((x) => x.block)).toBe(why)
  return openPanel(s)
}

test('회사 정책 파일이 끄면 다시 켤 때 지우고 까닭을 보인다', async ({ root, start }) => {
  await used(start, root)
  const s = await launch(start, policy(root, '{"version":1,"clipboard":"off"}'))
  await expect.poll(() => files(root)).toEqual([])
  const panel = await blocked(s, 'company')
  await expect(panel.getByText('회사 정책이 클립보드 모음을 껐습니다')).toBeVisible()
  await expect(panel.getByText('전에 모은 것이 있었다면 모두 지웠습니다.')).toBeVisible()
  await expect(panel.getByRole('button', { name: '모은 것 모두 지우기…' })).toHaveCount(0)
  await shot(panel, 'policy-company')
  expect([await watching(s.app), await touched(s.app)]).toEqual([0, []])
  await panel.getByRole('button', { name: '사내 모드 설정' }).click()
  await expect(s.page.getByRole('dialog', { name: '설정' }).getByRole('heading', { name: '사내 모드' })).toBeVisible()
})

test('정책 파일을 읽지 못하면 모으지 않고 파일은 그대로 둔다', async ({ root, start }) => {
  const before = await used(start, root)
  const s = await launch(start, policy(root, '{"version":1,'))
  const panel = await blocked(s, 'company-unread')
  await expect(panel.getByText('회사 정책 파일을 읽지 못했습니다')).toBeVisible()
  await expect(panel.getByText('모아 둔 것은 지우지 않았습니다.')).toBeVisible()
  await expect(panel.getByText('회사의 컴퓨터 담당자에게 알려 주세요. 파일 이름과 까닭은 ‘사내 모드 설정’에 있습니다.')).toBeVisible()
  await shot(panel, 'policy-company-unread')
  expect([files(root), await watching(s.app)]).toEqual([before, 0])
})

test('윈도우 정책이 끄면 볼 수는 없고 지울 수는 있다', async ({ root, start }) => {
  const before = await used(start, root)
  const s = await launch(start, { SNOTION_TEST_WINPOLICY: 'off' })
  const panel = await blocked(s, 'windows')
  await expect(panel.getByText('회사가 윈도우의 클립보드 기록을 꺼 두었습니다')).toBeVisible()
  await expect(panel.getByText('어제 적은 회의 시간')).toHaveCount(0)
  await shot(panel, 'policy-windows')
  expect([files(root), await watching(s.app)]).toEqual([before, 0])
  expect(await s.page.evaluate(() => window.snotion.clips.list('', 'all'))).toEqual({ rows: [], total: 0 })

  await panel.getByRole('button', { name: '모은 것 모두 지우기…' }).click()
  const ask = panel.getByRole('dialog', { name: '모두 지울까요?' })
  await expect(ask).toBeVisible()
  // 되돌릴 수 없으므로 취소에 초점이 있다
  await expect(ask.getByRole('button', { name: '취소' })).toBeFocused()
  // Esc는 묻는 칸만 닫는다
  await panel.keyboard.press('Escape')
  await expect(ask).toBeHidden()
  expect(files(root)).toEqual(before)
  await panel.getByRole('button', { name: '모은 것 모두 지우기…' }).focus()
  await hold(panel, 'Enter')
  await settle(panel)
  expect(files(root)).toEqual(before)
  // 누르고 있으면 묻는 칸이 열리고 닫히기를 되풀이한다. 열린 채 끝났으면 닫는다
  if (await ask.isVisible()) await panel.keyboard.press('Escape')
  await expect(ask).toBeHidden()

  // 설정에서 물을 때도 같다. 이미 꺼진 것이라 '끌까요'라고 묻지 않는다
  await s.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes('index.html'))!.webContents.send('snotion:event', 'command', { id: 'settings', arg: 'tools/clips' }))
  await s.page.getByRole('dialog', { name: '설정' }).getByRole('button', { name: '모은 것 모두 지우기…' }).click()
  const fromSettings = s.page.getByRole('dialog', { name: '모두 지울까요?' })
  await expect(fromSettings.getByRole('button', { name: '취소' })).toBeFocused()
  await fromSettings.getByRole('button', { name: '취소' }).click()
  expect(files(root)).toEqual(before)
  await panel.getByRole('button', { name: '모은 것 모두 지우기…' }).click()
  await ask.getByRole('button', { name: '끄고 모두 지우기' }).click()
  await expect.poll(() => files(root)).toEqual([])
  await expect(panel.getByRole('button', { name: '모은 것 모두 지우기…' })).toHaveCount(0)
})

test('윈도우 정책을 확인하지 못하면 켜지 않는다', async ({ root, start }) => {
  const s = await launch(start, { SNOTION_TEST_WINPOLICY: 'unread' })
  const panel = await openPanel(s)
  await panel.getByRole('button', { name: '켜기', exact: true }).click()
  await expect(panel.getByText('회사가 막았는지 확인하지 못했습니다')).toBeVisible()
  await shot(panel, 'policy-unread')
  expect([files(root), await watching(s.app), (await state(s.page)).on]).toEqual([[], 0, false])
})
