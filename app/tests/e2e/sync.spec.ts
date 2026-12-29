/** 두 컴퓨터 맞추기: 데이터 폴더가 다른 앱 두 개를 함께 켜서 확인한다 */
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { type ElectronApplication, expect, type Locator, type Page, test } from '@playwright/test'
import { createLegacyData, IDS } from '../legacy-fixture'
import { launchApp } from './launch'

let root: string
let open: { app: ElectronApplication; errors: string[] }[]
test.beforeEach(() => { root = mkdtempSync(join(tmpdir(), 'snotion-sync-e2e-')); open = [] })
test.afterEach(async () => {
  for (const s of open) await s.app.close()
  rmSync(root, { recursive: true, force: true })
  expect(open.flatMap((s) => s.errors)).toEqual([])
})
type Pc = { app: ElectronApplication; page: Page }
const start = async (name: string, legacy = false): Promise<Pc> => {
  const dir = join(root, name)
  if (!existsSync(dir)) {
    mkdirSync(dir)
    if (legacy) createLegacyData(dir)
  }
  const s = await launchApp(dir)
  open.push(s)
  await s.page.waitForFunction(() => (window as { __snotionReady?: boolean }).__snotionReady)
  return s
}
const command = async (s: Pc, id: string, arg?: string): Promise<void> => {
  const w = await s.app.browserWindow(s.page)
  await w.evaluate((x, p) => x.webContents.send('snotion:event', 'command', p), { id, arg })
}
const willPick = (s: Pc, path: string): Promise<void> => s.app.evaluate(({ dialog }, p) => { dialog.showOpenDialog = (async () => ({ canceled: false, filePaths: [p] })) as typeof dialog.showOpenDialog }, path)
const dataSettings = async (s: Pc): Promise<Locator> => {
  await command(s, 'settings', 'data')
  const d = s.page.getByRole('dialog', { name: '설정' })
  await expect(d.getByText('두 컴퓨터 맞추기', { exact: true })).toBeVisible()
  return d
}
const shot = async (s: Pc, name: string): Promise<void> => { if (!process.env['SNOTION_SHOTS']) return; await s.page.waitForTimeout(400); await s.page.screenshot({ path: join(process.env['SNOTION_SHOTS'], `${name}.png`) }) }
const now = (s: Pc): Promise<unknown> => s.page.evaluate(() => window.snotion.sync.runNow())

test('폴더를 골라 두 앱의 기록을 맞추고, 열어 둔 편집기에도 바로 보인다', async () => {
  const shared = join(root, 'shared')
  mkdirSync(shared)
  const [a, b] = await Promise.all([start('a', true), start('b')])
  for (const [s, title] of [[a, '이 폴더로 맞추기'], [b, '이 폴더의 기록과 맞추기']] as const) {
    await willPick(s, shared)
    const d = await dataSettings(s)
    await d.getByRole('button', { name: '함께 볼 폴더 고르기…' }).click()
    const ask = s.page.getByRole('dialog', { name: title })
    await expect(ask).toContainText('암호화하지 않으므로')
    await shot(s, `sync-ask-${title.length}`)
    await ask.getByRole('button', { name: '맞추기', exact: true }).click()
    await expect(ask).toBeHidden({ timeout: 15_000 })
    await expect(d.getByRole('button', { name: '지금 맞추기' })).toBeVisible()
  }
  await expect(b.page.getByRole('list', { name: '함께 쓰는 컴퓨터' }).getByRole('listitem')).toHaveCount(1)
  await shot(b, 'sync-on')
  const list = (s: Pc): Promise<string[]> => s.page.evaluate(() => window.snotion.entries.list().then((l) => l.map((e) => e.id).sort()))
  await now(a)
  expect(await list(b)).toEqual(await list(a))

  // 편집기를 연 채로 다른 컴퓨터의 수정을 받는다
  await b.page.keyboard.press('Escape')
  await command(b, 'open_entry', IDS.e2)
  const body = b.page.locator('[data-body]')
  await expect(body.locator('[contenteditable="true"]')).toBeVisible()
  await a.page.evaluate(async (id) => { const e = await window.snotion.entries.get(id); await window.snotion.entries.update(id, { content: `${e!.content}\n\n맥에서 덧붙인 줄` }) }, IDS.e2)
  await now(a)
  await now(b)
  await expect(body).toContainText('맥에서 덧붙인 줄')

  // 편집기에서 쓰던 글은 맞추기 직전에 저장되어 함께 합쳐진다
  await body.locator('[contenteditable="true"]').click()
  await b.page.keyboard.press(process.platform === 'darwin' ? 'Meta+ArrowUp' : 'Control+Home')
  await b.page.keyboard.type('회사에서 쓰던 글 ')
  await a.page.evaluate(async (id) => { const e = await window.snotion.entries.get(id); await window.snotion.entries.update(id, { content: `${e!.content}\n\n한 줄 더` }) }, IDS.e2)
  await now(a)
  await now(b)
  await now(a)
  const read = (s: Pc): Promise<string> => s.page.evaluate((id) => window.snotion.entries.get(id).then((e) => e!.content), IDS.e2)
  expect(await read(a)).toContain('회사에서 쓰던 글')
  expect(await read(a)).toContain('한 줄 더')
  expect(await read(b)).toBe(await read(a))
  await expect(body).toContainText('한 줄 더')
})

test('같은 줄을 다르게 고치면 사본을 알리고 열 수 있다', async () => {
  const shared = join(root, 'shared')
  mkdirSync(shared)
  const [a, b] = await Promise.all([start('a'), start('b')])
  const id = await a.page.evaluate(() => window.snotion.entries.create({ title: '계획', content: '미정' }).then((e) => e.id))
  for (const s of [a, b]) await s.page.evaluate((p) => window.snotion.sync.enable(p), shared)
  await a.page.evaluate((x) => window.snotion.entries.update(x, { content: '1월' }), id)
  await b.page.evaluate((x) => window.snotion.entries.update(x, { content: '2월' }), id)
  await now(a)
  await now(b)
  await expect(b.page.getByText('두 컴퓨터에서 다르게 고쳤습니다: 계획 (충돌 사본)')).toBeVisible()
  const d = await dataSettings(b)
  await shot(b, 'sync-conflict')
  await d.getByRole('button', { name: '계획 (충돌 사본)' }).click()
  await expect(b.page.locator('[data-body]')).toContainText('1월')

  // 끄면 상태가 처음으로 돌아가고 기록은 남는다
  const again = await dataSettings(b)
  await again.getByRole('button', { name: '끄기', exact: true }).last().click()
  await b.page.getByRole('dialog', { name: '두 컴퓨터 맞추기를 끌까요?' }).getByRole('button', { name: '끄기' }).click()
  await expect(again.getByRole('button', { name: '다른 폴더 고르기…' })).toBeVisible()
  expect(await b.page.evaluate(() => window.snotion.entries.list().then((l) => l.filter((e) => e.title.startsWith('계획')).length))).toBe(2)
  await shot(b, 'sync-off')

  // 끈 동안 지운 것은 다시 켜도 돌아오지 않는다
  await b.page.evaluate(async () => {
    const copy = (await window.snotion.entries.list()).find((e) => e.title === '계획 (충돌 사본)')!
    await window.snotion.entries.remove([copy.id])
    await window.snotion.entries.purge([copy.id])
  })
  await again.getByRole('button', { name: '다시 켜기' }).click()
  await expect(again.getByRole('button', { name: '지금 맞추기' })).toBeVisible()
  await now(a)
  for (const s of [a, b]) expect(await s.page.evaluate(() => window.snotion.entries.list().then((l) => l.filter((e) => e.title.startsWith('계획')).length))).toBe(1)
})

test('첨부를 고쳐 저장하면 다른 앱에도 가고, 서로 다르게 고치면 사본을 알린다', async () => {
  const shared = join(root, 'shared')
  mkdirSync(shared)
  const [a, b] = await Promise.all([start('a'), start('b')])
  const id = await a.page.evaluate(async () => {
    const e = await window.snotion.entries.create({ title: '예산', content: '자료: [표](표.xlsx)' })
    await window.snotion.attachments.addBytes(e.id, new TextEncoder().encode('처음'), '표.xlsx', '')
    return e.id
  })
  for (const s of [a, b]) await s.page.evaluate((p) => window.snotion.sync.enable(p), shared)
  const dir = (name: string): string => join(root, name, 'attachments')
  const files = (name: string): string[] => readdirSync(dir(name), { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.xlsx')).map((f) => readFileSync(join(dir(name), f), 'utf8')).sort()
  /** 다른 프로그램에서 고쳐 저장한다. 저장이 끝난 지 조금 지났다 */
  const save = (name: string, text: string): void => {
    const f = join(dir(name), readdirSync(dir(name), { recursive: true, encoding: 'utf8' }).find((x) => x.endsWith('.xlsx'))!)
    writeFileSync(f, text)
    const t = Date.now() / 1000 - 10
    utimesSync(f, t, t)
  }
  expect(files('b')).toEqual(['처음'])
  save('a', '고친 표')
  await now(a)
  await now(b)
  expect(files('b')).toEqual(['고친 표'])
  expect(await b.page.evaluate(() => window.snotion.attachments.trash().then((l) => l.length))).toBe(1)

  save('a', '맥에서 고친 표')
  save('b', '사무실에서 고친 표')
  await now(a)
  await now(b)
  await expect(b.page.getByText('두 컴퓨터에서 다르게 고쳤습니다: 표 (충돌 사본).xlsx (예산)')).toBeVisible()
  const d = await dataSettings(b)
  await expect(d.getByText('다르게 고쳐 사본으로 남긴 것')).toBeVisible()
  await shot(b, 'sync-file-conflict')
  await d.getByRole('button', { name: '표 (충돌 사본).xlsx (예산)' }).click()
  await expect(b.page.locator('[data-body]')).toContainText('자료')
  await now(a)
  for (const [s, name] of [[a, 'a'], [b, 'b']] as const) {
    expect(files(name)).toEqual(['맥에서 고친 표', '사무실에서 고친 표'])
    expect(await s.page.evaluate((x) => window.snotion.attachments.list(x).then((l) => l.map((f) => f.fileName.normalize('NFC')).sort()), id)).toEqual(['표 (충돌 사본).xlsx', '표.xlsx'])
  }
})

test('쓰지 않는 컴퓨터를 빼고, 아직 못 빼면 까닭을 알리고, 돌아온 컴퓨터는 이어서 맞춘다', async () => {
  const shared = join(root, 'shared')
  mkdirSync(shared)
  const [first, b] = await Promise.all([start('a'), start('b')])
  const id = await b.page.evaluate(() => window.snotion.entries.create({ title: '회의', content: '회사에서 씀' }).then((e) => e.id))
  for (const s of [b, first]) await s.page.evaluate((p) => window.snotion.sync.enable(p), shared)
  await b.page.evaluate(() => window.snotion.sync.disable())
  const folder = join(shared, 'SNotion-Sync', 'devices')
  const slot = (await first.page.evaluate(() => window.snotion.sync.runNow())).peers[0]!.device

  // 이제 막 이어 폴더가 다 도착했는지 알 수 없다
  await (await dataSettings(first)).getByRole('button', { name: /^빼기/ }).click()
  const soon = first.page.getByRole('dialog', { name: '이 컴퓨터를 뺄까요?' })
  await soon.getByRole('button', { name: '빼기' }).click()
  await expect(soon.getByRole('alert')).toContainText('한 시간이 지나야 뺄 수 있습니다')
  await shot(first, 'sync-remove-soon')
  expect(existsSync(join(folder, slot))).toBe(true)
  // 한 시간 넘게 맞추고 있던 것으로 바꾸고 다시 켠다
  const config = join(await first.app.evaluate(({ app }) => app.getPath('userData')), 'sync.json')
  await first.app.close()
  writeFileSync(config, JSON.stringify({ ...JSON.parse(readFileSync(config, 'utf8')), since: new Date(Date.now() - 2 * 3_600_000).toISOString() }))
  const a = await start('a')

  // 더 새 버전의 컴퓨터가 올린 것에는 이 앱이 모르는 값이 있을 수 있어 빼지 않는다
  const head = join(folder, slot, 'head.json')
  const was = readFileSync(head, 'utf8')
  writeFileSync(head, JSON.stringify({ ...JSON.parse(was), knows: 99 }))
  const d = await dataSettings(a)
  const list = d.getByRole('list', { name: '함께 쓰는 컴퓨터' })
  await list.getByRole('button', { name: /^빼기/ }).click()
  const ask = a.page.getByRole('dialog', { name: '이 컴퓨터를 뺄까요?' })
  await expect(ask).toContainText('마지막 변경:')
  await expect(ask).toContainText('그 컴퓨터 안의 기록은 지우지 않습니다')
  await shot(a, 'sync-remove')
  await ask.getByRole('button', { name: '빼기' }).click()
  await expect(ask.getByRole('alert')).toContainText('이 컴퓨터의 앱을 업데이트한 뒤에 빼세요')
  await shot(a, 'sync-remove-no')
  expect(existsSync(head)).toBe(true)

  writeFileSync(head, was)
  await ask.getByRole('button', { name: '빼기' }).click()
  await expect(ask).toBeHidden()
  await expect(d.getByText('아직 이 컴퓨터뿐입니다.', { exact: false })).toBeVisible()
  expect(existsSync(join(folder, slot))).toBe(false)
  await shot(a, 'sync-removed')
  expect(await a.page.evaluate((x) => window.snotion.entries.get(x).then((e) => e?.content), id)).toBe('회사에서 씀')

  // 그 컴퓨터에서 다시 켜면 그동안 고친 것까지 이어진다
  await b.page.evaluate((x) => window.snotion.entries.update(x, { content: '회사에서 씀\n\n빠진 동안 덧붙임' }), id)
  const other = await dataSettings(b)
  await other.getByRole('button', { name: '다시 켜기' }).click()
  await expect(other.getByRole('button', { name: '지금 맞추기' })).toBeVisible()
  await now(a)
  await expect(list.getByRole('listitem')).toHaveCount(1)
  expect(await a.page.evaluate((x) => window.snotion.entries.get(x).then((e) => e?.content), id)).toContain('빠진 동안 덧붙임')
})

test('고장 난 컴퓨터는 오지 않은 첨부의 이름을 보고 한 번 더 확인한 뒤에 뺀다', async () => {
  const shared = join(root, 'shared')
  mkdirSync(shared)
  const [first, b] = await Promise.all([start('a'), start('b')])
  const id = await b.page.evaluate(() => window.snotion.entries.create({ title: '회의', content: '마지막 날 씀' }).then((e) => e.id))
  for (const p of [first, b]) await p.page.evaluate((x) => window.snotion.sync.enable(x), shared)
  const file = join(root, '계약서.txt')
  writeFileSync(file, '계약서')
  await b.page.evaluate(([entry, path]) => window.snotion.attachments.addFiles(entry!, [path!]), [id, file])
  await now(b)
  // 첨부 파일이 올라가기 전에 고장 났다
  const devices = join(shared, 'SNotion-Sync', 'devices')
  for (const x of readdirSync(devices)) rmSync(join(devices, x, 'files'), { recursive: true, force: true })
  await b.app.close()
  const config = join(await first.app.evaluate(({ app }) => app.getPath('userData')), 'sync.json')
  await first.app.close()
  writeFileSync(config, JSON.stringify({ ...JSON.parse(readFileSync(config, 'utf8')), since: new Date(Date.now() - 2 * 3_600_000).toISOString() }))
  const a = await start('a')
  const d = await dataSettings(a)
  await now(a)
  await d.getByRole('list', { name: '함께 쓰는 컴퓨터' }).getByRole('button', { name: /^빼기/ }).click()
  const ask = a.page.getByRole('dialog', { name: '이 컴퓨터를 뺄까요?' })
  await ask.getByRole('button', { name: '빼기' }).click()
  await expect(ask.getByRole('alert')).toContainText('파일이 오지 않은 첨부 1개')
  await expect(ask.getByRole('listitem')).toHaveText(['계약서.txt (회의)'])
  expect((await a.page.evaluate(() => window.snotion.sync.state())).peers).toHaveLength(1)
  await shot(a, 'sync-remove-loss')
  // 단추가 잠겼다 풀려도 키보드로 이어서 고를 수 있다
  const at = (): Promise<string | null | undefined> => a.page.evaluate(() => document.activeElement?.textContent)
  await expect.poll(at).toContain('계약서.txt (회의)')
  await a.page.keyboard.press('Tab')
  expect(await at()).toBe('취소')
  await a.page.keyboard.press('Tab')
  expect(await at()).toBe('버리고 빼기')
  await a.page.keyboard.press('Enter')
  await expect(ask).toBeHidden()
  await expect(d.getByText('아직 이 컴퓨터뿐입니다.', { exact: false })).toBeVisible()
  expect(await a.page.evaluate((x) => window.snotion.entries.get(x).then((e) => e?.content), id)).toBe('마지막 날 씀')
})

test('같은 기록을 양쪽에 열어 두고, 상대의 글을 받기 전에 다시 고쳐도 서로의 글이 남는다', async () => {
  const shared = join(root, 'shared')
  mkdirSync(shared)
  const [a, b] = await Promise.all([start('a'), start('b')])
  const id = await a.page.evaluate(() => window.snotion.entries.create({ title: '견적 비교', content: '맥 줄\n\n가운데\n\n회사 줄' }).then((e) => e.id))
  for (const s of [a, b]) await s.page.evaluate((p) => window.snotion.sync.enable(p), shared)
  const text = (s: Pc): Locator => s.page.locator('[data-body] [contenteditable="true"]')
  for (const s of [a, b]) {
    await command(s, 'open_entry', id)
    await expect(text(s)).toContainText('회사 줄')
  }
  const read = (s: Pc): Promise<string> => s.page.evaluate((x) => window.snotion.entries.get(x).then((e) => e!.content), id)
  const type = async (s: Pc, line: string, word: string): Promise<void> => {
    await text(s).locator('p', { hasText: line }).click()
    await s.page.keyboard.press('End')
    await s.page.keyboard.type(word)
    // 저절로 저장된 뒤에 맞춘다
    await expect.poll(() => read(s)).toContain(word)
  }
  await type(a, '맥 줄', ' 하나')
  await now(a)
  await type(b, '회사 줄', ' 셋')
  await now(b)
  await type(a, '맥 줄', ' 둘')
  await now(a)
  await now(b)
  for (const s of [a, b]) {
    await expect(text(s).locator('p')).toHaveText(['맥 줄 하나 둘', '가운데', '회사 줄 셋'])
    expect(await read(s)).toBe('맥 줄 하나 둘\n\n가운데\n\n회사 줄 셋')
    expect(await s.page.evaluate(() => window.snotion.entries.list().then((l) => l.length))).toBe(1)
  }
})

test('동기화 폴더로 데이터 폴더를 옮기려 하면 먼저 알린다', async () => {
  const cloud = join(root, 'Dropbox', '업무')
  mkdirSync(cloud, { recursive: true })
  const s = await start('a', true)
  await willPick(s, cloud)
  const d = await dataSettings(s)
  await d.getByRole('button', { name: '폴더 바꾸기…' }).click()
  const ask = s.page.getByRole('dialog', { name: '여러 컴퓨터가 함께 쓰는 폴더입니다' })
  await expect(ask).toContainText('Dropbox 안에 있는 폴더입니다')
  await shot(s, 'shared-folder')
  await ask.getByRole('button', { name: '취소' }).click()
  expect(existsSync(join(cloud, 'snotion.db'))).toBe(false)
  const closed = s.app.waitForEvent('close')
  await d.getByRole('button', { name: '폴더 바꾸기…' }).click()
  await ask.getByRole('button', { name: '그래도 옮기기' }).click()
  await closed
  expect(existsSync(join(cloud, 'snotion.db'))).toBe(true)
  const again = await start('a')
  await expect((await dataSettings(again)).getByRole('note')).toContainText('데이터 폴더가 Dropbox 안에 있습니다')
  expect(existsSync(join(cloud, '.snotion-in-use.json'))).toBe(true)
  await shot(again, 'shared-warning')
})

test('맞추기가 오래 멈추면 화면 위에 알리고, 다시 이어지면 사라진다', async () => {
  const shared = join(root, 'shared')
  mkdirSync(shared)
  const a = await start('a')
  const { page } = a
  const notice = page.getByRole('alert').filter({ hasText: '두 컴퓨터 맞추기가 멈췄습니다.' })
  /** 앱의 시계만 민다 */
  const later = (minutes: number): Promise<void> => a.app.evaluate((_, ms) => {
    const D = Date
    globalThis.Date = class extends D { constructor(...x: [number]) { if (x.length) super(...x); else super(D.now() + ms) } static override now(): number { return D.now() + ms } } as DateConstructor
  }, minutes * 60_000)
  await page.evaluate((p) => window.snotion.sync.enable(p), shared)
  const dir = join(shared, 'SNotion-Sync')
  renameSync(dir, `${dir}-x`)
  await page.evaluate(() => window.snotion.entries.create({ title: '끊긴 동안 쓴 기록', content: '본문' }))
  await now(a)
  await later(5)
  await now(a)
  await expect(notice).toHaveCount(0)
  await later(26)
  await now(a)
  await expect(notice).toContainText('동기화 폴더를 찾을 수 없습니다.')
  await expect(notice).toContainText(/올리지 못한 변경이 1개 있습니다\. 마지막으로 맞춘 때: (오늘|어제|내일) 오[전후] \d+:\d\d/)

  // 백업 알림과 함께 떠도 본문을 가리지 않는다
  const w = await a.app.browserWindow(page)
  await w.evaluate((x) => x.webContents.send('snotion:event', 'backup:changed', { warning: 'failing', reason: '폴더에 쓸 수 없습니다.', lastAt: null, lastKind: null, failedAt: null, second: null, fallback: false, attachmentsUnsaved: false }))
  const backup = page.getByRole('alert').filter({ hasText: '백업이 이어서 실패하고 있습니다.' })
  await expect(backup).toBeVisible()
  const [top, mid, main] = await Promise.all([backup, notice, page.locator('main')].map((x) => x.boundingBox()))
  expect(top!.y + top!.height).toBeLessThanOrEqual(mid!.y + 1)
  expect(mid!.y + mid!.height).toBeLessThanOrEqual(main!.y + 1)
  expect(main!.height).toBeGreaterThan(300)
  await shot(a, 'sync-stalled')
  await backup.getByRole('button', { name: '닫기' }).click()

  await notice.getByRole('button', { name: '설정 열기' }).click()
  await expect(page.getByRole('dialog', { name: '설정' }).getByRole('button', { name: '지금 맞추기' })).toBeVisible()
  await page.keyboard.press('Escape')
  await notice.getByRole('button', { name: '닫기' }).click()
  await expect(notice).toHaveCount(0)
  await now(a)
  await page.waitForTimeout(200)
  await expect(notice).toHaveCount(0)
  // 앱을 다시 켜면 또 알리고, 폴더가 돌아오면 저절로 사라진다
  await page.reload()
  await expect(notice).toBeVisible()
  renameSync(`${dir}-x`, dir)
  await now(a)
  await expect(notice).toHaveCount(0)
  expect(await page.evaluate(() => window.snotion.sync.state())).toMatchObject({ status: 'ok', pending: 0, stalled: null })
})
