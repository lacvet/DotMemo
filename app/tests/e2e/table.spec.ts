import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Locator, type Page } from '@playwright/test'
import type { SNotionBridge } from '../../src/shared/api'
import type { PropertyType, PropertyValue } from '../../src/shared/types'
import { seed, seedId } from '../unit/views/seed'
import { cellsOf } from './read-xlsx'
import { launchApp } from './launch'

declare const window: Window & { snotion: SNotionBridge }
const PERF = !!process.env['SNOTION_PERF']
let dir: string
let app: ElectronApplication
let page: Page
let errors: string[]
const start = async (): Promise<void> => {
  ({ app, page, errors } = await launchApp(dir))
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.setBounds({ width: 1360, height: 860 }))
  await page.getByRole('navigation', { name: '사이드바' }).waitFor()
}
test.use({ actionTimeout: 5000 })
test.beforeEach(async () => {
  test.setTimeout(PERF ? 120_000 : 30_000)
  dir = mkdtempSync(join(tmpdir(), 'snotion-table-'))
  seed(dir, PERF ? 10_000 : 60)
  await start()
})
test.afterEach(async () => {
  expect(errors).toEqual([])
  await app.close()
  rmSync(dir, { recursive: true, force: true })
})

const S = seedId(0)
const count = (): Promise<number> => page.evaluate(() => window.snotion.entries.list().then((l) => l.length))
const entry = (id: string) => page.evaluate((x) => window.snotion.entries.get(x), id)
const values = (id: string) => page.evaluate((x) => window.snotion.properties.values([x]).then((v) => v[x] ?? {}), id)
const addProp = (name: string, type: PropertyType, labels: string[] = []): Promise<string> =>
  page.evaluate(([n, t, l]) => window.snotion.properties.saveDef({ name: n, type: t, options: l.map((x) => ({ id: `o-${x}`, label: x, color: '#3B82F6' })) }).then((d) => d.id), [name, type, labels] as const)
const setProp = (id: string, prop: string, v: PropertyValue): Promise<void> => page.evaluate(([a, b, c]) => window.snotion.properties.setValue(a, b, c), [id, prop, v] as const)
/** 표 보기를 미리 저장하고 연다 */
async function openTable(config: Record<string, unknown> = {}): Promise<void> {
  await page.evaluate((c) => window.snotion.views.save({ id: 'v-table', scope: 'all', name: '표', type: 'table', config: c, sortOrder: 0 }), config)
  await page.getByRole('navigation', { name: '사이드바' }).getByRole('button', { name: '모든 기록', exact: true }).first().click()
  await page.getByTestId('table-scroller').waitFor()
}
const row = (id: string): Locator => page.locator(`[role="row"][data-entry-id="${id}"]`)
const total = (): Locator => page.getByRole('row', { name: '전체 계산' })
const find = (text: string): Promise<void> => page.getByLabel('이 보기에서 찾기').fill(text)
async function pick(from: Locator, key: string, label: string): Promise<void> {
  await from.locator(`[data-field="${key}"] button`).click()
  await page.getByRole('menuitem', { name: label, exact: true }).click()
}
/** 시스템 클립보드를 건드리지 않고 붙여넣기 이벤트만 보낸다. 앱이 처리했으면 true */
const paste = (text: string): Promise<boolean> =>
  page.evaluate((t) => {
    const data = new DataTransfer()
    data.setData('text/plain', t)
    return !(document.activeElement ?? document.body).dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }))
  }, text)
/** 편집을 시작하지 않고 칸에 초점만 둔다 */
async function focusCell(id: string, key: string): Promise<void> {
  await row(id).locator(`[data-field="${key}"]`).evaluate((el) => (el as HTMLElement).focus())
}
const undo = (): Promise<void> => page.getByRole('button', { name: '실행 취소' }).last().click()

test.describe('표', () => {
  test.skip(PERF, '성능 측정만 실행')

  test('계산 줄은 조건에 맞는 모든 기록을 세고 다시 켜도 남는다', async () => {
    const price = await addProp('금액', 'number')
    await setProp(S, price, 1200)
    await setProp(seedId(1), price, 34.5)
    await openTable()
    const all = await count()
    await expect(page.locator('[role="row"][data-entry-id]')).not.toHaveCount(all)
    await pick(total(), 'title', '개수')
    await pick(total(), `prop:${price}`, '합계')
    await pick(total(), 'entryDate', '가장 늦은 날')
    await expect(total().locator('[data-field="title"]')).toHaveText(`개수${all}`)
    await expect(total().locator(`[data-field="prop:${price}"]`)).toHaveText('합계1,234.5')
    const [y, m, d] = (await page.evaluate(() => window.snotion.entries.list().then((l) => l.map((e) => e.entryDate).sort().at(-1)!))).split('-').map(Number)
    await expect(total().locator('[data-field="entryDate"]')).toHaveText(`마지막${y === new Date().getFullYear() ? `${m}월 ${d}일` : `${y}. ${m}. ${d}.`}`)
    await find('주간 회의')
    const shown = await page.evaluate(() => window.snotion.entries.list({ text: '주간 회의' }).then((l) => l.length))
    await expect(total().locator('[data-field="title"]')).toHaveText(`개수${shown}`)
    await expect(total().locator(`[data-field="prop:${price}"]`)).toHaveText('합계1,200')
    await page.waitForTimeout(300)
    await app.close()
    await start()
    await page.getByRole('navigation', { name: '사이드바' }).getByRole('button', { name: '모든 기록', exact: true }).first().click()
    await expect(total().locator(`[data-field="prop:${price}"]`)).toHaveText('합계1,234.5')
    // 키보드로 지운다
    await total().locator('[data-field="title"] button').focus()
    await page.keyboard.press('Enter')
    await page.getByRole('menuitem', { name: '없음' }).press('Enter')
    await expect(total().getByRole('button', { name: '제목 계산 고르기' })).toBeVisible()
  })

  test('좁은 칸에서는 계산 이름을 빼고 값을 온전히 보인다', async () => {
    const price = await addProp('금액', 'number')
    await setProp(S, price, 12345)
    await openTable()
    await pick(total(), `prop:${price}`, '합계')
    const cell = total().locator(`[data-field="prop:${price}"]`)
    const seen = () => cell.evaluate((c) => {
      const box = c.getBoundingClientRect()
      const inside = (e: Element): boolean => { const r = e.getBoundingClientRect(); return r.top >= box.top - 1 && r.bottom <= box.bottom + 1 }
      const b = c.querySelector('b')!
      return { name: inside(c.querySelector('span')!), value: inside(b) && b.scrollWidth <= b.clientWidth }
    })
    expect(await seen()).toEqual({ name: true, value: true })
    const grip = (await page.getByRole('columnheader', { name: /금액/ }).locator('[title^="끌어서 너비 조절"]').boundingBox())!
    await page.mouse.move(grip.x + grip.width / 2, grip.y + 8)
    await page.mouse.down()
    await page.mouse.move(grip.x - 300, grip.y + 8, { steps: 5 })
    await page.mouse.up()
    await expect.poll(seen).toEqual({ name: false, value: true })
    await expect(cell.getByRole('button')).toHaveAttribute('title', /합계/)
  })
  test('묶은 표는 묶음마다 계산하고, 모르는 설정이 있어도 열린다', async () => {
    await openTable({ groupBy: 'status', summaries: { title: 'count', wordCount: 'median', gone: 'sum' }, futureOption: { a: 1 } })
    const waiting = await page.evaluate(() => window.snotion.entries.list({ status: ['Waiting'] }).then((l) => l.length))
    await expect(total().locator('[data-field="title"]')).toHaveText(`개수${await count()}`)
    await page.getByRole('button', { name: '진행', exact: true }).click()
    const group = page.getByRole('row', { name: '대기 계산' })
    await expect(group.locator('[data-field="title"]')).toHaveText(`개수${waiting}`)
    await expect(page.getByRole('row', { name: '진행 계산' })).toHaveCount(0)
    // 화살표는 계산 줄과 묶음 머리글을 건너뛴다
    const last = page.locator('[role="row"][data-entry-id]').nth(waiting - 1)
    await last.locator('[data-field="title"]').evaluate((el) => (el as HTMLElement).focus())
    await page.keyboard.press('ArrowDown')
    await expect(page.locator('[role="row"][data-entry-id]').nth(waiting).locator('[data-field="title"]')).toBeFocused()
  })

  test('여러 칸을 종류에 맞게 붙여넣고 한 번에 되돌린다', async () => {
    const [num, day, ok, sel, memo] = [await addProp('금액', 'number'), await addProp('마감', 'date'), await addProp('확인', 'checkbox'), await addProp('구분', 'select', ['내부']), await addProp('메모', 'text')]
    await setProp(S, num, 7)
    await setProp(S, memo, '옛 메모')
    await openTable({ visibleProps: ['status', 'updatedAt', `prop:${num}`, `prop:${day}`, `prop:${ok}`, `prop:${sel}`, `prop:${memo}`], sorts: [{ field: 'title', dir: 'asc' }] })
    await find('주간 회의')
    await expect(row(S)).toBeVisible()
    const ids = await page.locator('[role="row"][data-entry-id]').evaluateAll((l) => l.map((x) => x.getAttribute('data-entry-id')!))
    const at = ids.indexOf(S)
    const second = ids[at + 1]!
    const before = [await entry(S), await entry(second)]
    await focusCell(S, 'status')
    expect(await paste('완료\t읽기 전용\t1,234.5\t2026년 12월 22일\tO\t외부\t"첫 줄\n둘째\t줄"\r\n없는 상태\t\t12%\t2026.1.5\tFALSE\t내부\t\r\n')).toBe(true)
    await expect(page.getByText('건너뛰었습니다')).toContainText('11칸을 붙여넣었습니다. 읽기 전용이거나 값이 맞지 않는 2칸은')
    await expect.poll(async () => (await entry(S))?.status).toBe('Done')
    const def = () => page.evaluate((x) => window.snotion.properties.defs(null).then((l) => l.find((d) => d.id === x)!), sel)
    const made = (await def()).options.find((o) => o.label === '외부')!
    expect(await values(S)).toEqual({ [num]: 1234.5, [day]: '2026-12-22', [ok]: true, [sel]: made.id, [memo]: '첫 줄\n둘째\t줄' })
    expect(await values(second)).toEqual({ [num]: 12, [day]: '2026-01-05', [sel]: 'o-내부' })
    expect((await entry(second))?.status).toBe(before[1]!.status)
    await expect(row(S).locator(`[data-field="prop:${sel}"]`)).toHaveText('외부')
    await undo()
    await expect.poll(() => values(S)).toEqual({ [num]: 7, [memo]: '옛 메모' })
    await expect.poll(() => values(second)).toEqual({})
    await expect.poll(async () => (await def()).options.map((o) => o.label)).toEqual(['내부'])
    expect((await entry(S))?.status).toBe(before[0]!.status)
    await expect(row(S).locator(`[data-field="prop:${num}"]`)).toHaveText('7')
  })

  test('마지막 줄을 넘으면 물어보고 새 기록을 만든다', async () => {
    await openTable({ visibleProps: ['status', 'priority'], conditions: [{ field: 'status', op: 'is', value: ['Hold'] }] })
    const n = await count()
    const rows = page.locator('[role="row"][data-entry-id]')
    await expect(rows.first()).toBeVisible()
    await page.keyboard.press('Escape')
    await rows.last().locator('[data-field="title"]').evaluate((el) => (el as HTMLElement).focus())
    const lastId = (await rows.last().getAttribute('data-entry-id'))!
    const old = (await entry(lastId))!.title
    const text = '마지막 줄\t보류\t높음\n새 줄 하나\t\t긴급\n\t\t\n새 줄 둘\t\t몰라'
    await paste(text)
    const ask = page.getByRole('dialog', { name: '새 기록 2개를 만들까요?' })
    await ask.getByRole('button', { name: '취소' }).click()
    expect((await entry(lastId))?.title).toBe(old)
    expect(await count()).toBe(n)
    await focusCell(lastId, 'title')
    await paste(text)
    await ask.getByRole('button', { name: '만들고 붙여넣기' }).click()
    await expect(page.getByText('새 기록 2개를 만들었습니다')).toBeVisible()
    const made = await page.evaluate(() => window.snotion.entries.list({ text: '새 줄' }).then((l) => l.map((e) => [e.title, e.status, e.priority]).sort()))
    // 지금 보기의 조건(보류)에 맞게 만들어 바로 보인다
    expect(made).toEqual([['새 줄 둘', 'Hold', 'Normal'], ['새 줄 하나', 'Hold', 'Critical']])
    await expect(page.getByTestId('table-scroller')).toContainText('새 줄 하나')
    expect((await entry(lastId))?.title).toBe('마지막 줄')
    await undo()
    await expect.poll(count).toBe(n)
    await expect.poll(async () => (await entry(lastId))?.title).toBe(old)
  })

  test('편집 중에 값 하나는 그대로 두고 여러 칸은 표가 받는다', async () => {
    const memo = await addProp('메모', 'text')
    await openTable({ visibleProps: [`prop:${memo}`, 'status'] })
    await find('주간 회의 1')
    await row(S).locator(`[data-field="prop:${memo}"]`).click()
    const input = page.getByLabel('메모 편집')
    await input.fill('쓰던 글')
    expect(await paste('값 하나')).toBe(false)
    await expect(input).toHaveValue('쓰던 글')
    expect(await paste('가\t대기')).toBe(true)
    await expect(input).toHaveCount(0)
    await expect.poll(() => values(S)).toEqual({ [memo]: '가' })
    await expect.poll(async () => (await entry(S))?.status).toBe('Waiting')
    await expect(row(S).locator(`[data-field="prop:${memo}"]`)).toBeFocused()
    // 검색란에 붙여넣은 글은 표가 가져가지 않는다
    await page.getByLabel('이 보기에서 찾기').focus()
    expect(await paste('a\tb')).toBe(false)
  })

  test('붙여넣어 제목이 바뀌면 링크도 따라가고 되돌리면 돌아온다', async () => {
    const target = await page.evaluate(() => window.snotion.entries.create({ title: '링크 대상' }).then((e) => e.id))
    const from = await page.evaluate(() => window.snotion.entries.create({ title: '링크 건 기록', content: '앞 [[링크 대상]] 뒤' }).then((e) => e.id))
    await openTable({ visibleProps: ['status'] })
    await find('링크 대상')
    await focusCell(target, 'title')
    await paste('새 이름\t완료')
    await expect.poll(async () => (await entry(from))?.content).toBe('앞 [[새 이름]] 뒤')
    await undo()
    await expect.poll(async () => (await entry(from))?.content).toBe('앞 [[링크 대상]] 뒤')
    expect((await entry(target))?.title).toBe('링크 대상')
  })

  test('저장하다 실패하면 이미 쓴 값까지 되돌린다', async () => {
    const [memo, num, sel] = [await addProp('메모', 'text'), await addProp('금액', 'number'), await addProp('구분', 'select', ['내부'])]
    await setProp(S, memo, '옛 메모')
    await openTable({ visibleProps: ['status', `prop:${memo}`, `prop:${sel}`, `prop:${num}`] })
    await find('주간 회의 1')
    const before = (await entry(S))!.status
    await app.evaluate(({ ipcMain }) => {
      type Fn = (e: unknown, ns: string, m: string, a: unknown[]) => unknown
      const old = (ipcMain as unknown as { _invokeHandlers: Map<string, Fn> })._invokeHandlers.get('snotion:call')!
      ipcMain.removeHandler('snotion:call')
      ipcMain.handle('snotion:call', (e, ns, m, a) => (m === 'setValue' && a[2] === 666 ? { ok: false, error: '디스크가 가득 찼습니다.' } : old(e, ns, m, a)))
    })
    await focusCell(S, 'status')
    await paste(`${before === 'Hold' ? '완료' : '보류'}\t새 메모\t외부\t666`)
    await expect(page.getByText('붙여넣지 못해 원래대로 되돌렸습니다. 디스크가 가득 찼습니다.')).toBeVisible()
    expect((await entry(S))?.status).toBe(before)
    expect(await values(S)).toEqual({ [memo]: '옛 메모' })
    expect(await page.evaluate((x) => window.snotion.properties.defs(null).then((l) => l.find((d) => d.id === x)!.options.length), sel)).toBe(1)
    await expect(row(S).locator(`[data-field="prop:${memo}"]`)).toHaveText('옛 메모')
    // 알림으로 보여 준 오류는 콘솔에도 남는다
    errors.length = 0
  })

  test('지금 보기를 CSV로 내보낸다', async () => {
    const memo = await addProp('메모', 'text')
    await setProp(S, memo, '=HYPERLINK("http://x")')
    await setProp(seedId(1), memo, '첫 줄, "인용"\n둘째 줄')
    await openTable({ visibleProps: [`prop:${memo}`, 'status', 'wordCount'], sorts: [{ field: 'wordCount', dir: 'desc' }] })
    const file = join(dir, '내보내기.csv')
    await app.evaluate(({ dialog }, f) => {
      const g = globalThis as unknown as { __name?: string }
      dialog.showSaveDialog = (async (...a: unknown[]) => { g.__name = (a.at(-1) as { defaultPath: string }).defaultPath; return { canceled: false, filePath: f } }) as typeof dialog.showSaveDialog
    }, file)
    await page.getByRole('tab', { name: '표' }).click()
    await page.getByRole('menuitem', { name: 'CSV로 내보내기' }).click()
    const n = await count()
    await expect(page.getByText(`기록 ${n}개를 CSV로 내보냈습니다.`)).toBeVisible()
    expect(await app.evaluate(() => (globalThis as unknown as { __name?: string }).__name)).toMatch(/모든 기록 표\.csv$/)
    const raw = readFileSync(file)
    expect([...raw.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf])
    const text = raw.toString('utf8').slice(1)
    expect(text.startsWith('제목,메모,상태,단어 수\r\n')).toBe(true)
    expect(text).toContain(`"'=HYPERLINK(""http://x"")"`)
    expect(text).toContain('"첫 줄, ""인용""\n둘째 줄"')
    const lines = text.split('\r\n')
    expect(lines).toHaveLength(n + 2)
    // 고정한 기록이 먼저, 나머지는 단어 수가 많은 순서
    const want = await page.evaluate(() => window.snotion.entries.list().then((l) => l.filter((e) => !e.isPinned).sort((a, b) => b.wordCount - a.wordCount).map((e) => String(e.wordCount))))
    expect(lines.slice(1, -1).map((l) => l.split(',').at(-1)).slice(-want.length)).toEqual(want)
  })

  test('지금 보기를 Excel로 내보낸다. 번호로 보이는 것은 먼저 묻고, 숫자는 값으로 들어간다', async () => {
    const memo = await addProp('담당 900202-2345678', 'text')
    await setProp(S, memo, '신청 900101-1234567')
    await openTable({ visibleProps: [`prop:${memo}`, 'wordCount'], sorts: [{ field: 'wordCount', dir: 'desc' }] })
    const file = join(dir, '내보내기.xlsx')
    await app.evaluate(({ dialog }, f) => { dialog.showSaveDialog = (async () => ({ canceled: false, filePath: f })) as typeof dialog.showSaveDialog }, file)
    await page.getByRole('tab', { name: '표' }).click()
    await page.getByRole('menuitem', { name: 'Excel로 내보내기' }).click()
    await page.getByRole('dialog', { name: '개인정보로 보이는 번호가 있습니다' }).getByRole('button', { name: '2개 가리고 내보내기' }).click()
    const n = await count()
    await expect(page.getByText(`기록 ${n}개를 Excel로 내보냈습니다.`)).toBeVisible()
    const cells = await cellsOf(file)
    // 열 이름의 번호도 가린다
    expect([cells['A1'], cells['B1'], cells['C1']]).toEqual(['제목', '담당 900202-XXXXXXX', '단어 수'])
    expect(Object.values(cells)).toContain('신청 900101-XXXXXXX')
    expect(Object.values(cells).join()).not.toContain('900101-1234567')
    expect(Number(cells[`C${n + 1}`])).toBeGreaterThanOrEqual(0)
    expect(cells[`A${n + 2}`]).toBeUndefined()
  })
})

test('기록 1만 건에서 계산·붙여넣기·내보내기가 빠르다', async () => {
  test.skip(!PERF, 'SNOTION_PERF=1로 실행')
  const [num, sel] = [await addProp('금액', 'number'), await addProp('구분', 'select', ['내부'])]
  await openTable({ visibleProps: ['status', 'wordCount', `prop:${num}`, `prop:${sel}`, 'entryDate'], sorts: [{ field: 'title', dir: 'asc' }] })
  await page.waitForTimeout(1500)
  const out: Record<string, number> = {}
  /** 동작을 마칠 때까지의 시간과 그동안 화면이 멈춘 가장 긴 시간 */
  const timed = async (name: string, act: () => Promise<unknown>): Promise<void> => {
    await page.evaluate(() => { const w = window as unknown as { __gap: number; __on: boolean }; w.__gap = 0; w.__on = true; let last = performance.now(); const f = (): void => { const n = performance.now(); w.__gap = Math.max(w.__gap, n - last); last = n; if (w.__on) requestAnimationFrame(f) }; requestAnimationFrame(f) })
    const t = Date.now()
    await act()
    out[name] = Date.now() - t
    out[`${name}: 최장 멈춤`] = Math.round(await page.evaluate(() => { const w = window as unknown as { __gap: number; __on: boolean }; w.__on = false; return w.__gap }))
  }
  for (const [key, label] of [['title', '개수'], ['wordCount', '평균'], ['entryDate', '가장 이른 날'], [`prop:${num}`, '합계']] as const) await timed(`계산 ${label}`, () => pick(total(), key, label))
  await expect(total().locator('[data-field="title"]')).toHaveText(`개수${(await count()).toLocaleString('ko-KR')}`)
  const ids = await page.locator('[role="row"][data-entry-id]').evaluateAll((l) => l.map((x) => x.getAttribute('data-entry-id')!))
  for (const n of [100, 1000]) {
    await focusCell(ids[0]!, `prop:${num}`)
    const text = Array.from({ length: n }, (_, i) => `${i + n}\t${i % 2 ? '내부' : `외부${n}`}`).join('\n')
    await timed(`붙여넣기 ${n * 2}칸`, async () => { await paste(text); await page.getByText(`${(n * 2).toLocaleString('ko-KR')}칸을 붙여넣었습니다`).waitFor({ timeout: 60_000 }) })
    await expect(row(ids[0]!).locator(`[data-field="prop:${num}"]`)).toHaveText(n.toLocaleString('ko-KR'))
    await timed(`실행 취소 ${n * 2}칸`, async () => { await undo(); await expect(row(ids[0]!).locator(`[data-field="prop:${num}"]`)).toHaveText('', { timeout: 60_000 }) })
  }
  await focusCell(ids[0]!, 'title')
  await timed('제목 200개 붙여넣기', async () => { await paste(Array.from({ length: 200 }, (_, i) => `바꾼 제목 ${i}\t완료`).join('\n')); await page.getByText('400칸을 붙여넣었습니다').waitFor({ timeout: 60_000 }) })
  const file = join(dir, 'big.csv')
  await app.evaluate(({ dialog }, f) => { dialog.showSaveDialog = (async () => ({ canceled: false, filePath: f })) as typeof dialog.showSaveDialog }, file)
  await page.getByRole('tab', { name: '표' }).click()
  await timed('CSV 내보내기', async () => { await page.getByRole('menuitem', { name: 'CSV로 내보내기' }).click(); await page.getByText('CSV로 내보냈습니다').waitFor() })
  console.log(JSON.stringify(out, null, 1))
  // 화면이 한 번에 50ms 넘게 멈추지 않는다(app/CLAUDE.md 5절)
  expect(out['제목 200개 붙여넣기: 최장 멈춤']).toBeLessThan(50)
})
