/** 말하는 낱말의 모양과, 자막에서 찾아 바꾸기 */
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, type Locator, test } from '@playwright/test'
import type { Caption, Project, Track } from '../../src/renderer/src/features/tools/video/project/model'
import { WORD_NAMES } from '../../src/renderer/src/features/tools/video/project/presets'
import { app, dir, far, keep, lay, look, movie, openClip, S, start, state, videoTests, win } from './video-rig'
import { tr } from '../../src/shared/i18n'

videoTests()
const F = S / 30
const now = (): Promise<Project> => state((x) => x.draft ?? x.history!.now.project)
const caps = async (): Promise<Caption[]> => (await now()).tracks.find((t) => t.kind === 'caption')!.clips as Caption[]
const texts = async (): Promise<string[]> => (await caps()).map((c) => c.text)
const seek = (t: number): Promise<void> => win.evaluate((x) => window.videoRig.screen.seek(x), t)
const expert = (): Promise<void> => win.getByRole('radio', { name: '전문가', exact: true }).click()
const version = (): number => {
  const folder = join(dir, 'data', 'media', 'video')
  return (JSON.parse((JSON.parse(readFileSync(join(folder, readdirSync(folder)[0]!, 'project.json'), 'utf8')) as { project: string }).project) as { v: number }).v
}
/** 2초마다 하나씩 */
const write = (...words: string[]): Promise<void> => win.evaluate(([all, second]) => {
  window.videoRig.edit('시험', (p) => ({
    ...p, seq: 100, tracks: p.tracks.map((t): Track => (t.kind === 'caption' ? { ...t, clips: all.map((text, i) => ({ kind: 'caption', id: `c${i}`, at: i * second, long: second, text })) } : t))
  }))
}, [words, 2 * S] as const)
const size = (w: number, h: number): Promise<void> => app.evaluate(({ BrowserWindow }, [a, b]) =>
  BrowserWindow.getAllWindows().find((q) => q.webContents.getURL().includes('video/editor'))!.setSize(a!, b!), [w, h])

test('간단 모드에서 말하는 낱말의 모양과 색을 고르고, 없음으로 돌리면 처음과 같다', async () => {
  await start()
  await openClip(lay('clip'))
  await write('물건을 고르고 신청합니다')
  await seek(1.2 * S)
  await win.evaluate(() => window.videoRig.state.setState({ sel: 'c0', panel: true }))
  await keep('plain', 1.2 * S)
  await win.getByRole('button', { name: '말하는 낱말' }).click()
  const box = win.getByRole('region', { name: '말하는 낱말' })
  const pick = (name: string): Locator => box.getByRole('button', { name, exact: true })
  for (const { how, name } of WORD_NAMES.slice(1).map((x) => ({ ...x, name: tr(x.name) }))) {
    await pick(name).click()
    expect((await now()).styles).toEqual({ word: { how } })
    await expect(pick(name)).toHaveAttribute('aria-pressed', 'true')
    await keep(name, 1.2 * S)
  }
  for (const [a, b] of [['plain', '색'], ['색', '판'], ['색', '크게'], ['색', '말한 데까지'], ['판', '크게']] as const) expect([a, b, (await far(a, b)) > 0.02]).toEqual([a, b, true])
  await expect(pick('노랑')).toHaveAttribute('aria-pressed', 'true')
  await pick('민트').click()
  expect((await now()).styles).toEqual({ word: { how: 'sofar', color: '#7ee8c7' } })
  await expect.poll(version).toBe(3)
  await look('say-1-simple')
  await pick('노랑').click()
  expect((await now()).styles).toEqual({ word: { how: 'sofar' } })
  await pick('없음').click()
  expect('styles' in (await now())).toBe(false)
  await keep('back', 1.2 * S)
  expect(await far('plain', 'back')).toBe(0)
  await expect.poll(version).toBe(1)
  // 강조하지 않을 때 색을 고르면 그 색으로 드러난다. 되돌리기 한 번으로 돌아온다
  await pick('산호').click()
  expect((await now()).styles).toEqual({ word: { how: 'color', color: '#ff9d8a' } })
  await win.keyboard.press('ControlOrMeta+z')
  expect('styles' in (await now())).toBe(false)
})

test('두 합성기와 만든 영상이 같은 때에 같은 낱말을 드러낸다', async () => {
  test.setTimeout(120_000)
  await start()
  await openClip(lay('clip'))
  await write('물건을 고르고 신청합니다', '맡은 사람에게 알립니다')
  await win.evaluate(() => window.videoRig.screen.resize(640, 360))
  expect(await win.locator('[data-painter]').getAttribute('data-painter')).toBe('webgl2')
  const word = (how: string, back?: string): Promise<void> => win.evaluate(([x, y]) => {
    window.videoRig.edit('모양', (p) => ({ ...p, styles: { caption: { size: 1.6, ...(y && { back: y }) }, word: { how: x } } as Project['styles'] }))
  }, [how, back] as const)
  // 낱말이 바뀌는 도중(1.14초)과 다 바뀐 뒤
  const times = [Math.round((2 * 8) / 14 * 30) * F + F, 1.6 * S]
  for (const back of [undefined, 'outline', 'shadow']) for (const how of ['color', 'plate', 'grow', 'sofar']) {
    await word(how, back)
    for (const t of times) {
      await seek(t)
      await win.waitForTimeout(150)
      await keep('gl', t, true)
      await keep('2d', t)
      expect([how, back, t, (await far('gl', '2d')) < 0.7]).toEqual([how, back, t, true])
    }
  }
  await word('plate')
  const seen = [0.3 * S, 1 * S, 1.7 * S, 3.5 * S]
  for (const [i, t] of seen.entries()) await keep(`now${i}`, t)
  await win.keyboard.press('ControlOrMeta+e')
  const file = await movie()
  await win.keyboard.press('Escape')
  await win.evaluate(() => window.videoRig.desk.goHome())
  await openClip(file)
  for (const [i, t] of seen.entries()) {
    await keep('made', t)
    expect([t, (await far('made', `now${i}`)) < 1.2]).toEqual([t, true])
  }
})

test('자막에서 찾아 하나씩, 또는 모두 바꾸고, 되돌리기 한 번으로 돌아온다', async () => {
  await start()
  await openClip(lay('clip'))
  await write('결재를 올립니다', '결재함에서 결재 상태를 봅니다', '끝났습니다')
  // 간단 모드에는 자막 목록이 없어 듣지 않는다
  await win.keyboard.press('ControlOrMeta+f')
  await expect(win.getByRole('search')).toHaveCount(0)
  await expert()
  await win.keyboard.press('ControlOrMeta+f')
  const [field, to, count] = [win.getByRole('textbox', { name: '찾을 말' }), win.getByRole('textbox', { name: '바꿀 말' }), win.getByRole('search').locator('output')]
  await expect(field).toBeFocused()
  await win.keyboard.type('결재')
  await expect(count).toHaveText('1 / 3')
  await expect(win.locator('mark')).toHaveText(['결재', '결재', '결재'])
  await look('say-2-find')
  // Enter는 지금 가리키는 것부터 보이고, 누를 때마다 다음으로 간다
  await win.keyboard.press('Enter')
  expect(await state((x) => x.sel)).toBe('c0')
  await win.keyboard.press('Enter')
  await expect(count).toHaveText('2 / 3')
  expect(await state((x) => x.sel)).toBe('c1')
  expect(await win.evaluate(() => window.videoRig.head.getState().t)).toBe(2 * S)
  await win.keyboard.press('Shift+Enter')
  await expect(count).toHaveText('1 / 3')
  await to.fill('승인')
  await win.getByRole('button', { name: '바꾸기', exact: true }).click()
  expect(await texts()).toEqual(['승인를 올립니다', '결재함에서 결재 상태를 봅니다', '끝났습니다'])
  await expect(count).toHaveText('1 / 2')
  expect(await state((x) => x.sel)).toBe('c1')
  await win.getByRole('button', { name: '모두 바꾸기' }).click()
  expect((await texts())[1]).toBe('승인함에서 승인 상태를 봅니다')
  await expect(count).toHaveText('없음')
  await expect(win.getByText('2군데를 바꿨습니다.')).toBeVisible()
  await win.getByRole('button', { name: '되돌리기', exact: true }).last().click()
  expect((await texts())[1]).toBe('결재함에서 결재 상태를 봅니다')
  await expect(count).toHaveText('1 / 2')
  // Esc는 찾기만 닫는다. 자막 칸에서 고른 말로 다시 연다
  await field.press('Escape')
  await expect(win.getByRole('search')).toHaveCount(0)
  await expect(win.locator('mark')).toHaveCount(0)
  await win.getByRole('textbox', { name: '00:04 자막' }).evaluate((el: HTMLTextAreaElement) => { el.focus(); el.setSelectionRange(0, 2) })
  await win.keyboard.press('ControlOrMeta+f')
  await expect(field).toHaveValue('끝났')
  await expect(count).toHaveText('1 / 1')
  await win.getByRole('button', { name: '찾기 닫기' }).click()
  await expect(win.getByRole('search')).toHaveCount(0)
})

test('720px에서 찾는 줄과 낱말의 모양이 판 안에 들고, Esc는 찾기를 먼저 닫는다', async () => {
  await start()
  await openClip(lay('clip'))
  await write('결재를 올립니다', '결재함에서 결재 상태를 봅니다')
  await size(720, 560)
  await expect.poll(() => win.evaluate(() => innerWidth)).toBeLessThanOrEqual(720)
  await expert()
  await win.keyboard.press('ControlOrMeta+f')
  await expect(win.getByRole('textbox', { name: '찾을 말' })).toBeFocused()
  await win.keyboard.type('결재')
  await expect(win.locator('mark')).toHaveCount(3)
  const wide = (): Promise<number> => win.evaluate(() => Math.max(0, ...[...document.querySelectorAll('[data-shelf] *')].map((el) => {
    const pane = el.closest('[data-over]')?.getBoundingClientRect()
    return pane ? el.getBoundingClientRect().right - pane.right : 0
  })))
  expect(await wide()).toBeLessThanOrEqual(0)
  await look('say-3-find-720')
  await win.keyboard.press('Escape')
  await expect(win.getByRole('search')).toHaveCount(0)
  await expect(win.locator('[data-shelf] [data-over]')).toBeVisible()
  await win.getByRole('radio', { name: '모양', exact: true }).click()
  await win.getByRole('region', { name: '말하는 낱말' }).scrollIntoViewIfNeeded()
  expect(await wide()).toBeLessThanOrEqual(0)
  await look('say-4-look-720')
})
