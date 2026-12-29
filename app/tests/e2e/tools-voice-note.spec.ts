/** 회의 녹음: 기록 화면에서 녹음하며 쓰고, 줄의 시각을 눌러 다시 듣는 일 */
import { expect, test } from '@playwright/test'
import { body, command, content, listen, newLine, show, strip, times } from './voice-note-rig'
import { bringVoice, MARKS, MEETING } from './voice-long'
import { look, note, page, phase, till, until, voices, voiceTests } from './voice-rig'

voiceTests()

test('쓰면서 녹음하면 줄마다 시각이 붙고, 누르면 그때부터 듣는다', async () => {
  const id = await note('가격표 개편 회의', '- 참석자\n')
  await show(id)
  await page.getByRole('button', { name: '녹음하며 쓰기' }).click()
  await until('live')
  await expect(strip()).toBeVisible()
  await newLine('참석자')
  await till(1500)
  await page.keyboard.type('지금 가격표는 묶음이 다섯 개다')
  await till(3500)
  await page.keyboard.press('Enter')
  await page.keyboard.type('셋으로 줄이자')
  await strip().getByRole('button', { name: '표시' }).click()
  await expect(times()).toHaveCount(2)
  await look(page, 'live')
  await till(8500)
  await strip().getByRole('button', { name: '끝내기' }).click()
  await until(null)
  await expect(listen()).toBeVisible()
  // 본문에는 아무것도 적지 않는다
  expect(await content(id)).toBe('- 참석자\n- 지금 가격표는 묶음이 다섯 개다\n- 셋으로 줄이자\n')
  const { marks } = await voices(id)
  expect(marks.map((m) => [m.kind, m.line])).toEqual([['line', 1], ['line', 2], ['flag', 2]])
  await expect(times()).toHaveCount(2)
  await times().nth(1).click()
  await expect(listen().getByRole('button', { name: '멈추기' })).toBeVisible()
  await look(page, 'listen')
  await listen().getByRole('button', { name: '멈추기' }).click()
})

const size = (width: number, height: number): Promise<void> => page.setViewportSize({ width, height })
/** 시각이 놓인 곳. 글과 겹치는지 본다 */
const overlaps = (): Promise<string[]> => page.evaluate(() => {
  const layer = document.querySelector('[role="group"][aria-label="줄을 적은 시각"]')!
  const prose = document.querySelector('[data-body] .prose')!
  const out: string[] = []
  const walker = document.createTreeWalker(prose, NodeFilter.SHOW_TEXT)
  const words: DOMRect[] = []
  while (walker.nextNode()) {
    const r = document.createRange()
    r.selectNodeContents(walker.currentNode)
    // 옆으로 구르는 표와 코드는 보이는 데까지만 친다
    const box = (walker.currentNode.parentElement!.closest('pre, table')?.parentElement ?? prose).getBoundingClientRect()
    for (const w of r.getClientRects()) if (w.width > 1 && w.left < box.right) words.push(new DOMRect(w.left, w.top, Math.min(w.right, box.right) - w.left, w.height))
  }
  const view = prose.closest('[data-body]')!.parentElement!.getBoundingClientRect()
  for (const b of layer.querySelectorAll('button')) {
    const t = b.getBoundingClientRect()
    if (words.some((w) => w.left < t.right && w.right > t.left && w.top < t.bottom - 4 && w.bottom > t.top + 4)) out.push(`겹침 ${b.textContent}`)
    if (t.right > view.right + 0.5) out.push(`넘침 ${b.textContent} ${t.right - view.right}`)
  }
  return out
})

test('넓은 표, 코드, 좁은 창, 오른쪽 패널에서도 시각이 글과 겹치지 않는다', async () => {
  const id = await note('가격표 개편 회의', MEETING)
  await bringVoice(id, MEETING, { seconds: 48 * 60 + 12, marks: MARKS, loud: (s) => s % 7 !== 0 && !(s > 900 && s < 990) })
  await show(id)
  await expect(times()).toHaveCount(11)
  await expect(listen().getByText('48:12')).toBeVisible()
  expect(await overlaps()).toEqual([])
  await look(page, 'long')
  await times().nth(5).click()
  await expect(listen().getByText('27:4')).toBeVisible()
  await look(page, 'long-play')
  await page.evaluate(() => window.snotion.settings.set('theme', 'Dark'))
  await look(page, 'long-dark')
  await size(720, 620)
  await expect(listen()).toBeVisible()
  expect(await overlaps()).toEqual([])
  await look(page, 'long-720-dark')
  await page.evaluate(() => window.snotion.settings.set('theme', 'Light'))
  await look(page, 'long-720')
  await size(1280, 800)
  await command('right_panel_toggle')
  await expect(times().first()).toBeVisible()
  expect(await overlaps()).toEqual([])
  await look(page, 'long-panel')
  await command('right_panel_toggle')
  await page.evaluate(() => window.snotion.settings.set('v5_content_width', 'full'))
  await expect.poll(overlaps).toEqual([])
  await look(page, 'long-full')
})

test('세 시간 회의의 긴 시각도 여백에 들어간다', async () => {
  const id = await note('종일 회의', MEETING)
  // 10:00:00 같은 시각은 없다. 가장 긴 것은 2:59:59에 표시가 붙은 줄이다
  await bringVoice(id, MEETING, { seconds: 3 * 3600, marks: MARKS.map((m) => ({ ...m, at: m.at + 2 * 3_600_000 })) })
  await show(id)
  await expect(times()).toHaveCount(11)
  for (const [width, height] of [[1280, 800], [900, 700], [720, 620]] as const) {
    await size(width, height)
    await expect(listen()).toBeVisible()
    await expect.poll(overlaps, { message: `${width}px` }).toEqual([])
    // 시각을 짚으면 듣기 그림이 붙어 가장 넓어진다
    for (const n of [3, 6]) {
      await times().nth(n).focus()
      expect(await overlaps(), `${width}px에서 짚은 시각`).toEqual([])
    }
    await look(page, `hours-${width}`)
  }
})

const LINES = '- 하나\n- 둘\n- 셋\n'
const SHORT = { seconds: 60, marks: [{ at: 10_000, line: 0 }, { at: 30_000, line: 1 }] }
const lined = async (id: string): Promise<[string, number | null][]> => (await voices(id)).marks.map((m) => [m.kind, m.line])

test('적다가 띠의 단추를 눌러도 쓰던 자리에 이어 적는다. 띄어쓰기와 Enter가 녹음을 멈추지 않는다', async () => {
  const id = await note('이어 적는 회의', '처음')
  await show(id)
  await body().getByText('처음', { exact: true }).click()
  await page.keyboard.press('End')
  await page.getByRole('button', { name: '녹음하며 쓰기' }).click()
  await until('live')
  await expect(body()).toBeFocused()
  for (const name of ['표시', '멈춤', '이어 녹음']) {
    await strip().getByRole('button', { name }).click()
    if (name !== '표시') await until(name === '멈춤' ? 'paused' : 'live')
    await page.keyboard.press('Enter')
    await page.keyboard.type(`${name} 뒤에 적은 줄`)
  }
  expect(await phase()).toBe('live')
  await expect(strip().getByRole('button', { name: '표시' })).toHaveText('표시1')
  await expect.poll(() => content(id)).toMatch(/처음\s+표시 뒤에 적은 줄\s+멈춤 뒤에 적은 줄\s+이어 녹음 뒤에 적은 줄/)
  // 글쇠로 고른 단추는 그대로 눌린다
  await strip().getByRole('button', { name: '멈춤' }).focus()
  await page.keyboard.press('Space')
  await until('paused')
  await strip().getByRole('button', { name: '끝내기' }).click()
  await until(null)
})

test('적자마자 다른 기록으로 떠나도 시각이 남고, 탭 줄의 표시로 돌아온다', async () => {
  const [id, other] = [await note('떠나는 회의', '- 첫 줄\n'), await note('다른 기록', '글\n')]
  await show(id)
  await page.getByRole('button', { name: '녹음하며 쓰기' }).click()
  await until('live')
  await newLine('첫 줄')
  await till(1200)
  await page.keyboard.type('적고 바로 떠난다')
  await show(other)
  await expect.poll(() => lined(id)).toEqual([['line', 1]])
  const pill = page.getByRole('button', { name: /떠나는 회의/ }).filter({ has: page.getByRole('timer') })
  await expect(pill).toBeVisible()
  await expect(strip()).toHaveCount(0)
  await look(page, 'pill')
  await page.getByRole('banner').or(page.locator('header')).getByRole('button', { name: '표시', exact: true }).first().click()
  await pill.click()
  await expect(strip()).toBeVisible()
  await expect(pill).toHaveCount(0)
  // 다른 기록을 보는 동안 누른 표시는 줄에 붙지 않는다
  await expect.poll(async () => (await voices(id)).marks.map((m) => m.kind).sort()).toEqual(['flag', 'line'])
  await strip().getByRole('button', { name: '멈춤' }).click()
  await until('paused')
  await expect(strip().getByText('소리를 담지 않습니다')).toBeVisible()
  await look(page, 'paused')
  // 멈춘 동안 적은 줄에는 시각이 없다
  await newLine('적고 바로 떠난다')
  await page.keyboard.type('멈춘 동안 적은 줄')
  await strip().getByRole('button', { name: '이어 녹음' }).click()
  await until('live')
  await strip().getByRole('button', { name: '끝내기' }).click()
  await until(null)
  await expect(listen()).toBeVisible()
  expect(await lined(id)).toEqual(expect.arrayContaining([['line', 1], ['flag', null]]))
  expect((await voices(id)).marks).toHaveLength(2)
})

test('고쳐도 시각이 제 줄을 따라가고, 줄을 지웠다 되돌리면 다시 붙는다', async () => {
  const id = await note('고치는 기록', LINES)
  await bringVoice(id, LINES, SHORT)
  await show(id)
  await expect(times()).toHaveText(['0:10', '0:30'])
  await body().getByText('하나', { exact: true }).click({ position: { x: 1, y: 8 } })
  await page.keyboard.press('Enter')
  await page.keyboard.press('ArrowUp')
  await page.keyboard.type('맨 위에 새 줄')
  await expect.poll(() => content(id)).toBe('- 맨 위에 새 줄\n- 하나\n- 둘\n- 셋\n')
  await expect.poll(() => lined(id)).toEqual([['line', 1], ['line', 2]])
  // 녹음도 듣기도 아니면 새 줄에 시각을 붙이지 않는다
  await expect(times()).toHaveText(['0:10', '0:30'])
  await body().getByText('둘', { exact: true }).click({ clickCount: 3 })
  await page.keyboard.press('Backspace')
  await page.keyboard.press('Backspace')
  await expect(times()).toHaveText(['0:10'])
  await expect.poll(() => lined(id)).toEqual([['line', 1], ['line', null]])
  for (let i = 0; i < 2; i++) await page.keyboard.press('ControlOrMeta+z')
  await expect(times()).toHaveText(['0:10', '0:30'])
  await expect.poll(() => lined(id)).toEqual([['line', 1], ['line', 2]])
})

test('들으면서 적은 줄에도 시각이 붙고, 원문 편집기에서도 보인다', async () => {
  const id = await note('듣고 적는 기록', LINES)
  await bringVoice(id, LINES, SHORT)
  await show(id)
  await times().nth(1).click()
  await expect(listen().getByRole('button', { name: '멈추기' })).toBeVisible()
  await newLine('셋')
  await page.keyboard.type('듣다가 적은 줄')
  await expect(times()).toHaveCount(3)
  const heard = await times().nth(2).textContent()
  expect(heard).toMatch(/^0:2[4-9]$/)
  await listen().getByRole('button', { name: '멈추기' }).click()
  await expect.poll(() => lined(id)).toEqual([['line', 0], ['line', 3], ['line', 1]])
  await command('source_mode')
  await expect(page.locator('.cm-editor')).toBeVisible()
  await expect(times()).toHaveCount(3)
  await look(page, 'source')
  await page.locator('.cm-line').first().click()
  await page.keyboard.press('Home')
  await page.keyboard.press('Enter')
  await page.keyboard.press('ArrowUp')
  await page.keyboard.type('위에 한 줄')
  await expect.poll(() => lined(id)).toEqual([['line', 1], ['line', 4], ['line', 2]])
  await expect(times()).toHaveCount(3)
})

test('녹음 메뉴에서 표시를 넣고 지우고, 녹음을 지웠다가 되돌린다', async () => {
  const id = await note('메뉴를 쓰는 기록', LINES)
  await bringVoice(id, LINES, { ...SHORT, startedAt: new Date(2026, 0, 5, 9, 30).getTime() })
  await bringVoice(id, LINES, { seconds: 90, marks: [{ at: 20_000, line: 2 }], startedAt: new Date(2026, 0, 6, 14, 5).getTime() })
  await show(id)
  await expect(listen().getByText('/ 1:30')).toBeVisible()
  await expect(times()).toHaveText(['0:10', '0:30', '0:20'])
  const menu = async (name: string | RegExp): Promise<void> => {
    await listen().getByRole('button', { name: '녹음 메뉴' }).click()
    await expect(page.getByRole('menu')).toBeVisible()
    if (name === '이 자리에 표시') await look(page, 'menu')
    await page.getByRole('menu').getByText(name).click()
    await expect(page.getByRole('menu')).toHaveCount(0)
  }
  await menu('1월 5일 9:30')
  await expect(listen().getByText('/ 1:00')).toBeVisible()
  const slider = listen().getByRole('slider', { name: '듣는 자리' })
  await slider.focus()
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight')
  await expect(slider).toHaveAttribute('aria-valuenow', '15')
  await menu('이 자리에 표시')
  await expect.poll(async () => (await voices(id)).marks.filter((m) => m.kind === 'flag').map((m) => m.at)).toEqual([15_000])
  await menu('이 자리의 표시 지우기')
  await expect.poll(async () => (await voices(id)).marks.filter((m) => m.kind === 'flag')).toEqual([])
  await listen().getByRole('button', { name: /^빠르기/ }).click()
  await page.getByRole('menu').getByText('1.5배').click()
  await expect(listen().getByRole('button', { name: '빠르기 1.5배' })).toBeVisible()
  await menu('녹음 지우기')
  await expect(times()).toHaveText(['0:20'])
  await expect(listen().getByText('/ 1:30')).toBeVisible()
  await page.getByRole('button', { name: '실행 취소' }).click()
  await expect(times()).toHaveText(['0:10', '0:30', '0:20'])
  expect(await content(id)).toBe(LINES)
})
