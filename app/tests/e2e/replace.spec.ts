/** 여러 기록에서 바꾸기. SHOTS 폴더를 주면 화면을 저장한다 */
import { createHash } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { type ElectronApplication, expect, type Locator, type Page, test as base } from '@playwright/test'
import type { SNotionBridge } from '../../src/shared/api'
import type { EntryCreate, EntryPatch } from '../../src/shared/types'
import { addDays, localDate } from '../../src/shared/text'
import { launchApp } from './launch'

declare const window: Window & { snotion: SNotionBridge }
const today = localDate()
interface Kit {
  app: ElectronApplication
  page: Page
  dialog: Locator
  add: (d: EntryCreate, patch?: EntryPatch) => Promise<string>
  body: (id: string) => Promise<string | undefined>
  shot: (name: string) => Promise<void>
}
const test = base.extend<{ kit: Kit }>({
  // biome-ignore lint/correctness/noEmptyPattern: Playwright 고정물의 형식
  kit: async ({}, use) => {
    const dir = mkdtempSync(join(tmpdir(), 'snotion-replace-'))
    const { app, page, errors } = await launchApp(dir)
    await page.getByRole('navigation', { name: '사이드바' }).waitFor()
    await use({
      app, page,
      dialog: page.getByRole('dialog', { name: '여러 기록에서 바꾸기' }),
      add: (d, patch) => page.evaluate(async ([x, p]) => {
        const e = await window.snotion.entries.create(x)
        if (p) await window.snotion.entries.update(e.id, p)
        return e.id
      }, [d, patch] as const),
      body: (id) => page.evaluate((x) => window.snotion.entries.get(x).then((e) => e?.content), id),
      shot: async (name) => { if (process.env['SHOTS']) { await page.waitForTimeout(300); await page.screenshot({ path: join(process.env['SHOTS'], `${name}.png`) }) } }
    })
    await app.close()
    rmSync(dir, { recursive: true, force: true })
    expect(errors).toEqual([])
  }
})
test.use({ actionTimeout: 5000 })
const byPalette = async (page: Page): Promise<void> => {
  await page.keyboard.press('ControlOrMeta+Shift+p')
  await page.keyboard.type('여러 기록에서')
  await page.keyboard.press('Enter')
  // 창이 열리기 전에 친 글자는 사라진다
  await expect(page.getByRole('textbox', { name: '찾을 말' })).toBeFocused()
}

test('미리 보고 일부를 빼고 바꾼 뒤 되돌린다', async ({ kit: { page, dialog, add, body, shot } }) => {
  const project = await page.evaluate(() => window.snotion.projects.create({ name: '패널 개발' }).then((p) => p.id))
  const a = await add({ title: '주간 회의', content: '# 주간 회의\r\n\r\n- 설계팀과 일정 확인\r\n- ![설계팀](설계팀/도면.png)\r\n', entryDate: today, projectId: project })
  const b = await add({ title: '설계팀 연락처', content: '설계팀 내선 1234, 설계팀장 내선 1235', entryDate: addDays(today, -1) })
  const c = await add({ title: '지난 분기 정리', content: '설계팀 검토 완료', entryDate: addDays(today, -40) }, { isArchived: true })
  const lock = await add({ title: '계약서', content: '설계팀 확인' }, { isLocked: true })
  const gone = await add({ title: '버린 메모', content: '설계팀' })
  // 문단 링크의 id는 문단의 글에서 나온다
  const ref = (team: string): string => `((${createHash('sha256').update(`- ${team}과 일정 확인\n- ![${team}](설계팀/도면.png)`).digest('hex').slice(0, 6)}))`
  const link = await add({ title: '링크', content: `${ref('설계팀')} 참고` })
  await page.evaluate((id) => window.snotion.entries.remove([id]), gone)

  await byPalette(page)
  await expect(dialog).toContainText('찾을 말을 입력하면')
  await shot('light-empty')
  await page.keyboard.type('설계팀')
  await expect(dialog).toContainText('기록 3개에서 5곳을 찾았습니다.')
  await expect(dialog).toContainText('바꿀 말이 비어 있습니다. 찾은 글자를 지웁니다.')
  await expect(dialog).toContainText('잠근 기록 1개와 휴지통의 기록 1개는 뺍니다. 주소와 기록 링크 1곳은 그대로 둡니다.')
  await expect(dialog.getByRole('button', { name: '5곳 지우기' })).toBeEnabled()
  await shot('light-delete')
  // Enter는 다음 칸으로 가고 아직 바꾸지 않는다
  await page.keyboard.press('Enter')
  await page.keyboard.type('개발팀')
  await expect(dialog.getByRole('group', { name: '설계팀 연락처' }).locator('del')).toHaveText(['설계팀', '설계팀'])
  await expect(dialog.getByRole('group', { name: '설계팀 연락처' }).locator('ins')).toHaveText(['개발팀', '개발팀'])
  await expect(dialog.getByRole('group', { name: '지난 분기 정리' })).toContainText('보관됨')
  await dialog.getByRole('checkbox', { name: /설계팀 연락처/ }).uncheck()
  await expect(dialog).toContainText('2개를 골랐습니다.')
  await shot('light')
  await dialog.getByRole('textbox', { name: '바꿀 말' }).focus()
  await expect(dialog.getByRole('button', { name: '3곳 바꾸기' })).toBeEnabled()
  await page.keyboard.press('Enter')
  await expect(dialog).toBeHidden()
  await expect(page.getByText('기록 2개에서 3곳을 바꿨습니다. 기록 1개의 링크도 고쳤습니다.')).toBeVisible()
  expect(await body(link)).toBe(`${ref('개발팀')} 참고`)
  expect(await body(a)).toBe('# 주간 회의\r\n\r\n- 개발팀과 일정 확인\r\n- ![개발팀](설계팀/도면.png)\r\n')
  expect(await body(b)).toBe('설계팀 내선 1234, 설계팀장 내선 1235')
  expect(await body(c)).toBe('개발팀 검토 완료')
  expect([await body(lock), await body(gone)]).toEqual(['설계팀 확인', '설계팀'])
  expect(await page.evaluate((id) => window.snotion.snapshots.list(id).then((l) => l.map((x) => x.content)), c)).toEqual(['설계팀 검토 완료'])

  await page.evaluate((id) => window.snotion.entries.update(id, { content: '개발팀 검토 완료, 추가' }), c)
  await page.getByRole('button', { name: '실행 취소' }).click()
  await expect(page.getByText('그 뒤에 고친 기록은 그대로 두었습니다: 지난 분기 정리')).toBeVisible()
  expect(await body(a)).toContain('- 설계팀과 일정 확인\r\n')
  expect(await body(c)).toBe('개발팀 검토 완료, 추가')
  expect(await body(link)).toBe(`${ref('설계팀')} 참고`)
})

test('편집 중인 글도 바꾸고, 검색어와 제목, 링크를 이어받는다', async ({ kit: { page, dialog, add, body, shot } }) => {
  const a = await add({ title: '알파 과제', content: '첫 줄', entryDate: today })
  const link = await add({ title: '회의', content: '[[알파 과제]] 참고', entryDate: addDays(today, -1) })
  await page.evaluate(() => window.snotion.settings.set('theme', 'Dark'))
  await page.keyboard.press('ControlOrMeta+o')
  await page.keyboard.type('알파 과제')
  await page.keyboard.press('Enter')
  await page.locator('[data-body] [contenteditable="true"]').click()
  await page.keyboard.press('ControlOrMeta+ArrowDown')
  await page.keyboard.type(' 알파 추가')
  // 저장을 기다리지 않고 바로 찾는다
  await page.keyboard.press('ControlOrMeta+Shift+f')
  await page.keyboard.type('태그:없음 알파')
  await page.getByRole('button', { name: '바꾸기', exact: true }).click()
  await expect(dialog.getByRole('textbox', { name: '찾을 말' })).toHaveValue('알파')
  await expect(dialog).toContainText('기록 1개에서 1곳을 찾았습니다.')
  await dialog.getByRole('checkbox', { name: '제목도 바꾸기' }).check()
  await dialog.getByRole('textbox', { name: '바꿀 말' }).fill('베타')
  await expect(dialog).toContainText('기록 1개에서 2곳을 찾았습니다.')
  await expect(dialog.getByRole('group', { name: '알파 과제' }).locator('ins')).toHaveText(['베타', '베타'])
  await shot('dark')
  await dialog.getByRole('button', { name: '2곳 바꾸기' }).click()
  await expect(page.getByText('기록 1개에서 2곳을 바꿨습니다. 기록 1개의 링크도 고쳤습니다.')).toBeVisible()
  await expect(page.getByLabel('제목', { exact: true })).toHaveValue('베타 과제')
  await expect(page.locator('[data-body]')).toContainText('첫 줄 베타 추가')
  expect(await body(link)).toBe('[[베타 과제]] 참고')
  await shot('dark-toast')
  // 편집기는 바뀐 본문에 이어서 쓴다
  await page.getByRole('button', { name: '실행 취소' }).click()
  await expect(page.getByLabel('제목', { exact: true })).toHaveValue('알파 과제')
  await expect(page.locator('[data-body]')).toContainText('첫 줄 알파 추가')
  expect(await body(a)).toMatch(/^첫 줄 알파 추가\n?$/)
  expect(await body(link)).toBe('[[알파 과제]] 참고')
})

test('결과가 많으면 나누어 보여 주고, 좁은 창과 키보드로도 쓴다', async ({ kit: { app, page, dialog, shot } }) => {
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.setBounds({ width: 720, height: 640 }))
  await page.evaluate(async () => {
    await window.snotion.settings.set('theme', 'Dark')
    for (let i = 0; i < 60; i++) await window.snotion.entries.create({ title: `점검 ${i}`, content: `라인 점검 결과를 정리한다.\n${'점검 '.repeat(i % 7)}`, entryDate: '2026-03-02' })
  })
  await byPalette(page)
  await page.keyboard.type('점검')
  await expect(dialog).toContainText(/기록 60개에서 [\d,]+곳을 찾았습니다/)
  await expect(dialog.getByRole('group')).toHaveCount(50)
  await shot('dark-narrow')
  await dialog.getByRole('button', { name: '더 보기' }).scrollIntoViewIfNeeded()
  await shot('dark-rest')
  await dialog.getByRole('checkbox', { name: /아직 보이지 않는 기록 10개/ }).uncheck()
  await expect(dialog).toContainText('50개를 골랐습니다.')
  await dialog.getByRole('button', { name: '더 보기' }).click()
  await expect(dialog.getByRole('group')).toHaveCount(60)
  await dialog.getByRole('checkbox', { name: /60개에서/ }).check()
  await dialog.getByRole('checkbox', { name: /60개에서/ }).uncheck()
  await expect(dialog.getByRole('button', { name: '지우기' })).toBeDisabled()
  await dialog.getByRole('checkbox', { name: /60개에서/ }).focus()
  await page.keyboard.press('Space')
  await expect(dialog.getByRole('button', { name: /\d+곳 지우기/ })).toBeEnabled()
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  expect(await page.evaluate(() => window.snotion.entries.list({ text: '라인 점검' }).then((l) => l.length))).toBe(60)
})
