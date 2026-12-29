/** 절차 기록을 처음부터 끝까지: 찍고, 다듬고, 기록으로 만든다. 진짜 화면은 읽지 않고 지어낸 업무 화면을 찍는다 */
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { type ElectronApplication, expect, type Page, test } from '@playwright/test'
import { launchApp } from './launch'

let app: ElectronApplication
let page: Page
let errors: string[]
let dir: string
const shots = process.env['SNOTION_SHOTS']

test.beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'snotion-steps-'))
  ;({ app, page, errors } = await launchApp(dir))
  await page.waitForFunction(() => document.querySelector('[data-theme]') !== null)
})
test.afterEach(async () => {
  await app.close()
  rmSync(dir, { recursive: true, force: true })
  expect(errors).toEqual([])
})

/** 지어낸 업무 화면. 1280×800 */
async function fakeWork(n: number, secret: readonly number[][] = [], scale = 1): Promise<string> {
  const url = await page.evaluate(([k, blocks, times]) => {
    const c = document.createElement('canvas')
    c.width = 1280 * times
    c.height = 800 * times
    const g = c.getContext('2d')!
    g.scale(times, times)
    g.fillStyle = '#eef1f5'
    g.fillRect(0, 0, 1280, 800)
    g.fillStyle = '#1f3a5f'
    g.fillRect(0, 0, 1280, 56)
    g.fillStyle = '#fff'
    g.font = '600 20px sans-serif'
    g.fillText(`가상 거래처 관리 · 화면 ${k}`, 24, 36)
    g.fillStyle = '#fff'
    g.fillRect(24, 80, 1232, 690)
    g.fillStyle = '#d9e2ec'
    g.fillRect(24, 80, 1232, 44)
    g.fillStyle = '#243b53'
    g.font = '14px sans-serif'
    const rows = ['가나상사', '다라물산', '마바전자', '사아테크', '자차상회', '카타산업', '파하유통']
    rows.forEach((name, i) => {
      const y = 160 + i * 48
      g.fillText(name, 48, y)
      g.fillText(`010-1234-${5000 + i * 37}`, 420, y)
      g.fillText(`${(i + 1) * 120}만 원`, 800, y)
      g.fillStyle = '#e2e8f0'
      g.fillRect(24, y + 18, 1232, 1)
      g.fillStyle = '#243b53'
    })
    g.fillStyle = '#2563eb'
    g.fillRect(1080, 90, 150, 26)
    g.fillStyle = '#fff'
    g.fillText('새 거래처 등록', 1108, 108)
    // 가려지거나 잘려 나가야 하는 것: 다른 데에 없는 색
    g.fillStyle = '#ff00ff'
    for (const [x, y, w, h] of blocks) g.fillRect(x!, y!, w!, h!)
    return c.toDataURL('image/png')
  }, [n, secret, scale] as const)
  const file = join(dir, `work${n}.png`)
  writeFileSync(file, Buffer.from(url.split(',')[1]!, 'base64'))
  return file
}
const screen = (patch: Record<string, unknown>): Promise<void> =>
  app.evaluate((_, p) => {
    const g = globalThis as { __snotionScreen?: Record<string, unknown> }
    Object.assign((g.__snotionScreen ??= {}), p)
  }, patch)
const win = async (name: string): Promise<Page> => {
  const find = (): Page | undefined => app.windows().find((w) => w.url().includes(`#steps/${name}`))
  await expect.poll(() => !!find(), { timeout: 10_000 }).toBe(true)
  const w = find()!
  w.on('pageerror', (e) => errors.push(String(e)))
  w.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  await w.waitForLoadState('domcontentloaded')
  return w
}
const look = async (w: Page, name: string): Promise<void> => {
  if (!shots) return
  await w.evaluate(() => document.fonts.ready)
  await w.waitForTimeout(250)
  await w.screenshot({ path: join(shots, `${name}.png`) })
}
/** n장을 찍는다. 누른 자리는 화면마다 조금씩 다르다. tag: 그림 이름의 꼬리 */
async function record(n: number, tag = ''): Promise<Page> {
  await screen({ monitors: [{ bounds: { x: 0, y: 0, width: 1280, height: 800 }, scale: 1 }], current: 0, picture: await fakeWork(1), cursor: { x: 1150, y: 103 } })
  await page.evaluate(() => void window.snotion.steps.start())
  const bar = await win('bar')
  await expect(bar.getByRole('toolbar')).toBeVisible()
  await look(bar, `bar-empty${tag}`)
  for (let i = 1; i <= n; i++) {
    await screen({ picture: await fakeWork(i), cursor: { x: 1150 - i * 120, y: 103 + i * 90 } })
    await bar.evaluate(() => window.snotion.steps.shoot(0))
    await expect.poll(() => bar.evaluate(() => window.snotion.steps.state().then((s) => s.count)), { timeout: 10_000 }).toBe(i)
  }
  return bar
}

test('찍고, 글을 적고, 가리고, 기록으로 만든다', async () => {
  const bar = await record(3)
  await expect(bar.getByRole('toolbar')).toContainText('3')
  await expect(bar.getByRole('toolbar')).toContainText('커서를 두고 누르세요')
  await look(bar, 'bar-three')
  await bar.getByRole('button', { name: '끝내기' }).click()
  const edit = await win('editor')
  const rows = edit.getByRole('option')
  await expect(rows).toHaveCount(3)
  const words = edit.locator('[data-words]')
  await expect(words).toBeFocused()
  await words.fill('새 거래처 등록을 누릅니다')
  await words.press('Control+Enter')
  await words.fill('이름과 연락처를 적습니다')
  await edit.getByRole('textbox', { name: '절차의 제목' }).fill('거래처 등록 방법')
  await expect(edit.getByText('저장됨')).toBeVisible()
  await look(edit, 'editor')
  // 모든 단계의 같은 자리를 가린다
  await edit.getByRole('button', { name: '모든 단계 가리기' }).click()
  const paper = edit.getByRole('application', { name: '주석을 다는 그림' })
  await expect(paper).toBeVisible()
  await edit.waitForTimeout(300)
  const box = (await paper.boundingBox())!
  await edit.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.45)
  await edit.mouse.down()
  await edit.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.6, { steps: 5 })
  await edit.mouse.up()
  await expect(edit.getByText('단계 3개에 가렸습니다')).toBeVisible()
  await expect(rows.first()).toHaveAttribute('aria-label', /가린 곳 있음/)
  await look(edit, 'editor-covered')
  await edit.getByRole('button', { name: '기록 만들기' }).click()
  await expect(edit.getByRole('dialog')).toBeVisible()
  await look(edit, 'editor-make')
  await edit.getByRole('dialog').getByRole('button', { name: '기록 만들기' }).click()
  await expect.poll(() => app.windows().filter((w) => w.url().includes('#steps/editor')).length, { timeout: 15_000 }).toBe(0)
  await expect(page.getByText('새 거래처 등록을 누릅니다')).toBeVisible()
  await look(page, 'record')
  expect(errors).toEqual([])
})

test('되돌리기, 지우기, 합치기, 좁은 창', async () => {
  const bar = await record(3)
  await bar.getByRole('button', { name: '끝내기' }).click()
  const edit = await win('editor')
  const rows = edit.getByRole('option')
  await expect(rows).toHaveCount(3)
  await rows.nth(1).click()
  await rows.nth(1).press('Delete')
  await expect(rows).toHaveCount(2)
  await edit.keyboard.press('Control+z')
  await expect(rows).toHaveCount(3)
  await rows.nth(1).click()
  await rows.nth(1).press('Control+m')
  await expect(edit.getByText('남길 그림을 고르세요')).toBeVisible()
  await look(edit, 'editor-merge')
  await edit.getByRole('button', { name: /1단계/ }).last().click()
  await expect(rows).toHaveCount(2)
  await edit.getByRole('button', { name: '단계 더하기' }).click()
  await edit.getByRole('menuitem', { name: '글만 있는 단계' }).click()
  await expect(rows).toHaveCount(3)
  await expect(edit.getByText('글만 있는 단계입니다')).toBeVisible()
  // 둘째 자리의 글 단계를 끌어서 맨 위로. 끝나면 끌기의 모양은 남지 않는다
  await expect(rows.nth(1).locator('[data-text]')).toHaveCount(1)
  const last = (await rows.nth(1).boundingBox())!
  const top = (await rows.nth(0).boundingBox())!
  await edit.mouse.move(last.x + 100, last.y + last.height / 2)
  await edit.mouse.down()
  await edit.mouse.move(top.x + 100, top.y + 6, { steps: 8 })
  await look(edit, 'editor-drag')
  await edit.mouse.up()
  await expect(rows.nth(0).locator('[data-text]')).toHaveCount(1)
  await expect.poll(() => edit.evaluate(() => [...document.querySelectorAll<HTMLElement>('[data-flip]')].filter((x) => x.style.translate || x.dataset['lift']).length)).toBe(0)
  await edit.setViewportSize({ width: 720, height: 560 })
  await look(edit, 'editor-720')
  await edit.setViewportSize({ width: 1200, height: 800 })
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().forEach((w) => w.webContents.getURL().includes('#steps/editor') && w.close()))
  await expect.poll(() => app.windows().filter((w) => w.url().includes('#steps/editor')).length).toBe(0)
  // 닫아도 남아 있다가 다시 열 수 있다
  const left = await page.evaluate(() => window.snotion.steps.list())
  expect(left).toHaveLength(1)
  expect(left[0]!.count).toBe(3)
})

/** 그림에 자홍색 점이 하나라도 있는지, 크기와 함께 */
const scan = (bytes: number[]): Promise<{ width: number; height: number; secret: number }> =>
  page.evaluate(async (b) => {
    const image = await createImageBitmap(new Blob([new Uint8Array(b)]))
    const c = new OffscreenCanvas(image.width, image.height)
    const g = c.getContext('2d')!
    g.drawImage(image, 0, 0)
    const { data } = g.getImageData(0, 0, c.width, c.height)
    let secret = 0
    for (let i = 0; i < data.length; i += 4) if (data[i]! > 200 && data[i + 1]! < 60 && data[i + 2]! > 200) secret++
    return { width: c.width, height: c.height, secret }
  }, bytes)

test('만든 첨부에는 가리기 전의 것도, 잘라 낸 바깥도 남지 않는다', async () => {
  await screen({ monitors: [{ bounds: { x: 0, y: 0, width: 1280, height: 800 }, scale: 1 }], current: 0, cursor: { x: 640, y: 400 } })
  // 하나는 보이는 곳(가깝게: 640×400) 안에서 가리고, 하나는 바깥이라 잘려 나간다
  await screen({ picture: await fakeWork(1, [[400, 300, 80, 40], [40, 700, 80, 60]]) })
  await page.evaluate(() => void window.snotion.steps.start())
  const bar = await win('bar')
  await expect(bar.getByRole('toolbar')).toBeVisible()
  await bar.evaluate(() => window.snotion.steps.shoot(0))
  await expect.poll(() => bar.evaluate(() => window.snotion.steps.state().then((x) => x.count)), { timeout: 10_000 }).toBe(1)
  await bar.getByRole('button', { name: '끝내기' }).click()
  const edit = await win('editor')
  await edit.getByRole('textbox', { name: '절차의 제목' }).fill('가리기 확인')
  // 견주는 법이 맞는지: 초안의 작은 그림에는 그 색이 보인다
  const small = await page.evaluate(async () => {
    const [left] = await window.snotion.steps.list()
    return [...(await window.snotion.steps.small(left!.id, left!.first!))!]
  })
  expect((await scan(small)).secret).toBeGreaterThan(50)
  await edit.getByRole('radio', { name: '가깝게' }).click()
  // 가리기 도구로 비밀을 덮는다
  await edit.getByRole('button', { name: '가리기', exact: true }).click()
  const paper = edit.locator('[role="application"] [data-plain]')
  await expect.poll(async () => (await paper.boundingBox())!.width).toBeGreaterThan(500)
  await edit.waitForTimeout(300)
  const box = (await paper.boundingBox())!
  const k = box.width / 1280
  await edit.mouse.move(box.x + 390 * k, box.y + 290 * k)
  await edit.mouse.down()
  await edit.mouse.move(box.x + 490 * k, box.y + 350 * k, { steps: 5 })
  await edit.mouse.up()
  await expect(edit.getByRole('option').first()).toHaveAttribute('aria-label', /가린 곳 있음/)
  // 다시 고칠 레이어가 하나는 있어야 바탕도 함께 남는다
  await edit.getByRole('button', { name: '상자' }).click()
  await edit.mouse.move(box.x + 560 * k, box.y + 420 * k)
  await edit.mouse.down()
  await edit.mouse.move(box.x + 700 * k, box.y + 480 * k, { steps: 5 })
  await edit.mouse.up()
  await edit.getByRole('button', { name: '기록 만들기' }).click()
  await edit.getByRole('dialog').getByRole('button', { name: '기록 만들기' }).click()
  await expect.poll(() => app.windows().filter((w) => w.url().includes('#steps/editor')).length, { timeout: 15_000 }).toBe(0)

  const file = await page.evaluate(async () => {
    const entry = (await window.snotion.entries.findByTitle('가리기 확인'))!
    const [one] = await window.snotion.attachments.list(entry.id)
    const x = await window.snotion.attachments.image(one!.ref, entry.id)
    return { bytes: [...x.bytes], layers: x.layers && [...x.layers] }
  })
  const png = await scan(file.bytes)
  expect(png).toMatchObject({ width: 640, height: 400, secret: 0 })
  // 다시 고치는 자료: 앞 4바이트가 머리의 길이, 머리의 sizes 차례로 바탕과 얹은 그림이 온다
  expect(file.layers).not.toBeNull()
  const raw = Buffer.from(file.layers!)
  const long = raw.readUInt32BE(0)
  const head = JSON.parse(raw.subarray(4, 4 + long).toString()) as { sizes: number[]; width: number; height: number; layers: { kind: string }[] }
  expect(head.layers.map((l) => l.kind)).toEqual(['box'])
  expect(await scan([...raw.subarray(4 + long, 4 + long + head.sizes[0]!)])).toMatchObject({ width: 640, height: 400, secret: 0 })
  expect(await page.evaluate(() => window.snotion.steps.list())).toEqual([])
})

test('끝내지 않은 절차: 도구 화면에서 열고, 이어서 하고, 버린다. 밝은·어두운·좁은 화면', async () => {
  const bar = await record(2)
  await bar.getByRole('button', { name: '끝내기' }).click()
  const edit = await win('editor')
  // 창은 열리면서 빈 글 칸으로 초점을 옮긴다. 그 전에 적으면 글이 그 칸으로 간다
  await expect(edit.locator('[data-words]')).toBeFocused()
  await edit.getByRole('textbox', { name: '절차의 제목' }).fill('거래처 등록 방법')
  await expect(edit.getByRole('textbox', { name: '절차의 제목' })).toHaveValue('거래처 등록 방법')
  await expect(edit.getByText('저장됨')).toBeVisible()
  await edit.locator('[data-words]').fill('새 거래처 등록을 누릅니다')
  await expect(edit.getByText('저장됨')).toBeVisible()
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().forEach((w) => w.webContents.getURL().includes('#steps/editor') && w.close()))
  await expect.poll(() => app.windows().filter((w) => w.url().includes('#steps/editor')).length).toBe(0)
  await page.getByRole('button', { name: '도구', exact: true }).click()
  await expect(page.getByRole('button', { name: '끝내지 않은 것 1' })).toBeVisible()
  await look(page, 'tools-light')
  await page.getByRole('button', { name: '끝내지 않은 것 1' }).click()
  const list = page.getByRole('region', { name: '끝내지 않은 절차' })
  await expect(list.getByText('거래처 등록 방법')).toBeVisible()
  await expect(list.getByText('가리기 전 화면이 이 컴퓨터에 남아 있습니다')).toBeVisible()
  await expect(list.locator('img')).toBeVisible()
  await look(page, 'list-light')
  await page.evaluate(() => window.snotion.settings.set('theme', 'Dark'))
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset['theme'])).not.toBe('light')
  await look(page, 'list-dark')
  await list.getByRole('button', { name: '이어서 하기' }).click()
  const again = await win('editor')
  await expect(again.getByRole('option')).toHaveCount(2)
  await expect(again.getByRole('option').first()).toBeVisible()
  await look(again, 'editor-dark')
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().forEach((w) => w.webContents.getURL().includes('#steps/editor') && w.close()))
  await expect.poll(() => app.windows().filter((w) => w.url().includes('#steps/editor')).length).toBe(0)
  await page.setViewportSize({ width: 720, height: 560 })
  await look(page, 'list-720')
  await list.getByRole('button', { name: '버리기' }).click()
  await page.getByRole('dialog').getByRole('button', { name: '버리기' }).click()
  await expect(list.getByText('끝내지 않은 절차가 없습니다')).toBeVisible()
  expect(await page.evaluate(() => window.snotion.steps.list())).toEqual([])
  // 막대도 테마를 따른다
  const dark = await record(2, '-dark')
  await look(dark, 'bar-dark')
})

test('큰 화면의 그림은 폭 1920으로 줄여 넣고, 다시 고칠 자료도 같은 크기다', async () => {
  await screen({ monitors: [{ bounds: { x: 0, y: 0, width: 1280, height: 800 }, scale: 2 }], current: 0, cursor: { x: 2300, y: 206 } })
  await screen({ picture: await fakeWork(1, [], 2) })
  await page.evaluate(() => void window.snotion.steps.start())
  const bar = await win('bar')
  await expect(bar.getByRole('toolbar')).toBeVisible()
  await bar.evaluate(() => window.snotion.steps.shoot(0))
  await expect.poll(() => bar.evaluate(() => window.snotion.steps.state().then((x) => x.count)), { timeout: 10_000 }).toBe(1)
  await bar.getByRole('button', { name: '끝내기' }).click()
  const edit = await win('editor')
  await expect(edit.locator('[data-words]')).toBeFocused()
  await edit.getByRole('textbox', { name: '절차의 제목' }).fill('큰 화면')
  await edit.getByRole('radio', { name: '전체' }).click()
  // 마우스가 있던 자리는 처음부터 보이고, 스페이스바로 끄고 켠다
  const pointer = edit.getByRole('button', { name: '마우스가 있던 자리 보기' })
  await expect(pointer).toHaveAttribute('aria-pressed', 'true')
  const paper = edit.locator('[data-tour="paper"] canvas').first()
  await expect(paper).toBeVisible()
  await edit.waitForTimeout(400)
  await look(edit, 'editor-pointer')
  const on = await paper.screenshot()
  await edit.locator('[data-row]').first().focus()
  await edit.keyboard.press('Space')
  await expect(pointer).toHaveAttribute('aria-pressed', 'false')
  await expect.poll(async () => (await paper.screenshot()).equals(on)).toBe(false)
  await edit.keyboard.press('Space')
  await expect(pointer).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(async () => (await paper.screenshot()).equals(on)).toBe(true)
  // 글 칸에서는 빈칸이다
  await edit.locator('[data-words]').focus()
  await edit.keyboard.press('Space')
  await expect(pointer).toHaveAttribute('aria-pressed', 'true')
  // 직접 그린 상자는 남는다
  const at = (await paper.boundingBox())!
  await edit.getByRole('button', { name: '상자' }).click()
  await edit.mouse.move(at.x + at.width * 0.25, at.y + at.height * 0.5)
  await edit.mouse.down()
  await edit.mouse.move(at.x + at.width * 0.5, at.y + at.height * 0.75, { steps: 5 })
  await edit.mouse.up()
  await edit.getByRole('button', { name: '기록 만들기' }).click()
  await edit.getByRole('dialog').getByRole('button', { name: '기록 만들기' }).click()
  await expect.poll(() => app.windows().filter((w) => w.url().includes('#steps/editor')).length, { timeout: 15_000 }).toBe(0)
  const file = await page.evaluate(async () => {
    const entry = (await window.snotion.entries.findByTitle('큰 화면'))!
    const [one] = await window.snotion.attachments.list(entry.id)
    const x = await window.snotion.attachments.image(one!.ref, entry.id)
    return { bytes: [...x.bytes], layers: [...x.layers!] }
  })
  expect(await scan(file.bytes)).toMatchObject({ width: 1920, height: 1200 })
  const raw = Buffer.from(file.layers)
  const head = JSON.parse(raw.subarray(4, 4 + raw.readUInt32BE(0)).toString()) as { width: number; layers: { kind: string; x: number; w: number }[] }
  // 직접 그린 상자만 있고, 마우스가 있던 자리는 들어가지 않았다
  expect(head.width).toBe(1920)
  expect(head.layers.map((l) => l.kind)).toEqual(['box'])
  expect(Math.abs(head.layers[0]!.x - 1920 * 0.25)).toBeLessThan(12)
  expect(Math.abs(head.layers[0]!.w - 1920 * 0.25)).toBeLessThan(12)
})

test('찍는 키 바꾸기 카드는 뜬 채로 남고, Esc로 닫힌다', async () => {
  const bar = await record(0)
  await bar.getByRole('button', { name: /커서를 두고 누르세요/ }).click()
  await bar.waitForTimeout(300)
  await expect(bar.getByRole('region', { name: '새 찍는 키를 누르세요' })).toBeVisible()
  await bar.keyboard.press('Escape')
  await expect(bar.getByRole('region', { name: '새 찍는 키를 누르세요' })).toHaveCount(0)
})
