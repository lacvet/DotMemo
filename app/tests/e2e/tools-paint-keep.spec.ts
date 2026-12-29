/** 그림 편집: 되돌리기 자료를 파일에 내려 두어도 점 하나까지 같은지, 잠기거나 적지 못할 때도 잃지 않는지 */
import { chmodSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { edit } from './paint-edits'
import { drafts, filesIn, written } from './paint-note'
import { app, crash, create, digest, dir, openEditor, page, paintTests, w } from './paint-rig'

const folder = (): string => join(dir, 'PictureDrafts')
const weight = () => w.evaluate(() => window.paintRig.paint.read.weight())
const steps = () => w.evaluate(() => { const d = window.paintRig.state.getState().doc!; return { at: d.at, n: d.steps.length } })
const go = (at: number): Promise<void> => w.evaluate((n) => window.paintRig.paint.files.go(n), at)
const stroke = (x: number): Promise<void> => w.evaluate(async (from) => {
  const { paint } = window.paintRig
  const at = (px: number, py: number) => ({ x: px, y: py, pressure: 0.5, type: 'mouse' as const })
  await paint.draw.begin({ tip: 'brush', ink: '#0090ff', size: 30, hard: 0.6, opacity: 1, steady: 0, from: { x: 0, y: 0 } } as never, at(from, 60) as never)
  await paint.draw.move([at(from + 60, 300)] as never)
  await paint.draw.end('긋기', 'brush')
}, x)

paintTests()

test('되돌리기 자료를 파일에 내려 두고 되돌려도 점 하나까지 같다. 꺼져도 마지막 모습에서 잇는다', async () => {
  test.setTimeout(240_000)
  await w.evaluate(() => window.paintRig.paint.read.tight(4, 0.2, 1))
  await create(1600, 1100)
  const marks = await edit(20261225, 200, true)
  const last = marks.at(-1)!
  await expect.poll(async () => (await weight()).away, { timeout: 60_000 }).toBeGreaterThan(20)
  const { n } = await steps()
  for (const at of [0, n - 1, Math.floor(n / 2), n - 1]) {
    await go(at)
    expect(marks).toContain(await digest())
  }
  expect(await digest()).toBe(last)
  for (let i = 0; i < 30; i++) await w.evaluate(() => window.paintRig.paint.files.undo())
  for (let i = 0; i < 30; i++) await w.evaluate(() => window.paintRig.paint.files.redo())
  expect(await digest()).toBe(last)
  await written()
  expect(drafts()).toHaveLength(1)
  await crash()
  await openEditor()
  await w.getByRole('button', { name: '이어서 하기' }).click()
  await expect.poll(() => w.evaluate(() => window.paintRig.state.getState().doc !== null)).toBe(true)
  expect(await digest()).toBe(last)

  // 저장하면 파일이 사라지므로, 파일에만 있던 때로는 되돌아가지 않는다. 남은 단계는 모두 열린다
  await w.evaluate(() => window.paintRig.paint.read.tight(4, 0.2, 1))
  await edit(77, 60)
  await expect.poll(async () => (await weight()).away, { timeout: 60_000 }).toBeGreaterThan(0)
  const before = await digest()
  await w.keyboard.press('Control+s')
  await w.getByRole('button', { name: '오늘 일지에 붙이기' }).click()
  await expect.poll(() => w.evaluate(() => window.paintRig.state.getState().saving), { timeout: 30_000 }).toBe(false)
  expect(filesIn('PictureDrafts')).toEqual([])
  expect((await weight()).away).toBe(0)
  const now = await steps()
  await go(0)
  await go(now.n - 1)
  expect(await digest()).toBe(before)
})

test('앱이 잠긴 동안 고친 것은 잠금을 풀면 적는다', async () => {
  await create(800, 600)
  await page.evaluate(() => window.snotion.lock.enable('시험-1234'))
  await page.evaluate(() => window.snotion.lock.lockNow())
  const shown = (): Promise<boolean> => app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows().find((x) => x.webContents.getURL().includes('#paint/'))!.isVisible())
  await expect.poll(shown).toBe(false)
  await stroke(100)
  const seen = await digest()
  await w.waitForTimeout(600)
  expect(filesIn('PictureDrafts')).toEqual([])
  await page.evaluate(() => window.snotion.lock.unlock('시험-1234'))
  await expect.poll(shown).toBe(true)
  await written()
  await page.evaluate(() => window.snotion.lock.disable('시험-1234'))
  await crash()
  await openEditor()
  await w.getByRole('button', { name: '이어서 하기' }).click()
  await expect.poll(() => w.evaluate(() => window.paintRig.state.getState().doc !== null)).toBe(true)
  expect(await digest()).toBe(seen)
})

test('적지 못하면 한 번만 알리고, 고치는 일과 되돌리기는 그대로 된다', async () => {
  test.skip(process.platform === 'win32', '폴더의 권한을 바꾸는 시험이다')
  await create(800, 600)
  await stroke(50)
  await written()
  // 파일을 지우고 폴더를 막는다. 외장 디스크를 뽑은 것과 같다
  const was = await digest()
  await w.evaluate(async () => { for (const f of window.paintRig.state.getState().files) await window.paintRig.paint.files.hold(f.id) })
  await w.evaluate(() => window.paintRig.paint.files.create('둘째', 800, 600, '#ffffff'))
  chmodSync(folder(), 0o500)
  try {
    await stroke(200)
    await expect(w.getByText('지금 저장해 두세요.', { exact: false })).toHaveCount(1)
    await expect(w.getByText('편집 중인 상태를 저장해 두었습니다')).toHaveCount(0)
    await stroke(300)
    await w.waitForTimeout(600)
    await expect(w.getByText('지금 저장해 두세요.', { exact: false })).toHaveCount(1)
    const { n } = await steps()
    expect(n).toBe(3)
    await go(0)
    await go(2)
  } finally {
    chmodSync(folder(), 0o700)
  }
  expect(was).not.toBe(await digest())
})
