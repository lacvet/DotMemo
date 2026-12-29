import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { type ElectronApplication, expect, type Locator, type Page, test as base } from '@playwright/test'
import { readFileLink } from '../../src/shared/file-link'
import { localDate } from '../../src/shared/text'
import { launchApp, paste } from './launch'
import { cellsOf } from './read-xlsx'

interface Opened {
  app: ElectronApplication
  page: Page
  body: Locator
  /** DB에 저장된 본문 */
  saved: (id: string) => Promise<string>
  open: (id: string) => Promise<void>
  make: (content: string, title?: string) => Promise<string>
  command: (id: string) => Promise<void>
  close: () => Promise<void>
}
/** start를 다시 부르면 같은 데이터 폴더로 앱을 다시 켠다. 끝나면 콘솔 오류가 없었는지 확인한다 */
const test = base.extend<{ start: (settings?: Record<string, string>) => Promise<Opened>; allow: { errors: RegExp[] } }>({
  // biome-ignore lint/correctness/noEmptyPattern: Playwright는 첫 인자가 구조 분해여야 한다
  allow: async ({}, use) => use({ errors: [] }),
  start: async ({ allow }, use) => {
    const dir = mkdtempSync(join(tmpdir(), 'snotion-editor-'))
    const running = new Map<ElectronApplication, string[]>()
    const errors: string[] = []
    await use(async (settings = {}) => {
      const s = await launchApp(dir)
      running.set(s.app, s.errors)
      const { page } = s
      await expect(page.getByRole('tablist', { name: '열린 탭' }).getByRole('tab').first()).toBeVisible()
      await page.evaluate((v) => window.snotion.settings.setMany({ startup_entry_behavior: 'none', ...v }), settings)
      const send = (id: string, arg?: string): Promise<void> =>
        s.app.evaluate(({ BrowserWindow }, c) => BrowserWindow.getAllWindows()[0]!.webContents.send('snotion:event', 'command', c), { id, arg })
      const open = async (id: string): Promise<void> => {
        await send('open_entry', id)
        await expect(page.locator('[data-body] .prose, [data-body] .cm-content').first()).toBeVisible()
      }
      return {
        app: s.app, page, open,
        body: page.locator('[data-body] .prose').first(),
        saved: (id) => page.evaluate((e) => window.snotion.entries.get(e).then((x) => x!.content), id),
        command: (id) => send(id),
        make: async (content, title = '시험 기록') => {
          const id = await page.evaluate(([c, t]) => window.snotion.entries.create({ title: t!, content: c! }).then((e) => e.id), [content, title])
          await open(id)
          await expect(page.getByRole('textbox', { name: '제목', exact: true })).toHaveValue(title)
          return id
        },
        close: async () => {
          errors.push(...s.errors)
          running.delete(s.app)
          await s.app.close()
        }
      }
    })
    for (const [app, e] of running) {
      errors.push(...e)
      await app.close()
    }
    rmSync(dir, { recursive: true, force: true })
    expect(errors.filter((e) => !allow.errors.some((r) => r.test(e)))).toEqual([])
  }
})
const end = async (o: Opened): Promise<void> => {
  await o.body.click()
  await o.page.keyboard.press(process.platform === 'darwin' ? 'Meta+ArrowDown' : 'Control+End')
}

test('입력 → 저장 → 다시 켜서 열기', async ({ start }) => {
  let a = await start()
  const id = await a.make('')
  await a.body.click()
  await a.page.keyboard.type('# 회의록\n- [ ] 보고서 >2026-12-31\n다음 일\n\n**굵게** 쓴 글과 $a^2$')
  await expect.poll(() => a.saved(id)).toBe('# 회의록\n\n- [ ] 보고서 >2026-12-31\n- [ ] 다음 일\n\n**굵게** 쓴 글과 $a^2$')
  await expect(a.body.locator('.katex')).toBeVisible()
  await a.close()
  a = await start()
  await a.open(id)
  await expect(a.body.locator('h1')).toHaveText('회의록')
  await expect(a.body.locator('li')).toHaveCount(2)
  await expect(a.body.locator('strong')).toHaveText('굵게')
  await expect(a.body.locator('.due')).toHaveText('>2026-12-31')
})

test('열기만 하면 저장하지 않고, 한 곳을 고치면 나머지 바이트가 같다', async ({ start }) => {
  const a = await start()
  const dir = resolve(import.meta.dirname, '../../../Docs/rewrite/fixtures')
  for (const f of ['f07-mixed-eol.md', 'f38-html.md', 'f46-markdig-extras.md']) {
    const src = readFileSync(join(dir, f), 'utf8')
    const id = await a.make(src, f)
    await a.body.click()
    await a.page.waitForTimeout(900)
    expect(await a.saved(id)).toBe(src)
    await end(a)
    await a.page.keyboard.type('끝에 덧붙임')
    await expect.poll(() => a.saved(id)).toContain('끝에 덧붙임')
    expect((await a.saved(id)).startsWith(src.trimEnd())).toBe(true)
  }
})

test('/ 메뉴: 초성 검색, 키보드 선택, Esc', async ({ start }) => {
  const a = await start()
  const id = await a.make('')
  await a.body.click()
  await a.page.keyboard.type('/')
  const list = a.page.getByRole('listbox', { name: '블록 넣기' })
  await expect(list.getByRole('option').first()).toHaveAttribute('aria-selected', 'true')
  await a.page.keyboard.type('ㅈㅁ')
  await expect(list.getByRole('option').first()).toContainText('제목 1')
  await a.page.keyboard.press('ArrowDown')
  await a.page.keyboard.press('Enter')
  await a.page.keyboard.type('안건\n/표')
  await expect(list.getByRole('option').first()).toContainText('표')
  await a.page.keyboard.press('Enter')
  await a.page.keyboard.type('이름')
  await expect.poll(() => a.saved(id)).toBe('## 안건\n\n| 이름 |  |  |\n|---|---|---|\n|  |  |  |\n|  |  |  |')
  await end(a)
  await a.page.keyboard.type('/')
  await expect(list).toBeVisible()
  await a.page.keyboard.press('Escape')
  await expect(list).toBeHidden()
  await a.page.keyboard.type(' 그대로')
  await expect.poll(() => a.saved(id)).toContain('/ 그대로')
})

test('체크 상자를 누르면 할 일이 바뀌고 달력에 반영된다', async ({ start }) => {
  const a = await start()
  const id = await a.make('- [ ] 보고서 >2026-12-31\r\n- [ ] 다른 일\r\n')
  await a.body.locator('li input').first().click()
  await expect.poll(() => a.saved(id)).toBe(`- [x] 보고서 ✅ ${localDate()} >2026-12-31\r\n- [ ] 다른 일\r\n`)
  expect(await a.page.evaluate(() => window.snotion.tasks.list({ includeDone: true }).then((t) => t.map((x) => [x.text, x.isDone])))).toEqual([['보고서', true]])
  // 할 일 화면에서 되돌리면 편집기에 반영된다
  await a.page.evaluate(() => window.snotion.tasks.list({ includeDone: true }).then((t) => window.snotion.tasks.toggle(t[0]!.id, false)))
  await expect(a.body.locator('li input').first()).not.toBeChecked()
})

test('이미지 붙여넣기', async ({ start }) => {
  const a = await start()
  const id = await a.make('앞\n')
  await end(a)
  await a.body.evaluate(async (el) => {
    const c = new OffscreenCanvas(320, 180)
    const g = c.getContext('2d')!
    g.fillStyle = 'teal'
    g.fillRect(0, 0, 320, 180)
    const data = new DataTransfer()
    data.items.add(new File([await c.convertToBlob()], 'image.png', { type: 'image/png' }))
    el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }))
  })
  const img = a.body.locator('.image img')
  await expect(img).toBeVisible()
  await expect.poll(() => img.evaluate((e: HTMLImageElement) => e.naturalWidth)).toBe(320)
  await expect.poll(() => a.saved(id)).toMatch(/^앞\n\n!\[paste_\d+_\d+\]\([^)]+\.png\)/)
  expect(await a.page.evaluate((e) => window.snotion.attachments.list(e).then((x) => x.length), id)).toBe(1)
  // 가운데 정렬과 크기 조절은 기존 문법으로 저장된다
  await img.click()
  await a.page.getByRole('toolbar', { name: '이미지' }).getByRole('button', { name: '가운데' }).click()
  await img.hover()
  const grip = (await a.body.locator('.image .grip').boundingBox())!
  await a.page.mouse.move(grip.x + 3, grip.y + 10)
  await a.page.mouse.down()
  await a.page.mouse.move(grip.x - 37, grip.y + 10, { steps: 4 })
  await a.page.mouse.up()
  await expect.poll(() => a.saved(id)).toMatch(/center.*#snotion-width=240|#snotion-width=240.*center/)
})

test('Tab은 들여쓰고, Esc 다음의 Tab은 글에서 나간다', async ({ start }) => {
  const a = await start()
  await a.make('대상', '설계 검토')
  const id = await a.make('- 하나\n- 둘\n')
  const inside = (): Promise<boolean> => a.page.evaluate(() => !!document.activeElement?.closest('.prose'))
  await a.body.getByText('둘').click()
  await a.page.keyboard.press('Escape')
  await a.page.keyboard.press('Shift+Tab')
  expect(await inside()).toBe(false)
  await a.body.getByText('둘').click()
  await a.page.keyboard.press('Escape')
  await a.page.keyboard.press('Tab')
  expect(await inside()).toBe(false)
  expect(await a.saved(id)).toBe('- 하나\n- 둘\n')
  // 다른 키를 누르거나 목록 창을 닫은 Esc 뒤에는 그대로 들여쓴다
  await a.body.getByText('둘').click()
  await a.page.keyboard.press('Escape')
  await a.page.keyboard.press('End')
  await a.page.keyboard.type(' [[설계')
  await expect(a.page.getByRole('listbox')).toBeVisible()
  await a.page.keyboard.press('Escape')
  await expect(a.page.getByRole('listbox')).toBeHidden()
  await a.page.keyboard.press('Tab')
  expect(await inside()).toBe(true)
  await expect.poll(() => a.saved(id)).toMatch(/^- 하나\n {2,4}- 둘 /)
})

test('표 편집: 칸 이동, 행·열 추가, 정렬, 삭제', async ({ start }) => {
  const a = await start()
  const id = await a.make('| 품목 | 수량 |\n|---|---|\n| 볼펜 | 10 |\n\n뒤 문단\n')
  await a.body.locator('td').nth(1).click()
  await a.page.keyboard.press('End')
  await a.page.keyboard.type('0')
  await a.page.keyboard.press('Tab')
  await a.page.keyboard.type('공책')
  await a.page.keyboard.press('Tab')
  await a.page.keyboard.type('9')
  await expect.poll(() => a.saved(id)).toBe('| 품목 | 수량 |\n|---|---|\n| 볼펜 | 100 |\n| 공책 | 9 |\n\n뒤 문단\n')
  const bar = a.page.getByRole('toolbar', { name: '표' })
  await bar.getByRole('button', { name: '오른쪽 정렬' }).click()
  await bar.getByRole('button', { name: '오른쪽에 열 추가' }).click()
  await a.page.keyboard.type('비고')
  await bar.getByRole('button', { name: '표 메뉴' }).click()
  await a.page.getByRole('menuitem', { name: '행 삭제' }).click()
  await expect(a.body.locator('tr')).toHaveCount(2)
  await expect(a.body.locator('th')).toHaveCount(3)
  await expect.poll(() => a.saved(id)).toMatch(/\| 품목 \| 수량 \| {2}\|\n\|\s*-+\s*\|\s*-+:\s*\|\s*-+\s*\|\n\| 볼펜 \| 100 \| {2}\|\n\n뒤 문단\n/)
})

test('기록 속 표를 Excel 파일로 저장한다', async ({ start }) => {
  const a = await start()
  await a.make('| 품목 | 번호 900202-2345678 | 수량 | 날짜 |\n|---|---|---|---|\n| [[설계 문서]] **볼트** | 00123 | 100 | 2026-12-26 |\n\n뒤 문단\n', '자재 900101-1234567')
  const dir = mkdtempSync(join(tmpdir(), 'snotion-xlsx-'))
  const file = join(dir, '표.xlsx')
  await a.app.evaluate(({ dialog }, f) => {
    const g = globalThis as unknown as { __name?: string }
    dialog.showSaveDialog = (async (...x: unknown[]) => { g.__name = (x.at(-1) as { defaultPath: string }).defaultPath; return { canceled: false, filePath: f } }) as typeof dialog.showSaveDialog
  }, file)
  // 첫 칸에는 링크가 있어 누르면 그 기록이 열린다
  await a.body.locator('td').nth(2).click()
  await a.page.getByRole('toolbar', { name: '표' }).getByRole('button', { name: '표 메뉴' }).click()
  await a.page.getByRole('menuitem', { name: 'Excel로 저장' }).click()
  // 첫 줄과 기록 제목(파일 이름, 시트 이름)의 번호도 묻고 가린다
  await a.page.getByRole('dialog', { name: '개인정보로 보이는 번호가 있습니다' }).getByRole('button', { name: '2개 가리고 내보내기' }).click()
  await expect(a.page.getByText('표를 Excel 파일로 저장했습니다.')).toBeVisible()
  expect(await a.app.evaluate(() => (globalThis as unknown as { __name?: string }).__name)).toMatch(/자재 900101-XXXXXXX\.xlsx$/)
  expect(await cellsOf(file)).toEqual({ A1: '품목', B1: '번호 900202-XXXXXXX', C1: '수량', D1: '날짜', A2: '설계 문서 볼트', B2: '00123', C2: '100', D2: '46382' })
  rmSync(dir, { recursive: true, force: true })
})

test('원문 편집 왕복: CRLF와 해석하지 않는 문법이 그대로다', async ({ start }) => {
  const a = await start()
  const src = '# 제목\r\n\r\n* 별표 목록\n* 둘\r\n\r\n__굵게__ 와 *기울임*\r\n\r\n::: box\r\n안\r\n:::\r\n'
  const id = await a.make(src)
  await a.command('source_mode')
  const cm = a.page.locator('[data-body] .cm-content')
  await expect(cm).toBeVisible()
  await a.command('source_mode')
  await expect(a.body.locator('h1')).toBeVisible()
  await a.page.waitForTimeout(900)
  expect(await a.saved(id)).toBe(src)
  await a.command('source_mode')
  await cm.getByText('둘').click()
  await a.page.keyboard.press('End')
  // 목록에서 Enter를 치면 글머리가 이어진다
  await a.page.keyboard.type(' 셋\n넷')
  const want = src.replace('* 둘\r\n', '* 둘 셋\r\n* 넷\r\n')
  await expect.poll(() => a.saved(id)).toBe(want)
  await a.command('source_mode')
  await expect(a.body.locator('li')).toHaveCount(3)
  expect(await a.saved(id)).toBe(want)
})

test('저장 직전에 탭을 바꾸거나 창을 닫아도 잃지 않는다', async ({ start }) => {
  let a = await start()
  const one = await a.make('', '하나')
  await a.body.click()
  await a.page.keyboard.type('바로 떠날 글')
  const two = await a.make('', '둘')
  await expect.poll(() => a.saved(one)).toBe('바로 떠날 글')
  await a.body.click()
  await a.page.keyboard.type('닫기 직전의 글')
  await a.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.close()).catch(() => {})
  await a.close().catch(() => {})
  a = await start()
  expect(await a.saved(two)).toBe('닫기 직전의 글')
  await a.open(one)
  await expect(a.body).toContainText('바로 떠날 글')
})

test('밖에서 바뀐 본문: 편집이 없으면 반영, 있으면 충돌을 알린다', async ({ start, allow }) => {
  allow.errors.push(/충돌/)
  const a = await start({ snapshot_on_save: 'false' })
  const id = await a.make('처음 글\n')
  await a.page.evaluate((e) => window.snotion.entries.update(e, { content: '밖에서 바꾼 글\n' }), id)
  await expect(a.body).toContainText('밖에서 바꾼 글')
  await end(a)
  await a.page.keyboard.type('내가 쓴 글')
  await a.page.evaluate((e) => window.snotion.entries.update(e, { content: '또 바뀐 글\n' }), id)
  const notice = a.page.getByRole('alert').filter({ hasText: '다른 곳에서도' })
  await expect(notice).toBeVisible()
  expect(await a.saved(id)).toBe('또 바뀐 글\n')
  await notice.getByRole('button', { name: '내 편집 저장' }).click()
  await expect(notice).toBeHidden()
  await expect.poll(() => a.saved(id)).toContain('내가 쓴 글')
  expect(await a.page.evaluate((e) => window.snotion.snapshots.list(e).then((s) => s.map((x) => x.content)), id)).toContain('또 바뀐 글\n')
})

test('쓰는 도중에 조합·자동 저장·바깥 수정이 겹쳐도 화면과 본문이 같고 글이 남는다', async ({ start, allow }) => {
  allow.errors.push(/충돌/)
  const a = await start()
  const id = await a.make('처음\n')
  const cdp = await a.page.context().newCDPSession(a.page)
  await end(a)
  // 조합하는 동안 자동 저장이 지나가도 조합이 끊기지 않는다
  for (const t of ['ㅎ', '하', '한']) await cdp.send('Input.imeSetComposition', { text: t, selectionStart: 1, selectionEnd: 1 })
  await a.page.waitForTimeout(900)
  await cdp.send('Input.insertText', { text: '한' })
  await a.page.keyboard.type(' 글'.repeat(40))
  await expect.poll(() => a.saved(id)).toBe(`처음한${' 글'.repeat(40)}\n`)
  // 다른 곳에서 줄을 더하는 일과 쓰는 일이 잇달아 겹친다
  for (let i = 0; i < 12; i++) {
    await a.page.keyboard.type(`내${i} `)
    if (i % 3 === 1) await a.page.evaluate(([e, n]) => window.snotion.entries.get(e!).then((x) => window.snotion.entries.update(e!, { content: `남${n}\n\n${x!.content}` })), [id, String(i)])
    if (i % 4 === 3) await a.page.evaluate(() => (window as unknown as { __snotionFlush: () => Promise<void> }).__snotionFlush().catch(() => {}))
    const notice = a.page.getByRole('alert').filter({ hasText: '다른 곳에서도' })
    if (await notice.isVisible()) {
      await notice.getByRole('button', { name: '내 편집 저장' }).click()
      await expect(notice).toBeHidden()
      await end(a)
    }
  }
  const all = async (): Promise<string> => [await a.saved(id), ...(await a.page.evaluate((e) => window.snotion.snapshots.list(e).then((l) => l.map((x) => x.content)), id))].join('\n')
  await expect.poll(async () => { const t = await all(); return [...Array.from({ length: 12 }, (_, i) => `내${i}`), '남1', '남4', '남7', '남10'].filter((w) => !t.includes(w)) }).toEqual([])
  await expect.poll(async () => (await a.body.innerText()).replace(/\s+/g, ' ').trim()).toBe((await a.saved(id)).replace(/\s+/g, ' ').trim())
})

test('편집하던 기록이 영구히 지워져도 쓴 글이 새 기록으로 남는다', async ({ start }) => {
  const a = await start()
  const id = await a.make('처음\n', '회의')
  await end(a)
  await a.page.keyboard.type(' 잃으면 안 되는 글')
  await a.page.evaluate((e) => window.snotion.entries.remove([e]).then(() => window.snotion.entries.purge([e])), id)
  await a.page.getByRole('button', { name: '열기', exact: true }).click()
  await expect(a.page.getByRole('textbox', { name: '제목', exact: true })).toHaveValue('회의 (되살린 글)')
  await expect(a.body).toContainText('처음 잃으면 안 되는 글')
})

test('위키링크: 자동 완성, 이동, 새로 만들기', async ({ start }) => {
  const a = await start()
  const target = await a.make('대상 본문', '설계 검토')
  const id = await a.make('', '출발')
  await a.body.click()
  await a.page.keyboard.type('참고 [[설계')
  await expect(a.page.getByRole('option').first()).toContainText('설계 검토')
  await a.page.keyboard.press('Enter')
  await a.page.keyboard.type(' 그리고 [[없는 기록]]')
  await expect.poll(() => a.saved(id)).toBe('참고 [[설계 검토]] 그리고 [[없는 기록]]')
  await expect(a.body.locator('.wiki').nth(1)).toHaveAttribute('data-missing', '')
  await a.body.locator('.wiki').first().click()
  await expect(a.page.getByRole('textbox', { name: '제목', exact: true })).toHaveValue('설계 검토')
  await a.open(id)
  await a.body.locator('.wiki').nth(1).click()
  await expect(a.page.getByRole('textbox', { name: '제목', exact: true })).toHaveValue('없는 기록')
  expect(await a.page.evaluate((e) => window.snotion.links.forEntry(e).then((l) => l.backlinks.length), target)).toBe(1)
})

test('블록 손잡이: 끌어 옮기기, 메뉴, 블록 링크', async ({ start }) => {
  const a = await start()
  const id = await a.make('첫째\n\n둘째\n\n셋째\n')
  await a.body.getByText('셋째').hover()
  const grip = a.page.getByRole('button', { name: '블록 메뉴' })
  await expect(grip).toBeVisible()
  const from = (await grip.boundingBox())!
  const to = (await a.body.getByText('첫째').boundingBox())!
  await a.page.mouse.move(from.x + 8, from.y + 10)
  await a.page.mouse.down()
  await a.page.mouse.move(from.x + 20, from.y - 10, { steps: 3 })
  await a.page.mouse.move(to.x + 30, to.y + 2, { steps: 6 })
  await a.page.mouse.up()
  await expect.poll(() => a.saved(id)).toBe('셋째\n\n첫째\n\n둘째\n')
  await a.body.getByText('둘째').hover()
  await grip.click()
  await a.page.getByRole('menuitem', { name: '바꾸기' }).click()
  await a.page.getByRole('menuitem', { name: '인용' }).click()
  await expect.poll(() => a.saved(id)).toBe('셋째\n\n첫째\n\n> 둘째\n')
  await a.body.getByText('첫째').hover()
  await grip.click()
  await a.page.getByRole('menuitem', { name: '블록 링크 복사' }).click()
  await expect(a.page.getByText('블록 링크를 복사했습니다')).toBeVisible()
  const copied = await a.app.evaluate(({ clipboard }) => clipboard.readText())
  expect(copied).toMatch(/^\(\([a-f0-9]{6}\)\)$/)
  await a.make(copied, '참조하는 기록')
  await expect(a.body.locator('.blockRef')).toHaveText('첫째')
})

test('서식 막대와 링크', async ({ start }) => {
  const a = await start()
  const id = await a.make('굵게 만들 글\n')
  // 문단 가운데가 아니라 첫 낱말을 누른다
  await a.body.getByText('굵게').dblclick({ position: { x: 10, y: 10 } })
  const bar = a.page.getByRole('toolbar', { name: '서식' })
  await bar.getByRole('button', { name: '굵게' }).click()
  await expect.poll(() => a.saved(id)).toBe('**굵게** 만들 글\n')
  await a.page.keyboard.press('ControlOrMeta+K')
  await a.page.getByRole('textbox', { name: '링크 주소' }).fill('example.com')
  await a.page.keyboard.press('Enter')
  await expect.poll(() => a.saved(id)).toBe('[**굵게**](https://example.com) 만들 글\n')
})

test('파일 링크: 경로를 붙여 넣고, 눌렀을 때만 확인하고 연다', async ({ start }) => {
  const a = await start()
  const files = mkdtempSync(join(tmpdir(), 'snotion-원본 (1)-'))
  for (const n of ['견적서 #1.xlsx', '설치.command']) writeFileSync(join(files, n), '1')
  type Files = { win: boolean; looked: string[]; opened: string[]; shown: string[] }
  /** 가짜 OS의 기록. win을 주면 윈도우인 척하거나 그만둔다 */
  const os = (win?: boolean): Promise<Files> => a.app.evaluate((_e, w) => {
    const { files: f } = (globalThis as unknown as { __snotionOs: { files: Files } }).__snotionOs
    if (w !== undefined) f.win = w
    return { ...f }
  }, win)
  const count = (): Promise<number> => a.page.evaluate(() => window.snotion.entries.counts().then((c) => c.all))
  const shot = async (name: string): Promise<void> => { if (process.env['SNOTION_SHOTS']) await a.page.waitForTimeout(400).then(() => a.page.screenshot({ path: join(process.env['SNOTION_SHOTS']!, `${name}.png`) })) }
  const link = (n: string): string => readFileLink(`file://${files.replaceAll('%', '%25').replaceAll(' ', '%20')}/${n.replaceAll('#', '%23')}`)!.href
  const id = await a.make(`[견적서](${link('견적서 #1.xlsx')})\n\n[설치](${link('설치.command')})\n\n[공유](file://filesrv/share/a.xlsx)\n\n[없음](${link('없음.txt')})\n\n끝\n`)
  const before = await count()
  const press = (name: string): Promise<void> => a.body.getByRole('link', { name }).click({ modifiers: ['ControlOrMeta'] })
  // 여는 것만으로는 확인하지 않는다
  await a.page.waitForTimeout(500)
  expect((await os()).looked).toEqual([])
  await press('견적서')
  await expect.poll(async () => (await os()).opened).toEqual([join(files, '견적서 #1.xlsx')])
  await press('설치')
  await expect(a.page.getByText('폴더에서 보여 드립니다')).toBeVisible()
  expect((await os()).shown).toEqual([join(files, '설치.command')])
  await press('없음')
  await expect(a.page.getByText('‘없음.txt’ 파일을 열 수 없습니다')).toBeVisible()
  // 이 테스트를 돌리는 컴퓨터가 윈도우가 아니면 공유 폴더 경로는 열 수 없는 위치다
  await os(false)
  await press('공유')
  await expect(a.page.getByText('이 컴퓨터에서는 열 수 없는 위치입니다.')).toBeVisible()
  await shot('link-elsewhere')
  // 윈도우에서는 처음 여는 서버를 묻고, 취소하면 접속하지 않는다
  const looked = (await os(true)).looked.length
  await press('공유')
  const ask = a.page.getByRole('dialog', { name: '‘filesrv’ 서버에 연결할까요?' })
  await expect(ask).toContainText('a.xlsx')
  await shot('link-server')
  await ask.getByRole('button', { name: '취소' }).click()
  expect((await os()).looked).toHaveLength(looked)
  await press('공유')
  await ask.getByRole('button', { name: '연결해서 열기' }).click()
  await expect.poll(async () => (await os()).looked.at(-1)).toBe('\\\\filesrv\\share\\a.xlsx')
  await press('공유')
  await expect.poll(async () => (await os()).looked.length).toBe(looked + 2)
  expect(await count()).toBe(before)
  // 붙여 넣기와 링크 막대
  await a.body.getByText('끝').click()
  await a.page.keyboard.press('End')
  await a.app.evaluate(({ clipboard }) => clipboard.writeText('"C:\\업무 폴더\\제안서 (최종).pptx"'))
  await paste(a.app, a.page)
  await expect.poll(() => a.saved(id)).toContain('끝[제안서 (최종).pptx](file:///C:/업무%20폴더/제안서%20%28최종%29.pptx)')
  await a.page.keyboard.press('ArrowLeft')
  const bar = a.page.getByRole('toolbar', { name: '링크' })
  await expect(bar).toContainText('C:\\업무 폴더\\제안서 (최종).pptx')
  await expect(bar.getByRole('button', { name: '폴더에서 보기' })).toBeVisible()
  await shot('link-bar')
  await bar.getByRole('button', { name: '주소 복사' }).click()
  expect(await a.app.evaluate(({ clipboard }) => clipboard.readText())).toBe('C:\\업무 폴더\\제안서 (최종).pptx')
  rmSync(files, { recursive: true, force: true })
})

test('찾기와 바꾸기', async ({ start }) => {
  const a = await start()
  const id = await a.make('사과 배 사과\n\n**사**과 $1\n')
  await a.body.click()
  await a.page.keyboard.press('ControlOrMeta+H')
  const box = a.page.getByRole('search', { name: '기록 내 검색' })
  await box.getByRole('textbox', { name: '찾기' }).fill('사과')
  await expect(box.getByRole('status')).toHaveText('1 / 3')
  await a.page.keyboard.press('Enter')
  await expect(box.getByRole('status')).toHaveText('2 / 3')
  await box.getByRole('textbox', { name: '바꿀 말' }).fill('$1귤')
  await box.getByRole('button', { name: '모두 바꾸기' }).click()
  await expect(box.getByRole('status')).toHaveText('없음')
  await expect.poll(() => a.saved(id)).toMatch(/^\$1귤 배 \$1귤\n\n(?:\*\*)?\$1귤(?:\*\*)? \$1\n$/)
  await a.page.keyboard.press('Escape')
  await expect(box).toBeHidden()
})

test('조합 입력(흉내): 확정 Enter가 새 항목을 만들지 않는다', async ({ start }) => {
  const a = await start()
  const id = await a.make('- 가\n')
  await a.body.locator('li').click()
  await a.page.keyboard.press('End')
  const cdp = await a.page.context().newCDPSession(a.page)
  for (const t of ['ㅎ', '하', '한']) await cdp.send('Input.imeSetComposition', { text: t, selectionStart: 1, selectionEnd: 1 })
  await cdp.send('Input.insertText', { text: '한' })
  for (const t of ['ㄱ', '그', '글']) await cdp.send('Input.imeSetComposition', { text: t, selectionStart: 1, selectionEnd: 1 })
  await cdp.send('Input.insertText', { text: '글' })
  await expect.poll(() => a.saved(id)).toBe('- 가한글\n')
  await a.page.keyboard.press('Enter')
  await a.page.keyboard.type('다음')
  await expect.poll(() => a.saved(id)).toBe('- 가한글\n- 다음\n')
  // 조합 중에도 / 메뉴와 위키링크 검색이 따라온다
  await end(a)
  await a.page.keyboard.type('/')
  await cdp.send('Input.imeSetComposition', { text: '젬', selectionStart: 1, selectionEnd: 1 })
  await expect(a.page.getByRole('option').first()).toContainText('제목 1')
  await cdp.send('Input.insertText', { text: '제목' })
  await expect(a.page.getByRole('option').first()).toContainText('제목 1')
})
