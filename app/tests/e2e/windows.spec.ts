/** 윈도우에서만 다른 화면. 화면은 preload가 알려 주는 platform으로 나뉘므로, 빌드 결과의 복사본에서 그 값만 바꿔 실행한다 */
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { type ElectronApplication, expect, type Page, test as base } from '@playwright/test'
import { createLegacyData } from '../legacy-fixture'
import { launchApp } from './launch'

type Platform = 'win32' | 'darwin'
const test = base.extend<{ start: (platform: Platform) => Promise<{ app: ElectronApplication; page: Page }> }>({
  // biome-ignore lint/correctness/noEmptyPattern: Playwright는 첫 인자가 구조 분해여야 한다
  start: async ({}, use, info) => {
    const root = mkdtempSync(join(tmpdir(), 'snotion-windows-'))
    // node_modules를 찾을 수 있게 앱 폴더 안의 시험 결과 폴더에 둔다
    const out = info.outputPath('out')
    let app: ElectronApplication | undefined
    let errors: string[] = []
    await use(async (platform) => {
      cpSync(resolve(import.meta.dirname, '../..', process.env['SNOTION_OUT'] ?? 'out'), out, { recursive: true })
      const preload = join(out, 'preload/index.cjs')
      const code = readFileSync(preload, 'utf8')
      expect(code.split('platform: process.platform')).toHaveLength(2)
      writeFileSync(preload, code.replace('platform: process.platform', `platform: '${platform}'`))
      const data = join(root, 'data')
      mkdirSync(data)
      createLegacyData(data)
      const s = await launchApp(data, [], out)
      ;({ app, errors } = s)
      s.page.setDefaultTimeout(8000)
      await s.page.waitForFunction(() => (window as { __snotionReady?: boolean }).__snotionReady)
      await s.page.setViewportSize({ width: 1280, height: 800 })
      return s
    })
    await app?.close()
    rmSync(root, { recursive: true, force: true })
    rmSync(out, { recursive: true, force: true })
    expect(errors).toEqual([])
  }
})
/** 왼쪽 위 아이콘과 이름, 그 옆 단추, 아래 메뉴 아이콘의 자리 */
const head = (p: Page) => p.getByRole('navigation', { name: '사이드바' }).evaluate((nav) => {
  const img = nav.querySelector('img')!
  const text = img.nextElementSibling as HTMLElement
  const today = [...nav.querySelectorAll('button')].find((b) => b.textContent?.startsWith('오늘'))!
  const box = (e: Element): DOMRect => e.getBoundingClientRect()
  return {
    shown: box(img).width > 0, icon: box(img).left, size: box(img).width, menu: box(today.querySelector('svg')!).left, loaded: img.naturalWidth > 0,
    text: text.textContent, cut: text.scrollWidth > text.clientWidth, gap: box(nav.querySelector('[aria-label^="사이드바 닫기"]')!).left - box(text).right,
    hidden: !!img.closest('[aria-hidden="true"]'), drag: getComputedStyle(img).getPropertyValue('-webkit-app-region')
  }
})

test('윈도우에서는 사이드바 왼쪽 위에 아이콘과 이름을 보이고, 좁혀도 단추와 겹치지 않는다', async ({ start }) => {
  const { page: p } = await start('win32')
  const brand = { shown: true, loaded: true, size: 18, text: 'DotMemo', cut: false, hidden: true, drag: 'drag' }
  const wide = await head(p)
  expect(wide).toMatchObject(brand)
  expect(wide.icon).toBe(wide.menu)
  expect(wide.gap).toBeGreaterThanOrEqual(0)
  // 화면 읽기 프로그램에는 이름이 나오지 않는다
  await expect(p.getByRole('navigation', { name: '사이드바' }).getByRole('img')).toHaveCount(0)
  const edge = p.getByRole('separator', { name: '사이드바 폭' })
  await edge.focus()
  await expect.poll(async () => { await p.keyboard.press('ArrowLeft'); return edge.getAttribute('aria-valuenow') }).toBe(await edge.getAttribute('aria-valuemin'))
  const narrow = await head(p)
  expect(narrow).toMatchObject(brand)
  expect(narrow.icon).toBe(wide.icon)
  expect(narrow.gap).toBeGreaterThanOrEqual(0)

  // 나란히 보기에서도 사이드바는 하나라 이름도 하나다
  const tree = p.getByRole('tree')
  await tree.getByRole('treeitem', { name: '설계 문서', exact: true }).click()
  await tree.getByRole('treeitem', { name: 'ORB 업무', exact: true }).press('ArrowRight')
  await tree.getByRole('treeitem', { name: '주간 회의', exact: true }).click({ button: 'right' })
  await p.getByRole('menuitem', { name: '옆에 나란히 열기' }).click()
  await expect(p.getByRole('textbox', { name: '제목', exact: true })).toHaveCount(2)
  expect(await head(p)).toMatchObject(brand)
  await expect(p.getByText('DotMemo', { exact: true })).toHaveCount(1)

  await p.getByRole('button', { name: /^사이드바 닫기/ }).click()
  await expect(p.getByText('DotMemo', { exact: true })).toHaveCount(0)
})
test('맥에서는 창 단추 자리를 비워 둔다', async ({ start }) => {
  const { page: p } = await start('darwin')
  expect(await head(p)).toMatchObject({ shown: false, size: 0 })
  await expect(p.getByText('DotMemo', { exact: true })).toBeHidden()
})
test('연결을 허용한 서버를 설정에서 보고 취소한다', async ({ start }) => {
  const { app, page: p } = await start('win32')
  await p.evaluate(() => window.snotion.settings.set('v5_link_servers', '["nas-1","filesrv"]'))
  const w = await app.browserWindow(p)
  await w.evaluate((x) => x.webContents.send('snotion:event', 'command', { id: 'settings' }))
  const d = p.getByRole('dialog', { name: '설정' })
  await d.getByLabel('설정 찾기').fill('공유 폴더')
  await expect(d.getByText('연결을 허용한 서버')).toBeVisible()
  await d.getByRole('button', { name: 'nas-1 허용 취소' }).click()
  await expect(d.getByRole('button', { name: 'nas-1 허용 취소' })).toHaveCount(0)
  expect(await p.evaluate(() => window.snotion.settings.all().then((s) => s['v5_link_servers']))).toBe('["filesrv"]')
  await d.getByRole('button', { name: 'filesrv 허용 취소' }).click()
  await expect(d.getByText('허용한 서버가 없습니다.')).toBeVisible()
})
