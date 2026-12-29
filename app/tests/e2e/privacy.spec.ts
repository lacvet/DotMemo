/** 글이 앱 밖으로 나가기 전의 개인정보 확인. 번호는 모두 지어낸 것이다: 검사 숫자가 틀린 주민번호, 결제 회사의 시험 카드, 배정하지 않는 010-0000 */
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Locator, type Page } from '@playwright/test'
import { localDate } from '../../src/shared/text'
import { ZipReader } from '../../src/main/services/data/zip'
import { launchApp } from './launch'

const RRN = '900101-1234567'
const CARD = '4242-4242-4242-4242'
let dir: string
let app: ElectronApplication
let page: Page
let errors: string[]
test.use({ actionTimeout: 5000 })
test.beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'snotion-privacy-'))
  ;({ app, page, errors } = await launchApp(dir))
  await page.getByRole('navigation', { name: '사이드바' }).waitFor()
})
test.afterEach(async () => {
  expect(errors).toEqual([])
  await app.close()
  // 찾은 값은 설정과 로그에 남지 않는다. 자료 파일(snotion.db)에는 기록이 있어 빼고 본다
  for (const f of readdirSync(dir, { recursive: true, withFileTypes: true })) if (f.isFile() && /\.(log|json|txt)$/.test(f.name)) expect(readFileSync(join(f.parentPath, f.name), 'utf8')).not.toContain(RRN)
  rmSync(dir, { recursive: true, force: true })
})
const add = (title: string, content: string): Promise<string> => page.evaluate((d) => window.snotion.entries.create(d).then((e) => e.id), { title, content, entryDate: localDate() })
const command = (id: string, arg?: string): Promise<void> => app.evaluate(({ BrowserWindow }, a) => BrowserWindow.getAllWindows()[0]!.webContents.send('snotion:event', 'command', a), { id, arg })
const saveTo = (file: string): Promise<void> => app.evaluate(({ dialog }, f) => { dialog.showSaveDialog = (async () => ({ canceled: false, filePath: f })) as typeof dialog.showSaveDialog }, file)
const ask = (): Locator => page.getByRole('dialog', { name: '개인정보로 보이는 번호가 있습니다' })
const clip = (): Promise<string> => app.evaluate(({ clipboard }) => clipboard.readText())

test('내보내기 전에 알리고, 고른 종류만 가려서 내보내며, 원본은 그대로다', async () => {
  const text = `신청인 주민번호 ${RRN}\r\n법인카드 ${CARD}\r\n연락처 010-0000-1234\r\n`
  const id = await add('교육 신청', text)
  const file = join(dir, '나감.md')
  await saveTo(file)
  await command('export', id)
  const dlg = page.getByRole('dialog', { name: '내보내기' })
  await dlg.getByRole('button', { name: '내보내기…' }).click()
  await expect(ask()).toContainText('내보낼 글에서 찾았습니다')
  await expect(ask().getByText('900101-XXXXXXX')).toBeVisible()
  await expect(ask().getByText(RRN)).toHaveCount(0)
  await expect(ask()).toContainText('첨부 파일과 그림 속은 보지 않습니다')
  // 그만두면 내보내기 창으로 돌아온다
  await page.keyboard.press('Escape')
  await expect(ask()).toHaveCount(0)
  await expect(dlg.getByRole('button', { name: '내보내기…' })).toBeEnabled()

  await dlg.getByRole('button', { name: '내보내기…' }).click()
  await ask().getByRole('checkbox', { name: '카드번호' }).click()
  await ask().getByRole('button', { name: '2개 가리고 내보내기' }).click()
  await expect.poll(() => { try { return readFileSync(file, 'utf8') } catch { return '' } }).toBe(`# 교육 신청\r\n\r\n신청인 주민번호 900101-XXXXXXX\r\n법인카드 ${CARD}\r\n연락처 010-XXXX-1234\r\n`)
  expect(await page.evaluate((x) => window.snotion.entries.get(x).then((e) => e!.content), id)).toBe(text)

  await command('export', id)
  await dlg.getByRole('button', { name: '내보내기…' }).click()
  await ask().getByRole('button', { name: '그대로 내보내기' }).click()
  await expect.poll(() => readFileSync(file, 'utf8')).toContain(text)
})

/** Word 파일에 든 글 */
async function wordText(file: string): Promise<string> {
  const zip = await ZipReader.open(file)
  let all = ''
  for (const e of zip.entries) if (/\.(xml|rels)$/.test(e.name)) all += (await zip.read(e)).toString('utf8').replace(/<[^>]+>/g, ' ')
  zip.close()
  return all
}

test('Word로 내보내고 저장할 때도 알리고 가린다. 표에서는 열 이름을 보고 찾는다', async () => {
  const far = '열 이름에서 멀리 떨어진 거래처 이름을 길게 적어 둔다. '.repeat(3)
  const id = await add(`신청 ${RRN}`, `| 이름 | 급여 계좌 |\n|---|---|\n| ${far} | - |\n| 가상상사 | 110-000-123456 |\n\n- [x] ${RRN} 등록\n`)
  const [one, two] = [join(dir, '기록.docx'), join(dir, '보고서.docx')]
  await saveTo(one)
  await command('export', id)
  const dlg = page.getByRole('dialog', { name: '내보내기' })
  await dlg.getByRole('radio', { name: 'Word' }).or(dlg.getByRole('button', { name: 'Word' })).first().click()
  await dlg.getByRole('button', { name: '내보내기…' }).click()
  await ask().getByRole('button', { name: '3개 가리고 내보내기' }).click()
  await expect.poll(() => existsSync(one)).toBe(true)
  const note = await wordText(one)
  expect(note).toContain('신청 900101-XXXXXXX')
  expect(note).toContain('XXX-XXX-XXX456')
  for (const x of [RRN, '110-000-123456']) expect(note).not.toContain(x)

  await saveTo(two)
  await page.getByRole('navigation', { name: '사이드바' }).getByRole('button', { name: '보고서' }).click()
  await page.getByRole('region', { name: '보고서', exact: true }).getByRole('button', { name: 'Word로 저장' }).click()
  await ask().getByRole('button', { name: /개 가리고 내보내기$/ }).click()
  await expect.poll(() => existsSync(two)).toBe(true)
  const report = await wordText(two)
  expect(report).toContain('900101-XXXXXXX 등록')
  expect(report).not.toContain(RRN)
  expect(report).not.toContain('제목 없음')
})

test('CSV로 저장할 때 열 이름을 보고 찾고, 고른 종류만 가린다', async () => {
  const [a] = [await add('가상상사', '메모'), await add(`신청 ${RRN}`, '메모')]
  await page.evaluate(async (e) => {
    const { properties, views } = window.snotion
    const [bank, no] = [(await properties.saveDef({ name: '급여 계좌', type: 'text' })).id, (await properties.saveDef({ name: '문서 번호', type: 'text' })).id]
    await properties.setValue(e, bank, '110-000-123456')
    await properties.setValue(e, no, '220-000-654321')
    await views.save({ scope: 'all', name: '표', type: 'table', config: { visibleProps: [`prop:${bank}`, `prop:${no}`] } })
  }, a)
  const file = join(dir, '표.csv')
  await saveTo(file)
  await page.getByRole('navigation', { name: '사이드바' }).getByRole('button', { name: /^모든 기록/ }).click()
  const save = async (): Promise<void> => { await page.getByRole('tab', { name: '표' }).click(); await page.getByRole('menuitem', { name: 'CSV로 내보내기' }).click() }
  await save()
  await expect(ask()).toContainText(/기록 \d+개 가운데 2개에서 찾았습니다/)
  await ask().getByRole('checkbox', { name: '주민등록번호' }).click()
  await ask().getByRole('button', { name: '1개 가리고 내보내기' }).click()
  await expect.poll(() => existsSync(file)).toBe(true)
  const csv = readFileSync(file, 'utf8')
  expect(csv).toContain('가상상사,XXX-XXX-XXX456,220-000-654321\r\n')
  expect(csv).toContain(`신청 ${RRN},,\r\n`)
  rmSync(file)
  await save()
  await expect(ask()).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(ask()).toHaveCount(0)
  expect(existsSync(file)).toBe(false)
})

test('보고서를 복사할 때도 알리고, 설정에서 종류를 고르거나 끈다', async () => {
  await add('업무', `- [x] 카드 ${CARD} 정지 요청\n- [x] 010-0000-1234로 회신`)
  await page.getByRole('navigation', { name: '사이드바' }).getByRole('button', { name: '보고서' }).click()
  const copy = page.getByRole('region', { name: '보고서', exact: true }).getByRole('button', { name: '복사', exact: true })
  await copy.click()
  await ask().getByRole('button', { name: '2개 가리고 복사' }).click()
  await expect.poll(clip).toContain('카드 4242-42XX-XXXX-4242 정지 요청')
  // 휴대전화 번호만 있으면 알리지 않는다. 카드번호를 알리지 않게 하면 바로 복사된다
  await page.evaluate(() => window.snotion.settings.set('v5_privacy_off', 'mobile,card'))
  await copy.click()
  await expect.poll(clip).toContain(`카드 ${CARD} 정지 요청`)
  await expect(ask()).toHaveCount(0)

  await command('settings', 'security')
  const s = page.getByRole('dialog', { name: '설정' })
  await expect(s.getByRole('button', { name: '카드번호' })).toHaveAttribute('aria-pressed', 'false')
  await s.getByRole('button', { name: '카드번호' }).click()
  await expect(s.getByRole('button', { name: '카드번호' })).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(() => page.evaluate(() => window.snotion.settings.all().then((x) => x['v5_privacy_off']))).toBe('mobile')
  await s.getByRole('switch', { name: '내보내기 전 개인정보 확인' }).click()
  await expect(s.getByRole('button', { name: '카드번호' })).toHaveCount(0)
  await page.keyboard.press('Escape')
  await copy.click()
  await expect(ask()).toHaveCount(0)
})

test('링크 주소에 든 번호는 가리지 못한다고 알리고, 글쇠만으로 고른다', async () => {
  const id = await add('명단', `[신청서](attachments/${RRN}.pdf)\n주민번호 ${RRN}`)
  await saveTo(join(dir, '명단.txt'))
  await command('export', id)
  const dlg = page.getByRole('dialog', { name: '내보내기' })
  await dlg.getByRole('radio', { name: '텍스트' }).or(dlg.getByRole('button', { name: '텍스트' })).first().click()
  await dlg.getByRole('button', { name: '내보내기…' }).click()
  await expect(ask()).toContainText('링크 주소에 든 1개는 가리지 못합니다')
  await expect(ask().getByRole('button', { name: '1개 가리고 내보내기' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect.poll(() => { try { return readFileSync(join(dir, '명단.txt'), 'utf8') } catch { return '' } }).toContain('주민번호 900101-XXXXXXX')
})

test('끼워 넣은 블록의 번호도 보고서와 내보내기에서 알리고, 잠그면 창이 사라진다', async () => {
  await add('원본', `담당 주민번호 ${RRN}`)
  const ref = await page.evaluate(() => window.snotion.links.searchBlocks('담당 주민번호').then((b) => b[0]!.blockId))
  const id = await add('참고', `- [x] ((${ref})) 확인`)
  const file = join(dir, '참고.txt')
  await saveTo(file)
  await command('export', id)
  const dlg = page.getByRole('dialog', { name: '내보내기' })
  await dlg.getByRole('radio', { name: '텍스트' }).or(dlg.getByRole('button', { name: '텍스트' })).first().click()
  await dlg.getByRole('button', { name: '내보내기…' }).click()
  await expect(ask().getByText('900101-XXXXXXX')).toBeVisible()
  await page.evaluate(() => window.snotion.lock.enable('시험-1234').then(() => window.snotion.lock.lockNow()))
  await expect(ask()).toHaveCount(0)
  await page.evaluate(() => window.snotion.lock.unlock('시험-1234'))
  // 내보내기 창은 풀면 이어서 보이지만, 묻던 것은 그만둔 것이다
  await dlg.waitFor()
  await expect(ask()).toHaveCount(0)
  expect(existsSync(file)).toBe(false)
  await page.keyboard.press('Escape')
  await expect(dlg).toHaveCount(0)

  await page.getByRole('navigation', { name: '사이드바' }).getByRole('button', { name: '보고서' }).click()
  await page.getByRole('region', { name: '보고서', exact: true }).getByRole('button', { name: '복사', exact: true }).click()
  await ask().getByRole('button', { name: /가리고 복사/ }).click()
  await expect.poll(clip).toContain('900101-XXXXXXX')
  expect(await clip()).not.toContain(RRN)
})
