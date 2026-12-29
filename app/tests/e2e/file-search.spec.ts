/** 첨부 파일 속 글 찾기: 붙이고, 읽고, 찾고, 그 자리를 보고, 끈다. 자료는 지어낸 것이다 */
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { pdf, row, textCell, xlsx } from '../unit/services/office-docs'
import { launchApp } from './launch'

let dir: string
let files: string
let app: ElectronApplication
let page: Page
let errors: string[]
let requests: string[]
const SHOTS = process.env['SNOTION_SHOTS']

test.beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'snotion-files-'))
  files = mkdtempSync(join(tmpdir(), 'snotion-docs-'))
  ;({ app, page, errors } = await launchApp(dir))
  page.setDefaultTimeout(10_000)
  requests = []
  page.on('request', (r) => { if (/^https?:|^wss?:/.test(r.url())) requests.push(r.url()) })
  await page.getByRole('navigation', { name: '사이드바' }).waitFor()
})
test.afterEach(async () => {
  expect(errors).toEqual([])
  expect(requests).toEqual([])
  await app.close()
  rmSync(dir, { recursive: true, force: true })
  rmSync(files, { recursive: true, force: true })
})

const search = () => page.getByRole('dialog').getByRole('combobox')
const file = (name: string) => page.getByRole('option').filter({ hasText: name })

/** 지어낸 문서 셋을 기록에 붙이고 다 읽을 때까지 기다린다 */
async function prepare(extra: string[] = []): Promise<void> {
  const sheet = row(1, textCell('A1', '품목'), textCell('B1', '단위'), textCell('C1', '단가')) +
    row(127, textCell('A127', '품목 확인'), textCell('B127', '개'), textCell('C127', '적용일')) +
    row(128, textCell('A128', '육각 볼트 M8'), textCell('B128', '개'), textCell('C128', '1,250 단가'))
  const book = await xlsx(files, [{ name: '단가표', rows: sheet }, { name: '원가', rows: row(5, textCell('B5', '원가와 단가의 차이')), state: 'hidden' }], {}, '거래처_단가표_2026.xlsx')
  const report = pdf(files, { pages: [['Quarterly report'], ['Budget plan 2026'], ['Budget summary and notes']] }, 'quarter_report_v3.pdf')
  const memo = join(files, '회의_메모.txt')
  writeFileSync(memo, '하반기 협력사 단가 협의 안건\n납기와 포장 기준을 다시 정한다\n')
  await page.evaluate(async (paths) => {
    const entry = await window.snotion.entries.create({ title: '하반기 거래처 단가 협의', content: '첨부를 확인한다', entryDate: '2026-12-26' })
    await window.snotion.attachments.addFiles(entry.id, paths)
    await window.snotion.search.readFiles()
  }, [book, report, memo, ...extra])
  await expect.poll(() => page.evaluate(() => window.snotion.search.fileState().then((s) => [s.docs.total, s.docs.left])), { timeout: 30_000 }).toEqual([3 + extra.length, 0])
}

async function openSearch(text: string): Promise<void> {
  await page.keyboard.press('ControlOrMeta+Shift+F')
  await expect(search()).toBeFocused()
  await page.keyboard.insertText(text)
}

async function shot(name: string): Promise<void> {
  if (!SHOTS) return
  mkdirSync(SHOTS, { recursive: true })
  await page.screenshot({ path: join(SHOTS, `${name}.png`) })
}

test('읽은 파일을 찾아 그 시트의 행을 보고, 기록으로 간다', async () => {
  await prepare()
  await openSearch('단가')
  await expect(page.getByRole('listbox').getByRole('heading', { name: '첨부 파일' })).toBeVisible()
  const book = file('거래처_단가표_2026.xlsx')
  await expect(book).toContainText('시트 ‘단가표’')
  // 파일이 뒤에 붙어도 고른 줄은 그대로 첫 기록이다
  await expect(page.getByRole('option').first()).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByRole('option').first()).toContainText('하반기 거래처 단가 협의')
  await expect(page.getByRole('button', { name: /^파일 2개/ })).toBeVisible()
  await shot('01-search-light')
  await page.getByRole('button', { name: /^파일 2개/ }).click()
  await expect(search()).toBeFocused()
  await expect(page.getByRole('option').first()).toContainText('.')
  await expect(page.getByRole('option')).toHaveCount(2)
  // 켜 둔 채 맞는 파일이 없어지면 단추가 남아 돌아갈 수 있다
  await search().fill('없는낱말')
  await expect(page.getByText('맞는 파일이 없습니다.')).toBeVisible()
  await expect(page.getByRole('button', { name: /^파일 0개/ })).toHaveAttribute('aria-pressed', 'true')
  await search().fill('단가')
  await expect(page.getByRole('option')).toHaveCount(2)
  await book.click()
  const peek = page.getByRole('dialog', { name: '거래처_단가표_2026.xlsx' })
  await expect(peek.getByRole('table')).toContainText('1,250 단가')
  await expect(peek.getByRole('listbox')).toContainText('숨긴 시트 ‘원가’ 5행')
  await shot('02-peek-sheet-light')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Escape')
  // 보기 창만 닫히고 찾기 창과 초점이 남는다
  await expect(peek).toHaveCount(0)
  await expect(search()).toBeFocused()
  await book.click()
  await page.getByRole('dialog', { name: '거래처_단가표_2026.xlsx' }).getByRole('button', { name: '기록으로 이동' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('textbox', { name: '제목' })).toHaveValue('하반기 거래처 단가 협의')
})

test('PDF는 원본과 읽은 글을 오가고, 키보드만으로 연다', async () => {
  await prepare()
  // 빠른 전환에도 맨 끝에 파일이 나오고, 누르면 같은 보기 창이 뜬다
  await page.keyboard.press('ControlOrMeta+O')
  await page.getByRole('dialog').getByRole('combobox').fill('budget')
  await expect(page.getByRole('option').last()).toContainText('quarter_report_v3.pdf')
  await expect(page.getByRole('option').first()).toContainText('새 기록 만들기')
  await page.getByRole('option').last().click()
  await expect(page.getByRole('dialog', { name: 'quarter_report_v3.pdf' })).toBeVisible()
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await openSearch('budget')
  await expect(file('quarter_report_v3.pdf')).toContainText('2쪽')
  await expect(page.getByRole('contentinfo').or(page.locator('footer')).last()).toContainText('파일 1개')
  await page.keyboard.press('Enter')
  const peek = page.getByRole('dialog', { name: 'quarter_report_v3.pdf' })
  await expect(peek.locator('iframe')).toHaveAttribute('src', /#page=2$/)
  await expect(peek.getByRole('option', { selected: true })).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(peek.locator('iframe')).toHaveAttribute('src', /#page=3$/)
  await peek.getByRole('radio', { name: '읽은 글' }).click()
  await expect(peek).toContainText('Budget summary and notes')
  await shot('03-peek-pdf-light')
  await page.keyboard.press('Escape')
  await expect(search()).toBeFocused()
  // 기록 줄과 같이 ⌘/Ctrl+Enter는 뒤쪽 새 탭으로 연다
  await page.keyboard.press('ControlOrMeta+Enter')
  await expect(page.getByRole('tablist', { name: '열린 탭' }).getByRole('tab', { name: /하반기 거래처 단가 협의/ })).toBeVisible()
})

test('설정에서 끄기를 고르면 뽑은 글을 지우기 전에 묻고, 취소하면 그대로다', async () => {
  await prepare()
  await page.keyboard.press('ControlOrMeta+,')
  const settings = page.getByRole('dialog', { name: '설정' })
  await settings.getByRole('button', { name: '데이터', exact: true }).click()
  await expect(settings.getByText(/다 살펴봤습니다/)).toBeVisible({ timeout: 30_000 })
  const radio = (name: string) => settings.getByRole('radio', { name, exact: true })
  const mode = () => page.evaluate(() => window.snotion.search.fileState().then((x) => x.mode))
  // ← 한 번이면 ‘끄기’다
  await radio('문서와 그림').focus()
  await page.keyboard.press('ArrowLeft')
  const ask = page.getByRole('dialog', { name: '첨부 파일 속 글자 찾기를 끌까요?' })
  await expect(ask.getByRole('button', { name: '취소' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(ask).toHaveCount(0)
  await expect(radio('문서와 그림')).toBeChecked()
  expect([await mode(), existsSync(join(dir, 'SearchText', 'files.db'))]).toEqual(['all', true])
  await radio('끄기').click()
  await ask.getByRole('button', { name: '끄고 지우기' }).click()
  await expect.poll(() => existsSync(join(dir, 'SearchText', 'files.db'))).toBe(false)
  await expect(settings).toContainText('꺼져 있습니다. 뽑은 글은 지웠습니다.')
})

test('끄면 결과가 사라지고 뽑은 글을 지우며, 설정에서 다시 켠다', async () => {
  await prepare([pdf(files, { pages: [[]] }, '납품_확인서_스캔.pdf')])
  await page.evaluate(() => window.snotion.settings.set('v5_file_search', 'off'))
  await expect.poll(() => existsSync(join(dir, 'SearchText', 'files.db'))).toBe(false)
  await openSearch('budget')
  await expect(page.getByRole('option')).toHaveCount(0)
  await expect(page.getByText('맞는 기록이 없습니다.')).toBeVisible()
  await page.keyboard.press('Escape')
  await page.keyboard.press('ControlOrMeta+,')
  const settings = page.getByRole('dialog', { name: '설정' })
  await settings.getByRole('button', { name: '데이터', exact: true }).click()
  await expect(settings).toContainText('꺼져 있습니다. 뽑은 글은 지웠습니다.')
  await settings.getByRole('radio', { name: '문서와 그림' }).click()
  await expect(settings).toContainText('첨부', { timeout: 30_000 })
  await expect(settings.getByText(/다 살펴봤습니다/)).toBeVisible({ timeout: 30_000 })
  await settings.getByRole('button', { name: '다 읽지 못한 파일 1개' }).click()
  await shot('04-settings-light')
  await settings.getByRole('button', { name: /납품_확인서_스캔\.pdf/ }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('textbox', { name: '제목' })).toHaveValue('하반기 거래처 단가 협의')
})

test('밝고 어두운 화면과 720px 폭에서 결과가 창 안에 있다', async () => {
  await prepare()
  for (const theme of ['Dark', 'Light'] as const) {
    await page.evaluate((t) => window.snotion.settings.set('theme', t), theme)
    await openSearch('단가')
    await expect(file('거래처_단가표_2026.xlsx')).toBeVisible()
    if (theme === 'Dark') {
      await shot('05-search-dark')
      await file('거래처_단가표_2026.xlsx').click()
      await expect(page.getByRole('table')).toBeVisible()
      await shot('06-peek-sheet-dark')
      await page.keyboard.press('Escape')
    }
    await page.keyboard.press('Escape')
  }
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.setSize(720, 700))
  await openSearch('단가')
  await expect(file('거래처_단가표_2026.xlsx')).toBeVisible()
  for (const row of await page.getByRole('option').all()) {
    const box = await row.boundingBox()
    expect(box!.x + box!.width).toBeLessThanOrEqual(720)
  }
  await shot('07-search-720')
  await file('거래처_단가표_2026.xlsx').click()
  await expect(page.getByRole('table')).toBeVisible()
  await shot('08-peek-720')
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  // 글이 긴 언어에서도 단추가 창 안에 있다
  await page.evaluate(() => window.snotion.settings.set('v5_language', 'vi'))
  await page.keyboard.press('ControlOrMeta+Shift+F')
  await page.getByRole('dialog').getByRole('combobox').fill('단가')
  await expect(file('거래처_단가표_2026.xlsx')).toBeVisible()
  const dialog = (await page.getByRole('dialog').boundingBox())!
  for (const chip of await page.getByRole('dialog').locator('fieldset button').all()) {
    const box = (await chip.boundingBox())!
    expect(box.x + box.width).toBeLessThanOrEqual(dialog.x + dialog.width)
    expect(await chip.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true)
  }
  await shot('09-search-720-vi')
})

/** 주 프로세스의 부름을 가로챈다. 열기를 세고, `fail`에 적힌 부름은 실패시킨다 */
async function tap(): Promise<{ opened: () => Promise<number>; fail: (key: string) => Promise<void> }> {
  await app.evaluate(({ ipcMain }) => {
    type Fn = (...args: unknown[]) => unknown
    const old = (ipcMain as unknown as { _invokeHandlers: Map<string, Fn> })._invokeHandlers.get('snotion:call')!
    const g = globalThis as unknown as { opened: number; fail: string }
    g.opened = 0
    g.fail = ''
    ipcMain.removeHandler('snotion:call')
    ipcMain.handle('snotion:call', (event, ns, method, args) => {
      const key = `${ns}.${method}`
      if (key === 'attachments.open') g.opened++
      return key === g.fail ? { ok: false, error: '지어낸 까닭' } : old(event, ns, method, args)
    })
  })
  return {
    // 앞서 보낸 부름이 모두 닿은 뒤에 센다
    opened: async () => { await page.evaluate(() => window.snotion.settings.all()); return app.evaluate(() => (globalThis as unknown as { opened: number }).opened) },
    fail: (key) => app.evaluate((_, k) => { (globalThis as unknown as { fail: string }).fail = k }, key)
  }
}

test('찾기 창에서 누르고 있던 Enter로는 파일이 열리지 않는다', async () => {
  await prepare()
  const { opened } = await tap()
  // 맞은 자리가 여럿이면 초점이 자리에, 하나면 ‘열기’에 간다
  for (const [word, focus] of [['budget', 'option'], ['quarterly', 'button']] as const) {
    await openSearch(word)
    await expect(file('quarter_report_v3.pdf')).toBeVisible()
    await page.keyboard.down('Enter')
    const peek = page.getByRole('dialog', { name: 'quarter_report_v3.pdf' })
    await expect(focus === 'option' ? peek.getByRole('option', { selected: true }) : peek.getByRole('button', { name: '열기', exact: true })).toBeFocused()
    await page.keyboard.down('Enter')
    await page.keyboard.up('Enter')
    expect(await opened()).toBe(0)
    await expect(peek).toBeVisible()
    await page.keyboard.press('Escape')
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
  }
  // 새로 누른 Enter는 연다
  await openSearch('quarterly')
  await expect(file('quarter_report_v3.pdf')).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog', { name: 'quarter_report_v3.pdf' }).getByRole('button', { name: '열기', exact: true })).toBeFocused()
  await page.keyboard.press('Enter')
  expect(await opened()).toBe(1)
})

test('내용을 불러오지 못하면 까닭과 다시 시도를 보인다', async () => {
  await prepare()
  const { fail } = await tap()
  const failed = (name: string) => page.getByRole('dialog', { name }).getByText('내용을 불러오지 못했습니다')
  for (const key of ['search.filePiece', 'search.filePlaces']) {
    await fail(key)
    await openSearch('단가')
    await file('거래처_단가표_2026.xlsx').click()
    const sheet = page.getByRole('dialog', { name: '거래처_단가표_2026.xlsx' })
    await expect(failed('거래처_단가표_2026.xlsx')).toBeVisible()
    await expect(sheet).toContainText('지어낸 까닭')
    await expect(sheet.locator('[data-wait]')).toHaveCount(0)
    await shot(`09-peek-failed-${key.slice(7)}`)
    await fail('')
    await sheet.getByRole('button', { name: '다시 시도' }).click()
    await expect(sheet.getByRole('table')).toContainText('1,250 단가')
    await expect(sheet.getByRole('option', { selected: true })).toBeFocused()
    await page.keyboard.press('Escape')
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
  }
  // 원본을 보는 중이면 그대로 두고, 읽은 글로 바꾸면 알린다
  await fail('search.filePiece')
  await openSearch('budget')
  await file('quarter_report_v3.pdf').click()
  const pdfPeek = page.getByRole('dialog', { name: 'quarter_report_v3.pdf' })
  await expect(pdfPeek.locator('iframe')).toBeVisible()
  await expect(failed('quarter_report_v3.pdf')).toHaveCount(0)
  await pdfPeek.getByRole('radio', { name: '읽은 글' }).click()
  await expect(failed('quarter_report_v3.pdf')).toBeVisible()
})

test('시트 이름이 길어도 어느 언어에서나 맞은 자리에 행 번호가 보인다', async () => {
  const name = '하반기거래처별자재단가표및납기확인용시트입니다'
  const cells = row(1, textCell('A1', '단가')) + row(1128, textCell('A1128', '단가 확인'))
  await prepare([await xlsx(files, [{ name, rows: cells, state: 'hidden' }, { name: `${name}둘`, rows: cells }], {}, '긴_시트.xlsx')])
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.setSize(720, 640))
  for (const lang of ['ko', 'en', 'ja', 'zh-Hans', 'vi']) {
    await page.evaluate((l) => window.snotion.settings.set('v5_language', l), lang)
    await expect(page.locator('html')).toHaveAttribute('lang', lang)
    await openSearch('단가')
    await file('긴_시트.xlsx').click()
    const places = page.getByRole('dialog').getByRole('option')
    await expect(places).toHaveCount(4)
    // 배율이 2인 화면에서는 반올림으로 1px이 남는다. 한 줄이 잘리면 18px이다
    const cut = await places.locator('b').evaluateAll((all) => all.filter((b) => b.scrollHeight > b.clientHeight + 1 || !/\d/.test(b.textContent!)).map((b) => b.textContent))
    expect(cut, lang).toEqual([])
    // 네 자리 행 번호도 한 줄이다
    const folded = await page.getByRole('dialog').locator('th').evaluateAll((all) => all.filter((th) => {
      const text = document.createRange()
      text.selectNodeContents(th)
      return text.getClientRects().length !== 1
    }).map((th) => th.textContent))
    expect(folded, lang).toEqual([])
    await page.keyboard.press('Escape')
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
  }
})

test('설정에서 화살표로 고르면 초점이 함께 옮겨 가고, 이어 누르면 거기서 센다', async () => {
  await page.keyboard.press('ControlOrMeta+,')
  const settings = page.getByRole('dialog', { name: '설정' })
  await settings.getByRole('button', { name: '데이터', exact: true }).click()
  const radio = (name: string) => settings.getByRole('radio', { name, exact: true })
  await radio('문서와 그림').focus()
  await page.keyboard.press('ArrowRight')
  await expect(radio('문서만')).toBeFocused()
  await expect(radio('문서만')).toBeChecked()
  await page.keyboard.press('ArrowRight')
  await expect(radio('끄기')).toBeFocused()
  await page.keyboard.press('ArrowLeft')
  await expect(radio('문서만')).toBeFocused()
  await expect(radio('문서만')).toBeChecked()
})

/** 찾기의 답을 ms만큼 늦춘다 */
const slow = (ms: number): Promise<void> => app.evaluate(({ ipcMain }, wait) => {
  type Fn = (...args: unknown[]) => unknown
  const old = (ipcMain as unknown as { _invokeHandlers: Map<string, Fn> })._invokeHandlers.get('snotion:call')!
  ipcMain.removeHandler('snotion:call')
  ipcMain.handle('snotion:call', async (event, ns, method, args) => {
    if (ns === 'search') await new Promise((done) => setTimeout(done, wait))
    return old(event, ns, method, args)
  })
}, ms)
/** 검색어를 통째로 바꾼다 */
async function retype(text: string): Promise<void> {
  await page.keyboard.press('ControlOrMeta+A')
  await page.keyboard.insertText(text)
}

test('앞 말의 답이 보이는 동안 누른 Enter는 새 답의 첫 줄을 연다', async () => {
  await prepare()
  await openSearch('협력사')
  await expect(file('회의_메모.txt')).toBeVisible()
  await slow(600)
  // 글을 친 직후: 아직 앞 말의 줄이 골라져 있다
  await retype('budget')
  await page.keyboard.press('Enter')
  const peek = page.getByRole('dialog', { name: 'quarter_report_v3.pdf' })
  await expect(peek).toBeVisible()
  await expect(page.getByRole('dialog', { name: '회의_메모.txt' })).toHaveCount(0)
  // 뜨자마자의 Esc는 창이 아직 듣지 않는다
  await expect(peek.getByRole('option', { selected: true })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(peek).toHaveCount(0)
  await expect(search()).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)

  // 물어 놓고 기다리는 동안(앞 답이 남아 있다)에도 같다
  await openSearch('협력사')
  await expect(file('회의_메모.txt')).toBeVisible()
  await retype('quarterly')
  await page.waitForTimeout(200)
  await page.keyboard.press('Enter')
  await expect(peek).toBeVisible()
})

test('새 답이 오기 전에 더 치거나 화살표를 누르거나 닫으면 그 Enter는 버린다', async () => {
  await prepare()
  await slow(500)
  for (const after of ['type', 'ArrowDown', 'Escape'] as const) {
    await openSearch('협력사')
    await expect(file('회의_메모.txt')).toBeVisible()
    await retype('budget')
    await page.keyboard.press('Enter')
    if (after === 'type') await page.keyboard.insertText(' plan')
    else await page.keyboard.press(after)
    if (after !== 'Escape') {
      await expect(file('quarter_report_v3.pdf')).toBeVisible()
      await page.waitForTimeout(800)
      await expect(page.getByRole('dialog')).toHaveCount(1)
      await page.keyboard.press('Escape')
    }
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await page.waitForTimeout(800)
    await expect(page.getByRole('dialog')).toHaveCount(0)
  }
})

test('앞 말의 답인 기록 줄은 열지 않고 새 답을 기다린다', async () => {
  await page.evaluate(async () => {
    await window.snotion.entries.create({ title: '갑 기록', content: 'alphaword', entryDate: '2026-12-01' })
    await window.snotion.entries.create({ title: '을 기록', content: 'betaword', entryDate: '2026-12-01' })
  })
  await openSearch('alphaword')
  await expect(page.getByRole('option').filter({ hasText: '갑 기록' })).toBeVisible()
  await slow(400)
  await retype('betaword')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('textbox', { name: '제목' })).toHaveValue('을 기록')
})

test('읽은 글에 초점이 있으면 ↑↓은 글을 내리고 맞은 자리를 옮기지 않는다', async () => {
  await prepare()
  await openSearch('단가')
  await file('거래처_단가표_2026.xlsx').click()
  const sheet = page.getByRole('dialog', { name: '거래처_단가표_2026.xlsx' })
  await expect(sheet.getByRole('option', { selected: true })).toBeFocused()
  const picked = await sheet.getByRole('option', { selected: true }).textContent()
  // 읽은 글의 칸은 내려 볼 수 있어 Tab으로 초점이 간다
  const text = sheet.getByRole('table').locator('..')
  await text.evaluate((el: HTMLElement) => { el.tabIndex = 0; el.focus() })
  await page.keyboard.press('ArrowDown')
  await expect(text).toBeFocused()
  await expect(sheet.getByRole('option', { selected: true })).toHaveText(picked!)
  // 목록에서는 하던 대로 옮긴다
  await sheet.getByRole('option', { selected: true }).focus()
  await page.keyboard.press('ArrowDown')
  await expect(sheet.getByRole('option', { selected: true })).not.toHaveText(picked!)
})
