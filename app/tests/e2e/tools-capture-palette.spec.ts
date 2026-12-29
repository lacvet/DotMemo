/** 캡처 팔레트와 찍는 방식. 방식이 달라도 찍은 뒤에는 똑같이 붙는다 */
import { expect, type Page, test } from '@playwright/test'
import { patternAt } from '../../src/main/tools/common/pattern'
import { app, captureTests, colorsOf, covers, drag, fake, last, look, page, start, today, tool } from './capture-rig'

captureTests()

const mode = (w: Page, name: string): ReturnType<Page['getByRole']> => w.getByRole('toolbar', { name: '화면 캡처' }).getByRole('radio', { name, exact: true })
/** 고른 방식 하나. 화면 읽기 프로그램에도 하나만 고르는 것으로 들린다 */
const chosen = (w: Page): Promise<string[]> =>
  w.getByRole('toolbar').getByRole('radiogroup', { name: '찍는 방식' }).getByRole('radio', { checked: true })
    .evaluateAll((all) => all.map((x) => x.querySelector('span')!.textContent!))
/** 작은 창의 그림을 오늘 일지에 붙이고 점의 색을 본다 */
async function attached(at: [number, number][]): Promise<{ size: number[]; colors: number[][] }> {
  const [panel] = await tool('panel')
  await panel!.getByRole('button', { name: '오늘 일지에 붙이기' }).click()
  await expect(panel!.getByRole('heading', { name: '붙였습니다' })).toBeVisible()
  const got = await colorsOf((await today()).id, at)
  await last(panel!, 'Escape')
  await tool('panel', 0)
  return got
}

test('지난번에 쓴 방식을 골라 둔 채로 열고, 숫자 키로 바꾸고, Esc로 닫는다', async () => {
  await start('palette')
  const [w, other] = await covers()
  expect(await chosen(w)).toEqual(['영역'])
  // 막대는 커서가 있는 모니터에만 있다
  await expect(other.getByRole('toolbar')).toHaveCount(0)
  await w.keyboard.press('5')
  await expect.poll(() => chosen(w)).toEqual(['자유형'])
  await last(w, 'Escape')
  await tool('cover', 0)
  await tool('panel', 0)
  await start('palette')
  const [again] = await covers()
  expect(await chosen(again)).toEqual(['자유형'])
  await look(again, 'palette-free')
  await last(again, 'Escape')
  await tool('cover', 0)
})

test('막대에서도 Tab과 화살표로 다니고, 펼침은 Esc로 그것만 닫힌다', async () => {
  await start('region')
  const [w] = await covers()
  await w.keyboard.press('Tab')
  await expect(mode(w, '영역')).toBeFocused()
  await w.keyboard.press('ArrowRight')
  await expect(w.getByRole('button', { name: '영역의 크기 고르기' })).toBeFocused()
  await w.keyboard.press('ArrowUp')
  await expect(w.getByRole('menuitemradio', { name: '마음대로' })).toBeFocused()
  await look(w, 'palette-sizes')
  await w.keyboard.press('Escape')
  await expect(w.getByRole('menu')).toHaveCount(0)
  await expect(w.getByRole('button', { name: '영역의 크기 고르기' })).toBeFocused()
  await w.keyboard.press('ArrowRight')
  await w.keyboard.press('Enter')
  await expect.poll(() => chosen(w)).toEqual(['창'])
  await expect(w.getByRole('button', { name: '주간 보고.xlsx' })).toBeVisible()
  await last(w, 'Escape')
  await tool('cover', 0)
})

test('크기를 적은 상자를 옮겨 놓고 찍는다', async () => {
  await start('region')
  const [w] = await covers()
  await w.getByRole('button', { name: '영역의 크기 고르기' }).click()
  await w.getByRole('spinbutton', { name: '가로' }).fill('120')
  await w.getByRole('spinbutton', { name: '세로' }).fill('80')
  await w.keyboard.press('Enter')
  await expect(mode(w, '120×80')).toBeVisible()
  await w.mouse.move(200, 140)
  await look(w, 'palette-box')
  await w.mouse.down()
  await w.mouse.up().catch(() => {})
  expect(await attached([[0, 0], [119, 79]])).toEqual({ size: [120, 80], colors: [patternAt(140, 100, 0), patternAt(259, 179, 0)] })
  // 정한 크기는 다음에도 그대로다
  await start('palette')
  const [again] = await covers()
  await expect(mode(again, '120×80')).toBeVisible()
  await again.getByRole('button', { name: '영역의 크기 고르기' }).click()
  await again.getByRole('menuitemradio', { name: '1:1 비율' }).click()
  await expect(mode(again, '1:1')).toBeVisible()
  await drag(again, [100, 60], [180, 70]).catch(() => {})
  expect((await attached([])).size).toEqual([80, 80])
})

test('자유형은 그린 모양의 바깥이 비친다', async () => {
  await start('free')
  const [w] = await covers()
  await w.mouse.move(100, 60)
  await w.mouse.down()
  for (const [x, y] of [[300, 60], [300, 220], [298, 218]] as const) await w.mouse.move(x, y, { steps: 6 })
  await look(w, 'palette-draw')
  await w.mouse.up().catch(() => {})
  const { size, colors } = await attached([[190, 5], [5, 150]])
  expect(size).toEqual([200, 160])
  expect(colors).toEqual([patternAt(290, 65, 0), [0, 0, 0]])
})

test('자유형을 키보드로 꼭짓점을 놓아 고른다', async () => {
  await start('free')
  const [w] = await covers()
  const go = async (key: string, n: number): Promise<void> => { for (let i = 0; i < n; i++) await w.keyboard.press(`Shift+${key}`) }
  await w.keyboard.press('Enter')
  await go('ArrowLeft', 10)
  await w.keyboard.press('Enter')
  await go('ArrowUp', 8)
  await w.keyboard.press('Enter')
  // 잘못 놓은 점은 지운다
  await go('ArrowUp', 1)
  await w.keyboard.press('Enter')
  await w.keyboard.press('Backspace')
  await go('ArrowDown', 9)
  await go('ArrowRight', 10)
  await last(w, 'Enter')
  expect((await attached([])).size).toEqual([100, 80])
})

test('전체는 누른 모니터를, A는 모니터 모두를 한 장으로 찍는다', async () => {
  await start('screen')
  const [w, other] = await covers()
  await expect(mode(w, '전체')).toBeChecked()
  await other.mouse.move(100, 100)
  await look(w, 'palette-screen')
  await other.mouse.down()
  await other.mouse.up().catch(() => {})
  expect(await attached([[0, 0]])).toEqual({ size: [720, 450], colors: [patternAt(0, 0, 1)] })
  await start('screen')
  const [again] = await covers()
  await last(again, 'a')
  // 640×400 옆 20점 뒤에 480×300이 있다. 촘촘한 쪽의 배율 1.5에 맞춘다. 사이는 비친다
  expect(await attached([[970, 10], [990, 0]])).toEqual({ size: [1710, 600], colors: [[0, 0, 0], patternAt(0, 0, 1)] })
})

test('지난 자리를 다시 찍고, 모니터가 바뀌면 찍지 않는다', async () => {
  await start('now-last')
  const [panel] = await tool('panel')
  await expect(panel!.getByText('지난번에 찍은 자리가 없습니다.', { exact: false })).toBeVisible()
  await last(panel!, 'Escape')
  await tool('panel', 0)
  await start('region')
  const [w] = await covers()
  await expect(w.getByRole('toolbar', { name: '화면 캡처' }).getByRole('button', { name: '지난 자리', exact: true })).toBeDisabled()
  await drag(w, [50, 40], [150, 100]).catch(() => {})
  expect((await attached([])).size).toEqual([100, 60])
  await start('palette')
  const [again] = await covers()
  await last(again, 'r')
  expect(await attached([[0, 0]])).toEqual({ size: [100, 60], colors: [patternAt(50, 40, 0)] })
  // 명령으로 부르면 고르는 화면 없이 바로 찍는다
  await start('now-last')
  expect((await attached([])).size).toEqual([100, 60])
  await fake((s) => { s.monitors[0]!.scale = 2 })
  await start('now-last')
  const [stale] = await tool('panel')
  await expect(stale!.getByText('모니터가 바뀌었으면 새로 고르세요.', { exact: false })).toBeVisible()
})

test("막대의 '몇 초 뒤'는 기다렸다가 다시 얼린다", async () => {
  await start('screen')
  const [w] = await covers()
  await w.getByRole('button', { name: '기다릴 시간 고르기' }).click()
  await expect(w.getByRole('menuitemradio')).toHaveText(['3초 뒤', '5초 뒤', '10초 뒤'])
  await w.keyboard.press('Escape')
  await last(w, 't')
  const [count] = await tool('count')
  await expect(count!.getByText('3')).toBeVisible()
  await tool('cover', 0)
  await fake((s) => { s.cursor = { x: 10, y: 10 } })
  const [again] = await covers()
  await tool('count', 0)
  expect(await chosen(again)).toEqual(['전체'])
  await last(again, 'Enter')
  expect((await attached([])).size).toEqual([640, 400])
})

test('커서를 넣으면 얼릴 때의 자리에 그려진다', async () => {
  await start('region')
  const [w] = await covers()
  await w.keyboard.press('c')
  const cursor = w.getByRole('toolbar').getByRole('button', { name: '커서', exact: true })
  await expect(cursor).toHaveAttribute('aria-pressed', 'true')
  // 켜 둔 것은 고른 방식과 다르게 보인다
  expect(await chosen(w)).toEqual(['영역'])
  const paint = (x: ReturnType<Page['getByRole']>): Promise<string> => x.evaluate((el) => getComputedStyle(el).backgroundColor)
  await expect.poll(async () => (await paint(cursor)) === (await paint(mode(w, '영역')))).toBe(false)
  await look(w, 'palette-cursor')
  await drag(w, [100, 100], [300, 250]).catch(() => {})
  // 커서는 (200, 150)에 있다. 화살표의 안쪽은 검고, 떨어진 곳은 찍은 그대로다
  expect((await attached([[102, 57], [130, 57]])).colors).toEqual([[0, 0, 0], patternAt(230, 157, 0)])
})

test('막대를 끌거나 화살표로 옮기면 다음에도 그 자리에 뜬다', async () => {
  await start('region')
  const [w] = await covers()
  const grip = w.getByRole('button', { name: '막대 옮기기.', exact: false })
  const where = async (x: Page): Promise<number> => Math.round((await x.getByRole('toolbar').boundingBox())!.y)
  const before = await where(w)
  const g = (await grip.boundingBox())!
  await drag(w, [g.x + 8, g.y + 20], [g.x + 8, g.y - 180])
  const after = await where(w)
  expect(after).toBeLessThan(before - 150)
  await grip.focus()
  await w.keyboard.press('ArrowDown')
  await expect.poll(() => where(w)).toBe(after + 16)
  await last(w, 'Escape')
  await tool('cover', 0)
  await start('region')
  const [again] = await covers()
  expect(Math.abs((await where(again)) - after - 16)).toBeLessThanOrEqual(1)
  await again.getByRole('button', { name: '막대 옮기기.', exact: false }).dblclick()
  await expect.poll(() => where(again)).toBe(before)
})

test('고르는 창이 아니면 팔레트의 일을 부르지 못한다', async () => {
  await start('region')
  await covers()
  const said = (code: string): Promise<string> => page.evaluate((c) => (new Function(`return ${c}`)() as Promise<unknown>).then(() => 'ok', (e: Error) => e.message), code)
  for (const code of ['palette()', "tune({ mode: 'free' })", "choose({ mode: 'screen' })", 'windows()', 'frame()']) {
    expect(await said(`window.snotion.capture.${code}`)).not.toBe('ok')
  }
  expect(app.windows().filter((x) => x.url().includes('#capture/cover'))).toHaveLength(2)
})
