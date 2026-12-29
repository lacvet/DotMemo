/** 설정·도구 대화상자와 창. OS 호출은 globalThis.__snotionOs에 기록만 된다(src/main/platform/os.ts) */
import pkg from '../../package.json' with { type: 'json' }
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { type ElectronApplication, expect, type Locator, type Page, test as base } from '@playwright/test'
import type { FakeOs } from '../../src/main/platform/os'
import { createLegacyData, IDS } from '../legacy-fixture'
import { launchApp } from './launch'

interface Session { app: ElectronApplication; page: Page; close: () => Promise<void> }
interface Kit {
  dir: string
  /** 데이터 폴더는 유지한 채 여러 번 켤 수 있다 */
  start: (o?: { background?: boolean; locked?: boolean }) => Promise<Session>
}
const test = base.extend<{ kit: Kit; seed: boolean }>({
  seed: [true, { option: true }],
  kit: async ({ seed }, use) => {
    const root = mkdtempSync(join(tmpdir(), 'snotion-settings-'))
    const dir = join(root, 'data')
    mkdirSync(dir)
    if (seed) createLegacyData(dir)
    const open = new Set<ElectronApplication>()
    const errors: string[] = []
    await use({
      dir,
      start: async ({ background, locked } = {}) => {
        if (background) process.env['SNOTION_BACKGROUND'] = '1'
        const s = await launchApp(dir).finally(() => delete process.env['SNOTION_BACKGROUND'])
        open.add(s.app)
        s.app.on('window', (p) => {
          p.on('pageerror', (e) => s.errors.push(String(e)))
          p.on('console', (m) => { if (m.type() === 'error') s.errors.push(m.text()) })
        })
        await s.page.waitForFunction((l) => (l ? !!document.querySelector('input[type=password]') : (window as { __snotionReady?: boolean }).__snotionReady), !!locked)
        return { app: s.app, page: s.page, close: async () => { open.delete(s.app); await s.app.close(); errors.push(...s.errors) } }
      }
    })
    for (const app of open) await app.close()
    rmSync(root, { recursive: true, force: true })
    expect(errors).toEqual([])
  }
})

/** 네이티브 메뉴가 보내는 것과 같은 명령 */
const command = async (s: Pick<Session, 'app' | 'page'>, id: string, arg?: string): Promise<void> => {
  const w = await s.app.browserWindow(s.page)
  await w.evaluate((x, p) => x.webContents.send('snotion:event', 'command', p), { id, arg })
}
const os = async <T,>(app: ElectronApplication, f: (o: FakeOs) => T): Promise<T> => {
  const h = await app.evaluateHandle(() => (globalThis as unknown as { __snotionOs: FakeOs }).__snotionOs)
  return h.evaluate(f) as Promise<T>
}
/** 파일·폴더 고르기 창이 정해 둔 경로를 돌려주게 한다 */
const willPick = (app: ElectronApplication, path: string): Promise<void> =>
  app.evaluate(({ dialog }, p) => { dialog.showOpenDialog = (async () => ({ canceled: false, filePaths: [p] })) as typeof dialog.showOpenDialog }, path)
/** 저장 창이 정해 둔 폴더에 제안한 이름으로 저장하게 한다 */
const willSave = (app: ElectronApplication, dir: string): Promise<void> =>
  app.evaluate(({ dialog }, d) => {
    dialog.showSaveDialog = (async (...a: unknown[]) => ({ canceled: false, filePath: `${d}/${(a.at(-1) as { defaultPath: string }).defaultPath.split(/[\\/]/).at(-1)}` })) as typeof dialog.showSaveDialog
  }, dir)
/** SNOTION_SHOTS 폴더를 주면 화면을 저장한다 */
const shot = async (page: Page, name: string): Promise<void> => { if (!process.env['SNOTION_SHOTS']) return; await page.waitForTimeout(400); await page.screenshot({ path: join(process.env['SNOTION_SHOTS'], `${name}.png`) }) }
const openSettings = async (s: Session, section: string): Promise<Locator> => {
  await command(s, 'settings')
  const d = s.page.getByRole('dialog', { name: '설정' })
  await d.getByRole('navigation', { name: '설정 분류' }).getByRole('button', { name: section, exact: true }).click()
  return d
}
const pick = async (s: Session, scope: Locator, label: string, option: string): Promise<void> => {
  await scope.getByRole('button', { name: label, exact: true }).click()
  await s.page.getByRole('menuitem', { name: option, exact: true }).click()
}

test('설정을 바꾸면 바로 적용되고 다시 켜도 남는다', async ({ kit }) => {
  const s = await kit.start()
  const d = await openSettings(s, '모양')
  await d.getByRole('radio', { name: 'Nord' }).click()
  await expect(s.page.locator('html')).toHaveAttribute('data-theme', 'nord')
  await pick(s, d, '화면 글자 크기', '16px')
  await expect.poll(() => s.page.evaluate(() => document.documentElement.style.getPropertyValue('--ui-size'))).toBe('16px')
  await d.getByRole('navigation').getByRole('button', { name: '일반' }).click()
  await d.getByRole('switch', { name: '로그인할 때 시작' }).click()
  await expect(d.getByRole('switch', { name: '로그인할 때 시작' })).toBeChecked()
  expect(await os(s.app, (o) => o.login)).toBe(true)
  await s.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.setBounds({ x: 60, y: 60, width: 900, height: 640 }))
  await s.page.waitForTimeout(600)
  await s.close()

  const again = await kit.start()
  await expect(again.page.locator('html')).toHaveAttribute('data-theme', 'nord')
  expect(await again.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.getSize())).toEqual([900, 640])
  const e = await openSettings(again, '모양')
  await expect(e.getByRole('radio', { name: 'Nord' })).toBeChecked()
  await expect(e.getByRole('button', { name: '화면 글자 크기' })).toHaveText('16px')
})

test('설정을 이름으로 찾는다', async ({ kit }) => {
  const s = await kit.start()
  const d = await openSettings(s, '일반')
  const find = d.getByLabel('설정 찾기')
  await find.fill('휴지통 비우기')
  await expect(d.getByText('휴지통 자동 비우기')).toBeVisible()
  await expect(d.getByText('로그인할 때 시작')).toBeHidden()
  await find.fill('명령 팔레트')
  await expect(d.locator('[data-command="command_palette"]')).toBeVisible()
  await find.fill('없는설정')
  await expect(d.getByText('‘없는설정’에 맞는 설정이 없습니다.')).toBeVisible()
})

test('단축키를 바꾸고, 겹치면 서로 바꾸고, 기본값으로 되돌린다', async ({ kit }) => {
  const s = await kit.start()
  const d = await openSettings(s, '단축키')
  const row = (id: string): Locator => d.locator(`[data-command="${id}"]`)
  const key = (id: string): Locator => row(id).getByRole('button', { name: /단축키/ })
  await d.getByRole('button', { name: '모두 기본값으로' }).click() // 견본 데이터의 사용자 단축키를 치운다
  await key('go_tasks').click()
  await s.page.keyboard.press('ControlOrMeta+Shift+K')
  await expect(key('go_tasks')).toHaveText(process.platform === 'darwin' ? '⇧⌘K' : 'Ctrl+Shift+K')
  await key('go_home').click()
  await s.page.keyboard.press('ControlOrMeta+Shift+K')
  await expect(d.getByRole('alert')).toContainText('할 일')
  await d.getByRole('button', { name: '서로 바꾸기' }).click()
  await expect(key('go_tasks')).toHaveText(process.platform === 'darwin' ? '⇧⌘O' : 'Ctrl+Shift+O')
  // 기록 중 Esc는 대화상자를 닫지 않는다
  await key('go_home').click()
  await s.page.keyboard.press('Escape')
  await expect(d).toBeVisible()
  await s.page.keyboard.press('Escape')
  await expect(d).toBeHidden()
  await s.page.keyboard.press('ControlOrMeta+Shift+O')
  await expect(s.page.getByRole('heading', { name: '할 일' }).first()).toBeVisible()
  await s.close()

  const again = await kit.start()
  const e = await openSettings(again, '단축키')
  await expect(e.locator('[data-command="go_home"]').getByRole('button', { name: /단축키/ })).toHaveText(process.platform === 'darwin' ? '⇧⌘K' : 'Ctrl+Shift+K')
  await e.getByRole('button', { name: '모두 기본값으로' }).click()
  await expect(e.getByRole('button', { name: '모두 기본값으로' })).toBeDisabled()
})

test('전역 단축키 등록에 실패하면 이유를 보여 주고 이전 값을 유지한다', async ({ kit }) => {
  const s = await kit.start()
  await os(s.app, (o) => o.busy.push('CommandOrControl+Alt+J', 'Command+Alt+J', 'Control+Alt+J', 'Alt+Command+J', 'Alt+Control+J'))
  const d = await openSettings(s, '일반')
  const key = d.getByRole('button', { name: /전역 빠른 메모 단축키/ })
  const before = await key.innerText()
  await key.click()
  await s.page.keyboard.press('ControlOrMeta+Alt+J')
  await expect(d.getByRole('alert')).toContainText('다른 프로그램')
  await expect(key).toHaveText(before)
  await key.click()
  await s.page.keyboard.press('ControlOrMeta+Alt+U')
  await expect(d.getByRole('alert')).toBeHidden()
  await expect(key).not.toHaveText(before)
  // 전에 쓰던 조합은 풀고, 새 조합과 화면 캡처의 것만 남는다
  expect((await os(s.app, (o) => Object.keys(o.shortcuts))).map((k) => k.split('+').at(-1)).sort()).toEqual(['U', 'X'])
})

test('빠른 메모를 오늘 기록과 새 기록에 남기고, 닫아도 쓰던 내용을 지킨다', async ({ kit }) => {
  const s = await kit.start()
  const [w] = await Promise.all([s.app.waitForEvent('window'), os(s.app, (o) => Object.values(o.shortcuts)[0]!())])
  const text = w.getByLabel('메모 내용')
  const visible = (): Promise<boolean> => s.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((x) => x.webContents.getURL().endsWith('#capture'))!.isVisible())
  await expect.poll(visible).toBe(true)
  await text.fill('전화 메모')
  await w.keyboard.press('Escape')
  await expect.poll(visible).toBe(false)
  await os(s.app, (o) => Object.values(o.shortcuts)[0]!())
  await expect.poll(visible).toBe(true)
  await expect(text).toHaveValue('전화 메모')
  await w.keyboard.press('ControlOrMeta+Enter')
  await expect.poll(visible).toBe(false)
  const today = await s.page.evaluate(() => window.snotion.entries.ensureToday())
  expect(today.content).toMatch(/> ⚡ \d\d:\d\d\r?\n\r?\n전화 메모$/)

  await os(s.app, (o) => Object.values(o.shortcuts)[0]!())
  await expect(text).toHaveValue('')
  await pick({ ...s, page: w }, w.locator('body'), '저장할 곳', '새 기록')
  await pick({ ...s, page: w }, w.locator('body'), '프로젝트', 'ORB 업무')
  await text.fill('새 기록 제목\n둘째 줄')
  await w.getByRole('button', { name: '저장', exact: true }).click()
  await expect.poll(visible).toBe(false)
  const made = await s.page.evaluate(() => window.snotion.entries.findByTitle('새 기록 제목'))
  expect(made?.projectId).toBe(IDS.projA)
})

test('기록을 별도 창으로 열고 그 창에서 도구를 쓴다', async ({ kit }) => {
  const s = await kit.start()
  const [w] = await Promise.all([s.app.waitForEvent('window'), s.page.evaluate((id) => window.snotion.window.openEntry(id), IDS.e2)])
  await expect(w.getByText('설계 문서').first()).toBeVisible()
  await expect.poll(() => w.title()).toBe('설계 문서')
  await w.waitForFunction(() => (window as { __snotionReady?: boolean }).__snotionReady)
  await command({ app: s.app, page: w }, 'export')
  await expect(w.getByRole('dialog', { name: '내보내기' })).toBeVisible()
  await w.keyboard.press('Escape')
  await command({ app: s.app, page: w }, 'print')
  await expect.poll(() => os(s.app, (o) => o.printed)).toBe(1)
  // 같은 기록은 새 창을 만들지 않고, 닫으면 그 창만 사라진다
  await s.page.evaluate((id) => window.snotion.window.openEntry(id), IDS.e2)
  expect(s.app.windows()).toHaveLength(2)
  await Promise.all([w.waitForEvent('close'), w.evaluate(() => void window.snotion.window.close())])
  expect(s.app.windows()).toHaveLength(1)
})

test('잠그기 직전에 별도 창에서 쓴 글과 탭 상태도 저장한다', async ({ kit }) => {
  const s = await kit.start()
  await s.page.evaluate(() => window.snotion.lock.enable('test-1234'))
  const [w] = await Promise.all([s.app.waitForEvent('window'), s.page.evaluate((id) => window.snotion.window.openEntry(id), IDS.e2)])
  await w.waitForFunction(() => (window as { __snotionReady?: boolean }).__snotionReady)
  await w.locator('.ProseMirror p').last().click()
  await w.keyboard.press('End')
  await w.keyboard.type(' 잠그기 직전')
  await command(s, 'sidebar_toggle')
  await command(s, 'lock')
  await expect(s.page.getByLabel('비밀번호')).toBeVisible()
  await expect(w.locator('.ProseMirror')).toHaveCount(0)
  await s.page.getByLabel('비밀번호').fill('test-1234')
  await s.page.keyboard.press('Enter')
  await expect(s.page.getByLabel('비밀번호')).toBeHidden()
  const read = (id: string): Promise<string | undefined> => s.page.evaluate((x) => window.snotion.entries.get(x).then((e) => e?.content), id)
  expect(await read(IDS.e2)).toContain('잠그기 직전')
  await expect.poll(() => s.page.evaluate(() => window.snotion.settings.all().then((x) => JSON.parse(x['v5_sidebar'] || '{}').open))).toBe(false)
})

test('지난 알림을 한 번 알리고, 완료와 다시 알림을 처리한다', async ({ kit }) => {
  const first = await kit.start()
  await first.page.evaluate(async (id) => {
    const r = window.snotion.reminders
    for (const x of await r.list()) await r.remove(x.id)
    await r.create({ title: '지난 알림', remindAt: new Date(Date.now() - 3_600_000).toISOString(), entryId: id })
  }, IDS.e1)
  // 새 기능 창이 알림을 가리지 않도록 이미 본 것으로 해 둔다
  await first.page.evaluate((v) => window.snotion.settings.setMany({ onboarding_completed: 'true', last_seen_version: v }), pkg.version)
  await first.close()

  const s = await kit.start({ background: true })
  const card = s.page.getByRole('alert', { name: '알림: 지난 알림' })
  await expect(card).toBeVisible({ timeout: 15_000 })
  expect(await os(s.app, (o) => o.notes.map((n) => n.title))).toEqual(['지난 알림'])
  await card.getByRole('button', { name: '5분 뒤' }).click()
  await expect(card).toBeHidden()
  const [next] = await s.page.evaluate(() => window.snotion.reminders.list())
  expect(new Date(next!.remindAt).getTime() - Date.now()).toBeGreaterThan(4 * 60_000)
  await command(s, 'reminders')
  const d = s.page.getByRole('dialog', { name: '알림' })
  await d.getByRole('checkbox', { name: '지난 알림 완료' }).click()
  await expect(d.getByText('예정된 알림이 없습니다')).toBeVisible()
  await d.getByLabel('알림 내용').fill('내일 할 일')
  await d.getByRole('button', { name: '내일 오전 9시' }).click()
  await d.getByRole('button', { name: '알림 추가' }).click()
  await expect(d.getByText('내일 할 일')).toBeVisible()
})

test('시간을 정한 일을 한 번 알리고, 누르면 그 줄로 간다. 잠긴 동안에는 제목을 숨긴다', async ({ kit }) => {
  const clock = (minutes: number): string => new Date(Date.now() + minutes * 60_000).toTimeString().slice(0, 5)
  const day = (minutes: number): string => new Date(Date.now() + minutes * 60_000).toLocaleDateString('sv')
  const first = await kit.start()
  await first.page.evaluate((v) => window.snotion.settings.setMany({ onboarding_completed: 'true', last_seen_version: v }), pkg.version)
  await first.page.evaluate(async () => { for (const x of await window.snotion.reminders.list()) await window.snotion.reminders.remove(x.id) })
  const id = await first.page.evaluate((d) => window.snotion.entries.create(d).then((e) => e.id), { title: '업무 메모', entryDate: day(0), content: `${'줄\n\n'.repeat(80)}- [ ] 업체 전화 ${clock(6)} >${day(6)}` })
  await first.close()

  const s = await kit.start({ background: true })
  const read = (): Promise<unknown> => s.page.evaluate((x) => window.snotion.entries.get(x).then((e) => [e?.content, e?.updatedAt]), id)
  const before = await read()
  const card = s.page.getByRole('alert', { name: '곧 시작: 업체 전화' })
  await expect(card).toContainText(/[56]분 뒤 \d\d:\d\d · 업무 메모/)
  await expect(card.getByRole('button')).toHaveCount(2)
  const notes = (): Promise<{ title: string; body: string }[]> => os(s.app, (o) => o.notes.map((n) => ({ title: n.title, body: n.body })))
  expect(await notes()).toEqual([{ title: '업체 전화', body: expect.stringMatching(/^[56]분 뒤 \d\d:\d\d\n업무 메모$/) }])
  await card.getByRole('button', { name: '기록 열기' }).click()
  await expect(card).toBeHidden()
  await expect(s.page.locator('.prose li', { hasText: '업체 전화' })).toBeInViewport()
  await command(s, 'go_home')
  await os(s.app, (o) => o.notes[0]!.onClick?.())
  await expect(s.page.locator('.prose li', { hasText: '업체 전화' })).toBeInViewport()
  expect(await read()).toEqual(before)

  // 알릴 때가 이미 지난 일을 새로 적으면 알리지 않는다
  await s.page.evaluate((d) => window.snotion.entries.create(d), { title: '급한 회의', entryDate: day(3), startTime: clock(3) })
  await s.page.waitForTimeout(1500)
  expect(await notes()).toHaveLength(1)
  await s.close()

  // 다시 켜도 되풀이하지 않고, 잠긴 동안에는 제목이 보이지 않는다
  const third = await kit.start()
  await third.page.evaluate((d) => window.snotion.entries.create(d), { title: '비밀 회의', entryDate: day(8), startTime: clock(8) })
  await third.page.evaluate(() => window.snotion.lock.enable('test-1234'))
  await third.close()
  const l = await kit.start({ background: true, locked: true })
  await expect.poll(() => os(l.app, (o) => o.notes.map((n) => `${n.title} ${n.body}`))).toEqual(['DotMemo 알림 알림 1건이 있습니다. 잠금을 해제하면 내용을 볼 수 있습니다.'])
  await l.page.getByLabel('비밀번호').fill('test-1234')
  await l.page.keyboard.press('Enter')
  await expect(l.page.getByRole('alert', { name: '곧 시작: 비밀 회의' })).toBeVisible()
})

test('상태를 확인하고 복사하며, 알림이 안 되면 이유를 보여 준다', async ({ kit }) => {
  const s = await kit.start()
  await os(s.app, (o) => { o.noteError = '알림이 꺼져 있음'; o.startMenu = 'missing' })
  await command(s, 'settings')
  const d = s.page.getByRole('dialog', { name: '설정' })
  await d.getByRole('textbox', { name: '설정 찾기' }).or(d.getByPlaceholder(/찾기|검색/)).first().fill('상태 확인')
  const status = d.getByLabel('상태', { exact: true })
  await expect(status).toContainText(pkg.version)
  await d.getByRole('button', { name: '알림 시험' }).click()
  await expect(status).toContainText(/마지막 알림실패 · \d+월/)
  await expect(s.page.getByText('알림을 띄우지 못했습니다.')).toBeVisible()
  expect(await os(s.app, (o) => o.notes.map((n) => n.title))).toEqual(['DotMemo 알림 시험'])
  await d.getByRole('button', { name: '시작 메뉴에 바로가기 만들기' }).click()
  await expect(d.getByRole('button', { name: '시작 메뉴에 바로가기 만들기' })).toHaveCount(0)
  await d.getByRole('button', { name: '결과 복사' }).click()
  await expect(s.page.getByText('상태를 복사했습니다.')).toBeVisible()
  const text = await s.app.evaluate(({ clipboard }) => clipboard.readText())
  expect(text).toContain(`앱: ${pkg.version}`)
  // 기록의 제목과 폴더 이름은 넣지 않는다
  expect(text).not.toContain(kit.dir)
  expect(text).not.toContain('ORB 업무')
})

test('템플릿과 스니펫을 만들고 고치고 되살린다', async ({ kit }) => {
  const s = await kit.start()
  await command(s, 'templates')
  const d = s.page.getByRole('dialog', { name: '템플릿', exact: true })
  await d.getByRole('button', { name: '새 템플릿' }).click()
  await s.page.getByRole('textbox', { name: '새 템플릿' }).fill('시험 양식')
  await s.page.keyboard.press('Enter')
  await expect(d.getByLabel('템플릿 이름')).toHaveValue('시험 양식')
  await d.getByRole('radio', { name: '편집' }).click()
  await d.getByLabel('템플릿 내용').fill('# {{연도}}년 정리')
  await d.getByRole('radio', { name: '미리보기' }).click()
  await expect(d.getByText(`${new Date().getFullYear()}년 정리`)).toBeVisible()
  await d.getByRole('button', { name: '더 보기' }).click()
  await s.page.getByRole('menuitem', { name: '지우기' }).click()
  await expect(d.getByRole('button', { name: '시험 양식' })).toBeHidden()
  await s.page.getByRole('button', { name: '실행 취소' }).click()
  await expect(d.getByRole('button', { name: '시험 양식' })).toBeVisible()
  await d.getByRole('button', { name: '시험 양식' }).click()
  // 대화상자가 포커스를 가두어도 키보드로 되돌릴 수 있다
  await d.getByRole('button', { name: '더 보기' }).click()
  await s.page.getByRole('menuitem', { name: '지우기' }).click()
  await expect(d.getByRole('button', { name: '시험 양식' })).toBeHidden()
  await s.page.keyboard.press('ControlOrMeta+z')
  await expect(d.getByRole('button', { name: '시험 양식' })).toBeVisible()
  await d.getByRole('button', { name: '시험 양식' }).click()
  await d.getByRole('button', { name: '이 템플릿으로 새 기록' }).click()
  await expect(d).toBeHidden()
  await expect.poll(() => s.page.evaluate(() => window.snotion.entries.list({ sort: 'createdAt', limit: 1 }).then(([e]) => window.snotion.entries.get(e!.id)).then((e) => e?.content))).toBe(`# ${new Date().getFullYear()}년 정리`)

  await (await openSettings(s, '편집기')).getByRole('button', { name: '스니펫 관리…' }).click()
  const n = s.page.getByRole('dialog', { name: '스니펫', exact: true })
  await n.getByRole('button', { name: '새 스니펫' }).click()
  await s.page.getByRole('textbox', { name: '새 스니펫' }).fill('인사')
  await s.page.keyboard.press('Enter')
  await n.getByLabel('인사 스니펫 내용').fill('안녕하세요')
  await n.getByRole('button', { name: '닫기' }).click()
  await expect.poll(() => s.page.evaluate(() => window.snotion.snippets.all().then((x) => x['인사']))).toBe('안녕하세요')
})

test('데이터 폴더를 바꾸면 복사한 뒤 다시 시작하고 원본을 남긴다', async ({ kit }) => {
  const s = await kit.start()
  const target = join(kit.dir, '..', 'moved')
  mkdirSync(target)
  await willPick(s.app, target)
  const d = await openSettings(s, '데이터')
  const closed = s.app.waitForEvent('close')
  await d.getByRole('button', { name: '폴더 바꾸기…' }).click()
  await closed
  const found = [target, join(target, 'SNotion')].find((x) => existsSync(join(x, 'snotion.db')))
  expect(found).toBeTruthy()
  expect(existsSync(join(found!, 'attachments', IDS.e1, '그림 1.png'))).toBe(true)
  expect(existsSync(join(kit.dir, 'snotion.db'))).toBe(true)
})

test('백업 설정이 한 분류에 모여 있고, 접힌 것도 찾아진다', async ({ kit }) => {
  const s = await kit.start()
  const set = (values: Record<string, string>): Promise<void> => s.page.evaluate((v) => window.snotion.settings.setMany(v), values)
  const get = (key: string): Promise<string | undefined> => s.page.evaluate((k) => window.snotion.settings.all().then((x) => x[k]), key)
  const d = await openSettings(s, '백업')
  await expect(d.getByRole('button', { name: '지금 백업…' })).toBeVisible()
  await expect(d.getByRole('button', { name: '폴더 고르기…' })).toBeVisible()
  await expect(d.getByRole('button', { name: '자동 백업 주기' })).toBeHidden()
  const more = d.getByRole('button', { name: /^자세한 설정/ })
  await expect(more).toHaveText('자세한 설정')
  // 예전 앱과 함께 쓰는 값을 그대로 읽고 쓴다
  await set({ auto_backup_enabled: 'true', auto_backup_interval_hours: '6', auto_backup_max_count: '14', backup_split_enabled: 'false' })
  await expect(more).toHaveText('자세한 설정6시간마다 · 14개 남김 · 나누지 않음')
  await shot(s.page, 'backup-settings')
  await more.click()
  await expect(d.getByRole('button', { name: '자동 백업 주기' })).toHaveText('6시간마다')
  await pick(s, d, '자동 백업 주기', '1일마다')
  await expect.poll(() => get('auto_backup_interval_hours')).toBe('24')
  await shot(s.page, 'backup-settings-more')

  const find = d.getByRole('textbox', { name: '설정 찾기' })
  for (const [words, row] of [['한 곳 더', '한 곳 더 저장'], ['외장 디스크', '한 곳 더 저장'], ['나누기', '큰 백업 나누기'], ['보관 기간', '자동 백업 보관 기간']] as const) {
    await find.fill(words)
    await expect(d.getByText(row, { exact: true }).first()).toBeVisible()
  }
  await s.page.keyboard.press('Escape')

  // 백업 창에서 설정으로 가면 그 분류가 열린다
  await command(s, 'backup')
  const b = s.page.getByRole('dialog', { name: '백업 및 복원' })
  await expect(b.getByText('한 곳 더 저장')).toBeVisible()
  await b.getByRole('button', { name: '자동 백업 설정' }).click()
  await expect(d.getByRole('switch', { name: '자동 백업' })).toBeChecked()
})

test('첨부가 백업되지 않는다는 알림은 한 번만 뜬다', async ({ kit }) => {
  const s = await kit.start()
  const hint = s.page.getByText('첨부 파일은 저절로 백업되지 않습니다.')
  await expect(hint).toBeVisible()
  await shot(s.page, 'backup-hint')
  await s.page.evaluate(() => window.snotion.settings.set('auto_backup_enabled', 'true'))
  await expect(hint).toBeHidden()
  await s.page.evaluate(() => window.snotion.settings.set('auto_backup_enabled', 'false'))
  await expect(hint).toBeVisible()
  await s.page.getByRole('status').filter({ has: hint }).getByRole('button', { name: '닫기' }).click()
  await expect(hint).toBeHidden()
  await s.close()

  const again = await kit.start()
  await again.page.waitForTimeout(800)
  await expect(again.page.getByText('첨부 파일은 저절로 백업되지 않습니다.')).toBeHidden()
})

test('백업하고 기록을 지운 뒤 그 백업으로 되돌린다', async ({ kit }) => {
  const s = await kit.start()
  const out = join(kit.dir, '..', 'out')
  mkdirSync(out)
  await willSave(s.app, out)
  await command(s, 'backup')
  const d = s.page.getByRole('dialog', { name: '백업 및 복원' })
  await d.getByRole('button', { name: '지금 백업…' }).click()
  await expect(s.page.getByText(/^백업했습니다: .+\.zip$/)).toBeVisible({ timeout: 15_000 })
  const [file] = readdirSync(out)
  expect(file).toMatch(/\.zip$/)
  await s.page.evaluate((id) => window.snotion.entries.remove([id]), IDS.e1)
  await willPick(s.app, join(out, file!))
  await d.getByRole('button', { name: '파일에서 복원…' }).click()
  await s.page.getByRole('dialog', { name: '이 백업으로 복원할까요?' }).getByRole('button', { name: '복원', exact: true }).click()
  const done = s.page.getByRole('dialog', { name: '복원했습니다' })
  await expect(done).toBeVisible({ timeout: 15_000 })
  await done.getByRole('button', { name: '확인' }).click()
  expect(await s.page.evaluate((id) => window.snotion.entries.get(id).then((e) => e?.deletedAt ?? null), IDS.e1)).toBeNull()
})

test('기록을 파일로 내보내고 보고서를 기록으로 남긴다', async ({ kit }) => {
  const s = await kit.start()
  const out = join(kit.dir, '..', 'out')
  mkdirSync(out)
  await willSave(s.app, out)
  await command(s, 'open_entry', IDS.e2)
  await command(s, 'export')
  const d = s.page.getByRole('dialog', { name: '내보내기' })
  await d.getByRole('radio', { name: 'Word' }).click()
  await d.getByRole('button', { name: '내보내기…' }).click()
  await expect.poll(() => readdirSync(out), { timeout: 15_000 }).toEqual(['2026-04-07_설계 문서.docx'])
  await expect(d).toBeHidden()

  await command(s, 'report')
  const r = s.page.getByRole('region', { name: '보고서', exact: true })
  await expect(r.getByRole('heading', { name: '주간 보고서' })).toBeVisible()
  await r.getByRole('radio', { name: '월간' }).click()
  await expect(r.getByText('활동 일수')).toBeVisible()
  await willSave(s.app, out)
  await r.getByRole('button', { name: 'Word로 저장' }).click()
  await expect.poll(() => readdirSync(out).filter((f) => f.startsWith('월간 보고서')).length, { timeout: 15_000 }).toBe(1)
  await r.getByRole('button', { name: '기록으로 남기기' }).click()
  await expect(s.page.getByRole('textbox', { name: '제목', exact: true })).toHaveValue(/^월간 보고서 \d{4}년 \d{2}월$/)
})

test('도구 대화상자가 모두 열리고 Esc로 닫힌다', async ({ kit }) => {
  const s = await kit.start()
  await command(s, 'open_entry', IDS.e1)
  for (const [id, name] of [['import_md', '가져오기'], ['export', '내보내기'], ['snapshots', /버전 기록/], ['templates', '템플릿'], ['reminders', '알림'], ['backup', '백업 및 복원'], ['cheatsheet', '단축키 모음'], ['shortcut_guide', '사용자 가이드'], ['whats_new', '새로운 기능'], ['mind_map', '마인드맵']] as const) {
    await command(s, id)
    const d = s.page.getByRole('dialog', { name })
    await expect(d).toBeVisible()
    await s.page.keyboard.press('Escape')
    await expect(d).toBeHidden()
  }
  await command(s, 'focus_timer')
  await expect(s.page.getByRole('region', { name: '집중 타이머' })).toContainText('25:00')
})

test('열려 있는 창에서 다른 창으로 바로 넘어가도 열린다', async ({ kit }) => {
  const s = await kit.start()
  await command(s, 'new_from_template')
  await s.page.getByRole('dialog', { name: '템플릿으로 새 기록' }).getByRole('button', { name: '템플릿 관리' }).click()
  await expect(s.page.getByRole('dialog', { name: '템플릿', exact: true })).toBeVisible()
  // 메뉴 막대의 명령은 창이 떠 있어도 온다
  for (const [id, name] of [['cheatsheet', '단축키 모음'], ['backup', '백업 및 복원'], ['import_md', '가져오기']] as const) {
    await command(s, id)
    await expect(s.page.getByRole('dialog', { name })).toBeVisible()
  }
})

test.describe('빈 데이터 폴더', () => {
  test.use({ seed: false })

  test('첫 실행에서 구버전 폴더를 가져온다', async ({ kit }) => {
    const legacy = join(kit.dir, '..', 'legacy')
    mkdirSync(legacy)
    createLegacyData(legacy)
    const s = await kit.start({ background: true })
    await willPick(s.app, legacy)
    await s.page.getByRole('dialog', { name: 'DotMemo 시작하기' }).getByRole('button', { name: /기존 데이터 가져오기/ }).click()
    const d = s.page.getByRole('dialog', { name: '기존 데이터 가져오기' })
    await d.getByRole('button', { name: /폴더에서 고르기/ }).click()
    await expect(d.getByRole('radio', { name: /합치기/ })).toBeChecked()
    await d.getByRole('button', { name: '가져오기', exact: true }).click()
    const done = s.page.getByRole('dialog', { name: '가져왔습니다' })
    await expect(done).toBeVisible()
    // 가져온 데이터의 백업 설정은 바꾸지 않는다
    await expect(done.getByRole('switch', { name: '자동 백업' })).toHaveCount(0)
    await done.getByRole('button', { name: '시작하기' }).click()
    await expect.poll(() => s.page.evaluate(() => window.snotion.entries.findByTitle('설계 문서').then((e) => e?.title))).toBe('설계 문서')
    await s.close()

    const again = await kit.start({ background: true })
    await again.page.waitForTimeout(800)
    await expect(again.page.getByRole('dialog')).toHaveCount(0)
  })

  for (const on of [true, false])
    test(`새로 시작하면 자동 백업을 ${on ? '켠다' : '켜지 않을 수 있다'}`, async ({ kit }) => {
      const s = await kit.start({ background: true })
      await s.page.getByRole('dialog', { name: 'DotMemo 시작하기' }).getByRole('button', { name: /새로 시작/ }).click()
      const d = s.page.getByRole('dialog', { name: '준비되었습니다' })
      const box = d.getByRole('switch', { name: '자동 백업' })
      await expect(box).toBeChecked()
      await shot(s.page, 'onboarding')
      const auto = (): Promise<string | undefined> => s.page.evaluate(() => window.snotion.settings.all().then((x) => x['auto_backup_enabled']))
      expect(await auto()).not.toBe('true')
      if (!on) await box.click()
      await d.getByRole('button', { name: '시작하기' }).click()
      await expect(d).toBeHidden()
      if (on) await expect.poll(auto).toBe('true')
      else expect(await auto()).not.toBe('true')
    })

  test('잠금을 켜면 다시 켤 때 비밀번호를 묻고, 맞아야 열린다', async ({ kit }) => {
    const s = await kit.start()
    const d = await openSettings(s, '보안')
    await d.getByRole('button', { name: '잠금 켜기' }).click()
    await d.getByLabel('새 비밀번호', { exact: true }).fill('test-1234')
    await d.getByLabel('새 비밀번호 확인').fill('test-9999')
    await d.getByRole('button', { name: '잠금 켜기' }).click()
    await expect(d.getByRole('alert')).toContainText('서로 다릅니다')
    await d.getByLabel('새 비밀번호 확인').fill('test-1234')
    await d.getByRole('button', { name: '잠금 켜기' }).click()
    await d.getByRole('button', { name: '지금 잠그기' }).click()
    const input = s.page.getByLabel('비밀번호')
    await expect(input).toBeVisible()
    await expect(s.page.getByRole('dialog')).toHaveCount(0)
    expect(await s.page.evaluate(() => window.snotion.entries.list().then(() => '열림', () => '막힘'))).toBe('막힘')
    await s.close()

    const again = await kit.start({ locked: true })
    const pw = again.page.getByLabel('비밀번호')
    await pw.fill('틀린 값')
    await again.page.keyboard.press('Enter')
    await expect(again.page.getByRole('alert')).toContainText('맞지 않습니다')
    await pw.fill('test-1234')
    await again.page.keyboard.press('Enter')
    await expect(pw).toBeHidden()
    const e = await openSettings(again, '보안')
    await e.getByRole('button', { name: '잠금 끄기' }).click()
    await e.getByLabel('지금 비밀번호').fill('test-1234')
    await e.getByRole('button', { name: '잠금 끄기' }).click()
    await expect(e.getByRole('button', { name: '잠금 켜기' })).toBeVisible()
  })
})
