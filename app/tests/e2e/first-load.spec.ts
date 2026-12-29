/** 켤 때 읽는 코드의 양과, 떼어 낸 편집기 부품이 쓸 때 들어오는지 */
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { expect, type Page, test } from '@playwright/test'
import { launchApp } from './launch'

const renderer = resolve(import.meta.dirname, '../..', process.env['SNOTION_OUT'] || 'out', 'renderer')
/** 5.34.0 뒤에 목록 화면과 가끔 여는 창을 떼어 1,466KB가 되었다. 도구 하나가 늘릴 수 있는 것은 20KB까지다. 넘으면 무엇이 딸려 들어왔는지 먼저 본다 */
const FIRST_JS = 1_500_000

/** 지금까지 화면이 읽은 스크립트. 켜기 전에 읽은 것도 알려 준다 */
async function scriptsOf(page: Page): Promise<Set<string>> {
  const seen = new Set<string>()
  const cdp = await page.context().newCDPSession(page)
  cdp.on('Debugger.scriptParsed', ({ url }) => { if (/\/assets\/[^/]+\.js$/.test(url)) seen.add(url.split('/').at(-1)!) })
  await cdp.send('Debugger.enable')
  return seen
}
const code = '```js\nconst answer = 42\n```\n\n```없는말\nconst x = 1\n```\n\n본문'

test('첫 화면은 정한 크기 안에서 뜨고, 코드 색과 원문 편집기는 쓸 때 읽는다', async () => {
  const entry = [...readFileSync(join(renderer, 'index.html'), 'utf8').matchAll(/(?:src|href)="\.\/(assets\/[^"]+\.js)"/g)].map((m) => m[1]!)
  expect(entry.length).toBeGreaterThan(0)
  expect(entry.reduce((n, f) => n + statSync(join(renderer, f)).size, 0)).toBeLessThan(FIRST_JS)

  // prosemirror-model은 읽힐 때 자기 파일 전체를 다시 훑게 한다. 큰 파일에 합쳐지면 켤 때마다 그만큼 늦는다
  const heavy = entry.filter((f) => /Error\([`'"]\/[`'"]\)/.test(readFileSync(join(renderer, f), 'utf8')))
  expect(heavy).toHaveLength(1)
  expect(statSync(join(renderer, heavy[0]!)).size).toBeLessThan(80_000)
  // 화면 글꼴은 압축을 푼 채로 들어 있다
  const styles = readdirSync(join(renderer, 'assets')).filter((f) => f.endsWith('.css')).map((f) => readFileSync(join(renderer, 'assets', f), 'utf8')).join('')
  const fonts = [...styles.matchAll(/url\(\.\/(IBMPlexSansKR-[^)]+)\) format\("(\w+)"\)/g)]
  expect(fonts.map((m) => m[2])).toEqual(['truetype', 'truetype', 'truetype', 'truetype'])
  for (const m of fonts) expect(existsSync(join(renderer, 'assets', m[1]!)), m[1]).toBe(true)

  const dir = mkdtempSync(join(tmpdir(), 'snotion-first-'))
  const { app, page, errors } = await launchApp(dir)
  const command = (id: string, arg?: string): Promise<void> =>
    app.evaluate(({ BrowserWindow }, c) => BrowserWindow.getAllWindows()[0]!.webContents.send('snotion:event', 'command', c), { id, arg })
  try {
    await page.waitForFunction(() => (window as { __snotionReady?: boolean }).__snotionReady)
    await expect(page.getByRole('tab').first()).toBeVisible()
    const scripts = await scriptsOf(page)
    const has = (name: RegExp): boolean => [...scripts].some((f) => name.test(f))
    const first = entry.map((f) => f.split('/').at(-1)!)
    // 뜨고 1.2초 뒤에는 목록 화면을 미리 읽는다. 그 화면이 쓰는 것 말고는 아무것도 더 읽지 않는다
    const ahead = new Set<string>()
    const follow = (f: string): void => {
      if (ahead.has(f)) return
      ahead.add(f)
      for (const m of readFileSync(join(renderer, 'assets', f), 'utf8').matchAll(/(?:from|import)\s*["'`]\.\/([^"'`]+\.js)["'`]/g)) follow(m[1]!)
    }
    follow(readdirSync(join(renderer, 'assets')).find((f) => /^CollectionView-.*\.js$/.test(f))!)
    expect(first.filter((f) => !scripts.has(f))).toEqual([])
    await expect.poll(() => has(/^CollectionView-/)).toBe(true)
    expect([...scripts].filter((f) => !first.includes(f) && !ahead.has(f))).toEqual([])
    expect(await page.evaluate(() => document.fonts.ready.then((f) => [...f].filter((x) => /Plex/.test(x.family)).map((x) => `${x.weight} ${x.status}`)))).toEqual(['400 loaded', '500 loaded', '600 loaded', '700 loaded'])

    const id = await page.evaluate((c) => window.snotion.entries.create({ title: '코드', content: c }).then((e) => e.id), code)
    await command('open_entry', id)
    const body = page.locator('[data-body]')
    await expect(body.locator('.hljs-keyword')).toHaveText('const')
    await expect(body.locator('.hljs-number')).toHaveText('42')
    expect([has(/^code-color-/), has(/^source-(?!view)/)]).toEqual([true, false])

    // 읽는 동안에도 쓰던 글을 잃지 않는다
    await body.locator('.prose p').last().click()
    await page.keyboard.press('End')
    await page.keyboard.type(' 이어 쓰기')
    await command('source_mode')
    await page.keyboard.type('!')
    await expect(body.locator('.cm-content')).toContainText('본문 이어 쓰기')
    await expect(body.locator('.cm-content')).toBeFocused()
    expect(has(/^source-(?!view)/)).toBe(true)
    await command('source_mode')
    await expect(body.locator('.prose')).toContainText('본문 이어 쓰기')
    await expect(body.locator('.hljs-keyword')).toHaveText('const')
    await expect.poll(() => page.evaluate((e) => window.snotion.entries.get(e).then((x) => x!.content.replace('!', '')), id)).toBe(`${code} 이어 쓰기`)
    expect(errors).toEqual([])
  } finally {
    await app.close()
    rmSync(dir, { recursive: true, force: true })
  }
})
