/** 그림 편집의 '바로 하기' 네 가지 */
import { expect, type Locator, test } from '@playwright/test'
import { app, at, create, digest, dot, drag, look, page, paintTests, put, w } from './paint-rig'

type Ink = [number, number, number, number]
const press = (key: string): Promise<void> => w.keyboard.press(key)
const quick = (name: string): Promise<void> => w.getByRole('toolbar', { name: '바로 하기' }).getByRole('button', { name }).click()
const say = (): Locator => w.getByRole('status').filter({ hasText: '지울 곳' })
const layers = (): Promise<{ name: string; kind: string }[]> =>
  w.evaluate(() => window.paintRig.state.getState().doc!.layers.map((l) => ({ name: l.name, kind: l.kind })))
const size = (): Promise<[number, number]> => w.evaluate(() => { const { doc } = window.paintRig.state.getState(); return [doc!.w, doc!.h] })
/** 네모나 동그라미를 색으로 채운다 */
const paintShape = (type: 'rect' | 'oval', box: [number, number, number, number], ink: string): Promise<void> => w.evaluate(async ([t, [x, y, a, b], c]) => {
  const { paint } = window.paintRig
  await paint.select.shape({ type: t, x, y, w: a, h: b }, 'replace', '고르기', 'x')
  await paint.pour.flood(c)
  await paint.select.none()
}, [type, box, ink] as const)

for (const [name, args] of [['GPU를 쓸 때', []], ['GPU가 없을 때', ['--disable-gpu']]] as const) {
  test.describe(name, () => {
    paintTests([...args])
    test('배경을 지우고, 구멍은 누르면 더해진다', async () => {
      await create(900, 600)
      await paintShape('oval', [250, 100, 400, 400], '#0090ff')
      await paintShape('oval', [350, 200, 200, 200], '#ffffff')
      const was = await digest()
      await quick('배경 지우기')
      await expect(say()).toHaveText(/지울 곳 7\d%/)
      const [x, y] = await at(450, 300)
      await w.mouse.click(x, y)
      await expect(say()).toHaveText(/지울 곳 8\d%/)
      await press('Control+z')
      await expect(say()).toHaveText(/지울 곳 7\d%/)
      await w.mouse.click(x, y)
      await expect(say()).toHaveText(/지울 곳 8\d%/)
      expect(await digest()).toBe(was)
      await look(`quick-cut-${args.length ? 'soft' : 'gpu'}`)
      await w.getByRole('button', { name: '지우기', exact: true }).click()
      await expect(w.getByRole('toolbar', { name: '바로 하기' })).toBeVisible()
      for (const [a, b] of [[0, 0], [899, 599], [0, 300], [450, 300]] as const) expect(await dot(a, b), `${a},${b}`).toEqual([0, 0, 0, 0])
      expect(await dot(300, 300)).toEqual([0, 144, 255, 255])
      // 얹었던 앞 모습은 곧 치운다
      await expect.poll(() => w.evaluate(() => document.querySelector('[data-ring]')!.querySelectorAll('canvas').length)).toBe(2)
      await press('Control+z')
      await expect.poll(digest).toBe(was)
    })
    test('원근을 바로잡으면 네 점이 새 그림의 모서리가 된다', async () => {
      await create(1200, 800, '#5d564d')
      const quad = [[222, 148], [1010, 86], [1074, 690], [168, 618]] as const
      await w.evaluate(async (q) => {
        const { paint } = window.paintRig
        await paint.select.shape({ type: 'path', points: q.map(([x, y]) => ({ x, y })) }, 'replace', '고르기', 'x')
        await paint.pour.flood('#f4f6f8')
        await paint.select.none()
      }, quad)
      // 모서리마다 다른 색
      for (const [i, ink] of (['#e5484d', '#30a46c', '#0090ff', '#ffb224'] as const).entries()) {
        const [x, y] = quad[i]!
        await paintShape('rect', [x + (i === 0 || i === 3 ? 6 : -46), y + (i < 2 ? 10 : -50), 40, 40], ink)
      }
      await quick('원근 바로잡기')
      const names = ['왼쪽 위', '오른쪽 위', '오른쪽 아래', '왼쪽 아래']
      for (const [i, n] of names.entries()) {
        const [tx, ty] = quad[i]!
        const b = (await w.getByRole('button', { name: `${n} 점` }).boundingBox())!
        await w.mouse.move(b.x + b.width / 2, b.y + b.height / 2)
        await w.mouse.down()
        await w.mouse.move(...(await at(tx, ty)), { steps: 5 })
        if (i === 1) await look(`quick-quad-${args.length ? 'soft' : 'gpu'}`)
        await w.mouse.up()
      }
      await w.getByRole('button', { name: '왼쪽 위 점' }).focus()
      await press('ArrowRight')
      await press('ArrowLeft')
      await w.getByRole('button', { name: '바로잡기', exact: true }).click()
      await expect(w.getByText('원근을 바로잡았습니다', { exact: false })).toBeVisible()
      const [a, b] = await size()
      expect(a).toBeGreaterThan(880)
      expect(b).toBeGreaterThan(590)
      const inks: Ink[] = [[229, 72, 77, 255], [48, 164, 108, 255], [0, 144, 255, 255], [255, 178, 36, 255]]
      const corners = [[26, 26], [a - 28, 26], [a - 28, b - 28], [26, b - 28]] as const
      for (const [i, [x, y]] of corners.entries()) expect(await dot(x, y), names[i]).toEqual(inks[i])
      expect(await dot(Math.round(a / 2), Math.round(b / 2))).toEqual([244, 246, 248, 255])
      await look(`quick-quad-done-${args.length ? 'soft' : 'gpu'}`)
      await w.getByRole('button', { name: '문서 또렷하게' }).click()
      await expect(w.getByRole('dialog', { name: '문서 또렷하게' })).toBeVisible()
      await press('Escape')
      await press('Control+z')
      await expect.poll(size).toEqual([1200, 800])
    })
  })
}
test.describe('바로 하기', () => {
  paintTests()
  test('이어 붙인 그림은 레이어로 남고, 차례와 간격을 바꾼다', async () => {
    await create(400, 200, '#e5484d')
    const first = await w.evaluate(() => window.paintRig.state.getState().doc!.file)
    await create(300, 300, '#30a46c')
    await create(600, 400, '#0090ff')
    await w.evaluate((id) => window.paintRig.paint.files.show(id), first)
    await expect.poll(size).toEqual([400, 200])
    await quick('이어 붙이기')
    const panel = w.getByRole('dialog', { name: '이어 붙이기' })
    await expect(panel.getByText('600 × 200')).toBeVisible()
    await panel.getByRole('button', { name: '그림 더하기' }).click()
    await w.getByRole('menuitem').first().click()
    await expect(panel.getByText('900 × 200')).toBeVisible()
    await put(panel, '간격', 20)
    await expect(panel.getByText('940 × 200')).toBeVisible()
    await panel.getByRole('button', { name: '뒤로' }).first().click()
    await look('quick-join')
    await panel.getByRole('button', { name: '붙이기', exact: true }).click()
    await expect(panel).toHaveCount(0)
    await expect.poll(size).toEqual([940, 200])
    expect(await dot(100, 100)).toEqual([48, 164, 108, 255])
    expect(await dot(210, 100)).toEqual([255, 255, 255, 255])
    expect(await dot(221, 100)).toEqual([229, 72, 77, 255])
    expect(await dot(700, 100)).toEqual([0, 144, 255, 255])
    expect((await layers()).length).toBe(4)
    await press('Control+z')
    await expect.poll(size).toEqual([400, 200])
  })
  test('붙일 그림이 없으면 단추가 눌리지 않는다', async () => {
    await create(400, 200)
    await quick('이어 붙이기')
    const panel = w.getByRole('dialog', { name: '이어 붙이기' })
    await expect(panel.getByText('붙일 그림을 더하세요.')).toBeVisible()
    await expect(panel.getByRole('button', { name: '붙이기', exact: true })).toBeDisabled()
    await press('Escape')
    await expect(panel).toHaveCount(0)
  })
  test('가린 것은 옮길 수 있고, 점으로 바꾸면 아래의 모든 레이어에서 없어진다', async () => {
    await create(900, 600)
    await w.evaluate(async () => {
      const { paint } = window.paintRig
      await paint.notes.add({ kind: 'text', x: 200, y: 250, w: 0, h: 0, ink: '#111113', size: 2, text: '비밀번호 1234' }, 2, '글 넣기', 'type')
      await paint.layers.add()
      await paint.select.shape({ type: 'rect', x: 200, y: 240, w: 100, h: 100 }, 'replace', '고르기', 'x')
      await paint.pour.flood('#e5484d')
      await paint.select.none()
      const { doc } = window.paintRig.state.getState()
      await paint.layers.patch(doc!.active, { hidden: true }, '숨기기', 'eye-off')
    })
    await quick('가리기')
    await drag([150, 200], [600, 400])
    await expect.poll(async () => (await layers()).at(-1)).toEqual({ name: '가리기', kind: 'mark' })
    expect(await dot(250, 300)).toEqual([17, 17, 19, 255])
    await look('quick-cover')
    await w.getByRole('radio', { name: '모자이크' }).click()
    await expect(w.getByText('개인정보는 단색으로', { exact: false })).toBeVisible()
    await w.getByRole('button', { name: '끝내기' }).click()
    // 비치게 할 수 없다
    await expect(w.getByRole('slider', { name: '투명도' })).toHaveCount(0)
    const seen = await digestOf()
    await w.evaluate(async () => {
      const { doc } = window.paintRig.state.getState()
      await window.paintRig.paint.notes.flatten(doc!.active)
    })
    await expect.poll(async () => (await layers()).map((l) => l.kind)).toEqual(['pixels', 'pixels', 'pixels', 'pixels'])
    // 보이는 모습은 그대로이고, 이름에도 글이 남지 않는다
    expect(await digestOf()).toEqual(seen)
    expect((await layers()).map((l) => l.name)).toEqual(['바탕', '가린 글', '레이어 3', '가리기'])
    // 덮은 레이어를 지우고 숨긴 것을 보이게 해도 아무것도 없다
    await w.evaluate(async () => {
      const { paint, state } = window.paintRig
      const { layers: all } = state.getState().doc!
      await paint.layers.drop(all[3]!.id)
      await paint.layers.patch(all[2]!.id, { hidden: false }, '보이기', 'eye')
    })
    for (const [x, y] of [[150, 200], [250, 300], [400, 280], [599, 399]] as const) expect(await dot(x, y), `${x},${y}`).toEqual([0, 0, 0, 0])
    expect(await dot(149, 300)).toEqual([255, 255, 255, 255])
  })
  test('모자이크는 아래의 그림이 바뀌면 함께 바뀌고, 뒤집어도 가린 채로 있다', async () => {
    await create(900, 600)
    await paintShape('rect', [100, 100, 300, 300], '#e5484d')
    await quick('가리기')
    await w.getByRole('radio', { name: '모자이크' }).click()
    await drag([150, 150], [350, 350])
    await expect.poll(async () => (await layers()).length).toBe(2)
    const before = await dot(200, 200)
    expect(before![0]!).toBeGreaterThan(before![1]!)
    await look('quick-mosaic')
    await press('Escape')
    await w.evaluate(async () => {
      const { paint, state } = window.paintRig
      await paint.layers.pick(state.getState().doc!.layers[0]!.id)
    })
    await paintShape('rect', [100, 100, 300, 300], '#30a46c')
    await expect.poll(async () => { const d = await dot(200, 200); return d![1]! > d![0]! }).toBe(true)
    await w.evaluate(() => window.paintRig.paint.page.flip(true))
    await expect.poll(async () => (await layers())[1]!.kind).toBe('mark')
    const d = (await dot(650, 200))!
    expect(d[1]!).toBeGreaterThan(d[0]!)
    expect(await dot(540, 110)).toEqual([48, 164, 108, 255])
  })
})
test.describe('움직임', () => {
  paintTests()
  test('종이가 펴지며 바로 선다. 줄이기에서는 옅어지기만 하고, 끄면 움직이지 않는다', async () => {
    await create(1200, 800, '#5d564d')
    await w.evaluate(async () => {
      const { paint } = window.paintRig
      const points = [{ x: 222, y: 148 }, { x: 1010, y: 86 }, { x: 1074, y: 690 }, { x: 168, y: 618 }]
      await paint.select.shape({ type: 'path', points }, 'replace', '고르기', 'x')
      await paint.pour.flood('#f4f6f8')
      await paint.select.none()
    })
    // 움직임이 시작되면 그 자리에 세워 두고 본다
    await w.evaluate(() => {
      const own = Element.prototype.animate
      Element.prototype.animate = function (frames, o) {
        const a = own.call(this, frames, o)
        if (this instanceof HTMLCanvasElement && this.closest('[data-ring]')) {
          a.pause()
          a.currentTime = 120
          Object.assign(window, { held: a, moves: (frames as Keyframe[]).some((f) => 'transform' in f) })
        }
        return a
      }
    })
    const held = (): Promise<{ moves: boolean; time: unknown } | null> => w.evaluate(() => {
      const x = window as unknown as { held?: Animation; moves: boolean }
      return x.held ? { moves: x.moves, time: x.held.effect!.getTiming().duration } : null
    })
    const layersOn = (): Promise<number> => w.evaluate(() => document.querySelector('[data-ring]')!.querySelectorAll('canvas').length)
    const usual = await layersOn()
    for (const [level, want] of [['normal', { moves: true, time: 420 }], ['less', { moves: false, time: 300 }], ['off', null]] as const) {
      // 시험에서는 움직임이 꺼져 있다. 설정에서 이 값으로 이어지는 것은 motion.spec.ts가 본다
      await w.evaluate((x) => { document.documentElement.dataset['motion'] = x }, level)
      await w.evaluate(() => { delete (window as unknown as { held?: Animation }).held })
      await quick('원근 바로잡기')
      await w.getByRole('button', { name: '바로잡기', exact: true }).click()
      await expect.poll(async () => (await size())[0]).toBeLessThan(1200)
      if (want) await expect.poll(held).toEqual(want)
      else {
        await w.waitForTimeout(200)
        expect(await held()).toBeNull()
      }
      if (level === 'normal') await look('quick-unfold')
      await w.evaluate(() => (window as unknown as { held?: Animation }).held?.finish())
      await expect.poll(layersOn).toBe(usual)
      await press('Control+z')
      await expect.poll(size).toEqual([1200, 800])
    }
  })
  test('저장이 끝나면 그림 둘레가 한 번 빛난다. 줄이기에서는 퍼지지 않고, 키보드로 저장하면 빛나지 않는다', async () => {
    await create(600, 400, '#f4f6f8')
    await w.evaluate(() => {
      const own = Element.prototype.animate
      Element.prototype.animate = function (frames, o) {
        const a = own.call(this, frames, o)
        if (/glow/.test(this.className)) {
          a.pause()
          a.currentTime = 100
          Object.assign(window, { held: a, spreads: (frames as Keyframe[]).some((f) => 'scale' in f) })
        }
        return a
      }
    })
    const held = (): Promise<boolean | null> => w.evaluate(() => {
      const x = window as unknown as { held?: Animation; spreads: boolean }
      const spreads = x.held ? x.spreads : null
      x.held?.finish()
      delete x.held
      return spreads
    })
    const saved = (): Promise<void> => w.evaluate(() => window.paintRig.state.setState((x) => ({ done: x.done + 1 })))
    for (const [level, want] of [['normal', true], ['less', false], ['off', null]] as const) {
      await w.evaluate((x) => { document.documentElement.dataset['motion'] = x }, level)
      await w.getByRole('button', { name: '손', exact: true }).click()
      await saved()
      if (level === 'normal') await look('glow')
      expect(await held()).toBe(want)
    }
    await w.evaluate(() => { document.documentElement.dataset['motion'] = 'normal' })
    await w.keyboard.press('h')
    await saved()
    expect(await held()).toBeNull()
  })
})
const dark = async (): Promise<void> => {
  await page.evaluate(() => window.snotion.settings.set('theme', 'Dark'))
  await expect.poll(() => w.evaluate(() => document.documentElement.dataset['theme'])).toMatch(/dark/i)
}
const digestOf = (): Promise<number[][]> => w.evaluate(async () => {
  const out: number[][] = []
  for (let y = 5; y < 600; y += 45) for (let x = 5; x < 900; x += 45) out.push([...(await window.paintRig.paint.read.dot(x, y))!])
  return out
})
test.describe('어디서나', () => {
  paintTests()
  test('키보드만으로 배경을 지운다', async () => {
    await create(900, 600)
    await paintShape('oval', [250, 100, 400, 400], '#0090ff')
    await w.getByRole('toolbar', { name: '바로 하기' }).getByRole('button', { name: '배경 지우기' }).focus()
    await press('Enter')
    await expect(say()).toBeVisible()
    await press('Enter')
    await expect.poll(() => dot(10, 10)).toEqual([0, 0, 0, 0])
    expect(await dot(450, 300)).toEqual([0, 144, 255, 255])
    await expect(w.getByRole('toolbar', { name: '바로 하기' })).toBeVisible()
  })
  test('되돌리거나 다른 레이어를 고르면 하던 일을 그만둔다', async () => {
    await create(900, 600)
    await paintShape('oval', [250, 100, 400, 400], '#0090ff')
    await quick('원근 바로잡기')
    await expect(w.getByRole('button', { name: '왼쪽 위 점' })).toBeVisible()
    await press('Control+z')
    await expect(w.getByRole('button', { name: '왼쪽 위 점' })).toHaveCount(0)
    await quick('배경 지우기')
    await expect(say()).toBeVisible()
    await press('Control+Shift+n')
    await expect(w.getByRole('toolbar', { name: '바로 하기' })).toBeVisible()
    await quick('배경 지우기')
    await expect(w.getByText('빈 레이어입니다', { exact: false })).toBeVisible()
    await expect(w.getByRole('toolbar', { name: '바로 하기' })).toBeVisible()
  })
  test('어두운 화면', async () => {
    await dark()
    await create(900, 600)
    await paintShape('oval', [250, 100, 400, 400], '#0090ff')
    await quick('원근 바로잡기')
    const b = (await w.getByRole('button', { name: '왼쪽 위 점' }).boundingBox())!
    await w.mouse.move(b.x + 9, b.y + 9)
    await w.mouse.down()
    await w.mouse.move(...(await at(300, 150)), { steps: 5 })
    await w.waitForTimeout(200)
    await look('dark-quad')
    await w.mouse.up()
    await press('Escape')
    await w.getByRole('button', { name: '효과', exact: true }).click()
    await w.waitForTimeout(400)
    await look('dark-effects')
    await press('Escape')
    await press('Control+Shift+m')
    await w.waitForTimeout(300)
    await look('dark-curve')
  })
  // 화면을 한 번 찍으면 Playwright가 그 크기로 되돌려서, 넓은 창의 시험과 나눈다
  test('좁은 창에서도 넘치지 않는다', async () => {
    await dark()
    await create(900, 600)
    await paintShape('oval', [250, 100, 400, 400], '#0090ff')
    await app.evaluate(({ BrowserWindow }) => { for (const x of BrowserWindow.getAllWindows()) if (x.getMinimumSize()[0] === 720) x.setSize(720, 480) })
    await expect.poll(() => w.evaluate(() => innerWidth)).toBe(720)
    for (const [name, shot] of [['배경 지우기', 'cut'], ['가리기', 'cover'], ['이어 붙이기', 'join']] as const) {
      await quick(name)
      await w.waitForTimeout(300)
      await look(`narrow-${shot}`)
      // 창 밖으로 나가지 않는다
      const box = (await w.locator('[data-ring] [data-float]').last().boundingBox())!
      expect(box.x, name).toBeGreaterThanOrEqual(0)
      expect(box.x + box.width, name).toBeLessThanOrEqual(720)
      expect(box.y + box.height, name).toBeLessThanOrEqual(480)
      await press('Escape')
    }
  })
})
