/** 그림 편집의 조정과 효과: 미리 보기, 적용, 고른 곳, 앞뒤 견주기 */
import { expect, type Locator, test } from '@playwright/test'
import { at, create, digest, dot, drag, look, paintTests, put, seen, w } from './paint-rig'

const press = (key: string): Promise<void> => w.keyboard.press(key)
const near = (a: readonly number[], b: readonly number[], by = 3): boolean => a.every((v, i) => Math.abs(v - b[i]!) <= by)
async function open(menu: '조정' | '효과', name: string): Promise<Locator> {
  await w.getByRole('button', { name: menu, exact: true }).click()
  await w.getByRole('button', { name, exact: true }).click()
  const panel = w.getByRole('dialog', { name })
  await expect(panel).toBeVisible()
  return panel
}
/** 앞뒤 견주기를 끈다. 껐으면 다음에도 끈 채로 열린다 */
async function whole(panel: Locator): Promise<void> {
  const b = panel.getByRole('button', { name: '앞뒤 견주기' })
  if ((await b.getAttribute('aria-pressed')) === 'true') await b.click()
}
/** 왼쪽은 어둡고 오른쪽은 밝은 그림에 붉은 네모 */
async function picture(): Promise<void> {
  await create(900, 600)
  await w.evaluate(async () => {
    const { paint } = window.paintRig
    await paint.pour.blend({ from: { x: 0, y: 0 }, to: { x: 900, y: 0 }, start: '#303030', end: '#e0e0e0', round: false })
    await paint.pour.end()
    await paint.select.shape({ type: 'rect', x: 500, y: 200, w: 200, h: 200 }, 'replace', '고르기', 'x')
    await paint.pour.flood('#e5484d')
    await paint.select.none()
  })
}
for (const [name, args] of [['GPU를 쓸 때', []], ['GPU가 없을 때', ['--disable-gpu']]] as const) {
  test.describe(name, () => {
    paintTests([...args])
    test('밝기를 끌면 바로 보이고, 적용한 그림도 같다', async () => {
      await picture()
      const was = await digest()
      const panel = await open('조정', '밝기와 대비')
      await whole(panel)
      await put(panel, '밝기', 60)
      await expect.poll(async () => near(await seen(600, 300), [255, 132, 137, 255])).toBe(true)
      // 적용하기 전에는 문서가 그대로다
      expect(await digest()).toBe(was)
      await look(`fx-bright-${args.length ? 'soft' : 'gpu'}`)
      await panel.getByRole('button', { name: '적용' }).click()
      await expect(panel).toHaveCount(0)
      expect(near((await dot(600, 300))!, [255, 132, 137, 255], 1)).toBe(true)
      await press('Control+f')
      await expect.poll(async () => (await dot(600, 300))![1]).toBe(192)
      await press('Control+z')
      await press('Control+z')
      await expect.poll(digest).toBe(was)
    })
    test('고른 곳만 바뀌고, 취소하면 그대로다', async () => {
      await picture()
      const was = await digest()
      await w.evaluate(() => window.paintRig.paint.select.shape({ type: 'rect', x: 550, y: 250, w: 100, h: 100 }, 'replace', '고르기', 'x'))
      let panel = await open('조정', '반전')
      await whole(panel)
      await expect.poll(async () => near(await seen(600, 300), [26, 183, 178, 255])).toBe(true)
      expect(near(await seen(520, 220), [229, 72, 77, 255])).toBe(true)
      await press('Escape')
      await expect(panel).toHaveCount(0)
      expect(await digest()).toBe(was)
      await expect.poll(async () => near(await seen(600, 300), [229, 72, 77, 255])).toBe(true)
      panel = await open('조정', '반전')
      await panel.getByRole('button', { name: '적용' }).click()
      await expect.poll(async () => near((await dot(600, 300))!, [26, 183, 178, 255], 1)).toBe(true)
      expect(await dot(549, 300)).toEqual([229, 72, 77, 255])
      expect(await dot(650, 300)).toEqual([229, 72, 77, 255])
    })
  })
}
test.describe('효과', () => {
  paintTests()
  test('목록은 지금 그림으로 만든 작은 그림을 보인다', async () => {
    await picture()
    for (const [menu, count] of [['조정', 6], ['효과', 17]] as const) {
      await w.getByRole('button', { name: menu, exact: true }).click()
      await expect(w.getByRole('dialog').locator('canvas').first()).toBeVisible()
      const drawn = (): Promise<number> => w.getByRole('dialog').locator('canvas').evaluateAll((all) =>
        all.filter((c) => (c as HTMLCanvasElement).getContext('2d')!.getImageData(100, 60, 1, 1).data[3] === 255).length)
      await expect.poll(drawn).toBe(count)
      await look(`fx-list-${menu}`)
      await press('Escape')
    }
  })
  test('목록에서 마우스를 올리면 그림에 비추고, 벗어나면 되돌아온다', async () => {
    await picture()
    const was = await digest()
    const red = async (): Promise<boolean> => near(await seen(600, 300), [229, 72, 77, 255])
    const turned = async (): Promise<boolean> => near(await seen(600, 300), [26, 183, 178, 255])
    await w.getByRole('button', { name: '조정', exact: true }).click()
    await w.getByRole('button', { name: '반전', exact: true }).hover()
    await expect.poll(turned).toBe(true)
    await look('fx-peek')
    await w.mouse.move(...(await at(100, 300)))
    await expect.poll(red).toBe(true)
    await w.getByRole('button', { name: '반전', exact: true }).hover()
    await expect.poll(turned).toBe(true)
    await press('Escape')
    await expect.poll(red).toBe(true)
    expect(await digest()).toBe(was)
    // 비추던 것을 골라도 판이 이어받는다
    await w.getByRole('button', { name: '조정', exact: true }).click()
    await w.getByRole('button', { name: '반전', exact: true }).hover()
    await expect.poll(turned).toBe(true)
    await w.getByRole('button', { name: '반전', exact: true }).click()
    const panel = w.getByRole('dialog', { name: '반전' })
    await whole(panel)
    await expect.poll(turned).toBe(true)
    await panel.getByRole('button', { name: '적용' }).click()
    await expect(panel).toHaveCount(0)
    await expect.poll(async () => near((await dot(600, 300))!, [26, 183, 178, 255], 1)).toBe(true)
  })
  test('앞뒤를 가르는 선의 왼쪽은 고치기 전이다', async () => {
    await picture()
    const panel = await open('조정', '반전')
    const line = w.getByRole('slider', { name: '앞뒤를 가르는 자리' })
    await expect(line).toHaveAttribute('aria-valuenow', '450')
    const dark = await seen(355, 100)
    await line.focus()
    await press('Shift+ArrowLeft')
    await press('Shift+ArrowLeft')
    await press('Shift+ArrowLeft')
    await expect.poll(async () => near(await seen(355, 100), dark, 8)).toBe(false)
    await look('fx-split')
    await panel.getByRole('button', { name: '적용' }).click()
  })
  test('곡선은 점을 더해 끌고, 키보드로도 옮긴다', async () => {
    await picture()
    const panel = await open('조정', '곡선')
    const b = (await panel.getByRole('img', { name: '곡선' }).boundingBox())!
    await w.mouse.move(b.x + b.width / 2, b.y + b.height / 2)
    await w.mouse.down()
    await w.mouse.move(b.x + b.width / 2, b.y + b.height * 0.3, { steps: 4 })
    await w.mouse.up()
    const point = panel.getByRole('slider', { name: '점 2' })
    await expect(point).toHaveAttribute('aria-valuenow', /17[89]/)
    await point.focus()
    await press('Shift+ArrowUp')
    await expect(point).toHaveAttribute('aria-valuenow', /18[89]/)
    await look('fx-curve')
    await panel.getByRole('button', { name: '적용' }).click()
    await expect(panel).toHaveCount(0)
    expect((await dot(450, 50))![0]!).toBeGreaterThan(170)
  })
  test('레벨은 가장 어둡고 밝은 곳에 맞춘다', async () => {
    await picture()
    await press('Control+l')
    const panel = w.getByRole('dialog', { name: '레벨' })
    await panel.getByRole('button', { name: '가장 어둡고 밝은 곳에 맞추기' }).click()
    await look('fx-levels')
    await panel.getByRole('slider', { name: '가운데' }).focus()
    await press('Enter')
    await expect(panel).toHaveCount(0)
    expect((await dot(8, 100))![0]!).toBeLessThan(6)
    expect((await dot(890, 100))![0]!).toBeGreaterThan(250)
  })
  test('흐리게는 타일의 이음매와 가장자리가 보이지 않는다', async () => {
    await create(1200, 700)
    await w.evaluate(async () => {
      const { paint } = window.paintRig
      await paint.fx.again('blur', { n: { far: 30 }, curve: [], ink: '#111113' }, '흐리게', 'sparkles')
    })
    // 온통 흰 그림은 흐려도 흰 그림이다. 가장자리도 비치지 않는다
    for (const [x, y] of [[0, 0], [1199, 699], [511, 300], [512, 300], [1024, 512]] as const) expect(await dot(x, y)).toEqual([255, 255, 255, 255])
    await w.evaluate(async () => {
      const { paint } = window.paintRig
      await paint.select.shape({ type: 'rect', x: 0, y: 0, w: 512, h: 700 }, 'replace', '고르기', 'x')
      await paint.pour.flood('#000000')
      await paint.select.none()
      await paint.fx.again('blur', { n: { far: 30 }, curve: [], ink: '#111113' }, '흐리게', 'sparkles')
    })
    const row = await Promise.all([490, 505, 511, 512, 520, 535].map(async (x) => (await dot(x, 300))![0]!))
    for (let i = 1; i < row.length; i++) expect(row[i]!).toBeGreaterThan(row[i - 1]!)
    expect(row[3]! - row[2]!).toBeLessThan(6)
  })
  test('나머지 효과도 미리 보기와 적용이 같다', async () => {
    test.setTimeout(90_000)
    for (const [menu, name] of [['효과', '선명하게'], ['효과', '빛 번짐'], ['효과', '가장자리 어둡게'], ['효과', '문서 또렷하게'], ['조정', '색조와 채도'], ['조정', '흑백']] as const) {
      await picture()
      const panel = await open(menu, name)
      await whole(panel)
      await w.waitForTimeout(500)
      const spots = [[60, 60], [600, 300], [850, 560], [520, 210]] as const
      const before = await Promise.all(spots.map(([x, y]) => seen(x, y)))
      await look(`fx-${name}`)
      await panel.getByRole('button', { name: '적용' }).click()
      await expect(panel).toHaveCount(0)
      for (const [i, [x, y]] of spots.entries()) {
        const now = (await dot(x, y))!
        expect(near(now, before[i]!, 5), `${name} ${x},${y}: ${now} / ${before[i]}`).toBe(true)
      }
      await w.evaluate(() => window.paintRig.paint.files.close(window.paintRig.state.getState().doc!.file))
    }
  })
  test('그림자는 비치는 레이어의 바깥에 생기고, 글 레이어에는 까닭을 알린다', async () => {
    await create(900, 600, null)
    await w.evaluate(async () => {
      const { paint } = window.paintRig
      await paint.select.shape({ type: 'rect', x: 300, y: 200, w: 200, h: 150 }, 'replace', '고르기', 'x')
      await paint.pour.flood('#0090ff')
      await paint.select.none()
    })
    const panel = await open('효과', '그림자')
    await look('fx-shadow')
    await panel.getByRole('button', { name: '적용' }).click()
    await expect(panel).toHaveCount(0)
    expect((await dot(400, 360))![3]!).toBeGreaterThan(40)
    expect(await dot(400, 150)).toEqual([0, 0, 0, 0])
    await w.evaluate(() => window.paintRig.state.setState({ tool: 'shape' }))
    await drag([100, 100], [250, 180])
    await expect(w.getByRole('list', { name: '레이어 목록' }).getByRole('listitem')).toHaveCount(2)
    await press('Control+Shift+g')
    await expect(w.getByText('글과 도형에는 조정과 효과를 쓸 수 없습니다', { exact: false })).toBeVisible()
    await expect(w.getByRole('dialog', { name: '흑백' })).toHaveCount(0)
  })
})
