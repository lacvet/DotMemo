/** 동영상 편집을 기록 없이 따로 쓴다: 켜기, 파일과 함께 켜기, 최근 작업에서 잇기, 녹화하고 돌아오기 */
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { _electron, type ElectronApplication, expect, type Page, test } from '@playwright/test'
import type { FakeOs } from '../../src/main/platform/os'
import { launchArgs, launchApp } from './launch'
import { ARGS, live, stand } from './record-rig'

const MUTE = ['--mute-audio', '--autoplay-policy=no-user-gesture-required']
const S = 90_000
let dir: string
let app: ElectronApplication | null
let policy = ''
const shots = process.env['SNOTION_SHOTS']
test.beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'snotion-video-alone-'))
  app = null
  policy = ''
})
test.afterEach(async () => {
  await app?.close().catch(() => {})
  rmSync(dir, { recursive: true, force: true })
})
const env = (): Record<string, string> => ({ ...process.env, SNOTION_DATA_DIR: dir, SNOTION_E2E: '1', SNOTION_STILL: '1', ...(policy && { SNOTION_POLICY: policy }) }) as Record<string, string>
/** 첫 창을 기다리지 않고 켠다 */
async function start(args: string[]): Promise<ElectronApplication> {
  const a = await _electron.launch({ args: launchArgs([...MUTE, ...args]), env: env() })
  app = a
  const quit = a.close.bind(a)
  a.close = async () => {
    const timer = setTimeout(() => a.process().kill('SIGKILL'), 3000)
    await quit().finally(() => clearTimeout(timer))
  }
  await a.evaluate(({ app: x, BrowserWindow }) => {
    for (const w of BrowserWindow.getAllWindows()) w.setIgnoreMouseEvents(true)
    x.on('browser-window-created', (_e, w) => w.setIgnoreMouseEvents(true))
  })
  return a
}
/** 켜져 있는 앱에 같은 앱을 하나 더 켠다. 둘째는 인자를 넘기고 스스로 끝난다 */
const again = (args: string[]): Promise<number | null> => new Promise((done, fail) => {
  const p = spawn(app!.process().spawnfile, launchArgs([...MUTE, ...args]), { env: env(), stdio: 'ignore' })
  p.on('error', fail)
  p.on('exit', done)
})
const seen = (name: string): Page[] => app!.windows().filter((w) => w.url().includes(`#${name}`))
const mains = (): Page[] => app!.windows().filter((w) => /index\.html(#|$)/.test(w.url()))
const ended = (a: ElectronApplication): Promise<void> => new Promise((r) => { if (a.process().exitCode !== null) r(); else a.process().once('exit', () => r()) })
async function editor(): Promise<Page> {
  await expect.poll(() => seen('video/editor').length, { timeout: 15_000 }).toBe(1)
  const [w] = seen('video/editor')
  await w!.waitForFunction(() => window.videoRig?.state.getState().ready)
  return w!
}
const shown = (): Promise<boolean> => app!.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().some((w) => w.webContents.getURL().includes('video/editor') && w.isVisible()))
const names = (w: Page): Promise<string[]> => w.evaluate(() => window.videoRig.state.getState().history?.now.project.sources.map((x) => x.name) ?? [])
const drawn = (w: Page): Promise<void> => expect(w.locator('canvas[data-drawn]')).toBeVisible({ timeout: 15_000 })
const look = async (w: Page, name: string): Promise<void> => { if (shots) await w.screenshot({ path: join(shots, `${name}.png`) }) }
const saved = (): string[] => { const d = join(dir, '.saved', 'videos', 'DotMemo'); return existsSync(d) ? readdirSync(d).toSorted() : [] }
const projects = (): string[] => { const d = join(dir, 'media', 'video'); return existsSync(d) ? readdirSync(d).filter((n) => n.length === 36) : [] }
/** 앞서 앱을 켜 설정하고 끝낸다 */
async function before<T>(work: (p: Page) => Promise<T>): Promise<T> {
  const s = await launchApp(dir, MUTE)
  await s.page.waitForFunction(() => (window as { __snotionReady?: boolean }).__snotionReady)
  const got = await work(s.page)
  await s.app.close()
  return got
}
const counts = (p: Page): Promise<number[]> => p.evaluate(async () => [(await window.snotion.entries.list({})).length, (await window.snotion.attachments.listAll()).length])
/** 창을 모두 닫으면 끝나게 하고, 기록의 수를 센다 */
const ready = (): Promise<number[]> => before(async (p) => {
  await p.evaluate(() => window.snotion.settings.set('minimize_to_tray', 'false'))
  return counts(p)
})
function lay(name: string): string {
  const at = join(dir, '받은 영상')
  mkdirSync(at, { recursive: true })
  copyFileSync(resolve(import.meta.dirname, '../fixtures/video/clip.mp4'), join(at, name))
  return join(at, name)
}

test('기록 창 없이 켜서 만들고 파일로 저장한다. 닫으면 앱도 끝나고 기록은 그대로다', async () => {
  const was = await ready()
  const a = await start(['--tool=video'])
  const w = await editor()
  expect(mains()).toEqual([])
  await expect(w.getByRole('heading', { name: '고칠 영상을 열어 주세요' })).toBeVisible()
  await look(w, 'video-alone-start')
  const file = lay('회의.mp4')
  const print = createHash('sha256').update(readFileSync(file)).digest('hex')
  await a.evaluate(({ dialog }, f) => { dialog.showOpenDialog = (async () => ({ canceled: false, filePaths: [f] })) as typeof dialog.showOpenDialog }, file)
  await w.getByRole('button', { name: /영상 열기/ }).click()
  await drawn(w)
  await w.keyboard.press('ControlOrMeta+e')
  // 따로 켰을 때의 첫 단추는 파일로 만들기다
  await expect(w.getByRole('button', { name: '파일로 만들기' })).toBeFocused()
  await w.keyboard.press('Enter')
  await expect(w.getByText('다 만들었습니다')).toBeVisible({ timeout: 60_000 })
  await expect(w.getByRole('button', { name: '폴더에서 보기' })).toBeFocused()
  expect(saved()).toEqual(['회의.mp4'])
  expect(mains()).toEqual([])
  const end = ended(a)
  await a.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((x) => x.webContents.getURL().includes('video/editor'))!.close())
  await end
  app = null
  expect(createHash('sha256').update(readFileSync(file)).digest('hex')).toBe(print)
  expect(await before(counts)).toEqual(was)
})

test('영상과 함께 켜면 그 영상으로 시작하고, 켜져 있을 때 또 열면 하던 것을 두고 새 프로젝트로 연다', async () => {
  await ready()
  await start(['--tool=video', lay('하나.mp4')])
  const w = await editor()
  await drawn(w)
  expect(await names(w)).toEqual(['하나.mp4'])
  await w.evaluate((t) => window.videoRig.screen.seek(t), 2 * S)
  await w.keyboard.press('s')
  expect(await again(['--tool=video', lay('둘.mp4')])).toBe(0)
  await expect.poll(() => names(w)).toEqual(['둘.mp4'])
  await drawn(w)
  expect(seen('video/editor')).toHaveLength(1)
  expect(mains()).toEqual([])
  // 하던 것은 저장되어 최근 프로젝트에 있다
  await expect.poll(() => projects().length).toBe(2)
  await w.evaluate(() => window.videoRig.desk.goHome())
  await w.getByRole('button', { name: '하나', exact: true }).click()
  await drawn(w)
  expect(await w.evaluate(() => window.videoRig.state.getState().history!.now.project.tracks.find((t) => t.kind === 'main')!.clips.length)).toBe(2)
  // 열 수 없는 파일은 까닭을 알리고 하던 것을 그대로 둔다
  const text = join(dir, '받은 영상', '빈.mp4')
  writeFileSync(text, '')
  expect(await again(['--tool=video', text])).toBe(0)
  await expect(w.getByText('빈 파일입니다', { exact: false })).toBeVisible()
  expect(await names(w)).toEqual(['하나.mp4'])
})

test('도구 화면의 최근 작업에서 프로젝트를 이어서 열고, 만든 영상은 새 프로젝트로 연다', async () => {
  const s = await launchApp(dir, MUTE)
  app = s.app
  await s.app.evaluate(({ dialog }, f) => { dialog.showOpenDialog = (async () => ({ canceled: false, filePaths: [f] })) as typeof dialog.showOpenDialog }, lay('안내.mp4'))
  await s.page.evaluate(() => window.snotion.video.start())
  let w = await editor()
  await w.getByRole('button', { name: /영상 열기/ }).click()
  await drawn(w)
  await w.evaluate((t) => window.videoRig.screen.seek(t), 3 * S)
  await w.keyboard.press('w')
  await w.keyboard.press('ControlOrMeta+e')
  await w.getByRole('button', { name: '파일로 만들기' }).click()
  await expect(w.getByText('다 만들었습니다')).toBeVisible({ timeout: 60_000 })
  await s.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((x) => x.webContents.getURL().includes('video/editor'))!.close())
  await expect.poll(() => seen('video/editor').length).toBe(0)

  await s.page.getByRole('navigation', { name: '사이드바' }).getByRole('button', { name: '도구', exact: true }).click()
  const recent = s.page.getByRole('region', { name: '최근 작업' })
  await expect(recent.getByRole('listitem')).toHaveCount(2)
  await look(s.page, 'video-works')
  await recent.getByRole('button', { name: '안내', exact: true }).click()
  w = await editor()
  await drawn(w)
  const long = (): Promise<number> => w.evaluate(() => window.videoRig.state.getState().history!.now.project.tracks.find((t) => t.kind === 'main')!.clips.reduce((n, c) => n + c.long, 0))
  expect(await long()).toBe(3 * S)
  expect(projects()).toHaveLength(1)
  await recent.getByRole('button', { name: '안내.mp4', exact: true }).click()
  await expect.poll(() => projects().length).toBe(2)
  expect(await long()).toBe(3 * S)
})

test('첫 화면에서 바로 녹화하고, 편집하기를 누르면 찍은 것과 함께 돌아온다', async () => {
  await before((p) => p.evaluate(() => window.snotion.settings.set('v5_tool_record_plan', JSON.stringify({ what: 'screen', wait: false }))))
  // 사용자의 화면 대신 시험용 창을 찍는다
  await stand(await start(['--tool=video', ...ARGS]))
  const w = await editor()
  await w.getByRole('button', { name: '바로 녹화하기' }).click()
  await expect.poll(() => seen('record/bar').length).toBe(1)
  const [bar] = seen('record/bar')
  await expect(bar!.getByRole('toolbar')).toBeVisible()
  // 편집 창은 찍히지 않게 비켜 있다
  expect(await shown()).toBe(false)
  await bar!.keyboard.press('KeyR')
  await live(bar!)
  await new Promise((r) => setTimeout(r, 700))
  await bar!.keyboard.press('KeyR')
  await bar!.getByRole('button', { name: '전문가' }).click()
  await expect.poll(shown).toBe(true)
  await expect.poll(async () => (await names(w)).length).toBe(1)
  expect((await names(w))[0]).toMatch(/^record_/)
  // 떠 있던 창도 카드에서 고른 모드로 바뀐다
  await expect(w.getByRole('radio', { name: '전문가', exact: true })).toBeChecked()
  expect(mains()).toEqual([])
})

test('회사가 녹화를 껐으면 바로 녹화하기가 보이지 않는다', async () => {
  await ready()
  policy = join(dir, 'policy.json')
  writeFileSync(policy, '{"version":1,"recording":"off"}')
  await start(['--tool=video'])
  const w = await editor()
  await expect(w.getByRole('button', { name: '새 프로젝트' })).toBeVisible()
  await expect(w.getByRole('button', { name: '바로 녹화하기' })).toHaveCount(0)
})

test('회사가 동영상 편집을 껐으면 따로 켜도 창이 뜨지 않고 까닭을 알린다', async () => {
  policy = join(dir, 'policy.json')
  writeFileSync(policy, '{"version":1,"video":"off"}')
  const s = await _electron.launch({ args: launchArgs(MUTE), env: env() })
  app = s
  await expect.poll(() => mains().length).toBe(1)
  const [main] = mains()
  await main!.waitForFunction(() => (window as { __snotionReady?: boolean }).__snotionReady)
  expect(await again(['--tool=video', lay('회의.mp4')])).toBe(0)
  await expect.poll(() => s.evaluate(() => (globalThis as { __snotionOs?: FakeOs }).__snotionOs!.notes.map((n) => `${n.title} ${n.body}`).join())).toContain('동영상 편집')
  expect(seen('video/editor')).toHaveLength(0)
  await main!.getByRole('navigation', { name: '사이드바' }).getByRole('button', { name: '도구', exact: true }).click()
  await expect(main!.getByRole('button', { name: '화면 녹화', exact: true })).toBeVisible()
  await expect(main!.getByRole('button', { name: '동영상 편집', exact: true })).toHaveCount(0)
})
