import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Locator, type Page } from '@playwright/test'
import type { SNotionBridge } from '../../src/shared/api'
import { addDays, localDate } from '../../src/shared/text'
import { launchApp } from './launch'

declare const window: Window & { snotion: SNotionBridge }
const today = localDate()
const tomorrow = addDays(today, 1)
let dir: string
let app: ElectronApplication
let page: Page
let errors: string[]
const ids: Record<string, string> = {}
test.use({ actionTimeout: 5000 })
test.beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'snotion-lines-'))
  ;({ app, page, errors } = await launchApp(dir))
  await page.getByRole('navigation', { name: '사이드바' }).waitFor()
  for (const [name, parent, color] of [['3라인 설비', null, '#3b82f6'], ['프레스 교체', null, '#f59e0b'], ['4라인', null, '#8b5cf6'], ['2공장', null, '#64748b']] as const)
    ids[name] = await create(name, parent, color)
  ids['점검4'] = await create('점검', ids['4라인']!, '#06b6d4')
  ids['점검2'] = await create('점검', ids['2공장']!, '#ec4899')
})
test.afterEach(async () => {
  expect(errors).toEqual([])
  await app.close()
  rmSync(dir, { recursive: true, force: true })
})

const create = (name: string, parentId: string | null, color: string): Promise<string> => page.evaluate((d) => window.snotion.projects.create(d).then((p) => p.id), { name, parentId, color })
const add = (title: string, content: string): Promise<string> => page.evaluate((d) => window.snotion.entries.create(d).then((e) => e.id), { title, content, entryDate: today })
const body = (id: string): Promise<string | undefined> => page.evaluate((x) => window.snotion.entries.get(x).then((e) => e?.content), id)
const journal = (): Promise<string> => page.evaluate((d) => window.snotion.entries.journal(d, false).then((e) => e?.content ?? ''), today)
const nav = (label: string): Promise<void> => page.getByRole('navigation', { name: '사이드바' }).getByRole('button', { name: new RegExp(`^${label}( \\d+)?$`) }).first().click()
const box = (): Locator => page.getByRole('combobox', { name: '할 일 추가' })
const picks = (): Locator => page.getByRole('listbox', { name: '프로젝트' })
const row = (text: string): Locator => page.locator('[data-task]', { hasText: text })
const undo = (): Promise<void> => page.getByRole('button', { name: '실행 취소' }).last().click()

test('할 일 추가에서 #으로 프로젝트를 고르고, 날짜와 함께 읽는다', async () => {
  await nav('할 일')
  await box().click()
  await box().pressSequentially('내일 14시 A사 전화 #프')
  await expect(picks().getByRole('option')).toHaveText(['프레스 교체'])
  await expect(picks().getByRole('option').first()).toHaveAttribute('aria-selected', 'true')
  await box().press('Enter')
  await expect(box()).toHaveValue('내일 14시 A사 전화 #프레스_교체 ')
  await expect(picks()).toHaveCount(0)
  await box().press('Enter')
  await expect(box()).toHaveValue('')
  await expect.poll(journal).toContain(`- [ ] A사 전화 #프레스_교체 14:00 >${tomorrow}`)
  await expect(row('A사 전화')).toContainText('프레스 교체')
  await expect(row('A사 전화')).not.toContainText('#')

  // '#'만 치거나 번호를 쓰는 Enter는 고르지 않고 더한다
  await box().pressSequentially('회의실 예약 #')
  await expect(picks().getByRole('option')).toHaveCount(6)
  await expect(picks().locator('[aria-selected="true"]')).toHaveCount(0)
  await box().pressSequentially('1')
  await expect(picks()).toHaveCount(0)
  await box().press('Enter')
  // 저장이 끝나야 칸이 비워진다
  await expect(box()).toHaveValue('')
  await expect.poll(journal).toContain(`- [ ] 회의실 예약 #1 >${today}`)

  // 같은 이름은 상위 이름을 옆에 적고, 고르면 상위를 붙인다. Esc는 목록만 닫는다
  await box().pressSequentially('필터 갈기 #점검')
  await expect(picks().getByRole('option')).toHaveText(['점검4라인', '점검2공장'])
  await box().press('Escape')
  await expect(picks()).toHaveCount(0)
  await expect(page.getByText('이름이 같은 프로젝트 2개')).toBeVisible()
  await expect(box()).toHaveValue('필터 갈기 #점검')
  await box().press('Escape')
  await box().pressSequentially('필터 갈기 #점')
  await box().press('ArrowDown')
  await box().press('Enter')
  await expect(box()).toHaveValue('필터 갈기 #2공장/점검 ')
  await box().press('Enter')
  await expect.poll(journal).toContain('- [ ] 필터 갈기 #2공장/점검')
  await expect(row('필터 갈기')).toContainText('2공장 / 점검')
})

test('프로젝트로 좁혀 보며 더하면 그 프로젝트를 적고, 줄 메뉴와 고르기 막대로 바꾼다', async () => {
  const id = await add('회의', `- [ ] 견적 확인 @정서연 14:00 >${today}\r\n- [ ] 도면 검토 #프레스_교체`)
  await nav('할 일')
  await page.getByRole('button', { name: '프로젝트: 모두' }).click()
  await page.getByRole('menuitem', { name: '3라인 설비' }).click()
  await box().click()
  await box().pressSequentially('설비 이력 정리')
  await expect(page.locator('[aria-live="polite"]', { hasText: '3라인 설비' })).toBeVisible()
  await box().press('Enter')
  await expect(row('설비 이력 정리')).toBeVisible()
  expect(await journal()).toContain(`- [ ] 설비 이력 정리 #3라인_설비 >${today}`)

  await page.getByRole('button', { name: '프로젝트: 3라인 설비' }).click()
  await page.getByRole('menuitem', { name: '모든 프로젝트' }).click()
  await row('견적 확인').getByRole('button', { name: /날짜 바꾸기|지금/ }).click()
  await page.getByRole('menuitem', { name: '프로젝트' }).click()
  await expect(page.getByRole('menuitem', { name: /따로 정하지 않음/ })).toContainText('미분류')
  await page.getByRole('menuitem', { name: '3라인 설비' }).click()
  await expect.poll(() => body(id)).toContain(`- [ ] 견적 확인 #3라인_설비 @정서연 14:00 >${today}\r\n`)
  await expect(page.getByRole('status').filter({ hasText: '‘견적 확인’의 프로젝트를 ‘3라인 설비’로 정했습니다.' })).toBeVisible()
  await undo()
  await expect.poll(() => body(id)).toContain(`- [ ] 견적 확인 @정서연 14:00 >${today}\r\n`)

  await row('견적 확인').getByRole('button', { name: '견적 확인 고르기' }).click()
  await row('도면 검토').getByRole('button', { name: '도면 검토 고르기' }).click()
  await page.getByRole('toolbar', { name: '고른 할 일 바꾸기' }).getByRole('button', { name: '프로젝트' }).click()
  await page.getByRole('menuitem', { name: '2공장' }).click()
  await expect.poll(() => body(id)).toBe(`- [ ] 견적 확인 #2공장 @정서연 14:00 >${today}\r\n- [ ] 도면 검토 #2공장`)
  await undo()
  await expect.poll(() => body(id)).toBe(`- [ ] 견적 확인 @정서연 14:00 >${today}\r\n- [ ] 도면 검토 #프레스_교체`)
})

test('편집기의 # 목록과 조각', async () => {
  const id = await add('점검 기록', '## 오후 점검 #3라인_설비\n\n- 소음 측정\n\n필터 #점검\n')
  await page.evaluate((x) => window.snotion.entries.get(x), id)
  await nav('모든 기록')
  await page.getByRole('button', { name: /점검 기록/ }).first().click()
  const prose = page.locator('.ProseMirror').last()
  await expect(prose.locator('h2 .project')).toHaveAttribute('data-text', '3라인 설비')
  await expect(prose.locator('.tag.many')).toHaveText('#점검')
  await prose.getByText('소음 측정').click()
  await page.keyboard.press('End')
  await page.keyboard.type(' #프레')
  const list = page.getByRole('listbox', { name: '자동 완성' })
  await expect(list.getByRole('option').first()).toContainText('프레스 교체')
  await expect(list.locator('[aria-selected="true"]')).toHaveCount(0)
  await page.keyboard.press('Tab')
  await expect.poll(() => body(id)).toContain('- 소음 측정 #프레스_교체')
  // 다른 줄로 가면 조각이 된다
  await prose.getByText('필터').click()
  await expect(prose.locator('li .project')).toHaveCSS('font-size', '0px')
  // 조각의 글은 ::after로 그려 요소의 상자는 높이가 없다. 보이는 자리를 누른다
  const at = await prose.locator('li .project').evaluate((el) => { const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y } })
  await page.keyboard.down('ControlOrMeta')
  await page.mouse.click(at.x, at.y)
  await page.keyboard.up('ControlOrMeta')
  await expect(page.getByRole('heading', { name: '프레스 교체' })).toBeVisible()
})

test('날짜 뒤에서 #으로 고른 프로젝트는 날짜 앞에 적어 날짜를 잃지 않는다', async () => {
  const id = await add('날짜 뒤', `- [ ] 배관 점검 @정서연 >${today}\n- 끝 줄`)
  await nav('모든 기록')
  await page.getByRole('button', { name: /날짜 뒤/ }).first().click()
  const prose = page.locator('.ProseMirror').last()
  await prose.getByText('배관 점검').click()
  await page.keyboard.press('End')
  await page.keyboard.type(' #프레')
  await expect(page.getByRole('listbox', { name: '자동 완성' }).getByRole('option').first()).toContainText('프레스 교체')
  await page.keyboard.press('Tab')
  await expect.poll(() => body(id)).toContain(`- [ ] 배관 점검 #프레스_교체 @정서연 >${today}\n`)
  // 커서는 줄 끝에 있고, 날짜를 다시 권하지 않는다
  await page.keyboard.type('!')
  await expect.poll(() => body(id)).toContain(`>${today}!`)
  await page.keyboard.press('Backspace')
  // 손으로 날짜 뒤에 적은 줄에는 둘째 날짜를 권하지 않는다
  await page.keyboard.type(' 14:00 #3라인_설비 ')
  await expect(prose.locator('[data-read]')).toHaveCount(0)
})

test('프로젝트 화면은 다른 기록에 적은 것을 보이고, 거기서 끝내고 그 줄로 간다', async () => {
  const day = [
    '# 업무', '- 업체와 통화 #프레스_교체', '  - 1월 9일로 확정', `- [ ] A사 전화 #프레스_교체 @정서연 14:00 >${tomorrow}`,
    ...Array.from({ length: 8 }, (_, i) => `- 메모 ${i + 1} #프레스_교체`), '- 남의 줄'
  ].join('\n')
  const id = await add('회의', day)
  await page.getByRole('treeitem', { name: '프레스 교체', exact: true }).click()
  const box = page.getByRole('region', { name: '다른 기록에 적은 것' })
  await expect(box).toContainText('업체와 통화 · 1월 9일로 확정')
  await expect(box).toContainText('회의')
  await expect(box).not.toContainText('남의 줄')
  await expect(box.locator('header > span')).toHaveText('10')
  const shown = await box.locator('[data-first]').count()
  expect([5, 8]).toContain(shown)
  await box.getByRole('button', { name: '다른 기록에 적은 것 모두 보기' }).click()
  await expect(box.locator('[data-first]')).toHaveCount(10)
  // 요약은 다른 기록의 할 일도 센다
  const summary = page.getByRole('region', { name: '할 일' }).first()
  await expect(summary).toContainText('남은 일 1개')
  await box.getByRole('checkbox', { name: 'A사 전화 완료' }).click()
  await expect.poll(() => body(id)).toContain(`- [x] A사 전화 #프레스_교체 ✅ ${today} @정서연 14:00`)
  await expect(summary).toContainText('1개 가운데 1개 끝냄')
  await box.getByRole('button', { name: /^업체와 통화/ }).click()
  await expect(page.locator('.ProseMirror').last()).toContainText('업체와 통화')
})

test('이름을 바꾸면 열어 둔 글의 표시도 바뀌고, 실행 취소하면 돌아온다', async () => {
  const id = await add('회의', '# 업무\n\n- 업체와 통화 #프레스_교체\n- 남의 줄')
  await page.getByRole('button', { name: /^회의/ }).first().click()
  const editor = page.locator('.ProseMirror').last()
  await expect(editor).toContainText('업체와 통화')
  await editor.getByText('남의 줄').click()
  await page.keyboard.press('End')
  await page.keyboard.type(' 덧붙임')
  // 저장을 기다리지 않고 바꿔도 친 글이 남는다
  await page.getByRole('treeitem', { name: '프레스 교체', exact: true }).click({ button: 'right' })
  await page.getByRole('menuitem', { name: '편집' }).click()
  const dialog = page.getByRole('dialog', { name: '프로젝트 편집' })
  await dialog.getByRole('textbox', { name: '프로젝트 이름' }).fill('프레스 2호')
  await dialog.getByRole('button', { name: '저장' }).click()
  await expect(page.getByText('기록 1개의 # 표시를 새 이름으로 바꿨습니다.')).toBeVisible()
  await expect.poll(() => body(id)).toContain('- 업체와 통화 #프레스_2호\n- 남의 줄 덧붙임')
  await expect(editor).toContainText('#프레스_2호')
  await undo()
  await expect.poll(() => body(id)).toContain('- 업체와 통화 #프레스_교체\n- 남의 줄 덧붙임')
  await expect(page.getByRole('treeitem', { name: '프레스 교체', exact: true })).toBeVisible()
  await expect(editor).toContainText('#프레스_교체')
})

test('같은 이름을 만들 때는 창에서 미리 말하고, 만든 뒤 표시에 상위를 붙인다', async () => {
  const id = await add('메모', '- 배관 확인 #3라인_설비')
  await create('배관', ids['4라인']!, '#06b6d4')
  const other = await add('메모 2', '- 누수 #배관')
  await page.getByRole('treeitem', { name: '2공장', exact: true }).click({ button: 'right' })
  await page.getByRole('menuitem', { name: '하위 프로젝트 추가' }).click()
  const dialog = page.getByRole('dialog', { name: '새 프로젝트' })
  await dialog.getByRole('textbox', { name: '프로젝트 이름' }).fill('배관')
  await expect(dialog.getByRole('status')).toHaveText('‘4라인’에도 이름이 같은 프로젝트가 있습니다. 기록 1개에 적은 #배관을 #4라인/배관으로 바꿔 구분합니다.')
  await dialog.getByRole('button', { name: '만들기' }).click()
  await expect(page.getByText('기록 1개의 # 표시를 새 이름으로 바꿨습니다.')).toBeVisible()
  expect(await body(other)).toBe('- 누수 #4라인/배관')
  expect(await body(id)).toBe('- 배관 확인 #3라인_설비')
})
