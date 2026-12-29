/** 그림 편집의 '더 많은 효과' */
import { expect, type Locator, test } from '@playwright/test'
import { create, dot, look, paintTests, put, seen, w } from './paint-rig'

const far = (a: readonly number[], b: readonly number[]): number => Math.max(...a.map((v, i) => Math.abs(v - b[i]!)))
const apply = (id: string, n: Record<string, number>): Promise<void> =>
  w.evaluate(async ([k, v]) => { await window.paintRig.paint.fx.again(k, { n: v, curve: [], ink: '#e5484d' }, k, 'sparkles') }, [id, n] as const)
async function open(name: string): Promise<Locator> {
  await w.getByRole('button', { name: '효과', exact: true }).click()
  await w.getByRole('button', { name, exact: true }).click()
  const panel = w.getByRole('dialog', { name })
  await expect(panel).toBeVisible()
  const compare = panel.getByRole('button', { name: '앞뒤 견주기' })
  if ((await compare.getAttribute('aria-pressed')) === 'true') await compare.click()
  return panel
}
const oval = (box: [number, number, number, number], ink: string): Promise<void> => w.evaluate(async ([[x, y, a, b], c]) => {
  const { paint } = window.paintRig
  await paint.select.shape({ type: 'oval', x, y, w: a, h: b }, 'replace', '고르기', 'x')
  await paint.pour.flood(c)
  await paint.select.none()
}, [box, ink] as const)
async function picture(): Promise<void> {
  await create(900, 600)
  await w.evaluate(async () => {
    const { paint } = window.paintRig
    await paint.pour.blend({ from: { x: 0, y: 0 }, to: { x: 900, y: 0 }, start: '#404a60', end: '#e6dcc0', round: false })
    await paint.pour.end()
  })
  await oval([300, 150, 300, 300], '#e5484d')
  await oval([420, 260, 60, 60], '#ffffff')
}
const NAMES = ['움직임 흐림', '방사 흐림', '확대 흐림', '모자이크', '가장자리 찾기', '양각', '연필 스케치', '잡티 넣기', '세피아', '포스터화']

for (const [name, args] of [['GPU를 쓸 때', []], ['GPU가 없을 때', ['--disable-gpu']]] as const) {
  test.describe(name, () => {
    paintTests([...args])
    test('미리 보기와 적용한 그림이 같다', async () => {
      test.setTimeout(150_000)
      await picture()
      for (const n of NAMES) {
        const panel = await open(n)
        await w.waitForTimeout(500)
        const spots = [[60, 60], [450, 200], [850, 560], [350, 420]] as const
        const before = await Promise.all(spots.map(([x, y]) => seen(x, y)))
        if (!args.length) await look(`more-${n}`)
        await panel.getByRole('button', { name: '적용' }).click()
        await expect(panel).toHaveCount(0)
        // 잡티는 화면의 점 하나에 그림의 점이 여럿 섞인다
        const by = n === '잡티 넣기' ? 40 : 8
        for (const [i, [x, y]] of spots.entries()) {
          const now = (await dot(x, y))!
          expect(far(now, before[i]!), `${n} ${x},${y}: ${now} / ${before[i]}`).toBeLessThanOrEqual(by)
        }
        await w.evaluate(() => window.paintRig.paint.files.undo())
      }
    })
  })
}
test.describe('더 많은 효과', () => {
  paintTests()
  test('한 가지 색은 흐려도 그대로이고, 가장자리가 비치지 않는다', async () => {
    const ink = [201, 179, 125, 255]
    await create(1200, 700, '#c9b37d')
    for (const [id, n] of [
      ['motion', { far: 200, angle: 25 }], ['spin', { angle: 60, x: 50, y: 50 }], ['spin', { angle: 40, x: 0, y: 100 }], ['zoom', { much: 100, x: 20, y: 80 }],
      ['pixels', { size: 37 }], ['outline', { far: 20, soft: 0 }]
    ] as const) {
      await apply(id, n)
      for (const [x, y] of [[0, 0], [1199, 0], [0, 699], [1199, 699], [511, 300], [512, 300], [1024, 512], [600, 350]] as const) {
        // 돌린 점은 이웃과 섞으며 한 번 더 반올림한다
        expect(far((await dot(x, y))!, ink), `${id} ${x},${y}`).toBeLessThanOrEqual(1)
      }
      await w.evaluate(() => window.paintRig.paint.files.undo())
    }
  })
  test('크게 돌려도 모서리가 비거나 어두워지지 않는다', async () => {
    await picture()
    const panel = await open('방사 흐림')
    await put(panel, '각도', 45)
    await w.waitForTimeout(400)
    await look('more-spin-wide')
    for (const [x, y] of [[4, 4], [895, 595]] as const) expect((await seen(x, y))[3]).toBe(255)
  })
  test('모자이크의 칸은 타일을 넘어도 이어지고, 개인정보에는 가리기를 권한다', async () => {
    await create(1200, 700)
    await w.evaluate(async () => {
      const { paint } = window.paintRig
      await paint.pour.blend({ from: { x: 0, y: 0 }, to: { x: 1200, y: 700 }, start: '#101040', end: '#ffe0a0', round: false })
      await paint.pour.end()
    })
    await apply('pixels', { size: 100 })
    for (const [x, y] of [[500, 500], [1000, 500], [1000, 0]] as const) {
      const cell = await Promise.all([[0, 0], [99, 0], [0, 99], [99, 99], [12, 12]].map(([a, b]) => dot(x + a!, y + b!)))
      for (const c of cell) expect(c, `${x},${y}`).toEqual(cell[0])
    }
    expect(await dot(499, 500)).not.toEqual(await dot(500, 500))
    await expect((await open('모자이크')).getByText('가리기', { exact: false })).toBeVisible()
  })
  test('테두리는 모양을 따라 주 색으로 두르고, 색을 바꾸면 함께 바뀐다', async () => {
    await create(1200, 700, null)
    await oval([400, 200, 300, 300], '#0090ff')
    const panel = await open('테두리 두르기')
    await put(panel, '두께', 20)
    await w.evaluate(() => window.paintRig.state.setState({ ink: '#30a46c' }))
    await expect.poll(async () => far(await seen(390, 350), [48, 164, 108, 255])).toBeLessThan(4)
    await look('more-outline')
    await panel.getByRole('button', { name: '적용' }).click()
    await expect(panel).toHaveCount(0)
    // 타일의 경계(512)를 넘어도 두께가 같다
    for (const [x, y] of [[382, 350], [550, 182], [717, 350], [550, 517]] as const) expect(await dot(x, y), `${x},${y}`).toEqual([48, 164, 108, 255])
    for (const [x, y] of [[377, 350], [550, 177], [723, 350], [550, 523]] as const) expect(await dot(x, y), `${x},${y}`).toEqual([0, 0, 0, 0])
    expect(await dot(550, 350)).toEqual([0, 144, 255, 255])
  })
  test('비치는 레이어를 돌려 흐려도 색이 어두워지지 않는다', async () => {
    await create(900, 600, null)
    await oval([0, 0, 900, 600], '#ffffff')
    await apply('spin', { angle: 30, x: 50, y: 50 })
    for (const [x, y] of [[450, 5], [5, 300], [450, 300], [100, 120]] as const) {
      const [r, g, b, a] = (await dot(x, y))!
      expect(Math.min(r!, g!, b!), `${x},${y}`).toBeGreaterThan(250)
      expect(a, `${x},${y}`).toBeGreaterThan(80)
    }
    await expect.poll(() => dot(2, 2)).toEqual([0, 0, 0, 0])
  })
})
