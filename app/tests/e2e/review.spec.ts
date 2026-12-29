/** 분기, 반기, 연간 정리. 해가 바뀌어도 되도록 지난해를 본다 */
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Locator, type Page } from '@playwright/test'
import { launchApp } from './launch'
import { cellsOf } from './read-xlsx'

const Y = new Date().getFullYear() - 1
let dir: string
let app: ElectronApplication
let page: Page
let errors: string[]
test.use({ actionTimeout: 5000 })
test.beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'snotion-review-'))
  ;({ app, page, errors } = await launchApp(dir))
  await page.getByRole('navigation', { name: '사이드바' }).waitFor()
  // 다달이 한 일, 주마다 되풀이한 보고, 정한 것, 회의
  await page.evaluate(async (y) => {
    const { projects, entries } = window.snotion
    const [a, b] = [(await projects.create({ name: '새 포장' })).id, (await projects.create({ name: '창고 이전' })).id]
    const at = (m: number, d: number): string => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
    for (let m = 1; m <= 12; m++) await entries.create({ title: `메모 ${m}`, entryDate: at(m, 5), projectId: a, content: `- [x] ${m}번째 시안 ✅ ${at(m, 5)}\n- [x] 주간 보고 ${m}/6 ✅ ${at(m, 6)}` })
    await entries.create({ title: '포장 회의', entryDate: at(11, 3), startTime: '10:00', projectId: a, content: '## 결정 사항\n- 색은 두 가지로 한다.' })
    await entries.create({ title: '도면', entryDate: at(11, 9), projectId: b, content: `- [x] 도면 받기 ✅ ${at(11, 9)}` })
  }, Y)
})
test.afterEach(async () => {
  expect(errors).toEqual([])
  await app.close()
  rmSync(dir, { recursive: true, force: true })
})
const s = (): Locator => page.getByRole('region', { name: '보고서', exact: true })
const lines = (project: string): Promise<string[]> => s().getByRole('region', { name: project }).getByRole('listitem').locator('button:last-of-type').allInnerTexts()
const clip = (): Promise<string> => app.evaluate(({ clipboard }) => clipboard.readText())
async function open(kind: string): Promise<void> {
  await page.getByRole('navigation', { name: '사이드바' }).getByRole('button', { name: '보고서' }).click()
  await s().getByRole('radio', { name: kind }).click()
  while (!(await s().getByRole('banner').or(s().locator('header')).first().innerText()).includes(`${Y}년`)) await s().getByRole('button', { name: /^이전 / }).click()
}

test('프로젝트를 접고, 꼽은 것을 앞에 두고, 보이는 만큼만 복사한다', async () => {
  await open('연간')
  await expect(s().getByRole('heading', { name: '연간 정리' })).toBeVisible()
  // 첫 프로젝트만 펼쳐 있고, 되풀이한 일은 한 줄이다
  await expect(s().getByRole('button', { name: /^새 포장/ })).toHaveAttribute('aria-expanded', 'true')
  await expect(s().getByRole('button', { name: /^창고 이전/ })).toHaveAttribute('aria-expanded', 'false')
  expect((await lines('새 포장')).filter((x) => x.includes('시안') || x.includes('주간'))).toHaveLength(5)
  const more = s().getByRole('button', { name: '8줄 더 보기' })
  await more.click()
  expect((await lines('새 포장')).filter((x) => x.startsWith('주간 보고'))).toEqual(['주간 보고12번'])
  await s().getByRole('button', { name: '‘7번째 시안’ 꼽기' }).click()
  await s().getByRole('button', { name: '줄여 보기' }).click()
  await expect.poll(async () => (await lines('새 포장'))[1]).toBe('7번째 시안')
  await expect(s().getByRole('button', { name: '‘7번째 시안’ 꼽기' })).toHaveAttribute('aria-pressed', 'true')

  await s().getByRole('checkbox', { name: '달라진 점을 적을 빈 줄' }).click()
  await s().getByRole('button', { name: '다른 형식으로 저장하거나 복사' }).click()
  await page.getByRole('menuitem', { name: 'Markdown으로 복사' }).click()
  await expect.poll(clip).toContain('# 연간 정리')
  const md = await clip()
  expect(md).toContain(`# 연간 정리 -- ${Y}년\n\n끝낸 일 25, 정한 것 1, 회의 1\n\n| 달 | 정한 것 | 끝낸 일 | 회의 |`)
  expect(md).toContain('| 11월 | 1 | 3 | 1 |')
  expect(md).toContain('### 정한 것 1\n- 색은 두 가지로 한다. (11/3)\n\n### 끝낸 일 24\n- 7번째 시안 (7/5)\n')
  expect(md).toContain('- 그 밖에 8줄\n')
  expect(md).toContain('### 달라진 점\n- \n')
  // 접은 프로젝트는 이름과 수만 나간다
  expect(md).toContain('## 창고 이전\n\n끝낸 일 1\n')
  expect(md).not.toContain('도면 받기')

  // 고른 것과 꼽은 것은 앱의 다른 화면에 갔다 와도 남는다
  await page.getByRole('navigation', { name: '사이드바' }).getByRole('button', { name: '할 일' }).click()
  await page.getByRole('navigation', { name: '사이드바' }).getByRole('button', { name: '보고서' }).click()
  await expect(s().getByRole('checkbox', { name: '달라진 점을 적을 빈 줄' })).toBeChecked()
  await expect(s().getByRole('button', { name: '‘7번째 시안’ 꼽기' })).toHaveAttribute('aria-pressed', 'true')
})

test('표로 복사하면 접은 것까지 한 줄씩 칸으로 나뉘어 나가고, 번호는 알린다', async () => {
  // 사용자의 클립보드를 바꾸지 않고 복사한 글만 받아 둔다
  await app.evaluate(({ clipboard }) => {
    clipboard.write = (async (x: unknown) => {
      const read = async (type: string): Promise<string> => { const got = await ([x].flat()[0] as ClipboardItem).getType(type) as unknown; return typeof got === 'string' ? got : (got as Blob).text() }
      ;(globalThis as { copied?: string[] }).copied = [await read('text/plain'), await read('text/html')]
    }) as typeof clipboard.write
  })
  const copied = (): Promise<string[]> => app.evaluate(() => (globalThis as { copied?: string[] }).copied ?? ['', ''])
  const copy = async (): Promise<void> => {
    await s().getByRole('button', { name: '다른 형식으로 저장하거나 복사' }).click()
    await page.getByRole('menuitem', { name: '표로 복사 (Excel)' }).click()
  }
  await page.evaluate((y) => window.snotion.entries.create({ title: '신청', entryDate: `${y}-12-20`, content: `- [x] 등록 900101-1234567 확인 ✅ ${y}-12-20\n- [x] =1+1 셈 ✅ ${y}-12-21` }), Y)
  await open('연간')
  await copy()
  const ask = page.getByRole('dialog', { name: '개인정보로 보이는 번호가 있습니다' })
  await ask.getByRole('button', { name: '1개 가리고 복사' }).click()
  await expect(page.getByText('18줄을 표로 복사했습니다. Excel에 붙여 넣으세요.')).toBeVisible()
  const [text, html] = await copied() as [string, string]
  const cells = text.split('\r\n').slice(0, -1).map((l) => l.split('\t'))
  expect(cells[0]).toEqual(['프로젝트', '종류', '내용', '날짜', '마지막 날짜', '횟수'])
  expect(cells.every((c) => c.length === 6)).toBe(true)
  // 화면에 접혀 있는 프로젝트와 줄인 줄도 들어간다
  expect(cells).toContainEqual(['창고 이전', '끝낸 일', '도면 받기', `${Y}-11-09`, '', '1'])
  expect(cells).toContainEqual(['새 포장', '끝낸 일', '주간 보고', `${Y}-01-06`, `${Y}-12-06`, '12'])
  expect(cells).toContainEqual(['미분류', '끝낸 일', '등록 900101-XXXXXXX 확인', `${Y}-12-20`, '', '1'])
  // 화면의 표와 같은 칸이고, 수식은 글자로 둔다
  const got = await page.evaluate((h) => [...new DOMParser().parseFromString(h, 'text/html').querySelectorAll('tr')].map((r) => [...r.children].map((c) => c.textContent)), html)
  expect(got).toEqual(cells.map((r) => r.map((c) => c.replace(/^'=/, '='))))
  expect(html).toContain(`<td style="mso-number-format:'\\@'">=1+1 셈</td><td>${Y}-12-21</td>`)
  expect(html).not.toContain('900101-1234567')

  // 같은 표를 Excel 파일로도 저장한다. 번호는 여기서도 먼저 묻는다
  const file = join(dir, '정리.xlsx')
  await app.evaluate(({ dialog }, f) => { dialog.showSaveDialog = (async () => ({ canceled: false, filePath: f })) as typeof dialog.showSaveDialog }, file)
  await s().getByRole('button', { name: '다른 형식으로 저장하거나 복사' }).click()
  await page.getByRole('menuitem', { name: 'Excel로 저장' }).click()
  await ask.getByRole('button', { name: '1개 가리고 내보내기' }).click()
  await expect(page.getByText('보고서를 저장했습니다.')).toBeVisible()
  const saved = await cellsOf(file)
  expect([saved['A1'], saved['C1'], saved['F1']]).toEqual(['프로젝트', '내용', '횟수'])
  expect(Object.values(saved)).toContain('등록 900101-XXXXXXX 확인')
  expect(Object.values(saved)).toContain('=1+1 셈')
  expect(Object.keys(saved).filter((k) => k.startsWith('A'))).toHaveLength(19)

  // 한 달만 보면 그 달만 나가고, 주간 보고서에는 없다
  await s().getByRole('button', { name: /^11월만 보기/ }).click()
  await copy()
  await expect(page.getByText('5줄을 표로 복사했습니다.')).toBeVisible()
  await s().getByRole('radio', { name: '주간' }).click()
  await s().getByRole('button', { name: '다른 형식으로 저장하거나 복사' }).click()
  await expect(page.getByRole('menuitem', { name: 'Markdown으로 복사' })).toBeVisible()
  await expect(page.getByRole('menuitem', { name: /표로 복사/ })).toHaveCount(0)
})

test('한 달만 보고, 줄을 누르면 기록이 열리고, 남긴 기록은 다시 세지 않는다', async () => {
  await open('반기')
  await s().getByRole('button', { name: /^11월만 보기/ }).click()
  await s().getByRole('button', { name: '모두 펼치기' }).click()
  await expect.poll(async () => [await lines('새 포장'), await lines('창고 이전')]).toEqual([['색은 두 가지로 한다.', '11번째 시안', '주간 보고', '포장 회의'], ['도면 받기']])
  await s().getByRole('button', { name: '기록으로 남기기' }).click()
  await expect(page.getByRole('textbox', { name: '제목' })).toHaveValue(`반기 정리 ${Y}년 하반기 11월`)
  await page.getByRole('navigation', { name: '사이드바' }).getByRole('button', { name: '보고서' }).click()
  await expect(s().getByText('끝낸 일 3')).toBeVisible()
  await s().getByRole('button', { name: /^11월만 보기/ }).click()
  await expect(s().getByText('끝낸 일 13', { exact: true })).toBeVisible()
  await s().getByRole('button', { name: /^12월만 보기/ }).click()
  await s().getByRole('button', { name: '12번째 시안' }).last().click()
  await expect(page.getByRole('textbox', { name: '제목' })).toHaveValue('메모 12')
})

test('좁은 창과 키보드: 가로로 넘치지 않고, 글쇠만으로 펼치고 꼽는다', async () => {
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.setContentSize(720, 800))
  await page.evaluate(() => window.snotion.settings.set('theme', 'Dark'))
  await page.getByRole('button', { name: /사이드바/ }).first().click().catch(() => {})
  await open('연간')
  // 사이드바가 접히는 동안에는 폭이 바뀐다. 자리가 잡힌 뒤에도 넘치면 실패한다
  const wide = (): Promise<string[]> => s().evaluate((el) => [...el.querySelectorAll<HTMLElement>('article, article *')].filter((x) => x.scrollWidth > x.clientWidth + 1 && getComputedStyle(x).overflowX === 'visible' && x.clientWidth).map((x) => x.className))
  await expect.poll(wide).toEqual([])
  const project = s().getByRole('button', { name: /^창고 이전/ })
  await project.focus()
  await page.keyboard.press('Enter')
  await page.keyboard.press('Tab')
  await expect(s().getByRole('button', { name: '‘도면 받기’ 꼽기' })).toBeFocused()
  await page.keyboard.press('Space')
  await expect(s().getByRole('button', { name: '‘도면 받기’ 꼽기' })).toHaveAttribute('aria-pressed', 'true')
  await s().getByRole('radio', { name: '연간' }).focus()
  await page.keyboard.press('ArrowLeft')
  await expect(s().getByRole('heading', { name: '반기 정리' })).toBeVisible()
})
