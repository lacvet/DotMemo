/** 갑자기 끝나거나 단축키로 화면을 떠날 때 방금 쓴 글이 남는지 본다 */
import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { type ElectronApplication, expect, type Page, test } from '@playwright/test'
import { createLegacyData, IDS } from '../legacy-fixture'
import { launchApp, launchArgs } from './launch'

let dir: string
let app: ElectronApplication | undefined
test.beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'snotion-crash-'))
  createLegacyData(dir)
})
test.afterEach(async () => {
  await app?.close()
  rmSync(dir, { recursive: true, force: true })
})
async function start(): Promise<Page> {
  const s = await launchApp(dir)
  app = s.app
  await s.page.waitForFunction(() => (window as { __snotionReady?: boolean }).__snotionReady)
  return s.page
}
const openNote = (p: Page): Promise<void> => p.getByRole('tree').getByRole('treeitem', { name: '설계 문서', exact: true }).click()
const body = (p: Page): Promise<string> => p.evaluate((id) => window.snotion.entries.get(id).then((e) => e!.content), IDS.e2)
const drafts = (p: Page): Promise<string[]> => p.evaluate(() => window.snotion.drafts.pending().then((l) => l.map((d) => d.content)))
/** 초안이 남을 때까지 쉬지 않고 친다 */
async function typeUntilDraft(p: Page, name: string, had: string[]): Promise<void> {
  await p.locator('[data-body] [contenteditable="true"]').click()
  await p.keyboard.press('ControlOrMeta+ArrowDown')
  for (let i = 0; i < 100; i++) {
    await p.keyboard.type(` ${name}${i}`, { delay: 15 })
    if ((await drafts(p)).some((d) => !had.includes(d))) return
  }
  throw new Error('초안이 남지 않았습니다.')
}

test('갑자기 끝난 뒤 알림을 보기 전에 이어 써도 저장하지 못한 글을 복구한다', async () => {
  let p = await start()
  await p.evaluate(() => window.snotion.settings.set('startup_entry_behavior', 'none'))
  await openNote(p)
  await typeUntilDraft(p, '앞', [])
  const lost = (await drafts(p))[0]!
  expect(lost).toContain('앞0')
  expect(await body(p)).not.toContain('앞0')
  const gone = new Promise((r) => app!.process().once('exit', r))
  app!.process().kill('SIGKILL')
  await gone

  p = await start()
  await expect(p.getByText(/저장하지 못한 내용이 있는 기록 1개/)).toBeVisible()
  await openNote(p)
  await typeUntilDraft(p, '뒤', [lost])
  await expect.poll(() => body(p)).toContain('뒤0')
  await p.getByRole('button', { name: '확인하기' }).click()
  await p.getByRole('dialog').getByRole('button', { name: '복구' }).click()
  await expect.poll(() => body(p)).toBe(lost)
  // 이어 쓴 글은 버전 기록에 있다
  expect(await p.evaluate((id) => window.snotion.snapshots.list(id).then((l) => l.map((v) => v.content).join('\n')), IDS.e2)).toContain('뒤0')
})

test('속성을 적다가 단축키로 다른 화면에 가도 적은 값이 남는다', async () => {
  const p = await start()
  const ids = await p.evaluate(async () => {
    const add = async (name: string, type: 'text' | 'number'): Promise<string> => (await window.snotion.properties.saveDef({ name, type, projectId: null, options: [] })).id
    return { 담당: await add('담당', 'text'), 금액: await add('금액', 'number') }
  })
  const value = (name: '담당' | '금액'): Promise<unknown> => p.evaluate(([e, d]) => window.snotion.properties.values([e!]).then((v) => v[e!]?.[d!]), [IDS.e2, ids[name]])
  for (const [name, text, want, key] of [['담당', '김 대리', '김 대리', 'ControlOrMeta+['], ['금액', '1200', 1200, 'ControlOrMeta+Shift+O']] as const) {
    await openNote(p)
    await p.getByRole('textbox', { name, exact: true }).click()
    await p.keyboard.type(text)
    await p.keyboard.press(key)
    await expect(p.getByRole('textbox', { name: '제목', exact: true })).toHaveCount(0)
    await expect.poll(() => value(name)).toBe(want)
  }
})

test('주간 시간표에 할 일을 적다가 단축키로 다른 화면에 가도 할 일이 남는다', async () => {
  const p = await start()
  await p.keyboard.press('ControlOrMeta+Shift+C')
  await p.getByRole('radio', { name: '주', exact: true }).click()
  await p.getByRole('button', { name: /에 추가$/ }).nth(2).click()
  await p.keyboard.type('견적 보내기')
  await p.keyboard.press('ControlOrMeta+Shift+O')
  await expect.poll(() => p.evaluate(() => window.snotion.tasks.list({ from: '2000-01-01', to: '2999-12-31' }).then((l) => l.filter((t) => t.text.includes('견적 보내기')).length))).toBe(1)
})

/** 표 보기를 저장해 두고 연다 */
async function openTable(p: Page): Promise<void> {
  await p.evaluate(() => window.snotion.views.save({ id: 'v-table', scope: 'all', name: '표', type: 'table', config: {}, sortOrder: 0 }))
  await p.getByRole('navigation', { name: '사이드바' }).getByRole('button', { name: '모든 기록', exact: true }).first().click()
  await p.getByTestId('table-scroller').waitFor()
}
const cell = (p: Page, field: string): Promise<void> => p.locator(`[role="row"][data-entry-id="${IDS.e2}"] [data-field="${field}"]`).evaluate((el) => (el as HTMLElement).focus())
/** 맥의 메뉴 단축키는 적던 칸을 거치지 않고 바로 화면을 옮긴다 */
const goToday = (): Promise<void> => app!.evaluate(({ Menu, BrowserWindow }) => {
  const item = Menu.getApplicationMenu()!.items.flatMap((m) => m.submenu?.items ?? []).find((m) => m.label.startsWith('오늘'))!
  item.click(undefined, BrowserWindow.getAllWindows()[0], undefined)
})

test('표에서 적다가 메뉴로 다른 화면에 가도 적은 값이 남고, Esc로 그만두면 남지 않는다', async () => {
  test.skip(process.platform !== 'darwin', '맥의 메뉴에만 있는 길')
  const p = await start()
  const id = await p.evaluate(() => window.snotion.properties.saveDef({ name: '담당', type: 'text', projectId: null, options: [] }).then((d) => d.id))
  const saved = (): Promise<unknown> => p.evaluate(([e, d]) => window.snotion.properties.values([e!]).then((v) => v[e!]?.[d!]), [IDS.e2, id])
  const made = (title: string): Promise<number> => p.evaluate((t) => window.snotion.entries.list().then((l) => l.filter((e) => e.title === t).length), title)
  const add = p.getByRole('textbox', { name: '새 기록 제목' })
  await openTable(p)
  for (const [key, how] of [['Escape', '취소'], ['', '저장']] as const) {
    await cell(p, `prop:${id}`)
    await p.keyboard.press('Enter')
    await p.getByRole('textbox', { name: '담당 편집' }).fill(`김 대리 ${how}`)
    if (key) await p.keyboard.press(key)
    else await goToday()
    await expect(p.getByRole('textbox', { name: '담당 편집' })).toHaveCount(0)
  }
  await expect.poll(saved).toBe('김 대리 저장')
  await openTable(p)
  for (const how of ['취소', '저장']) {
    await p.getByRole('button', { name: '새 기록', exact: true }).last().click()
    await add.fill(`적던 제목 ${how}`)
    if (how === '취소') await add.press('Escape')
    else await goToday()
    await expect(add).toHaveCount(0)
  }
  await expect.poll(() => made('적던 제목 저장')).toBe(1)
  expect(await made('적던 제목 취소')).toBe(0)
})

for (const where of ['기록', '표', '사이드바'])
  test(`${where}에서 제목을 바꾸고 바로 앱을 끝내도 다른 기록의 링크가 새 제목을 따라간다`, async () => {
    let p = await start()
    if (where === '기록') {
      await openNote(p)
      await p.getByRole('textbox', { name: '제목', exact: true }).click()
    } else {
      if (where === '표') await openTable(p)
      await (where === '표' ? cell(p, 'title') : p.getByRole('tree').getByRole('treeitem', { name: '설계 문서', exact: true }).focus())
      await p.keyboard.press('F2')
      await expect(p.getByRole('textbox', { name: where === '표' ? '제목 편집' : '새 이름' })).toBeFocused()
    }
    // 맥의 End는 사이드바가 스크롤되면 글자 칸에서도 스크롤에 쓰인다. 모두 골라진 칸이라 →로 끝에 간다
    await p.keyboard.press(where === '사이드바' ? 'ArrowRight' : 'End')
    await p.keyboard.type(' 둘째')
    await app!.close()
    p = await start()
    const [title, linked] = await p.evaluate((ids) => Promise.all(ids.map((id) => window.snotion.entries.get(id))), [IDS.e2, IDS.e1])
    expect(title!.title).toBe('설계 문서 둘째')
    expect(linked!.content).toContain('[[설계 문서 둘째]]')
  })

test('다른 버전이 켜져 있을 때 켜면 이유를 알리고, 같은 버전이면 그 창만 앞으로 온다', async () => {
  const p = await start()
  /** 같은 프로필로 한 번 더 켠다. 끝날 때까지 적은 말을 돌려준다 */
  const again = (...more: string[]): Promise<string> => new Promise((done, fail) => {
    const c = spawn(app!.process().spawnfile, launchArgs(more), { env: { ...process.env, SNOTION_DATA_DIR: dir, SNOTION_E2E: '1' } })
    const timer = setTimeout(() => c.kill('SIGKILL'), 15_000)
    let out = ''
    for (const s of [c.stdout, c.stderr]) s.on('data', (x) => { out += String(x) })
    c.on('error', fail)
    c.on('exit', (code) => { clearTimeout(timer); done(`${code}|${out}`) })
  })
  /** 켜져 있는 앱이 두 번째 실행을 받고 적은 말 */
  const told = (run: () => Promise<unknown>): Promise<string> => {
    let out = ''
    const add = (x: unknown): void => { out += String(x) }
    app!.process().stderr!.on('data', add)
    return run().then(() => p.waitForTimeout(300)).then(() => { app!.process().stderr!.off('data', add); return out })
  }
  const NOTICE = '다른 버전의 DotMemo가 켜져 있습니다'
  let own = ''
  expect(await told(async () => { own = await again() })).not.toContain(NOTICE)
  expect(own.startsWith('0|')).toBe(true)
  expect(own).not.toContain(NOTICE)

  // 버전을 적어 두지 않는 5.12.1까지의 앱이면 방금 켠 쪽이 알린다. 로그인할 때 저절로 켜진 것은 알리지 않는다
  rmSync(join(dir, '.profile', 'running.json'))
  expect(await again()).toMatch(/^0\|[\s\S]*다른 버전의 DotMemo가 켜져 있습니다\. 지금 켜져 있는 것은 예전 버전입니다\./)
  expect(await again('--hidden')).not.toContain(NOTICE)

  // 5.12.2부터는 켜져 있는 쪽이 넘겨받은 버전을 견준다
  const second = (version: string, ...argv: string[]): Promise<string> => told(() => app!.evaluate(({ app: a }, [v, args]) => { a.emit('second-instance', {}, ['DotMemo.exe', ...args], '/', { version: v }) }, [version, argv] as const))
  expect(await second('99.0.0')).toContain('방금 켠 99.0.0 버전을 쓰려면')
  expect(await second('99.0.0', '--hidden')).not.toContain(NOTICE)
})
