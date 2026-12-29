/** 편집기가 함께 쓰는 부품(ui/tool). 앱과 따로 묶은 부품 모음 화면(parts/)에서 본다 */
import { expect, type Locator, test } from '@playwright/test'
import { openParts, type Parts } from './parts/rig'

test.describe.configure({ mode: 'default' })
let p: Parts
test.beforeAll(async () => { test.setTimeout(90_000); p = await openParts() })
test.afterAll(() => p.close())
test.afterEach(() => { expect(p.errors.splice(0)).toEqual([]) })

/** 그 이름으로 나온 값들. 'size'는 끄는 동안, 'size!'는 마친 값 */
const logged = (name: string): Promise<unknown[]> => p.page.evaluate((n) => window.log.filter(([k]) => k === n).map(([, v]) => v), name)
const clear = (): Promise<void> => p.page.evaluate(() => { window.log = [] })
const drawn = (): Promise<number> => p.page.evaluate(() => window.drawn)
const middle = async (l: Locator): Promise<[number, number]> => { const b = (await l.boundingBox())!; return [b.x + b.width / 2, b.y + b.height / 2] }
const press = async (...keys: string[]): Promise<void> => { for (const k of keys) await p.page.keyboard.press(k) }
/** 끌어서 놓기 전까지 */
async function drag(l: Locator, dx: number, dy = 0, steps = 30): Promise<void> {
  const [x, y] = await middle(l)
  await p.page.mouse.move(x, y)
  await p.page.mouse.down()
  await p.page.mouse.move(x + dx, y + dy, { steps })
}

test('막대를 끄는 동안에는 막대와 숫자만 따라오고, 놓으면 한 번 알린다', async () => {
  await p.open('movie')
  const thumb = p.page.getByRole('slider', { name: '크기', exact: true })
  const box = p.page.getByRole('spinbutton', { name: '크기 숫자' })
  const before = await drawn()
  await drag(thumb, 30)
  await expect(thumb).not.toHaveAttribute('aria-valuenow', '30')
  const now = Number(await thumb.getAttribute('aria-valuenow'))
  await expect(box).toHaveValue(`${now}%`)
  await expect.poll(async () => (await logged('size')).at(-1)).toBe(now)
  // 화면 전체는 다시 그리지 않았고, 마친 값도 아직 나가지 않았다
  expect([await drawn(), await logged('size!')]).toEqual([before, []])
  await p.page.mouse.up()
  expect(await logged('size!')).toEqual([now])
  expect(await drawn()).toBe(before + 1)
  await expect(thumb).toHaveAttribute('aria-valuetext', `${now}%`)

  await p.page.getByText('크기', { exact: true }).dblclick()
  await expect(box).toHaveValue('100%')
  expect((await logged('size!')).at(-1)).toBe(100)
})
test('펜이나 터치로 끌다가 운영체제가 가로채면 처음 값으로 돌아가고, 마쳤다고 알리지 않는다', async () => {
  const cdp = await p.page.context().newCDPSession(p.page)
  const touch = (type: 'touchStart' | 'touchMove' | 'touchCancel' | 'touchEnd', at?: [number, number]): Promise<unknown> =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at ? [{ x: at[0], y: at[1] }] : [] })
  const slip = async (l: Locator, end: 'touchCancel' | 'touchEnd'): Promise<void> => {
    const [x, y] = await middle(l)
    const was = await l.getAttribute('aria-valuetext')
    await touch('touchStart', [x, y])
    for (const dx of [6, 14, 24]) await touch('touchMove', [x + dx, y])
    await expect(l).not.toHaveAttribute('aria-valuetext', was!)
    await touch(end)
  }
  await p.open('movie')
  const row = [p.page.getByRole('slider', { name: '크기', exact: true }), p.page.getByRole('spinbutton', { name: '크기 숫자' })] as const
  for (const l of row) {
    await slip(l, 'touchCancel')
    for (const each of row) await expect(each).toHaveAttribute('aria-valuetext', '30%')
    // 비춰 보던 그림도 처음 값으로 돌아온다
    await expect.poll(async () => (await logged('size')).at(-1)).toBe(30)
    expect(await logged('size!')).toEqual([])
  }
  // 그 뒤에도 키보드와 끌기가 그대로 된다
  await row[0].focus()
  await press('ArrowRight')
  expect(await logged('size!')).toEqual([31])
  await slip(row[0], 'touchEnd')
  await expect.poll(async () => (await logged('size!')).length).toBe(2)

  await p.open('picture')
  for (const [name, log] of [['채도와 밝기', 'color'], ['색조', 'color'], ['투명도', 'alpha']] as const) {
    const l = p.page.getByRole('slider', { name }).first()
    if (name === '투명도') { await l.focus(); await press('Home'); await clear() }
    const was = await l.getAttribute('aria-valuetext')
    await slip(l, 'touchCancel')
    await expect(l).toHaveAttribute('aria-valuetext', was!)
    expect(await logged(`${log}!`)).toEqual([])
  }
  await cdp.detach()
})
test('손잡이의 어디를 잡아도 값이 튀지 않는다', async () => {
  await p.open('movie')
  const thumb = p.page.getByRole('slider', { name: '크기', exact: true })
  const b = (await thumb.boundingBox())!
  for (const at of [2, b.width / 2, b.width - 2]) {
    await p.page.mouse.move(b.x + at, b.y + b.height / 2)
    await p.page.mouse.down()
    await p.page.mouse.move(b.x + at + 1, b.y + b.height / 2)
    // 1px는 이 막대에서 5~6이다
    expect(Math.abs(Number(await thumb.getAttribute('aria-valuenow')) - 30)).toBeLessThanOrEqual(6)
    await p.page.mouse.move(b.x + at, b.y + b.height / 2)
    await expect(thumb).toHaveAttribute('aria-valuenow', '30')
    await p.page.mouse.up()
  }
  expect(await logged('size!')).toEqual([])
})
test('끌었다가 제자리에 놓으면 바뀐 것이 없고, 뒤에 바깥에서 바꾼 값을 따른다', async () => {
  await p.open('movie')
  for (const l of [p.page.getByRole('slider', { name: '크기', exact: true }), p.page.getByRole('spinbutton', { name: '크기 숫자' })]) {
    await p.page.getByRole('slider', { name: '크기', exact: true }).focus()
    await press('Home')
    await expect(l).toHaveAttribute('aria-valuetext', '1%')
    await clear()
    const [x, y] = await middle(l)
    await drag(l, 30)
    await expect(l).not.toHaveAttribute('aria-valuetext', '1%')
    await p.page.mouse.move(x, y, { steps: 10 })
    await expect(l).toHaveAttribute('aria-valuetext', '1%')
    await p.page.mouse.up()
    expect(await logged('size!')).toEqual([])
    await p.page.getByRole('button', { name: '처음으로' }).click()
    await expect(l).toHaveAttribute('aria-valuetext', '30%')
  }
})
test('막대는 키보드로 움직이고, 그 키는 도구의 단축키로 가지 않는다', async () => {
  await p.open('movie')
  await p.page.evaluate(() => window.addEventListener('keydown', (e) => window.log.push(['key', e.key])))
  await p.page.getByRole('slider', { name: '밝기' }).focus()
  await press('ArrowRight', 'ArrowRight', 'PageUp', 'Home', 'End', 'v')
  expect(await logged('bright!')).toEqual([-19, -18, -8, -100, 100])
  expect(await logged('key')).toEqual(['v'])
})
test('숫자 칸은 눌러 적고, 끌어 바꾸고, 화살표로 바꾼다', async () => {
  await p.open('movie')
  const box = p.page.getByRole('spinbutton', { name: '가로 자리' })
  await box.click()
  await expect(box).toBeFocused()
  await p.page.keyboard.type('1,200px')
  expect(await logged('x!')).toEqual([])
  await press('Enter')
  await expect(box).toHaveValue('1200')
  await p.page.keyboard.type('없음')
  await press('Enter')
  await expect(box).toHaveValue('1200')
  await p.page.keyboard.type('5')
  await press('Escape')
  await expect(box).toHaveValue('1200')
  await press('ArrowUp', 'Shift+ArrowUp', 'ArrowDown')
  await expect(box).toHaveValue('1210')
  expect(await logged('x!')).toEqual([1200, 1201, 1211, 1210])
  await press('Tab')

  await clear()
  await drag(box, 25)
  await expect(box).toHaveValue('1235')
  await expect(box).not.toBeFocused()
  await p.page.mouse.up()
  expect(await logged('x!')).toEqual([1235])
  // 소수로 가는 칸
  const y = p.page.getByRole('spinbutton', { name: '세로 자리' })
  await y.focus()
  await press('ArrowUp')
  expect(await logged('y!')).toEqual([760.5])
  // 막대 옆의 칸은 막대와 같은 값을 쓰고 끝을 넘지 않는다
  await p.page.getByRole('spinbutton', { name: '크기 숫자' }).click()
  await p.page.keyboard.type('900')
  await press('Enter')
  await expect(p.page.getByRole('slider', { name: '크기', exact: true })).toHaveAttribute('aria-valuenow', '400')
})
test('숫자를 적고 곧바로 다른 곳으로 가면 초점을 도로 가져오지 않는다', async () => {
  await p.open('movie')
  await p.page.getByRole('spinbutton', { name: '크기 숫자' }).click()
  await p.page.keyboard.type('50')
  // 한 프레임 안에서 Enter를 누르고 옮겨 간다. 시험이 말을 거는 사이에 프레임이 지나가지 않게 창 안에서 한다
  await p.page.evaluate(async () => {
    document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
    document.querySelector<HTMLElement>('[role="slider"][aria-label="크기"]')!.focus()
    for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame)
  })
  await expect(p.page.getByRole('slider', { name: '크기', exact: true })).toBeFocused()
  await press('ArrowRight')
  expect(await logged('size!')).toEqual([50, 51])
})
test('고르기는 훑는 동안 미리 알리고, 그만두면 null을 알린다', async () => {
  await p.open('picture')
  const box = p.page.getByRole('combobox', { name: '섞기' })
  await box.focus()
  await press('Enter')
  await expect(p.page.getByRole('option', { name: '보통' })).toBeFocused()
  // 쓸 수 없는 '색 진하게'는 건너뛴다
  for (const name of ['곱하기', '어두운 색만', '스크린']) {
    await press('ArrowDown')
    await expect(p.page.getByRole('option', { name })).toBeFocused()
  }
  await press('Escape')
  await expect(p.page.getByRole('listbox')).toHaveCount(0)
  await expect(box).toBeFocused()
  expect(await logged('peek')).toEqual(['normal', 'multiply', 'darken', 'screen', null])
  expect(await logged('blend!')).toEqual([])
  await press('Enter')
  await expect(p.page.getByRole('option', { name: '보통' })).toBeFocused()
  await press('End')
  await expect(p.page.getByRole('option', { name: '소프트 라이트' })).toBeFocused()
  await press('ArrowUp')
  await expect(p.page.getByRole('option', { name: '오버레이' })).toBeFocused()
  await press('Enter')
  await expect(box).toHaveText('오버레이')
  expect(await logged('blend!')).toEqual(['overlay'])
})
test('색은 판, 막대, 번호, 자주 쓰는 색으로 고른다', async () => {
  await p.open('picture')
  const plane = p.page.getByRole('slider', { name: '채도와 밝기' })
  const hue = p.page.getByRole('slider', { name: '색조' })
  const code = p.page.getByRole('textbox', { name: '색 번호' })
  await p.page.getByRole('button', { name: '파랑' }).click()
  await expect(code).toHaveValue('#0090FF')
  await expect(p.page.getByRole('button', { name: '파랑' })).toHaveAttribute('aria-pressed', 'true')
  const tone = await hue.getAttribute('aria-valuenow')

  // 왼쪽 끝(회색)까지 끌었다가 돌아와도 색조가 그대로다
  await clear()
  const before = await drawn()
  await drag(plane, -400)
  await expect(plane).toHaveAttribute('aria-valuenow', '0')
  expect([await drawn(), await logged('color!')]).toEqual([before, []])
  await p.page.mouse.up()
  expect(await logged('color!')).toHaveLength(1)
  await expect(hue).toHaveAttribute('aria-valuenow', tone!)
  await plane.focus()
  await press('Shift+ArrowRight', 'ArrowRight', 'ArrowDown')
  await expect(plane).toHaveAttribute('aria-valuetext', /^채도 11%, 밝기 49%$/)
  await expect(hue).toHaveAttribute('aria-valuenow', tone!)

  await code.click()
  await p.page.keyboard.type('#12')
  await expect(code).toHaveAttribute('aria-invalid', 'true')
  await press('Enter')
  await expect(code).not.toHaveValue('#12')
  await code.focus()
  await code.selectText()
  await p.page.keyboard.type('0f0')
  await press('Enter')
  await expect(code).toHaveValue('#00FF00')
  await expect(hue).toHaveAttribute('aria-valuenow', '120')
  await p.page.getByRole('slider', { name: '투명도' }).first().focus()
  await press('Home')
  expect(await logged('alpha!')).toEqual([0])
})
test('색 판은 좁은 자리를 넘지 않고, 높이를 줄일 수 있다', async () => {
  await p.open('picture')
  const plane = p.page.getByRole('slider', { name: '채도와 밝기' })
  const r = await plane.evaluate((e) => {
    const picker = e.parentElement!
    picker.style.width = '150px'
    picker.style.setProperty('--plane', '72px')
    const right = picker.getBoundingClientRect().right
    return { over: [...picker.children].filter((c) => c.getBoundingClientRect().right > right + 0.5).length, height: e.getBoundingClientRect().height }
  })
  expect(r).toEqual({ over: 0, height: 72 })
})
test('도구 막대는 Tab으로 한 번만 들어가고 안에서는 화살표로 옮긴다', async () => {
  await p.open('picture')
  const bar = p.page.getByRole('toolbar', { name: '도구', exact: true })
  const tool = (name: string): Locator => bar.getByRole('button', { name, exact: true })
  await expect(bar.locator('[tabindex="0"]')).toHaveCount(1)
  await press('Tab')
  await expect(tool('사각 선택')).toBeFocused()
  await press('ArrowRight', 'ArrowDown')
  await expect(tool('자르기')).toBeFocused()
  await press('Enter')
  await expect(tool('자르기')).toHaveAttribute('aria-pressed', 'true')
  await press('End')
  await expect(tool('손')).toBeFocused()
  await press('ArrowRight')
  await expect(tool('손')).toBeFocused()
  await press('Tab')
  await expect(p.page.getByRole('toolbar', { name: '자주 하는 일' }).getByRole('button', { name: '배경 지우기' })).toBeFocused()
  // 쓸 수 없는 단추는 건너뛴다
  await press('ArrowRight', 'ArrowRight')
  await expect(p.page.getByRole('button', { name: '선명하게' })).toBeFocused()
  await press('Shift+Tab')
  await expect(tool('손')).toBeFocused()
})
test('판과 묶음은 키보드로 접고 펴며, 키보드로 펴면 움직이지 않는다', async () => {
  await p.open('picture', { motion: 'normal' })
  const head = p.page.getByRole('button', { name: '크기', exact: true })
  const width = p.page.getByRole('spinbutton', { name: '너비' })
  const moving = (): Promise<number> => p.page.evaluate(() => document.getAnimations().filter((a) => (a as CSSAnimation).animationName === 'in-fade').length)
  await expect(width).toHaveCount(0)
  await head.focus()
  await press('Enter')
  await expect(width).toBeVisible()
  expect(await moving()).toBe(0)
  await expect(head).toHaveAttribute('aria-expanded', 'true')
  await press('Enter')
  await expect(width).toHaveCount(0)
  await head.click()
  await expect(width).toBeVisible()
  // 이름이 있는 판은 낭독기에서 구역이 된다
  await expect(p.page.getByRole('region', { name: '크기', exact: true })).toBeVisible()
})
test('720px과 어두운 화면에서도 넘치지 않고, 운영체제 모양의 조작이 없다', async () => {
  for (const view of ['picture', 'movie']) {
    await p.open(view, { theme: 'dark', width: 720, height: 640 })
    expect(await p.page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(720)
    // radix-ui가 폼을 위해 숨겨 두는 select는 보이지 않는다
    const plain = ['select', 'input[type="range"]', 'input[type="number"]', 'input[type="color"]'].map((q) => `${q}:visible`).join(', ')
    expect(await p.page.locator(plain).evaluateAll((all) => all.filter((e) => e.getAttribute('aria-hidden') !== 'true').length)).toBe(0)
    const rows = await p.page.getByRole('slider').evaluateAll((all) => all.map((e) => e.getBoundingClientRect()).filter((r) => r.right > innerWidth).length)
    expect(rows).toBe(0)
  }
})
