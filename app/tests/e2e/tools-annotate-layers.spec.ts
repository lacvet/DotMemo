/** 레이어: 다시 고치기, 숨기기와 묶기, 가린 내용이 레이어 자료에 남지 않는지, 눈금자, 긴 그림 */
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { annotateRig, type Rig } from './annotate-rig'

let r: Rig
const RED = [0xe5, 0x48, 0x4d]
const COVER = [0x11, 0x11, 0x13]
const PAGE = [0xf0, 0xf4, 0xf8]
test.afterEach(() => r.close())
/** 레이어 자료 안의 바탕 그림. 앞의 표시 4 + 해시 32 + 길이 4 뒤에 글이 있고 그 뒤가 그림이다 */
function baseOf(file: string): { layers: { kind: string; text?: string }[]; png: Buffer } {
  const all = readFileSync(file).subarray(36)
  const long = all.readUInt32BE(0)
  const head = JSON.parse(all.subarray(4, 4 + long).toString()) as { layers: { kind: string }[]; sizes: number[] }
  return { layers: head.layers, png: all.subarray(4 + long, 4 + long + head.sizes[0]!) }
}

test('저장한 주석을 다시 열어 고친다. 숨긴 레이어는 그림에 나가지 않는다', async () => {
  r = await annotateRig(600, 300)
  const { page } = r
  await page.keyboard.press('b')
  await r.drag([100, 100], [200, 160])
  await page.keyboard.press('b')
  await r.drag([300, 100], [400, 160])
  await page.keyboard.press('n')
  await page.keyboard.press('Enter')
  expect(await r.names()).toEqual(['번호 1', '상자', '상자'])
  await page.getByRole('button', { name: '상자 숨기기' }).first().click()
  await r.save()
  await expect.poll(r.content).toContain('_주석.png')
  const [first] = r.files('attachments').filter((f) => f.includes('_주석'))
  // 상자의 윗변이 지나는 곳. 끈 자리는 창의 크기에 따라 한 점쯤 달라진다
  const top = (file: string, x: number): Promise<number[][]> => r.column(file, x, 96, 105)
  expect(await top(first!, 150)).toContainEqual(RED)
  expect(await top(first!, 350)).toEqual(Array(9).fill(PAGE))
  expect(r.files('ImageLayers')).toHaveLength(1)

  // 다시 열면 레이어가 그대로 있고, 고치면 같은 자리에 저장한다
  const text = await r.content()
  await r.open()
  expect(await r.names()).toEqual(['번호 1', '상자', '상자'])
  await expect(r.dialog().getByRole('button', { name: '저장' })).toBeDisabled()
  await page.getByRole('button', { name: '상자 숨기기' }).first().click()
  await page.getByRole('region', { name: '레이어' }).getByRole('button', { name: '번호 1', exact: true }).click()
  await page.keyboard.press('Delete')
  await expect(r.dialog().getByText('이 그림을 고쳐 저장합니다.', { exact: false })).toBeVisible()
  await r.save()
  expect(await r.content()).toBe(text)
  expect(r.files('attachments')).toHaveLength(2)
  expect(r.files('ImageLayers')).toHaveLength(1)
  const now = r.files('attachments').find((f) => f.includes('_주석'))!
  expect(await top(now, 350)).toContainEqual(RED)
  expect(await r.pixel(now, 300, 150)).not.toEqual(COVER)
})

test('가린 내용은 레이어 자료에도 없고, 위에 단 것만 다시 고칠 수 있다', async () => {
  r = await annotateRig(600, 300)
  const { page } = r
  await page.keyboard.press('t')
  await r.drag([150, 120], [150, 120])
  await page.keyboard.type('사번 20260412')
  await page.keyboard.press('Escape')
  await page.keyboard.press('x')
  await r.drag([10, 100], [420, 200])
  await page.keyboard.press('a')
  await r.drag([500, 40], [430, 90])
  await r.save()
  const [layers] = r.files('ImageLayers')
  const { layers: kept, png } = baseOf(layers!)
  expect(kept.map((l) => l.kind)).toEqual(['arrow'])
  expect(readFileSync(layers!).includes(Buffer.from('20260412'))).toBe(false)
  const base = join(r.dir, 'base.png')
  writeFileSync(base, png)
  for (const x of [20, 160, 200, 300, 410]) expect(await r.pixel(base, x, 120)).toEqual(COVER)
  await r.open()
  expect(await r.names()).toEqual(['화살표'])
})

test('글을 쓰다가 다른 곳을 누르면 쓰던 글을 남기고, 실행 취소와 다시 실행으로 오간다', async () => {
  r = await annotateRig(600, 300)
  const { page } = r
  const box = page.getByRole('textbox', { name: '그림에 넣을 글' })
  await page.keyboard.press('t')
  await r.drag([80, 100], [80, 100])
  await box.fill('첫 글')
  await r.drag([300, 200], [300, 200])
  await expect(box).toHaveValue('')
  expect(await r.names()).toEqual(['첫 글'])
  await box.fill('둘째 글')
  await page.getByRole('button', { name: '실행 취소' }).last().click()
  await expect(box).toHaveCount(0)
  expect(await r.names()).toEqual(['첫 글'])
  await page.getByRole('button', { name: '다시 실행' }).last().click()
  expect(await r.names()).toEqual(['둘째 글', '첫 글'])
})

test('레이어 자료가 깨지면 합친 그림을 연다', async () => {
  r = await annotateRig(600, 300)
  await r.page.keyboard.press('b')
  await r.drag([100, 100], [200, 160])
  await r.save()
  const [file] = r.files('ImageLayers')
  const bytes = readFileSync(file!)
  bytes[bytes.length - 9]! ^= 0xff
  writeFileSync(file!, bytes)
  await r.open()
  expect(await r.names()).toEqual([])
  await expect(r.dialog().getByText('새 그림으로 넣습니다.', { exact: false })).toBeVisible()
})

test('목록에서 차례, 잠그기, 이름, 투명도, 묶기를 키보드로 다룬다', async () => {
  r = await annotateRig(600, 300)
  const { page } = r
  for (const [key, x] of [['b', 60], ['o', 200], ['l', 340]] as const) {
    await page.keyboard.press(key)
    await r.drag([x, 80], [x + 90, 150])
  }
  expect(await r.names()).toEqual(['선', '타원', '상자'])
  const list = page.getByRole('region', { name: '레이어' })
  await list.getByRole('button', { name: '타원', exact: true }).focus()
  await page.keyboard.press('Enter')
  await page.keyboard.press(']')
  expect(await r.names()).toEqual(['타원', '선', '상자'])
  // 화살표로 다음 줄을 고르고 이름을 바꾼다
  await page.keyboard.press('ArrowDown')
  await expect(list.getByRole('button', { name: '선', exact: true })).toBeFocused()
  await page.keyboard.press('F2')
  await page.keyboard.type('밑줄')
  await page.keyboard.press('Enter')
  expect(await r.names()).toEqual(['타원', '밑줄', '상자'])
  // 둘을 골라 묶으면 함께 움직인다
  await list.getByRole('button', { name: '타원', exact: true }).click()
  await list.getByRole('button', { name: '상자', exact: true }).click({ modifiers: ['Shift'] })
  await page.keyboard.press('ControlOrMeta+g')
  await expect(list.getByRole('list', { name: '묶음' }).locator('button[data-row]')).toHaveText(['타원', '상자'])
  await page.keyboard.press('[')
  expect(await r.names()).toEqual(['밑줄', '타원', '상자'])
  await list.getByRole('slider', { name: '투명도' }).fill('40')
  await list.getByRole('button', { name: '타원 잠그기' }).focus()
  await page.keyboard.press('Enter')
  await expect(list.getByRole('button', { name: '상자 잠그기' })).toHaveAttribute('aria-pressed', 'true')
  // 잠근 것은 지워지지 않는다
  await list.getByRole('button', { name: '타원', exact: true }).focus()
  await page.keyboard.press('Delete')
  expect(await r.names()).toEqual(['밑줄', '타원', '상자'])
  for (let i = 0; i < 4; i++) await page.keyboard.press('ControlOrMeta+z')
  await expect(list.getByRole('list', { name: '묶음' })).toHaveCount(0)
})

test('눈금자를 따라 반듯하게 긋고 지우개로 지운다', async () => {
  r = await annotateRig(600, 300)
  const { page } = r
  await page.keyboard.press('r')
  const ruler = page.getByRole('slider', { name: '눈금자' })
  await expect(ruler).toHaveAttribute('aria-valuenow', '0')
  await page.keyboard.press('p')
  const wide = await ruler.evaluate((e) => (e as HTMLElement).offsetHeight / (e.parentElement!.clientWidth / 600))
  const edge = 150 + wide / 2
  // 삐뚤게 그어도 자의 아래쪽 모서리에 붙는다
  await r.drag([200, edge + 3], [300, edge + 22], [400, edge + 7])
  expect(await r.names()).toEqual(['펜'])
  // 휠과 키보드로 돌린다
  await ruler.hover()
  await page.mouse.wheel(0, 100)
  await expect(ruler).not.toHaveAttribute('aria-valuenow', '0')
  await ruler.focus()
  await page.keyboard.press('Alt+Shift+ArrowRight')
  expect(Number(await ruler.getAttribute('aria-valuenow'))).toBeGreaterThan(14)
  await page.keyboard.press('r')
  await expect(ruler).toHaveCount(0)
  await page.keyboard.press('p')
  await r.drag([60, 40], [120, 60])
  await page.keyboard.press('e')
  await r.drag([90, 30], [90, 70])
  expect(await r.names()).toEqual(['펜'])
  if (process.env['SNOTION_SHOTS']) await page.screenshot({ path: join(process.env['SNOTION_SHOTS'], 'ruler.png') })
  await r.save()
  const file = r.files('attachments').find((f) => f.includes('_주석'))!
  // 굵기의 반만큼 자에서 떨어진 한 줄이 이어진다
  const y = Math.floor(edge + 2.5)
  for (const x of [220, 300, 380]) expect(await r.pixel(file, x, y)).toEqual(RED)
  for (const x of [220, 300, 380]) expect(await r.pixel(file, x, y + 16)).toEqual(PAGE)
})

test('아주 긴 그림도 보이는 만큼만 그리고, 맨 아래를 가려 저장한다', async () => {
  test.setTimeout(120_000)
  r = await annotateRig(1200, 20_000)
  const { page } = r
  const canvas = r.paper().locator('canvas').first()
  const { width, height } = await canvas.evaluate((c) => ({ width: (c as HTMLCanvasElement).width, height: (c as HTMLCanvasElement).height }))
  expect(width * height).toBeLessThan(8_000_000)
  await r.paper().evaluate((e) => { e.scrollTop = e.scrollHeight })
  // 그린 부분이 아래로 옮겨 온 뒤에 넣는다
  const top = (): Promise<number> => r.paper().locator('[data-plain] > div').first().evaluate((e) => (e as HTMLElement).offsetTop)
  await expect.poll(top).toBeGreaterThan(5000)
  await page.keyboard.press('x')
  await page.keyboard.press('Enter')
  await page.keyboard.press('a')
  await page.keyboard.press('Enter')
  expect(await r.names()).toEqual(['화살표', '가리기'])
  await r.save()
  const [file] = r.files('attachments')
  const bottom = await r.column(file!, 480, 19_000, 20_000)
  expect(bottom.filter((c) => c.join() === COVER.join()).length).toBeGreaterThan(20)
  expect(await r.pixel(file!, 560, 1000)).toEqual(PAGE)
})

test('좁은 창에서는 묶음마다 하나만 보이고, 키보드로 펼쳐 고른다', async () => {
  r = await annotateRig(600, 300)
  const { page } = r
  await r.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.setContentSize(720, 640))
  const bar = page.getByRole('toolbar', { name: '주석 도구' })
  await expect(bar.locator('button[data-tool]')).toHaveCount(6)
  await expect(page.getByRole('region', { name: '레이어' })).toHaveCount(0)
  await bar.getByRole('button', { name: '고르기' }).focus()
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowRight')
  await page.getByRole('menuitemcheckbox', { name: '타원' }).or(page.getByRole('menuitem', { name: '타원' })).press('Enter')
  await expect(bar.getByRole('button', { name: '타원' })).toHaveAttribute('aria-pressed', 'true')
  // 길게 누르면 펼쳐지고, 손을 떼도 도구가 바뀌지 않는다
  await bar.getByRole('button', { name: '글', exact: true }).hover()
  await page.mouse.down()
  await expect(page.getByRole('menu')).toBeVisible()
  await page.mouse.up()
  await expect(page.getByRole('menu')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(bar.getByRole('button', { name: '타원' })).toHaveAttribute('aria-pressed', 'true')
})
