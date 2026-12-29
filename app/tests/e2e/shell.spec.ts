import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { type ElectronApplication, expect, type Locator, type Page, test as base } from '@playwright/test'
import { createLegacyData, IDS } from '../legacy-fixture'
import { launchApp } from './launch'

interface Session { page: Page; close: () => Promise<void> }
/** 앱을 여러 번 다시 켤 수 있고, 끝나면 콘솔 오류가 없었는지 확인한다 */
const test = base.extend<{ start: (o?: { empty?: boolean; settings?: Record<string, string>; width?: number; prepare?: (dir: string) => void }) => Promise<Session> }>({
  // biome-ignore lint/correctness/noEmptyPattern: Playwright는 첫 인자가 구조 분해여야 한다
  start: async ({}, use) => {
    const dir = mkdtempSync(join(tmpdir(), 'snotion-shell-'))
    const open = new Set<ElectronApplication>()
    const errors: string[] = []
    let seeded = false
    await use(async ({ empty, settings, width, prepare } = {}) => {
      if (!seeded && !empty) createLegacyData(dir)
      seeded = true
      prepare?.(dir)
      const s = await launchApp(dir)
      open.add(s.app)
      await expect(s.page.getByRole('tablist', { name: '열린 탭' }).getByRole('tab').first()).toBeVisible()
      // 창이 뜨는 동안 줄이면 크기가 되돌아갈 때가 있다. 뜬 뒤에 줄이고 그 너비가 된 것을 확인한다
      if (width) await expect(async () => {
        await s.app.evaluate(({ BrowserWindow }, w) => { const win = BrowserWindow.getAllWindows()[0]!; if (!win.isVisible()) throw new Error('창이 아직 뜨지 않음'); win.setContentSize(w, 700) }, width)
        await expect.poll(() => s.page.evaluate(() => innerWidth), { timeout: 1000 }).toBe(width)
      }).toPass({ timeout: 15_000 })
      if (settings) await s.page.evaluate((v) => window.snotion.settings.setMany(v), settings)
      return { page: s.page, close: async () => { await s.page.waitForTimeout(700); open.delete(s.app); errors.push(...s.errors); await s.app.close() } }
    })
    for (const app of open) await app.close()
    rmSync(dir, { recursive: true, force: true })
    expect(errors).toEqual([])
  }
})
const tree = (p: Page): Locator => p.getByRole('tree')
const row = (p: Page, name: string): Locator => tree(p).getByRole('treeitem', { name, exact: true })
const tabs = (p: Page): Locator => p.getByRole('tablist', { name: '열린 탭' }).getByRole('tab')
const title = (p: Page): Locator => p.getByRole('textbox', { name: '제목', exact: true })
const command = async (p: Page, name: string): Promise<void> => {
  await p.keyboard.press('ControlOrMeta+Shift+P')
  await p.getByRole('dialog').getByRole('combobox').fill(`>${name}`)
  await p.getByRole('option').first().click()
}
const entryCount = (p: Page): Promise<number> => p.evaluate(() => window.snotion.entries.counts().then((c) => c.all))

test('기록을 만들어 제목·태그·프로젝트를 정하면 다시 켜도 남아 있다', async ({ start }) => {
  let s = await start({ settings: { startup_entry_behavior: 'none' } })
  await s.page.getByRole('button', { name: '새 기록', exact: true }).first().click()
  await expect(title(s.page)).toBeFocused()
  await s.page.keyboard.type('출장 보고서')
  await s.page.getByRole('button', { name: '프로젝트: 없음' }).click()
  await s.page.getByRole('menuitem', { name: 'ORB 업무' }).click()
  await expect(s.page.getByRole('button', { name: '프로젝트: ORB 업무' })).toBeVisible()
  await s.page.getByRole('button', { name: '태그 추가' }).click()
  await s.page.keyboard.type('업무/출장')
  await s.page.keyboard.press('Enter')
  await s.page.keyboard.press('Escape')
  await s.page.getByRole('button', { name: '우선순위: 보통' }).click()
  await s.page.getByRole('menuitem', { name: '긴급' }).click()
  await expect(tabs(s.page).filter({ hasText: '출장 보고서' })).toBeVisible()
  await s.close()

  s = await start()
  await expect(title(s.page)).toHaveValue('출장 보고서')
  await expect(s.page.getByRole('button', { name: '프로젝트: ORB 업무' })).toBeVisible()
  await expect(s.page.getByRole('button', { name: '우선순위: 긴급' })).toBeVisible()
  await expect(s.page.getByRole('group', { name: '속성' }).getByText('업무/출장')).toBeVisible()
  await s.close()
})

test('탭을 열고 닫고 고정하고, 다시 켜면 그대로 복원한다', async ({ start }) => {
  let s = await start({ settings: { startup_entry_behavior: 'none' } })
  const p = s.page
  await row(p, '설계 문서').click()
  await expect(tabs(p)).toHaveCount(1)
  await row(p, 'ORB 업무').click({ modifiers: ['ControlOrMeta'] })
  await expect(tabs(p)).toHaveCount(2)
  await expect(tabs(p).nth(0)).toHaveAttribute('aria-selected', 'true')
  await p.getByRole('button', { name: '달력', exact: true }).click({ button: 'middle' })
  await expect(tabs(p)).toHaveCount(3)

  const tab = (name: string): Locator => p.getByRole('tab', { name, exact: true })
  await tab('달력').click({ button: 'middle' })
  await expect(tabs(p)).toHaveCount(2)
  await tab('ORB 업무').click({ button: 'right' })
  await p.getByRole('menuitem', { name: '탭 고정' }).click()
  // 고정한 탭은 맨 앞에 모인다
  await expect(tabs(p).nth(0)).toHaveAccessibleName('ORB 업무')
  await tabs(p).nth(1).click()

  await row(p, '대기 업무').click()
  await p.getByRole('button', { name: '뒤로' }).click()
  await expect(title(p)).toHaveValue('설계 문서')
  await expect(p.getByRole('button', { name: '앞으로' })).toBeEnabled()
  await s.close()

  s = await start()
  await expect(tabs(s.page)).toHaveCount(2)
  await expect(tabs(s.page).nth(0)).toHaveAccessibleName('ORB 업무')
  await expect(title(s.page)).toHaveValue('설계 문서')
  await s.page.getByRole('button', { name: '앞으로' }).click()
  await expect(tabs(s.page).nth(1)).toHaveAccessibleName('대기 업무')
  await s.close()
})

test('탭을 끌어 순서를 바꾼다', async ({ start }) => {
  const { page: p, close } = await start({ settings: { startup_entry_behavior: 'none' } })
  await row(p, '설계 문서').click()
  await row(p, 'ORB 업무').click({ modifiers: ['ControlOrMeta'] })
  await tabs(p).nth(1).dragTo(tabs(p).nth(0), { targetPosition: { x: 4, y: 10 } })
  await expect(tabs(p).nth(0)).toHaveAccessibleName('ORB 업무')
  await close()
})

test('이미 열린 곳은 그 탭으로 가고, 켤 때마다 탭이 늘지 않는다', async ({ start }) => {
  let s = await start()
  await row(s.page, '설계 문서').click()
  await s.close()

  s = await start()
  let p = s.page
  await expect(tabs(p)).toHaveCount(2)
  await expect(tabs(p).nth(1)).toHaveAttribute('aria-selected', 'true')
  // 사이드바에서 누르기, 빠른 전환, 뒤에 열기
  await row(p, '설계 문서').click()
  await expect(tabs(p).nth(0)).toHaveAttribute('aria-selected', 'true')
  await expect(tabs(p)).toHaveCount(2)
  await tabs(p).nth(1).click()
  await p.keyboard.press('ControlOrMeta+O')
  await p.getByRole('dialog').getByRole('combobox').fill('설계 문서')
  await p.getByRole('option').first().click()
  await expect(tabs(p).nth(0)).toHaveAttribute('aria-selected', 'true')
  await tabs(p).nth(1).click()
  await row(p, '설계 문서').click({ modifiers: ['ControlOrMeta'] })
  await expect(tabs(p)).toHaveCount(2)
  await expect(tabs(p).nth(1)).toHaveAttribute('aria-selected', 'true')

  // 쓰다가 본문의 링크로 열려 있는 탭에 간다. 쓴 글은 저장된다
  await row(p, 'ORB 업무').press('ArrowRight')
  await row(p, '주간 회의').click()
  await expect(tabs(p)).toHaveCount(2)
  const body = p.locator('[data-body] .prose')
  await body.getByText('내용과').click()
  await p.keyboard.press('End')
  await p.keyboard.type(' 곧바로 옮긴 글')
  await body.getByText('설계 문서', { exact: true }).click()
  await expect(tabs(p).nth(0)).toHaveAttribute('aria-selected', 'true')
  await expect(title(p)).toHaveValue('설계 문서')
  await expect(tabs(p)).toHaveCount(2)
  await expect.poll(() => p.evaluate((id) => window.snotion.entries.get(id).then((e) => e!.content.includes('곧바로 옮긴 글')), IDS.e1)).toBe(true)

  // 나란히 보기는 탭이 아니다. 탭을 옮겨 다녀도 옆의 기록이 남는다
  await row(p, '주간 회의').click({ button: 'right' })
  await p.getByRole('menuitem', { name: '옆에 나란히 열기' }).click()
  await expect(title(p)).toHaveCount(2)
  await row(p, '설계 문서').click()
  await expect(tabs(p)).toHaveCount(2)
  await expect(title(p).last()).toHaveValue('주간 회의')
  await s.close()

  // 켤 때 여는 ‘오늘’이 하나 더해질 뿐, 다시 켜도 그대로다
  for (let i = 0; i < 2; i++) {
    s = await start()
    await expect(tabs(s.page)).toHaveCount(3)
    await s.close()
  }
})

test('되살릴 때 고정하지 않은 같은 탭을 하나로 줄인다', async ({ start }) => {
  const tab = (id: string, entry: string, pinned = false): object => ({ id, history: [{ type: 'entry', id: entry }], index: 0, pinned })
  // 5.27.0까지는 켤 때마다 같은 기록의 탭이 쌓였다
  const saved = JSON.stringify({ v: 1, tabs: [tab('p', IDS.e2, true), tab('1', IDS.e2), tab('2', IDS.e1), tab('3', IDS.e2), tab('4', IDS.e2)], activeTab: '3', split: null })
  const s = await start({ prepare: (dir) => {
    const db = new DatabaseSync(join(dir, 'snotion.db'))
    const put = db.prepare('INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?)')
    put.run('v5_tabs', saved)
    put.run('startup_entry_behavior', 'none')
    db.close()
  } })
  await expect(tabs(s.page)).toHaveCount(3)
  await expect(tabs(s.page).nth(2)).toHaveAttribute('aria-selected', 'true')
  await expect(tabs(s.page).nth(2)).toHaveAccessibleName('설계 문서')
  await expect(tabs(s.page).nth(1)).toHaveAccessibleName('주간 회의')
  await s.close()
})

test('프로젝트를 만들고 하위로 옮기며 3단계를 넘기지 않는다', async ({ start }) => {
  const { page: p, close } = await start()
  await command(p, '새 프로젝트')
  await p.getByRole('dialog').getByRole('textbox').fill('신규 과제')
  await p.keyboard.press('Enter')
  await expect(row(p, '신규 과제')).toBeVisible()
  await expect(p.getByRole('dialog')).toHaveCount(0)
  // 새 프로젝트 화면이 다 열린 뒤에 끈다
  await expect(row(p, '신규 과제')).toHaveAttribute('aria-selected', 'true')
  await expect(p.getByRole('heading', { name: '신규 과제' })).toBeVisible()

  await row(p, '신규 과제').dragTo(row(p, 'ORB 업무'))
  const parent = (name: string): Promise<string | null | undefined> => p.evaluate((n) => window.snotion.projects.list().then((l) => l.find((x) => x.name === n)?.parentId), name)
  await expect.poll(() => parent('신규 과제')).toBe(IDS.projA)
  await expect(row(p, '신규 과제')).toHaveAttribute('aria-level', '3')

  // 하위의 하위까지는 되고 그 아래는 막는다
  for (const name of ['2단계', '3단계']) {
    await row(p, name === '2단계' ? '신규 과제' : '2단계').click({ button: 'right' })
    const add = p.getByRole('menuitem', { name: '하위 프로젝트 추가' })
    if (name === '3단계') { await expect(add).toBeDisabled(); await p.keyboard.press('Escape'); break }
    await add.click()
    await p.getByRole('dialog').getByRole('textbox').fill(name)
    await p.keyboard.press('Enter')
    await expect(row(p, name)).toBeVisible()
  }
  await row(p, '신규 과제').click({ button: 'right' })
  await p.getByRole('menuitem', { name: '보관', exact: true }).click()
  await expect(row(p, '신규 과제')).toHaveCount(0)
  // 부모가 보관되어도 하위 프로젝트는 사라지지 않는다
  await expect(row(p, '2단계')).toBeVisible()
  await p.getByRole('button', { name: '실행 취소' }).click()
  await expect(row(p, '신규 과제')).toBeVisible()
  await close()
})

test('고정한 기록은 프로젝트 안에서 맨 앞에 오고, 많으면 모두 보기로 잇는다', async ({ start }) => {
  const { page: p, close } = await start()
  await p.evaluate(async (projectId) => { for (let i = 0; i < 40; i++) await window.snotion.entries.create({ title: `기록 ${i}`, projectId }) }, IDS.projA)
  await row(p, 'ORB 업무').press('ArrowRight')
  await expect(row(p, '주간 회의')).toBeVisible()
  const names = await tree(p).locator('[data-kind="entry"][aria-level="3"]').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')))
  expect(names[0]).toBe('주간 회의')
  await row(p, 'ORB 업무').focus()
  await p.keyboard.press('End')
  await expect(row(p, '모두 보기')).toBeAttached()
  await row(p, '모두 보기').click()
  await expect(tabs(p).first()).toHaveAccessibleName('ORB 업무')
  await close()
})

test('기록을 프로젝트로 끌어 옮기고 되돌린다', async ({ start }) => {
  const { page: p, close } = await start()
  // 첫 화면이 아직 열리는 중이면 끌기가 끊긴다
  await expect(p.getByRole('main').getByRole('heading').first()).toBeVisible()
  await p.waitForLoadState('networkidle')
  await row(p, '설계 문서').dragTo(row(p, '개인'), { steps: 8 })
  const project = (): Promise<string | null | undefined> => p.evaluate((id) => window.snotion.entries.get(id).then((e) => e?.projectId), IDS.e2)
  await expect.poll(project).toBe(IDS.projB)
  await p.getByRole('button', { name: '실행 취소' }).click()
  await expect.poll(project).toBeNull()
  await close()
})

test('빠른 전환은 초성으로 찾고 없으면 바로 만든다', async ({ start }) => {
  const { page: p, close } = await start()
  await p.keyboard.press('ControlOrMeta+K')
  const input = p.getByRole('dialog').getByRole('combobox')
  await expect(input).toBeFocused()
  await p.keyboard.type('ㅈㄱㅎㅇ')
  await expect(p.getByRole('option').first()).toContainText('주간 회의')
  await p.keyboard.press('Enter')
  await expect(title(p)).toHaveValue('주간 회의')

  await p.keyboard.press('ControlOrMeta+K')
  await p.keyboard.type('처음 보는 제목')
  await expect(p.getByRole('option').first()).toContainText('새 기록 만들기')
  await p.keyboard.press('Enter')
  await expect(title(p)).toHaveValue('처음 보는 제목')
  await close()
})

test('명령 창에 쓰다가 다른 창에 다녀와도 쓰던 자리에 이어 쓴다', async ({ start }) => {
  const s = await start()
  await s.page.keyboard.press('ControlOrMeta+Shift+P')
  const box = s.page.getByRole('dialog').getByRole('combobox')
  await expect(box).toBeFocused()
  await s.page.keyboard.type('템플')
  await expect(box).toHaveValue('>템플')
  const back = (all: boolean): Promise<void> => box.evaluate((e: HTMLInputElement, x) => { e.blur(); if (x) e.select(); e.focus() }, all)
  await back(false)
  await s.page.keyboard.type('릿')
  await expect(box).toHaveValue('>템플릿')
  // 모두 고른 채 다녀왔으면 고른 것을 바꾼다
  await back(true)
  await s.page.keyboard.insertText('>설정')
  await expect(box).toHaveValue('>설정')
  await s.close()
})

test('전체 검색은 연산자와 조건을 받고 찾은 낱말을 강조한다', async ({ start }) => {
  const { page: p, close } = await start()
  await p.keyboard.press('ControlOrMeta+Shift+F')
  await p.keyboard.type('회의')
  const hits = p.getByRole('option')
  await expect(hits).toHaveCount(2)
  await expect(hits.first().locator('mark').first()).toHaveText('회의')
  await p.getByRole('button', { name: '즐겨찾기', exact: true }).last().click()
  await expect(hits).toHaveCount(1)
  await expect(hits.first()).toContainText('설계 문서')
  await p.getByRole('button', { name: '즐겨찾기', exact: true }).last().click()
  await p.getByRole('dialog').getByRole('combobox').fill('tag:업무/회의 회의')
  await expect(hits).toHaveCount(1)
  await p.keyboard.press('Enter')
  await expect(title(p)).toHaveValue('주간 회의')
  // 검색어가 기록에 남는다
  await p.keyboard.press('ControlOrMeta+Shift+F')
  await expect(p.getByRole('option').first()).toContainText('tag:업무/회의 회의')
  await close()
})

test('검색어를 치자마자 스마트 폴더로 저장해도 친 글 그대로 넘긴다', async ({ start }) => {
  const { page: p, close } = await start()
  await p.keyboard.press('ControlOrMeta+Shift+F')
  const box = p.getByRole('dialog').getByRole('combobox')
  await box.fill('회')
  await expect(p.getByRole('option').first()).toBeVisible()
  // 결과가 따라오기 전에 누른다
  await box.fill('회의 기록')
  await p.getByRole('button', { name: '스마트 폴더로 저장' }).click()
  await expect(p.getByRole('dialog', { name: '새 스마트 폴더' }).getByRole('textbox', { name: '이름' })).toHaveValue('회의 기록')
  await close()
})

test('휴지통으로 옮긴 기록을 실행 취소로 되살린다', async ({ start }) => {
  const { page: p, close } = await start({ settings: { startup_entry_behavior: 'none' } })
  await row(p, '설계 문서').click()
  await expect(title(p)).toHaveValue('설계 문서')
  const before = await entryCount(p)
  await p.getByRole('button', { name: '기록 메뉴' }).click()
  await p.getByRole('menuitem', { name: '휴지통으로 이동' }).click()
  await expect(row(p, '설계 문서')).toHaveCount(0)
  expect(await entryCount(p)).toBe(before - 1)
  await p.getByRole('button', { name: '실행 취소' }).click()
  await expect(row(p, '설계 문서').first()).toBeVisible()
  await expect(title(p)).toHaveValue('설계 문서')
  expect(await entryCount(p)).toBe(before)
  await close()
})

test('키보드만으로 사이드바와 팔레트를 쓴다', async ({ start }) => {
  const { page: p, close } = await start()
  await tree(p).locator('[tabindex="0"]').focus()
  await p.keyboard.press('Home')
  while (!(await row(p, 'ORB 업무').evaluate((el) => el === document.activeElement))) await p.keyboard.press('ArrowDown')
  await p.keyboard.press('ArrowRight')
  await expect(row(p, '주간 회의')).toBeVisible()
  await p.keyboard.press('ArrowRight')
  await expect(row(p, '주간 회의')).toBeFocused()
  await p.keyboard.press('Enter')
  await expect(title(p)).toHaveValue('주간 회의')

  await row(p, '주간 회의').focus()
  await p.keyboard.press('F2')
  await p.keyboard.type('월간 회의')
  await p.keyboard.press('Enter')
  await expect(row(p, '월간 회의')).toBeFocused()
  await expect(title(p)).toHaveValue('월간 회의')

  await p.keyboard.press('Shift+F10')
  await expect(p.getByRole('menuitem', { name: '이름 바꾸기' })).toBeVisible()
  await p.keyboard.press('Escape')
  await expect(row(p, '월간 회의')).toBeFocused()
  await p.keyboard.press('ArrowLeft')
  await expect(row(p, 'ORB 업무')).toBeFocused()
  await p.keyboard.press('ArrowLeft')
  await expect(row(p, '월간 회의')).toHaveCount(0)

  await p.keyboard.press('ControlOrMeta+Shift+P')
  await p.keyboard.type('할 일')
  await p.keyboard.press('Enter')
  await expect(tabs(p).first()).toHaveAccessibleName('할 일')
  await close()
})

test('메뉴에서 이름 바꾸기와 새 기록을 고르면 입력란이 초점을 지킨다', async ({ start }) => {
  const { page: p, close } = await start()
  await row(p, 'ORB 업무').click({ button: 'right' })
  await p.getByRole('menuitem', { name: '이름 바꾸기' }).click()
  await expect(p.getByRole('textbox', { name: '새 이름' })).toBeFocused()
  await p.keyboard.type('본사 업무')
  await p.keyboard.press('Enter')
  await expect(row(p, '본사 업무')).toBeFocused()
  // 스마트 폴더는 프로젝트를 이름으로 가리키므로 함께 바뀐다
  expect(await p.evaluate(() => window.snotion.smartFolders.list().then((l) => l[0]!.filterProject))).toBe('본사 업무')
  await row(p, '본사 업무').click({ button: 'right' })
  await p.getByRole('menuitem', { name: '새 기록' }).click()
  await expect(title(p)).toBeFocused()
  await p.keyboard.type('메뉴로 만든 기록')
  await expect(row(p, '메뉴로 만든 기록')).toBeVisible()
  await close()
})

test('제목을 바꾸면 다른 기록의 링크도 고치고 되돌릴 수 있다', async ({ start }) => {
  const { page: p, close } = await start()
  const linked = (): Promise<string | undefined> => p.evaluate((id) => window.snotion.entries.get(id).then((e) => e?.content), IDS.e1)
  await row(p, '설계 문서').click()
  await title(p).fill('설계 기준서')
  await title(p).press('Enter')
  await expect(p.getByText('다른 기록 1개의 링크를 새 제목으로 고쳤습니다.')).toBeVisible()
  expect(await linked()).toContain('[[설계 기준서]]')
  await p.getByRole('button', { name: '실행 취소' }).click()
  await expect.poll(linked).toContain('[[설계 문서]]')
  await expect(title(p)).toHaveValue('설계 문서')
  await close()
})

test('이름 바꾸기를 취소해도 전부터 새 제목을 적어 둔 링크는 그대로다', async ({ start }) => {
  const { page: p, close } = await start()
  const text = '[[설계 문서]] 와 [[설계 기준서]]\n[[설계 기준서]]'
  const id = await p.evaluate((content) => window.snotion.entries.create({ title: '링크 모음', content }).then((e) => e.id), text)
  const linked = (): Promise<string | undefined> => p.evaluate((x) => window.snotion.entries.get(x).then((e) => e?.content), id)
  await row(p, '설계 문서').click()
  await title(p).fill('설계 기준서')
  await title(p).press('Enter')
  await expect(p.getByText('개의 링크를 새 제목으로 고쳤습니다.')).toBeVisible()
  expect(await linked()).toBe('[[설계 기준서]] 와 [[설계 기준서]]\n[[설계 기준서]]')
  await p.getByRole('button', { name: '실행 취소' }).click()
  await expect(title(p)).toHaveValue('설계 문서')
  await expect.poll(linked).toContain('[[설계 문서]]')
  expect(await linked()).toBe(text)
  await close()
})

test('링크로 적을 수 없는 제목으로 바꾸면 이유를 알리고, 취소하면 다시 이어진다', async ({ start }) => {
  const { page: p, close } = await start()
  await row(p, '설계 문서').click()
  await title(p).fill('설계 | 기준서')
  await title(p).press('Enter')
  await expect(p.getByText('‘|’가 든 제목은 링크로 적을 수 없습니다. 기록 1개의 링크는 옛 제목으로 남아 이 기록으로 이어지지 않습니다.')).toBeVisible()
  await p.getByRole('button', { name: '실행 취소' }).click()
  await expect(title(p)).toHaveValue('설계 문서')
  expect(await p.evaluate((id) => window.snotion.entries.get(id).then((e) => e?.content), IDS.e1)).toContain('[[설계 문서]]')
  await close()
})

test('속성을 추가해 값을 넣으면 다시 켜도 남아 있다', async ({ start }) => {
  let s = await start({ settings: { startup_entry_behavior: 'none' } })
  await row(s.page, '설계 문서').click()
  await s.page.getByRole('button', { name: '속성 추가' }).click()
  await s.page.getByRole('menuitem', { name: '텍스트' }).click()
  await s.page.getByRole('dialog').getByRole('textbox').first().fill('담당자')
  await s.page.keyboard.press('Enter')
  const field = s.page.getByRole('textbox', { name: '담당자' })
  await field.fill('품질팀')
  await field.press('Enter')
  await s.close()
  s = await start()
  await expect(s.page.getByRole('textbox', { name: '담당자' })).toHaveValue('품질팀')
  await s.close()
})

test('하위 기록을 만들면 본문 아래와 사이드바에 이어진다', async ({ start }) => {
  const { page: p, close } = await start()
  await row(p, 'ORB 업무').click()
  await row(p, 'ORB 업무').press('ArrowRight')
  await row(p, '주간 회의').click({ button: 'right' })
  await p.getByRole('menuitem', { name: '하위 기록 추가' }).click()
  await expect(title(p)).toBeFocused()
  await p.keyboard.type('회의 준비물')
  await expect(row(p, '회의 준비물')).toHaveAttribute('aria-level', '4')
  await p.getByRole('navigation', { name: '위치' }).getByText('주간 회의').click()
  await expect(p.getByRole('region', { name: '하위 기록' }).getByText('회의 준비물')).toBeVisible()
  // 부모를 지우면 하위 기록도 함께 옮겨지고 함께 돌아온다
  const before = await entryCount(p)
  await row(p, '주간 회의').press('Delete')
  await expect.poll(() => entryCount(p)).toBe(before - 2)
  await p.getByRole('button', { name: '실행 취소' }).click()
  await expect.poll(() => entryCount(p)).toBe(before)
  await close()
})

test('버전을 비교하고 되돌린 뒤 실행 취소한다', async ({ start }) => {
  const { page: p, close } = await start()
  const content = (): Promise<string | undefined> => p.evaluate((id) => window.snotion.entries.get(id).then((e) => e?.content), IDS.e1)
  await p.evaluate(() => 0)
  await p.keyboard.press('ControlOrMeta+K')
  await p.keyboard.type('주간 회의')
  await p.keyboard.press('Enter')
  const original = await content()
  await p.getByRole('button', { name: '정보 패널', exact: true }).click()
  await p.getByRole('button', { name: '버전 기록' }).click()
  await p.getByRole('complementary', { name: '정보 패널' }).getByRole('button', { name: /이전 내용/ }).click()
  await expect(p.getByRole('dialog').getByText(/추가 \d+줄 · 삭제 1줄/)).toBeVisible()
  await p.getByRole('button', { name: '이 버전으로 되돌리기' }).click()
  await expect.poll(content).toBe('# 이전 내용')
  await p.getByRole('button', { name: '실행 취소' }).click()
  await expect.poll(content).toBe(original)
  await close()
})

test('버전을 되돌린 뒤에 적은 글은 실행 취소를 눌러도 남는다', async ({ start }) => {
  const { page: p, close } = await start()
  const content = (): Promise<string | undefined> => p.evaluate((id) => window.snotion.entries.get(id).then((e) => e?.content), IDS.e1)
  await p.keyboard.press('ControlOrMeta+K')
  await p.keyboard.type('주간 회의')
  await p.keyboard.press('Enter')
  const original = await content()
  await p.getByRole('button', { name: '정보 패널', exact: true }).click()
  await p.getByRole('button', { name: '버전 기록' }).click()
  await p.getByRole('complementary', { name: '정보 패널' }).getByRole('button', { name: /이전 내용/ }).click()
  await p.getByRole('button', { name: '이 버전으로 되돌리기' }).click()
  await expect(p.locator('.ProseMirror h1')).toHaveText('이전 내용')
  await p.locator('.ProseMirror h1').click()
  await p.keyboard.press('End')
  await p.keyboard.type(' 이어 적은 글')
  await p.getByRole('button', { name: '실행 취소' }).click()
  await expect.poll(content).toBe('# 이전 내용 이어 적은 글')
  await expect(p.getByText('그 뒤에 고친 글이 있어 그대로 두었습니다.')).toBeVisible()
  // 되돌리기 전의 글도 버전에 있다
  expect(await p.evaluate((id) => window.snotion.snapshots.list(id).then((l) => l.map((x) => x.content)), IDS.e1)).toContain(original)
  await close()
})

test('좁은 창에서는 사이드바를 겹쳐 띄우고, 집중 모드는 Esc로 끝낸다', async ({ start }) => {
  const { page: p, close } = await start({ width: 720 })
  await expect(tree(p)).toHaveCount(0)
  await p.getByRole('button', { name: '사이드바 열기' }).click()
  await expect(tree(p)).toBeVisible()
  await row(p, '설계 문서').click()
  await expect(tree(p)).toHaveCount(0)
  await expect(title(p)).toHaveValue('설계 문서')
  expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(720)
  await p.keyboard.press('F11')
  await expect(p.getByRole('tablist', { name: '열린 탭' })).toHaveCount(0)
  await p.keyboard.press('Escape')
  await expect(tabs(p).first()).toBeVisible()
  await close()
})

test('좁은 창에서 겹쳐 띄운 사이드바를 이미지 막대가 가리지 않는다', async ({ start }) => {
  const { page: p, close } = await start({ width: 720 })
  await p.getByRole('button', { name: '사이드바 열기' }).click()
  await row(p, '설계 문서').click()
  await p.evaluate(async () => {
    const c = Object.assign(document.createElement('canvas'), { width: 300, height: 120 })
    const [, b64] = c.toDataURL('image/png').split(',')
    const e = (await window.snotion.entries.findByTitle('설계 문서'))!
    const a = await window.snotion.attachments.addBytes(e.id, Uint8Array.from(atob(b64!), (x) => x.charCodeAt(0)), '도면.png', 'image/png')
    await window.snotion.entries.update(e.id, { content: `![도면](${a.ref})\n\n글\n` })
  })
  await p.locator('[data-body] .prose .image img').click()
  const bar = p.getByRole('toolbar', { name: '이미지' })
  await expect(bar).toBeVisible()
  /** 막대의 가운데를 누르면 막대가 눌리는가 */
  const onTop = (): Promise<boolean> => bar.evaluate((el) => {
    const r = el.getBoundingClientRect()
    return el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))
  })
  expect(await onTop()).toBe(true)
  await p.keyboard.press('ControlOrMeta+B')
  await p.getByRole('button', { name: '사이드바 열기' }).click({ timeout: 2000 }).catch(() => {})
  await expect(tree(p)).toBeVisible()
  if (await bar.count()) expect(await onTop()).toBe(false)
  await close()
})

test('사이드바와 집중 모드를 껐다 켜도 트리가 그대로 보인다', async ({ start }) => {
  const { page: p, close } = await start()
  await expect(row(p, 'ORB 업무')).toBeVisible()
  for (let i = 0; i < 2; i++) {
    await p.keyboard.press('F11')
    await expect(tree(p)).toHaveCount(0)
    await p.keyboard.press('Escape')
    await expect(row(p, 'ORB 업무')).toBeVisible()
    await p.getByRole('button', { name: '사이드바 닫기' }).click()
    await expect(tree(p)).toHaveCount(0)
    await p.getByRole('button', { name: '사이드바 열기' }).click()
    await expect(row(p, 'ORB 업무')).toBeVisible()
  }
  await close()
})

test('나란히 보기와 별도 창으로 같은 앱에서 두 기록을 연다', async ({ start }) => {
  const { page: p, close } = await start()
  await row(p, '설계 문서').click()
  await row(p, 'ORB 업무').press('ArrowRight')
  await row(p, '주간 회의').click({ button: 'right' })
  await p.getByRole('menuitem', { name: '옆에 나란히 열기' }).click()
  await expect(title(p)).toHaveCount(2)
  await expect(title(p).last()).toHaveValue('주간 회의')
  await p.getByRole('button', { name: '나란히 보기 닫기' }).click()
  await expect(title(p)).toHaveCount(1)

  await row(p, '주간 회의').click({ button: 'right' })
  const opened = p.context().waitForEvent('page')
  await p.getByRole('menuitem', { name: '새 창에서 열기' }).click()
  const win = await opened
  await expect(title(win)).toHaveValue('주간 회의')
  // 한쪽에서 바꾼 제목이 다른 창에도 보인다
  await title(win).fill('주간 회의 결과')
  await title(win).blur()
  await expect(row(p, '주간 회의 결과')).toBeVisible()
  await close()
})

test('작은 달력에서 날짜를 고르면 그날 기록을 보인다', async ({ start }) => {
  const { page: p, close } = await start()
  const side = p.getByRole('navigation').filter({ has: tree(p) })
  await side.getByRole('button', { name: '작은 달력' }).click()
  const today = String(new Date().getDate())
  await side.getByText(today, { exact: true }).last().click()
  const made = side.getByRole('button', { name: '이 날짜로 새 기록' })
  await expect(made).toBeInViewport()
  await made.click()
  await expect(title(p)).toBeFocused()
  await p.keyboard.type('달력에서 만든 기록')
  await expect(side.getByRole('button', { name: '달력에서 만든 기록' })).toBeVisible()
  await close()
})

test('데이터가 없으면 시작 안내를 보이고 빈 기록을 만들지 않는다', async ({ start }) => {
  const { page: p, close } = await start({ empty: true })
  await expect(p.getByRole('heading', { name: '첫 기록을 시작하세요' })).toBeVisible()
  expect(await entryCount(p)).toBe(0)
  // 가져오기는 큰 단추가 아니라 작은 링크로 남긴다
  await p.getByRole('button', { name: '쓰던 데이터가 있으면 가져오기' }).click()
  await expect(p.getByRole('dialog', { name: '가져오기' })).toBeVisible()
  await p.keyboard.press('Escape')
  await expect(p.getByRole('button', { name: /회의 기록 쓰기/ })).toBeVisible()
  await p.getByRole('button', { name: /오늘 일지 쓰기/ }).click()
  await expect(p.getByRole('heading', { name: '오늘 일지' })).toBeVisible()
  await expect(p.locator('.ProseMirror')).toBeFocused()
  await expect.poll(() => entryCount(p)).toBe(1)
  await close()
})

test('저장하지 못한 초안을 알리고 되살린다', async ({ start }) => {
  let s = await start({ settings: { startup_entry_behavior: 'none' } })
  await s.page.evaluate((id) => window.snotion.drafts.save(id, '설계 문서', '되살릴 본문'), IDS.e2)
  await s.close()
  s = await start()
  await expect(s.page.getByText(/저장하지 못한 내용이 있는 기록 1개/)).toBeVisible()
  await s.page.getByRole('button', { name: '확인하기' }).click()
  await s.page.getByRole('dialog').getByRole('button', { name: '복구' }).click()
  await expect.poll(() => s.page.evaluate((id) => window.snotion.entries.get(id).then((e) => e?.content), IDS.e2)).toBe('되살릴 본문')
  await s.close()
})

test('초점 테두리는 키보드로 움직일 때만 보인다', async ({ start }) => {
  const { page: p, close } = await start()
  const ring = (): Promise<string> => p.evaluate(() => getComputedStyle(document.activeElement!).outlineStyle)
  await row(p, '설계 문서').click()
  await title(p).click()
  expect(await ring()).toBe('none')
  const more = p.getByRole('button', { name: '정한 것, 파일, 통계' })
  await more.click()
  await p.getByRole('menuitem', { name: '파일' }).click()
  // 메뉴가 닫히면 초점이 단추로 돌아온다
  await expect(more).toBeFocused()
  expect(await ring()).toBe('none')
  await p.keyboard.press('Tab')
  expect(await ring()).toBe('solid')
  await p.keyboard.press('Shift+Tab')
  await expect(more).toBeFocused()
  expect(await ring()).toBe('solid')
  await close()
})
