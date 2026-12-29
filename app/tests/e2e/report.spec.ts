/** 정한 것 모아 보기, 프로젝트 요약, 보고서 화면 */
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Locator, type Page } from '@playwright/test'
import { addDays, localDate } from '../../src/shared/text'
import { launchApp, paste } from './launch'

const today = localDate()
let dir: string
let app: ElectronApplication
let page: Page
let errors: string[]
test.use({ actionTimeout: 5000 })
test.beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'snotion-report-'))
  ;({ app, page, errors } = await launchApp(dir))
  await page.getByRole('navigation', { name: '사이드바' }).waitFor()
})
test.afterEach(async () => {
  expect(errors).toEqual([])
  await app.close()
  rmSync(dir, { recursive: true, force: true })
})
const project = (name: string, parentId?: string): Promise<string> => page.evaluate((d) => window.snotion.projects.create(d).then((p) => p.id), { name, parentId })
const add = (title: string, content: string, projectId?: string): Promise<string> =>
  page.evaluate((d) => window.snotion.entries.create(d).then((e) => e.id), { title, content, projectId, entryDate: today })
const side = (): Locator => page.getByRole('navigation', { name: '사이드바' })
const screen = (name: string): Locator => page.getByRole('region', { name, exact: true })
const heading = (name: string): Locator => screen('보고서').getByRole('article').getByRole('heading', { name, exact: true })
/** 클립보드에 든 서식 있는 글 */
const rich = (): Promise<string> => app.evaluate(async ({ clipboard }) => { const x = await (await clipboard.read())[0]!.getType('text/html'); return typeof x === 'string' ? x : (x as Blob).text() })
const clip = (): Promise<string> => app.evaluate(({ clipboard }) => clipboard.readText())
/** 복사 전에 비운다. 클립보드는 시험이 끝나도 남아, 앞 회차의 글을 새로 복사한 글로 읽을 수 있다 */
const emptyClip = (): Promise<void> => app.evaluate(({ clipboard }) => clipboard.clear())

test('회의에서 정한 것을 적으면 한곳에 모이고 프로젝트로 거른다', async () => {
  const portal = await project('고객 포털')
  const part = await project('알림', portal)
  await add('물류 회의', '## 결정 사항\n\n- 설치는 3월에 한다.\n')
  await add('알림 회의', '> [!SUCCESS] 결정\n> 문자 대신 메일로 보낸다.\n', part)
  const id = await add('포털 회의', '', portal)
  await side().getByRole('button', { name: '모든 기록' }).click()
  await page.getByText('포털 회의').first().dblclick()
  await page.locator('.ProseMirror').first().click()
  await page.keyboard.type('/결정')
  await expect(page.getByRole('option', { name: /^결정/ })).toBeVisible()
  await page.keyboard.press('Enter')
  await page.keyboard.type('1월 15일에 연다.')
  await expect(page.locator('.callout[data-decision]')).toContainText('1월 15일에 연다.')
  await expect.poll(() => page.evaluate((x) => window.snotion.entries.get(x).then((e) => e!.content.trimEnd()), id)).toBe('> [!SUCCESS] 결정\n> 1월 15일에 연다.')

  await side().getByRole('button', { name: '정한 것, 파일, 통계' }).click()
  await page.getByRole('menuitem', { name: '정한 것' }).click()
  const s = screen('정한 것')
  for (const t of ['설치는 3월에 한다.', '문자 대신 메일로 보낸다.', '1월 15일에 연다.']) await expect(s.getByText(t)).toBeVisible()
  await s.getByRole('button', { name: '프로젝트: 모두' }).click()
  await page.getByRole('menuitemcheckbox', { name: '고객 포털' }).or(page.getByRole('menuitem', { name: '고객 포털' })).first().click()
  await expect(s.getByText('설치는 3월에 한다.')).toHaveCount(0)
  // 하위 프로젝트에서 정한 것도 함께 보인다
  await expect(s.getByText('문자 대신 메일로 보낸다.')).toBeVisible()
  await s.getByRole('textbox', { name: '정한 것 찾기' }).fill('1월')
  await expect(s.getByText('문자 대신 메일로 보낸다.')).toHaveCount(0)
  await s.getByText('1월 15일에 연다.').click()
  await expect(page.getByLabel('제목', { exact: true })).toHaveValue('포털 회의')
})

test('프로젝트 화면이 다음 마감과 정한 것, 기다리는 일을 요약하고 그 프로젝트의 보고서를 연다', async () => {
  const portal = await project('고객 포털')
  await project('물류')
  await add('포털 회의', `- [ ] 문구 확인 >${addDays(today, 1)}\n- [ ] 업체 답변 @정서연 >${addDays(today, -1)}\n- [ ] 자료 정리\n\n> [!SUCCESS] 결정\n> A안으로 한다.\n`, portal)
  await add('물류 회의', '- [x] 견적 받기\n')
  await side().getByText('고객 포털').click()
  const s = screen('고객 포털')
  await expect(s.getByRole('region', { name: '다음 마감' })).toContainText('문구 확인')
  await expect(s.getByRole('region', { name: '최근에 정한 것' })).toContainText('A안으로 한다.')
  const tasks = s.getByRole('region', { name: '할 일' })
  await expect(tasks).toContainText('남은 일 3개')
  await expect(tasks).toContainText('3개 가운데 0개 끝냄')
  // 지난 일을 맨 앞에 놓고, 여기서 바로 끝낼 수 있다
  const due = s.getByRole('region', { name: '다음 마감' })
  await expect(due.locator('time')).toHaveText(['1일 지남', '내일'])
  await due.getByRole('checkbox', { name: '문구 확인 완료' }).click()
  await expect(tasks).toContainText('3개 가운데 1개 끝냄')
  await expect(due.getByText('문구 확인')).toHaveCount(0)

  await s.getByRole('button', { name: '진행 상황 보고서' }).click()
  await expect(heading('정한 것')).toBeVisible()
  await expect(screen('보고서').getByRole('checkbox', { name: '고객 포털' })).toBeChecked()
  await expect(screen('보고서').getByRole('checkbox', { name: '물류' })).not.toBeChecked()
  await expect(screen('보고서').getByText('견적 받기')).toHaveCount(0)
  // 사이드바로 다시 열면 저장해 둔 선택(모두)으로 돌아간다
  await side().getByRole('button', { name: '보고서' }).click()
  await expect(screen('보고서').getByText('견적 받기')).toBeVisible()

  await side().getByText('고객 포털').click()
  await tasks.getByRole('button', { name: '할 일 모두 보기' }).click()
  await expect(screen('할 일').getByRole('button', { name: '프로젝트: 고객 포털' })).toBeVisible()
  await side().getByText('고객 포털').click()
  await tasks.getByRole('button', { name: '기다리는 일 1개' }).click()
  await expect(screen('할 일').getByRole('tab', { name: /^기다리는/ })).toHaveAttribute('aria-selected', 'true')
})

test('보고서에 넣을 내용과 프로젝트를 고르고, 출처 없이 복사하고 기록으로 남긴다', async () => {
  const portal = await project('고객 포털')
  await add('설계 회의', '- [x] 도면 검토\n- [ ] 견적 @정서연 📅 2026-12-31\n\n## 이슈\n\n- 납기 지연\n', portal)
  await add('메모', '- [x] 책상 정리\n')
  await add('설비 점검', '이상 없음\n', portal)
  await side().getByRole('button', { name: '보고서' }).click()
  const s = screen('보고서')
  // 할 일 없는 기록은 제목이 한 번만 나오고, 그 링크는 출처가 아니라 항목으로 보인다
  await expect(s.getByRole('article').getByText('설비 점검')).toHaveCount(1)
  await expect(s.getByRole('article').getByRole('link', { name: '설비 점검' })).toHaveCSS('margin-left', '0px')
  await expect(s.getByRole('article').getByRole('link', { name: '설계 회의' }).first()).toHaveCSS('margin-left', '4px')
  for (const h of ['금주 실적', '정한 것', '진행 중', '차주 계획', '이슈']) await expect(heading(h)).toBeVisible()
  // 프로젝트 제목에는 색을 달고, 다른 앱의 표시로 적은 날짜는 읽는 말로 보인다
  await expect(heading('고객 포털')).toHaveAttribute('data-project', '')
  await expect(heading('미분류')).not.toHaveAttribute('data-project', '')
  await expect(s.getByRole('article')).toContainText('견적 (고객 포털, 정서연, 마감 12월 31일(목))')
  await expect(heading('통계')).toHaveCount(0)
  await expect(s.getByRole('article').getByRole('link', { name: '설계 회의' }).first()).toBeVisible()

  await s.getByRole('checkbox', { name: '차주 계획' }).click()
  await expect(s.getByRole('checkbox', { name: '차주 계획' })).not.toBeChecked()
  await s.getByRole('checkbox', { name: '미분류' }).click()
  await expect(s.getByRole('checkbox', { name: '미분류' })).not.toBeChecked()
  await expect(heading('차주 계획')).toHaveCount(0)
  await expect(s.getByText('책상 정리')).toHaveCount(0)
  await emptyClip()
  await s.getByRole('button', { name: '복사', exact: true }).click()
  await expect.poll(clip).toContain('- 납기 지연 (고객 포털)')
  // 서식 있는 글과 기호 없는 글이 함께 들어간다
  const html = await rich()
  expect(html).toContain('<h2>이슈</h2>')
  expect(html).toMatch(/<h3>고객 포털<\/h3>\s*<ul>\s*<li>도면 검토<\/li>/)
  expect(html).not.toMatch(/class=|style=|color|font|차주 계획|data-/)
  const words = await clip()
  expect(words).toMatch(/^주간 보고서 -- /)
  expect(words).toContain('■ 금주 실적\n\n□ 고객 포털\n\n- 도면 검토\n')
  expect(words).not.toMatch(/#|\*\*|\[\[/)
  // 새 기록에 붙이면 제목과 목록이 살아 있다
  const pasted = await add('붙인 글', '')
  await app.evaluate(({ BrowserWindow }, id) => BrowserWindow.getAllWindows()[0]!.webContents.send('snotion:event', 'command', { id: 'open_entry', arg: id }), pasted)
  await page.locator('[data-body] .ProseMirror').click()
  await paste(app, page)
  await expect.poll(() => page.evaluate((id) => window.snotion.entries.get(id).then((e) => e!.content), pasted)).toMatch(/^# 주간 보고서 -- [\s\S]*## 금주 실적\n+### 고객 포털\n+- 도면 검토\n/)
  await page.evaluate((id) => window.snotion.entries.remove([id]), pasted)
  await side().getByRole('button', { name: '보고서' }).click()

  await s.getByRole('button', { name: '다른 형식으로 저장하거나 복사' }).click()
  await emptyClip()
  await page.getByRole('menuitem', { name: 'Markdown으로 복사' }).click()
  await expect.poll(clip).toMatch(/^# 주간 보고서 -- /)
  const text = await clip()
  expect(text).toContain('- 견적 (고객 포털, 정서연, 마감 12월 31일(목))')
  expect(text).not.toContain('[[')
  expect(text).not.toContain('차주 계획')

  // 고른 것은 다시 열어도 남고, 월간은 따로 고른다
  await side().getByRole('button', { name: '할 일' }).first().click()
  await side().getByRole('button', { name: '보고서' }).click()
  await expect(s.getByRole('checkbox', { name: '차주 계획' })).not.toBeChecked()
  // 두 컴퓨터가 맞추는 행에 적힌다. 아직 받지 못한 프로젝트는 그대로 두고, 다른 컴퓨터에서 바꾼 것은 바로 보인다
  const saved = () => page.evaluate(() => window.snotion.views.list('report').then((v) => v[0]!))
  const one = await saved()
  expect(one.config.report).toEqual({ weekly: ['stats', 'next'], monthly: [], projects: ['-'], links: true })
  await page.evaluate((v) => window.snotion.views.save({ ...v, config: { report: { ...v.config.report!, weekly: ['next'], projects: ['-', '모르는 프로젝트'] } } }), one)
  await expect(s.getByRole('checkbox', { name: '기록 수와 단어 수' })).toBeChecked()
  await s.getByRole('checkbox', { name: '기록 수와 단어 수' }).click()
  await expect.poll(async () => (await saved()).config.report).toEqual({ weekly: ['next', 'stats'], monthly: [], projects: ['-', '모르는 프로젝트'], links: true })
  await s.getByRole('radio', { name: '월간' }).click()
  await expect(s.getByRole('checkbox', { name: '기록 수와 단어 수' })).toBeChecked()
  await s.getByRole('radio', { name: '주간' }).click()
  await s.getByRole('button', { name: '이전 주' }).click()
  await expect(s.getByText('도면 검토')).toHaveCount(0)
  await s.getByRole('button', { name: '다음 주' }).click()
  await s.getByRole('button', { name: '기록으로 남기기' }).click()
  await expect(page.getByLabel('제목', { exact: true })).toHaveValue(/^고객 포털 주간 보고서 \d{4}-\d{2}-\d{2}$/)
  // 보고서로 남긴 글이 할 일이나 정한 것을 늘리지 않는다
  expect(await page.evaluate(() => window.snotion.tasks.undated().then((t) => t.map((x) => x.text)))).toEqual(['견적 @정서연 📅 2026-12-31'])
})

test('일지에 적은 글은 넣겠다고 한 때만 주간 보고서에 넣고, 그 선택을 기억한다', async () => {
  // 사용자의 클립보드를 바꾸지 않고 복사한 글만 받아 둔다
  await app.evaluate(({ clipboard }) => {
    clipboard.write = (async (x: unknown) => {
      const read = async (type: string): Promise<string> => { const v = await ([x].flat()[0] as ClipboardItem).getType(type) as unknown; return typeof v === 'string' ? v : (v as Blob).text() }
      ;(globalThis as { copied?: string[] }).copied = [await read('text/plain'), await read('text/html')]
    }) as typeof clipboard.write
  })
  const copied = (): Promise<string[] | undefined> => app.evaluate(() => (globalThis as { copied?: string[] }).copied)
  const monday = addDays(today, -((new Date(`${today}T12:00`).getDay() + 6) % 7))
  const name = (d: string): string => d.replace(/^(\d+)-(\d+)-(\d+)$/, '$1년 $2월 $3일')
  await page.evaluate(async ([days, names]) => {
    for (const [i, text] of ['- 견적서 받아 비교표에 넣음\n- [x] 품질 회의 10:00\n', '이대리 전화. 납기가 밀림\n', '- [ ] 할 일만 적음\n', '> ⚡ 09:00\n\n현장 방문\n'].entries())
      await window.snotion.entries.create({ title: names![i]!, content: `# ${names![i]}\n\n${text}`, entryDate: days![i]! })
    // 5.11에서 저장해 둔 선택. 새 항목이 적혀 있지 않다
    await window.snotion.views.save({ id: 'v5-report', scope: 'report', name: '보고서', type: 'list', config: { report: { weekly: ['stats'], monthly: [], projects: [], links: false } } })
  }, [[0, 1, 2, 3].map((n) => addDays(monday, n)), [0, 1, 2, 3].map((n) => name(addDays(monday, n)))])
  const s = screen('보고서')
  const [paper, hint, box] = [s.getByRole('article'), s.getByRole('status').filter({ hasText: '일지 3개에 적은 글이 있습니다.' }), s.getByRole('checkbox', { name: '일지에 적은 글' })]
  const saved = () => page.evaluate(() => window.snotion.views.list('report').then((v) => v[0]!.config.report!))
  await side().getByRole('button', { name: '보고서' }).click()
  await expect(hint).toBeVisible()
  await expect(box).not.toBeChecked()
  await expect(paper).toContainText('품질 회의')
  await expect(paper).not.toContainText(/견적서|10:00|적은 글/)
  await s.getByRole('button', { name: '복사', exact: true }).click()
  await expect.poll(copied).toBeTruthy()
  expect((await copied())!.join()).not.toMatch(/견적서|적은 글|보고서에 넣기/)

  await hint.getByRole('button', { name: '보고서에 넣기' }).click()
  await expect(hint).toHaveCount(0)
  await expect(box).toBeChecked()
  await expect(paper.getByRole('listitem').filter({ hasText: name(monday) }).getByRole('listitem')).toHaveText(['견적서 받아 비교표에 넣음'])
  await expect(paper).toContainText('현장 방문')
  expect(await saved()).toEqual({ weekly: ['stats'], monthly: [], projects: [], links: false, journal: true })
  await s.getByRole('button', { name: '복사', exact: true }).click()
  await expect.poll(async () => (await copied())![1]).toMatch(new RegExp(`<li>${name(monday)}\\s*<ul>\\s*<li>견적서 받아 비교표에 넣음</li>\\s*</ul>\\s*</li>`))
  expect((await copied())![0]).toContain(`- ${name(monday)}\n  - 견적서 받아 비교표에 넣음\n`)
  // 금주 실적을 빼면 함께 빠지고, 월간은 따로 고른다
  await s.getByRole('checkbox', { name: '금주 실적' }).click()
  await expect(box).toBeDisabled()
  await expect(paper).not.toContainText('견적서')
  await s.getByRole('checkbox', { name: '금주 실적' }).click()
  await s.getByRole('radio', { name: '월간' }).click()
  await expect(heading('완료한 일')).toBeVisible()
  await expect(box).not.toBeChecked()
  await expect(paper).not.toContainText('견적서')
  await s.getByRole('radio', { name: '주간' }).click()

  // 다시 켜도 남고, 끄면 다시 묻지 않는다
  await page.reload()
  await side().getByRole('button', { name: '보고서' }).click()
  await expect(paper).toContainText('견적서')
  await box.click()
  await expect(paper).not.toContainText('견적서')
  await expect(hint).toHaveCount(0)

  // 닫으면 꺼진 채로 다시 보이지 않는다
  await page.evaluate(() => window.snotion.views.remove('v5-report'))
  await expect(hint).toBeVisible()
  await hint.getByRole('button', { name: '넣지 않고 닫기' }).click()
  await expect(hint).toHaveCount(0)
  await page.reload()
  await side().getByRole('button', { name: '보고서' }).click()
  await expect(paper).toContainText('품질 회의')
  await expect(hint).toHaveCount(0)
  await expect(box).not.toBeChecked()
  expect((await saved()).journal).toBe(false)

  // 기록으로 남기면 두 단계 목록이 그대로 들어간다
  await box.click()
  await expect(paper).toContainText('견적서')
  await s.getByRole('button', { name: '기록으로 남기기' }).click()
  await expect(page.locator('[data-body] .ProseMirror li li')).toHaveText(['견적서 받아 비교표에 넣음', '이대리 전화. 납기가 밀림', '현장 방문'])
})

test('제목을 붙인 기록에 적은 글도 골라서 넣고, 그 선택을 기억한다', async () => {
  await page.evaluate((day) => window.snotion.entries.create({ title: '2호기 압력 점검', content: '압력이 기준을 넘음\n\n- [ ] 온도 재기\n', entryDate: day }), today)
  const s = screen('보고서')
  const box = s.getByRole('checkbox', { name: '다른 기록에 적은 글' })
  const item = s.getByRole('article').getByRole('listitem').filter({ hasText: '2호기 압력 점검' }).getByRole('listitem')
  await side().getByRole('button', { name: '보고서' }).click()
  await expect(box).not.toBeChecked()
  await expect(s.getByRole('article')).not.toContainText('압력이 기준을 넘음')
  await box.click()
  await expect(item).toHaveText(['압력이 기준을 넘음'])
  if (process.env['SNOTION_SHOTS']) await page.screenshot({ path: `${process.env['SNOTION_SHOTS']}/report-notes.png` })
  await page.reload()
  await side().getByRole('button', { name: '보고서' }).click()
  await expect(item).toHaveText(['압력이 기준을 넘음'])
})

test('문단은 한 항목으로, 그림과 표와 HTML은 보이는 대로 넣고, 결론만 넣을 수도 있다', async () => {
  await page.evaluate(async (day) => {
    const n = window.snotion
    const e = await n.entries.create({ title: '2호기 압력 점검', content: '', entryDate: day })
    const c = document.createElement('canvas')
    const blob = await new Promise<Blob>((r) => c.toBlob((b) => r(b!)))
    const a = await n.attachments.addBytes(e.id, new Uint8Array(await blob.arrayBuffer()), '압력 그래프.png', 'image/png')
    await n.entries.update(e.id, { content: [
      '## 한 일', '압력을 세 번 쟀다.', '모두 기준을 넘었다.', '', `![압력 그래프](<${a.ref}>)`, '', '| 시각 | 압력 |', '|---|---|', '| 09:00 | 10.8 |', '',
      '<div style="background:#FEF3C7">', '<b>주의</b>: 천천히 돌린다', '</div>', '', '## 결론', '밸브를 바꾼다.'
    ].join('\n') })
  }, today)
  const s = screen('보고서')
  const paper = s.getByRole('article')
  const box = (name: string) => s.getByRole('checkbox', { name, exact: true })
  await side().getByRole('button', { name: '보고서' }).click()
  await expect(box('결론이나 첫 문단만')).toHaveCount(0)
  await box('다른 기록에 적은 글').click()
  await expect(paper.getByRole('listitem').filter({ hasText: /^압력을 세 번 쟀다\.\s*모두 기준을 넘었다\.$/ })).toHaveCount(1)
  await expect.poll(() => paper.getByRole('img', { name: '압력 그래프' }).evaluate((x: HTMLImageElement) => x.naturalWidth)).toBeGreaterThan(0)
  await expect(paper.getByRole('cell', { name: '10.8' })).toBeVisible()
  // 원문은 숨기고 그린 것만 보인다
  await expect(paper.locator('.raw .html img, .raw .html svg')).toBeVisible()
  await expect(paper.locator('.raw pre')).toBeHidden()

  // 좁은 창에서도 넓은 그림이 종이를 밀어내지 않는다
  await page.setViewportSize({ width: 720, height: 700 })
  await expect.poll(() => paper.evaluate((e) => { const x = e.closest('.edge')!; return x.scrollWidth - x.clientWidth })).toBeLessThanOrEqual(0)
  await page.setViewportSize({ width: 1280, height: 800 })

  await box('그림, 표, 코드').click()
  await expect(paper.getByRole('img', { name: '압력 그래프' })).toHaveCount(0)
  await expect(paper.getByRole('cell', { name: '10.8' })).toHaveCount(0)
  await expect(paper).toContainText('모두 기준을 넘었다.')
  await box('결론이나 첫 문단만').click()
  await expect(paper).not.toContainText('모두 기준을 넘었다.')
  await expect(paper).toContainText('밸브를 바꾼다.')

  // 월간은 처음부터 결론만 넣는다
  await s.getByRole('radio', { name: '월간' }).click()
  await expect(heading('완료한 일')).toBeVisible()
  await expect(paper).not.toContainText('밸브를 바꾼다.')
  await box('다른 기록에 적은 글').click()
  await expect(box('결론이나 첫 문단만')).toBeChecked()
  await expect(paper).toContainText('밸브를 바꾼다.')
  await expect(paper).not.toContainText('모두 기준을 넘었다.')
})
test('키보드로 보고서 종류를 옮겨도 초점이 고른 칸에 남는다', async () => {
  await add('점검', '이상 없음\n')
  await side().getByRole('button', { name: '보고서' }).click()
  const kind = (name: string): Locator => screen('보고서').getByRole('radiogroup', { name: '보고서 종류' }).getByRole('radio', { name, exact: true })
  await kind('주간').focus()
  // 주간·월간과 분기·반기·연간은 그리는 틀이 달라 머리말이 새로 만들어진다
  for (const [key, name] of [['ArrowRight', '월간'], ['ArrowRight', '분기'], ['ArrowRight', '반기'], ['ArrowLeft', '분기'], ['ArrowLeft', '월간'], ['ArrowLeft', '주간']] as const) {
    await page.keyboard.press(key)
    await expect(kind(name)).toBeChecked()
    await expect(kind(name)).toBeFocused()
  }
})

test('프로젝트 현황을 표로 보이고, 할 일과 상태가 바뀌면 다시 세며, 뺄 수 있다', async () => {
  const s = screen('보고서')
  const row = (name: string): Locator => s.getByRole('article').getByRole('row').filter({ has: page.getByRole('cell', { name, exact: true }) }).filter({ hasText: /진행|보류|-/ }).first()
  const box = s.getByRole('checkbox', { name: '프로젝트 현황', exact: true })
  await add('일지', '- [ ] 프로젝트 없는 일')
  await side().getByRole('button', { name: '보고서' }).click()
  await expect(heading('금주 실적')).toBeVisible()
  // 프로젝트가 없으면 고르는 칸에도 없다
  await expect(box).toHaveCount(0)
  const A = await project('설비 교체')
  const soon = addDays(today, 1)
  const entry = await add('점검', `- [x] 도면 확인\n- [ ] 견적 받기 @김대리 >${soon}\n- [ ] 늦은 일 >${addDays(today, -1)}`, A)
  await expect(heading('프로젝트 현황')).toBeVisible()
  await expect(row('설비 교체').getByRole('cell')).toHaveText(['설비 교체', '진행', '1', '2', '1', /견적 받기 \(김대리\)$/])
  await expect(row('미분류').getByRole('cell')).toHaveText(['미분류', '-', '0', '1', '0', '-'])

  await page.evaluate(([id, a]) => window.snotion.projects.update(a!, { status: 'hold' }).then(() => window.snotion.entries.update(id!, { content: '- [x] 도면 확인\n- [x] 견적 받기' })), [entry, A])
  await expect(row('설비 교체').getByRole('cell')).toHaveText(['설비 교체', '보류', '2', '0', '0', '-'])

  await s.getByRole('radio', { name: '월간' }).click()
  await expect(heading('프로젝트 현황')).toBeVisible()
  await box.click()
  await expect(heading('프로젝트 현황')).toHaveCount(0)
  await s.getByRole('radio', { name: '주간' }).click()
  await expect(heading('프로젝트 현황')).toBeVisible()
})
