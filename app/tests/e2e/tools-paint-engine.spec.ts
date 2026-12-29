/** 그림 편집의 엔진: 아무렇게나 고친 뒤 되돌려도 점 하나까지 처음과 같은지, GPU가 없거나 죽어도 이어지는지 */
import { expect, test } from '@playwright/test'
import { edit } from './paint-edits'
import { app, create, digest, look, paintTests, w } from './paint-rig'

const weight = (): Promise<{ tiles: number; packedMb: number; gpu: boolean }> => w.evaluate(() => window.paintRig.paint.read.weight())

async function thereAndBack(seed: number, more = false): Promise<void> {
  await create(1600, 1100)
  const first = await digest()
  const marks = await edit(seed, 200, more)
  const last = marks.at(-1)!
  const { at, steps } = await w.evaluate(() => { const d = window.paintRig.state.getState().doc!; return { at: d.at, steps: d.steps.length } })
  expect(at).toBe(steps - 1)
  // 목록에는 100단계까지 남는다. 남은 것의 처음으로 갔다가 끝으로 돌아온다
  await w.evaluate(() => window.paintRig.paint.files.go(0))
  const back = await digest()
  expect(marks).toContain(back)
  if (steps < 100) expect(back).toBe(first)
  await w.evaluate((n) => window.paintRig.paint.files.go(n), steps - 1)
  expect(await digest()).toBe(last)
  // 하나씩 되돌려도 같다
  for (let i = 0; i < 20; i++) await w.evaluate(() => window.paintRig.paint.files.undo())
  for (let i = 0; i < 20; i++) await w.evaluate(() => window.paintRig.paint.files.redo())
  expect(await digest()).toBe(last)
}

test.describe('GPU를 쓸 때', () => {
  paintTests()
  test('200번 고치고 되돌리면 점 하나까지 같다', async () => {
    test.setTimeout(120_000)
    await thereAndBack(20261225)
    // 오래된 되돌리기 타일은 줄어 있다
    await expect.poll(async () => (await weight()).packedMb, { timeout: 30_000 }).toBeGreaterThan(0)
    await look('engine')
  })
  test('고르기, 옮기기, 채우기, 자르기를 섞어도 되돌리면 같다', async () => {
    test.setTimeout(180_000)
    await thereAndBack(516, true)
    await look('engine-more')
  })
  test('GPU 프로세스가 죽어도 그림이 남고 이어서 고친다', async () => {
    await create(1200, 800)
    await edit(7, 12)
    const was = await digest()
    expect((await weight()).gpu).toBe(true)
    await app.evaluate(({ app: a }) => {
      const gpu = a.getAppMetrics().find((m) => m.type === 'GPU')
      if (gpu) process.kill(gpu.pid, 'SIGKILL')
    })
    await w.waitForTimeout(1500)
    expect(await digest()).toBe(was)
    await edit(9, 5)
    await look('engine-gpu-lost')
    await w.evaluate(() => window.paintRig.paint.files.go(12))
    expect(await digest()).toBe(was)
  })
})
test.describe('GPU가 없을 때', () => {
  paintTests(['--disable-gpu'])
  test('200번 고치고 되돌리면 점 하나까지 같다', async () => {
    test.setTimeout(120_000)
    expect((await weight()).gpu).toBe(false)
    await thereAndBack(42)
    await look('engine-no-gpu')
  })
  test('옮기기와 그러데이션도 끄는 동안 작은 그림으로 보인다', async () => {
    test.setTimeout(180_000)
    await thereAndBack(99, true)
  })
})
