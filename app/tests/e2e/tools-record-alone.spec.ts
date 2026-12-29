/** 기록을 쓰지 않는 사람의 녹화. 기록 창을 보지 않고 켜서, 다듬고, 파일로 저장한다 */
import { existsSync, readdirSync, rmSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { expect, type Page, test } from '@playwright/test'
import type { FakeOs } from '../../src/main/platform/os'
import type { ToolFrom } from '../../src/shared/tools/alone'
import { app, dir, files, finish, last, live, look, page, plan, readVideo, recordTests, tool, wait } from './record-rig'

recordTests()

/** 기록 창 밖에서 시작한 것처럼 부른다 */
async function begin(by?: ToolFrom): Promise<Page> {
  await page.evaluate((x) => window.snotion.record.start('screen', x), by)
  const [bar] = await tool('bar')
  await expect(bar!.getByRole('toolbar')).toBeVisible()
  return bar!
}
async function record(by?: ToolFrom, ms = 700): Promise<Page> {
  const bar = await begin(by)
  await bar.keyboard.press('KeyR')
  await live(bar)
  await wait(ms)
  await finish(bar)
  return bar
}
const shown = (): Promise<boolean> => app.evaluate(({ BrowserWindow }) =>
  BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes('index.html'))!.isVisible())
const kept = async (): Promise<unknown> => ({
  entries: await page.evaluate(() => window.snotion.entries.list({}).then((l) => l.map((e) => [e.id, e.updatedAt]))),
  attached: existsSync(join(dir, 'attachments')) ? readdirSync(join(dir, 'attachments'), { recursive: true }) : []
})
/** 시험에서는 비디오 폴더 대신 여기에 저장한다 */
const SAVED = (): string => join(dir, '.saved', 'videos', 'DotMemo')
const saveTo = (to: string): Promise<void> =>
  app.evaluate(({ dialog }, path) => { dialog.showSaveDialog = async () => ({ canceled: false, filePath: path }) }, to)

test('기록 창을 보지 않고 녹화해서 다듬고 파일로 저장한다. 기록과 첨부는 그대로다', async () => {
  await plan({ what: 'screen', wait: false })
  const before = await kept()
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes('index.html'))!.hide())
  const bar = await record('alone', 3200)
  await expect(bar.getByRole('button', { name: '파일로 저장' })).toBeFocused()
  await wait(500)
  await look(bar, 'done-alone')

  await bar.getByRole('button', { name: '다듬기' }).click()
  await expect(bar.getByRole('slider', { name: '시작' })).toBeFocused()
  await bar.keyboard.press('ArrowRight')
  await expect(bar.getByRole('status').filter({ hasText: '부터' })).toContainText('00:01.0부터')
  await bar.getByRole('button', { name: '잘라서 새로 저장' }).click()
  await expect(bar.getByRole('heading', { name: '앞뒤를 잘랐습니다' })).toBeVisible({ timeout: 10_000 })

  // 저장할 자리를 묻지 않는다. 물으면 여기서 실패한다
  await app.evaluate(({ dialog }) => { dialog.showSaveDialog = async () => { throw new Error('자리를 물었습니다.') } })
  await bar.getByRole('button', { name: '파일로 저장' }).click()
  await expect(bar.getByRole('heading', { name: '파일로 저장했습니다' })).toBeVisible()
  const cut = files().find((f) => f.includes('_cut'))!
  const to = join(SAVED(), cut)
  await expect(bar.getByText(cut, { exact: true })).toBeVisible()
  await expect(bar.getByRole('button', { name: '폴더에서 보기' })).toBeFocused()
  await wait(300)
  await look(bar, 'saved')
  expect(statSync(to).size).toBe(statSync(join(dir, 'media', cut)).size)
  expect(readdirSync(SAVED())).toEqual([cut])
  await bar.getByRole('button', { name: '폴더에서 보기' }).click()
  expect(await app.evaluate(() => (globalThis as { __snotionOs?: FakeOs }).__snotionOs!.files.shown)).toEqual([to])
  // 최근 작업에는 저장한 파일과, 저장하지 않은 원래 녹화가 하나씩 있다
  const works = await page.evaluate(() => window.snotion.works.list().then((l) => l.map((w) => [w.tool, w.title, w.path !== null])))
  expect(works).toEqual([['record', cut, true], ['record', files().find((f) => !f.includes('_cut')), false]])
  expect(await shown()).toBe(false)
  await last(bar, 'Escape')
  await tool('bar', 0)
  expect(await shown()).toBe(false)
  expect(await kept()).toEqual(before)
})

test('첫 단추는 기록에서 켰을 때와 따로 켰을 때를 나누어 기억한다', async () => {
  await plan({ what: 'screen', wait: false })
  const note = { name: '오늘 일지에 붙이기' }
  const file = { name: '파일로 저장' }
  let bar = await record()
  await expect(bar.getByRole('button', note)).toBeFocused()
  await saveTo(join(dir, '하나.mp4'))
  await bar.getByRole('button', { name: '다른 이름으로 저장' }).click()
  await expect(bar.getByRole('heading', { name: '파일로 저장했습니다' })).toBeVisible()
  await expect(bar.getByText('하나.mp4', { exact: true })).toBeVisible()
  // 돌아가면 저장한 것도 붙일 수 있다
  await bar.getByRole('button', { name: '녹화로 돌아가기' }).click()
  await expect(bar.getByRole('button', file)).toBeFocused()
  await last(bar, 'Escape')
  await tool('bar', 0)

  bar = await record('key')
  await expect(bar.getByRole('button', file)).toBeFocused()
  await bar.getByRole('button', note).click()
  await expect(bar.getByRole('heading', { name: '붙였습니다' })).toBeVisible()
  await last(bar, 'Escape')
  await tool('bar', 0)

  bar = await record('key')
  await expect(bar.getByRole('button', note)).toBeFocused()
  await last(bar, 'Escape')
  await tool('bar', 0)

  bar = await record('alone')
  await expect(bar.getByRole('button', file)).toBeFocused()
  // 새로 찍어도 따로 켠 것으로 남는다
  await bar.getByRole('button', { name: '새로 찍기' }).click()
  const now = async (): Promise<unknown> => (await tool('bar'))[0]!.evaluate(() => window.snotion.record.state().then((x) => [x.phase, x.from]))
  await expect.poll(() => now().catch(() => null)).toEqual(['pick', 'alone'])
})

test('끝 카드에서 전문가를 누르면 그 녹화로 동영상 편집이 열리고, 고른 모드를 편집 창도 읽는다', async () => {
  await plan({ what: 'screen', wait: false })
  const bar = await record('alone')
  const fix = bar.getByRole('group', { name: '고치기' })
  await expect(fix.getByRole('button')).toHaveText(['간단', '전문가'])
  await expect(bar.getByRole('button', { name: '다듬기' })).toBeVisible()
  await look(bar, 'done')
  await fix.getByRole('button', { name: '전문가' }).click()
  await expect.poll(() => app.windows().some((w) => w.url().includes('video/editor'))).toBe(true)
  const editor = app.windows().find((w) => w.url().includes('video/editor'))!
  await expect(editor.locator('canvas[data-drawn]')).toBeVisible()
  await expect(editor.locator('[data-kind="media"]')).toHaveCount(1)
  await look(editor, 'edit')
  expect(await editor.evaluate(() => localStorage.getItem('video-expert'))).toBe('1')
  // 편집하는 녹화를 기록에 붙여도, 프로젝트가 쓰므로 제자리에 남는다
  const [name] = files().filter((n) => n.endsWith('.mp4'))
  expect(await page.evaluate((n) => window.snotion.record.attach(n, { type: 'journal' }), name!)).toMatchObject({ linked: false })
  expect(files().filter((n) => n.endsWith('.mp4'))).toHaveLength(1)
})

test('저장하지 않은 녹화를 최근 작업에서 다시 열어 저장한다. 없어졌으면 까닭을 알리고 목록에서 뺀다', async () => {
  await plan({ what: 'screen', wait: false })
  let bar = await record('alone')
  await last(bar, 'Escape')
  await tool('bar', 0)
  const [name] = files()
  const works = (): Promise<{ id: string; title: string }[]> => page.evaluate(() => window.snotion.works.list())
  const [work] = await works()
  expect(work!.title).toBe(name)
  const reopen = (): Promise<void> => page.evaluate((id) => window.snotion.works.open(id), work!.id)
  await reopen()
  ;[bar] = (await tool('bar')) as [Page]
  await expect(bar.getByRole('heading', { name: /에 찍은 녹화$/ })).toBeVisible()
  await expect(bar.getByRole('button', { name: '파일로 저장' })).toBeFocused()
  await wait(400)
  await look(bar, 'reopened')
  await bar.getByRole('button', { name: '다듬기' }).click()
  await expect(bar.getByRole('slider', { name: '시작' })).toBeVisible()
  await last(bar, 'Escape')
  await last(bar, 'Escape')
  await tool('bar', 0)

  rmSync(join(dir, 'media', name!))
  await reopen()
  const notes = (): Promise<string[]> => app.evaluate(() => (globalThis as { __snotionOs?: FakeOs }).__snotionOs!.notes.map((n) => n.body))
  await expect.poll(notes).toEqual(['녹화 파일을 찾지 못했습니다.'])
  expect(await works()).toEqual([])
  await tool('bar', 0)
})

test('찍은 영상을 그 자리에서 보고, 표시한 곳으로 간다', async () => {
  await plan({ what: 'screen', wait: false })
  const bar = await begin()
  await bar.keyboard.press('KeyR')
  await live(bar)
  await wait(1500)
  await bar.keyboard.press('KeyM')
  await wait(2000)
  await finish(bar)
  await expect(bar.locator('video')).not.toHaveAttribute('controls')
  await bar.keyboard.press('Space')
  await expect(bar.getByRole('button', { name: '멈추기' })).toBeVisible()
  await bar.keyboard.press('Space')
  await expect(bar.getByRole('button', { name: '이어 보기' })).toBeVisible()
  const at = (): Promise<number> => bar.locator('video').evaluate((v: HTMLVideoElement) => v.currentTime)
  const slider = bar.getByRole('slider', { name: '보는 자리' })
  const mark = slider.locator('b')
  await expect(mark).toHaveCount(1)
  // 카드가 커지고 창이 따라 커지는 동안 잰 자리는 어긋난다
  await wait(500)
  const m = (await mark.boundingBox())!
  // 표시에서 조금 빗나가게 눌러도 그 표시로 간다
  await bar.mouse.click(m.x + m.width / 2 + 3, m.y + m.height / 2)
  const time = Number.parseFloat((await mark.evaluate((b) => b.style.left))) / 100
  const long = (await readVideo(files()[0]!)).duration
  await expect.poll(at).toBeCloseTo(time * long, 1)
  await wait(400)
  await look(bar, 'player')
  await slider.press('Home')
  await expect.poll(at).toBe(0)
  await slider.press('ArrowRight')
  await expect.poll(at).toBeCloseTo(1, 1)
  await slider.press('End')
  await expect.poll(at).toBeGreaterThan(long - 0.3)
  // Tab으로 옮겨 간 단추에서는 스페이스가 재생이 아니라 그 단추를 누른다
  await bar.getByRole('button', { name: '다듬기' }).focus()
  await bar.keyboard.press('Space')
  await expect(bar.getByRole('slider', { name: '시작' })).toBeVisible()
})

test('세는 동안 남은 초를 마름모로 보인다', async () => {
  await plan({ what: 'region', wait: true })
  await page.evaluate(() => window.snotion.record.start('region'))
  const [bar] = await tool('bar')
  await expect(bar!.getByRole('toolbar')).toBeVisible()
  const [area] = await tool('area')
  await bar!.keyboard.press('KeyR')
  await expect(area!.locator('b')).toHaveText('3')
  await expect(area!.locator('b ~ i[data-on]')).toHaveCount(1)
  await wait(250)
  await look(area!, 'count')
  await look(bar!, 'count-bar')
  await expect(area!.locator('b')).toHaveText('1', { timeout: 4000 })
  await expect(area!.locator('b ~ i[data-on]')).toHaveCount(3)
  await bar!.keyboard.press('Escape')
  await expect(bar!.getByRole('button', { name: '녹화', exact: true })).toBeVisible()
  await expect(area!.locator('b')).toHaveCount(0)
})
