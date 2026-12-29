/** 화면 녹화가 잘 안 될 때와 다 찍은 뒤 */
import { closeSync, existsSync, openSync, readFileSync, renameSync, rmSync, statSync, truncateSync, writeFileSync, writeSync } from 'node:fs'
import { basename, join } from 'node:path'
import { expect, test } from '@playwright/test'
import {
  app, command, crash, dir, errors, fake, files, finish, last, live, look, open, page, plan, readVideo, recordTests, start, today, tool, wait
} from './record-rig'
import { LINK_OVER } from '../../src/shared/tools/record'

recordTests()

test('찍다가 앱이 꺼져도 다시 켜면 마지막 2초 앞까지 살아난다', async () => {
  await plan({ what: 'screen', wait: false })
  const bar = await start('screen')
  await bar.keyboard.press('KeyR')
  await live(bar)
  await wait(5000)
  const at = Number((await bar.getByRole('timer', { name: '찍은 시간' }).textContent())!.slice(-2))
  await crash()
  expect(files()).toEqual([expect.stringMatching(/^\.쓰는중-record_/u)])
  await open()
  const [again] = await tool('bar')
  await expect(again!.getByRole('heading', { name: '지난번에 끝내지 못한 녹화를 살렸습니다' })).toBeVisible({ timeout: 10_000 })
  await wait(500)
  await expect(again!.getByRole('alert')).toHaveCount(0)
  await look(again!, 'rescued')
  expect(files()).toEqual([expect.stringMatching(/^record_\d{8}_\d{6}\.mp4$/)])
  const got = await readVideo(files()[0]!)
  expect(got.duration).toBeGreaterThan(at - 2)
  for (let i = 2; i < got.numbers.length; i++) expect(got.numbers[i]).toBeGreaterThan(got.numbers[i - 2]!)
  // 다 살렸으면 다음에 켤 때 다시 묻지 않는다
  expect(await page.evaluate(() => window.snotion.settings.all().then((s) => s['v5_tool_record_open']))).toBe('')
  await last(again!, 'Escape')
  await tool('bar', 0)
})

test('가운데가 상한 녹화는 지우지 않고, 상한 곳까지만 재생된다고 알린다', async () => {
  await plan({ what: 'screen', wait: false })
  const bar = await start('screen')
  await bar.keyboard.press('KeyR')
  await live(bar)
  await wait(7000)
  await crash()
  const part = join(dir, 'media', files()[0]!)
  const { size } = statSync(part)
  // 전원이 끊겨 디스크에 내려가지 못한 자리는 0으로 읽힌다. 끝에서 두 번째 조각의 머리말부터 지운다
  const raw = readFileSync(part)
  const parts: number[] = []
  for (let i = raw.indexOf('moof'); i >= 0; i = raw.indexOf('moof', i + 4)) parts.push(i - 4)
  expect(parts.length).toBeGreaterThan(2)
  const at = parts.at(-2)!
  const f = openSync(part, 'r+')
  writeSync(f, Buffer.alloc(512), 0, 512, at)
  closeSync(f)
  await open()
  const why = '가운데가 상해 그 앞까지만 재생됩니다. 뒤쪽은 지우지 않고 파일에 남겨 두었습니다.'
  const [card] = await tool('bar')
  await expect(card!.getByRole('alert')).toHaveText(why, { timeout: 10_000 })
  await wait(500)
  await look(card!, 'hurt')
  const name = files()[0]!
  expect(files()).toEqual([expect.stringMatching(/^record_\d{8}_\d{6}\.mp4$/)])
  expect(statSync(join(dir, 'media', name)).size).toBe(size)
  // 7초쯤 찍고 뒤의 두 조각을 읽지 못하게 했다
  const { duration } = await readVideo(name)
  expect(duration).toBeGreaterThan(1)
  expect(duration).toBeLessThan(5.5)
  // 최근 작업에서 다시 열어도 알린다
  await last(card!, 'Escape')
  await tool('bar', 0)
  await page.evaluate(() => window.snotion.works.list().then(([w]) => window.snotion.works.open(w!.id)))
  const [again] = await tool('bar')
  await expect(again!.getByRole('heading', { name: /에 찍은 녹화$/ })).toBeVisible()
  await expect(again!.getByRole('alert')).toHaveText(why)
})

test('막대의 화면이 죽어도 쓰던 녹화를 바로 살린다', async () => {
  await plan({ what: 'screen', wait: false })
  const bar = await start('screen')
  await bar.keyboard.press('KeyR')
  await live(bar)
  await wait(3500)
  await app.evaluate(({ BrowserWindow }) => {
    BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes('#record/bar'))!.webContents.forcefullyCrashRenderer()
  })
  await expect.poll(() => files().filter((f) => f.startsWith('record_')).length, { timeout: 15_000 }).toBe(1)
  expect(files()).toHaveLength(1)
  expect((await readVideo(files()[0]!)).duration).toBeGreaterThan(1.5)
  const [again] = await tool('bar')
  await expect(again!.getByRole('heading', { name: '지난번에 끝내지 못한 녹화를 살렸습니다' })).toBeVisible()
})

test('자리가 모자라면 시작하지 않고, 찍는 중에 모자라지면 저장하고 까닭을 알린다', async () => {
  await fake((s) => { s.room = 1024 ** 3 })
  let bar = await start('screen')
  await expect(bar.getByRole('alert')).toContainText('1.0GB만 남았습니다')
  await look(bar, 'full')
  await tool('area', 0)
  await last(bar, 'Escape')
  await tool('bar', 0)
  await fake((s) => { s.room = 3 * 1024 ** 3 })
  await plan({ what: 'screen', wait: false })
  bar = await start('screen')
  await bar.keyboard.press('KeyR')
  await live(bar)
  await wait(1000)
  await fake((s) => { s.room = 100 * 1024 ** 2 })
  await expect(bar.getByRole('alert')).toContainText('남은 자리가 모자라 여기까지 저장했습니다', { timeout: 15_000 })
  await expect(bar.getByRole('button', { name: '다듬기' })).toBeEnabled({ timeout: 10_000 })
  expect(files()).toHaveLength(1)
})

test('화면을 읽을 권한이 없으면 까닭과 할 일을 알리고, 받으면 이어진다', async () => {
  await fake((s) => { s.granted = false; s.allow = false })
  const bar = await start('region')
  await expect(bar.getByRole('heading', { name: '화면을 읽을 권한이 없습니다' })).toBeVisible()
  await look(bar, 'denied')
  await bar.getByRole('button', { name: '권한 요청하기' }).click()
  await expect(bar.getByText('아직 권한이 없습니다.', { exact: false })).toBeVisible()
  await fake((s) => { s.allow = true })
  await bar.getByRole('button', { name: '권한 요청하기' }).click()
  await tool('area')
  const [next] = await tool('bar')
  await expect(next!.getByRole('button', { name: '녹화' })).toBeVisible()
  // 고르다 그만두면 창도 파일도 남지 않는다
  await last(next!, 'Escape')
  await tool('bar', 0)
  await tool('area', 0)
  expect(files()).toEqual([])
})

test('앞뒤를 잘라 새 영상을 만들고 파일로 저장한다. 다음에는 파일로 저장이 첫 단추다', async () => {
  await plan({ what: 'screen', wait: false })
  const bar = await start('screen')
  await bar.keyboard.press('KeyR')
  await live(bar)
  await wait(4500)
  const whole = await finish(bar)
  const before = await readVideo(whole)
  await bar.getByRole('button', { name: '다듬기' }).click()
  await expect(bar.getByRole('slider', { name: '시작' })).toBeFocused()
  await expect(bar.getByRole('button', { name: '잘라서 새로 저장' })).toBeDisabled()
  await bar.keyboard.press('ArrowRight')
  await expect(bar.getByRole('status').filter({ hasText: '부터' })).toContainText('00:01.0부터')
  await bar.getByRole('slider', { name: '끝' }).focus()
  await bar.keyboard.press('ArrowLeft')
  await bar.keyboard.press('ArrowLeft')
  await wait(500)
  await look(bar, 'trim')
  await bar.getByRole('button', { name: '잘라서 새로 저장' }).click()
  await expect(bar.getByRole('heading', { name: '앞뒤를 잘랐습니다' })).toBeVisible({ timeout: 10_000 })
  expect(files()).toEqual([whole, whole.replace('.mp4', '_cut.mp4')])
  const after = await readVideo(files()[1]!)
  expect(after.duration).toBeCloseTo(before.duration - 2, 0)
  // 앞의 1초(10번 읽은 것)를 덜어 냈다
  expect(Math.abs(after.numbers[0]! - before.numbers[10]!)).toBeLessThan(12)

  const { size } = statSync(join(dir, 'media', files()[1]!))
  const to = join(dir, '밖.mp4')
  await app.evaluate(({ dialog }, path) => { dialog.showSaveDialog = async () => ({ canceled: false, filePath: path }) }, to)
  await bar.getByRole('button', { name: '다른 이름으로 저장' }).click()
  await expect(bar.getByRole('heading', { name: '파일로 저장했습니다' })).toBeVisible()
  expect(statSync(to).size).toBe(size)
  // 묻지 않고 저장 폴더에 넣는다
  await bar.getByRole('button', { name: '녹화로 돌아가기' }).click()
  await bar.getByRole('button', { name: '파일로 저장' }).click()
  await expect(bar.getByRole('heading', { name: '파일로 저장했습니다' })).toBeVisible()
  await expect(bar.getByText('‘DotMemo’ 폴더')).toBeVisible()
  expect(statSync(join(dir, '.saved', 'videos', 'DotMemo', files()[1]!)).size).toBe(size)
  // 기록을 하나도 만들지 않았다
  expect(await page.evaluate(() => window.snotion.entries.list({}).then((l) => l.length))).toBeLessThanOrEqual(1)
  await last(bar, 'Escape')
  await tool('bar', 0)
  const next = await start('screen')
  await next.keyboard.press('KeyR')
  await live(next)
  await wait(700)
  await finish(next)
  await expect(next.getByRole('button', { name: '파일로 저장' })).toBeFocused()
})

test("본문의 '/' 메뉴에서 찍으면 그 자리에 들어간다", async () => {
  await plan({ what: 'screen', wait: false })
  const id = await page.evaluate(() => window.snotion.entries.create({ title: '오류 재현', content: '앞 문단\n\n뒤 문단' }).then((e) => e.id))
  await command('open_entry', id)
  const body = page.locator('[data-body] .prose')
  await body.locator('p').first().click()
  await page.keyboard.press('End')
  await page.keyboard.press('Enter')
  // 띄어 쓰면 메뉴가 닫힌다
  await page.keyboard.type('/녹화')
  await expect(page.getByRole('option', { name: '화면 녹화' }).first()).toBeVisible()
  await page.keyboard.press('Enter')
  const [bar] = await tool('bar')
  await expect(bar!.getByRole('button', { name: '녹화' })).toBeVisible()
  await bar!.keyboard.press('KeyR')
  await live(bar!)
  await wait(1200)
  await finish(bar!)
  await expect(bar!.getByRole('button', { name: '쓰던 자리에 넣기' })).toBeFocused()
  expect(await page.evaluate((e) => window.snotion.attachments.list(e).then((l) => l.length), id)).toBe(0)
  await last(bar!, 'Enter')
  await tool('bar', 0)
  await expect.poll(() => page.evaluate((e) => window.snotion.entries.get(e).then((x) => x!.content), id))
    .toMatch(/^앞 문단\n\n!?\[record_\d{8}_\d{6}\.mp4\]\([^)]+\.mp4\)\n\n뒤 문단$/)
})

test('본문에서 찍는 사이 다른 기록으로 옮기면 원래 기록의 끝에 들어간다', async () => {
  await plan({ what: 'screen', wait: false })
  const [id, other] = await page.evaluate(() => Promise.all(['오류 재현', '다른 일'].map((title) => window.snotion.entries.create({ title, content: '앞 문단' }).then((e) => e.id))))
  await command('open_entry', id!)
  await page.locator('[data-body] .prose p').first().click()
  await page.keyboard.press('End')
  await page.keyboard.press('Enter')
  await page.keyboard.type('/녹화')
  await expect(page.getByRole('option', { name: '화면 녹화' }).first()).toBeVisible()
  await page.keyboard.press('Enter')
  const [bar] = await tool('bar')
  await expect(bar!.getByRole('button', { name: '녹화' })).toBeVisible()
  await bar!.keyboard.press('KeyR')
  await live(bar!)
  await command('open_entry', other!)
  await wait(1200)
  await finish(bar!)
  await last(bar!, 'Enter')
  await tool('bar', 0)
  const body = (x: string): Promise<string> => page.evaluate((e) => window.snotion.entries.get(e).then((y) => y!.content), x)
  await expect.poll(() => body(id!)).toMatch(/^앞 문단\n+\[record_\d{8}_\d{6}\.mp4\]\([^)]+\.mp4\)$/)
  await expect(page.getByText('원래 기록의 끝에 넣었습니다', { exact: false })).toBeVisible()
  expect(await body(other!)).toBe('앞 문단')
})

test('이름에 빈칸과 괄호가 있는 영상도 본문에서 열린다', async () => {
  await plan({ what: 'screen', wait: false })
  const bar = await start('screen')
  await bar.keyboard.press('KeyR')
  await live(bar)
  await wait(1000)
  const name = await finish(bar)
  await last(bar, 'Escape')
  await tool('bar', 0)
  const odd = '주간 보고 (2차) [최종] 100% #1.mp4'
  renameSync(join(dir, 'media', name), join(dir, 'media', odd))
  const id = await page.evaluate(() => window.snotion.entries.create({ title: '보고', content: '앞 문단' }).then((e) => e.id))
  await page.evaluate(([n, e]) => window.snotion.record.attach(n!, { type: 'entry', id: e! }), [odd, id])
  await command('open_entry', id)
  // 화면에서 고친 뒤에도 그대로 읽힌다
  const body = page.locator('[data-body] .prose')
  await body.locator('p').first().click()
  await page.keyboard.press('End')
  await page.keyboard.type(' 고침')
  await expect.poll(() => page.evaluate((e) => window.snotion.entries.get(e).then((x) => x!.content), id)).toContain('앞 문단 고침')
  await expect(body.getByRole('link', { name: '주간 보고 (2차) 최종 100% #1.mp4' })).toBeVisible()
  // 누르면 컴퓨터의 앱으로 연다. 시험에서는 앱을 띄우지 않고 파일을 찾았는지만 답한다
  const [made] = await page.evaluate((e) => window.snotion.attachments.list(e), id)
  const text = await page.evaluate((e) => window.snotion.entries.get(e).then((x) => x!.content), id)
  expect(text).toContain(`](<${made!.ref}>)`)
  expect(await page.evaluate((ref) => window.snotion.attachments.open(ref), made!.ref)).toBe(true)

  // 너무 커서 링크로 적는 영상도 이름이 그대로 보인다
  const big = '긴 회의 (3차) [원본] 50%.mp4'
  writeFileSync(join(dir, 'media', big), '')
  truncateSync(join(dir, 'media', big), LINK_OVER + 1)
  const next = await page.evaluate(() => window.snotion.entries.create({ title: '회의', content: '앞 문단' }).then((e) => e.id))
  expect(await page.evaluate(([n, e]) => window.snotion.record.attach(n!, { type: 'entry', id: e! }), [big, next])).toMatchObject({ linked: true })
  await command('open_entry', next)
  await expect(body.getByText(big)).toBeVisible()
  await look(page, 'odd-name')
  expect(await page.evaluate(() => window.snotion.record.list()).then((l) => l.find((x) => x.name === big)?.used.map((u) => u.title))).toEqual(['회의'])
  expect(errors).toEqual([])
})

test('찍는 중에 앱이 저절로 잠겨도 이어서 찍고 온전히 저장한다. 잠금을 풀어야 붙일 수 있다', async () => {
  await plan({ what: 'screen', wait: false })
  const bar = await start('screen')
  await bar.keyboard.press('KeyR')
  await live(bar)
  await wait(800)
  await page.evaluate(() => window.snotion.lock.enable('시험-1234').then(() => window.snotion.settings.set('v5_lock_minutes', '5')))
  // 자리를 비워 컴퓨터가 잠긴 것처럼 알린다
  await app.evaluate(({ powerMonitor }) => { powerMonitor.emit('lock-screen') })
  await expect.poll(() => page.evaluate(() => window.snotion.lock.state().then((x) => x.unlocked))).toBe(false)
  await wait(3000)
  // 잠기는 때에 끝나지 않고 이어서 찍고 있다
  await live(bar)
  await bar.keyboard.press('KeyR')
  await expect(bar.getByText('앱이 잠겨 있습니다.', { exact: false })).toBeVisible({ timeout: 10_000 })
  await expect(bar.getByRole('button', { name: '닫기' })).toBeEnabled({ timeout: 10_000 })
  await expect(bar.locator('video')).toHaveCount(0)
  await look(bar, 'locked')
  expect(files()).toHaveLength(1)
  expect(files()[0]).toMatch(/^record_/)
  await page.evaluate(() => window.snotion.lock.unlock('시험-1234'))
  // 잠긴 뒤의 3초도 들어 있다
  expect((await readVideo(files()[0]!)).duration).toBeGreaterThan(3.5)
  await expect(bar.getByRole('button', { name: '오늘 일지에 붙이기' })).toBeEnabled()
  await bar.getByRole('button', { name: '오늘 일지에 붙이기' }).click()
  await expect(bar.getByRole('heading', { name: '붙였습니다' })).toBeVisible()
  expect((await today()).content).toContain('.mp4](')
})

test('찍는 중에는 데이터 폴더를 옮기지 않고 까닭을 알린다. 찍던 것은 이어진다', async () => {
  await plan({ what: 'screen', wait: false })
  const bar = await start('screen')
  await bar.keyboard.press('KeyR')
  await live(bar)
  const to = join(dir, '..', `${basename(dir)}-옮길-곳`)
  const move = (): Promise<string> => page.evaluate((x) => window.snotion.app.changeDataDir(x).then(() => '옮김', (e: Error) => e.message), to)
  expect(await move()).toMatch(/데이터 폴더를 옮기지 않았습니다. 화면을 녹화하는 중입니다/)
  expect(existsSync(to)).toBe(false)
  await wait(1500)
  await live(bar)
  const name = await finish(bar)
  expect((await readVideo(name)).duration).toBeGreaterThan(1.4)
  await last(bar, 'Escape')
  await tool('bar', 0)
  // 다 찍은 뒤에는 녹화까지 함께 옮긴다. 앱이 다시 켜지려고 끝난다
  const closed = app.waitForEvent('close')
  await move().catch(() => '')
  await closed
  try {
    const found = [to, join(to, 'SNotion')].find((x) => existsSync(join(x, 'snotion.db')))!
    expect(statSync(join(found, 'media', name)).size).toBe(statSync(join(dir, 'media', name)).size)
  } finally {
    rmSync(to, { recursive: true, force: true })
  }
})

test('녹화한 파일을 모아 보고, 휴지통으로 보낸다', async () => {
  await plan({ what: 'screen', wait: false })
  const bar = await start('screen')
  await bar.keyboard.press('KeyR')
  await live(bar)
  await wait(1000)
  const name = await finish(bar)
  await last(bar, 'Escape')
  await tool('bar', 0)
  await app.evaluate(({ shell }) => {
    const g = globalThis as unknown as { __tossed: string[] }
    g.__tossed = []
    shell.trashItem = async (path) => { g.__tossed.push(path) }
  })
  await command('record_files')
  await expect(page.getByRole('heading', { name: '녹화한 파일' })).toBeVisible()
  await expect(page.getByRole('button', { name: new RegExp(`${name}$`) })).toBeVisible()
  // 작은 그림은 영상을 읽은 뒤에 그려진다. 길이도 그때 나온다
  await expect(page.getByRole('button', { name: new RegExp(`${name}$`) })).toContainText(/00:0\d/)
  await look(page, 'list')
  await page.getByRole('button', { name: new RegExp(`${name}$`) }).click()
  await expect(page.getByRole('dialog').locator('video')).toBeVisible()
  await expect.poll(() => page.locator('video').evaluate((v: HTMLVideoElement) => v.readyState)).toBeGreaterThan(1)
  await look(page, 'list-open')
  await page.getByRole('dialog').getByRole('button', { name: '휴지통으로 보내기' }).click()
  await expect(page.getByText('컴퓨터의 휴지통으로 보냈습니다.')).toBeVisible()
  expect(await app.evaluate(() => (globalThis as unknown as { __tossed: string[] }).__tossed)).toEqual([join(dir, 'media', name)])
  expect(errors).toEqual([])
})

test('정책이 마이크를 막으면 켜지지 않고, 녹화나 캡처를 막으면 시작하지 않는다', async () => {
  const policy = join(dir, 'policy.json')
  process.env['SNOTION_POLICY'] = policy
  try {
    writeFileSync(policy, '{"version":1,"microphone":"off"}')
    await app.close()
    await open()
    await plan({ what: 'screen', wait: false, mic: true })
    const bar = await start('screen')
    await expect(bar.getByRole('button', { name: '마이크' })).toHaveAttribute('aria-pressed', 'false')
    await bar.keyboard.press('KeyM')
    await expect(bar.getByText('회사 정책', { exact: false })).toBeVisible()
    await bar.keyboard.press('KeyR')
    await live(bar)
    await wait(800)
    expect((await readVideo(await finish(bar))).hasSound).toBe(false)

    writeFileSync(policy, '{"version":1,"capture":"off"}')
    await app.close()
    await open()
    expect(await page.evaluate(() => window.snotion.record.start('screen').then(() => '열림', (e) => String(e)))).toContain('회사 정책')
    await tool('bar', 0)
  } finally {
    delete process.env['SNOTION_POLICY']
  }
})
