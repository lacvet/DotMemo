/** 기록 안의 그림에 주석 달기. 가린 뒤에 원래 그림이 데이터 폴더 어디에도 남지 않는지 파일로 확인한다 */
import { createHash } from 'node:crypto'
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { type ElectronApplication, expect, type Page, test } from '@playwright/test'
import { launchApp } from './launch'

let app: ElectronApplication
let page: Page
let errors: string[]
let dir: string
let entry: string
const shots = process.env['SNOTION_SHOTS']
const look = async (name: string): Promise<void> => { if (shots) await page.screenshot({ path: join(shots, `${name}.png`) }) }

test.beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'snotion-annotate-'))
  ;({ app, page, errors } = await launchApp(dir))
  await page.waitForFunction(() => (window as { __snotionReady?: boolean }).__snotionReady)
  entry = await page.evaluate(async () => {
    const c = new OffscreenCanvas(600, 300)
    const g = c.getContext('2d')!
    g.fillStyle = '#f0f4f8'
    g.fillRect(0, 0, 600, 300)
    g.fillStyle = '#c00000'
    g.font = '40px sans-serif'
    g.fillText('사번 20260412', 150, 165)
    const png = new Uint8Array(await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer())
    const e = await window.snotion.entries.create({ title: '화면 설명', content: '' })
    const a = await window.snotion.attachments.addBytes(e.id, png, '사원 화면.png', 'image/png')
    await window.snotion.entries.update(e.id, { content: `앞\n\n![사원 화면](<${a.ref}>)\n\n뒤` })
    return e.id
  })
  await app.evaluate(({ BrowserWindow }, arg) => BrowserWindow.getAllWindows()[0]!.webContents.send('snotion:event', 'command', { id: 'open_entry', arg }), entry)
  await page.locator('[data-body] .image img').first().click()
  await page.getByRole('toolbar', { name: '이미지' }).getByRole('button', { name: '주석' }).click()
  await expect(paper().locator('canvas').first()).toBeVisible()
})
test.afterEach(async () => {
  await app.close()
  rmSync(dir, { recursive: true, force: true })
  expect(errors).toEqual([])
})
const paper = () => page.getByRole('application', { name: '주석을 다는 그림' })
const dialog = () => page.getByRole('dialog', { name: '그림에 주석 달기' })
const sha = (file: string): string => createHash('sha256').update(readFileSync(file)).digest('hex')
const filesIn = (d: string): string[] => readdirSync(d, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => join(e.parentPath, e.name))
const pixel = (file: string, x: number, y: number): Promise<number[]> => app.evaluate(({ nativeImage }, [f, px, py]) => {
  const image = nativeImage.createFromPath(f)
  const { width } = image.getSize()
  return [...image.toBitmap().subarray((py * width + px) * 4, (py * width + px) * 4 + 3)].reverse()
}, [file, x, y] as const)
const content = (): Promise<string> => page.evaluate((e) => window.snotion.entries.get(e).then((x) => x!.content), entry)

test('가리면 같은 파일을 바꾸고, 원래 그림은 데이터 폴더 어디에도 남지 않는다', async () => {
  const file = filesIn(join(dir, 'attachments'))[0]!
  // 그림의 점이 든 조각. 어떤 파일의 일부로라도 남으면 찾는다
  const piece = readFileSync(file).subarray(60, 124)
  const text = await content()
  await page.keyboard.press('x')
  const box = (await paper().locator('canvas').first().boundingBox())!
  const k = box.width / 600
  await page.mouse.move(box.x + 140 * k, box.y + 120 * k)
  await page.mouse.down()
  await page.mouse.move(box.x + 460 * k, box.y + 180 * k, { steps: 5 })
  await page.mouse.up()
  await expect(dialog().getByText('가린 곳은 되돌릴 수 없고', { exact: false })).toBeVisible()
  await look('image-cover')
  await dialog().getByRole('button', { name: '저장' }).click()
  await expect(page.getByRole('heading', { name: '원래 그림을 지울까요?' })).toBeVisible()
  await expect(page.getByText('첨부와 휴지통에 남기지 않습니다.', { exact: false })).toBeVisible()
  await look('image-confirm')
  await page.getByRole('button', { name: '지우고 저장' }).click()
  await expect(dialog()).toHaveCount(0)

  expect(filesIn(join(dir, 'attachments'))).toEqual([file])
  const left = filesIn(dir).filter((f) => { try { return readFileSync(f).includes(piece) } catch { return false } })
  expect(left).toEqual([])
  // 글자가 있던 줄을 따라 모두 단색이다
  for (const x of [150, 220, 300, 380, 440]) expect(await pixel(file, x, 150)).toEqual([0x11, 0x11, 0x13])
  expect(await pixel(file, 20, 20)).toEqual([0xf0, 0xf4, 0xf8])
  expect(await content()).toBe(text)
  // 화면의 그림도 바뀐 파일을 다시 읽는다
  await expect(page.locator('[data-body] .image img').first()).toHaveAttribute('src', /\?v=1$/)
  await look('image-after')
})

test('화살표만 더하면 새 그림으로 넣고, 실행 취소로 돌아간다', async () => {
  const text = await content()
  await page.keyboard.press('a')
  await page.keyboard.press('Enter')
  await dialog().getByRole('button', { name: '저장' }).click()
  await expect(dialog()).toHaveCount(0)
  await expect.poll(content).toContain('_주석.png')
  expect(filesIn(join(dir, 'attachments'))).toHaveLength(2)
  await page.keyboard.press('ControlOrMeta+z')
  await expect.poll(content).toBe(text)
})

test('원래 그림도 남기기를 켜면 가린 그림을 새로 넣는다', async () => {
  const file = filesIn(join(dir, 'attachments'))[0]!
  const before = sha(file)
  await page.keyboard.press('m')
  await page.keyboard.press('Enter')
  await dialog().getByRole('switch', { name: '원래 그림도 남기기' }).click()
  await dialog().getByRole('button', { name: '저장' }).click()
  await expect(dialog()).toHaveCount(0)
  await expect.poll(content).toContain('_주석.png')
  expect(sha(file)).toBe(before)
})

test('화살표를 먼저 단 그림을 가리면, 가리지 않은 원래 그림이 남아 있다고 알린다', async () => {
  await page.keyboard.press('a')
  await page.keyboard.press('Enter')
  await dialog().getByRole('button', { name: '저장' }).click()
  await expect.poll(content).toContain('_주석.png')
  await page.locator('[data-body] .image img').first().click()
  await page.getByRole('toolbar', { name: '이미지' }).getByRole('button', { name: '주석' }).click()
  await expect(paper().locator('canvas').first()).toBeVisible()
  await page.keyboard.press('m')
  await page.keyboard.press('Enter')
  await expect(dialog().getByText('모자이크한 글자는 맞혀 볼 수 있습니다. 원래 그림은 지웁니다.')).toBeVisible()
  await dialog().getByRole('button', { name: '저장' }).click()
  const ask = page.getByRole('dialog', { name: '원래 그림을 지울까요?' })
  await expect(ask).toContainText('· 사원 화면.png (‘화면 설명’의 첨부)')
  await expect(ask).not.toContainText('첨부와 휴지통에 남기지 않습니다')
  await look('image-same')
  await ask.getByRole('button', { name: '취소' }).click()
  await expect(dialog()).toBeVisible()
})

test('주석을 달다가 앱이 잠겨도 잠금을 풀면 이어서 단다', async () => {
  await page.keyboard.press('b')
  await page.keyboard.press('Enter')
  await expect(dialog().getByRole('button', { name: '저장' })).toBeEnabled()
  await page.evaluate(() => window.snotion.lock.enable('시험-1234').then(() => window.snotion.lock.lockNow()))
  await expect(dialog()).toHaveCount(0)
  await page.evaluate(() => window.snotion.lock.unlock('시험-1234'))
  await expect(dialog().getByRole('button', { name: '저장' })).toBeEnabled()
  await dialog().getByRole('button', { name: '저장' }).click()
  await expect(dialog()).toHaveCount(0)
  await expect.poll(content).toContain('_주석.png')
})

test('키보드만으로 그림을 골라 가리고 저장한다', async () => {
  await page.keyboard.press('Escape')
  await expect(dialog()).toHaveCount(0)
  await page.locator('[data-body] .ProseMirror > p').first().click()
  const bar = page.getByRole('toolbar', { name: '이미지' })
  await expect(bar).toHaveCount(0)
  // 첫 문단의 끝에서 그림 앞으로, 다시 그림으로 간다
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  await expect(bar).toBeVisible()
  await page.keyboard.press('Tab')
  await expect(bar.getByRole('button', { name: '왼쪽' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(page.locator('[data-body] .ProseMirror')).toBeFocused()
  await page.keyboard.press('Tab')
  const mark = bar.getByRole('button', { name: '주석' })
  for (let i = 0; i < 8 && !(await mark.evaluate((e) => e === document.activeElement)); i++) await page.keyboard.press('Tab')
  await expect(mark).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(paper()).toBeFocused()
  await page.keyboard.press('x')
  await page.keyboard.press('Enter')
  const save = dialog().getByRole('button', { name: '저장' })
  await expect(save).toBeEnabled()
  for (let i = 0; i < 20 && !(await save.evaluate((e) => e === document.activeElement)); i++) await page.keyboard.press('Tab')
  await expect(save).toBeFocused()
  await page.keyboard.press('Enter')
  // 원본을 지우는 창은 [취소]에서 시작한다. Enter 한 번으로는 지워지지 않는다
  const erase = page.getByRole('dialog', { name: '원래 그림을 지울까요?' })
  await expect(erase.getByRole('button', { name: '취소' })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(erase.getByRole('button', { name: '지우고 저장' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(dialog()).toHaveCount(0)
  await expect(page.locator('[data-body] .ProseMirror')).toBeFocused()
  await expect.poll(() => pixel(filesIn(join(dir, 'attachments'))[0]!, 300, 150)).toEqual([17, 17, 19])
})

test('실행 취소와 Esc는 창 안에서만 듣고, 버릴 때 묻는다', async () => {
  const text = await content()
  await page.keyboard.press('b')
  await page.keyboard.press('Enter')
  await expect(dialog().getByRole('button', { name: '저장' })).toBeEnabled()
  await page.keyboard.press('ControlOrMeta+z')
  await expect(dialog().getByRole('button', { name: '저장' })).toBeDisabled()
  await page.keyboard.press('t')
  await page.keyboard.press('Enter')
  await page.keyboard.type('확인')
  // 쓰는 중에도 저장할 수 있고, 닫으면 묻는다
  await expect(dialog().getByRole('button', { name: '저장' })).toBeEnabled()
  await dialog().getByRole('button', { name: '취소', exact: true }).click()
  await expect(page.getByRole('heading', { name: '주석을 버릴까요?' })).toBeVisible()
  await page.getByRole('button', { name: '취소', exact: true }).last().click()
  await dialog().getByRole('textbox', { name: '그림에 넣을 글' }).focus()
  // 첫 Esc는 쓰던 글만 끝낸다
  await page.keyboard.press('Escape')
  await expect(dialog()).toBeVisible()
  await expect(dialog().getByRole('button', { name: '저장' })).toBeEnabled()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('heading', { name: '주석을 버릴까요?' })).toBeVisible()
  await page.getByRole('button', { name: '버리기' }).click()
  await expect(dialog()).toHaveCount(0)
  expect(await content()).toBe(text)
})
