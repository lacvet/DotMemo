import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Locator, type Page } from '@playwright/test'
import type { SNotionBridge } from '../../src/shared/api'
import { addDays, localDate } from '../../src/shared/text'
import { IDS } from '../legacy-fixture'
import { seed } from '../unit/views/seed'
import { launchApp } from './launch'

declare const window: Window & { snotion: SNotionBridge }
let dir: string
let app: ElectronApplication
let page: Page
let errors: string[]
const start = async (): Promise<void> => { ({ app, page, errors } = await launchApp(dir)); await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.setBounds({ width: 1360, height: 860 })); await page.getByRole('navigation', { name: '사이드바' }).waitFor() }
test.use({ actionTimeout: 5000 })
test.beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'snotion-views-'))
  seed(dir, 40)
  await start()
})
test.afterEach(async () => {
  expect(errors).toEqual([])
  await app.close()
  rmSync(dir, { recursive: true, force: true })
})

const nav = async (label: string): Promise<void> => {
  const side = page.getByRole('navigation', { name: '사이드바' })
  // 자주 쓰지 않는 화면은 아래 메뉴에 모여 있다
  if (['정한 것', '파일', '그래프', '통계', '보관함'].includes(label)) {
    await side.getByRole('button', { name: '정한 것, 파일, 통계' }).click()
    await page.getByRole('menuitem', { name: label }).click()
  } else await side.getByRole('button', { name: new RegExp(`^${label}( \\d+)?$`) }).first().click()
}
const entry = (id: string) => page.evaluate((x) => window.snotion.entries.get(x), id)
async function setView(type: string): Promise<void> {
  await page.getByRole('main').getByRole('button', { name: '보기 설정' }).click()
  await page.getByRole('group', { name: '보기 종류' }).getByRole('button', { name: type }).click()
  await page.keyboard.press('Escape')
}
async function find(text: string): Promise<void> {
  await page.getByLabel('이 보기에서 찾기').fill(text)
}
async function drag(from: Locator, to: Locator): Promise<void> {
  const a = (await from.boundingBox())!
  const b = (await to.boundingBox())!
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2)
  await page.mouse.down()
  await page.mouse.move(a.x + a.width / 2 + 10, a.y + a.height / 2 + 10, { steps: 3 })
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 8 })
  // dnd-kit은 놓을 곳을 다음 프레임에 확정한다
  await page.waitForTimeout(120)
  await page.mouse.up()
}

test('표에서 값을 편집한다', async () => {
  await nav('모든 기록')
  await setView('표')
  await find('설계 문서')
  const row = page.locator(`[role="row"][data-entry-id="${IDS.e2}"]`)
  await row.locator('[data-field="status"]').click()
  await page.getByRole('option', { name: '완료' }).click()
  await expect(row.locator('[data-field="status"]')).toHaveText('완료')
  await expect.poll(async () => (await entry(IDS.e2))?.status).toBe('Done')
  // 키보드: 왼쪽 칸(제목)으로 가서 Enter로 편집
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('Enter')
  await page.getByLabel('제목 편집').fill('설계 문서 2판')
  await page.keyboard.press('Enter')
  await expect(row.locator('[data-field="title"]')).toContainText('설계 문서 2판')
  await expect.poll(async () => (await entry(IDS.e2))?.title).toBe('설계 문서 2판')
  await expect.poll(async () => (await entry(IDS.e1))?.content.includes('[[설계 문서 2판]]')).toBe(true)
})

test('표에서 사용자 속성을 만들고 값을 넣는다', async () => {
  await nav('모든 기록')
  await setView('표')
  await find('설계 문서')
  await page.getByTestId('table-scroller').getByRole('button', { name: '속성 추가' }).click()
  await page.getByLabel('이름').fill('담당자')
  await page.getByRole('button', { name: '만들기', exact: true }).click()
  const cell = page.locator(`[role="row"][data-entry-id="${IDS.e2}"] [aria-label="담당자"]`)
  await cell.click()
  await page.getByLabel('담당자 편집').fill('김민지')
  await page.keyboard.press('Enter')
  await expect(cell).toHaveText('김민지')
  await expect.poll(async () => Object.values((await page.evaluate((x) => window.snotion.properties.values([x]), IDS.e2))[IDS.e2] ?? {})).toEqual(['김민지'])
})

test('보드에서 끌기와 키보드로 상태를 바꾼다', async () => {
  await nav('모든 기록')
  await setView('보드')
  await find('설계 문서')
  const card = page.locator(`[data-column][data-entry-id="${IDS.e2}"]`)
  await expect(card).toHaveAttribute('data-column', 'Active')
  await drag(card, page.locator('section[data-group="Done"]'))
  await expect(card).toHaveAttribute('data-column', 'Done')
  await expect.poll(async () => (await entry(IDS.e2))?.status).toBe('Done')
  await card.focus()
  await page.keyboard.press('Alt+ArrowLeft')
  await expect(card).toHaveAttribute('data-column', 'Waiting')
  await expect(card).toBeFocused()
  await expect.poll(async () => (await entry(IDS.e2))?.status).toBe('Waiting')
  await page.getByRole('button', { name: '실행 취소' }).last().click()
  await expect.poll(async () => (await entry(IDS.e2))?.status).toBe('Done')
})

test('카드에는 손댄 값만 적고, 그림이 없는 카드는 글을 보인다', async () => {
  const [plain, set] = await page.evaluate(async () => {
    const parent = await window.snotion.projects.create({ name: '출시', color: '#2563EB' })
    const sub = await window.snotion.projects.create({ name: '포장', color: '#16A34A', parentId: parent.id })
    const make = (o: object) => window.snotion.entries.create({ content: '골판지 두 가지를 견준다.\n\n- [ ] 견적 받기\n- [x] 견본 받기', ...o }).then((e) => e.id)
    return [await make({ title: '손대지 않은 카드' }), await make({ title: '손댄 카드', projectId: sub.id, priority: 'High' })] as const
  })
  await nav('모든 기록')
  await setView('보드')
  await find('카드')
  const card = (id: string) => page.locator(`main [data-entry-id="${id}"]`)
  await expect(card(plain)).toContainText('손대지 않은 카드')
  await expect(card(plain)).not.toContainText('보통')
  await expect(card(set)).toContainText('높음')
  // 상위 프로젝트 없이 제 이름만 적는다
  await expect(card(set).getByText('포장', { exact: true })).toBeVisible()
  await expect(card(set)).toContainText('1/2')
  await setView('갤러리')
  await expect(card(plain)).toHaveAttribute('data-text', 'true')
  await expect(card(plain)).toContainText('골판지 두 가지를 견준다.')
  await setView('타임라인')
  await expect(card(set)).toHaveAttribute('data-point', 'true')
  await expect(card(plain)).not.toContainText('진행')
})

test('달력에서 끌기와 키보드로 날짜를 옮긴다', async () => {
  const today = localDate()
  const to = today.endsWith('01') ? addDays(today, 1) : addDays(today, -1)
  const id = await page.evaluate((d) => window.snotion.entries.create({ title: '옮길 기록', entryDate: d }).then((e) => e.id), today)
  await nav('달력')
  // 하루에 여러 개여도 모두 보이는 주 보기로 확인한다. 주 보기는 월요일에 시작한다
  const week = (d: string): string => addDays(d, -((new Date(`${d}T12:00`).getDay() + 6) % 7))
  const both = week(today) === week(to)
  if (both) await page.getByRole('radio', { name: '주', exact: true }).click()
  const ev = page.locator(`[data-ev="e:${id}"]`)
  await drag(ev, page.locator(`[role="gridcell"][data-date="${to}"]`))
  await expect(page.locator(`[role="gridcell"][data-date="${to}"] [data-ev="e:${id}"]`)).toBeVisible()
  await expect.poll(async () => (await entry(id))?.entryDate).toBe(to)
  await (both ? ev.getByRole('button') : ev).focus()
  await page.keyboard.press(to < today ? 'Alt+ArrowRight' : 'Alt+ArrowLeft')
  await expect.poll(async () => (await entry(id))?.entryDate).toBe(today)
})

test('저장된 보기는 앱을 다시 켜도 그대로다', async () => {
  await nav('모든 기록')
  await page.getByRole('button', { name: '보기 추가' }).click()
  await page.getByRole('menuitem', { name: '보드' }).click()
  const tabs = page.getByRole('tablist', { name: '보기' }).getByRole('tab')
  await expect(tabs).toHaveCount(2)
  await page.getByRole('tablist', { name: '보기' }).getByRole('tab', { selected: true }).click({ button: 'right' })
  await page.getByRole('menuitem', { name: '이름 바꾸기' }).click()
  await expect(page.getByRole('dialog').getByRole('textbox')).toBeFocused()
  await page.keyboard.press('ControlOrMeta+A')
  await page.keyboard.type('진행 현황')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('tab', { name: '진행 현황' })).toHaveAttribute('aria-selected', 'true')
  await page.waitForTimeout(400)
  await app.close()
  await start()
  await nav('모든 기록')
  await expect(page.getByRole('tab', { name: '진행 현황' })).toHaveAttribute('aria-selected', 'true')
  await expect(page.locator('section[data-group="Active"]')).toBeVisible()
})

test('필터로 좁히고 여러 기록을 한 번에 바꾼다', async () => {
  await nav('모든 기록')
  await page.getByRole('button', { name: /^필터/ }).click()
  await page.getByRole('button', { name: /조건 추가/ }).click()
  await page.getByRole('menuitem', { name: '상태' }).click().catch(() => {})
  await page.getByRole('button', { name: '상태 값' }).click()
  await page.getByRole('option', { name: '대기' }).click()
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  const before = await page.evaluate(() => window.snotion.entries.list({ status: ['Waiting'] }).then((l) => l.length))
  expect(before).toBeGreaterThan(1)
  await expect(page.locator('main [data-entry-id]')).toHaveCount(before)
  await page.locator('main [data-entry-id]').first().focus()
  await page.keyboard.press('ControlOrMeta+A')
  const bar = page.getByRole('toolbar', { name: '선택한 기록 작업' })
  await bar.getByRole('button', { name: '상태' }).click()
  await page.getByRole('menuitem', { name: '완료' }).or(page.getByRole('menuitemcheckbox', { name: '완료' })).click()
  await expect.poll(() => page.evaluate(() => window.snotion.entries.list({ status: ['Waiting'] }).then((l) => l.length))).toBe(0)
  await page.getByRole('button', { name: '실행 취소' }).last().click()
  await expect.poll(() => page.evaluate(() => window.snotion.entries.list({ status: ['Waiting'] }).then((l) => l.length))).toBe(before)
})

test('할 일을 완료하고 날짜를 바꾸면 본문도 바뀐다', async () => {
  const due = localDate()
  const id = await page.evaluate((d) => window.snotion.entries.create({ title: '할 일 기록', content: `- [ ] 견적 확인 >${d}\n- [ ] 도면 검토 >${d}` }).then((e) => e.id), due)
  await nav('할 일')
  await page.getByRole('checkbox', { name: '견적 확인 완료' }).click()
  await expect.poll(async () => (await entry(id))?.content).toContain('- [x] 견적 확인')
  await page.locator('[data-task]', { hasText: '도면 검토' }).getByRole('button', { name: '날짜 바꾸기' }).click()
  await page.getByRole('menuitem', { name: '내일' }).click()
  await expect.poll(async () => (await entry(id))?.content).toContain(`- [ ] 도면 검토 >${addDays(due, 1)}`)
})

test('휴지통에서 복원하고 영구 삭제는 확인을 받는다', async () => {
  await nav('휴지통')
  const row = page.locator(`[data-trash-id="${IDS.e4}"]`)
  await row.hover()
  await row.getByRole('button', { name: '복원' }).click()
  await expect(row).toHaveCount(0)
  expect((await entry(IDS.e4))?.deletedAt ?? null).toBeNull()
  await page.evaluate((x) => window.snotion.entries.remove([x]), IDS.e4)
  await row.hover()
  await row.getByRole('button', { name: '영구 삭제' }).click()
  await page.getByRole('alertdialog').or(page.getByRole('dialog')).getByRole('button', { name: '취소' }).click()
  await expect(row).toBeVisible()
  await row.hover()
  await row.getByRole('button', { name: '영구 삭제' }).click()
  await page.getByRole('alertdialog').or(page.getByRole('dialog')).getByRole('button', { name: '영구 삭제' }).click()
  await expect.poll(() => entry(IDS.e4)).toBeNull()
})

test('휴지통은 첫 글을 함께 보이고, 찾는 동안에는 비우기를 두지 않는다', async () => {
  await page.evaluate(async () => {
    for (const [title, content] of [['메모', '창고 열쇠는 둘째 서랍에 있다.'], ['메모', '다른 글이다.']] as const) {
      const e = await window.snotion.entries.create({ title, content })
      await window.snotion.entries.remove([e.id])
    }
  })
  await nav('휴지통')
  const rows = page.locator('[data-trash-id]')
  await expect(rows.filter({ hasText: '창고 열쇠는 둘째 서랍에 있다.' })).toHaveCount(1)
  await expect(page.getByRole('button', { name: '비우기' })).toBeVisible()
  await page.getByLabel('지운 기록 찾기').fill('열쇠')
  await expect(rows).toHaveCount(1)
  await expect(page.getByRole('button', { name: '비우기' })).toHaveCount(0)
  await rows.first().getByRole('button', { name: '메모' }).click()
  await expect(page.getByRole('dialog', { name: '메모' })).toContainText('창고 열쇠는 둘째 서랍에 있다.')
  await page.getByRole('dialog').getByRole('button', { name: '복원' }).click()
  await expect(page.getByText('맞는 기록이 없습니다')).toBeVisible()
})

test('파일 미리 보기에서 화살표로 앞뒤 파일을 넘긴다', async () => {
  const names = ['가.txt', '나.txt', '다.csv']
  const files = names.map((n) => { const f = join(dir, n); writeFileSync(f, `${n}의 글`); return f })
  await page.evaluate(async (paths) => {
    const e = await window.snotion.entries.create({ title: '파일 기록' })
    await window.snotion.attachments.addFiles(e.id, paths)
  }, files)
  await nav('파일')
  await page.getByLabel('파일 이름, 기록 제목').fill('파일 기록')
  const cards = page.getByRole('button', { name: /미리보기$/ })
  await expect(cards).toHaveCount(3)
  const order = await cards.evaluateAll((l) => l.map((x) => x.getAttribute('aria-label')!.replace(' 미리보기', '')))
  await cards.first().click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.locator('pre')).toHaveText(`${order[0]}의 글`)
  await expect(dialog.getByRole('button', { name: '이전 파일' })).toBeDisabled()
  await page.keyboard.press('ArrowRight')
  await expect(dialog.locator('pre')).toHaveText(`${order[1]}의 글`)
  await dialog.getByRole('button', { name: '다음 파일' }).click()
  await expect(dialog.locator('pre')).toHaveText(`${order[2]}의 글`)
  await page.keyboard.press('ArrowRight')
  await expect(dialog).toContainText('3 / 3')
  await page.keyboard.press('ArrowLeft')
  await expect(dialog).toContainText('2 / 3')
  // 닫으면 마지막에 본 파일에 초점이 있다. 이어서 Tab으로 다닐 수 있다
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(cards.nth(1)).toBeFocused()
})

test('PDF를 앱 안에서 본다', async () => {
  // 쪽 하나짜리 PDF
  const file = join(dir, '안내.pdf')
  writeFileSync(file, '%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>')
  await page.evaluate(async (f) => {
    const e = await window.snotion.entries.create({ title: 'PDF 기록' })
    await window.snotion.attachments.addFiles(e.id, [f])
  }, file)
  await nav('파일')
  await page.getByRole('button', { name: '안내.pdf 미리보기' }).click()
  // 크로미움의 PDF 보기가 문서를 자기 안쪽 틀에 띄운다. 막히면 그 틀의 주소가 비어 있어 바깥 틀 하나만 남는다
  await expect.poll(() => page.frames().filter((f) => /^snotion-file:.*\.pdf$/.test(f.url())).length, { timeout: 15_000 }).toBe(2)
})

test('그래프에서 기록을 찾아 열고 마인드맵에서 제목으로 이동한다', async () => {
  await nav('그래프')
  await page.getByLabel('그래프에서 찾기').fill('설계 문서')
  await page.getByRole('option', { name: '설계 문서' }).click()
  const panel = page.getByRole('complementary', { name: '고른 기록' })
  await expect(panel).toContainText('주간 회의')
  await panel.getByRole('button', { name: '기록 열기' }).click()
  await expect(page.getByRole('main')).toContainText('표준 회의록을 정리한다')
  await page.keyboard.press('ControlOrMeta+M')
  const tree = page.getByRole('tree', { name: '제목 구조' })
  await tree.getByRole('treeitem', { name: '개요' }).click()
  await expect(tree).toHaveCount(0)
})

test('마인드맵에서 접고 펼치며 제목을 누르면 본문의 그 자리로 간다', async () => {
  const content = Array.from({ length: 12 }, (_, i) => `## 단원 ${i + 1}\n\n${'긴 본문 줄입니다.\n\n'.repeat(12)}### 세부 ${i + 1}\n\n내용\n`).join('\n')
  await page.evaluate((c) => window.snotion.entries.create({ title: '긴 문서', content: c }), content)
  await nav('모든 기록')
  await find('긴 문서')
  await page.locator('main [data-entry-id]', { hasText: '긴 문서' }).click()
  const target = page.locator('.ProseMirror').getByRole('heading', { name: '단원 11', exact: true })
  await expect(target).not.toBeInViewport()
  await page.keyboard.press('ControlOrMeta+M')
  const tree = page.getByRole('tree', { name: '제목 구조' })
  await tree.getByRole('button', { name: '단원 11 접기' }).click()
  await expect(tree.getByRole('treeitem', { name: '세부 11' })).toHaveCount(0)
  await tree.getByRole('button', { name: '단원 11 펼치기' }).click()
  await expect(tree.getByRole('treeitem', { name: '세부 11' })).toBeVisible()
  await tree.getByRole('treeitem', { name: '단원 11', exact: true }).click()
  await expect(tree).toHaveCount(0)
  await expect(target).toBeInViewport()
})

test('모든 화면이 오류 없이 열린다', async () => {
  await nav('모든 기록')
  for (const v of ['표', '보드', '달력', '갤러리', '타임라인', '목록']) await setView(v)
  for (const v of ['오늘', '달력', '할 일', '파일', '그래프', '통계', '보관함', '휴지통']) {
    await nav(v)
    await expect(page.getByRole('main').getByRole('heading').first()).toBeVisible()
  }
})

test('통계는 실제 숫자를 보여 주고 활동 칸에서 그날 달력으로 간다', async () => {
  await nav('통계')
  const o = await page.evaluate(() => window.snotion.stats.overview())
  await expect(page.locator('dl')).toContainText(`${o.totalEntries}`)
  const status = page.getByRole('region', { name: '상태별 기록' })
  await status.getByRole('button', { name: '표로 보기' }).click()
  await expect(status.getByRole('row', { name: /^완료/ })).toContainText(String(o.byStatus.find((s) => s.status === 'Done')!.entries))
  await expect(page.getByRole('region', { name: '자주 쓴 단어' })).toContainText('공정')
  const day = addDays(localDate(), -10)
  await page.locator(`rect[data-date="${day}"]`).click()
  await expect(page.locator(`[role="gridcell"][data-date="${day}"]`)).toHaveAttribute('data-picked', 'true')
})

/** 창을 이 크기로 바꾸고 화면이 따라올 때까지 기다린다 */
const size = async (width: number, height: number): Promise<void> => {
  await page.setViewportSize({ width, height })
  await expect.poll(() => page.evaluate(() => window.innerWidth)).toBe(width)
}
test('좁은 창에서도 목록의 칸이 제목과 겹치지 않고, 프로젝트 이름은 하위 프로젝트에만 보인다', async () => {
  const [parent, child] = await page.evaluate(async () => {
    const a = await window.snotion.projects.create({ name: '설비 관리' })
    const b = await window.snotion.projects.create({ name: '센서 교체', parentId: a.id })
    const tags = ['업무/주간', '회의', '설비']
    await window.snotion.entries.create({ title: '제목이 긴 상위 프로젝트의 기록입니다', projectId: a.id, tags, content: '- [ ] 부품 확인' })
    await window.snotion.entries.create({ title: '제목이 긴 하위 프로젝트의 기록입니다', projectId: b.id, tags, content: '- [ ] 도면 확인' })
    return [a.id, b.id]
  })
  expect(parent && child).toBeTruthy()
  await page.getByRole('treeitem', { name: '설비 관리', exact: true }).click()
  const row = page.locator('[data-entry-id]').filter({ hasText: '하위 프로젝트의 기록' })
  for (const w of [1360, 1000, 860, 720]) {
    await size(w, 800)
    await expect(row.locator('[data-f="entryDate"]')).toBeVisible()
    // 칸은 창의 폭이 바뀐 다음 프레임에 다시 정해진다. 바뀐 순간에 한 번만 재지 않는다
    await expect.poll(() => page.locator('[data-testid="list-scroller"] [data-entry-id]').evaluateAll((rows) => rows.filter((r) => {
      const cells = [...r.querySelectorAll('[data-f]')].map((c) => c.getBoundingClientRect().left)
      const title = r.querySelector('[data-f]')!.parentElement!.previousElementSibling!.getBoundingClientRect()
      return Math.min(...cells) < title.right || title.width < 220
    }).length), { message: `${w}px`, timeout: 2000 }).toBe(0)
  }
  await size(1360, 860)
  await expect(row.locator('[data-f="project"]')).toHaveText('센서 교체')
  await expect(row.locator('[data-f="project"] [title]')).toHaveAttribute('title', '설비 관리 / 센서 교체')
  await expect(page.locator('[data-entry-id]').filter({ hasText: '상위 프로젝트의 기록' }).locator('[data-f="project"]')).toHaveText('')
})

test('달력, 할 일, 모든 기록, 정한 것의 머리글과 본문이 같은 자리에서 시작한다', async () => {
  const left = (sel: string) => page.locator(sel).first().evaluate((e) => e.getBoundingClientRect().left)
  const heads = new Set<string>()
  for (const [name, body] of [['모든 기록', null], ['정한 것', null], ['할 일', '[role="tablist"][aria-label="할 일 나누기"]'], ['달력', '[role="grid"]']] as const) {
    await size(1360, 860)
    await nav(name)
    const h1 = page.getByRole('main').getByRole('heading', { level: 1 })
    await expect(h1).toBeVisible()
    for (const w of [1360, 720]) {
      await size(w, 800)
      heads.add(await h1.evaluate((e) => getComputedStyle(e.querySelector('button') ?? e).fontSize))
      if (body) await expect.poll(async () => Math.abs((await left(`main ${body}`)) - (await left('main h1'))), { message: `${name} ${w}px` }).toBeLessThanOrEqual(1)
    }
  }
  expect([...heads]).toEqual(['28px'])
})

test('좁은 창에서는 오늘 할 일이 먼저 보이고, 보고서에 넣을 내용은 위에 접혀 있다', async () => {
  await page.evaluate(async () => {
    const e = await window.snotion.entries.journal(new Date().toLocaleDateString('sv'), true)
    await window.snotion.entries.update(e!.id, { content: Array.from({ length: 40 }, (_, i) => `- 한 일 ${i + 1}`).join('\n') })
  })
  await nav('보고서')
  await size(720, 800)
  const side = page.getByLabel('보고서에 넣을 것')
  await expect(side.getByRole('checkbox').first()).toBeHidden()
  await side.getByRole('button', { name: '넣을 내용 고르기' }).click()
  await expect(side.getByRole('checkbox').first()).toBeInViewport()
  await size(1360, 860)
  await nav('오늘')
  await size(720, 800)
  await expect(page.getByRole('heading', { name: '오늘 할 일' })).toBeInViewport()
  const top = (name: string) => page.getByRole('heading', { name }).evaluate((e) => e.getBoundingClientRect().top)
  expect(await top('오늘 할 일')).toBeLessThan(await top('최근 기록'))
})

test('좁은 달력 칸에서는 공휴일 이름을 빼고 날짜만 남긴다', async () => {
  await nav('달력')
  const grid = page.getByRole('grid').last()
  // 1월 1일이 있는 달로 간다
  await expect.poll(async () => {
    if (await grid.locator('[data-date$="-01-01"][data-out="false"]').count()) return true
    await page.getByRole('main').getByRole('button', { name: '다음 달' }).click()
    return false
  }, { timeout: 15_000 }).toBe(true)
  const day = grid.locator('[data-date$="-01-01"]')
  const names = (): Promise<{ wide: number; cut: number }> => grid.locator('[data-off="true"]').evaluateAll((cells) => {
    const w = cells.map((c) => c.querySelector('span[title]')!.getBoundingClientRect().width)
    return { wide: w.filter((x) => x > 0).length, cut: w.filter((x) => x > 0 && x < 36).length }
  })
  await expect(day).toContainText('신정')
  expect((await names()).wide).toBeGreaterThan(0)
  for (const w of [1100, 860, 720, 600, 520, 480]) {
    await size(w, 760)
    await expect.poll(async () => (await names()).cut, { message: `${w}px`, timeout: 2000 }).toBe(0)
  }
  // 이름은 날짜에 마우스를 올리면 나온다
  await expect(day.locator('span[title]').last()).toHaveAttribute('title', '신정')
})
