import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { type ElectronApplication, expect, type Page, test } from '@playwright/test'
import { LANG_KEY, type Lang, LANGS } from '../../src/shared/i18n/langs'
import { bumpIn, coveredIn, cutIn, fill, hangulIn, run, sayer, walk } from './language-walk'
import { launchApp } from './launch'

let dir = ''
let app: ElectronApplication | null = null
const system = process.env['SNOTION_SYSTEM_LANG']
test.beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'snotion-lang-')) })
test.afterEach(async () => {
  process.env['SNOTION_SYSTEM_LANG'] = system
  await app?.close().catch(() => {})
  app = null
  rmSync(dir, { recursive: true, force: true })
})
/** 컴퓨터의 언어를 정하고 켠다 */
async function start(as: string): Promise<Page> {
  process.env['SNOTION_SYSTEM_LANG'] = as
  const s = await launchApp(dir)
  app = s.app
  await s.page.waitForFunction(() => (window as { __snotionReady?: boolean }).__snotionReady)
  return s.page
}
const stop = async (): Promise<void> => { await app!.close(); app = null }
const choose = (page: Page, to: Lang | 'system'): Promise<void> => page.evaluate(([k, v]) => window.snotion.settings.set(k!, v!), [LANG_KEY, to])
/** 운영체제 메뉴의 글 */
const menu = (): Promise<string[]> => app!.evaluate(({ Menu }) => {
  const read = (m: Electron.Menu): string[] => m.items.flatMap((x) => [x.label, ...(x.submenu ? read(x.submenu) : [])])
  return read(Menu.getApplicationMenu()!)
})
const htmlLang = (page: Page): Promise<string> => page.evaluate(() => document.documentElement.lang)

test('새로 설치하면 컴퓨터의 언어로 나오고, 모르는 언어면 영어로 나온다', async () => {
  const page = await start('vi-VN')
  expect(await htmlLang(page)).toBe('vi')
  await expect(page.getByText(sayer('vi')('달력')).first()).toBeVisible()
  expect(await page.evaluate(async (k) => (await window.snotion.settings.all())[k], LANG_KEY)).toBe('system')
  await stop()
  // 시스템 언어를 따르기로 두었으므로 컴퓨터의 언어가 바뀌면 함께 바뀐다
  const next = await start('fr-FR,de-DE')
  expect(await htmlLang(next)).toBe('en')
  await expect(next.getByText(sayer('en')('달력')).first()).toBeVisible()
})

test('쓰던 데이터는 컴퓨터가 영어여도 한국어로 나온다', async () => {
  await start('ko')
  await stop()
  // 5.22.0 앞의 데이터에는 언어 설정이 없다
  const db = new DatabaseSync(join(dir, 'snotion.db'))
  db.prepare('DELETE FROM app_settings WHERE key = ?').run(LANG_KEY)
  db.close()
  const page = await start('en-US')
  expect(await htmlLang(page)).toBe('ko')
  await expect(page.getByText('달력').first()).toBeVisible()
  expect(await page.evaluate(async (k) => (await window.snotion.settings.all())[k], LANG_KEY)).toBeFalsy()
})

test('켠 채로 언어를 바꾸면 화면, 메뉴, 따로 뜬 창이 바뀌고 쓴 글은 그대로다', async () => {
  const page = await start('ko')
  const before = await page.evaluate(async () => {
    const { entries, projects } = window.snotion
    const p = await projects.create({ name: '달력 만들기', color: '#4F6BED' })
    const e = await entries.create({ title: '설정 회의', entryDate: '2026-03-02', projectId: p.id, tags: ['업무/회의'], content: '# 결정 사항\n\n- [ ] 보고서 쓰기 >2026-03-05\n' })
    return JSON.stringify([await entries.list({}), await projects.list(), await entries.get(e.id)])
  })
  const [memo] = await Promise.all([app!.waitForEvent('window'), run(app!, 'quick_capture')])
  await memo.waitForLoadState('domcontentloaded')
  await expect.poll(() => hangulIn(memo).then((x) => x.length)).toBeGreaterThan(0)
  for (const l of LANGS.map((x) => x.id).filter((x) => x !== 'ko')) {
    await choose(page, l)
    const say = sayer(l)
    await expect(page.getByText(say('달력'), { exact: true }).first()).toBeVisible()
    await expect.poll(menu).toContain(say('도움말'))
    await expect.poll(() => htmlLang(memo)).toBe(l)
    await expect.poll(() => hangulIn(memo)).toEqual([])
  }
  await choose(page, 'ko')
  await expect(page.getByText('달력', { exact: true }).first()).toBeVisible()
  await expect.poll(menu).toContain('도움말')
  expect(await page.evaluate(async () => { const { entries, projects } = window.snotion; const list = await entries.list({}); return JSON.stringify([list, await projects.list(), await entries.get(list.find((x) => x.title === '설정 회의')!.id)]) })).toBe(before)
})

for (const { id } of LANGS.filter((x) => x.id !== 'ko')) test(`${id}: 모든 화면과 설정에 한글이 남거나 글이 잘리지 않는다`, async () => {
  test.setTimeout(60_000)
  const page = await start(id)
  await page.evaluate(() => window.snotion.settings.setMany({ onboarding_completed: 'true', last_seen_version: '99.0.0' }))
  await fill(page)
  await page.reload()
  await page.waitForFunction(() => (window as { __snotionReady?: boolean }).__snotionReady)
  const left: Record<string, string[]> = {}
  await walk(app!, page, async (name) => { const x = [...await hangulIn(page), ...await cutIn(page), ...await coveredIn(page), ...await bumpIn(page)]; if (x.length) left[name] = x })
  expect(left).toEqual({})
  expect((await menu()).filter((x) => /[가-힣]/.test(x))).toEqual([])
})
