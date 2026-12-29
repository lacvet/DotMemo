/**
 * 클립보드 모음을 켜 둔 앱이 끝나는지. launch.ts의 close()는 3초 뒤 강제로 끝내므로 여기서는 종료를 따로 시키고
 * 프로세스가 스스로 사라지는 것을 본다. 끝내지 못하는 앱은 will-quit까지 가지 못한다. 남으면 어디까지 갔는지 적는다
 */
import { spawn } from 'node:child_process'
import { join } from 'node:path'
import { _electron, type ElectronApplication, expect, type Page } from '@playwright/test'
import { calls, copy, count, type Held, type Session, settle, state, test, turnOn, watching } from './clips-app'
import { launchArgs } from './launch'

/** 앱은 0.5초 안에 끝난다. 부하가 높을 때 시험 도구(디버거)가 붙은 프로세스는 10초 넘게 걸리기도 해 넉넉히 본다 */
const LIMIT = 30_000
test.describe.configure({ timeout: 150_000 })
/** 시킨 뒤 프로세스가 스스로 사라질 때까지 걸린 ms. 남아 있으면 -1 */
async function exits(app: ElectronApplication, ask: () => unknown, label: string): Promise<number> {
  const child = app.process()
  const marks: string[] = []
  child.stdout?.on('data', (d: Buffer) => marks.push(...String(d).split('\n').filter((l) => l.startsWith('[stage]'))))
  await app.evaluate(({ app: a }) => {
    for (const name of ['before-quit', 'will-quit', 'quit']) a.on(name as 'quit', () => process.stdout.write(`[stage] ${name}\n`))
  })
  const started = Date.now()
  let timer: NodeJS.Timeout | undefined
  const took = new Promise<number>((done) => {
    child.once('exit', () => done(Date.now() - started))
    timer = setTimeout(() => done(-1), LIMIT)
  })
  await Promise.resolve(ask()).catch(() => {})
  const ms = await took
  clearTimeout(timer)
  console.log(`[quit] ${label}: ${ms} ms`)
  if (ms < 0) {
    console.log(`[quit] ${label}: ${marks.join(' ') || '종료 단계에 들어가지 못했습니다'}`)
    child.kill('SIGKILL')
  }
  return ms
}
const quit = (app: ElectronApplication) => (): Promise<void> => app.evaluate(({ app: a }) => void setTimeout(() => a.quit(), 50))
async function on(s: Session): Promise<Page> {
  const panel = await turnOn(s)
  await copy(s.app, { text: '끝내기 전의 메모' })
  await expect.poll(() => count(s.page)).toBe(1)
  return panel
}
const closePanel = async (panel: Page): Promise<void> => {
  const closed = panel.waitForEvent('close')
  await panel.evaluate(() => window.snotion.clips.close()).catch(() => {})
  await closed
}
const closeMain = (app: ElectronApplication) => (): Promise<void> => app.evaluate(({ BrowserWindow }) => {
  setTimeout(() => BrowserWindow.getAllWindows().find((w) => /index\.html(#|$)/.test(w.webContents.getURL()))?.close(), 50)
})

test('켜 둔 채 종료하면 끝나고, 다시 켜면 모은 것이 있다', async ({ start }) => {
  const s = await start()
  await on(s)
  expect(await exits(s.app, quit(s.app), '켠 상태')).toBeGreaterThanOrEqual(0)
  const next = await start()
  await expect.poll(() => watching(next.app)).toBe(1)
  await expect.poll(() => count(next.page)).toBe(1)
  // 숨은 창을 띄우기 전, 시작하자마자 끝내도 남지 않는다
  expect(await exits(next.app, quit(next.app), '켠 상태, 두 번째')).toBeGreaterThanOrEqual(0)
  const third = await start()
  expect(await exits(third.app, quit(third.app), '켜자마자')).toBeGreaterThanOrEqual(0)
})

test('꺼 둔 앱이 끝나는 시간', async ({ start }) => {
  const s = await start()
  expect(await exits(s.app, quit(s.app), '끈 상태')).toBeGreaterThanOrEqual(0)
})

test('운영체제가 끝내라고 해도 끝난다', async ({ start }) => {
  test.skip(process.platform === 'win32', '윈도우에는 SIGTERM이 없다')
  const s = await start()
  await on(s)
  expect(await exits(s.app, () => s.app.process().kill('SIGTERM'), 'SIGTERM')).toBeGreaterThanOrEqual(0)
})

test('멈춘 동안에도 끝난다', async ({ start }) => {
  const s = await start()
  await on(s)
  await s.page.evaluate(() => window.snotion.clips.pause('restart'))
  expect(await exits(s.app, quit(s.app), '멈춘 상태')).toBeGreaterThanOrEqual(0)
})

test('잠긴 동안에도 끝난다', async ({ start }) => {
  const s = await start()
  const panel = await on(s)
  const closed = panel.waitForEvent('close')
  await s.page.evaluate(() => window.snotion.lock.enable('시험-1234').then(() => window.snotion.lock.lockNow()))
  await closed
  await expect.poll(() => watching(s.app)).toBe(0)
  expect(await exits(s.app, quit(s.app), '잠긴 상태')).toBeGreaterThanOrEqual(0)
})

test('다시 켜기(언어 바꾸기), 백업을 되돌린 뒤의 다시 켜기, 데이터 폴더 옮기기에서도 끝난다', async ({ root, start }) => {
  const s = await start()
  await on(s)
  expect(await exits(s.app, () => s.page.evaluate(() => void window.snotion.app.relaunch()), '다시 켜기')).toBeGreaterThanOrEqual(0)

  const restored = await start()
  await expect.poll(() => watching(restored.app)).toBe(1)
  await restored.page.evaluate(async (zip) => {
    await window.snotion.backup.create(zip)
    await window.snotion.backup.restore(zip)
  }, join(root, 'b.zip'))
  expect(await exits(restored.app, () => restored.page.evaluate(() => void window.snotion.app.relaunch()), '복원 뒤 다시 켜기')).toBeGreaterThanOrEqual(0)

  const moved = await start()
  await expect.poll(() => watching(moved.app)).toBe(1)
  expect(await exits(moved.app, () => moved.page.evaluate((to) => void window.snotion.app.changeDataDir(to), join(root, 'moved')), '데이터 폴더 옮기기'))
    .toBeGreaterThanOrEqual(0)
})

test('같은 앱을 하나 더 켜면 둘째는 물러나고, 첫째는 그대로 모으다가 끝난다', async ({ root, start }) => {
  const s = await start()
  await on(s)
  const second = await new Promise<number | null>((done, fail) => {
    const env = { ...process.env, SNOTION_DATA_DIR: join(root, 'data'), SNOTION_E2E: '1' } as Record<string, string>
    const p = spawn(s.app.process().spawnfile, launchArgs(), { env, stdio: 'ignore' })
    p.on('error', fail)
    p.on('exit', done)
  })
  expect(second).toBe(0)
  await expect.poll(() => watching(s.app)).toBe(1)
  expect(await exits(s.app, quit(s.app), '둘째를 켠 뒤')).toBeGreaterThanOrEqual(0)
})

test('트레이에 남지 않는 설정에서 기록 창을 닫으면 끝난다', async ({ start }) => {
  const s = await start()
  const panel = await on(s)
  await closePanel(panel)
  await s.page.evaluate(() => window.snotion.settings.set('minimize_to_tray', 'false'))
  expect(await exits(s.app, closeMain(s.app), '기록 창 닫기')).toBeGreaterThanOrEqual(0)
})

test('트레이에 남는 설정이면 기록 창을 닫아도 계속 모은다', async ({ start }) => {
  const s = await start()
  const panel = await on(s)
  await closePanel(panel)
  await closeMain(s.app)()
  await expect.poll(() => s.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().some((w) => w.isVisible()))).toBe(false)
  await copy(s.app, { text: '창을 닫은 뒤' })
  await expect.poll(() => s.app.evaluate(() => (globalThis as unknown as Held).__snotionClips!.clipboard.calls.length)).toBeGreaterThan(1)
  expect(await watching(s.app)).toBe(1)
  // 맥의 Dock을 누르면 숨은 알림 창을 세지 않고 기록 창을 되살린다
  await s.app.evaluate(({ app }) => void app.emit('activate'))
  await expect.poll(() => s.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().some((w) => w.isVisible()))).toBe(true)
  expect(await exits(s.app, quit(s.app), '창 없이 남은 상태')).toBeGreaterThanOrEqual(0)
})

test('도구만 켰을 때 그 창을 닫으면 끝난다', async ({ root, start }) => {
  const s = await start()
  await on(s)
  await s.page.evaluate(() => window.snotion.settings.set('minimize_to_tray', 'false'))
  expect(await exits(s.app, quit(s.app), '도구만 켜기 전')).toBeGreaterThanOrEqual(0)

  const env = { ...process.env, SNOTION_DATA_DIR: join(root, 'data'), SNOTION_E2E: '1' } as Record<string, string>
  const app = await _electron.launch({ args: launchArgs(['--tool=capture']), env })
  const covers = (): Page[] => app.windows().filter((w) => w.url().includes('#capture/cover'))
  await expect.poll(() => covers().length, { timeout: 15_000 }).toBeGreaterThan(0)
  await expect.poll(() => watching(app), { timeout: 15_000 }).toBe(1)
  for (const c of covers()) await c.waitForFunction(() => document.querySelector('canvas')?.width)
  expect(await exits(app, () => covers()[0]!.keyboard.press('Escape'), '도구만 켠 상태')).toBeGreaterThanOrEqual(0)
})

test('저장하지 못해 종료를 그만두면 계속 모으고, 다시 종료하면 끝난다', async ({ start }) => {
  process.env['SNOTION_E2E_ASK'] = '1'
  try {
    const s = await start()
    await on(s)
    await s.app.evaluate(({ dialog }) => {
      const g = globalThis as unknown as { asked: number }
      g.asked = 0
      dialog.showMessageBox = (async () => { g.asked++; return { response: 0, checkboxChecked: false } }) as unknown as typeof dialog.showMessageBox
    })
    await s.page.evaluate(() => {
      const w = window as unknown as { __snotionFlush: () => Promise<void>; real: () => Promise<void> }
      w.real = w.__snotionFlush
      w.__snotionFlush = () => Promise.reject(new Error('디스크가 가득 찼습니다'))
    })
    await quit(s.app)()
    await expect.poll(() => s.app.evaluate(() => (globalThis as unknown as { asked: number }).asked)).toBe(1)
    await settle(s.page)
    expect(await watching(s.app)).toBe(1)
    await copy(s.app, { text: '종료를 그만둔 뒤' })
    await expect.poll(() => count(s.page)).toBe(2)
    expect((await state(s.page)).stopped).toBe(false)
    expect((await calls(s.app)).length).toBeGreaterThan(1)
    await s.page.evaluate(() => { const w = window as unknown as { __snotionFlush: unknown; real: unknown }; w.__snotionFlush = w.real })
    expect(await exits(s.app, quit(s.app), '그만둔 뒤 다시 종료')).toBeGreaterThanOrEqual(0)
  } finally {
    delete process.env['SNOTION_E2E_ASK']
  }
})
