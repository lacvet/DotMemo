/** 움직이는 설명서: 설정에서 열고, 재생하고, 파일로 저장한다. 어디에도 연결하지 않는다 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { type ElectronApplication, expect, type Page, test as base } from '@playwright/test'
import { CHAPTERS } from '../../src/guide/chapters'
import { launchApp } from './launch'

const SOURCE = resolve(import.meta.dirname, '../../src/renderer/public/moving-guide.html')
const test = base.extend<{ s: { app: ElectronApplication; page: Page; root: string } }>({
  // biome-ignore lint/correctness/noEmptyPattern: Playwright는 첫 인자가 구조 분해여야 한다
  s: async ({}, use) => {
    const root = mkdtempSync(join(tmpdir(), 'snotion-guide-'))
    mkdirSync(join(root, 'data'))
    const { app, page, errors } = await launchApp(join(root, 'data'))
    await page.waitForFunction(() => (window as { __snotionReady?: boolean }).__snotionReady)
    await page.keyboard.press('Escape')
    await page.getByRole('button', { name: '설정', exact: true }).first().click()
    await page.getByRole('navigation', { name: '설정 분류' }).getByRole('button', { name: '정보' }).click()
    await use({ app, page, root })
    await app.close()
    rmSync(root, { recursive: true, force: true })
    expect(errors).toEqual([])
  }
})
/** 설명서 창을 열고, 그 창이 부른 주소와 오류를 모은다 */
async function open({ app, page }: { app: ElectronApplication; page: Page }): Promise<{ guide: Page; calls: string[]; errors: string[] }> {
  const calls: string[] = []
  const errors: string[] = []
  const [guide] = await Promise.all([
    app.waitForEvent('window').then((w) => {
      w.on('request', (r) => { if (!/^(data|blob):/.test(r.url())) calls.push(r.url()) })
      w.on('pageerror', (e) => errors.push(String(e)))
      w.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
      return w
    }),
    page.getByRole('button', { name: '움직이는 설명서 보기' }).click()
  ])
  await guide.getByRole('heading', { name: 'DotMemo 움직이는 설명서' }).waitFor()
  return { guide, calls, errors }
}
const say = (p: Page): Promise<string> => p.locator('.say').innerText()
const at = (p: Page): Promise<number> => p.getByRole('slider', { name: '재생 위치' }).inputValue().then(Number)
/** 되살린 앱 화면에 보이는 글 */
const shown = (p: Page): Promise<string> => p.evaluate(() => {
  const frames = [...document.querySelectorAll<HTMLIFrameElement>('.monitor:not([hidden]) iframe')]
  return frames.map((f) => f.contentDocument?.body?.innerText ?? '').join('')
})
/** 앱이나, 스크롤 캡처 장처럼 다른 프로그램의 창(그림)이 보이는지 */
const drawn = (p: Page): Promise<boolean> => p.evaluate(() => {
  const frames = [...document.querySelectorAll<HTMLIFrameElement>('.monitor:not([hidden]) iframe')]
  return frames.some(({ contentDocument: d }) => !!d && (d.body.innerText.includes('DotMemo') || [...d.images].some((x) => x.naturalWidth > 0)))
})

test('설정에서 열어 재생하고 장면과 장을 옮긴다. 아무 데도 연결하지 않는다', async ({ s }) => {
  const { guide, calls, errors } = await open(s)
  await expect.poll(() => shown(guide)).toContain('DotMemo')
  const first = await say(guide)
  await guide.getByRole('button', { name: '재생', exact: true }).last().click()
  await expect.poll(() => at(guide)).toBeGreaterThan(400)
  await guide.keyboard.press('k')
  const stopped = await at(guide)
  await guide.waitForTimeout(300)
  expect(await at(guide)).toBe(stopped)
  await guide.keyboard.press('ArrowRight')
  await expect.poll(() => say(guide)).not.toBe(first)
  await guide.getByRole('button', { name: /재생 속도/ }).click()
  await expect(guide.getByRole('button', { name: '재생 속도 1.25배' })).toBeVisible()

  // 모든 장을 열어 화면이 그려지는지 본다
  const chapters = guide.getByRole('navigation').getByRole('button')
  expect(await chapters.count()).toBe(CHAPTERS.length)
  for (let i = 0; i < CHAPTERS.length; i++) {
    await chapters.nth(i).click()
    await expect(chapters.nth(i)).toHaveAttribute('aria-current', 'true')
    await expect.poll(() => at(guide)).toBeGreaterThan(0)
    await expect.poll(() => drawn(guide)).toBe(true)
  }
  // 앞으로 돌아가도 그때의 화면이 나온다
  await chapters.nth(2).click()
  await guide.keyboard.press('k')
  await guide.keyboard.press('End')
  await expect.poll(() => shown(guide)).toContain('시간을 정하지 않은 일')
  await guide.keyboard.press('Home')
  await expect.poll(() => shown(guide)).not.toContain('시간을 정하지 않은 일')

  // 들어 있는 오픈소스를 볼 수 있다
  await guide.getByRole('button', { name: '오픈소스 라이선스' }).click()
  await expect(guide.getByRole('dialog', { name: '오픈소스 라이선스' })).toContainText('rrweb')
  await guide.keyboard.press('Escape')
  await expect(guide.getByRole('dialog')).toHaveCount(0)

  // 기록에 닿을 길이 없다
  expect(await guide.evaluate(() => 'snotion' in window || 'require' in window)).toBe(false)
  expect(calls.filter((u) => !u.startsWith('file:'))).toEqual([])
  expect(errors).toEqual([])

  // 다시 누르면 새 창을 만들지 않는다
  await s.page.getByRole('button', { name: '움직이는 설명서 보기' }).click()
  expect(s.app.windows()).toHaveLength(2)
})

test('좁은 창과 어두운 화면에서도 자막이 보이고, 움직임을 줄이면 한 장씩 보인다', async ({ s }) => {
  const { guide, errors } = await open(s)
  await guide.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'dark' })
  const w = await s.app.browserWindow(guide)
  for (const [width, height] of [[420, 640], [900, 420], [1180, 820]] as const) {
    await w.evaluate((x, [a, b]) => x.setContentSize(a, b), [width, height] as const)
    await expect.poll(() => guide.evaluate(() => innerWidth)).toBe(width)
    for (const part of ['.say', '.controls', '.stage']) {
      await expect.poll(() => guide.locator(part).evaluate((e) => {
        const r = e.getBoundingClientRect()
        return r.width > 40 && r.height > 10 && r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight + 1 && r.right <= innerWidth + 1
      }), `${width}×${height} ${part}`).toBe(true)
    }
  }
  await expect(guide.getByRole('button', { name: '한 장씩 보기' })).toHaveAttribute('aria-pressed', 'true')
  await expect(guide.locator('.ring')).toBeVisible()
  expect(errors).toEqual([])
})

test('느린 PC에서도 재생이 늘어지지 않는다', async ({ s }) => {
  const { guide, errors } = await open(s)
  const cdp = await guide.context().newCDPSession(guide)
  // 한 번 그리는 데 100ms쯤 걸리게 한다
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 60 })
  await guide.keyboard.press('k')
  // 다른 시험이 함께 돌면 시작하는 데 5초가 넘기도 한다. 재는 것은 그 뒤부터다
  await expect.poll(() => at(guide), { timeout: 20_000 }).toBeGreaterThan(0)
  // 창 안에서 잰다. 시험이 말을 거는 시간은 넣지 않는다. 재생기와 같은 프레임의 시각을 쓴다:
  // performance.now()는 그리는 데 걸린 만큼 늦어, 500ms를 넘긴 프레임을 자를 때 재생기와 어긋난다
  const r = await guide.evaluate(async () => {
    const slider = document.querySelector<HTMLInputElement>('input[type=range]')!
    const frame = (): Promise<number> => new Promise(requestAnimationFrame)
    const start = await frame()
    const from = Number(slider.value)
    let last = start
    let clock = 0
    while (last - start < 5000) {
      const now = await frame()
      // 이보다 오래 멈추면 그 뒤부터 이어 간다
      clock += Math.min(now - last, 500)
      last = now
    }
    return { clock, film: Number(slider.value) - from }
  })
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 })
  expect(r.film / r.clock, JSON.stringify(r)).toBeGreaterThan(0.85)
  expect(errors).toEqual([])
})

test('파일 하나로 저장한다', async ({ s }) => {
  await s.app.evaluate(({ dialog }, d) => {
    dialog.showSaveDialog = (async (...a: { defaultPath?: string }[]) => {
      const name = a.at(-1)!.defaultPath!.split(/[\\/]/).at(-1)!
      return { canceled: false, filePath: `${d}/${name}` }
    }) as unknown as typeof dialog.showSaveDialog
  }, s.root)
  await s.page.getByRole('button', { name: '파일로 저장…' }).click()
  await expect(s.page.getByText('설명서를 저장했습니다.')).toBeVisible()
  expect(readFileSync(join(s.root, 'DotMemo 움직이는 설명서.html')).equals(readFileSync(SOURCE))).toBe(true)
})
