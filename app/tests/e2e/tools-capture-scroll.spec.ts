/** 스크롤 캡처. 지어낸 긴 쪽을 띄워 실제로 내리면서, 이은 그림을 그 쪽과 견준다 */
import { join } from 'node:path'
import { expect, type Page, test } from '@playwright/test'
import type { FakeScreen } from '../../src/main/tools/capture/fake'
import { app, captureTests, covers, drag, fake, last, look, page, start, today, tool } from './capture-rig'

captureTests()

/** 가짜 모니터 0에 띄운 쪽에서 고를 자리. 쪽의 점과 그림의 점이 같다 */
const AREA = { x: 20, y: 40, w: 420, h: 300 }
interface Stand {
  scroll(y: number): Promise<void>
  /** 한 줄의 높이 */
  row: number
}
type Place = { __stand?: Electron.BrowserWindow; __snotionScreen?: Partial<FakeScreen> }

/** 지어낸 표. 줄마다 번호와 글이 다르다. same이면 모든 줄이 똑같다 */
async function stand(rows: number, same = false): Promise<Stand> {
  const row = await app.evaluate(async ({ BrowserWindow, screen }, [n, plain]) => {
    const at = process.env['SNOTION_TEST_SCREEN']?.split(',').map(Number)
    const area = (at ? screen.getDisplayNearestPoint({ x: at[0]!, y: at[1]! }) : screen.getPrimaryDisplay()).workArea
    const win = new BrowserWindow({ x: area.x, y: area.y, width: 640, height: 400, frame: false, show: false, skipTaskbar: true, focusable: false })
    const words = ['회의', '검토', '설계', '납품', '점검', '시험', '보고', '일정', '예산', '계약']
    const lines = Array.from({ length: n }, (_, i) => plain
      ? '<tr><td>같은 줄</td><td>같은 글이 이어집니다</td></tr>'
      : `<tr><td>${1000 + i * 37}</td><td>${words[i % 10]} ${words[(i * 7 + 3) % 10]} ${(i * 7919) % 997}</td><td>${(i * 31) % 100}%</td></tr>`)
    await win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(
      `<style>body{margin:0;background:#fff;color:#111;font:14px/20px sans-serif}td{padding:4px 12px;border-bottom:1px solid #ddd;width:180px}::-webkit-scrollbar{display:none}</style><table cellspacing="0">${lines.join('')}</table>`)}`)
    win.showInactive()
    const g = globalThis as Place
    g.__stand = win
    g.__snotionScreen = Object.assign(g.__snotionScreen ?? {}, { stand: () => win })
    return (await win.webContents.executeJavaScript("document.querySelector('tr').getBoundingClientRect().height")) as number
  }, [rows, same] as const)
  return {
    row,
    scroll: (y) => app.evaluate(async (_, to) => {
      await (globalThis as Place).__stand!.webContents.executeJavaScript(`new Promise((r) => { scrollTo(0, ${to}); requestAnimationFrame(() => requestAnimationFrame(r)) })`)
    }, y)
  }
}
/** 자리를 고르고 작은 창을 기다린다 */
async function choose(said = '테두리 안에서 천천히 내리세요.'): Promise<Page> {
  await start('scroll')
  const [w] = await covers()
  await look(w, 'scroll-pick')
  await drag(w, [AREA.x, AREA.y], [AREA.x + AREA.w, AREA.y + AREA.h]).catch(() => {})
  await tool('cover', 0)
  const [panel] = await tool('panel')
  await tool('edge')
  await expect(panel!.getByText(said, { exact: false })).toBeVisible()
  return panel!
}
const height = (panel: Page): Promise<number> => panel.locator('b').first().textContent().then((x) => Number(x!.replaceAll(',', '')))
/** 마지막으로 붙인 그림의 줄을, 쪽을 그만큼 내렸을 때의 모습과 견준다. 점마다의 평균 차이를 준다 */
async function compare(ys: number[], shift = 0): Promise<{ size: number[]; apart: number[] }> {
  const { id } = await today()
  const ref = await page.evaluate((e) => window.snotion.attachments.list(e).then((l) => l.at(-1)!.ref), id)
  const data = await page.evaluate(() => window.snotion.app.info().then((i) => i.dataDir))
  return app.evaluate(async ({ nativeImage }, [file, list, a, off]) => {
    const picture = nativeImage.createFromPath(file)
    const { width, height: h } = picture.getSize()
    const got = picture.toBitmap()
    const win = (globalThis as Place).__stand!
    const apart: number[] = []
    for (const y of list) {
      await win.webContents.executeJavaScript(`new Promise((r) => { scrollTo(0, ${y}); requestAnimationFrame(() => requestAnimationFrame(r)) })`)
      const page = await win.webContents.capturePage({ x: a.x, y: a.y, width: a.w, height: a.h })
      const want = page.resize({ width: a.w, height: a.h }).toBitmap()
      let sum = 0
      let n = 0
      for (let r = 0; r < a.h; r++) {
        const at = y + r + off
        if (at < 0 || at >= h) continue
        for (let x = 0; x < a.w; x++, n++) sum += Math.abs(got[(at * width + x) * 4 + 1]! - want[(r * a.w + x) * 4 + 1]!)
      }
      apart.push(Math.round((sum / n) * 10) / 10)
    }
    return { size: [width, h], apart }
  }, [join(data, 'attachments', ref), ys, AREA, shift] as const)
}

test('내리는 동안 이어 붙인 그림이 쪽 전체와 같다', async () => {
  const s = await stand(120)
  const panel = await choose()
  let y = 0
  for (let i = 0; i < 24; i++) {
    // 조금씩 내리다가 두 번 위로 올린다
    y += i % 9 === 8 ? -60 : 45 + (i * 29) % 70
    await s.scroll(y)
    await panel.waitForTimeout(110)
  }
  await expect(panel.getByText('이어 붙이고 있습니다.')).toBeVisible()
  await expect.poll(() => height(panel)).toBe(y + AREA.h)
  await look(panel, 'scroll-rolling')
  await panel.getByRole('button', { name: '끝내기' }).click()
  await tool('edge', 0)
  await expect(panel.getByText(`${AREA.w} × ${y + AREA.h}`)).toBeVisible()
  // 알릴 것이 없다
  await expect(panel.getByRole('status').filter({ hasText: /./ })).toHaveCount(0)
  await look(panel, 'scroll-done')
  await panel.getByRole('button', { name: '오늘 일지에 붙이기' }).click()
  await expect(panel.getByRole('heading', { name: '붙였습니다' })).toBeVisible()
  const steps = Array.from({ length: Math.floor(y / 150) }, (_, i) => i * 150)
  const { size, apart } = await compare(steps)
  expect(size).toEqual([AREA.w, y + AREA.h])
  // 비디오를 거치며 색이 조금 달라질 뿐이고, 한 점만 어긋나도 크게 달라진다
  for (const d of apart) expect(d).toBeLessThan(2)
  for (const d of (await compare([0, 300, 600], 1)).apart) expect(d).toBeGreaterThan(5)
})

test('이어지는 곳을 놓치면 알리고, 끊긴 곳을 그림에 표시한다', async () => {
  const s = await stand(120)
  const panel = await choose()
  for (const y of [60, 120, 180]) {
    await s.scroll(y)
    await panel.waitForTimeout(150)
  }
  await s.scroll(1400)
  await expect(panel.getByText('이어지는 곳을 놓쳤습니다.', { exact: false })).toBeVisible()
  await look(panel, 'scroll-lost')
  // 조금 위로 올리면 앞의 것과 다시 이어진다
  await s.scroll(330)
  await expect(panel.getByText('이어 붙이고 있습니다.')).toBeVisible()
  await s.scroll(1400)
  await expect(panel.getByText('끊긴 곳 1', { exact: false })).toBeVisible()
  await s.scroll(1460)
  await expect.poll(() => height(panel)).toBe(330 + AREA.h + 60 + AREA.h)
  await panel.getByRole('button', { name: '끝내기' }).click()
  await expect(panel.getByText('이어지지 않은 곳이 1군데 있습니다.', { exact: false })).toBeVisible()
  await expect(panel.getByText(`${AREA.w} × ${330 + AREA.h + 60 + AREA.h + 32}`)).toBeVisible()
  await look(panel, 'scroll-broken')
})

test('똑같은 줄만 이어지면 붙이지 않고 알린다', async () => {
  const s = await stand(120, true)
  const panel = await choose('똑같은 줄이 이어져')
  // 한 줄의 높이만큼 내리면 보이는 것이 그대로다
  await s.scroll(s.row * 2)
  await panel.waitForTimeout(300)
  expect(await height(panel)).toBe(AREA.h)
  await s.scroll(s.row * 4 + 13)
  await expect(panel.getByText('이어지는 곳을 놓쳤습니다.', { exact: false })).toBeVisible()
  expect(await height(panel)).toBe(2 * AREA.h)
  await panel.getByRole('button', { name: '끝내기' }).click()
  await expect(panel.getByText('이어지지 않은 곳이 1군데 있습니다.', { exact: false })).toBeVisible()
  await expect(panel.getByText('똑같은 줄이 이어진 곳이 있습니다.', { exact: false })).toBeVisible()
})

test('단축키를 다시 누르면 끝나고, Esc로 버리면 아무것도 남지 않는다', async () => {
  const s = await stand(120)
  const panel = await choose()
  await s.scroll(100)
  await expect.poll(() => height(panel)).toBe(100 + AREA.h)
  await start('palette')
  await expect(panel.getByRole('button', { name: '오늘 일지에 붙이기' })).toBeVisible()
  await tool('edge', 0)
  await tool('cover', 0)
  // 한 장을 든 채로 다시 찍다가 버린다
  const again = await choose()
  await last(again, 'Escape')
  await expect(again.getByText(`${AREA.w} × ${100 + AREA.h}`)).toBeVisible()
  await tool('edge', 0)
  await last(again, 'Escape')
  await tool('panel', 0)
  expect(await page.evaluate(() => window.snotion.attachments.trash().then((x) => x.length))).toBe(0)
})

test('내리는 동안 앱이 잠기면 읽기를 멈추고, 풀면 거기까지 이은 것을 보인다', async () => {
  const s = await stand(120)
  const panel = await choose()
  await s.scroll(100)
  await expect.poll(() => height(panel)).toBe(100 + AREA.h)
  const shown = (): Promise<{ visible: boolean; width: number }> => app.evaluate(({ BrowserWindow }) => {
    const w = BrowserWindow.getAllWindows().find((x) => x.webContents.getURL().endsWith('#capture/panel'))!
    return { visible: w.isVisible(), width: w.getBounds().width }
  })
  await page.evaluate(() => window.snotion.lock.enable('시험-1234'))
  await page.evaluate(() => window.snotion.lock.lockNow())
  await tool('edge', 0)
  await expect.poll(async () => (await shown()).visible).toBe(false)
  await s.scroll(200)
  await panel.waitForTimeout(300)
  await page.evaluate(() => window.snotion.lock.unlock('시험-1234'))
  await expect.poll(async () => (await shown()).visible).toBe(true)
  await expect(panel.getByText(`${AREA.w} × ${100 + AREA.h}`)).toBeVisible()
  await expect(panel.getByRole('button', { name: '오늘 일지에 붙이기' })).toBeVisible()
  // 앉아 있던 좁은 창이 아니라 보통 크기로 돌아온다
  expect((await shown()).width).toBeGreaterThan(400)
})

test('안내 창을 둘 자리가 없으면 고르는 화면에서 알린다', async () => {
  await fake((s) => { s.monitors = [{ bounds: { x: 0, y: 0, width: 640, height: 400 }, scale: 1 }] })
  await start('scroll')
  const [w] = await tool('cover')
  await expect(w!.getByRole('toolbar')).toBeVisible()
  await drag(w!, [4, 4], [630, 390])
  const said = w!.locator('[data-ui] p')
  await expect(said).toContainText('안내 창을 둘 곳이 없습니다.')
  // 끄는 동안 숨었던 막대가 돌아와야 까닭이 보인다
  await expect(said).toBeVisible()
  await look(w!, 'scroll-no-seat')
  await last(w!, 'Escape')
  await tool('cover', 0)
})
