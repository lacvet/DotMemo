/** 회사 Word 양식에 채우기. 양식과 기록의 글은 지어낸 것이다 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, statSync } from 'node:fs'
import { tmpdir, userInfo } from 'node:os'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Locator, type Page } from '@playwright/test'
import { writeZip, ZipReader } from '../../src/main/services/data/zip'
import { LANG_KEY, LANGS } from '../../src/shared/i18n/langs'
import { addDays, localDate } from '../../src/shared/text'
import { cutIn, hangulIn, sayer } from './language-walk'
import { launchApp } from './launch'

/** 그림을 남길 폴더. 정했을 때만 찍는다 */
const SHOTS = process.env['SNOTION_SHOTS']
let dir: string
let app: ElectronApplication
let page: Page
let errors: string[]
let outside: string[]
const start = async (): Promise<void> => {
  ;({ app, page, errors } = await launchApp(dir))
  await size(1360, 860)
  await app.evaluate(({ session }) => {
    const g = globalThis as { outside?: string[] }
    g.outside = []
    session.defaultSession.webRequest.onBeforeRequest((d, done) => { if (/^(https?|wss?|ftp):/.test(d.url)) g.outside!.push(d.url); done({}) })
  })
  await page.getByRole('navigation').first().waitFor()
}
const size = (width: number, height: number): Promise<void> => app.evaluate(({ BrowserWindow }, b) => BrowserWindow.getAllWindows()[0]!.setContentSize(b.width, b.height), { width, height })
const stop = async (): Promise<void> => {
  outside = await app.evaluate(() => (globalThis as { outside?: string[] }).outside ?? [])
  expect(outside).toEqual([])
  expect(errors).toEqual([])
  await app.close()
}
test.use({ actionTimeout: 5000 })
test.beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'snotion-form-'))
  if (SHOTS) mkdirSync(SHOTS, { recursive: true })
  await start()
})
test.afterEach(async () => {
  await stop()
  rmSync(dir, { recursive: true, force: true })
})

/** 그림에는 지어낸 자료만 남긴다. 작성자 칸의 이 컴퓨터 사용자 이름은 지어낸 이름으로 바꾼다 */
const shot = async (name: string): Promise<void> => {
  if (!SHOTS) return
  await page.waitForTimeout(400)
  await page.evaluate(([from, to]) => {
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    for (let n = walk.nextNode(); n; n = walk.nextNode()) if (n.nodeValue!.includes(from!)) n.nodeValue = n.nodeValue!.replaceAll(from!, to!)
    for (const i of document.querySelectorAll('input')) if (i.value.includes(from!)) i.value = i.value.replaceAll(from!, to!)
  }, [userInfo().username, '김가온'] as const)
  await page.screenshot({ path: join(SHOTS, `${name}.png`) })
}
const add = (title: string, content: string): Promise<string> => page.evaluate((d) => window.snotion.entries.create(d).then((e) => e.id), { title, content, entryDate: localDate() })
const command = (id: string, arg?: string): Promise<void> => app.evaluate(({ BrowserWindow }, a) => BrowserWindow.getAllWindows()[0]!.webContents.send('snotion:event', 'command', a), { id, arg })
const saveTo = (file: string): Promise<void> => app.evaluate(({ dialog }, f) => { dialog.showSaveDialog = (async () => ({ canceled: false, filePath: f })) as typeof dialog.showSaveDialog }, file)
const pickFile = (file: string): Promise<void> => app.evaluate(({ dialog }, f) => { dialog.showOpenDialog = (async () => ({ canceled: false, filePaths: [f] })) as typeof dialog.showOpenDialog }, file)
const form = (): Locator => page.getByRole('dialog', { name: '회사 양식에 채우기' })
const blank = (name: string): Locator => form().locator('[data-blank]').filter({ has: page.locator(`strong[title="${name}"]`) })
const origin = (name: string): Locator => blank(name).getByRole('button', { name: /어디서 채울지 고르기/ })

/** 문단마다의 글 */
async function wordLines(file: string): Promise<string[]> {
  const zip = await ZipReader.open(file)
  const xml = (await zip.read(zip.entries.find((e) => e.name === 'word/document.xml')!)).toString('utf8')
  zip.close()
  return [...xml.matchAll(/<w:p(?:\s[^>]*)?>(.*?)<\/w:p>/gs)].map((m) => [...m[1]!.matchAll(/<w:t(?: [^>]*)?>([^<]*)<\/w:t>/g)].map((t) => t[1]).join('')).filter(Boolean)
}
/** 손으로 만든 작은 양식 */
async function makeForm(file: string, texts: string[], extra: Record<string, string> = {}): Promise<string> {
  const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"'
  const rels = (items: string): string => `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${items}</Relationships>`
  const parts: Record<string, string> = {
    '[Content_Types].xml': '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
    '_rels/.rels': rels('<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>'),
    'word/_rels/document.xml.rels': rels(''),
    'word/document.xml': `<?xml version="1.0" encoding="UTF-8"?><w:document ${W}><w:body>${texts.map((t) => `<w:p><w:r><w:t xml:space="preserve">${t}</w:t></w:r></w:p>`).join('')}<w:sectPr/></w:body></w:document>`,
    ...extra
  }
  await writeZip(file, Object.entries(parts).map(([name, data]) => ({ name, data })), null)
  return file
}
const MEETING = '참석자: 김가온, 이나래\n\n## 논의\n\n- 단가를 **다음 달**부터 바꾼다\n- 견적서 양식을 합친다\n\n## 결정 사항\n\n견적서 양식을 하나로 합친다\n\n## 할 일\n\n- [ ] 견적 비교 @김가온 >2026-12-28\n- [ ] 포장 시험 @이나래 >2026-12-30\n'

test('회의록: 처음 화면에서 본보기를 저장해 바로 채우고, 저장한 파일을 되읽는다', async () => {
  const id = await add('하반기 단가 회의', MEETING)
  await command('company_form', id)
  await expect(form().getByText('Word에서 이렇게 적으면')).toBeVisible()
  await shot('01-처음-화면')
  await form().getByRole('button', { name: '이름 복사: {{제목}}' }).click()
  await expect.poll(() => app.evaluate(({ clipboard }) => clipboard.readText())).toBe('{{제목}}')

  const sample = join(dir, '회의록 본보기.docx')
  await saveTo(sample)
  await form().getByRole('button', { name: '본보기로 먼저 해 보기' }).click()
  await page.getByRole('menuitem', { name: '회의록 본보기' }).click()
  await expect(form().getByText('본보기를 저장하고 바로 채워 보았습니다')).toBeVisible()
  await expect(form().getByText('빈칸 6개 · 양식 파일은 바뀌지 않습니다')).toBeVisible()
  await expect(form().getByRole('textbox', { name: '제목' })).toHaveValue('하반기 단가 회의')
  await expect(origin('참석자')).toContainText('‘참석자’ 줄')
  await expect(origin('할 일')).toContainText('‘할 일’ 목록 2줄')
  await expect(form().getByText('빈칸을 모두 채웠습니다')).toBeVisible()
  await shot('02-본보기-채우기')
  // 글머리가 있는 값의 상자 아래에 빈 줄이 남지 않는다
  const gap = await form().getByRole('button', { name: '고치기: 논의' }).evaluate((b) => b.getBoundingClientRect().bottom - b.querySelector('li:last-of-type')!.getBoundingClientRect().bottom)
  expect(gap).toBeLessThan(12)
  // 여러 줄 고치기의 Esc는 고치기만 끝낸다. 창은 닫히지 않고 그 칸에 초점이 남는다
  await form().getByRole('button', { name: '고치기: 논의' }).click()
  await expect(form().getByRole('textbox', { name: '논의' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(form().getByRole('textbox', { name: '논의' })).toHaveCount(0)
  await expect(form().getByRole('button', { name: '고치기: 논의' })).toBeFocused()

  const before = readFileSync(sample)
  const time = statSync(sample).mtimeMs
  const out = join(dir, '나감.docx')
  await saveTo(out)
  await form().getByRole('button', { name: 'Word로 저장…' }).click()
  await expect(page.getByText('양식을 채워 저장했습니다.')).toBeVisible()
  await expect(form()).toHaveCount(0)
  const lines = await wordLines(out)
  for (const t of ['하반기 단가 회의', localDate(), '김가온, 이나래', '단가를 다음 달부터 바꾼다', '견적서 양식을 하나로 합친다', '견적 비교', '이나래', '2026-12-30']) expect(lines).toContain(t)
  expect(lines.join('\n')).not.toContain('{{')
  expect(readFileSync(sample).equals(before)).toBe(true)
  expect(statSync(sample).mtimeMs).toBe(time)

  // 다시 열면 마지막 양식이 바로 나온다. 고친 글은 이번에만 쓰고 기억하지 않는다
  await command('company_form', id)
  await expect(form().getByRole('textbox', { name: '제목' })).toHaveValue('하반기 단가 회의')
  await form().getByRole('textbox', { name: '제목' }).fill('고친 제목')
  await expect(origin('제목')).toContainText('· 고침')
  await page.keyboard.press('Escape')
  await page.getByRole('dialog', { name: '고친 글을 버리고 닫을까요?' }).getByRole('button', { name: '버리고 닫기' }).click()
  await expect(form()).toHaveCount(0)
  await command('company_form', id)
  await expect(form().getByRole('textbox', { name: '제목' })).toHaveValue('하반기 단가 회의')
  expect(await page.evaluate((x) => window.snotion.entries.get(x).then((e) => e!.content), id)).toBe(MEETING)
})

test('앱에 없는 이름은 골라 채우고, 고른 것과 직접 적은 글을 다음에도 쓴다. 옮긴 양식은 다시 고른다', async () => {
  const id = await add('단가 회의', '## 고객\n\n가온상사\n')
  const file = await makeForm(join(dir, '보고 양식.docx'), ['{{회의명}}', '{{문서 번호}}', '{{거래처}}'])
  await pickFile(file)
  await command('company_form', id)
  await form().getByRole('button', { name: '양식 고르기…' }).click()
  await expect(origin('회의명')).toContainText('맞는 글이 없습니다')
  await expect(form().getByRole('button', { name: '빈 채로 저장할 칸 3개' })).toBeVisible()
  await shot('03-맞는-글-없음')
  await form().getByRole('button', { name: '빈 채로 저장할 칸 3개' }).click()
  await expect(form().getByRole('textbox', { name: '회의명' })).toBeFocused()

  await origin('회의명').click()
  await page.getByRole('menuitem', { name: '제목' }).click()
  await expect(form().getByRole('textbox', { name: '회의명' })).toHaveValue('단가 회의')
  await expect(origin('회의명')).toBeFocused()
  await origin('거래처').click()
  await shot('04-어디서-채울지')
  await page.getByRole('menuitem', { name: '고객' }).click()
  await expect(origin('거래처')).toContainText('‘고객’ 머리글')
  await form().getByRole('textbox', { name: '문서 번호' }).fill('품질-2026-12')
  await expect(form().getByText('다음에도 이 글로 채웁니다.')).toBeVisible()

  // 키보드만: Enter는 다음 칸으로, Ctrl+Enter는 저장한다
  const out = join(dir, '나감.docx')
  await saveTo(out)
  await form().getByRole('textbox', { name: '문서 번호' }).press('Enter')
  await expect(form().getByRole('button', { name: /^고치기: 거래처/ })).toBeFocused()
  await page.keyboard.press('ControlOrMeta+Enter')
  await expect.poll(() => existsSync(out)).toBe(true)
  expect(await wordLines(out)).toEqual(['단가 회의', '품질-2026-12', '가온상사'])
  await expect(form()).toHaveCount(0)

  await command('company_form', id)
  await expect(origin('문서 번호')).toContainText('지난번에 적은 글')
  await expect(form().getByRole('textbox', { name: '회의명' })).toHaveValue('단가 회의')
  await expect(origin('거래처')).toContainText('‘고객’ 머리글')
  await page.keyboard.press('Escape')
  await expect(form()).toHaveCount(0)
  expect(await page.evaluate(() => window.snotion.settings.all().then((s) => s['v5_forms']))).not.toContain('가온상사')

  const moved = join(dir, '옮긴 양식.docx')
  renameSync(file, moved)
  await command('company_form', id)
  await expect(form().getByText('‘보고 양식.docx’ 양식이 있던 자리에 없습니다')).toBeVisible()
  await shot('05-양식이-없음')
  await pickFile(moved)
  await form().getByRole('button', { name: '양식 고르기…' }).click()
  await expect(form().getByRole('textbox', { name: '문서 번호' })).toHaveValue('품질-2026-12')
})

test('주간 보고서를 본보기에 채운다', async () => {
  await add('작업', '- [x] 거래처 두 곳의 견적을 비교함\n')
  await add('계획', `- [ ] 포장재 시험 >${addDays(localDate(), 7)}\n`)
  await page.getByRole('navigation', { name: '사이드바' }).getByRole('button', { name: '보고서' }).click()
  await page.getByRole('button', { name: '다른 형식으로 저장하거나 복사' }).click()
  await page.getByRole('menuitem', { name: '회사 양식에 채우기…' }).click()
  await expect(form().getByText('Word에서 이렇게 적으면')).toBeVisible()
  await expect(form().getByRole('button', { name: '이름 복사: {{금주 실적}}' })).toBeVisible()
  await shot('06-처음-화면-보고서')
  await saveTo(join(dir, '주간 보고 본보기.docx'))
  await form().getByRole('button', { name: '본보기로 먼저 해 보기' }).click()
  await page.getByRole('menuitem', { name: '주간 보고 본보기' }).click()
  await expect(origin('기간')).toContainText('보고서의 기간')
  await expect(origin('금주 실적')).toContainText('‘금주 실적’ 머리글')
  await expect(origin('작성자')).toContainText('보고서의 작성자')
  await shot('07-주간-보고-채우기')
  await form().getByRole('button', { name: '쓸 수 있는 이름' }).click()
  await expect(page.getByText('이 보고서에 글이 있는 이름')).toBeVisible()
  await shot('08-쓸-수-있는-이름')
  await page.keyboard.press('Escape')
  const out = join(dir, '나감.docx')
  await saveTo(out)
  await form().getByRole('button', { name: 'Word로 저장…' }).click()
  await expect.poll(() => existsSync(out)).toBe(true)
  const text = (await wordLines(out)).join('\n')
  expect(text).toContain('거래처 두 곳의 견적을 비교함')
  expect(text).toContain('포장재 시험')
  expect(text).not.toContain('{{')
})

test('열지 않는 양식, 빈칸이 없는 양식, 개인정보 확인, 같은 파일에는 저장하지 않는다', async () => {
  const rrn = '900101-1234567'
  const id = await add('신청', `번호: ${rrn}\n`)
  await pickFile(await makeForm(join(dir, '매크로.docm'), ['{{번호}}']))
  await command('company_form', id)
  await form().getByRole('button', { name: '양식 고르기…' }).click()
  await expect(form().getByText('매크로가 든 양식은 쓰지 않습니다')).toBeVisible()
  await shot('09-열지-않는-양식')

  const empty = await makeForm(join(dir, '빈 양식.docx'), ['이름'])
  await pickFile(empty)
  await form().getByRole('button', { name: '다른 양식 고르기…' }).click()
  await expect(form().getByText('채울 자리가 아직 없습니다')).toBeVisible()
  await shot('10-빈칸이-없음')
  // Word에서 고쳐 저장하고 돌아오면 다시 읽는다
  await makeForm(empty, ['{{번호}}'])
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  await expect(form().getByRole('textbox', { name: '번호' })).toHaveValue(rrn)

  await saveTo(empty)
  await form().getByRole('button', { name: 'Word로 저장…' }).click()
  const ask = page.getByRole('dialog', { name: '개인정보로 보이는 번호가 있습니다' })
  await ask.getByRole('button', { name: /가리고 내보내기/ }).click()
  await expect(form().getByRole('alert')).toContainText('양식 파일과 같은 이름으로는 저장하지 않습니다')
  await shot('11-같은-이름')
  expect(await wordLines(empty)).toEqual(['{{번호}}'])
  const out = join(dir, '나감.docx')
  await saveTo(out)
  await form().getByRole('button', { name: '다른 이름으로 저장…' }).click()
  await ask.getByRole('button', { name: /가리고 내보내기/ }).click()
  await expect.poll(() => existsSync(out)).toBe(true)
  expect(await wordLines(out)).toEqual(['900101-XXXXXXX'])
  // 고른 적이 없는 경로는 화면이 달라고 해도 열지 않는다
  await expect(page.evaluate((p) => window.snotion.forms.inspect(p), join(dir, '나감.docx'))).rejects.toThrow()
  errors.length = 0
})

const EIGHT = ['{{가}}', '{{나}}', '{{다}}', '{{라}}', '{{마}}', '{{바}}', '{{사}}', '{{아}}']

test('저장하지 못한 까닭은 빈칸이 많아도 스크롤 없이 누른 단추 위에 보인다', async () => {
  await size(1280, 690)
  const id = await add('단가 회의', '내용\n')
  const file = await makeForm(join(dir, '여덟 칸.docx'), EIGHT)
  await pickFile(file)
  await command('company_form', id)
  await form().getByRole('button', { name: '양식 고르기…' }).click()
  await expect(form().locator('[data-blank]')).toHaveCount(8)
  await saveTo(file)
  await form().getByRole('button', { name: 'Word로 저장…' }).click()
  const why = form().getByRole('alert')
  await expect(why).toContainText('양식 파일과 같은 이름으로는 저장하지 않습니다')
  await expect(why).toBeInViewport({ ratio: 1 })
  const [a, b] = [(await why.boundingBox())!, (await form().getByRole('button', { name: '다른 이름으로 저장…' }).boundingBox())!]
  expect(a.y + a.height).toBeLessThanOrEqual(b.y)
  await shot('19-같은-이름-8칸')
})

test('글만 들어가는 칸의 미리 보기는 저장한 파일의 글과 같다', async () => {
  const id = await add('단가 회의', '## 논의\n\n- **다음 달**부터 단가를 바꾼다\n- [견적](https://example.com/a) 비교\n\n| 품목 | 지금 |\n| --- | --- |\n| 상자 | 420 |\n')
  const file = await makeForm(join(dir, '한 줄 양식.docx'), ['내용: {{논의}}'])
  await pickFile(file)
  await command('company_form', id)
  await form().getByRole('button', { name: '양식 고르기…' }).click()
  const shown = form().getByRole('button', { name: '고치기: 논의' }).locator('span')
  await expect(shown).toContainText('다음 달부터 단가를 바꾼다')
  const text = (await shown.textContent())!
  expect(text).not.toMatch(/\*\*|---|\|/)
  await shot('20-글만-받는-칸')
  const out = join(dir, '나감.docx')
  await saveTo(out)
  await form().getByRole('button', { name: 'Word로 저장…' }).click()
  await expect.poll(() => existsSync(out)).toBe(true)
  expect(await wordLines(out)).toEqual([`내용: ${text.replaceAll('\n', '')}`])
})

test('직접 적기를 고르면 입력에, 다른 것을 고르면 고르던 단추에 초점이 있다. 키보드만으로도 같다', async () => {
  const id = await add('단가 회의', '## 고객\n\n가온상사\n')
  await pickFile(await makeForm(join(dir, '보고 양식.docx'), ['{{거래처}}', '{{문서 번호}}']))
  await command('company_form', id)
  await form().getByRole('button', { name: '양식 고르기…' }).click()
  await origin('거래처').click()
  await page.getByRole('menuitem', { name: '직접 적기' }).click()
  await expect(form().getByRole('textbox', { name: '거래처' })).toBeFocused()
  await origin('거래처').focus()
  await page.keyboard.press('Enter')
  await page.getByRole('menuitem', { name: '고객' }).focus()
  await page.keyboard.press('Enter')
  await expect(origin('거래처')).toContainText('‘고객’ 머리글')
  await expect(origin('거래처')).toBeFocused()
  await page.keyboard.press('Enter')
  await page.getByRole('menuitem', { name: '직접 적기' }).focus()
  await page.keyboard.press('Enter')
  await expect(form().getByRole('textbox', { name: '거래처' })).toBeFocused()
})

test('복사는 알림 없이 창 안에 알리고, 빈칸이 없는 화면은 창만 스크롤한다', async () => {
  await size(1280, 690)
  const id = await add('단가 회의', MEETING)
  await command('company_form', id)
  await form().getByRole('button', { name: '이름 복사: {{제목}}' }).click()
  await expect(form()).toContainText('복사했습니다. Word에서 채울 자리에 붙여 넣으세요.')
  await expect(page.getByText('복사했습니다. Word에서 채울 자리에 붙여 넣으세요.')).toHaveCount(1)
  await expect(form().getByText('복사했습니다. Word에서 채울 자리에 붙여 넣으세요.')).toHaveCount(0, { timeout: 4000 })

  await pickFile(await makeForm(join(dir, '빈 양식.docx'), ['이름']))
  await form().getByRole('button', { name: '양식 고르기…' }).click()
  await expect(form().getByText('채울 자리가 아직 없습니다')).toBeVisible()
  await size(1280, 520)
  const scrolling = await form().evaluate((d) => [...d.querySelectorAll('*')].filter((e) => /auto|scroll/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight).length)
  expect(scrolling).toBe(1)
  await form().getByRole('button', { name: /이름 복사: \{\{제목\}\}/ }).click()
  await expect(form()).toContainText('복사했습니다')
  await shot('21-빈칸-없음')
})

test('좁은 창, 어두운 테마, 내보내기 창에서 열기, 영어 화면', async () => {
  const id = await add('하반기 단가 회의', MEETING)
  const sample = join(dir, '회의록 본보기.docx')
  await saveTo(sample)
  await size(720, 640)
  await command('export', id)
  const dlg = page.getByRole('dialog', { name: '내보내기' })
  await dlg.getByRole('radio', { name: 'Word' }).or(dlg.getByRole('button', { name: 'Word' })).first().click()
  await expect(dlg.getByText('회사 양식', { exact: true })).toBeVisible()
  await shot('12-내보내기-창')
  await dlg.getByRole('button', { name: '양식에 채우기…' }).click()
  await expect(dlg).toHaveCount(0)
  await shot('13-처음-화면-720')
  await form().getByRole('button', { name: '본보기로 먼저 해 보기' }).click()
  await page.getByRole('menuitem', { name: '회의록 본보기' }).click()
  await expect(form().getByRole('textbox', { name: '제목' })).toBeVisible()
  const wide = await form().evaluate((el) => [...el.querySelectorAll<HTMLElement>('*')].filter((x) => x.getBoundingClientRect().right > el.getBoundingClientRect().right + 1).length)
  expect(wide).toBe(0)
  await shot('14-채우기-720')
  await page.keyboard.press('Escape')
  await size(1360, 860)
  await page.evaluate(() => window.snotion.settings.set('theme', 'DiamondDark'))
  await command('company_form', id)
  await expect(form().getByRole('textbox', { name: '제목' })).toBeVisible()
  await shot('15-채우기-어두운')
  await page.keyboard.press('Escape')
  await page.evaluate(() => window.snotion.settings.set('theme', 'DiamondLight'))
})

test('다섯 언어: 720px에서 처음 화면과 채우는 화면에 한글이 남지 않고 잘리지 않는다', async () => {
  test.setTimeout(90_000)
  const id = await add('Price meeting', 'Attendees: A, B\n\n## Discussion\n\n- one\n')
  await size(720, 640)
  for (const lang of LANGS.map((x) => x.id).filter((x) => x !== 'ko')) {
    const say = sayer(lang)
    await page.evaluate(([k, v]) => Promise.all([window.snotion.settings.set(k!, v!), window.snotion.settings.set('v5_forms', '')]), [LANG_KEY, lang])
    await expect.poll(() => page.evaluate(() => document.documentElement.lang)).toBe(lang)
    await command('company_form', id)
    const dlg = page.getByRole('dialog', { name: say('회사 양식에 채우기') })
    await expect(dlg.getByText(say('Word에서 이렇게 적으면'))).toBeVisible()
    await expect.poll(() => hangulIn(page)).toEqual([])
    expect(await cutIn(page)).toEqual([])
    await shot(`16-처음-화면-${lang}`)
    await saveTo(join(dir, `sample-${lang}.docx`))
    await dlg.getByRole('button', { name: say('본보기로 먼저 해 보기') }).click()
    await page.getByRole('menuitem', { name: say('회의록 본보기') }).click()
    await expect(dlg.getByRole('button', { name: say('Word로 저장…') })).toBeVisible()
    await expect.poll(() => hangulIn(page)).toEqual([])
    expect(await cutIn(page)).toEqual([])
    await shot(`17-채우기-${lang}`)
    await page.keyboard.press('Escape')
    await expect(dlg).toHaveCount(0)
  }
  await page.evaluate((k) => window.snotion.settings.set(k, 'ko'), LANG_KEY)
})
