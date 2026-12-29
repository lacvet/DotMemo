/**
 * 클립보드 모음: 켜기, 모으기, 멈추기, 잠금, 끄기. 언제나 가짜 클립보드다.
 * 진짜 클립보드와 키체인의 함수는 부르면 던지게 바꿔 놓고, 부른 적이 없는지 본다
 */
import { chmodSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { type ElectronApplication, expect, type Page } from '@playwright/test'
import { ZipReader } from '../../src/main/services/data/zip'
import { calls, copy, count, type Held, key, openPanel, settle, shot, state, test, touched, turnOn, watching } from './clips-app'

/** 폴더 아래 모든 파일 */
const files = (dir: string): string[] => readdirSync(dir).flatMap((name) => {
  const path = join(dir, name)
  const info = statSync(path, { throwIfNoEntry: false })
  return info?.isDirectory() ? files(path) : info?.isFile() ? [path] : []
})
async function zipped(path: string): Promise<Buffer[]> {
  const zip = await ZipReader.open(path)
  const all: Buffer[] = []
  for (const e of zip.entries) all.push(await zip.read(e))
  zip.close()
  return all
}

test('꺼진 채로 시작하고, 켜야 모으며, 끄면 모두 없어진다. 모은 글은 데이터, 백업, 맞추기, 로그 어디에도 없다', async ({ root, start }) => {
  const s = await start()
  const { app, page } = s
  const clips = join(root, 'data', '.profile', 'Clips')
  // 꺼져 있는 동안에는 도구의 코드를 읽지 않는다: 도구를 조립할 때 생기는 가짜 클립보드가 없다. 클립보드 명령을 부르기 전에 본다
  await settle(page)
  expect(await app.evaluate(() => typeof (globalThis as unknown as Held).__snotionClips)).toBe('undefined')
  expect([await state(page).then((x) => x.on), await watching(app), existsSync(clips), await key(app)]).toEqual([false, 0, false, false])

  const panel = await openPanel(s)
  await expect(panel.getByText('담당 900101-XXXXXXX')).toBeVisible()
  await expect(panel.getByText('비밀번호여도 그대로 남습니다')).toBeVisible()
  await shot(panel, 'clips-enable')
  // Enter를 눌러도 켜지지 않는다
  await panel.keyboard.press('Enter')
  await settle(page)
  expect(await state(page).then((x) => x.on)).toBe(false)
  await panel.getByRole('button', { name: '켜기', exact: true }).click()
  await expect(panel.getByText('모으는 중')).toBeVisible()
  await expect.poll(() => watching(app)).toBe(1)
  expect(await key(app)).toBe(true)

  await copy(app, { text: '하반기단가표 비밀메모 7788' })
  await expect.poll(() => count(page)).toBe(1)
  await copy(app, { text: 'https://intra.example/bom/A-1024?lot=K7P2931', uris: 'https://intra.example/bom/A-1024', formats: ['text/plain', 'text/uri-list'] })
  await expect.poll(() => count(page)).toBe(2)
  await copy(app, { text: 'Zebra!Pass74#' })
  await copy(app, { formats: ['text/uri-list', 'text/plain'], uris: 'file:///c:/work/고객사.xlsx', text: '고객사.xlsx' })
  await settle(page)
  await copy(app, { formats: ['org.nspasteboard.ConcealedType', 'text/plain'], text: '표시있는비밀' })
  await expect.poll(() => state(page).then((x) => x.skipped)).toBe(1)
  expect([await count(page), await calls(app)]).toEqual([2, ['formats']])
  await shot(panel, 'clips-on')

  // 백업을 만들고 두 컴퓨터 맞추기를 켠 뒤 모든 곳을 뒤진다
  const [backup, shared] = [join(root, '백업.zip'), join(root, 'shared')]
  mkdirSync(shared)
  await page.evaluate((p) => window.snotion.backup.create(p), backup)
  await page.evaluate((p) => window.snotion.sync.enable(p), shared)
  await page.evaluate(() => window.snotion.sync.runNow())
  expect(files(shared).length).toBeGreaterThan(0)
  const everything = [...files(root).map((f) => readFileSync(f)), ...(await zipped(backup))]
  const copied = ['하반기단가표 비밀메모 7788', 'intra.example/bom/A-1024', 'Zebra!Pass74#', '표시있는비밀', '고객사.xlsx']
  const needles = copied.flatMap((n) => [Buffer.from(n), Buffer.from(n, 'utf16le')])
  expect(needles.filter((n) => everything.some((data) => data.includes(n))).map(String)).toEqual([])
  expect(readdirSync(clips).filter((n) => n.endsWith('.clips')).length).toBe(1)

  // 끄는 것은 설정에 있다. 창의 메뉴에서 간다
  await panel.getByRole('button', { name: '지우기와 설정' }).click()
  await panel.getByRole('menuitem', { name: '설정', exact: true }).click().catch(() => {})
  await expect.poll(() => panel.isClosed()).toBe(true)
  const settings = page.getByRole('dialog', { name: '설정' })
  const toggle = settings.getByRole('switch', { name: '복사한 것 모으기' })
  await expect(toggle).toBeChecked()
  await toggle.click()
  const ask = page.getByRole('dialog', { name: '클립보드 모음을 끌까요?' })
  await expect(ask).toBeVisible()
  await ask.getByRole('button', { name: '취소' }).click()
  await expect(ask).toHaveCount(0)
  expect(await state(page).then((x) => x.on)).toBe(true)
  await toggle.click()
  await ask.getByRole('button', { name: '끄고 모두 지우기' }).click()
  await expect(toggle).not.toBeChecked()
  expect([existsSync(clips), await watching(app), await key(app), await count(page)]).toEqual([false, 0, false, 0])
  expect(await page.evaluate(() => window.snotion.settings.all().then((x) => x['v5_tool_clips_on']))).toBe('')
  expect(await touched(app)).toEqual([])
})

test('다시 켜면 이어 모으고, 설정만 넘어온 다른 컴퓨터에서는 꺼져 있다', async ({ root, start }) => {
  const first = await start()
  await turnOn(first)
  await copy(first.app, { text: '어제의 메모' })
  await expect.poll(() => count(first.page)).toBe(1)
  await first.app.close()

  const again = await start()
  await expect.poll(() => count(again.page)).toBe(1)
  await expect.poll(() => watching(again.app)).toBe(1)
  await copy(again.app, { text: '오늘의 메모' })
  await expect.poll(() => count(again.page)).toBe(2)
  await again.app.close()

  // 백업을 되돌린 것처럼 데이터 폴더만 가져간다. 이 컴퓨터에만 두는 폴더는 따라가지 않는다
  cpSync(join(root, 'data'), join(root, 'other'), { recursive: true, filter: (p) => !p.includes('.profile') })
  const other = await start('other')
  expect(await other.page.evaluate(() => window.snotion.settings.all().then((x) => x['v5_tool_clips_on']))).not.toBe('')
  await settle(other.page)
  const folder = existsSync(join(root, 'other', '.profile', 'Clips'))
  expect([await state(other.page).then((x) => x.on), await watching(other.app), folder]).toEqual([false, 0, false])
  // 꺼져 있으므로 켜진 것처럼 보이지 않는다
  expect((await state(other.page)).stored).toBe(false)
  await other.page.getByRole('button', { name: '도구', exact: true }).click()
  await expect(other.page.getByRole('button', { name: '켜기…' })).toBeVisible()
  await other.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes('index.html'))!.webContents.send('snotion:event', 'command', { id: 'settings', arg: 'tools/clips' }))
  await expect(other.page.getByRole('switch', { name: '복사한 것 모으기' })).not.toBeChecked()
  expect(await touched(other.app)).toEqual([])
})

test('멈춘 동안과 잠긴 동안에는 읽지 않고, 알림 창이 죽으면 세 번까지 다시 띄운다', async ({ start }) => {
  const s = await start()
  const { app, page } = s
  let panel = await turnOn(s)
  await copy(app, { text: '첫 메모' })
  await expect.poll(() => count(page)).toBe(1)

  const pause = async (name: string): Promise<void> => {
    await panel.getByRole('button', { name: '멈추기', exact: true }).click()
    await panel.getByRole('menuitem', { name }).click()
  }
  await pause('다음 한 번만 빼기')
  await expect(panel.locator('[data-band]')).toContainText('다음에 복사하는 것 하나는 남기지 않습니다.')
  await copy(app, { text: '빼는 메모' })
  await expect(panel.locator('[data-band]')).toHaveCount(0)
  expect([await calls(app), await count(page)]).toEqual([[], 1])

  await pause('10분 동안 멈추기')
  await expect(panel.locator('[data-band]')).toContainText('10분 뒤에 다시 모읍니다.')
  await copy(app, { text: '멈춘 동안' })
  await settle(page)
  expect([await calls(app), await count(page)]).toEqual([[], 1])
  await shot(panel, 'clips-paused')
  await panel.locator('[data-band]').getByRole('button', { name: '다시 모으기' }).click()
  await copy(app, { text: '다시 모은 메모' })
  await expect.poll(() => count(page)).toBe(2)

  const closed = panel.waitForEvent('close')
  await page.evaluate(() => window.snotion.lock.enable('시험-1234').then(() => window.snotion.lock.lockNow()))
  await closed
  await expect.poll(() => watching(app)).toBe(0)
  expect(await key(app)).toBe(false)
  await app.evaluate(() => (globalThis as unknown as Held).__snotionClips!.clipboard.set({ text: '잠긴 동안' }))
  await settle(page)
  await page.evaluate(() => window.snotion.lock.unlock('시험-1234'))
  await expect.poll(() => watching(app)).toBe(1)
  expect([await calls(app), await count(page), await key(app)]).toEqual([[], 2, true])

  const crash = (): Promise<void> => app.evaluate(({ BrowserWindow }) => {
    BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes('clips-watch'))?.webContents.forcefullyCrashRenderer()
  })
  const id = (): Promise<number> =>
    app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes('clips-watch'))?.id ?? 0)
  for (let i = 0; i < 3; i++) {
    const was = await id()
    await crash()
    await expect.poll(async () => { const now = await id(); return now !== 0 && now !== was }).toBe(true)
    await page.waitForTimeout(500)
  }
  await crash()
  await expect.poll(() => state(page).then((x) => x.stopped)).toBe(true)
  panel = await openPanel(s)
  await expect(panel.locator('[data-band]')).toContainText('알아채지 못하고 있어')
  await panel.getByRole('button', { name: '다시 시작' }).click()
  await expect.poll(() => watching(app)).toBe(1)
  await copy(app, { text: '다시 시작한 뒤' })
  await expect.poll(() => count(page)).toBe(3)
  expect(await touched(app)).toEqual([])
})

test('날짜 파일을 잠깐 읽지 못하면 꺼진 것이 아니라 열지 못한 것이고, 다시 시도하면 모두 돌아온다', async ({ root, start }) => {
  test.skip(process.platform === 'win32', '윈도우에서는 권한으로 읽기를 막을 수 없다')
  const first = await start()
  await turnOn(first)
  await copy(first.app, { text: '어제의 메모' })
  await expect.poll(() => count(first.page)).toBe(1)
  await first.app.close()

  const clips = join(root, 'data', '.profile', 'Clips')
  const dated = join(clips, readdirSync(clips).find((n) => n.endsWith('.clips'))!)
  const before = readFileSync(dated)
  chmodSync(dated, 0o000)
  const s = await start()
  const panel = await openPanel(s)
  await expect(panel.locator('[data-band]')).toContainText('모아 둔 것을 열지 못했습니다.')
  await expect(panel.getByRole('button', { name: '켜기', exact: true })).toHaveCount(0)
  await copy(s.app, { text: '잠긴 동안의 메모' })
  await expect.poll(() => count(s.page)).toBe(1)
  await shot(panel, 'clips-unread')
  chmodSync(dated, 0o600)
  expect(readFileSync(dated)).toEqual(before)
  await panel.locator('[data-band]').getByRole('button', { name: '다시 시도' }).click()
  await expect.poll(() => count(s.page)).toBe(2)
  await expect(panel.getByText('모아 둔 것을 열지 못했습니다.')).toHaveCount(0)
})
