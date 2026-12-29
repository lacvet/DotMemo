/** '도구' 화면의 카드에서 시작한 일이 끝까지 이어지는지: 간단, 이름 가리고 캡처, 배경 지우기, 단축키 정하기 */
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { deflateSync } from 'node:zlib'
import { expect, type Locator, type Page, test } from '@playwright/test'
import { app, captureTests, covers, drag, fake, last, look, page, start, tool } from './capture-rig'

captureTests()
const cards = (): Locator => page.getByRole('region', { name: '도구', exact: true })
const press = (name: string | RegExp): Promise<void> => cards().getByRole('button', { name, exact: true }).click()
test.beforeEach(async () => {
  await fake(() => {})
  await page.getByRole('navigation', { name: '사이드바' }).getByRole('button', { name: '도구', exact: true }).click()
  await expect(cards().getByRole('article')).toHaveCount(5)
})
/** 팔레트가 뜬 뒤 영역을 끌어 찍는다 */
const shoot = async (): Promise<Page> => {
  const [w] = await covers()
  await drag(w, [100, 100], [420, 300])
  const [panel] = await tool('panel')
  return panel!
}
const paper = (panel: Page): Locator => panel.getByRole('application', { name: '주석을 다는 그림' })
const chosen = (panel: Page): Locator => panel.getByRole('toolbar', { name: '주석 도구' }).getByRole('button', { pressed: true })

test("'간단'은 찍은 자리에서 주석을 바로 열고, 그냥 찍으면 열지 않는다", async () => {
  await press(/^간단 ?찍은/)
  const panel = await shoot()
  await expect(paper(panel)).toBeVisible()
  await look(panel, 'flow-mark')
  await panel.keyboard.press('Escape')
  await last(panel, 'Escape')
  await tool('panel', 0)
  await start('region')
  const next = await shoot()
  await expect(next.getByRole('button', { name: '오늘 일지에 붙이기' })).toBeFocused()
  await expect(paper(next)).toHaveCount(0)
})
test("'이름 가리고 캡처'는 가리기를 고른 채로 열고, 다음에는 쓰던 도구로 돌아온다", async () => {
  await press('이름 가리고 캡처')
  const panel = await shoot()
  await expect(paper(panel)).toBeVisible()
  await expect(chosen(panel)).toHaveAccessibleName(/^가리기/)
  await look(panel, 'flow-cover')
  await panel.keyboard.press('Escape')
  await last(panel, 'Escape')
  await tool('panel', 0)
  await press(/^간단 ?찍은/)
  const next = await shoot()
  await expect(paper(next)).toBeVisible()
  await expect(chosen(next)).not.toHaveAccessibleName(/^가리기/)
})

/** 가운데에 네모가 있는 그림 */
function square(w: number, h: number): Buffer {
  const crc = (b: Buffer): number => { let c = ~0; for (const x of b) { c ^= x; for (let i = 0; i < 8; i++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0) } return ~c >>> 0 }
  const chunk = (type: string, data: Buffer): Buffer => {
    const body = Buffer.concat([Buffer.from(type), data]), out = Buffer.alloc(body.length + 8)
    out.writeUInt32BE(data.length); body.copy(out, 4); out.writeUInt32BE(crc(body), body.length + 4)
    return out
  }
  const raw = Buffer.alloc((w * 3 + 1) * h, 255)
  for (let y = 0; y < h; y++) {
    raw[y * (w * 3 + 1)] = 0
    if (y > h / 4 && y < h * 0.75) for (let x = Math.floor(w / 4); x < w * 0.75; x++) raw.set([20, 110, 220], y * (w * 3 + 1) + 1 + x * 3)
  }
  const head = Buffer.alloc(13); head.writeUInt32BE(w); head.writeUInt32BE(h, 4); head.set([8, 2, 0, 0, 0], 8)
  return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))])
}
test("'배경 지우기'는 그림을 고르게 하고 바로 시작하며, 고르지 않으면 시작 화면에 머문다", async () => {
  const data = await app.evaluate(({ app: a }) => a.getPath('userData'))
  const file = join(data, '문패.png')
  writeFileSync(file, square(320, 200))
  const choose = (paths: string[]): Promise<void> => app.evaluate(({ dialog }, list) => {
    dialog.showOpenDialog = (async () => ({ canceled: !list.length, filePaths: list })) as typeof dialog.showOpenDialog
  }, paths)
  await choose([file])
  const opening = app.waitForEvent('window')
  await press('배경 지우기')
  const w = await opening
  await expect(w.getByRole('status').filter({ hasText: '지울 곳' })).toHaveText(/지울 곳 7\d%/, { timeout: 15_000 })
  await look(w, 'flow-cut')
  // 켜져 있는 창에 다시 시켜도 이어진다. 고르지 않으면 하던 그림에 아무 일도 하지 않는다
  await w.keyboard.press('Escape')
  await expect(w.getByRole('status').filter({ hasText: '지울 곳' })).toHaveCount(0)
  await choose([])
  await press('비뚤어진 사진 바로잡기')
  await w.waitForTimeout(500)
  await expect(w.getByRole('button', { name: '바로잡기', exact: true })).toHaveCount(0)
})

test('카드에서 단축키를 정하고, 겹치면 까닭을 보고 이어서 다시 누르고, 없앤다', async () => {
  const saved = (key: string): Promise<string | undefined> => page.evaluate((k) => window.snotion.settings.all().then((x) => x[k]), key)
  const chip = cards().getByRole('article', { name: '영상' }).getByRole('button', { name: /^화면 녹화 (단축키|키를)/ })
  const place = (): Promise<number> => page.getByRole('region', { name: '최근 작업' }).evaluate((e) => e.getBoundingClientRect().top)
  const top = await place()
  await chip.click()
  await expect(chip).toHaveAccessibleName('화면 녹화 키를 누르세요')
  await expect(page.getByRole('status').filter({ hasText: '함께 누릅니다' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(chip).toHaveAccessibleName('화면 녹화 단축키 정하기')
  await chip.focus()
  await page.keyboard.press('Enter')
  await expect(chip).toHaveAccessibleName('화면 녹화 키를 누르세요')
  await page.keyboard.press('ControlOrMeta+Alt+x')
  const why = page.getByRole('alert').filter({ hasText: '‘화면 캡처’ 단축키와 같습니다' })
  await expect(why).toBeVisible()
  expect(await saved('v5_tool_record_key')).toBeFalsy()
  // 알리는 글이 떠도 카드의 크기는 그대로다
  expect(await place()).toBe(top)
  await page.keyboard.press('ControlOrMeta+Alt+y')
  await expect(why).toHaveCount(0)
  await expect.poll(() => saved('v5_tool_record_key')).toBe('Ctrl+Alt+Y')
  await expect(chip).toHaveAccessibleName(/^화면 녹화 단축키 (⌥⌘Y|Ctrl\+Alt\+Y)$/)
  await chip.click()
  await page.keyboard.press('Delete')
  await expect.poll(() => saved('v5_tool_record_key')).toBe('')
  await expect(chip).toHaveAccessibleName('화면 녹화 단축키 정하기')
})
