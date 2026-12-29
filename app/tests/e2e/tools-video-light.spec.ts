/** 미리 보기에만 쓰는 540p 파일: 그래픽 카드가 없을 때만 만들고, 장마다의 시각이 원본과 같고, 만드는 영상에는 쓰지 않는다 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { app, dir, drawn, frameNo, head, lay, look, open, openClip, S, SAVED, shownNow, start, state, still, videoTests, win } from './video-rig'

videoTests()
const F = S / 30
const folder = (): string => join(dir, 'data', '.profile', 'VideoPreview')
const made = (): string[] => (existsSync(folder()) ? readdirSync(folder()) : [])
const lights = (): Promise<number> => state((x) => x.lights.size)
const slow = async (): Promise<void> => {
  await app.close()
  await open(['--disable-gpu'])
  await start()
}
/** 이제부터 창이 읽는 파일의 번호를 모은다 */
const listen = (): Promise<void> => win.evaluate(() => {
  const { port } = window.videoRig.screen
  const read = port.read
  const seen = new Set<string>()
  Object.assign(window, { seen })
  port.read = (source, from, to) => { seen.add(source.replace(/^(light|s).*/, '$1')); return read(source, from, to) }
})
const seen = (): Promise<string[]> => win.evaluate(() => {
  const { seen: all } = window as unknown as { seen: Set<string> }
  const out = [...all].toSorted()
  all.clear()
  return out
})

test('그래픽 카드가 없으면 뒤에서 만들어, 같은 시각에 같은 장을 보인다', async () => {
  await slow()
  await listen()
  await openClip(lay('large'))
  expect(await win.locator('[data-paper]').getAttribute('data-painter')).toBe('2d')
  await expect.poll(lights).toBe(1)
  expect(made()).toEqual([expect.stringMatching(/^1-[0-9a-f]{64}\.mp4$/)])
  await expect(win.getByRole('progressbar', { name: '미리 보기 준비' })).toBeHidden()
  await seen()
  // 틀 때는 작은 것으로 본다. 소리는 원본에서 듣는다
  await win.keyboard.press('Space')
  await expect.poll(head).toBeGreaterThan(S)
  await win.keyboard.press('Space')
  expect(await seen()).toContain('light')
  // 480은 작은 파일로, 640은 원본으로 그린다. 장 간격이 고르지 않은 영상이다
  for (const n of [0, 1, 31, 59, 61, 90, 149, 151, 200, 235]) expect([n, frameNo(await still(n * F, 480))]).toEqual([n, frameNo(await still(n * F, 640))])
  await seen()
  await look('light')
  // 만들 때는 원본만 읽는다
  await win.getByRole('button', { name: '내보내기' }).click()
  await win.getByRole('button', { name: '파일로 만들기' }).click()
  await expect(win.getByRole('button', { name: '폴더에서 보기' })).toBeVisible()
  expect(readdirSync(SAVED()).filter((n) => n.endsWith('.mp4'))).toHaveLength(1)
  expect(await seen()).toEqual(['s'])
})
test('멈춰 두면 원본으로 다시 그려 또렷하다', async () => {
  await slow()
  await openClip(lay('large'))
  await expect.poll(lights).toBe(1)
  await win.evaluate(() => window.videoRig.screen.resize(1280, 720))
  // 원본으로 그린 그림과 얼마나 다른지
  const want = await still(3 * S, 1280)
  const off = async (): Promise<number> => {
    const { data } = await shownNow()
    expect(data.length).toBe(want.data.length)
    let sum = 0
    for (let i = 0; i < data.length; i += 4) sum += Math.abs(data[i]! - want.data[i]!)
    return sum / (data.length / 4)
  }
  await win.evaluate((t) => window.videoRig.screen.engine().ask('seek', t), 3 * S)
  const first = await off()
  expect(first).toBeGreaterThan(1)
  await expect.poll(off, { message: '또렷해진다' }).toBeLessThan(first / 4)
})
test('작은 파일이 상했으면 버리고 원본으로 보인다. 다시 만들지 않는다', async () => {
  await slow()
  const path = lay('large')
  await openClip(path)
  await expect.poll(lights).toBe(1)
  const id = await state((x) => x.id)
  await win.evaluate(() => window.videoRig.desk.goHome())
  const file = join(folder(), made()[0]!)
  writeFileSync(file, Buffer.alloc(readFileSync(file).length, 7))
  await win.evaluate((p) => window.videoRig.desk.openProject(p!), id)
  await drawn()
  await expect.poll(lights).toBe(1)
  await win.evaluate((t) => window.videoRig.screen.seek(t), 2 * S)
  await expect.poll(made).toEqual([])
  expect(await lights()).toBe(0)
  expect(await state((x) => x.fault)).toBeNull()
  expect(frameNo(await still(60 * F, 480))).toBe(frameNo(await still(60 * F, 640)))
})
test('그래픽 카드로 그리면 만들지 않는다. 재생이 밀리면 만든다', async () => {
  await start()
  await openClip(lay('large'))
  expect(await win.locator('[data-paper]').getAttribute('data-painter')).toBe('webgl2')
  await win.waitForTimeout(500)
  expect([await lights(), made().length]).toEqual([0, 0])
  // 재생이 밀렸다. 만드는 동안 틀면 쉬고, 멈추면 이어서 만든다
  await win.evaluate(() => window.videoRig.light.wantLights())
  await expect.poll(lights).toBe(1)
  expect(frameNo(await still(90 * F, 480))).toBe(frameNo(await still(90 * F, 640)))
})
