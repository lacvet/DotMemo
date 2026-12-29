/** Excel과 CSV의 표 가져오기. 파일의 내용은 지어낸 것이다 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Locator, type Page } from '@playwright/test'
import { LANG_KEY, LANGS } from '../../src/shared/i18n/langs'
import { row, textCell, xlsx } from '../unit/services/office-docs'
import { cutIn, hangulIn, sayer } from './language-walk'
import { launchApp } from './launch'

/** 그림을 남길 폴더. 정했을 때만 찍는다 */
const SHOTS = process.env['SNOTION_SHOTS']
let root: string
let app: ElectronApplication
let page: Page
let errors: string[]
test.use({ actionTimeout: 8000 })
test.beforeEach(async () => {
  root = mkdtempSync(join(tmpdir(), 'snotion-table-'))
  mkdirSync(join(root, 'data'))
  if (SHOTS) mkdirSync(SHOTS, { recursive: true })
  ;({ app, page, errors } = await launchApp(join(root, 'data')))
  await size(1280, 760)
  await app.evaluate(({ session }) => {
    const g = globalThis as { outside?: string[] }
    g.outside = []
    session.defaultSession.webRequest.onBeforeRequest((d, done) => { if (/^(https?|wss?|ftp):/.test(d.url)) g.outside!.push(d.url); done({}) })
  })
  await page.waitForFunction(() => (window as { __snotionReady?: boolean }).__snotionReady)
})
test.afterEach(async () => {
  expect(await app.evaluate(() => (globalThis as { outside?: string[] }).outside ?? [])).toEqual([])
  expect(errors).toEqual([])
  await app.close()
  rmSync(root, { recursive: true, force: true })
})

const size = (width: number, height: number): Promise<void> => app.evaluate(({ BrowserWindow }, b) => BrowserWindow.getAllWindows()[0]!.setContentSize(b.width, b.height), { width, height })
const shot = async (name: string): Promise<void> => {
  if (!SHOTS) return
  await page.waitForTimeout(400)
  await page.screenshot({ path: join(SHOTS, `${name}.png`) })
}
const openImport = (): Promise<void> => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.webContents.send('snotion:event', 'command', { id: 'import_md' }))
const pickFile = (...files: string[]): Promise<void> => app.evaluate(({ dialog }, f) => { dialog.showOpenDialog = (async () => ({ canceled: false, filePaths: f })) as typeof dialog.showOpenDialog }, files)
const importing = (): Locator => page.getByRole('dialog', { name: '가져오기', exact: true })
const table = (): Locator => page.getByRole('dialog', { name: '표 가져오기' })
const item = (name: string): Locator => page.getByRole('menuitem', { name, exact: true }).or(page.getByRole('menuitemcheckbox', { name, exact: true }))
const choose = async (label: string, option: string): Promise<void> => {
  await table().getByRole('button', { name: label, exact: true }).click()
  await item(option).click()
}
async function drop(files: string[]): Promise<void> {
  const box = (await importing().boundingBox())!
  const cdp = await page.context().newCDPSession(page)
  for (const type of ['dragEnter', 'dragOver', 'drop'] as const) {
    await cdp.send('Input.dispatchDragEvent', { type, x: box.x + box.width / 2, y: box.y + box.height / 2, data: { items: [], files, dragOperationsMask: 1 } })
  }
}
const titles = (): Promise<string[]> => page.evaluate(() => window.snotion.entries.list({ sort: 'createdAt' }).then((l) => l.map((e) => e.title)))
const names = (): Promise<{ projects: string[]; defs: string[]; trash: number }> => page.evaluate(async () => ({
  projects: (await window.snotion.projects.list()).map((p) => p.name),
  defs: (await window.snotion.properties.defs()).map((d) => d.name),
  trash: (await window.snotion.entries.list({ deleted: true })).length
}))

const text = (n: number, ...values: string[]): string => row(n, ...values.map((v, i) => textCell(`${'ABCDEFGH'[i]}${n}`, v)))
const SUPPLIERS = ['가람 정밀', '나루 포장', '다온 부품', '라온 테크', '마루 상사', '바른 금속', '새봄 물산', '아람 산업']
/** 거래처 목록: 제목 줄, 빈 줄, 열 이름 줄, 자료. 둘째 시트와 숨긴 시트 */
function book(dir: string, n = SUPPLIERS.length, name = '거래처_목록_2026.xlsx'): Promise<string> {
  const rows = Array.from({ length: n }, (_, i) => text(4 + i, String(i + 1), SUPPLIERS[i % 8]! + (i < 8 ? '' : ` ${i}`), ['부품', '포장', '용역'][i % 3]!, ['이나래', '박도윤', '김가온'][i % 3]!, i === 3 ? '미정' : `2026-0${(i % 9) + 1}-0${(i % 9) + 1}`, `${(1250 - i).toLocaleString('en-US')},000`))
  return xlsx(dir, [
    { name: '거래처', rows: text(1, '2026년 거래처 목록') + text(3, '번호', '거래처', '분류', '담당', '계약일', '월 단가') + rows.join('') },
    { name: '연락처', rows: text(1, '이름', '전화') + text(2, '가람 정밀', '02-000-0000') },
    { name: '2025년', rows: text(1, '이름') + text(2, '옛 거래처'), state: 'hidden' }
  ], {}, name)
}

test('놓기 → 시트 바꾸기 → 만들기 → 표가 열린다 → 다시 연 창에서 되돌리기', async () => {
  // 날짜가 아닌 칸이 하나라 30줄이어야 95%를 넘어 날짜 열로 본다
  const file = await book(root, 30)
  await openImport()
  await drop([file])
  const d = table()
  await expect(d).toContainText('거래처_목록_2026.xlsx')
  await expect(d).toContainText('30줄 · 6열')
  await expect(d.getByRole('button', { name: '열 이름', exact: true })).toHaveText('3행')
  await expect(d).toContainText('속성 5개를 새로 만듭니다: 번호, 분류, 담당, 계약일, 월 단가')
  await expect(d).toContainText('맞지 않는 칸 1개는 비웁니다: 계약일 E7')
  await shot('표-01-줄마다-기록')

  await choose('시트', '연락처')
  await expect(d).toContainText('1줄 · 2열')
  await expect(d.getByRole('button', { name: '기록 1개 만들기' })).toBeEnabled()
  // 고른 뒤에는 고르던 단추에 초점이 남는다
  await expect(d.getByRole('button', { name: '시트', exact: true })).toBeFocused()
  await choose('시트', '2025년 (숨긴 시트)')
  await expect(d).toContainText('옛 거래처')
  await choose('시트', '거래처')

  // 열 머리의 목록: 번호는 넣지 않는다
  await d.getByRole('button', { name: '이 열을 넣을 곳: 번호' }).click()
  await shot('표-02-열을-고르기')
  await item('넣지 않음').click()
  await expect(d).toContainText('속성 4개를 새로 만듭니다: 분류, 담당, 계약일, 월 단가')
  await expect(d.getByRole('button', { name: '이 열을 넣을 곳: 번호' })).toBeFocused()
  await choose('열 이름', '없음')
  await expect(d.getByRole('button', { name: '열 이름', exact: true })).toBeFocused()
  await choose('열 이름', '3행')
  await d.getByRole('radio', { name: '표 하나로' }).click()
  await d.getByRole('radio', { name: '줄마다 기록' }).click()
  await d.getByRole('button', { name: '이 열을 넣을 곳: 번호' }).click()
  await item('넣지 않음').click()
  await d.getByRole('button', { name: '기록 30개 만들기' }).click()
  await expect(d).toContainText('기록 30개를 만들었습니다')
  await expect(d).toContainText('‘거래처_목록_2026’ 프로젝트에 넣었습니다.')
  await expect(d.getByRole('button', { name: '프로젝트 열기' })).toBeFocused()
  await shot('표-12-끝남')
  await d.getByRole('button', { name: '프로젝트 열기' }).click()
  await expect(d).toBeHidden()
  const grid = page.getByRole('grid').or(page.getByRole('table')).first()
  await expect(grid).toContainText('가람 정밀')
  await expect(grid).toContainText('월 단가')
  expect((await titles()).length).toBe(30)
  await shot('표-12b-만든-표')

  await openImport()
  await importing().getByRole('radio', { name: '문서 파일' }).click()
  await expect(importing()).toContainText('마지막으로 가져온 표: 거래처_목록_2026.xlsx, 기록 30개')
  await shot('표-14-다시-연-가져오기')
  await importing().getByRole('button', { name: '되돌리기' }).click()
  await expect(importing()).toContainText('기록 30개를 휴지통으로 옮겼습니다.')
  await expect.poll(names).toEqual({ projects: [], defs: [], trash: 30 })
})

test('결과 화면에서 되돌린다. 다시 가져올 때 같은 기록은 건너뛰고, 표 하나로도 넣는다', async () => {
  const file = await book(root)
  await openImport()
  await importing().getByRole('radio', { name: '문서 파일' }).click()
  await pickFile(file)
  await importing().getByRole('button', { name: /파일 고르기/ }).click()
  const d = table()
  await d.getByRole('button', { name: '기록 8개 만들기' }).click()
  await d.getByRole('button', { name: '되돌리기' }).click()
  await expect(d).toContainText('되돌렸습니다')
  await expect(d).toContainText('기록 8개를 휴지통으로 옮겼습니다.')
  await expect(d).toContainText('휴지통에서 되살려도 함께 지운 새 속성의 값은 돌아오지 않습니다.')
  await shot('표-13-되돌림')
  await expect.poll(names).toEqual({ projects: [], defs: [], trash: 8 })
  await d.getByRole('button', { name: '닫기' }).last().click()

  await page.evaluate(async () => {
    const p = await window.snotion.projects.create({ name: '거래처' })
    await window.snotion.entries.create({ title: '가람 정밀', entryDate: '2026-01-01', projectId: p.id })
  })
  await openImport()
  await importing().getByRole('radio', { name: '문서 파일' }).click()
  await importing().getByRole('button', { name: /파일 고르기/ }).click()
  await choose('넣을 곳', '거래처')
  // 날짜 열이 없으면 제목만 견준다. 열을 '날짜'로 고르면 날짜까지 견준다
  await expect(d.getByRole('checkbox', { name: '제목이 같은 기록 1개는 건너뛰기' })).toBeChecked()
  await d.getByRole('button', { name: '이 열을 넣을 곳: 계약일' }).click()
  // 같은 이름의 속성 종류보다 기본 항목이 앞에 있다
  await item('날짜').first().click()
  await expect(d).toContainText('맞지 않는 칸 1개는 오늘 날짜로 넣습니다: 계약일 E7')
  await expect(d.getByRole('checkbox', { name: '제목과 날짜가 같은 기록 1개는 건너뛰기' })).toBeChecked()
  await expect(d.getByRole('button', { name: '기록 7개 만들기' })).toBeEnabled()
  // 안내 줄이 늘면 표가 줄고, 본문은 스크롤되지 않는다
  const over = await d.getByRole('checkbox').evaluate((box) => { const main = box.closest('label')!.parentElement!.parentElement!; return main.scrollHeight - main.clientHeight })
  expect(over).toBeLessThanOrEqual(0)
  await shot('표-08-같은-기록')
  await d.getByRole('radio', { name: '표 하나로' }).click()
  await expect(d).toContainText('‘거래처_목록_2026’ 기록 하나에 표로 넣습니다.')
  await shot('표-03-표-하나로')
  await d.getByRole('button', { name: '기록 1개 만들기' }).click()
  await expect(d).toContainText('기록 1개를 만들었습니다')
  const content = await page.evaluate(() => window.snotion.entries.findByTitle('거래처_목록_2026').then((e) => window.snotion.entries.get(e!.id)).then((e) => e!.content))
  expect(content).toContain('| 번호 | 거래처 | 분류 | 담당 | 계약일 | 월 단가 |')
})

test('고치고 저장되기 전에 되돌려도 그 기록은 남는다', async () => {
  const file = await book(root)
  await openImport()
  await drop([file])
  await table().getByRole('button', { name: '기록 8개 만들기' }).click()
  await table().getByRole('button', { name: '프로젝트 열기' }).click()
  await page.getByText('가람 정밀', { exact: true }).hover()
  await page.getByRole('button', { name: '열기', exact: true }).first().click()
  const body = page.locator('.ProseMirror').last()
  await body.click()
  // 저장은 입력을 멈추고 0.7초 뒤다. 화면의 시계를 세워 두면 그 전에 누른 것이 된다
  await page.clock.install()
  await page.clock.pauseAt(new Date(Date.now() + 60_000))
  await page.keyboard.type('memo')
  await openImport()
  await page.clock.runFor(100)
  await importing().getByRole('radio', { name: '문서 파일' }).click()
  await page.clock.runFor(100)
  await importing().getByRole('button', { name: '되돌리기' }).click()
  await page.clock.runFor(100)
  await expect(importing()).toContainText('가져온 뒤에 고친 기록 1개는 남겼습니다.')
  expect(await titles()).toEqual(['가람 정밀'])
})

test('여러 파일을 놓으면 Excel은 빼고 지금처럼 가져온다. CSV 하나는 표 화면이다', async () => {
  const file = await book(root)
  const memo = join(root, '회의 메모.md')
  writeFileSync(memo, '# 회의 메모\n\n상자를 다시 센다.\n')
  const csv = join(root, '수량.csv')
  writeFileSync(csv, '품목,수량\n상자,3\n테이프,12\n')
  await openImport()
  await drop([file, memo, csv])
  await expect(importing()).toContainText('Excel 파일은 하나씩 가져옵니다. 1개는 뺐습니다.')
  await expect(importing().getByRole('button', { name: /파일 2개를 골랐습니다/ })).toContainText('회의 메모.md, 수량.csv')
  await drop([csv])
  await expect(table()).toContainText('2줄 · 2열')
  await table().getByRole('button', { name: '뒤로' }).click()
  await expect(importing()).toBeVisible()
  const broken = join(root, '깨진.xlsx')
  writeFileSync(broken, 'PK 아님')
  await drop([broken])
  await expect(table()).toContainText('이 파일은 읽지 못했습니다')
  await shot('표-15-못-읽는-파일')
})

test('키보드만으로: 열 이름을 바꾸고 Ctrl+Enter로 만든다. 만드는 중에 Esc는 취소다', async () => {
  const file = await book(root, 1500)
  await openImport()
  await drop([file])
  const d = table()
  await expect(d).toContainText('1,500줄 · 6열')
  // 줄 번호 단추는 Tab으로 지나가지 않는다
  expect(await d.locator('tbody th button').evaluateAll((all) => all.every((b) => (b as HTMLButtonElement).tabIndex === -1))).toBe(true)
  await d.getByRole('button', { name: '열 이름', exact: true }).focus()
  await page.keyboard.press('Enter')
  await expect(item('1행')).toBeFocused()
  await page.keyboard.press('End')
  await expect(item('없음')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(d).toContainText('A열')
  await shot('표-06-머리글이-없음')
  // 닫으면 초점은 목록 단추로 돌아온다
  await expect(d.getByRole('button', { name: '열 이름', exact: true })).toBeFocused()
  await choose('열 이름', '3행')
  await expect(d.getByRole('button', { name: '기록 1,500개 만들기' })).toBeEnabled()
  await expect(page.getByRole('menu')).toHaveCount(0)
  // 만드는 화면은 잠깐이라, 보이는 순간 화면 안에서 Esc를 누른다
  await page.evaluate(() => {
    const seen = new MutationObserver(() => {
      if (!document.body.textContent!.includes('취소하면 지금까지 만든 것을 되돌립니다. 만든 기록은 휴지통에 남습니다.')) return
      seen.disconnect()
      ;(window as { sawMaking?: boolean }).sawMaking = true
      document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    })
    seen.observe(document.body, { childList: true, subtree: true })
  })
  await page.keyboard.press('Control+Enter')
  await expect.poll(() => page.evaluate(() => (window as { sawMaking?: boolean }).sawMaking)).toBe(true)
  // 초점이 있던 목록 단추는 열리지 않는다
  await expect(page.getByRole('menu')).toHaveCount(0)
  await expect(d.getByRole('button', { name: '기록 1,500개 만들기' })).toBeEnabled({ timeout: 20_000 })
  await expect.poll(async () => (await names()).projects).toEqual([])
  expect(await titles()).toEqual([])
})

test('720px, 어두운 테마, 다섯 언어: 한글이 남지 않고 잘리지 않는다', async () => {
  const file = await book(root)
  await size(720, 640)
  await openImport()
  await drop([file])
  await expect(table()).toContainText('거래처_목록_2026.xlsx')
  // 안내 줄이 있어도 창의 본문은 스크롤되지 않는다. 스크롤은 표에만 있다
  const scrolling = await table().evaluate((d) => [...d.querySelectorAll('*')]
    .filter((e) => /auto|scroll/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight).map((e) => !!e.querySelector(':scope > table')))
  expect(scrolling.filter((isTable) => !isTable)).toEqual([])
  await shot('표-16-720')
  await page.evaluate(() => window.snotion.settings.set('theme', 'DiamondDark'))
  await shot('표-16-720-어두움')
  await page.evaluate(() => window.snotion.settings.set('theme', 'DiamondLight'))
  // 파일의 글은 영어인 것으로 화면의 글만 본다
  const plain = await xlsx(root, [{ name: 'Suppliers', rows: text(1, 'Name', 'Kind', 'Price') + text(2, 'Acme', 'parts', '10') + text(3, 'Beta', 'box', 'n/a') + text(4, 'Gamma', 'parts', '12') }], {}, 'suppliers.xlsx')
  await table().getByRole('button', { name: '닫기' }).click()
  for (const lang of LANGS.map((x) => x.id).filter((x) => x !== 'ko')) {
    const say = sayer(lang)
    await page.evaluate(([k, v]) => window.snotion.settings.set(k!, v!), [LANG_KEY, lang])
    // 뒤의 화면까지 그 언어로 다시 그린다
    await page.reload()
    await page.waitForFunction(() => (window as { __snotionReady?: boolean }).__snotionReady)
    await openImport()
    await pickFile(plain)
    const first = page.getByRole('dialog', { name: say('가져오기') })
    await first.getByRole('radio', { name: say('문서 파일') }).click()
    await first.getByRole('button', { name: say('파일 고르기') }).click()
    const d = page.getByRole('dialog', { name: say('표 가져오기') })
    await expect(d).toContainText('suppliers.xlsx')
    await expect.poll(async () => (await hangulIn(page)).join(' | ')).toBe('')
    expect(await cutIn(page), lang).toEqual([])
    await shot(`표-17-${lang}`)
    await d.getByRole('button', { name: say('닫기') }).click()
    await expect(d).toBeHidden()
  }
})

test('같은 파일을 고쳐 다시 고르면 다시 읽고, 고친 열은 처음으로 돌아간다', async () => {
  const file = join(root, '연락처.csv')
  writeFileSync(file, '이름,담당\n가람 정밀,이나래\n')
  await pickFile(file)
  await openImport()
  await importing().getByRole('button', { name: /파일 고르기/ }).click()
  const d = table()
  await expect(d.getByRole('button', { name: '기록 1개 만들기' })).toBeVisible()
  await choose('이 열을 넣을 곳: 담당', '넣지 않음')
  await expect(d.getByRole('button', { name: '이 열을 넣을 곳: 담당' })).toContainText('넣지 않음')

  writeFileSync(file, '이름,담당\n가람 정밀,이나래\n나루 포장,박도윤\n')
  await d.getByRole('button', { name: '다른 파일…' }).click()
  await expect(d.getByRole('button', { name: '기록 2개 만들기' })).toBeVisible()
  await expect(d.getByRole('button', { name: '이 열을 넣을 곳: 담당' })).toContainText('새 속성')

  // 못 읽던 파일을 고쳐 다시 골라도 읽는다
  rmSync(file)
  await d.getByRole('button', { name: '다른 파일…' }).click()
  await expect(d.getByText('파일이 있던 자리에 없습니다')).toBeVisible()
  await expect(d.getByText('연락처.csv', { exact: true })).toBeVisible()
  await expect(d.getByRole('button', { name: /개 만들기/ })).toHaveCount(0)
  writeFileSync(file, '이름\n다온 부품\n')
  await d.getByRole('button', { name: '다른 파일 고르기…' }).click()
  await expect(d.getByRole('button', { name: '기록 1개 만들기' })).toBeVisible()
})

test('첫 열 이름이 비어도 자료 줄을 잃지 않고, 열 이름 위의 줄은 넣지 않는다고 알린다', async () => {
  const file = join(root, '품목.csv')
  writeFileSync(file, ',이름,수량\n1,상자,3\n2,테이프,12\n3,끈,5\n')
  await pickFile(file)
  await openImport()
  await importing().getByRole('button', { name: /파일 고르기/ }).click()
  const d = table()
  await expect(d.getByRole('button', { name: '열 이름', exact: true })).toContainText('1행')
  await expect(d.getByText(/열 이름 위의 줄/)).toHaveCount(0)
  await choose('열 이름', '3행')
  await expect(d.getByText('열 이름 위의 줄 2개는 넣지 않습니다.')).toBeVisible()
  await choose('열 이름', '없음')
  await expect(d.getByText(/열 이름 위의 줄/)).toHaveCount(0)
  await choose('열 이름', '1행')
  await d.getByRole('button', { name: '기록 3개 만들기' }).click()
  await expect(d.getByText('기록 3개를 만들었습니다')).toBeVisible()
  expect((await titles()).sort()).toEqual(['끈', '상자', '테이프'])
})

test('보관한 기록과 같은 줄은 알리고 건너뛴다. 넣기로 해도 보관한 기록은 그대로다', async () => {
  const file = join(root, '거래처.csv')
  writeFileSync(file, '제목,본문\n가람 정밀,표의 글\n나루 포장,표의 글\n')
  const old = await page.evaluate(async () => {
    const p = await window.snotion.projects.create({ name: '거래처' })
    const e = await window.snotion.entries.create({ title: '가람 정밀', content: '예전에 적은 글', entryDate: '2026-01-01', projectId: p.id })
    await window.snotion.entries.update(e.id, { isArchived: true })
    return window.snotion.entries.get(e.id)
  })
  const kept = (): Promise<unknown> => page.evaluate((id) => window.snotion.entries.get(id), old!.id)
  await pickFile(file)
  await openImport()
  await importing().getByRole('radio', { name: '문서 파일' }).click()
  await importing().getByRole('button', { name: /파일 고르기/ }).click()
  await choose('넣을 곳', '거래처')
  const d = table()
  const skip = d.getByRole('checkbox', { name: '제목이 같은 기록 1개는 건너뛰기' })
  await expect(skip).toBeChecked()
  await expect(d).toContainText('같은 기록 1개는 보관한 기록입니다.')
  await shot('표-15-보관한-기록')
  await expect(d.getByRole('button', { name: '기록 1개 만들기' })).toBeEnabled()
  await skip.uncheck()
  await d.getByRole('button', { name: '기록 2개 만들기' }).click()
  await expect(d.getByRole('button', { name: '되돌리기' })).toBeVisible()
  // 있던 기록은 덮지 않고 새로 만든다
  expect(await kept()).toEqual(old)
  expect((await titles()).filter((t) => t === '가람 정밀')).toHaveLength(1)
  expect(await page.evaluate(() => window.snotion.entries.list({ archived: 'include' }).then((l) => l.filter((e) => e.title === '가람 정밀').length))).toBe(2)
})

test('넣을 곳을 바꿔도 고친 열은 남고, 합친 칸에 채울 값이 흐리게 보인다. 큰 수에는 쉼표를 넣는다', async () => {
  const file = await xlsx(root, [{ name: '품목', rows: text(1, '분류', '품목', '담당') + text(2, '부품', '볼트', '이나래') + text(3, '', '너트', '박도윤') + Array.from({ length: 1200 }, (_, i) => text(4 + i, '포장', `상자 ${i}`, '김가온')).join(''), merges: ['A2:A3'] }], {}, '품목_목록.xlsx')
  await page.evaluate(() => window.snotion.projects.create({ name: '거래처' }))
  await pickFile(file)
  await openImport()
  await importing().getByRole('radio', { name: '문서 파일' }).click()
  await importing().getByRole('button', { name: /파일 고르기/ }).click()
  const d = table()
  await expect(d).toContainText('1,202줄 · 3열')
  await expect(d.getByRole('button', { name: '기록 1,202개 만들기' })).toBeVisible()
  const merged = d.getByRole('row', { name: /너트/ }).getByRole('cell').first()
  await expect(merged).toHaveText('부품')
  await expect(merged).toHaveAttribute('data-filled', 'true')
  await choose('이 열을 넣을 곳: 담당', '넣지 않음')
  await choose('넣을 곳', '거래처')
  await expect(d.getByRole('button', { name: '이 열을 넣을 곳: 담당' })).toContainText('넣지 않음')
  await choose('넣을 곳', '미분류')
  await expect(d.getByRole('button', { name: '이 열을 넣을 곳: 담당' })).toContainText('넣지 않음')
  await shot('표-16-합친-칸')
})

test('표 화면에 다른 표 파일을 끌어 놓으면 그 파일을 읽는다', async () => {
  const first = join(root, '연락처.csv')
  const second = join(root, '품목.csv')
  writeFileSync(first, '이름\n가람 정밀\n')
  writeFileSync(second, '품목\n볼트\n너트\n')
  await pickFile(first)
  await openImport()
  await importing().getByRole('radio', { name: '문서 파일' }).click()
  await importing().getByRole('button', { name: /파일 고르기/ }).click()
  await expect(table().getByRole('button', { name: '기록 1개 만들기' })).toBeVisible()
  const box = (await table().boundingBox())!
  const cdp = await page.context().newCDPSession(page)
  for (const type of ['dragEnter', 'dragOver', 'drop'] as const) {
    await cdp.send('Input.dispatchDragEvent', { type, x: box.x + box.width / 2, y: box.y + box.height / 2, data: { items: [], files: [second], dragOperationsMask: 1 } })
  }
  await expect(table().getByRole('button', { name: '기록 2개 만들기' })).toBeVisible()
  await expect(table()).toContainText('품목.csv')
})
