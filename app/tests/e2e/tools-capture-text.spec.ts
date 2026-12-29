/** 화면 글자 복사. 화면은 가짜이고 읽는 모델은 진짜다. 클립보드에 넣은 것은 가짜 화면이 적어 둔다 */
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, type Page, test } from '@playwright/test'
import { last, app, captureTests, covers, drag, fake, look, page, start, tool } from './capture-rig'

captureTests()
let files: string
test.beforeEach(() => { files = mkdtempSync(join(tmpdir(), 'snotion-text-')) })
test.afterEach(() => rmSync(files, { recursive: true, force: true }))

const LINES = ['하반기 자재 입고 점검표', '육각 볼트 M8 수량 1,250개', '다음 점검은 12월 28일']
/** 첫 모니터(640×400)에 보일 화면. 오른쪽 아래는 비어 있다 */
async function screen(): Promise<void> {
  const base64 = await page.evaluate(async (lines) => {
    const canvas = new OffscreenCanvas(640, 400)
    const g = canvas.getContext('2d')!
    g.fillStyle = 'white'
    g.fillRect(0, 0, 640, 400)
    g.fillStyle = '#222'
    g.font = "16px 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif"
    for (const [i, text] of lines.entries()) g.fillText(text, 40, 60 + i * 32)
    let out = ''
    for (const b of new Uint8Array(await (await canvas.convertToBlob()).arrayBuffer())) out += String.fromCharCode(b)
    return btoa(out)
  }, LINES)
  const file = join(files, 'screen.png')
  writeFileSync(file, Buffer.from(base64, 'base64'))
  await fake(new Function('s', `s.picture = ${JSON.stringify(file)}`) as (s: unknown) => void)
}
const texts = (): Promise<string[]> => fake((s) => s.texts)
const tight = (x: string): string => x.replace(/\s+/g, '')
const startText = (): Promise<void> => page.evaluate(() => void window.snotion.capture.startText().catch((e) => console.error(String(e))))
async function pick(from: [number, number], to: [number, number]): Promise<Page> {
  const [w] = await covers()
  await drag(w, from, to)
  return (await tool('panel'))[0]!
}
const done = (p: Page) => p.getByRole('heading', { name: '글자를 복사했습니다' })

test('고른 곳의 글자를 읽어 복사하고, 고쳐서 다시 복사한다. 그림은 남지 않는다', async () => {
  await screen()
  await startText()
  const panel = await pick([20, 30], [420, 140])
  await expect(done(panel)).toBeVisible({ timeout: 30_000 })
  await look(panel, 'text-done')
  const [read] = await texts()
  for (const line of LINES) expect(tight(read!)).toContain(tight(line))
  expect(read!.split('\n')).toHaveLength(3)
  const box = panel.getByRole('textbox', { name: '읽은 글' })
  await expect(box).toHaveValue(read!)
  await box.fill('고친 글')
  await panel.getByRole('button', { name: '고친 글 복사' }).click()
  await tool('panel', 0)
  expect(await texts()).toEqual([read, '고친 글'])
  // 붙이지 않았으니 오늘 일지도 첨부도 생기지 않는다
  expect(await page.evaluate(() => window.snotion.entries.list({}).then((l) => l.length))).toBe(0)
})
test('손대지 않으면 스스로 닫히고, 글 칸에 들어가 있으면 남는다', async () => {
  await screen()
  await startText()
  let panel = await pick([20, 30], [420, 140])
  await expect(done(panel)).toBeVisible({ timeout: 30_000 })
  await tool('panel', 0)
  await startText()
  panel = await pick([20, 30], [420, 140])
  await expect(done(panel)).toBeVisible({ timeout: 30_000 })
  await panel.getByRole('textbox', { name: '읽은 글' }).focus()
  await panel.waitForTimeout(7000)
  await expect(done(panel)).toBeVisible()
  await last(panel, 'Escape')
  await tool('panel', 0)
})
test('찍은 뒤에 글자 복사를 누르면 읽고 그림으로 돌아온다', async () => {
  await screen()
  await start('region')
  const panel = await pick([20, 30], [420, 140])
  await panel.getByRole('button', { name: '글자 복사' }).press('Enter')
  await expect(done(panel)).toBeVisible({ timeout: 30_000 })
  await panel.waitForTimeout(7000)
  await panel.getByRole('button', { name: '닫기' }).last().press('Enter')
  await expect(panel.getByText('400 × 110')).toBeVisible()
  expect(await texts()).toHaveLength(1)
})
test('글자가 없으면 알리고, 그림을 볼 수 있다. 클립보드는 그대로 둔다', async () => {
  await screen()
  await startText()
  const panel = await pick([440, 200], [620, 380])
  await expect(panel.getByRole('heading', { name: '글자를 찾지 못했습니다' })).toBeVisible({ timeout: 30_000 })
  await look(panel, 'text-none')
  await panel.getByRole('button', { name: '그림 보기' }).click()
  await expect(panel.getByText('180 × 180')).toBeVisible()
  expect(await texts()).toEqual([])
})
test('읽는 도중에 앱이 잠기면 그만두고, 풀면 그림에서 다시 할 수 있다', async () => {
  await screen()
  await page.evaluate(() => window.snotion.lock.enable('시험-1234'))
  await startText()
  const panel = await pick([0, 0], [639, 399])
  await expect(panel.getByRole('heading', { name: '글자를 읽는 중' })).toBeVisible()
  await page.evaluate(() => window.snotion.lock.lockNow())
  await expect.poll(() => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().some((w) => w.webContents.getURL().includes('#capture/panel') && w.isVisible()))).toBe(false)
  await page.waitForTimeout(3000)
  expect(await texts()).toEqual([])
  await page.evaluate(() => window.snotion.lock.unlock('시험-1234'))
  await expect(panel.getByText('639 × 399')).toBeVisible()
  await panel.getByRole('button', { name: '글자 복사' }).click()
  await expect(done(panel)).toBeVisible({ timeout: 20_000 })
  expect(await texts()).toHaveLength(1)
})
test('읽는 도중에 그만두면 클립보드를 바꾸지 않는다', async () => {
  await screen()
  await startText()
  const panel = await pick([0, 0], [639, 399])
  await expect(panel.getByRole('heading', { name: '글자를 읽는 중' })).toBeVisible()
  await look(panel, 'text-reading')
  await panel.getByRole('button', { name: '그만두기' }).click()
  await tool('panel', 0)
  await page.waitForTimeout(4000)
  expect(await texts()).toEqual([])
  expect(existsSync(files)).toBe(true)
})
