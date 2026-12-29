import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { type ElectronApplication, expect, type Page, test } from '@playwright/test'
import { LANGS } from '../../src/shared/i18n/langs'
import { coveredIn, cutIn, hangulIn, run, sayer } from './language-walk'
import { launchApp } from './launch'
import { ARGS, stand } from './record-rig'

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
const shots = process.env['SNOTION_SHOTS']
const windows = async (name: string): Promise<Page[]> => {
  const find = (): Page[] => app!.windows().filter((w) => w.url().includes(`#${name}`))
  await expect.poll(() => find().length, { timeout: 15_000 }).toBeGreaterThan(0)
  for (const w of find()) await w.waitForLoadState('domcontentloaded')
  await find()[0]!.waitForTimeout(500)
  return find()
}

for (const { id } of LANGS.filter((x) => x.id !== 'ko')) {
  /** 창마다 남은 한글과 칸을 넘친 글 */
  const left: Record<string, string[]> = {}
  const look = async (w: Page, name: string): Promise<void> => {
    if (shots) await w.screenshot({ path: join(shots, `${id}-${name}.png`) }).catch(() => {})
    const x = [...await hangulIn(w), ...await cutIn(w), ...await coveredIn(w)]
    if (x.length) left[name] = x
  }
  /** 고르는 단추와 펼치는 단추를 하나씩 눌러 본다 */
  const press = async (w: Page, name: string): Promise<void> => {
    await look(w, name)
    const picks = w.locator('[role=radio]:visible, [role=tab]:visible, [role=toolbar] button[aria-pressed]:visible')
    for (let i = 0; i < Math.min(await picks.count(), 40); i++) {
      if (!(await picks.nth(i).click({ timeout: 500 }).then(() => true, () => false))) continue
      // 전문가 모드의 판처럼 쓸 때 읽는 것이 있다. 그려지기 전에 보면 지나친다
      await w.waitForTimeout(250)
      await look(w, `${name}-${i}`)
    }
    const menus = w.locator('button[aria-haspopup]:visible')
    for (let i = 0; i < Math.min(await menus.count(), 20); i++) {
      if (!(await menus.nth(i).click({ timeout: 500 }).then(() => true, () => false))) continue
      await w.waitForTimeout(80)
      await look(w, `${name}-menu-${i}`)
      await w.keyboard.press('Escape')
    }
  }
  test(`${id}: 캡처와 녹화 창에 한글이 남거나 글이 넘치지 않는다`, async () => {
    process.env['SNOTION_SYSTEM_LANG'] = id
    const s = await launchApp(dir, ARGS)
    app = s.app
    await s.page.waitForFunction(() => (window as { __snotionReady?: boolean }).__snotionReady)
    await stand(app)
    await s.page.evaluate(() => void window.snotion.record.start('region').catch(() => {}))
    const [bar] = await windows('record/bar')
    await look(bar!, 'record-bar')
    for (const [i, w] of (await windows('record/area')).entries()) await look(w, `record-area-${i}`)
    await bar!.keyboard.press('Escape').catch(() => {})
    await s.page.evaluate(() => void window.snotion.capture.start('palette').catch(() => {}))
    for (const [i, w] of (await windows('capture/cover')).entries()) await look(w, `capture-${i}`)
    expect(left).toEqual({})
  })
  test(`${id}: 녹음하는 화면과 개인정보 확인에 한글이 남거나 글이 넘치지 않는다`, async () => {
    process.env['SNOTION_SYSTEM_LANG'] = id
    const say = sayer(id)
    const { app: a, page } = await launchApp(dir, ARGS)
    app = a
    await page.waitForFunction(() => (window as { __snotionReady?: boolean }).__snotionReady)
    await page.evaluate(() => window.snotion.settings.setMany({ onboarding_completed: 'true', last_seen_version: '99.0.0' }))
    const entry = await page.evaluate(() => window.snotion.entries.create({ title: 'Price review', content: 'Card 4242-4242-4242-4242, phone 010-0000-1234\n' }).then((e) => e.id))
    await run(a, 'open_entry', entry)
    const phase = (): Promise<string | null> => page.evaluate(() => window.snotion.voice.live().then((x) => x?.live.phase ?? null))
    await page.getByRole('button', { name: say('녹음하며 쓰기') }).click()
    // 처음 한 번은 상대에게 알리라는 안내가 먼저 나온다
    await page.getByRole('dialog').waitFor()
    await look(page, 'voice-told')
    await page.getByRole('dialog').getByRole('button').last().click()
    await expect.poll(phase, { timeout: 15_000 }).toBe('live')
    const strip = page.getByRole('region', { name: say('회의 녹음'), exact: true })
    await expect(strip).toBeVisible()
    await page.waitForTimeout(1500)
    await look(page, 'voice-live')
    await strip.getByRole('button', { name: say('끝내기') }).click()
    await expect.poll(phase, { timeout: 15_000 }).toBe(null)
    const deck = page.getByRole('region', { name: say('회의 녹음 듣기') })
    await expect(deck).toBeVisible()
    await press(page, 'voice-deck')
    await run(a, 'export', entry)
    await page.getByRole('dialog').getByRole('button', { name: say('내보내기…') }).click()
    await page.waitForTimeout(500)
    await look(page, 'privacy')
    await expect(page.getByText('4242-XXXX-XXXX-4242').or(page.getByRole('checkbox', { name: say('카드번호') })).first()).toBeVisible()
    expect(left).toEqual({})
  })
  for (const tool of ['paint', 'video'] as const) test(`${id}: ${tool} 편집기에 한글이 남거나 글이 넘치지 않는다`, async () => {
    test.setTimeout(120_000)
    process.env['SNOTION_SYSTEM_LANG'] = id
    const s = await launchApp(dir, [...ARGS, `--tool=${tool}`, resolve(tool === 'paint' ? 'build/icon.png' : 'tests/fixtures/video/clip.mp4')])
    app = s.app
    const [w] = await windows(`${tool}/editor`)
    await w!.waitForFunction((t) => (window as unknown as Record<string, { state: { getState(): { ready: boolean } } } | undefined>)[`${t}Rig`]?.state.getState().ready, tool)
    await press(w!, tool)
    if (tool === 'paint') {
      // 되돌리기 목록의 이름과 거절하는 까닭은 작업자가 적는다
      await w!.evaluate(async () => { const { paint } = window.paintRig; await paint.layers.add(); await paint.page.flip(true); await paint.page.turn(1) })
      await look(w!, 'paint-steps')
      expect(await w!.evaluate(() => window.paintRig.state.getState().doc!.steps.length)).toBeGreaterThan(1)
    }
    expect(left).toEqual({})
  })
}
