/** 회의 녹음: 소리를 받아 기록의 첨부로 남기는 일 */
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { app, crash, dir, dock, errors, fake, files, hear, look, note, now, open, page, till, until, voices, voiceTests } from './voice-rig'

voiceTests()

const start = (id: string): Promise<void> => page.evaluate((x) => window.snotion.voice.start(x), id)
const order = (what: 'pause' | 'resume' | 'stop'): Promise<void> => page.evaluate((w) => window.snotion.voice.order({ what: w }), what)

test('녹음하고 끝내면 기록의 첨부 하나로 남고, 멈춘 동안은 들어가지 않는다', async () => {
  const id = await note('가격표 회의', '첫 줄\n')
  await start(id)
  await until('live')
  await till(2500)
  expect(files('media')).toEqual([expect.stringMatching(/^\.쓰는중-voice_/u)])
  await order('pause')
  await until('paused')
  const held = await now()
  await new Promise((r) => { setTimeout(r, 2000) })
  expect(await now()).toBe(held)
  await order('resume')
  await until('live')
  await till(held + 1500)
  await order('stop')
  await until(null)
  expect(files('media')).toEqual([])
  const kept = files('attachments')
  expect(kept).toEqual([expect.stringMatching(/voice_\d{8}_\d{6}_[0-9a-f]{8}\.m4a$/)])
  const sound = await hear(readFileSync(join(dir, 'attachments', kept[0]!), 'base64'))
  expect(sound.channels).toBe(1)
  const got = await voices(id)
  expect(got.voices).toHaveLength(1)
  const v = got.voices[0]!
  expect(Math.abs(v.duration / 1000 - sound.duration)).toBeLessThan(0.1)
  // 멈춘 2초가 들어가지 않았다
  expect(v.duration).toBeGreaterThan(3800)
  expect(v.duration).toBeLessThan(5500)
  // 가짜 마이크는 1초에 한 번쯤 삐 소리를 낸다
  expect(Math.max(...sound.peaks)).toBeGreaterThan(0.05)
  expect(v.levels!.length).toBeGreaterThanOrEqual(Math.floor(v.duration / 100) - 3)
  expect(Math.max(...v.levels!)).toBeGreaterThan(80)
  // 본문은 그대로다
  expect(await page.evaluate((x) => window.snotion.entries.get(x).then((e) => e!.content), id)).toBe('첫 줄\n')
})

test('녹음하다 앱이 꺼져도 다시 켜면 마지막 몇 초만 빼고 살아난다', async () => {
  const id = await note('꺼지는 회의')
  await start(id)
  await until('live')
  await till(9000)
  const at = await now()
  await crash()
  expect(files('media')).toHaveLength(1)
  await open()
  await page.evaluate(() => window.snotion.voice.resume())
  await expect.poll(() => files('attachments').length, { timeout: 15_000 }).toBe(1)
  await until(null)
  expect(files('media')).toEqual([])
  const [v] = (await voices(id)).voices
  expect(v!.duration).toBeGreaterThan(at - 6000)
  const sound = await hear(readFileSync(join(dir, 'attachments', files('attachments')[0]!), 'base64'))
  expect(Math.abs(v!.duration / 1000 - sound.duration)).toBeLessThan(0.1)
  expect(await page.evaluate(() => window.snotion.settings.all().then((s) => s['v5_tool_voice_open']))).toBe('')
})

test('다른 앱을 보면 막대가 뜨고, 돌아오면 숨는다', async () => {
  const id = await note('막대를 보는 회의')
  await start(id)
  await until('live')
  const bar = await dock()
  bar.on('pageerror', (e) => errors.push(String(e)))
  const shown = (): Promise<boolean> => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes('#voice/dock'))!.isVisible())
  expect(await shown()).toBe(false)
  await fake((s) => { s.front = false; s.look() })
  await expect.poll(shown).toBe(true)
  await expect(bar.getByText('막대를 보는 회의')).toBeVisible()
  await till(3000)
  await bar.getByRole('button', { name: '표시' }).click()
  await expect(bar.getByRole('button', { name: '표시 1' })).toBeVisible()
  await look(bar, 'dock')
  await fake((s) => { s.front = true; s.look() })
  await expect.poll(shown).toBe(false)
  await order('stop')
  await until(null)
  expect((await voices(id)).marks.filter((m) => m.kind === 'flag')).toHaveLength(1)
})

test('녹음하는 화면이 죽어도 쓰던 소리를 바로 살려 붙인다', async () => {
  const id = await note('죽는 회의')
  await start(id)
  await until('live')
  await till(4000)
  await app.evaluate(({ BrowserWindow }) => {
    BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes('#voice/dock'))!.webContents.forcefullyCrashRenderer()
  })
  await expect.poll(() => files('attachments').length, { timeout: 15_000 }).toBe(1)
  await until(null)
  expect((await voices(id)).voices[0]!.duration).toBeGreaterThan(1500)
  expect(files('media')).toEqual([])
})

test('언어를 바꾸면 열어 둔 녹음 띠와 판의 글도 바로 바뀐다', async () => {
  const entry = await note('언어를 바꿀 회의')
  await page.evaluate((x) => window.snotion.voice.start(x), entry)
  await until('live')
  await till(1500)
  await page.evaluate(() => window.snotion.voice.order({ what: 'stop' }))
  await until(null)
  await app.evaluate(({ BrowserWindow }, arg) => BrowserWindow.getAllWindows().find((w) => /index\.html(#|$)/.test(w.webContents.getURL()))!.webContents.send('snotion:event', 'command', { id: 'open_entry', arg }), entry)
  const strip = page.getByRole('region', { name: '회의 녹음 듣기' })
  await expect(strip.getByRole('button', { name: '녹음 메뉴' })).toBeVisible()
  await page.evaluate(() => window.snotion.settings.set('v5_language', 'en'))
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page.getByRole('region', { name: 'Listen to the meeting recording' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Go back 10 seconds' })).toBeVisible()
  await page.evaluate(() => window.snotion.settings.set('v5_language', 'ko'))
  await expect(strip.getByRole('button', { name: '녹음 메뉴' })).toBeVisible()
})

test('파일로 저장하면 어디서나 열리는 AAC가 되고, 곁들인 글은 하나도 없다', async () => {
  const id = await note('저장할 회의', '- 하나\n- 둘\n')
  await start(id)
  await until('live')
  await till(3000)
  await page.evaluate(() => window.snotion.voice.flag())
  await order('stop')
  await until(null)
  const [v] = (await voices(id)).voices
  const kept = readFileSync(join(dir, 'attachments', files('attachments')[0]!))
  expect(kept.includes('sNtn')).toBe(true)
  // 시각과 숫자만 있다. 제목과 글은 없다
  for (const word of ['저장할', '하나', id]) expect(kept.includes(word)).toBe(false)
  const to = join(dir, 'out.m4a')
  await app.evaluate(({ dialog }, filePath) => {
    dialog.showSaveDialog = (async (...a: unknown[]) => {
      ;(globalThis as { __name?: string }).__name = (a.at(-1) as { defaultPath: string }).defaultPath
      return { canceled: false, filePath }
    }) as typeof dialog.showSaveDialog
  }, to)
  expect(await page.evaluate((x) => window.snotion.voice.save(x), v!.id)).toEqual({ file: 'out.m4a', folder: expect.any(String) })
  expect(await app.evaluate(() => (globalThis as { __name?: string }).__name)).toMatch(/저장할 회의 \d{4}-\d{2}-\d{2} \d{4}\.m4a$/)
  const made = readFileSync(to)
  for (const word of ['sNtn', 'udta', 'meta', '저장할']) expect(made.includes(word)).toBe(false)
  expect(made.includes('mp4a')).toBe(true)
  const sound = await hear(made.toString('base64'))
  expect(Math.abs(sound.duration - v!.duration / 1000)).toBeLessThan(0.15)
  expect(Math.max(...sound.peaks)).toBeGreaterThan(0.05)
  // 저장하는 창은 닫혔고 임시 파일도 없다
  await expect.poll(() => app.windows().filter((w) => w.url().includes('#voice/')).length).toBe(0)
  expect(existsSync(`${to}.part`)).toBe(false)
})
