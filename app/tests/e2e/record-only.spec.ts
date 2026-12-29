/** 기록 창 없이 녹화만 켜고 끝낸다. 화면은 앱이 만든 대역을 찍고 소리는 내지 않는다 */
import { type ChildProcess, spawn } from 'node:child_process'
import { existsSync, mkdtempSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { _electron, type ElectronApplication, expect, type Page, test } from '@playwright/test'
import type { FakeOs } from '../../src/main/platform/os'
import { launchArgs, launchApp } from './launch'
import { ARGS, live, stand, wait } from './record-rig'

let dir: string
let app: ElectronApplication | null
const others: ChildProcess[] = []
test.beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'snotion-record-only-'))
  app = null
})
test.afterEach(async () => {
  await app?.close().catch(() => {})
  // 실패한 시험에서는 둘째 앱이 끝나지 않고 남을 수 있다
  for (const p of others.splice(0)) p.kill()
  rmSync(dir, { recursive: true, force: true })
})
const env = (extra: Record<string, string> = {}): Record<string, string> => ({ ...process.env, SNOTION_DATA_DIR: dir, SNOTION_E2E: '1', ...extra }) as Record<string, string>
async function start(args: string[], extra: Record<string, string> = {}): Promise<ElectronApplication> {
  app = await _electron.launch({ args: launchArgs([...ARGS, ...args]), env: env(extra) })
  await app.evaluate(({ app: a, BrowserWindow }) => {
    for (const w of BrowserWindow.getAllWindows()) w.setIgnoreMouseEvents(true)
    a.on('browser-window-created', (_e, w) => w.setIgnoreMouseEvents(true))
  })
  return app
}
/** 켜져 있는 앱에 같은 앱을 하나 더 켠다. 둘째는 인자를 넘기고 스스로 끝난다 */
const again = (args: string[]): Promise<number | null> => new Promise((done, fail) => {
  const p = spawn(app!.process().spawnfile, launchArgs([...ARGS, ...args]), { env: env(), stdio: 'ignore' })
  others.push(p)
  p.on('error', fail)
  p.on('exit', done)
})
const mains = (): Page[] => app!.windows().filter((w) => /index\.html(#|$)/.test(w.url()))
const bars = (): Page[] => app!.windows().filter((w) => w.url().includes('#record/bar'))
async function bar(n = 1): Promise<Page> {
  await expect.poll(() => bars().length, { timeout: 15_000 }).toBe(n)
  if (n) await bars()[0]!.waitForLoadState('domcontentloaded')
  return bars()[0]!
}
const ended = (a: ElectronApplication): Promise<void> => new Promise((r) => { if (a.process().exitCode !== null) r(); else a.process().once('exit', () => r()) })
const leave = (w: Page): Promise<void> => w.keyboard.press('Escape').catch(() => {})
/** 앞서 앱을 켜 설정하고 끝낸다 */
async function before(work: (p: Page) => Promise<void> = async () => {}): Promise<void> {
  const s = await launchApp(dir)
  await s.page.waitForFunction(() => (window as { __snotionReady?: boolean }).__snotionReady)
  await s.page.evaluate(async () => {
    await window.snotion.settings.set('minimize_to_tray', 'false')
    await window.snotion.settings.set('v5_tool_record_plan', JSON.stringify({ what: 'screen', wait: false }))
  })
  await work(s.page)
  await s.app.close()
}
const media = (): string[] => (existsSync(join(dir, 'media')) ? readdirSync(join(dir, 'media')).sort() : [])
const saved = (): string[] => {
  const at = join(dir, '.saved', 'videos', 'DotMemo')
  return existsSync(at) ? readdirSync(at) : []
}
const counts = (p: Page): Promise<unknown> => p.evaluate(async () => [(await window.snotion.entries.list({})).length, (await window.snotion.works.list()).length])
async function shoot(ms = 900): Promise<Page> {
  const w = await bar()
  await expect(w.getByRole('toolbar')).toBeVisible()
  await stand(app!)
  await w.keyboard.press('KeyR')
  await live(w)
  await wait(ms)
  return w
}

test('녹화만 켜서 찍고 파일로 저장하고 닫으면 앱도 끝난다. 기록은 그대로다', async () => {
  let was: unknown
  await before(async (p) => { was = await counts(p) })
  const a = await start(['--tool=record'])
  const w = await shoot()
  await w.keyboard.press('KeyR')
  const save = w.getByRole('button', { name: '파일로 저장' })
  await expect(save).toBeEnabled({ timeout: 10_000 })
  await expect(save).toBeFocused()
  await w.keyboard.press('Enter')
  await expect(w.getByRole('heading', { name: '파일로 저장했습니다' })).toBeVisible()
  expect(mains()).toEqual([])
  expect(saved()).toEqual(media())
  expect(saved()).toHaveLength(1)
  const end = ended(a)
  await leave(w)
  await end
  app = null
  await before(async (p) => {
    expect(await counts(p)).toEqual([(was as number[])[0], 1])
  })
})
test('켜져 있을 때 다시 부르면 막대만 뜨고, 찍는 중에 또 부르면 녹화를 끝낸다', async () => {
  await before()
  const s = await launchApp(dir, ARGS)
  app = s.app
  await s.page.waitForFunction(() => (window as { __snotionReady?: boolean }).__snotionReady)
  const visible = (): Promise<boolean> => app!.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().some((w) => w.webContents.getURL().includes('index.html') && w.isVisible()))
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.hide())
  expect(await again(['--tool=record'])).toBe(0)
  const w = await shoot()
  expect(await again(['--tool=record'])).toBe(0)
  await expect(w.getByRole('button', { name: '파일로 저장' })).toBeEnabled({ timeout: 10_000 })
  expect(await visible()).toBe(false)
  // 기록 창이 죽어도 녹화의 카드는 남는다
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((x) => x.webContents.getURL().includes('index.html'))!.webContents.forcefullyCrashRenderer())
  await wait(500)
  await expect(w.getByRole('button', { name: '파일로 저장' })).toBeEnabled()
})
test('잠겨 있으면 비밀번호를 넣은 뒤에 막대가 뜬다', async () => {
  await before((p) => p.evaluate(() => window.snotion.lock.enable('시험-1234')).then(() => {}))
  await start(['--tool=record'])
  await expect.poll(() => mains().length).toBe(1)
  expect(bars()).toEqual([])
  const field = mains()[0]!.getByLabel('비밀번호').first()
  await field.fill('시험-1234')
  await field.press('Enter').catch(() => {})
  const w = await bar()
  await expect(w.getByRole('toolbar')).toBeVisible()
  expect(mains()).toEqual([])
})
test('기록 창 없이 찍는 동안 저절로 잠겨도 끊기지 않고, 멈추면 온전한 파일이 남는다', async () => {
  await before((p) => p.evaluate(() => window.snotion.settings.set('v5_lock_minutes', '5').then(() => window.snotion.lock.enable('시험-1234'))).then(() => {}))
  await start(['--tool=record'])
  await expect.poll(() => mains().length).toBe(1)
  const field = mains()[0]!.getByLabel('비밀번호').first()
  await field.fill('시험-1234')
  await field.press('Enter').catch(() => {})
  const w = await shoot(500)
  await app!.evaluate(({ powerMonitor }) => { powerMonitor.emit('lock-screen') })
  // 잠금을 풀 창이 뜨고, 막대는 이어서 찍는다
  await expect.poll(() => mains().length).toBe(1)
  await wait(3000)
  await live(w)
  expect(media()).toEqual([expect.stringMatching(/^\.쓰는중-record_/)])
  await w.keyboard.press('KeyR')
  await expect(w.getByText('앱이 잠겨 있습니다.', { exact: false })).toBeVisible({ timeout: 10_000 })
  await expect.poll(media).toEqual([expect.stringMatching(/^record_/)])
})
test('회사가 녹화를 껐으면 켜지 않고 까닭을 알린다', async () => {
  const policy = join(dir, 'policy.json')
  writeFileSync(policy, JSON.stringify({ version: 1, recording: 'off', contact: '정보보안팀' }))
  await start(['--tool=record'], { SNOTION_POLICY: policy })
  const notes = (): Promise<string[]> => app!.evaluate(() => (globalThis as { __snotionOs?: FakeOs }).__snotionOs!.notes.map((n) => n.body))
  await expect.poll(notes).toEqual(['화면 녹화: 회사 정책으로 쓸 수 없습니다. 문의: 정보보안팀'])
  expect(app!.windows()).toEqual([])
})
test('본문에 넣으려고 찍는 사이 기록 창을 닫으면, 그 기록의 끝에 붙이고 다시 연다', async () => {
  const s = await launchApp(dir, ARGS)
  app = s.app
  await s.page.waitForFunction(() => (window as { __snotionReady?: boolean }).__snotionReady)
  await s.page.evaluate(() => window.snotion.settings.set('minimize_to_tray', 'false'))
  const id = await s.page.evaluate(() => window.snotion.entries.create({ title: '회의', content: '영상을 기다리는 글' }).then((e) => e.id))
  await s.page.evaluate((x) => void window.snotion.record.insert('region', x), id)
  const w = await shoot()
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((x) => x.webContents.getURL().includes('index.html'))!.close())
  await expect.poll(() => mains().length).toBe(0)
  await w.keyboard.press('KeyR')
  const here = w.getByRole('button', { name: '쓰던 자리에 넣기' })
  await expect(here).toBeEnabled({ timeout: 10_000 })
  await here.click()
  await expect.poll(() => mains().length).toBe(1)
  const read = (): Promise<string> => mains()[0]!.evaluate((x) => window.snotion.entries.get(x).then((e) => e!.content), id)
  await expect.poll(read).toMatch(/^영상을 기다리는 글\n+\[record_\d+_\d+\.mp4\]\(.+\.mp4\)$/)
  expect(media()).toEqual([])
})
test('찍는 중에 막대를 닫으려 하면 닫지 않고 녹화를 끝맺는다. 끝난 뒤에는 닫힌다', async () => {
  await before()
  const a = await start(['--tool=record'])
  const w = await shoot()
  // ⌘W와 Alt+F4가 하는 일
  const shut = (): Promise<void> => a.evaluate(({ BrowserWindow }) => { setTimeout(() => BrowserWindow.getAllWindows().find((x) => x.webContents.getURL().includes('#record/bar'))!.close()) })
  await shut()
  await expect(w.getByRole('button', { name: '파일로 저장' })).toBeEnabled({ timeout: 10_000 })
  expect(media()).toEqual([expect.stringMatching(/^record_\d+_\d+\.mp4$/)])
  const gone = ended(a)
  await shut()
  await gone
  app = null
})
test('찍는 중에 앱을 끄면 녹화를 끝맺고 끝난다', async () => {
  await before()
  const a = await start(['--tool=record'])
  await shoot(1500)
  expect(media()).toEqual([expect.stringMatching(/^\.쓰는중-/)])
  const end = ended(a)
  await a.evaluate(({ app: x }) => x.quit()).catch(() => {})
  await end
  app = null
  expect(media()).toEqual([expect.stringMatching(/^record_\d+_\d+\.mp4$/)])
  expect(statSync(join(dir, 'media', media()[0]!)).size).toBeGreaterThan(1000)
})
test('막대만 떠 있을 때 앱을 끄면 프로세스까지 끝난다', async () => {
  await before()
  const a = await start(['--tool=record'])
  await bar()
  const gone = ended(a)
  // 메뉴나 Cmd+Q처럼 운영체제에서 온다. 스크립트에서 부르면 다른 차례로 돈다
  a.process().kill('SIGTERM')
  await expect(Promise.race([gone.then(() => '끝남'), wait(8000).then(() => '남아 있음')])).resolves.toBe('끝남')
})
test('갑자기 꺼진 녹화는 기록 창 없이 녹화만 켜도 살린다. 한 번 닫으면 다시 찍을 수 있다', async () => {
  // 막대를 닫아도 앱이 남는 설정
  await before((p) => p.evaluate(() => window.snotion.settings.set('minimize_to_tray', 'true')))
  const a = await start(['--tool=record'])
  await shoot(2500)
  const gone = ended(a)
  a.process().kill('SIGKILL')
  await gone
  const b = await start(['--tool=record'], { SNOTION_BACKGROUND: '1' })
  let w = await bar()
  await expect(w.getByRole('heading', { name: '지난번에 끝내지 못한 녹화를 살렸습니다' })).toBeVisible({ timeout: 15_000 })
  expect(mains()).toEqual([])
  expect(media()).toEqual([expect.stringMatching(/^record_\d+_\d+\.mp4$/)])
  await leave(w)
  await bar(0).catch(() => {})
  await wait(500)
  expect(b.process().exitCode).toBeNull()
  expect(await again(['--tool=record'])).toBe(0)
  w = await bar()
  await expect(w.getByRole('toolbar', { name: '화면 녹화' })).toBeVisible()
})
test('막대가 죽어도 앱은 끝나지 않고, 찍던 것을 이어서 마무리한다', async () => {
  await before()
  await start(['--tool=record'])
  await shoot(2500)
  await app!.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((x) => x.webContents.getURL().includes('#record/bar'))!.webContents.forcefullyCrashRenderer())
  await expect.poll(() => media().some((f) => /^record_\d+_\d+\.mp4$/.test(f)), { timeout: 15_000 }).toBe(true)
  await expect.poll(async () => (await Promise.all(bars().map((b) => b.getByRole('heading', { name: '지난번에 끝내지 못한 녹화를 살렸습니다' }).count().catch(() => 0)))).some((n) => n > 0)).toBe(true)
})
