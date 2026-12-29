/** 본문에 적은 구성도, SVG, HTML이 그림으로 보이는지. 구성도의 글이 상자를 넘지 않는지 */
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { type ElectronApplication, expect, type Page, test } from '@playwright/test'
import { launchApp } from './launch'

const FLOW = '```mermaid\nflowchart LR\n  subgraph plant["현장 네트워크"]\n    tablet["현장 태블릿<br/>주문 입력 화면"] --> api["주문 처리 API 서버"]\n  end\n  api -->|"대기열에 넣기"| queue["메시지 큐"]\n  queue --> w1["작업자 1"]\n  queue --> w2["작업자 2 (예비 장비)"]\n  w1 --> db[("주문 DB")]\n  w2 --> db\n  db --> check{"재고가 충분한지 확인"}\n```\n'
const SVG = '<svg viewBox="0 0 240 80"><rect width="240" height="80" fill="#e0e7ff"/><text x="20" y="46">창고 서버</text><script>window.hit = 1</script><image href="https://example.com/a.png"/></svg>'
const HTML = `<style>.row { display: flex; gap: 12px } .box { border: 2px solid #4f46e5; border-radius: 8px; padding: 12px }</style>
<div class="row"><div class="box" onclick="window.hit = 2">주문 화면</div><div class="box">주문 서버</div></div>
<p style="background:url(https://example.com/c.png)">바탕</p><style>@import 'https://example.com/d.css';</style>
<img src="https://example.com/b.png" onerror="window.hit = 3"><script>window.hit = 4; parent.hit = 5</script>`
const SHOTS = process.env['SNOTION_SHOTS']

let dir: string
let app: ElectronApplication
let page: Page
let errors: string[]
test.beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'snotion-draw-'))
  ;({ app, page, errors } = await launchApp(join(dir, 'data')))
  await page.waitForFunction(() => (window as { __snotionReady?: boolean }).__snotionReady)
})
test.afterEach(async () => {
  expect(errors).toEqual([])
  await app.close()
  rmSync(dir, { recursive: true, force: true })
})
const shot = async (name: string): Promise<void> => { if (SHOTS) await page.screenshot({ path: join(SHOTS, `${name}.png`) }) }
const show = (id: string): Promise<void> => app.evaluate(({ BrowserWindow }, arg) => BrowserWindow.getAllWindows()[0]!.webContents.send('snotion:event', 'command', { id: 'open_entry', arg }), id)
const open = async (content: string): Promise<string> => {
  const id = await page.evaluate((c) => window.snotion.entries.create({ title: '구성 보고', content: c }).then((e) => e.id), content)
  await show(id)
  await expect(page.locator('.prose')).toBeVisible()
  return id
}
/** 글이 제 상자에서 벗어난 것 */
const spilled = (): Promise<string[]> => page.evaluate(() => [...document.querySelectorAll('.diagram svg :is(.node, .edgeLabel)')].flatMap((g) => {
  const text = g.querySelector('text')?.getBoundingClientRect()
  const box = g.querySelector('rect, polygon, path')?.getBoundingClientRect()
  const inside = !text || !box || (text.left >= box.left && text.right <= box.right && text.top >= box.top - 1 && text.bottom <= box.bottom + 1)
  return inside ? [] : [`${g.textContent} ${Math.round(text.width)}/${Math.round(box.width)}`]
}))

test('구성도의 글이 상자 안에 들어가고, 넓은 구성도도 읽을 만한 크기로 보인다', async () => {
  const id = await open(FLOW)
  await expect(page.locator('.diagram svg .node')).toHaveCount(7)
  expect(await spilled()).toEqual([])
  // 두 줄로 적은 글의 줄이 겹치지 않는다
  const [first, second] = await page.locator('.diagram svg .node tspan').evaluateAll((list) => list.slice(0, 2).map((t) => Number(t.getAttribute('y'))))
  expect(second! - first!).toBeGreaterThan(14)
  // 14px의 0.8배보다 작아지지 않고, 넘치면 옆으로 민다
  const svg = page.locator('.diagram svg')
  expect(await svg.evaluate((s: SVGSVGElement) => s.getBoundingClientRect().width / s.viewBox.baseVal.width)).toBeGreaterThan(0.79)
  expect(await page.locator('.diagram').evaluate((d) => d.scrollWidth > d.clientWidth)).toBe(true)
  await shot('diagram')
  // 본문의 글꼴을 바꾸면 그 글꼴로 다시 잰다
  await page.evaluate(() => window.snotion.settings.setMany({ editor_font: 'Courier New', editor_font_size: '20' }))
  await page.reload()
  await page.waitForFunction(() => (window as { __snotionReady?: boolean }).__snotionReady)
  await show(id)
  await expect(page.locator('.diagram svg .node')).toHaveCount(7)
  expect(await svg.locator('text').first().evaluate((t) => getComputedStyle(t).fontFamily)).toContain('Courier New')
  expect(await spilled()).toEqual([])
})

test('SVG와 HTML 코드를 그림으로 보이고, 그 안의 스크립트와 바깥 주소는 쓰지 않는다', async () => {
  const asked: string[] = []
  page.on('request', (r) => { if (/^https?:/.test(r.url())) asked.push(r.url()) })
  await open(`\`\`\`svg\n${SVG}\n\`\`\`\n\n\`\`\`html\n${HTML}\n\`\`\`\n\n<div style="display:flex; border:1px solid">바로 적은 상자</div>\n\n\`\`\`html\n<div class="card">설명하려고 적은 코드</div>\n\`\`\`\n`)
  const drawn = page.locator('.prose img.drawn')
  await expect(drawn).toHaveCount(3)
  for (const img of await drawn.all()) expect(await img.evaluate((i: HTMLImageElement) => i.naturalWidth * i.naturalHeight)).toBeGreaterThan(1000)
  expect(await drawn.first().evaluate((i: HTMLImageElement) => [i.naturalWidth, i.naturalHeight])).toEqual([240, 80])
  // 설명하려고 적은 코드는 글로 남는다
  await expect(page.locator('.code[data-preview=""] code')).toHaveText(/설명하려고 적은 코드/)
  expect(await page.evaluate(() => (window as { hit?: number }).hit)).toBeUndefined()
  expect(asked).toEqual([])
  expect(await page.locator('iframe').count()).toBe(0)
  await shot('drawn')
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.setContentSize(720, 700))
  await page.evaluate(() => window.snotion.settings.set('theme', 'Dark'))
  await page.waitForTimeout(400)
  await shot('drawn-dark')
  // 원문을 보고 고칠 수 있다
  await page.getByRole('button', { name: '원문 보기' }).first().click()
  await expect(page.locator('.code pre').first()).toBeVisible()
})

test('문법이 틀린 SVG는 까닭을 보이고 원문은 그대로 둔다', async () => {
  const id = await open('```svg\n<svg viewBox="0 0 9 9"><rect 가="1" <</svg>\n```\n')
  await expect(page.locator('.diagram')).toContainText(/그릴 수 없습니다|HTML/)
  expect(await page.evaluate((x) => window.snotion.entries.get(x).then((e) => e!.content), id)).toContain('<rect 가="1" <</svg>')
})

test('내보낸 HTML과 PDF, Word에도 그림으로 들어간다', async () => {
  const id = await open(`\`\`\`svg\n${SVG}\n\`\`\`\n\n\`\`\`html\n${HTML}\n\`\`\`\n`)
  const out = join(dir, 'out')
  mkdirSync(out)
  for (const format of ['html', 'pdf', 'docx'] as const) {
    await app.evaluate(({ dialog }, to) => { dialog.showSaveDialog = (async () => ({ canceled: false, filePath: to })) as never; dialog.showOpenDialog = (async () => ({ canceled: false, filePaths: [to] })) as never }, join(out, `a.${format}`))
    await page.evaluate(([entry, f]) => window.snotion.exporter.run({ entryIds: [entry], format: f } as never), [id, format] as const)
  }
  expect(readdirSync(out).sort()).toEqual(['a.docx', 'a.html', 'a.pdf'])
  const html = readFileSync(join(out, 'a.html'), 'utf8')
  expect(html.match(/src="data:image\/svg\+xml/g)).toHaveLength(2)
  const pictures = [...html.matchAll(/src="data:image\/svg\+xml;base64,([^"]+)"/g)].map((m) => Buffer.from(m[1]!, 'base64').toString())
  expect(pictures[1]).toContain('주문 화면')
  // 그림 안에 남은 스크립트가 없다
  expect(pictures[1]).not.toContain('<script')
  // Word에는 점 그림으로 들어간다
  expect(readFileSync(join(out, 'a.docx')).toString('latin1').match(/word\/media\/[^\0]*?\.png/g)?.length ?? 0).toBeGreaterThan(1)
})
