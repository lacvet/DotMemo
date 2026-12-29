/** 기록 창을 보지 않고 도구만 켜고 끝낸다. 화면은 읽지 않고 가짜 화면을 찍는다 */
import { spawn } from 'node:child_process'
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { _electron, type ElectronApplication, expect, type Page, test } from '@playwright/test'
import type { FakeOs } from '../../src/main/platform/os'
import { launchArgs, launchApp } from './launch'

let dir: string
let app: ElectronApplication | null
test.beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'snotion-alone-'))
  app = null
})
test.afterEach(async () => {
  await app?.close().catch(() => {})
  rmSync(dir, { recursive: true, force: true })
})
const env = (extra: Record<string, string> = {}): Record<string, string> => ({ ...process.env, SNOTION_DATA_DIR: dir, SNOTION_E2E: '1', ...extra }) as Record<string, string>
/** 첫 창을 기다리지 않고 켠다 */
async function start(args: string[], extra: Record<string, string> = {}): Promise<ElectronApplication> {
  app = await _electron.launch({ args: launchArgs(args), env: env(extra) })
  const quit = app.close.bind(app)
  app.close = async () => {
    const timer = setTimeout(() => app?.process().kill('SIGKILL'), 3000)
    await quit().finally(() => clearTimeout(timer))
  }
  await app.evaluate(({ app: a, BrowserWindow }) => {
    for (const w of BrowserWindow.getAllWindows()) w.setIgnoreMouseEvents(true)
    a.on('browser-window-created', (_e, w) => w.setIgnoreMouseEvents(true))
  })
  return app
}
/** 켜져 있는 앱에 같은 앱을 하나 더 켠다. 둘째는 인자를 넘기고 스스로 끝난다 */
const again = (args: string[]): Promise<number | null> => new Promise((done, fail) => {
  const bin = app!.process().spawnfile
  const p = spawn(bin, launchArgs(args), { env: env(), stdio: 'ignore' })
  p.on('error', fail)
  p.on('exit', done)
})
const urls = (): string[] => app!.windows().map((w) => w.url().split('#')[1] ?? '')
/** 기록 창(해시가 없는 index.html) */
const mains = (): Page[] => app!.windows().filter((w) => /index\.html(#|$)/.test(w.url()))
const seen = (name: string): Page[] => app!.windows().filter((w) => w.url().includes(`#${name}`))
async function tool(name: string, n = 1): Promise<Page[]> {
  await expect.poll(() => seen(name).length, { timeout: 15_000 }).toBe(n)
  for (const w of seen(name)) await w.waitForLoadState('domcontentloaded')
  return seen(name)
}
const ended = (a: ElectronApplication): Promise<void> => new Promise((r) => { if (a.process().exitCode !== null) r(); else a.process().once('exit', () => r()) })
const notes = (): Promise<{ title: string; body: string }[]> => app!.evaluate(() => (globalThis as { __snotionOs?: FakeOs }).__snotionOs!.notes.map(({ title, body }) => ({ title, body })))
/** 덮은 창이 그림을 그릴 때까지 기다려 팔레트가 있는 것을 돌려준다 */
async function palette(): Promise<Page> {
  const covers = await tool('capture/cover', 2)
  for (const c of covers) await c.waitForFunction(() => document.querySelector('canvas')?.width)
  for (const c of covers) if (await c.getByRole('toolbar', { name: '화면 캡처' }).count()) return c
  throw new Error('팔레트가 없습니다.')
}
async function shoot(): Promise<Page> {
  const w = await palette()
  await w.mouse.move(60, 160)
  await w.mouse.down()
  await w.mouse.move(260, 300, { steps: 4 })
  await w.mouse.up().catch(() => {})
  const [panel] = await tool('capture/panel')
  await expect(panel!.getByRole('button', { name: '파일로 저장' })).toBeVisible()
  return panel!
}
const leave = (w: Page): Promise<void> => w.keyboard.press('Escape').catch(() => {})
/** 앞서 앱을 켜 설정하고 끝낸다 */
async function before(work: (p: Page) => Promise<void>): Promise<void> {
  const s = await launchApp(dir)
  await s.page.waitForFunction(() => (window as { __snotionReady?: boolean }).__snotionReady)
  await work(s.page)
  await s.app.close()
}
const quitsWhenClosed = (p: Page): Promise<void> => p.evaluate(() => window.snotion.settings.set('minimize_to_tray', 'false'))
const visible = (match: string): Promise<boolean> => app!.evaluate(({ BrowserWindow }, m) => BrowserWindow.getAllWindows().some((w) => w.webContents.getURL().includes(m) && w.isVisible()), match)

test('기록 창 없이 캡처만 켜고, 그만두면 앱도 끝난다', async () => {
  await before(quitsWhenClosed)
  const a = await start(['--tool=capture'])
  const w = await palette()
  expect(mains()).toEqual([])
  expect(urls().every((u) => u.startsWith('capture/'))).toBe(true)
  const end = ended(a)
  await leave(w)
  await end
  app = null
})
test('닫아도 남는 설정이면 앱은 남고, 다시 켜면 그때 기록 창을 만든다', async () => {
  const a = await start(['--tool=capture'], { SNOTION_BACKGROUND: '1' })
  await leave(await palette())
  await tool('capture/cover', 0)
  await new Promise((r) => setTimeout(r, 500))
  expect([a.process().exitCode, mains().length]).toEqual([null, 0])
  expect(await again(['--tool=capture'])).toBe(0)
  await leave(await palette())
  await tool('capture/cover', 0)
  expect(mains()).toEqual([])
  expect(await again([])).toBe(0)
  await expect.poll(() => mains().length).toBe(1)
  await mains()[0]!.waitForFunction(() => (window as { __snotionReady?: boolean }).__snotionReady)
})
test('켜져 있을 때 도구를 부르면 그 도구만 뜨고 숨긴 기록 창은 나오지 않는다', async () => {
  const s = await launchApp(dir)
  app = s.app
  await s.page.waitForFunction(() => (window as { __snotionReady?: boolean }).__snotionReady)
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.hide())
  expect(await again(['--tool=capture'])).toBe(0)
  const w = await palette()
  expect(await visible('index.html')).toBe(false)
  await leave(w)
  await tool('capture/cover', 0)
  expect(await visible('index.html')).toBe(false)
  // 모르는 도구면 무시하고 기록 창을 보인다
  expect(await again(['--tool=없는도구'])).toBe(0)
  await expect.poll(() => visible('index.html')).toBe(true)
  expect(seen('capture/')).toEqual([])
})
test('도구만 켰을 때 앱을 끄면 창만이 아니라 프로세스까지 끝난다', async () => {
  const a = await start(['--tool=capture'])
  await palette()
  const end = ended(a).then(() => '끝남')
  // 메뉴나 ⌘Q처럼 운영체제에서 온다. 스크립트에서 app.quit()을 부르면 다른 차례로 돌아 드러나지 않는다
  a.process().kill('SIGTERM')
  expect(await Promise.race([end, new Promise((r) => setTimeout(() => r('남아 있음'), 8000))])).toBe('끝남')
  app = null
})
test('도구만 켠 동안 메뉴의 탭 닫기(⌘W)는 기록 창을 만들지 않는다', async () => {
  test.skip(process.platform !== 'darwin', '맥의 메뉴에만 있다')
  const a = await start(['--tool=capture'])
  const panel = await shoot()
  await a.evaluate(({ Menu }) => {
    const all = Menu.getApplicationMenu()!.items.flatMap((x) => x.submenu?.items ?? [])
    all.find((x) => x.label.includes('탭 닫기'))!.click()
  })
  await panel.waitForTimeout(500)
  expect(mains()).toEqual([])
  await expect(panel.getByRole('button', { name: '파일로 저장' })).toBeEnabled()
})
test('모르는 도구로 켜면 기록 창이 뜬다', async () => {
  await start(['--tool=../capture'])
  await expect.poll(() => mains().length).toBe(1)
  expect(seen('capture/')).toEqual([])
})
test('잠겨 있으면 비밀번호를 넣은 뒤에 도구가 뜨고, 기록 창은 읽지 않고 닫힌다', async () => {
  await before(async (p) => {
    await quitsWhenClosed(p)
    await p.evaluate(() => window.snotion.lock.enable('시험-1234'))
  })
  const a = await start(['--tool=capture'])
  await expect.poll(() => mains().length).toBe(1)
  const [lock] = mains()
  const field = lock!.getByLabel('비밀번호').first()
  await field.fill('틀린-비밀번호')
  await field.press('Enter')
  await expect(lock!.getByText(/비밀번호가 (맞지|올바르지|틀)/)).toBeVisible()
  expect(seen('capture/')).toEqual([])
  await field.fill('시험-1234')
  await field.press('Enter').catch(() => {})
  const w = await palette()
  expect(mains()).toEqual([])
  const end = ended(a)
  await leave(w)
  await end
  app = null
})
test('잠금 화면을 닫으면 도구를 켜지 않고 끝난다', async () => {
  await before(async (p) => {
    await quitsWhenClosed(p)
    await p.evaluate(() => window.snotion.lock.enable('시험-1234'))
  })
  const a = await start(['--tool=capture'])
  await expect.poll(() => mains().length).toBe(1)
  const end = ended(a)
  await a.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.close())
  await end
  app = null
})
test('회사가 캡처를 껐으면 켜지 않고 까닭을 알린다', async () => {
  const policy = join(dir, 'policy.json')
  writeFileSync(policy, JSON.stringify({ version: 1, capture: 'off', contact: '정보보안팀' }))
  await start(['--tool=capture'], { SNOTION_POLICY: policy })
  await expect.poll(notes).toEqual([{ title: '화면 캡처', body: '화면 캡처: 회사 정책으로 쓸 수 없습니다. 문의: 정보보안팀' }])
  expect(app!.windows()).toEqual([])
})
test('기록 창을 닫거나 기록 창이 죽어도 도구에서 하던 것이 남고, 쓰던 글도 남는다', async () => {
  const s = await launchApp(dir)
  app = s.app
  await s.page.waitForFunction(() => (window as { __snotionReady?: boolean }).__snotionReady)
  await quitsWhenClosed(s.page)
  const id = await s.page.evaluate(() => window.snotion.entries.create({ title: '쓰던 글', content: '' }).then((e) => e.id))
  await app.evaluate(({ BrowserWindow }, arg) => BrowserWindow.getAllWindows()[0]!.webContents.send('snotion:event', 'command', { id: 'open_entry', arg }), id)
  await s.page.locator('[data-body] [contenteditable="true"]').click()
  await s.page.keyboard.type('닫기 직전에 쓴 글')
  expect(await again(['--tool=capture'])).toBe(0)
  const panel = await shoot()
  // 기록 창이 죽었다 살아난다
  await s.page.waitForTimeout(1500)
  await app.evaluate(({ BrowserWindow }) => {
    const w = BrowserWindow.getAllWindows().find((x) => x.webContents.getURL().includes('index.html'))!
    w.webContents.forcefullyCrashRenderer()
  })
  await expect.poll(() => app!.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((x) => x.webContents.getURL().includes('index.html'))!.webContents.isLoading()), { timeout: 15_000 }).toBe(false)
  await expect(panel.getByRole('button', { name: '파일로 저장' })).toBeEnabled()
  // 기록 창만 닫는다
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((x) => x.webContents.getURL().includes('index.html'))!.close())
  await expect.poll(() => visible('index.html')).toBe(false)
  await expect(panel.getByRole('button', { name: '파일로 저장' })).toBeEnabled()
  const end = ended(app)
  await panel.getByRole('button', { name: '버리기' }).click().catch(() => {})
  await end
  app = null
  let text = ''
  await before(async (p) => { text = await p.evaluate((x) => window.snotion.entries.get(x).then((e) => e!.content), id) })
  expect(text).toContain('닫기 직전에 쓴 글')
})

const saved = (): string[] => { try { return readdirSync(join(dir, '.saved/pictures/DotMemo')).sort() } catch { return [] } }
const looked = async (w: Page, name: string): Promise<void> => {
  if (process.env['SNOTION_SHOTS']) await w.screenshot({ path: join(process.env['SNOTION_SHOTS'], `alone-${name}.png`) })
}
/** 앱 안에서 시험용 운영체제가 받은 것 */
const os = <K extends 'opened' | 'shown'>(k: K): Promise<string[]> => app!.evaluate((_, key) => (globalThis as unknown as { __snotionOs: FakeOs }).__snotionOs.files[key], k)

test('도구만 켜서 찍고 Enter로 저장하면 파일만 생기고 끝난다. 기록과 첨부는 그대로다', async () => {
  const count = (p: Page): Promise<number[]> => p.evaluate(async () => [(await window.snotion.entries.list({})).length, (await window.snotion.attachments.listAll()).length])
  let was: number[] = []
  await before(async (p) => {
    await quitsWhenClosed(p)
    was = await count(p)
  })
  const a = await start(['--tool=capture'])
  const panel = await shoot()
  await expect(panel.getByRole('button', { name: '파일로 저장' })).toBeFocused()
  await looked(panel, 'first')
  const end = ended(a)
  await panel.keyboard.press('Enter')
  await expect(panel.getByRole('heading', { name: '저장했습니다' })).toBeVisible()
  await looked(panel, 'saved')
  expect(mains()).toEqual([])
  await end
  app = null
  expect(saved()).toEqual([expect.stringMatching(/^capture_\d{8}_\d{6}\.png$/)])
  expect(readFileSync(join(dir, '.saved/pictures/DotMemo', saved()[0]!)).subarray(1, 4).toString()).toBe('PNG')
  await before(async (p) => {
    expect(await count(p)).toEqual(was)
    // 최근 작업에는 남는다
    expect((await p.evaluate(() => window.snotion.works.list())).map((w) => [w.tool, w.title, w.lost])).toEqual([['capture', saved()[0], false]])
  })
})
test('마지막으로 고른 것이 다음의 첫 단추가 되고, 첫 단추가 아니면 창을 둔다', async () => {
  await start(['--tool=capture'], { SNOTION_BACKGROUND: '1' })
  let panel = await shoot()
  await panel.getByRole('button', { name: '복사', exact: true }).click()
  await expect(panel.getByText('복사했습니다.')).toBeVisible()
  await panel.getByRole('button', { name: '파일로 저장' }).click()
  await expect(panel.getByRole('heading', { name: '저장했습니다' })).toBeVisible()
  await panel.getByRole('button', { name: '폴더에서 보기' }).click()
  await tool('capture/panel', 0)
  expect(await os('shown')).toEqual([join(dir, '.saved/pictures/DotMemo', saved()[0]!)])

  await again(['--tool=capture'])
  panel = await shoot()
  await expect(panel.getByRole('button', { name: '파일로 저장' })).toBeFocused()
  await panel.getByRole('button', { name: '복사', exact: true }).click()
  await expect(panel.getByText('복사했습니다.')).toBeVisible()
  await leave(panel)
  await tool('capture/panel', 0)

  await again(['--tool=capture'])
  panel = await shoot()
  await expect(panel.getByRole('button', { name: '복사', exact: true })).toBeFocused()
  await looked(panel, 'copy-first')
  await panel.keyboard.press('Enter')
  await expect(panel.getByRole('heading', { name: '복사했습니다' })).toBeVisible()
  await tool('capture/panel', 0)
  // 기록에 붙이는 것도 된다. 이때 기록 창은 부르지 않는다
  await again(['--tool=capture'])
  panel = await shoot()
  await panel.getByRole('button', { name: '기록에 붙이기' }).click()
  await looked(panel, 'attach-menu')
  await panel.getByRole('menuitem', { name: '오늘 일지에' }).click()
  await expect(panel.getByRole('heading', { name: '붙였습니다' })).toBeVisible()
  expect(mains()).toEqual([])
  await panel.getByRole('button', { name: '기록 열기' }).click()
  await expect.poll(() => mains().length).toBe(1)
  // 기록 창을 처음 여는 것이지만, 보려던 기록을 시작 안내로 덮지 않는다
  await mains()[0]!.waitForFunction(() => (window as { __snotionReady?: boolean }).__snotionReady)
  await mains()[0]!.waitForTimeout(1500)
  await expect(mains()[0]!.getByRole('img', { name: /^capture_/ })).toBeVisible()
  // 안내는 다음에 기록 창을 열 때 보인다
  await app!.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes('index.html'))!.destroy())
  await again([])
  await expect.poll(() => mains().length).toBe(1)
  await expect(mains()[0]!.getByRole('dialog', { name: 'DotMemo 시작하기' })).toBeVisible()
})
test('앱 안에서 따로 켜면 창이 비켜나고, 저장한 것을 최근 작업에서 다시 연다', async () => {
  const s = await launchApp(dir)
  app = s.app
  const { page } = s
  await page.waitForFunction(() => (window as { __snotionReady?: boolean }).__snotionReady)
  const works = (): Promise<{ id: string; title: string; path: string | null; lost: boolean }[]> => page.evaluate(() => window.snotion.works.list())
  expect(await works()).toEqual([])
  await page.evaluate(() => {
    const w = window as unknown as { told: number }
    w.told = 0
    window.snotion.on('works:changed', () => { w.told++ })
    void window.snotion.capture.start('palette', 'alone')
  })
  // 앱 창이 찍을 것을 가리지 않게 숨는다
  await palette()
  expect(await visible('index.html')).toBe(false)
  const panel = await shoot()
  await expect.poll(() => visible('index.html')).toBe(true)
  await expect(panel.getByRole('button', { name: '파일로 저장' })).toBeFocused()
  await panel.keyboard.press('Enter')
  await tool('capture/panel', 0)
  const file = join(dir, '.saved/pictures/DotMemo', saved()[0]!)
  expect(await works()).toMatchObject([{ title: saved()[0], path: file, lost: false }])
  expect(await page.evaluate(() => (window as unknown as { told: number }).told)).toBeGreaterThan(0)
  const { id } = (await works())[0]!
  expect(await page.evaluate((x) => window.snotion.works.picture(x), id)).toMatch(/^data:image\/png/)
  await page.evaluate((x) => window.snotion.works.open(x), id)
  // 그림을 고치는 도구가 있으면 거기서 연다
  const [editor] = await tool('paint/editor')
  await expect(editor!.getByRole('tab', { name: saved()[0]! })).toBeVisible()
  expect(await os('opened')).toEqual([])
  await editor!.evaluate(() => void window.snotion.paint.close()).catch(() => {})
  await tool('paint/editor', 0)
  // 파일을 지우면 그렇다고 알리고, 목록에서 뺄 수 있다
  rmSync(join(dir, '.saved'), { recursive: true })
  expect(await works()).toMatchObject([{ lost: true }])
  await page.evaluate((x) => window.snotion.works.forget(x), id)
  expect(await works()).toEqual([])
  // 저장할 폴더를 바꾸면 거기에 저장한다
  const other = join(dir, '고른 폴더')
  await app.evaluate(({ dialog }, d) => { dialog.showOpenDialog = (async () => ({ canceled: false, filePaths: [d] })) as typeof dialog.showOpenDialog }, other)
  await (await app.browserWindow(page)).evaluate((w) => w.webContents.send('snotion:event', 'command', { id: 'settings' }))
  const d = page.getByRole('dialog', { name: '설정' })
  await d.getByRole('navigation', { name: '설정 분류' }).getByRole('button', { name: '도구', exact: true }).click()
  await expect(d.getByText('화면 캡처 저장 폴더')).toBeVisible()
  await expect(d.getByText(join('.saved', 'pictures', 'DotMemo'))).toHaveCount(2)
  await looked(page, 'settings')
  // 도구마다 하나씩 있다. 첫째가 화면 캡처다
  await d.getByRole('button', { name: '폴더 고르기…' }).first().click()
  await expect(d.getByText(other)).toBeVisible()
  await page.keyboard.press('Escape')
  await again(['--tool=capture'])
  const next = await shoot()
  await next.keyboard.press('Enter')
  await tool('capture/panel', 0)
  expect(readdirSync(other)).toHaveLength(1)
  expect(s.errors).toEqual([])
})
test('‘도구’ 화면에서 켜고, 최근 작업에서 다시 열고 뺀다', async () => {
  const s = await launchApp(dir)
  app = s.app
  const { page } = s
  await page.waitForFunction(() => (window as { __snotionReady?: boolean }).__snotionReady)
  const side = page.getByRole('navigation', { name: '사이드바' })
  await side.getByRole('button', { name: '도구', exact: true }).click()
  const works = page.getByRole('region', { name: '최근 작업' })
  await expect(works.getByText('최근 작업이 없습니다')).toBeVisible()
  await expect(page.getByText('찍고, 고치고, 기록에 남깁니다')).toBeVisible()
  await page.getByRole('main').getByRole('button', { name: '화면 캡처', exact: true }).click()
  await palette()
  expect(await visible('index.html')).toBe(false)
  const panel = await shoot()
  await expect.poll(() => visible('index.html')).toBe(true)
  await expect(panel.getByRole('button', { name: '파일로 저장' })).toBeFocused()
  await panel.keyboard.press('Enter')
  await tool('capture/panel', 0)
  const name = saved()[0]!
  await expect(works.getByRole('listitem')).toHaveCount(1)
  await expect(works.getByRole('listitem').locator('img').first()).toHaveAttribute('src', /^data:image\/png/)
  await looked(page, 'page')
  // 그림은 운영체제의 앱이 아니라 그림 편집에서 열린다
  await works.getByRole('button', { name, exact: true }).click()
  const [editor] = await tool('paint/editor')
  await expect.poll(() => editor!.evaluate(() => window.paintRig?.state.getState().files.map((x) => x.name))).toEqual([name])
  expect(await os('opened')).toEqual([])
  await editor!.evaluate(() => void window.snotion.paint.close())
  await tool('paint/editor', 0)
  // 저장한 폴더를 연다
  const folder = page.getByRole('button', { name: '그림 폴더 열기' })
  await expect(folder).toHaveAttribute('title', /설정의 ‘도구’에서 바꿉니다$/)
  await folder.click()
  await expect.poll(() => os('opened')).toEqual([join(dir, '.saved', 'pictures', 'DotMemo')])
  // 파일을 지우고 다시 오면 그렇다고 알리고, 목록에서 뺄 수 있다
  rmSync(join(dir, '.saved'), { recursive: true })
  await side.getByRole('button', { name: /^오늘/ }).click()
  await side.getByRole('button', { name: '도구', exact: true }).click()
  await expect(works.getByText('파일을 옮겼거나 지웠습니다')).toBeVisible()
  await works.getByRole('button', { name: /더 보기$/ }).click()
  await page.getByRole('menuitem', { name: '목록에서 빼기' }).click()
  await expect(works.getByText('최근 작업이 없습니다')).toBeVisible()
  expect(s.errors).toEqual([])
})
/** 쓰던 글이 있는 기록 창을 연다. 도구만 켠 뒤에도, 앱을 켠 뒤에도 쓴다 */
async function writing(p: Page, text: string): Promise<string> {
  await p.waitForFunction(() => (window as { __snotionReady?: boolean }).__snotionReady)
  const id = await p.evaluate(() => window.snotion.entries.create({ title: '쓰던 글', content: '' }).then((e) => e.id))
  await app!.evaluate(({ BrowserWindow }, arg) => BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes('index.html'))!.webContents.send('snotion:event', 'command', { id: 'open_entry', arg }), id)
  await p.locator('[data-body] [contenteditable="true"]').click()
  await p.keyboard.type(text)
  return id
}
const textOf = async (id: string): Promise<string> => {
  let text = ''
  await before(async (p) => { text = await p.evaluate((x) => window.snotion.entries.get(x).then((e) => e!.content), id) })
  return text
}
const closeMain = (): Promise<void> => app!.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes('index.html'))!.close())

test('도구만 켰다가 기록 창을 열어 쓰면, 도구를 먼저 닫아도 앱과 쓰던 글이 남는다', async () => {
  await before(quitsWhenClosed)
  const a = await start(['--tool=capture'])
  const panel = await shoot()
  await again([])
  await expect.poll(() => mains().length).toBe(1)
  const main = mains()[0]!
  const id = await writing(main, '도구를 닫기 전에 쓴 글')
  await panel.getByRole('button', { name: '버리기' }).click().catch(() => {})
  await tool('capture/panel', 0)
  await main.keyboard.type(' 닫은 뒤에 쓴 글')
  await main.waitForTimeout(500)
  expect(a.process().exitCode).toBeNull()
  // 저장을 기다리지 않고 바로 닫는다
  await main.keyboard.type(' 끝')
  const end = ended(a)
  await closeMain()
  await end
  app = null
  expect(await textOf(id)).toContain('도구를 닫기 전에 쓴 글 닫은 뒤에 쓴 글 끝')
})
test('끝내는 도중에 도구를 불러도 쓰던 글이 저장되고, 부른 도구로 앱을 다시 켠다', async () => {
  const s = await launchApp(dir)
  app = s.app
  const id = await writing(s.page, '끝내기 직전에 쓴 글')
  // 저장이 조금 걸리는 사이에 둘째가 온다
  await s.page.evaluate(() => {
    const w = window as unknown as { __snotionFlush: () => Promise<void> }
    const real = w.__snotionFlush
    w.__snotionFlush = async () => { await new Promise((r) => setTimeout(r, 2500)); await real() }
  })
  const log = join(dir, 'relaunch.json')
  await app.evaluate(({ app: x }, file) => {
    const { writeFileSync } = process.getBuiltinModule('node:fs')
    x.on('will-quit', () => writeFileSync(file, JSON.stringify((globalThis as unknown as { __snotionOs: FakeOs }).__snotionOs.relaunchArgs)))
    setTimeout(() => x.quit(), 0)
  }, log)
  const end = ended(app)
  expect(await again(['--tool=capture'])).toBe(0)
  expect(seen('capture/')).toEqual([])
  await end
  app = null
  expect(JSON.parse(readFileSync(log, 'utf8'))).toEqual(['--tool=capture'])
  expect(await textOf(id)).toContain('끝내기 직전에 쓴 글')
})
test('저장하지 못했으면 묻고, 돌아가면 기록과 도구가 모두 남는다', async () => {
  await before(quitsWhenClosed)
  const a = await start(['--tool=capture'], { SNOTION_E2E_ASK: '1' })
  const panel = await shoot()
  await again([])
  await expect.poll(() => mains().length).toBe(1)
  const main = mains()[0]!
  const id = await writing(main, '저장하지 못할 뻔한 글')
  await a.evaluate(({ dialog }) => {
    const g = globalThis as unknown as { asked: string[] }
    g.asked = []
    dialog.showMessageBox = (async (...x: unknown[]) => { g.asked.push((x.at(-1) as { detail: string }).detail); return { response: 0, checkboxChecked: false } }) as unknown as typeof dialog.showMessageBox
  })
  await main.evaluate(() => {
    const w = window as unknown as { __snotionFlush: () => Promise<void>; real: () => Promise<void> }
    w.real = w.__snotionFlush
    w.__snotionFlush = () => Promise.reject(new Error('디스크가 가득 찼습니다'))
  })
  const asked = (): Promise<string[]> => a.evaluate(() => (globalThis as unknown as { asked: string[] }).asked)
  // 기록 창만 닫을 때와 앱을 끝낼 때
  await closeMain()
  await expect.poll(async () => (await asked()).length).toBe(1)
  await a.evaluate(({ app: x }) => void setTimeout(() => x.quit(), 0))
  await expect.poll(async () => (await asked()).length).toBe(2)
  expect((await asked()).every((x) => x.includes('디스크가 가득 찼습니다'))).toBe(true)
  expect(await visible('index.html')).toBe(true)
  await expect(panel.getByRole('button', { name: '파일로 저장' })).toBeEnabled()
  // 다시 저장할 수 있게 되면 끝난다. 찍은 것도 저장해 두어야 묻지 않는다
  await panel.getByRole('button', { name: '파일로 저장' }).click()
  await tool('capture/panel', 0)
  await main.evaluate(() => { const w = window as unknown as { __snotionFlush: unknown; real: unknown }; w.__snotionFlush = w.real })
  const end = ended(a)
  await a.evaluate(({ app: x }) => void setTimeout(() => x.quit(), 0))
  await end
  app = null
  expect(await textOf(id)).toContain('저장하지 못할 뻔한 글')
})
/** 파일을 쓰는 데 시간이 걸리게 한다 */
const slowDisk = (ms: number): Promise<void> => app!.evaluate((_, wait) => {
  const fs = process.getBuiltinModule('node:fs/promises')
  const real = fs.writeFile
  fs.writeFile = (async (...x: Parameters<typeof real>) => { await new Promise((r) => setTimeout(r, wait)); return real(...x) }) as typeof real
  process.getBuiltinModule('node:module').syncBuiltinESMExports()
}, ms)
test('저장하는 동안 한 장을 더 찍어도 그 그림이 남는다', async () => {
  await start(['--tool=capture'], { SNOTION_BACKGROUND: '1' })
  const panel = await shoot()
  await slowDisk(6000)
  await panel.keyboard.press('Enter')
  await again(['--tool=capture'])
  await shoot()
  expect(saved()).toEqual([])
  await expect.poll(saved, { timeout: 10_000 }).toHaveLength(1)
  await expect(panel.getByText('파일로 저장했습니다.')).toBeVisible()
  await panel.waitForTimeout(3000)
  // 새로 찍은 것이 그대로 보이고, 이것도 저장된다
  await expect(panel.getByRole('button', { name: '파일로 저장' })).toBeEnabled()
  await panel.keyboard.press('Enter')
  await expect.poll(saved, { timeout: 10_000 }).toHaveLength(2)
})
test('단 주석이 있으면 창을 다른 길로 닫아도 묻고, 저장하지 않은 캡처가 있으면 끝내기 전에 묻는다', async () => {
  await before(quitsWhenClosed)
  const a = await start(['--tool=capture'], { SNOTION_E2E_ASK: '1' })
  const panel = await shoot()
  await a.evaluate(({ dialog }) => {
    const g = globalThis as unknown as { asked: string[] }
    g.asked = []
    dialog.showMessageBox = (async (...x: unknown[]) => { g.asked.push((x.at(-1) as { detail: string }).detail); return { response: 0, checkboxChecked: false } }) as unknown as typeof dialog.showMessageBox
  })
  await a.evaluate(({ app: x }) => void setTimeout(() => x.quit(), 0))
  await expect.poll(() => a.evaluate(() => (globalThis as unknown as { asked: string[] }).asked.join())).toContain('저장하지 않은 캡처가 1장')
  await expect(panel.getByRole('button', { name: '파일로 저장' })).toBeEnabled()
  // 주석을 단다
  await panel.getByRole('button', { name: '간단' }).click()
  const paper = panel.getByRole('application', { name: '주석을 다는 그림' })
  await expect(paper.locator('canvas').first()).toBeVisible()
  await panel.keyboard.press('b')
  await paper.press('Enter')
  await a.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes('capture/panel'))!.close())
  await expect(panel.getByRole('heading', { name: '캡처를 버릴까요?' })).toBeVisible()
  const end = ended(a)
  await panel.getByRole('button', { name: '버리기' }).last().click().catch(() => {})
  await end
  app = null
})
test('본문에 넣으려고 찍는 사이 기록 창을 닫으면, 그 기록의 끝에 붙이고 다시 연다', async () => {
  const s = await launchApp(dir)
  app = s.app
  const id = await writing(s.page, '그림을 기다리는 글')
  await quitsWhenClosed(s.page)
  await s.page.evaluate((x) => void window.snotion.capture.insert('region', x), id)
  await expect.poll(() => seen('capture/cover').length).toBe(2)
  const w = await palette()
  await w.mouse.move(60, 160)
  await w.mouse.down()
  await w.mouse.move(260, 300, { steps: 4 })
  await w.mouse.up().catch(() => {})
  const [panel] = await tool('capture/panel')
  await expect(panel!.getByRole('button', { name: '쓰던 자리에 넣기' })).toBeVisible()
  await closeMain()
  await expect.poll(() => mains().length).toBe(0)
  await panel!.getByRole('button', { name: '쓰던 자리에 넣기' }).click()
  await expect.poll(() => mains().length).toBe(1)
  await expect(mains()[0]!.getByRole('img', { name: /^capture_/ })).toBeVisible()
  expect(await mains()[0]!.evaluate((x) => window.snotion.entries.get(x).then((e) => e!.content), id)).toMatch(/그림을 기다리는 글[\s\S]*!\[/)
})
test('기록 창이 없어도 저절로 잠기고, 잠긴 동안 최근 작업을 주지 않는다', async () => {
  await before(async (p) => {
    await p.evaluate(async () => {
      await window.snotion.settings.setMany({ v5_lock_minutes: '5' })
      await window.snotion.lock.enable('시험-1234')
    })
  })
  const a = await start(['--tool=capture'], { SNOTION_BACKGROUND: '1' })
  await expect.poll(() => mains().length).toBe(1)
  const unlock = async (): Promise<void> => {
    const field = mains()[0]!.getByLabel('비밀번호').first()
    await field.fill('시험-1234')
    await field.press('Enter').catch(() => {})
  }
  // 잠금만 풀 창이 떠 있을 때 단축키와 Dock을 눌러도 기록 창으로 바뀌지 않는다
  await a.evaluate(({ app: x }) => {
    const { shortcuts } = (globalThis as unknown as { __snotionOs: FakeOs }).__snotionOs
    Object.entries(shortcuts).find(([k]) => k.endsWith('X'))![1]()
    x.emit('activate')
  })
  await unlock()
  const panel = await shoot()
  expect(mains()).toEqual([])
  await panel.keyboard.press('Enter')
  await tool('capture/panel', 0)
  // 창이 하나도 없을 때
  await a.evaluate(({ powerMonitor }) => void powerMonitor.emit('lock-screen'))
  await a.evaluate(() => new Promise((r) => setTimeout(r, 500)))
  await again([])
  await expect.poll(() => mains().length).toBe(1)
  await expect(mains()[0]!.getByLabel('비밀번호').first()).toBeVisible()
  expect(await mains()[0]!.evaluate(() => window.snotion.works.list().then(() => '', (e: Error) => e.message))).toContain('잠겨')
  await unlock()
  await expect.poll(() => mains()[0]!.evaluate(() => window.snotion.works.list().then((x) => x.length, () => -1))).toBe(1)
})
test('DB 점검을 해도 작은 창은 숨지 않는다', async () => {
  const s = await launchApp(dir)
  app = s.app
  await s.page.waitForFunction(() => (window as { __snotionReady?: boolean }).__snotionReady)
  await again(['--tool=capture'])
  await shoot()
  await s.page.evaluate(() => window.snotion.backup.runMaintenance())
  expect(await visible('capture/panel')).toBe(true)
})
