/** 덮는 창을 미리 만들어 둔 캡처. 다른 화면 시험은 창의 수를 세므로 미리 만들기를 끄고 돌고, 여기서만 켠다 */
import { expect, test } from '@playwright/test'
import { app, captureTests, covers, drag, page, start, tool } from './capture-rig'

test.beforeAll(() => { process.env['SNOTION_E2E_AHEAD'] = '1' })
test.afterAll(() => { delete process.env['SNOTION_E2E_AHEAD'] })
captureTests()

const visible = (): Promise<number> => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().filter((w) => w.isVisible() && w.webContents.getURL().includes('#capture/cover')).length)
/** 찍은 뒤에만 만들어 둔다. 한 번 찍으려다 그만둔다 */
const ahead = async (): Promise<void> => {
  await start('region')
  const [w] = await covers()
  await expect.poll(visible).toBe(2)
  await w.keyboard.press('Escape').catch(() => {})
  await expect.poll(visible).toBe(0)
  for (const w of await tool('cover', 2)) await w.waitForLoadState('load')
}

test('미리 만든 창은 숨어 있고, 찍으면 그 창이 뜬 뒤 새 창을 다시 숨겨 둔다', async () => {
  await ahead()
  expect(await visible()).toBe(0)
  const before = await tool('cover', 2)
  for (let turn = 0; turn < 3; turn++) {
    await start('region')
    const [w] = await covers()
    if (!turn) expect(before).toContain(w)
    await expect.poll(visible).toBe(2)
    await drag(w, [100, 100], [200, 160])
    const [panel] = await tool('panel')
    await expect(panel!.getByText('100 × 60')).toBeVisible()
    await panel!.keyboard.press('Escape').catch(() => {})
    await tool('panel', 0)
    await tool('cover', 2)
    expect(await visible()).toBe(0)
  }
})

test('그만두어도 덮은 창은 남지 않고, 단축키를 끄면 미리 만든 창도 없앤다', async () => {
  await ahead()
  await start('region')
  const [w] = await covers()
  await expect.poll(visible).toBe(2)
  await w.keyboard.press('Escape').catch(() => {})
  await expect.poll(visible).toBe(0)
  await tool('cover', 2)
  await page.evaluate(() => window.snotion.settings.set('v5_tool_capture_key', ''))
  await tool('cover', 0)
})

test('설정에서 속도를 재면 숫자만 보이고, 덮는 창은 뜨지 않는다', async () => {
  const report = await page.evaluate(() => window.snotion.capture.measure())
  expect(report.monitors).toHaveLength(2)
  expect(report.measured['cover.shown']).toHaveLength(3)
  expect(report.measured['cover.shown.ahead']).toHaveLength(3)
  expect(await visible()).toBe(0)
})

test('늘 켜기로 두면 찍기 전에도 숨긴 채 준비되고, 첫 캡처가 그 창으로 뜬다', async () => {
  await tool('cover', 0)
  await page.evaluate(() => window.snotion.settings.set('v5_tool_capture_ready', 'on'))
  const before = await tool('cover', 2)
  for (const w of before) await w.waitForLoadState('load')
  expect(await visible()).toBe(0)
  await start('region')
  const [w] = await covers()
  expect(before).toContain(w)
  await expect.poll(visible).toBe(2)
  await w.keyboard.press('Escape').catch(() => {})
  await tool('cover', 2)
  await page.evaluate(() => window.snotion.settings.set('v5_tool_capture_ready', 'off'))
  // 방금 찍었으므로 10분 동안은 끄기로 두어도 남는다
  await tool('cover', 2)
  expect(await visible()).toBe(0)
})
