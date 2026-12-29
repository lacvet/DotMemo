import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Locator, type Page } from '@playwright/test'
import type { SNotionBridge } from '../../src/shared/api'
import type { EntryCreate } from '../../src/shared/types'
import { launchApp } from './launch'

declare const window: Window & { snotion: SNotionBridge }
let dir: string
let app: ElectronApplication
let page: Page
let errors: string[]
test.use({ actionTimeout: 5000 })
test.beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'snotion-organize-'))
  ;({ app, page, errors } = await launchApp(dir))
  await page.getByRole('navigation', { name: '사이드바' }).waitFor()
})
test.afterEach(async () => {
  expect(errors).toEqual([])
  await app.close()
  rmSync(dir, { recursive: true, force: true })
})

const add = (d: EntryCreate): Promise<string> => page.evaluate((x) => window.snotion.entries.create(x).then((e) => e.id), d)
const body = (id: string): Promise<string | undefined> => page.evaluate((x) => window.snotion.entries.get(x).then((e) => e?.content), id)
const tags = (): Promise<string[]> => page.evaluate(() => window.snotion.tags.list().then((l) => l.map((t) => t.name)))
const nav = (label: string): Promise<void> => page.getByRole('navigation', { name: '사이드바' }).getByRole('button', { name: new RegExp(`^${label}( \\d+)?$`) }).first().click()
const undo = (): Promise<void> => page.getByRole('button', { name: '실행 취소' }).last().click()
const set = (values: Record<string, string>): Promise<void> => page.evaluate((v) => window.snotion.settings.setMany(v), values)
const title = (): Locator => page.getByRole('textbox', { name: '제목', exact: true })
const command = async (name: string): Promise<void> => {
  await page.keyboard.press('ControlOrMeta+Shift+P')
  await page.getByRole('dialog').getByRole('combobox').fill(`>${name}`)
  await page.getByRole('option').first().click()
}

test('목록에서 고른 기록을 차례를 바꿔 하나로 합치고 되돌린다', async () => {
  const a = await add({ title: '1차 회의', content: '첫 회의', entryDate: '2026-12-01', tags: ['회의'] })
  const b = await add({ title: '2차 회의', content: '- [ ] 둘째 일', entryDate: '2026-12-08' })
  const c = await add({ title: '3차 회의', content: '셋째', entryDate: '2026-12-15' })
  const other = await add({ title: '참고', content: '[[2차 회의]] 보기', entryDate: '2026-11-01' })
  await nav('모든 기록')
  for (const name of ['1차 회의', '2차 회의', '3차 회의']) {
    const row = page.locator(`[data-entry-id][aria-label="${name}"]`)
    await row.hover()
    await row.getByRole('checkbox').first().click()
  }
  await page.getByRole('toolbar', { name: '선택한 기록 작업' }).getByRole('button', { name: '하나로 합치기' }).click()
  const dialog = page.getByRole('dialog', { name: '기록 합치기' })
  const rows = dialog.getByRole('listitem')
  // 오래된 것부터 놓인다
  await expect(rows).toHaveText([/1차 회의남길 기록/, /2차 회의/, /3차 회의/])
  await dialog.getByRole('button', { name: '위로: 3차 회의' }).click()
  await expect(rows).toHaveText([/1차 회의남길 기록/, /3차 회의/, /2차 회의/])
  await dialog.getByRole('button', { name: '합치기', exact: true }).click()
  await expect(dialog).toHaveCount(0)
  expect(await body(a)).toBe('첫 회의\n\n## 3차 회의\n\n셋째\n\n## 2차 회의\n\n- [ ] 둘째 일')
  expect(await body(other)).toBe('[[1차 회의]] 보기')
  await expect(page.locator('[data-entry-id]')).toHaveCount(2)

  await undo()
  await expect.poll(() => body(a)).toBe('첫 회의')
  await expect(page.locator('[data-entry-id]')).toHaveCount(4)
  expect([await body(b), await body(c), await body(other)]).toEqual(['- [ ] 둘째 일', '셋째', '[[2차 회의]] 보기'])
})

test('보던 기록에 찾은 기록을 합치고, 쓰던 글을 먼저 저장한다', async () => {
  const a = await add({ title: '설계 기록', content: '처음' })
  const b = await add({ title: '설계 부록', content: '덧붙일 글' })
  const c = await add({ title: '설계 그림', content: '그림 글' })
  await page.evaluate((id) => window.snotion.entries.update(id, { isLocked: true }), c)
  await page.keyboard.press('ControlOrMeta+o')
  await page.getByRole('dialog').getByRole('combobox').fill('설계 기록')
  await page.keyboard.press('Enter')
  await expect(title()).toHaveValue('설계 기록')
  await page.locator('[data-body] [contenteditable="true"]').click()
  await page.keyboard.press('ControlOrMeta+End')
  await page.keyboard.type(' 더 씀')

  await command('다른 기록과 합치기')
  const dialog = page.getByRole('dialog', { name: '기록 합치기' })
  const find = dialog.getByRole('combobox', { name: '합칠 기록 찾기' })
  await expect(find).toBeFocused()
  await expect(dialog.getByRole('button', { name: '합치기', exact: true })).toBeDisabled()
  // 잠긴 기록이 끼면 합칠 수 없다고 알린다
  await find.fill('설계 그림')
  await page.keyboard.press('Enter')
  await expect(dialog.getByText('잠겨 있습니다')).toBeVisible()
  await expect(dialog.getByRole('button', { name: '합치기', exact: true })).toBeDisabled()
  await dialog.getByRole('button', { name: '빼기: 설계 그림' }).click()
  await find.fill('설계 부')
  await expect(dialog.getByRole('option')).toHaveCount(1)
  await page.keyboard.press('Enter')
  await expect(dialog.getByRole('listitem')).toHaveCount(2)
  await page.keyboard.press('Enter')
  await expect(dialog).toHaveCount(0)
  await expect.poll(() => body(a)).toBe('처음 더 씀\n\n## 설계 부록\n\n덧붙일 글')
  // 열려 있던 편집기도 바뀐다
  await expect(page.locator('[data-body]').getByRole('heading', { name: '설계 부록' })).toBeVisible()
  await undo()
  await expect.poll(() => body(a)).toBe('처음 더 씀')
  expect(await body(b)).toBe('덧붙일 글')
})

test('태그를 끌어서 다른 태그 아래로 묶고, 맨 위로 꺼내고, 되돌린다', async () => {
  await add({ title: '가', tags: ['업무', '회의', '회의/주간', '개인'] })
  const chips = page.getByRole('region', { name: '자주 쓰는 태그' })
  const chip = (name: string): Locator => chips.getByRole('button', { name, exact: true })
  await chip('개인').dragTo(chip('업무'))
  await expect.poll(tags).toEqual(['업무', '업무/개인', '회의', '회의/주간'])
  await expect(chip('업무/개인')).toBeVisible()
  await undo()
  await expect.poll(tags).toEqual(['개인', '업무', '회의', '회의/주간'])

  await chips.getByRole('button', { name: '모두 4개' }).click()
  const row = (name: string): Locator => page.getByRole('tree').getByRole('treeitem', { name, exact: true })
  await row('회의').click()
  await expect(page.getByRole('heading', { name: '회의', exact: true, level: 1 })).toBeVisible()
  await row('회의').dragTo(row('업무'))
  await expect.poll(tags).toEqual(['개인', '업무', '업무/회의', '업무/회의/주간'])
  // 보던 화면과 펼친 상태가 따라간다
  await expect(page.getByRole('heading', { name: '업무/회의', exact: true, level: 1 })).toBeVisible()
  await expect(row('회의')).toHaveAttribute('aria-level', '3')
  await expect(row('회의')).toHaveAttribute('aria-selected', 'true')
  // 자기 하위로는 놓을 수 없다
  await row('업무').dragTo(row('회의'))
  expect(await tags()).toEqual(['개인', '업무', '업무/회의', '업무/회의/주간'])
  await row('회의').dragTo(row('모든 태그'))
  await expect.poll(tags).toEqual(['개인', '업무', '회의', '회의/주간'])

  // 키보드와 메뉴로도 묶는다
  await row('회의').click({ button: 'right' })
  await page.getByRole('menuitem', { name: '다른 태그 아래로 묶기' }).click()
  await page.getByRole('menuitem', { name: '개인', exact: true }).click()
  await expect.poll(tags).toEqual(['개인', '개인/회의', '개인/회의/주간', '업무'])
  await expect(page.getByText('‘회의’ 태그를 ‘개인’ 아래로 묶었습니다.')).toBeVisible()
})

test('컴퓨터의 문서 파일을 앱으로 열면 새 탭에 기록이 열린다', async () => {
  const file = (name: string, text: string): string => { const f = join(dir, name); writeFileSync(f, text); return f }
  const memo = file('현장 메모.md', '# 현장 점검\n\n- [ ] 사진 정리')
  const tabs = page.getByRole('tablist', { name: '열린 탭' }).getByRole('tab')
  // macOS의 Finder
  await app.evaluate(({ app: a }, f) => a.emit('open-file', { preventDefault: () => {} }, f), memo)
  await expect(title()).toHaveValue('현장 점검')
  await expect(page.getByText('‘현장 점검’의 내용을 새 기록으로 가져왔습니다. 원본 파일은 바뀌지 않습니다.')).toBeVisible()
  await expect(tabs).toHaveCount(2)
  // Windows의 탐색기: 켜져 있는 앱에 인자로 온다. 여러 개를 한 번에 열 수 있다
  const more = [memo, file('둘째.txt', '둘째 글'), file('깨진.md', '')]
  rmSync(more[2]!)
  await app.evaluate(({ app: a }, argv) => a.emit('second-instance', {}, argv, '/'), ['DotMemo.exe', '--allow-file-access', ...more])
  await expect(tabs).toHaveCount(3)
  await expect(tabs.nth(2)).toHaveAccessibleName('둘째')
  await expect(page.getByRole('status').filter({ hasText: '깨진.md' })).toBeVisible()
  const titles = (): Promise<string[]> => page.evaluate(() => window.snotion.entries.list({}).then((l) => l.map((e) => e.title).sort()))
  expect((await titles()).filter((t) => t === '현장 점검')).toHaveLength(1)
  await undo()
  await expect.poll(titles).not.toContain('둘째')

  // 잠겨 있을 때 연 파일은 잠금을 푼 뒤에 열린다
  await page.evaluate(() => window.snotion.lock.enable('test-1234').then(() => window.snotion.lock.lockNow()))
  await expect(page.getByLabel('비밀번호')).toBeVisible()
  await app.evaluate(({ app: a }, f) => a.emit('open-file', { preventDefault: () => {} }, f), file('잠긴 동안.md', '나중에'))
  await page.getByLabel('비밀번호').fill('test-1234')
  await page.keyboard.press('Enter')
  await expect(title()).toHaveValue('잠긴 동안')
})

test('파일을 열어 앱이 켜지면 그 기록부터 보인다', async () => {
  const f = join(dir, '처음 여는 글.md')
  writeFileSync(f, '본문')
  await app.close()
  ;({ app, page, errors } = await launchApp(dir, [f]))
  await expect(title()).toHaveValue('처음 여는 글')
})

test('템플릿을 고르면 바로 기록이 열린다', async () => {
  await command('템플릿으로 새 기록')
  const dialog = page.getByRole('dialog', { name: '템플릿으로 새 기록' })
  await dialog.getByRole('button', { name: '회의록' }).click()
  await expect(dialog).toBeHidden()
  await expect(page.locator('[data-body]')).toContainText('논의 내용')
  await command('템플릿으로 새 기록')
  await dialog.getByRole('button', { name: '템플릿 관리' }).click()
  await expect(page.getByRole('dialog', { name: '템플릿', exact: true }).getByLabel('템플릿 이름')).toBeVisible()
  await page.keyboard.press('Escape')
})

test('새 기록을 정해 둔 템플릿으로 시작한다', async () => {
  const id = await page.evaluate(() => window.snotion.templates.save({ name: '업무 기본', content: '## 할 일\n\n- [ ] ' }).then((t) => t.id))
  await command('템플릿 관리')
  const dialog = page.getByRole('dialog', { name: '템플릿' })
  await dialog.getByRole('button', { name: '업무 기본' }).click()
  await dialog.getByRole('button', { name: '더 보기' }).click()
  await page.getByRole('menuitem', { name: '새 기록에 늘 채우기' }).click()
  await expect(dialog.getByText('새 기록에 늘 채움')).toBeVisible()
  await dialog.getByRole('button', { name: '닫기' }).click()
  await expect(dialog).toHaveCount(0)

  const count = (): Promise<number> => page.evaluate(() => window.snotion.entries.counts().then((c) => c.all))
  const before = await count()
  await page.keyboard.press('ControlOrMeta+n')
  const heading = page.locator('[data-body]').getByRole('heading', { name: '할 일' })
  await expect(heading).toBeVisible()
  await expect(title()).toBeFocused()
  // 아무것도 쓰지 않았으면 또 만들지 않는다
  await page.keyboard.press('ControlOrMeta+n')
  await page.waitForTimeout(200)
  expect(await count()).toBe(before + 1)
  await title().fill('첫 일')
  await page.keyboard.press('ControlOrMeta+n')
  await expect(title()).toHaveValue('')
  await expect(heading).toBeVisible()
  expect(await count()).toBe(before + 2)

  // 프로젝트에 정한 템플릿이 먼저다
  const project = await page.evaluate(async () => {
    const t = await window.snotion.templates.save({ name: '과제용', content: '과제 내용' })
    return window.snotion.projects.create({ name: '과제', defaultTemplateId: t.id }).then((p) => p.name)
  })
  await page.getByRole('tree').getByRole('treeitem', { name: project, exact: true }).click()
  await page.keyboard.press('ControlOrMeta+n')
  await expect(page.locator('[data-body]').getByText('과제 내용')).toBeVisible()

  // 지운 템플릿이면 빈 기록으로 시작한다
  await page.evaluate((x) => window.snotion.templates.remove(x), id)
  await nav('모든 기록')
  await page.keyboard.press('ControlOrMeta+n')
  await expect(title()).toHaveValue('')
  await expect(heading).toHaveCount(0)
})

test('자주 쓰는 명령을 팔레트 맨 위에 고정한다', async () => {
  const dialog = page.getByRole('dialog')
  const options = dialog.getByRole('option')
  const selected = dialog.locator('[role=option][aria-selected=true]')
  await page.keyboard.press('ControlOrMeta+Shift+P')
  await dialog.getByRole('combobox').fill('>통계')
  await expect(options.first()).toContainText('통계 대시보드')
  await page.keyboard.press('ControlOrMeta+Enter')
  await expect(dialog.getByRole('button', { name: '고정 해제' })).toBeVisible()
  await dialog.getByRole('combobox').fill('>')
  await expect(dialog.getByRole('heading', { name: '고정' })).toBeVisible()
  await expect(options.first()).toContainText('통계 대시보드')

  // 고정해서 목록이 밀려도 고르던 명령에 머문다
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowDown')
  const name = (await selected.textContent())!
  await page.keyboard.press('ControlOrMeta+Enter')
  await expect(options.nth(1)).toHaveText(name)
  await expect(selected).toHaveText(name)
  expect(await selected.getAttribute('data-at')).toBe('4')

  await options.first().hover()
  await dialog.getByRole('button', { name: '고정 해제' }).first().click()
  await expect(options.first()).toHaveText(name)
  await expect(dialog).toBeVisible()
  await page.keyboard.press('Escape')
})

test('어두운 화면에서만 그림의 색을 뒤집는다', async () => {
  const id = await add({ title: '배선도', content: '앞' })
  const ref = await page.evaluate(async (e) => {
    const c = new OffscreenCanvas(200, 120)
    const g = c.getContext('2d')!
    g.fillStyle = 'white'
    g.fillRect(0, 0, 200, 120)
    const a = await window.snotion.attachments.addBytes(e, new Uint8Array(await (await c.convertToBlob()).arrayBuffer()), '배선.png', 'image/png')
    await window.snotion.entries.update(e, { content: `앞\n\n![배선](${a.ref})\n` })
    return a.ref
  }, id)
  await set({ theme: 'DiamondDark' })
  await page.keyboard.press('ControlOrMeta+o')
  await page.getByRole('dialog').getByRole('combobox').fill('배선도')
  await page.keyboard.press('Enter')
  const img = page.locator('[data-body] .image img')
  const filter = (): Promise<string> => img.evaluate((e) => getComputedStyle(e).filter)
  await expect(img).toBeVisible()
  expect(await filter()).toBe('none')
  await img.click()
  await page.getByRole('toolbar', { name: '이미지' }).getByRole('button', { name: '어두운 화면에서 색 뒤집기' }).click()
  await expect.poll(filter).toContain('invert')
  await expect.poll(() => body(id)).toBe(`앞\n\n![배선|invert](${ref})\n`)
  await set({ theme: 'DiamondLight' })
  await expect.poll(filter).toBe('none')
  await page.getByRole('toolbar', { name: '이미지' }).getByRole('button', { name: '어두운 화면에서 색 뒤집기' }).click()
  await expect.poll(() => body(id)).toBe(`앞\n\n![배선](${ref})\n`)
})

test('암호를 걸어 백업하고, 암호를 물어 확인한 뒤 되살린다', async () => {
  const file = join(dir, '..', `${dir.split(/[\\/]/).at(-1)}.snbackup`)
  const id = await add({ title: '계약 조건', content: '백업할 때의 내용' })
  const pick = (path: string): Promise<void> => app.evaluate(({ dialog }, p) => {
    dialog.showSaveDialog = (async (_w: unknown, o: { defaultPath: string }) => { (globalThis as { saved?: string }).saved = o.defaultPath; return { canceled: !p, filePath: p } }) as unknown as typeof dialog.showSaveDialog
    dialog.showOpenDialog = (async () => ({ canceled: false, filePaths: [p] })) as typeof dialog.showOpenDialog
  }, path)
  const button = (scope: Locator, name: string): Locator => scope.getByRole('button', { name, exact: true })
  try {
    await command('백업 및 복원')
    const list = page.getByRole('dialog', { name: '백업 및 복원' })
    await button(list, '암호 걸고 백업…').click()
    const seal = page.getByRole('dialog', { name: '암호 걸고 백업' })
    await expect(seal.getByText('암호를 잃으면 이 백업을 열 수 없습니다.')).toBeVisible()
    const [first, again] = [seal.getByLabel(/^백업 암호 \(/), seal.getByLabel('백업 암호 확인')]
    await expect(first).toBeFocused()
    await first.fill('짧은암호')
    await again.fill('짧은암호')
    await page.keyboard.press('Enter')
    await expect(seal.getByRole('alert')).toHaveText('암호는 8자 이상으로 정하세요.')
    await first.fill('sea-and-sky')
    await again.fill('sea-and-sku')
    await page.keyboard.press('Enter')
    await expect(seal.getByRole('alert')).toHaveText('두 암호가 서로 다릅니다.')
    await again.fill('sea-and-sky')
    // 저장 창에서 취소하면 입력한 암호가 그대로 남는다
    await pick('')
    await button(seal, '저장할 곳 고르기…').click()
    await expect.poll(() => app.evaluate(() => (globalThis as { saved?: string }).saved)).toMatch(/SNotion_Backup_\d{8}_\d{6}\.snbackup$/)
    await expect(button(seal, '저장할 곳 고르기…')).toBeEnabled()
    await expect(first).toHaveValue('sea-and-sky')
    await pick(file)
    await button(seal, '저장할 곳 고르기…').click()
    await expect(page.getByText(/^암호를 걸어 백업했습니다/)).toBeVisible({ timeout: 15_000 })
    expect(readFileSync(file).subarray(0, 8).toString()).toBe('SNBACKUP')
    await page.locator('[data-toast]').getByRole('button', { name: '닫기' }).click()
    const row = list.getByText(/직접 만든 백업 · 암호 걸림/)
    await expect(row).toBeVisible()

    await page.evaluate((x) => window.snotion.entries.update(x, { content: '나중에 고친 내용' }), id)
    const ask = page.getByRole('dialog', { name: '백업 암호 입력' })
    // 그만두면 아무 일도 없다
    await button(list, '파일에서 복원…').click()
    await expect(ask).toContainText('암호가 걸린 백업입니다')
    await page.keyboard.press('Escape')
    await expect(ask).toHaveCount(0)
    await expect(button(list, '파일에서 복원…')).toBeEnabled()

    const line = row.locator('xpath=ancestor::div[button][1]')
    await line.getByRole('button', { name: '더 보기' }).click()
    await page.getByRole('menuitem', { name: '기록 골라 되살리기' }).click()
    await ask.getByRole('textbox').fill('sea-and-sky')
    await page.keyboard.press('Enter')
    const picking = page.getByRole('dialog', { name: '기록 골라 되살리기' })
    await expect(picking.getByText('내용이 다름')).toHaveCount(1)
    await button(picking, '백업 목록으로').click()

    await button(line, '복원').click()
    await ask.getByRole('textbox').fill('wrong password')
    await page.keyboard.press('Enter')
    await expect(ask).toContainText('암호가 맞지 않습니다')
    await expect(ask.getByRole('textbox')).toHaveValue('')
    await ask.getByRole('textbox').fill('sea-and-sky')
    await page.keyboard.press('Enter')
    await button(page.getByRole('dialog', { name: '이 백업으로 복원할까요?' }), '복원').click()
    await expect(page.getByRole('dialog', { name: '복원했습니다' })).toBeVisible({ timeout: 15_000 })
    expect(await body(id)).toBe('백업할 때의 내용')
  } finally {
    rmSync(file, { force: true })
  }
})
