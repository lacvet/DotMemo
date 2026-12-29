/** 그림 편집을 기록 없이 따로 쓴다: 켜기, 파일로 저장하기, 원래 파일에 저장하기, 캡처에서 이어받기 */
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { _electron, type ElectronApplication, expect, type Page, test } from '@playwright/test'
import type { PaintState } from '../../src/renderer/src/features/tools/paint/store'
import { launchArgs, launchApp } from './launch'

let dir: string
let app: ElectronApplication | null
const shots = process.env['SNOTION_SHOTS']
test.beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'snotion-paint-alone-'))
  app = null
})
test.afterEach(async () => {
  await app?.close().catch(() => {})
  rmSync(dir, { recursive: true, force: true })
})
const env = (): Record<string, string> => ({ ...process.env, SNOTION_DATA_DIR: dir, SNOTION_E2E: '1', SNOTION_STILL: '1' }) as Record<string, string>
/** 첫 창을 기다리지 않고 켠다 */
async function start(args: string[]): Promise<ElectronApplication> {
  const a = await _electron.launch({ args: launchArgs(args), env: env() })
  app = a
  const quit = a.close.bind(a)
  a.close = async () => {
    const timer = setTimeout(() => a.process().kill('SIGKILL'), 3000)
    await quit().finally(() => clearTimeout(timer))
  }
  // 화면에 뜬 시험 창 위로 지나가는 실제 마우스가 끼어들지 않게 한다
  await a.evaluate(({ app: x, BrowserWindow }) => {
    for (const w of BrowserWindow.getAllWindows()) w.setIgnoreMouseEvents(true)
    x.on('browser-window-created', (_e, w) => w.setIgnoreMouseEvents(true))
  })
  return a
}
/** 켜져 있는 앱에 같은 앱을 하나 더 켠다. 둘째는 인자를 넘기고 스스로 끝난다 */
const again = (args: string[]): Promise<number | null> => new Promise((done, fail) => {
  const p = spawn(app!.process().spawnfile, launchArgs(args), { env: env(), stdio: 'ignore' })
  p.on('error', fail)
  p.on('exit', done)
})
const seen = (name: string): Page[] => app!.windows().filter((w) => w.url().includes(`#${name}`))
const mains = (): Page[] => app!.windows().filter((w) => /index\.html(#|$)/.test(w.url()))
const ended = (a: ElectronApplication): Promise<void> => new Promise((r) => { if (a.process().exitCode !== null) r(); else a.process().once('exit', () => r()) })
async function editor(): Promise<Page> {
  await expect.poll(() => seen('paint/editor').length, { timeout: 15_000 }).toBe(1)
  const [w] = seen('paint/editor')
  await w!.waitForFunction(() => window.paintRig?.state.getState().ready)
  return w!
}
const state = <T>(w: Page, pick: (x: PaintState) => T): Promise<T> => w.evaluate(`(${pick.toString()})(window.paintRig.state.getState())`) as Promise<T>
const opened = (w: Page, name: string): Promise<void> => expect.poll(() => state(w, (x) => x.files.map((f) => f.name))).toContain(name)
const look = async (w: Page, name: string): Promise<void> => { if (shots) await w.screenshot({ path: join(shots, `${name}.png`) }) }
const sha = (file: string): string => createHash('sha256').update(readFileSync(file)).digest('hex')
/** 시험에서 '그림' 폴더를 대신하는 자리 */
const saved = (): string[] => { const d = join(dir, '.saved', 'pictures', 'DotMemo'); return existsSync(d) ? readdirSync(d).toSorted() : [] }
const isSaved = (w: Page): Promise<void> => expect.poll(() => state(w, (x) => [x.saving, x.files.every((f) => !f.changed)])).toEqual([false, true])
const arrow = (w: Page): Promise<void> => w.evaluate(() => window.paintRig.paint.notes.add({ kind: 'arrow', x: 20, y: 20, w: 60, h: 40, ink: '#e5484d', size: 1 }, 1, '화살표', 'x').then(() => {}))
/** 앞서 앱을 켜 설정하고 끝낸다 */
async function before<T>(work: (p: Page) => Promise<T>): Promise<T> {
  const s = await launchApp(dir)
  await s.page.waitForFunction(() => (window as { __snotionReady?: boolean }).__snotionReady)
  const got = await work(s.page)
  await s.app.close()
  return got
}
const quitsWhenClosed = (p: Page): Promise<void> => p.evaluate(() => window.snotion.settings.set('minimize_to_tray', 'false'))
/** 기록과 첨부의 수 */
const counts = (p: Page): Promise<number[]> => p.evaluate(async () => [(await window.snotion.entries.list({})).length, (await window.snotion.attachments.listAll()).length])
/** 그림 파일을 하나 만들어 둔다. 앱의 화면에서 그린다 */
async function picture(name: string, type: 'image/png' | 'image/jpeg' = 'image/png'): Promise<string> {
  const bytes = await before(async (p) => {
    await quitsWhenClosed(p)
    return p.evaluate(async (t) => {
      const c = new OffscreenCanvas(320, 200)
      const g = c.getContext('2d')!
      g.fillStyle = '#ffffff'
      g.fillRect(0, 0, 320, 200)
      g.fillStyle = '#0090ff'
      g.fillRect(40, 40, 120, 80)
      return [...new Uint8Array(await (await c.convertToBlob({ type: t })).arrayBuffer())]
    }, type)
  })
  const at = join(dir, '보낸 파일')
  mkdirSync(at, { recursive: true })
  writeFileSync(join(at, name), Buffer.from(bytes))
  return join(at, name)
}

test('기록 창 없이 켜서 그리고 파일로 저장한다. 닫으면 앱도 끝나고 기록은 그대로다', async () => {
  const was = await before(async (p) => {
    await quitsWhenClosed(p)
    return counts(p)
  })
  const a = await start(['--tool=paint'])
  const w = await editor()
  expect(mains()).toEqual([])
  await expect(w.getByRole('button', { name: '파일로 저장', exact: true })).toBeDisabled()
  await look(w, 'alone-start')
  await w.evaluate(() => window.paintRig.paint.files.create('새 그림', 300, 200, '#ffffff').then(() => {}))
  await arrow(w)
  await expect(w.getByRole('button', { name: '파일로 저장', exact: true })).toBeEnabled()
  await w.keyboard.press('Control+s')
  await expect.poll(saved).toHaveLength(1)
  await isSaved(w)
  // 다 쓸 때까지는 .part로 끝나는 임시 이름이다
  await expect.poll(() => saved()[0]).toMatch(/^그림_\d{8}_\d{6}\.png$/)
  await expect(w.getByText('으로 저장했습니다.', { exact: false })).toBeVisible()
  await look(w, 'alone-saved')
  // 고치지 않고 또 누르면 같은 그림을 쌓지 않는다. 고치면 앞의 파일을 두고 새로 쓴다
  await w.keyboard.press('Control+s')
  await expect(w.getByText('저장한 뒤로 고친 것이 없습니다.', { exact: false })).toBeVisible()
  expect(saved()).toHaveLength(1)
  await arrow(w)
  await w.keyboard.press('Control+s')
  await expect.poll(saved).toHaveLength(2)
  await isSaved(w)
  expect(mains()).toEqual([])
  const end = ended(a)
  await w.keyboard.press('Control+w')
  await w.evaluate(() => void window.snotion.paint.close()).catch(() => {})
  await end
  app = null
  expect(await before(counts)).toEqual(was)
})

test('파일과 함께 켜면 그 파일을 연다. 저장하면 새 파일이고, 원래 파일은 골랐을 때만 묻고 바꾼다', async () => {
  const file = await picture('사진.png')
  const was = sha(file)
  await start(['--tool=paint', file])
  const w = await editor()
  await opened(w, '사진.png')
  expect(await state(w, (x) => [x.doc!.w, x.doc!.h, x.files[0]!.changed])).toEqual([320, 200, false])
  await arrow(w)
  await w.getByRole('button', { name: '파일로 저장', exact: true }).click()
  await expect.poll(saved).toEqual(['사진_편집.png'])
  await isSaved(w)
  expect(sha(file)).toBe(was)

  await arrow(w)
  const menu = (name: string): Promise<void> => w.getByRole('button', { name: '다른 저장 방법' }).click().then(() => w.getByRole('menuitem', { name }).click())
  await w.getByRole('button', { name: '다른 저장 방법' }).click()
  await look(w, 'alone-menu')
  await w.keyboard.press('Escape')
  await menu('원래 파일에 저장…')
  const ask = w.getByRole('alertdialog').or(w.getByRole('dialog')).filter({ hasText: '‘사진.png’을 바꿀까요?' })
  await expect(ask).toBeVisible()
  await look(w, 'alone-over')
  await ask.getByRole('button', { name: '취소' }).click()
  await expect.poll(() => state(w, (x) => x.saving)).toBe(false)
  expect(sha(file)).toBe(was)
  await menu('원래 파일에 저장…')
  await ask.getByRole('button', { name: '파일 바꾸기' }).click()
  await isSaved(w)
  const now = sha(file)
  expect(now).not.toBe(was)
  // 한 번 확인했으면 다시 묻지 않는다
  await arrow(w)
  await menu('원래 파일에 저장…')
  await isSaved(w)
  expect(sha(file)).not.toBe(now)
  // 그사이 다른 프로그램이 바꿨으면 덮어쓰지 않는다
  writeFileSync(file, Buffer.concat([readFileSync(file), Buffer.from('x')]))
  const theirs = sha(file)
  await arrow(w)
  await menu('원래 파일에 저장…')
  await expect(w.getByText('그사이 다른 프로그램이 파일을 바꿨습니다.', { exact: false })).toBeVisible()
  expect(sha(file)).toBe(theirs)
  expect(await state(w, (x) => x.files[0]!.changed)).toBe(true)
  expect(readdirSync(join(dir, '보낸 파일'))).toEqual(['사진.png'])
})

test('켜져 있을 때 파일을 또 열면 같은 창에 나란히 열린다. 열지 못한 것은 까닭을 알린다', async () => {
  const file = await picture('첫째.png')
  const other = join(dir, '보낸 파일', '둘째.jpg')
  const broken = join(dir, '보낸 파일', '깨진 것.png')
  await start(['--tool=paint', file])
  const w = await editor()
  await opened(w, '첫째.png')
  writeFileSync(other, readFileSync(file))
  writeFileSync(broken, '그림이 아니다')
  expect(await again(['--tool=paint', other, broken])).toBe(0)
  await opened(w, '둘째.jpg')
  await expect(w.getByText('깨진 것.png', { exact: false }).first()).toBeVisible()
  expect(await state(w, (x) => x.files.map((f) => f.name))).toEqual(['첫째.png', '둘째.jpg'])
  expect(seen('paint/editor')).toHaveLength(1)
  expect(mains()).toEqual([])
})

test('그림 편집만 따로 켜도 7일이 지난 이어 하기 파일을 치운다', async () => {
  await before(quitsWhenClosed)
  await start(['--tool=paint'])
  let w = await editor()
  await w.evaluate(() => window.paintRig.paint.files.create('가리기 전 그림', 300, 200, '#ffffff').then(() => {}))
  await arrow(w)
  const drafts = join(dir, 'PictureDrafts')
  const left = (): string[] => (existsSync(drafts) ? readdirSync(drafts).toSorted() : [])
  // 작은 그림까지 적힌 뒤에 갑자기 꺼진다
  await expect.poll(() => left().length, { timeout: 15_000 }).toBe(2)
  const dead = ended(app!)
  app!.process().kill('SIGKILL')
  await dead
  const [name] = left()
  const days = (n: number): void => utimesSync(join(drafts, name!), new Date(Date.now() - n * 86_400_000), new Date(Date.now() - n * 86_400_000))
  days(6)
  await start(['--tool=paint'])
  w = await editor()
  await expect(w.getByText('저장하지 않은 그림이 있습니다')).toBeVisible()
  expect(left()).toHaveLength(2)
  const end = ended(app!)
  await w.evaluate(() => void window.snotion.paint.close()).catch(() => {})
  await end
  days(8)
  await start(['--tool=paint'])
  w = await editor()
  await expect.poll(left).toEqual([])
  await expect(w.getByText('저장하지 않은 그림이 있습니다')).toHaveCount(0)
  expect(mains()).toEqual([])
})

test('잠겨 있으면 비밀번호를 넣은 뒤에 받은 파일이 열린다', async () => {
  const file = await picture('사진.png')
  await before((p) => p.evaluate(() => window.snotion.lock.enable('시험-1234').then(() => {})))
  await start(['--tool=paint', file])
  await expect.poll(() => mains().length).toBe(1)
  expect(seen('paint/')).toEqual([])
  const field = mains()[0]!.getByLabel('비밀번호').first()
  await field.fill('시험-1234')
  await field.press('Enter').catch(() => {})
  await opened(await editor(), '사진.png')
})

test('기록 창이 죽어도 그리던 그림은 남고 저장된다', async () => {
  const s = await launchApp(dir)
  app = s.app
  await s.page.waitForFunction(() => (window as { __snotionReady?: boolean }).__snotionReady)
  await s.page.evaluate(() => window.snotion.paint.start('alone'))
  const w = await editor()
  await w.evaluate(() => window.paintRig.paint.files.create('새 그림', 300, 200, '#ffffff').then(() => {}))
  await arrow(w)
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((x) => /index\.html(#|$)/.test(x.webContents.getURL()))!.webContents.forcefullyCrashRenderer())
  await w.waitForTimeout(500)
  await arrow(w)
  await w.keyboard.press('Control+s')
  await expect.poll(saved).toHaveLength(1)
})

test('비치는 곳이 있는 JPEG는 PNG로 저장하고, 형식과 품질을 골라 다른 이름으로 저장한다', async () => {
  const file = await picture('사진.jpg', 'image/jpeg')
  await start(['--tool=paint', file])
  const w = await editor()
  await opened(w, '사진.jpg')
  await w.evaluate(async () => {
    const { paint } = window.paintRig
    await paint.select.shape({ type: 'rect', x: 0, y: 0, w: 50, h: 50 }, 'replace', '고르기', 'x')
    await paint.select.erase()
    await paint.select.none()
  })
  await w.keyboard.press('Control+s')
  await expect.poll(saved).toEqual(['사진_편집.png'])
  await isSaved(w)
  const to = join(dir, '작게.webp')
  await app!.evaluate(({ dialog }, filePath) => { dialog.showSaveDialog = (async () => ({ canceled: false, filePath })) as typeof dialog.showSaveDialog }, to)
  await arrow(w)
  await w.keyboard.press('Control+Shift+s')
  const ask = w.getByRole('dialog', { name: '다른 이름으로 저장' })
  await ask.getByRole('radio', { name: 'WebP' }).or(ask.getByRole('button', { name: 'WebP' })).first().click()
  await expect(ask.getByText(/약 [\d.]+ ?[KM]?B/)).toBeVisible()
  await look(w, 'alone-export')
  await ask.getByRole('button', { name: '저장할 곳 고르기' }).click()
  await isSaved(w)
  expect(readFileSync(to).toString('latin1', 8, 12)).toBe('WEBP')
})

async function shoot(): Promise<Page> {
  await expect.poll(() => seen('capture/cover').length, { timeout: 15_000 }).toBe(2)
  for (const c of seen('capture/cover')) await c.waitForFunction(() => document.querySelector('canvas')?.width)
  let cover: Page | null = null
  for (const c of seen('capture/cover')) if (await c.getByRole('toolbar', { name: '화면 캡처' }).count()) cover = c
  await cover!.mouse.move(60, 160)
  await cover!.mouse.down()
  await cover!.mouse.move(260, 300, { steps: 4 })
  await cover!.mouse.up().catch(() => {})
  await expect.poll(() => seen('capture/panel').length, { timeout: 15_000 }).toBe(1)
  const [panel] = seen('capture/panel')
  await expect(panel!.getByRole('button', { name: '전문가' })).toBeVisible()
  return panel!
}
test('찍은 그림을 그림 편집으로 넘겨 고치고 파일로 저장한다', async () => {
  await before(quitsWhenClosed)
  await start(['--tool=capture'])
  const panel = await shoot()
  await look(panel, 'capture-to-paint')
  await panel.getByRole('button', { name: '전문가' }).click()
  const w = await editor()
  await expect.poll(() => state(w, (x) => x.doc?.w ?? 0)).toBeGreaterThan(100)
  await expect.poll(() => seen('capture/panel').length).toBe(0)
  // 아직 어디에도 없는 그림이라 고치지 않아도 저장하지 않은 것이다
  expect(await state(w, (x) => x.files[0]!.changed)).toBe(true)
  await arrow(w)
  await w.keyboard.press('Control+s')
  await expect.poll(saved).toHaveLength(1)
  // 다 쓸 때까지는 .part로 끝나는 임시 이름이다
  await expect.poll(() => saved()[0]).toMatch(/^그림_\d{8}_\d{6}\.png$/)
  expect(mains()).toEqual([])
})
test("'도구' 화면에서 찍어 저장하면 최근 작업에 보이고, 누르면 그림 편집이 연다", async () => {
  const s = await launchApp(dir)
  app = s.app
  const { page } = s
  await page.waitForFunction(() => (window as { __snotionReady?: boolean }).__snotionReady)
  await page.getByRole('navigation', { name: '사이드바' }).getByRole('button', { name: '도구', exact: true }).click()
  await expect(page.getByText('최근 작업이 없습니다')).toBeVisible()
  await page.getByRole('main').getByRole('button', { name: '화면 캡처', exact: true }).click()
  await (await shoot()).getByRole('button', { name: '파일로 저장' }).click()
  // 쓰는 동안에는 점으로 시작하는 임시 이름이다. 마지막 이름이 될 때까지 기다린다
  await expect.poll(saved).toEqual([expect.stringMatching(/^capture_/)])
  const [name] = saved()
  const card = page.getByRole('region', { name: '최근 작업' }).getByRole('listitem').filter({ hasText: name!.slice(0, 16) })
  await expect(card.locator('img').first()).toHaveAttribute('src', /^data:image\/png/)
  await card.getByRole('button', { name: /^capture_/ }).first().click()
  const w = await editor()
  await opened(w, name!)
  // 연 것만으로는 저장할 것이 없다
  expect(await state(w, (x) => x.files[0]!.changed)).toBe(false)
  await page.getByRole('button', { name: /더 보기$/ }).last().click()
  await page.getByRole('menuitem', { name: '목록에서 빼기' }).click()
  await expect(page.getByText('최근 작업이 없습니다')).toBeVisible()
  expect(saved()).toEqual([name])
  expect(s.errors).toEqual([])
})
test("본문의 '/' 메뉴로 찍은 그림을 고치면 쓰던 자리에 들어간다. 그만두면 본문은 그대로다", async () => {
  const s = await launchApp(dir)
  app = s.app
  const { page } = s
  await page.waitForFunction(() => (window as { __snotionReady?: boolean }).__snotionReady)
  const id = await page.evaluate(() => window.snotion.entries.create({ title: '점검 기록', content: '글' }).then((e) => e.id))
  const insert = (): Promise<unknown> => page.evaluate((e) => {
    const g = window as { got?: unknown }
    g.got = 'waiting'
    void window.snotion.capture.insert('palette', e).then((a) => { g.got = a && a.ref })
  }, id)
  const got = (): Promise<unknown> => page.evaluate(() => (window as { got?: unknown }).got)
  await insert()
  await (await shoot()).getByRole('button', { name: '전문가' }).click()
  let w = await editor()
  await expect.poll(() => state(w, (x) => x.doc !== null)).toBe(true)
  await arrow(w)
  expect(await got()).toBe('waiting')
  await look(w, 'capture-here')
  await w.getByRole('button', { name: '쓰던 자리에 넣기', exact: true }).click()
  await expect.poll(got).toMatch(/그림_\d{8}_\d{6}\.png$/)
  await isSaved(w)
  // 넣은 뒤에는 그 기록의 그림이다
  await expect(w.getByRole('button', { name: '기록의 그림 바꾸기', exact: true })).toBeVisible()
  await insert()
  await (await shoot()).getByRole('button', { name: '전문가' }).click()
  w = await editor()
  await expect.poll(() => state(w, (x) => x.files.length)).toBe(2)
  await w.keyboard.press('Control+w')
  await w.getByRole('dialog').getByRole('button', { name: '버리고 닫기' }).click()
  await expect.poll(got).toBeNull()
  expect(await page.evaluate((e) => window.snotion.attachments.listAll().then((x) => x.filter((a) => a.entryId === e).length), id)).toBe(1)
})
test('고치는 사이에 본문의 창을 닫아도, 넣으면 그 기록의 끝에 들어가고 기록이 열린다', async () => {
  const s = await launchApp(dir)
  app = s.app
  const { page } = s
  await page.waitForFunction(() => (window as { __snotionReady?: boolean }).__snotionReady)
  await quitsWhenClosed(page)
  const id = await page.evaluate(() => window.snotion.entries.create({ title: '점검 기록', content: '글' }).then((e) => e.id))
  await page.evaluate((e) => void window.snotion.capture.insert('palette', e), id)
  await (await shoot()).getByRole('button', { name: '전문가' }).click()
  const w = await editor()
  await expect.poll(() => state(w, (x) => x.doc !== null)).toBe(true)
  await app.evaluate(({ BrowserWindow }) => { for (const x of BrowserWindow.getAllWindows()) if (/index\.html/.test(x.webContents.getURL())) x.destroy() })
  await expect.poll(mains).toEqual([])
  await arrow(w)
  await w.getByRole('button', { name: '쓰던 자리에 넣기', exact: true }).click()
  await isSaved(w)
  await expect.poll(() => mains().length, { timeout: 15_000 }).toBe(1)
  const [again] = mains()
  await again!.waitForFunction(() => (window as { __snotionReady?: boolean }).__snotionReady)
  const { content, files } = await again!.evaluate(async (e) => ({
    content: (await window.snotion.entries.get(e))!.content, files: (await window.snotion.attachments.listAll()).filter((a) => a.entryId === e).length
  }), id)
  expect(content).toMatch(/^글\n+!\[그림_\d{8}_\d{6}\]\(.+\.png\)\s*$/)
  expect(files).toBe(1)
  await expect(again!.getByRole('tab', { name: '점검 기록' })).toBeVisible()
})
test("본문의 '/' 메뉴로 찍어 고치는 사이에 다른 기록을 열어도, 넣으면 원래 기록의 끝에 들어간다", async () => {
  const s = await launchApp(dir)
  app = s.app
  const { page } = s
  await page.waitForFunction(() => (window as { __snotionReady?: boolean }).__snotionReady)
  const [id, other] = await page.evaluate(() => Promise.all(['점검 기록', '다른 기록'].map((title) => window.snotion.entries.create({ title, content: '글' }).then((e) => e.id))))
  const go = (arg: string): Promise<void> => app!.evaluate(({ BrowserWindow }, e) => {
    BrowserWindow.getAllWindows().find((x) => /index\.html/.test(x.webContents.getURL()))!.webContents.send('snotion:event', 'command', { id: 'open_entry', arg: e })
  }, arg)
  const read = (e: string): Promise<string> => page.evaluate((x) => window.snotion.entries.get(x).then((y) => y!.content), e)
  await go(id!)
  const body = page.locator('[data-body] .prose')
  await body.locator('p').first().click()
  await page.keyboard.press('End')
  await page.keyboard.press('Enter')
  await page.keyboard.type('/화면')
  await expect(page.getByRole('option', { name: '화면 캡처' }).first()).toBeVisible()
  await page.keyboard.press('Enter')
  await (await shoot()).getByRole('button', { name: '전문가' }).click()
  const w = await editor()
  await expect.poll(() => state(w, (x) => x.doc !== null)).toBe(true)
  await go(other!)
  await expect(page.getByRole('tab', { name: '다른 기록', selected: true })).toBeVisible()
  await arrow(w)
  await w.getByRole('button', { name: '쓰던 자리에 넣기', exact: true }).click()
  await isSaved(w)
  await expect.poll(() => read(id!)).toMatch(/^글\n+!\[그림_\d{8}_\d{6}\]\(.+\.png\)\s*$/)
  expect(await read(other!)).toBe('글')
})
test('전에 저장한 그림이 첫 화면에 보이고, 누르면 열린다. 화면은 그 파일의 자리를 모른다', async () => {
  await before(quitsWhenClosed)
  const a = await start(['--tool=paint'])
  let w = await editor()
  await w.evaluate(() => window.paintRig.paint.files.create('새 그림', 300, 200, '#30a46c').then(() => {}))
  await w.getByRole('button', { name: '파일로 저장', exact: true }).click()
  await expect.poll(saved).toHaveLength(1)
  await isSaved(w)
  const end = ended(a)
  await w.evaluate(() => void window.snotion.paint.close()).catch(() => {})
  await end
  await start(['--tool=paint'])
  w = await editor()
  const [name] = saved()
  const recent = w.getByRole('region', { name: '최근 그림' })
  await expect(recent.getByRole('listitem')).toHaveCount(1)
  await look(w, 'alone-recent')
  expect(JSON.stringify(await w.evaluate(() => window.snotion.paint.recents()))).not.toContain('DotMemo')
  await recent.getByRole('button', { name: name! }).click()
  await opened(w, name!)
  expect(await state(w, (x) => [x.doc!.w, x.doc!.h])).toEqual([300, 200])
  // 지운 파일은 보이지 않는다
  rmSync(join(dir, '.saved', 'pictures', 'DotMemo', name!))
  expect(await w.evaluate(() => window.snotion.paint.recents())).toEqual([])
})
