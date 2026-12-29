/** 사내 모드와 오픈소스 라이선스 화면. 정책 파일은 SNOTION_POLICY로 시험용 자리를 더해 본다(조이기만 한다) */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { type ElectronApplication, expect, type Locator, type Page, test as base } from '@playwright/test'
import { launchApp } from './launch'

interface Session {
  app: ElectronApplication
  page: Page
}
const test = base.extend<{
  root: string
  start: (policy?: string) => Promise<Session>
}>({
  // biome-ignore lint/correctness/noEmptyPattern: playwright는 첫 인자를 구조 분해로만 받는다
  root: async ({}, use) => {
    const root = mkdtempSync(join(tmpdir(), 'snotion-company-'))
    mkdirSync(join(root, 'data'))
    await use(root)
    rmSync(root, { recursive: true, force: true })
  },
  start: async ({ root }, use) => {
    const open: Awaited<ReturnType<typeof launchApp>>[] = []
    await use(async (policy) => {
      if (policy !== undefined) writeFileSync(join(root, 'policy.json'), policy)
      process.env['SNOTION_POLICY'] = join(root, 'policy.json')
      const s = await launchApp(join(root, 'data')).finally(() => delete process.env['SNOTION_POLICY'])
      open.push(s)
      await s.page.waitForFunction(() => (window as { __snotionReady?: boolean }).__snotionReady)
      return s
    })
    for (const s of open) await s.app.close()
    expect(open.flatMap((s) => s.errors)).toEqual([])
  }
})
const shot = async (page: Page, name: string): Promise<void> => {
  if (!process.env['SNOTION_SHOTS']) return
  await page.waitForTimeout(400)
  await page.screenshot({
    path: join(process.env['SNOTION_SHOTS'], `${name}.png`)
  })
}
const openSettings = async ({ app, page }: Session, section: string): Promise<Locator> => {
  await (await app.browserWindow(page)).evaluate((w) => w.webContents.send('snotion:event', 'command', { id: 'settings' }))
  const d = page.getByRole('dialog', { name: '설정' })
  await d.getByRole('navigation', { name: '설정 분류' }).getByRole('button', { name: section, exact: true }).click()
  return d
}
const saveTo = (app: ElectronApplication, dir: string): Promise<void> =>
  app.evaluate(({ dialog }, d) => {
    dialog.showSaveDialog = (async (...a: unknown[]) => ({
      canceled: false,
      filePath: `${d}/${(a.at(-1) as { defaultPath: string }).defaultPath.split(/[\\/]/).at(-1)}`
    })) as typeof dialog.showSaveDialog
  }, dir)
const visit = (page: Page, url: string): Promise<void> => page.evaluate((u) => window.snotion.app.openExternal(u), url)

test('사내 모드를 켜면 바깥 주소는 보여 주기만 하고, 더한 사내 주소는 연다', async ({ start }) => {
  const s = await start()
  const { app, page } = s
  await visit(page, 'https://example.com/a?b=1')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  const d = await openSettings(s, '사내 모드')
  await expect(d.getByText('사설 IP와 점 없는 이름')).toHaveCount(0)
  await d.getByRole('switch', { name: '사내 모드' }).click()
  await expect(page.getByRole('button', { name: '사내 모드 설정', includeHidden: true })).toBeVisible()
  await d.getByLabel('더할 사내 도메인').fill('com')
  await page.keyboard.press('Enter')
  await expect(d.getByRole('alert')).toContainText('점이 있는 도메인')
  await d.getByLabel('더할 사내 도메인').fill('https://wiki.corp.example/x')
  await page.keyboard.press('Enter')
  await expect(d.getByRole('button', { name: 'wiki.corp.example 빼기' })).toBeVisible()
  await shot(page, 'company-on')
  await page.keyboard.press('Escape')

  for (const u of ['https://wiki.corp.example/a', 'http://groupware/', 'http://192.168.0.2/', 'mailto:a@b.example']) await visit(page, u)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await visit(page, 'https://example.com/a?b=1')
  const blocked = page.getByRole('dialog', { name: '바깥 주소입니다' })
  await expect(blocked).toContainText('https://example.com/a?b=1')
  await shot(page, 'company-link')
  await blocked.getByRole('button', { name: '주소 복사' }).click()
  await expect(blocked).toHaveCount(0)
  expect(await app.evaluate(({ clipboard }) => clipboard.readText())).toBe('https://example.com/a?b=1')
  // 화면이 스스로 여는 새 창도 같은 길을 지난다
  await page.evaluate(() => void window.open('https://example.com/new'))
  await expect(blocked).toContainText('https://example.com/new')
  await page.keyboard.press('Escape')

  await page.getByRole('button', { name: '사내 모드 설정' }).click()
  await d.getByRole('switch', { name: '사내 모드' }).click()
  await expect(page.getByRole('button', { name: '사내 모드 설정', includeHidden: true })).toHaveCount(0)
})

test('막은 연결을 세고, 점검은 여섯 가지 길이 모두 막혔는지 알려 준다. 요약을 HTML로 저장한다', async ({ start, root }) => {
  const s = await start()
  await s.app.evaluate(() => fetch('http://192.0.2.7:8080/secret?token=1').catch(() => null))
  const d = await openSettings(s, '사내 모드')
  await expect(d.getByText('1건')).toBeVisible()
  await d.getByRole('button', { name: '막은 연결 보기' }).click()
  await expect(d.getByRole('list', { name: '막은 연결' })).toContainText('192.0.2.7:8080')
  await expect(d).not.toContainText('token')
  await d.getByRole('button', { name: '지금 점검' }).click()
  await expect(d.getByText('6가지 길로 보내 봤고 모두 막혔습니다.')).toBeVisible()
  await expect(d.getByText('1건')).toBeVisible()
  await shot(s.page, 'company-check')
  await d.getByRole('button', { name: '요약 보기' }).click()
  const r = s.page.getByRole('dialog', { name: '보안 요약' })
  await expect(r.getByRole('region', { name: '연결' })).toContainText('192.0.2.7:8080')
  await expect(r.getByRole('region', { name: '오픈소스' })).toContainText(/MIT \d{3}/)
  await shot(s.page, 'company-report')
  await saveTo(s.app, root)
  await r.getByRole('button', { name: 'HTML로 저장…' }).click()
  await expect(s.page.getByText('보안 요약을 저장했습니다.')).toBeVisible()
  const html = readFileSync(join(root, 'DotMemo 보안 요약.html'), 'utf8')
  expect(html).toMatch(/SHA-256<\/th><td>[\da-f]{64}/)
  expect(html).toContain(join(root, 'data'))
  expect(html).not.toContain('token')
})

test('정책 파일이 정한 것은 바꿀 수 없고, 파일이 바뀌면 다시 읽는다', async ({ start, root }) => {
  const s = await start(
    '{"version":1,"companyMode":"on","openLinks":"internal","internalHosts":["*.corp.example"],"contact":"정보보안팀 1234","printing":"off"}'
  )
  const { app, page } = s
  await expect(page.getByRole('button', { name: '사내 모드 설정' })).toBeVisible()
  const d = await openSettings(s, '사내 모드')
  await expect(d.getByRole('switch', { name: '사내 모드' })).toBeDisabled()
  await expect(d.getByText('회사에서 정했습니다. 문의: 정보보안팀 1234')).toHaveCount(2)
  await expect(d.getByText('이 버전이 모르는 항목: printing')).toBeVisible()
  await expect(d.getByLabel('더할 사내 도메인')).toHaveCount(0)
  await shot(page, 'company-policy')
  // 화면을 거치지 않아도 저장하지 않는다
  for (const [k, v] of [
    ['v5_company_mode', 'false'],
    ['v5_company_hosts', '["example.com"]']
  ] as const)
    expect(
      await page.evaluate(
        ([key, value]) =>
          window.snotion.settings.set(key!, value!).then(
            () => '저장함',
            (e: Error) => e.message
          ),
        [k, v]
      )
    ).toContain('문의: 정보보안팀 1234')
  await page.keyboard.press('Escape')

  writeFileSync(join(root, 'policy.json'), '{"version":1,')
  await app.evaluate(({ app: a }) => a.emit('browser-window-focus'))
  const again = await openSettings(s, '사내 모드')
  await expect(again.getByText('JSON 형식이 아닙니다')).toBeVisible()
  await expect(again.getByRole('switch', { name: '사내 모드' })).toBeChecked()
  rmSync(join(root, 'policy.json'))
  await app.evaluate(({ app: a }) => a.emit('browser-window-focus'))
  await expect(again.getByRole('switch', { name: '사내 모드' })).toBeEnabled()
  await expect(again.getByRole('switch', { name: '사내 모드' })).not.toBeChecked()
})

test('오픈소스 라이선스를 찾아 전문을 보고 글 파일로 저장한다', async ({ start, root }) => {
  const s = await start()
  const d = await openSettings(s, '정보')
  await d.getByRole('button', { name: '라이선스 보기' }).click()
  const box = s.page.getByRole('dialog', { name: '오픈소스 라이선스' })
  const list = box.getByRole('navigation', { name: '오픈소스' })
  await expect(list.getByRole('button', { name: /^Electron/ })).toBeVisible()
  await shot(s.page, 'licenses')
  for (const [q, text] of [
    ['Electron', 'Copyright (c) Electron contributors'],
    ['KaTeX 글꼴', 'SIL OPEN FONT LICENSE'],
    ['format', 'Sami Samhuri'],
    ['fflate', 'Permission is hereby granted']
  ] as const) {
    await box.getByLabel('오픈소스 찾기').fill(q)
    // d3-format처럼 이름에 든 것도 함께 나오므로 그 이름을 고른다
    await list
      .getByRole('button', { name: new RegExp(`^${q}`) })
      .first()
      .click()
    await expect(box.getByRole('region')).toContainText(text)
  }
  // 목록은 위아래 키로 넘긴다
  await box.getByLabel('오픈소스 찾기').fill('')
  await list.getByRole('button').first().focus()
  const first = await list.locator('[aria-current=true]').textContent()
  await s.page.keyboard.press('ArrowDown')
  await expect(list.locator('[aria-current=true]')).not.toHaveText(first!)
  await saveTo(s.app, root)
  await box.getByRole('button', { name: '글 파일로 저장…' }).click()
  await expect(s.page.getByText('라이선스 전문을 저장했습니다.')).toBeVisible()
  const text = readFileSync(join(root, 'DotMemo 오픈소스 라이선스.txt'), 'utf8')
  for (const x of ['react-dom', 'mermaid', 'yauzl', 'Chromium', 'IBM Plex Sans KR', 'Electron']) expect(text).toContain(x)
})

test('정책이 화면 캡처를 끄면 도구 화면과 명령에서 사라지고, 직접 불러도 까닭을 알리며 거절한다', async ({ start }) => {
  const s = await start('{"version":1,"capture":"off","contact":"정보보안팀"}')
  const { app, page } = s
  await page.getByRole('button', { name: '정한 것, 파일, 통계' }).click()
  await expect(page.getByRole('menuitem', { name: '정한 것' })).toBeVisible()
  await page.keyboard.press('Escape')
  // 화면을 찍는 도구(캡처, 녹화)만 없어지고 편집 도구 둘, 회의 녹음, 클립보드 모음은 남는다
  await page.getByRole('navigation', { name: '사이드바' }).getByRole('button', { name: '도구', exact: true }).click()
  await expect(page.getByRole('region', { name: '도구', exact: true }).getByRole('article')).toHaveCount(4)
  await expect(page.getByRole('region', { name: '도구', exact: true }).getByText('화면 캡처')).toHaveCount(0)
  await page.keyboard.press('ControlOrMeta+Shift+P')
  // 명령 창이 맞는지 먼저 본다. 다른 도움 명령은 나온다
  await page.getByRole('dialog').getByRole('combobox').fill('>단축키')
  await expect(page.getByRole('option', { name: '단축키' }).first()).toBeVisible()
  await page.getByRole('dialog').getByRole('combobox').fill('>캡처')
  await expect(page.getByRole('option', { name: '단축키' })).toHaveCount(0)
  await expect(page.getByRole('option', { name: '화면 캡처' })).toHaveCount(0)
  await page.keyboard.press('Escape')
  const why = await page.evaluate(() => window.snotion.capture.start('region').then(() => '', (e: Error) => e.message))
  expect(why).toContain('화면 캡처: 회사 정책으로 쓸 수 없습니다. 문의: 정보보안팀')
  expect(app.windows()).toHaveLength(1)
  const d = await openSettings(s, '일반')
  await expect(d.getByText('빠른 메모 전역 단축키')).toBeVisible()
  await d.getByRole('navigation', { name: '설정 분류' }).getByRole('button', { name: '도구', exact: true }).click()
  await expect(d.getByText(/화면 캡처 (전역 단축키|저장 폴더)/)).toHaveCount(0)
})
