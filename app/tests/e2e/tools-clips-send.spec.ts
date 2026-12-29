/** 모은 것을 기록, 할 일, 스니펫으로 보내기. 편집 중인 글은 한 글자도 잃지 않아야 한다. 언제나 가짜 클립보드다 */
import { type ElectronApplication, expect, type Page } from '@playwright/test'
import { copy, count, openPanel, type Session, settle, shot, state, test, touched, turnOn } from './clips-app'

interface Held { __snotionClips: { clipboard: { formats: () => Promise<string[]> } }; __snotionOs: { busy: string[] } }

const make = (page: Page, content: string, title: string): Promise<string> =>
  page.evaluate(([c, t]) => window.snotion.entries.create({ title: t!, content: c! }).then((e) => e.id), [content, title])
const saved = (page: Page, id: string): Promise<string> => page.evaluate((e) => window.snotion.entries.get(e).then((x) => x!.content), id)
const command = ({ app }: Session, id: string, arg?: string): Promise<void> =>
  app.evaluate(({ BrowserWindow }, c) => BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes('index.html'))!.webContents.send('snotion:event', 'command', c), { id, arg })
async function openEntry(s: Session, id: string, title: string): Promise<void> {
  await command(s, 'open_entry', id)
  await expect(s.page.getByRole('textbox', { name: '제목', exact: true })).toHaveValue(title)
}
/** 글을 담는다. 새것이 위에 온다 */
async function fill({ app }: Session, page: Page, items: object[]): Promise<void> {
  let n = await count(page)
  for (const data of items) {
    await copy(app, data)
    await expect.poll(() => count(page)).toBe(++n)
  }
}
/** 누르면 창이 닫히는 글쇠. 떼는 일은 닫힌 창에 닿지 못해도 된다 */
const closing = async (panel: Page, key: string): Promise<void> => {
  await panel.keyboard.press(key).catch(() => {})
  await expect.poll(() => panel.isClosed()).toBe(true)
}
const pill = async (app: ElectronApplication, text: RegExp): Promise<void> => {
  await expect.poll(async () => {
    const w = app.windows().find((p) => p.url().includes('#clips/done/0'))
    return w ? await w.getByRole('status').textContent().catch(() => '') : ''
  }).toMatch(text)
}
/** 목록에서 그 글의 줄을 지금 줄로 만든다 */
const choose = (panel: Page, text: string): Promise<void> => panel.getByRole('option', { name: new RegExp(text) }).click()
/** 기록 고르기 칸에서 제목으로 찾아 붙인다 */
async function sendTo(panel: Page, title: string): Promise<void> {
  await panel.keyboard.press('Control+n')
  // 치자마자 Enter를 눌러도 찾은 기록으로 간다
  await panel.getByRole('combobox', { name: '붙일 기록 찾기' }).fill(title)
  await closing(panel, 'Enter')
}

test('오늘 일지에 붙이고, 다시 열어 실행 취소한다', async ({ start }) => {
  const s = await start()
  const first = await turnOn(s)
  await fill(s, s.page, [{ text: '첫째 글', html: '<b>첫째 글</b>' }])
  const panel = first.isClosed() ? await openPanel(s) : first
  await choose(panel, '첫째 글')
  await panel.keyboard.press('Control+n')
  const sheet = panel.getByRole('dialog', { name: '어느 기록에 붙일까요?' })
  await expect(sheet.getByRole('option').first()).toHaveText('오늘 일지')
  await expect(sheet).toContainText('서식은 빼고 글만 붙습니다.')
  await expect(sheet).toContainText('백업과 맞추기에 들어갑니다')
  await shot(panel, 'send-1-record')
  await closing(panel, 'Enter')
  await pill(s.app, /‘오늘 일지’에 붙였습니다/)
  const today = await s.page.evaluate(() => {
    const d = new Date()
    const two = (n: number): string => String(n).padStart(2, '0')
    return window.snotion.entries.journal(`${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`).then((e) => e!.id)
  })
  expect(await saved(s.page, today)).toContain('\n\n첫째 글')
  expect(await saved(s.page, today)).not.toContain('<b>')
  const again = await openPanel(s)
  await expect(again.locator('[data-band]')).toContainText('‘오늘 일지’에 붙였습니다.')
  await shot(again, 'send-2-undo')
  // 모으기를 멈춰도 방금 보낸 것은 되돌릴 수 있다
  await again.getByRole('button', { name: '멈추기', exact: true }).click()
  await again.getByRole('menuitem', { name: '10분 동안 멈추기' }).click()
  await expect(again.getByRole('button', { name: '멈추기', exact: true })).toHaveCount(0)
  await again.getByRole('button', { name: '실행 취소' }).click()
  await expect.poll(() => saved(s.page, today)).not.toContain('첫째 글')
  await expect(again.getByRole('button', { name: '실행 취소' })).toHaveCount(0)
  expect(await touched(s.app)).toEqual([])
})

test('표는 Markdown 표로, 그림은 첨부로, 고른 차례로 새 기록에 붙인다', async ({ start }) => {
  const s = await start()
  const panel = await turnOn(s)
  await fill(s, s.page, [{ text: '담당 900101-1234567' }, { text: '품목\t수량\n패널\t3' }, { text: '회의 요약' }])
  await choose(panel, '회의 요약')
  await panel.getByRole('option', { name: /품목/ }).click({ modifiers: ['ControlOrMeta'] })
  await panel.getByRole('option', { name: /담당/ }).click({ modifiers: ['ControlOrMeta'] })
  await panel.keyboard.press('Control+n')
  await expect(panel.getByRole('dialog', { name: '어느 기록에 붙일까요?' })).toContainText('표는 표로 붙습니다.')
  await panel.getByRole('option', { name: '새 기록' }).click().catch(() => {})
  await expect.poll(() => panel.isClosed()).toBe(true)
  const made = await s.page.evaluate(() => window.snotion.entries.titles().then((all) => all.find((e) => e.title === '회의 요약')!.id))
  const content = await saved(s.page, made)
  expect(content).toMatch(/^회의 요약\n\n\| 품목\s*\| 수량\s*\|/)
  // 가린 번호는 가린 채로 간다
  expect(content).toContain('담당 900101-XXXXXXX')
  expect(content).not.toContain('1234567')
})

for (const mode of ['rich', 'source'] as const) {
  test(`편집 중인 기록에 붙여도 적고 있던 글이 남는다 (${mode})`, async ({ start }) => {
    const s = await start()
    await s.page.evaluate(() => window.snotion.settings.setMany({ startup_entry_behavior: 'none' }))
    const first = await turnOn(s)
    await fill(s, s.page, [{ text: '붙인 글' }])
    await first.evaluate(() => void window.snotion.clips.close()).catch(() => {})
    const id = await make(s.page, '처음 글', '작성 중')
    await openEntry(s, id, '작성 중')
    if (mode === 'source') await command(s, 'source_mode')
    const body = s.page.locator(mode === 'source' ? '[data-body] .cm-content' : '[data-body] .prose').first()
    await body.click()
    await s.page.keyboard.press(process.platform === 'darwin' ? 'Meta+ArrowDown' : 'Control+End')
    // 저장되기 전에 바로 보낸다
    await s.page.keyboard.type(' 방금 친 글')
    expect(await saved(s.page, id)).not.toContain('방금 친 글')
    const panel = await openPanel(s)
    await sendTo(panel, '작성 중')
    await expect.poll(() => saved(s.page, id)).toContain('붙인 글')
    expect(await saved(s.page, id)).toContain('처음 글 방금 친 글')
    await expect(body).toContainText('붙인 글')
    await expect(body).toContainText('처음 글 방금 친 글')
    // 붙인 뒤에 이어 쓰고 저장해도 붙인 글이 지워지지 않는다
    await body.click()
    await s.page.keyboard.press(process.platform === 'darwin' ? 'Meta+ArrowDown' : 'Control+End')
    await s.page.keyboard.type(' 이어 쓴 글')
    await expect.poll(() => saved(s.page, id)).toContain('이어 쓴 글')
    const end = await saved(s.page, id)
    for (const part of ['처음 글 방금 친 글', '붙인 글', '이어 쓴 글']) expect(end.split(part).length).toBe(2)
    // 그 뒤에 고쳤으니 되돌리지 않는다
    const again = await openPanel(s)
    await again.getByRole('button', { name: '실행 취소' }).click()
    await expect(again.getByText('되돌리지 않았습니다')).toBeVisible()
    expect(await saved(s.page, id)).toBe(end)
  })
}

test('한글을 조합하는 중에 붙여도 조합하던 글이 남는다', async ({ start }) => {
  const s = await start()
  const first = await turnOn(s)
  await fill(s, s.page, [{ text: '붙인 글' }])
  await first.evaluate(() => void window.snotion.clips.close()).catch(() => {})
  const id = await make(s.page, '처음\n', '조합 중')
  await openEntry(s, id, '조합 중')
  const body = s.page.locator('[data-body] .prose').first()
  await body.click()
  await s.page.keyboard.press(process.platform === 'darwin' ? 'Meta+ArrowDown' : 'Control+End')
  const ime = await s.page.context().newCDPSession(s.page)
  await ime.send('Input.imeSetComposition', { text: '한', selectionStart: 1, selectionEnd: 1 })
  const panel = await openPanel(s)
  await sendTo(panel, '조합 중')
  await expect.poll(() => saved(s.page, id)).toContain('붙인 글')
  await ime.send('Input.insertText', { text: '한' })
  await s.page.waitForTimeout(1500)
  // 조합하던 글자는 한 번만 남고, 붙인 글도 남는다
  const end = await saved(s.page, id)
  expect(end).toContain('처음한')
  expect(end).toContain('붙인 글')
  expect(end.split('한').length).toBe(2)
  await expect(body).toContainText('붙인 글')
  await shot(s.page, 'send-3-ime')
})

test('잠긴 일지와 잠긴 기록에는 넣지 않고 까닭을 알린다', async ({ start }) => {
  const s = await start()
  const panel = await turnOn(s)
  await fill(s, s.page, [{ text: '못 넣는 글' }])
  const id = await make(s.page, '그대로', '잠근 기록')
  const today = await s.page.evaluate(async (other) => {
    const d = new Date()
    const two = (n: number): string => String(n).padStart(2, '0')
    const e = (await window.snotion.entries.journal(`${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`, true))!
    for (const target of [e.id, other]) await window.snotion.entries.update(target, { isLocked: true })
    return { id: e.id, content: e.content }
  }, id)
  await choose(panel, '못 넣는 글')
  await panel.keyboard.press('Control+n')
  const sheet = panel.getByRole('dialog', { name: '어느 기록에 붙일까요?' })
  await panel.keyboard.press('Enter')
  await expect(sheet.getByRole('alert')).toContainText('오늘 일지가 잠겨 있습니다')
  await sheet.getByRole('combobox').fill('없는 제목')
  // 다른 것을 찾기 시작하면 앞 까닭은 지운다
  await expect(sheet.getByRole('alert')).toHaveCount(0)
  await expect(sheet.getByText('찾는 기록이 없습니다.')).toBeVisible()
  await panel.keyboard.press('Enter')
  await settle(panel)
  expect(panel.isClosed()).toBe(false)
  await sheet.getByRole('combobox').fill('잠근')
  await expect(sheet.getByRole('option', { name: '잠근 기록' })).toHaveAttribute('data-locked', 'true')
  await panel.keyboard.press('Enter')
  await expect(sheet.getByRole('alert')).toContainText('‘잠근 기록’ 기록이 잠겨 있습니다')
  await shot(panel, 'send-4-locked')
  await panel.keyboard.press('Escape')
  await panel.keyboard.press('Control+t')
  await panel.keyboard.press('Enter')
  await expect(panel.getByRole('alert')).toContainText('오늘 일지가 잠겨 있습니다')
  expect(await saved(s.page, id)).toBe('그대로')
  expect(await saved(s.page, today.id)).toBe(today.content)
})

test('할 일로: 첫 줄이 골라져 있고 읽은 날짜가 바뀐다. 표와 그림과 여러 개는 못 한다', async ({ start }) => {
  const s = await start()
  const panel = await turnOn(s)
  await fill(s, s.page, [{ text: '가\t나\n다\t라' }, { text: '견적서 확인\n둘째 줄' }])
  await choose(panel, '견적서 확인')
  await panel.keyboard.press('Control+t')
  const sheet = panel.getByRole('dialog', { name: '할 일 만들기' })
  const input = sheet.getByRole('textbox', { name: '할 일' })
  await expect(input).toHaveValue('견적서 확인')
  expect(await input.evaluate((e) => (e as HTMLInputElement).selectionEnd)).toBe('견적서 확인'.length)
  await expect(sheet.locator('[data-due]')).toHaveText('오늘까지')
  await input.fill('견적서 확인 1월 1일까지')
  await expect(sheet.locator('[data-due]')).toContainText('1월 1일')
  await shot(panel, 'send-5-task')
  await closing(panel, 'Enter')
  await pill(s.app, /할 일로 적었습니다/)
  const tasks = await s.page.evaluate(() => window.snotion.entries.titles().then((all) => Promise.all(all.map((e) => window.snotion.entries.get(e.id).then((x) => x!.content)))))
  expect(tasks.join('\n')).toMatch(/- \[ \] 견적서 확인 >\d{4}-01-01/)
  const again = await openPanel(s)
  await choose(again, '가')
  await expect(again.getByRole('button', { name: '할 일로' })).toHaveAttribute('aria-disabled', 'true')
  await again.keyboard.press('Control+t')
  await expect(again.getByRole('dialog', { name: '할 일 만들기' })).toHaveCount(0)
  await again.getByRole('option', { name: /견적서 확인/ }).click({ modifiers: ['ControlOrMeta'] })
  await expect(again.getByRole('button', { name: '할 일로' })).toHaveAttribute('aria-disabled', 'true')
  await expect(again.getByRole('button', { name: '기록으로' })).not.toHaveAttribute('aria-disabled', 'true')
})

test('스니펫으로 저장하면 찾을 때 끝에 나오고, 있는 줄임말은 덮지 않는다', async ({ start }) => {
  const s = await start()
  const panel = await turnOn(s)
  await fill(s, s.page, [{ text: '안녕하세요, 총무팀입니다' }])
  await choose(panel, '총무팀')
  const save = async (word: string): Promise<void> => {
    await panel.getByRole('button', { name: '더 보기' }).click()
    await panel.getByRole('menuitem', { name: '스니펫으로 저장…' }).click()
    await panel.getByRole('textbox', { name: '줄임말' }).fill(word)
    await panel.keyboard.press('Enter')
  }
  await save('인사')
  await expect(panel.getByText('스니펫으로 저장했습니다.')).toBeVisible()
  await save('인사')
  await expect(panel.getByRole('alert')).toContainText('같은 줄임말')
  await panel.keyboard.press('Escape')
  await expect(panel.getByRole('option')).toHaveCount(1)
  await panel.getByRole('combobox').fill('총무')
  await expect(panel.getByRole('group', { name: '스니펫' }).getByRole('option')).toContainText('인사')
  await panel.getByRole('group', { name: '스니펫' }).getByRole('option').click()
  await expect(panel.getByRole('button', { name: '고정' })).toHaveAttribute('aria-disabled', 'true')
  await shot(panel, 'send-6-snippet')
  await panel.keyboard.press('Delete')
  await settle(panel)
  expect(await s.page.evaluate(() => window.snotion.snippets.all().then((a) => a['인사']))).toBe('안녕하세요, 총무팀입니다')
})

test('글이 길어도 스니펫으로 저장 칸이 카드 안에 있다', async ({ start }) => {
  const s = await start()
  const panel = await turnOn(s)
  await fill(s, s.page, [{ text: '안녕하세요, 총무팀입니다. '.repeat(8) }])
  await choose(panel, '총무팀')
  await panel.getByRole('button', { name: '더 보기' }).click()
  await panel.getByRole('menuitem', { name: '스니펫으로 저장…' }).click()
  const word = panel.getByRole('textbox', { name: '줄임말' })
  await expect(word).toBeVisible()
  const sheet = panel.getByRole('dialog').filter({ has: word }).last()
  const [box, field] = [(await sheet.boundingBox())!, (await word.boundingBox())!]
  expect(field.x + field.width).toBeLessThanOrEqual(box.x + box.width)
  expect(await sheet.evaluate((el) => [...el.querySelectorAll('*')].filter((n) => n.scrollWidth > n.clientWidth + 1 && getComputedStyle(n).overflowX === 'auto').length)).toBe(0)
  await shot(panel, 'send-6-snippet-long')
})

test('읽지 못하면 멈추고 알리며, 잡지 못한 단축키는 정하는 화면으로 보낸다', async ({ start }) => {
  const s = await start()
  await s.app.evaluate(() => { (globalThis as unknown as Held).__snotionOs.busy.push('Control+Alt+B', 'Command+Alt+B') })
  const panel = await turnOn(s)
  await expect(panel.locator('[data-band]')).toContainText('이미 쓰는 단축키')
  await expect(panel.getByRole('button', { name: '단축키 정하기' })).toBeVisible()
  await shot(panel, 'send-7-hotkey')
  await s.app.evaluate(() => {
    (globalThis as unknown as Held).__snotionClips.clipboard.formats = async () => { throw new Error('denied') }
  })
  for (const text of ['하나', '둘']) {
    await copy(s.app, { text })
    await settle(panel)
  }
  await expect.poll(() => state(s.page).then((x) => x.blocked)).toBe(true)
  await expect(panel.locator('[data-band]')).toContainText('macOS가 읽지 못하게 했습니다')
  await expect(panel.getByRole('button', { name: '시스템 설정 열기' })).toBeVisible()
  await expect(panel.getByText('멈춤', { exact: true })).toBeVisible()
  await shot(panel, 'send-8-blocked')
  await panel.getByRole('button', { name: '다시 모으기' }).click()
  await expect.poll(() => state(s.page).then((x) => x.blocked)).toBe(false)
  await panel.getByRole('button', { name: '단축키 정하기' }).click().catch(() => {})
  await expect.poll(() => panel.isClosed()).toBe(true)
  await expect(s.page.getByRole('heading', { name: '도구', exact: true })).toBeVisible()
})
