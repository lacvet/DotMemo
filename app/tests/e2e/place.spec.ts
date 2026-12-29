/** 보던 자리에서 다시 열기 */
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import type { SNotionBridge } from '../../src/shared/api'
import { showTitle } from '../../src/shared/day-title'
import { addDays, localDate } from '../../src/shared/text'
import { launchApp } from './launch'

declare const window: Window & { snotion: SNotionBridge }
const today = localDate()
let dir: string
let app: ElectronApplication
let page: Page
let errors: string[]
const start = async (): Promise<void> => {
  ;({ app, page, errors } = await launchApp(dir))
  page.setDefaultTimeout(5000)
  await page.getByRole('navigation', { name: '사이드바' }).waitFor()
}
test.beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'snotion-place-'))
  await start()
})
test.afterEach(async () => {
  expect(errors).toEqual([])
  await app.close()
  rmSync(dir, { recursive: true, force: true })
})
const again = async (): Promise<void> => {
  expect(errors).toEqual([])
  await app.close()
  await start()
}
const add = (title: string, content: string, entryDate = addDays(today, -3)): Promise<string> => page.evaluate((d) => window.snotion.entries.create(d).then((e) => e.id), { title, content, entryDate })
const read = (id: string): Promise<unknown> => page.evaluate((x) => window.snotion.entries.get(x).then((e) => [e?.content, e?.updatedAt]), id)
const saved = (): Promise<unknown[]> => page.evaluate(() => window.snotion.settings.all().then((s) => JSON.parse(s['v5_places'] || '[]') as unknown[]))
const nav = (label: string): Promise<void> => page.getByRole('navigation', { name: '사이드바' }).getByRole('button', { name: new RegExp(`^${label}( \\d+)?$`) }).first().click()
/** tab이면 새 탭을 만들어 그 탭으로 간다. 날짜뿐인 제목은 목록과 탭에 다르게(label) 보인다 */
const open = async (title: string, tab = false, label = title): Promise<void> => {
  await page.keyboard.press('ControlOrMeta+O')
  await page.getByRole('dialog').getByRole('combobox').fill(title)
  await expect(page.getByRole('option').first()).toContainText(label)
  await page.keyboard.press(tab ? 'ControlOrMeta+Enter' : 'Enter')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  if (tab) await page.getByRole('tab', { name: label }).last().click()
  await shown(title)
}
/** 지금 탭을 닫는다 */
const closeTab = (): Promise<void> => page.keyboard.press('ControlOrMeta+w')
const shown = (title: string): Promise<void> => expect(page.getByRole('textbox', { name: '제목' })).toHaveValue(title)
/** 스크롤 상자의 높이와, 맨 위에 걸친 글 */
const view = (): Promise<{ top: number; text: string }> => page.locator('[data-body]').evaluate((el) => {
  let box = el.parentElement!
  while (!/auto|scroll/.test(getComputedStyle(box).overflowY)) box = box.parentElement!
  const y = box.getBoundingClientRect().top + 2
  const list = [...el.querySelectorAll<HTMLElement>('.prose h2, .prose p, .cm-line')].filter((x) => x.textContent.trim())
  return { top: Math.round(box.scrollTop), text: (list.find((x) => x.getBoundingClientRect().bottom > y)?.textContent ?? '').trim().slice(0, 30) }
})
/** 글이 화면 맨 위에 오게 스크롤한다 */
const scrollTo = async (text: string): Promise<void> => {
  await page.locator('.prose, .cm-content').first().waitFor()
  await page.locator('[data-body]').evaluate((el, t) => {
    let box = el.parentElement!
    while (!/auto|scroll/.test(getComputedStyle(box).overflowY)) box = box.parentElement!
    const to = [...el.querySelectorAll<HTMLElement>('.prose h2, .prose p, .cm-line')].findLast((x) => x.textContent.trim().startsWith(t))!
    box.scrollTop += to.getBoundingClientRect().top - box.getBoundingClientRect().top
  }, text)
  await expect.poll(() => view().then((v) => v.text)).toContain(text)
}
const body = Array.from({ length: 60 }, (_, i) => `## ${i + 1}절 제목\n\n${i + 1}절에 적은 내용이다. ${'창 폭에 따라 줄이 바뀌는 긴 글이다. '.repeat(12)}\n\n- ${i + 1}절 첫째\n- ${i + 1}절 둘째\n  - ${i + 1}절 하위\n`).join('\n')

test('탭을 닫았다 열어도, 새 탭으로 열어도, 앱을 다시 켜도 보던 줄에서 연다', async () => {
  const id = await add('긴 기록', body)
  await add('다른 기록', '짧다')
  const before = await read(id)
  await page.evaluate(() => window.snotion.settings.set('startup_entry_behavior', 'last_modified'))
  await nav('오늘')
  await open('긴 기록', true)
  await scrollTo('30절 제목')
  await closeTab()
  await expect(page.getByRole('tab', { name: '긴 기록' })).toHaveCount(0)
  await expect.poll(async () => (await saved()).length).toBe(1)

  await open('긴 기록', true)
  await expect.poll(view).toMatchObject({ text: '30절 제목' })
  // 목록의 항목도 한 줄로 본다
  await scrollTo('41절 하위')
  await open('다른 기록')
  await open('긴 기록', true)
  await expect.poll(view).toMatchObject({ text: '41절 하위' })

  // 같은 기록을 연 두 탭을 오갈 때, 처음 여는 탭은 방금 떠난 자리에서 연다
  await scrollTo('12절 제목')
  await open('긴 기록', true)
  await expect.poll(view).toMatchObject({ text: '12절 제목' })

  // 떠나지 않고 앱을 꺼도 남는다. 폭과 글자 크기가 달라져도 같은 줄이다
  await scrollTo('52절 제목')
  await page.evaluate(() => window.snotion.settings.setMany({ v5_content_width: 'wide', editor_font_size: '19' }))
  await expect.poll(() => page.locator('.prose').evaluate((el) => getComputedStyle(el).fontSize)).toBe('19px')
  await scrollTo('52절 제목')
  await again()
  await shown('긴 기록')
  await expect.poll(view).toMatchObject({ text: '52절 제목' })
  await page.evaluate(() => window.snotion.settings.setMany({ v5_content_width: 'normal', editor_font_size: '12' }))
  // 바뀐 크기로 한 번 그려져야 브라우저가 보던 줄을 지킨다
  await expect.poll(() => page.locator('.prose').evaluate((el) => getComputedStyle(el).fontSize)).toBe('12px')
  await expect.poll(view).toMatchObject({ text: '52절 제목' })
  await again()
  await shown('긴 기록')
  await expect.poll(view).toMatchObject({ text: '52절 제목' })
  // 보기만 했으므로 본문과 고친 때가 그대로이고, 남긴 값에는 글이 없다
  expect(await read(id)).toEqual(before)
  expect(JSON.stringify(await saved())).not.toMatch(/[가-힣]/)
})

test('찾은 자리로 가는 것이 먼저이고, 오늘 일지와 짧은 기록과 맨 위에서 떠난 기록은 처음부터 연다', async () => {
  await add('긴 기록', `${body}\n\n- [ ] 견적 받기 >${today}\n\n파란고래 이야기`)
  await add('짧은 기록', '한 줄')
  const journal = await page.evaluate(([d, c]) => window.snotion.entries.journal(d!, true).then((e) => window.snotion.entries.update(e!.id, { content: c }).then((x) => x.title)), [today, body])
  const day = showTitle(journal)
  await open('긴 기록', true)
  await scrollTo('20절 제목')
  await nav('할 일')
  await expect.poll(async () => (await saved()).length).toBe(1)
  await page.locator('[data-task]').first().getByRole('button', { name: '견적 받기', exact: true }).click()
  await expect(page.locator('.prose li', { hasText: '견적 받기' })).toBeInViewport()
  await page.waitForTimeout(300)
  await expect(page.locator('.prose li', { hasText: '견적 받기' })).toBeInViewport()
  await page.keyboard.press('ControlOrMeta+Shift+f')
  await page.getByRole('dialog').getByRole('combobox').fill('파란고래')
  await expect(page.getByRole('option')).toHaveCount(1)
  await page.keyboard.press('ControlOrMeta+Enter')
  await expect(page.locator('.foundNow')).toHaveText('파란고래')
  await expect(page.locator('.foundNow')).toBeInViewport()
  await page.keyboard.press('Escape')

  await open(journal, true, day)
  await scrollTo('20절 제목')
  await open('짧은 기록', true)
  await page.getByRole('tab', { name: day }).click()
  await closeTab()
  await open(journal, true, day)
  await page.waitForTimeout(300)
  expect((await view()).top).toBe(0)

  // 맨 위로 올리고 떠나면 값이 지워지고 다음에도 맨 위다
  const rows = (await saved()).length
  await open('긴 기록', true)
  await page.locator('[data-body]').hover()
  await page.mouse.wheel(0, -90_000)
  await expect.poll(() => view().then((v) => v.top)).toBe(0)
  await closeTab()
  await expect.poll(async () => (await saved()).length).toBe(rows - 1)
})

test('다른 곳에서 고친 기록은 같은 줄을 찾고, 그 줄이 없어졌으면 맨 위에서 연다', async () => {
  const id = await add('긴 기록', body)
  const change = (content: string): Promise<unknown> => page.evaluate(([x, c]) => window.snotion.entries.update(x!, { content: c }), [id, content])
  const leave = async (at: string): Promise<void> => {
    await scrollTo(at)
    await closeTab()
    await expect.poll(async () => (await saved()).length).toBe(1)
  }
  await open('긴 기록', true)
  await leave('30절 제목')
  await change(`${'위에 더한 줄\n\n'.repeat(40)}${body}`)
  await open('긴 기록', true)
  await expect.poll(view).toMatchObject({ text: '30절 제목' })
  await leave('30절 제목')
  await change(body.replace('## 30절 제목', '## 바뀐 제목'))
  await open('긴 기록', true)
  await page.waitForTimeout(300)
  expect((await view()).top).toBe(0)
})

test('같은 탭으로 돌아오면 그 탭에서 보던 높이로 가고, 원문 편집과 블록 편집이 자리를 함께 쓴다', async () => {
  await add('긴 기록', body)
  await add('다른 기록', '짧다')
  await open('긴 기록')
  await scrollTo('20절 제목')
  const { top } = await view()
  await open('다른 기록')
  await page.keyboard.press('ControlOrMeta+[')
  await shown('긴 기록')
  await expect.poll(() => view().then((v) => Math.abs(v.top - top))).toBeLessThan(3)
  // 원문 편집에서 보던 줄을 블록 편집에서 연다
  await page.keyboard.press('ControlOrMeta+Alt+e')
  await page.locator('.cm-content').waitFor()
  await page.waitForTimeout(300)
  const from = (await view()).top
  await page.locator('[data-body]').hover()
  await page.mouse.wheel(0, 1500)
  await expect.poll(() => view().then((v) => v.top)).toBeGreaterThan(from + 1000)
  const line = (await view()).text.replace(/^[#\s-]+/, '')
  const before = JSON.stringify(await saved())
  await open('다른 기록')
  await expect.poll(async () => JSON.stringify(await saved())).not.toBe(before)
  await page.keyboard.press('ControlOrMeta+Alt+e')
  await open('긴 기록', true)
  await page.locator('.prose').waitFor()
  await expect.poll(() => view().then((v) => v.text)).toContain(line)
  // 블록 편집에서 보던 줄을 원문 편집에서 연다
  await scrollTo('45절 둘째')
  await closeTab()
  await page.keyboard.press('ControlOrMeta+Alt+e')
  await open('긴 기록', true)
  await page.locator('.cm-content').waitFor()
  await expect.poll(() => view().then((v) => v.text)).toContain('45절 둘째')
})

test('위쪽 그림이 늦게 떠도, 접힌 토글이 있어도 보던 줄에서 연다', async () => {
  const id = await add('그림 기록', '')
  const file = await page.evaluate(async (x) => {
    const c = Object.assign(document.createElement('canvas'), { width: 900, height: 700 })
    c.getContext('2d')!.fillRect(0, 0, 900, 700)
    const png = await new Promise<Blob>((done) => c.toBlob((b) => done(b!)))
    return window.snotion.attachments.addBytes(x, new Uint8Array(await png.arrayBuffer()), '그림.png', 'image/png').then((a) => `![그림](${a.ref})`)
  }, id)
  const text = Array.from({ length: 24 }, (_, i) => `${file}\n\n## ${i + 1}절 제목\n\n<details>\n<summary>${i + 1}절 토글</summary>\n\n숨은 글 ${i + 1}\n\n</details>\n\n${i + 1}절 글이다.\n`).join('\n')
  await page.evaluate(([x, c]) => window.snotion.entries.update(x!, { content: c }), [id, text])
  await page.evaluate(() => window.snotion.settings.set('startup_entry_behavior', 'last_modified'))
  await open('그림 기록')
  await scrollTo('18절 제목')
  await page.waitForTimeout(500)
  await scrollTo('18절 제목')
  await again()
  await shown('그림 기록')
  await expect.poll(view).toMatchObject({ text: '18절 제목' })
  await page.waitForTimeout(1800)
  expect(await view()).toMatchObject({ text: '18절 제목' })
  // 사용자가 움직이면 되돌리지 않는다
  await again()
  await shown('그림 기록')
  await page.locator('[data-body]').hover()
  await page.mouse.wheel(0, -90_000)
  await page.waitForTimeout(400)
  expect((await view()).top).toBeLessThan(3000)
})
