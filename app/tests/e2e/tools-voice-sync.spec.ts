/** 회의 녹음과 두 컴퓨터: 한쪽이 영구 삭제한 기록을 다른 쪽이 고쳐 되살아날 때. 소리 파일은 기록보다 늦게 올 수 있다 */
import { existsSync, mkdirSync, mkdtempSync, readdirSync, renameSync, rmSync, utimesSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, type Page, test } from '@playwright/test'
import { launchApp } from './launch'
import { ARGS } from './record-rig'
import { body, content, listen, newLine, show, strip, times } from './voice-note-rig'
import { look, note, page, till, until, voices, voiceTests } from './voice-rig'

voiceTests()
const now = (w: Page): Promise<unknown> => w.evaluate(() => window.snotion.sync.runNow())

test('되살아난 녹음은 파일이 올 때까지 파일이 없다고 보이고, 오면 바로 들린다', async () => {
  const root = mkdtempSync(join(tmpdir(), 'snotion-voice-pair-'))
  const [shared, home] = [join(root, 'shared'), join(root, 'b')]
  for (const d of [shared, home]) mkdirSync(d)
  const other = await launchApp(home, ARGS)
  const b = other.page
  try {
    const id = await note('맞추는 회의', '- 가격\n- 일정')
    await show(id)
    await page.getByRole('button', { name: '녹음하며 쓰기' }).click()
    await until('live')
    await till(1000)
    await newLine('가격')
    await page.keyboard.type('천 원으로 정함')
    await expect(times()).toHaveCount(1)
    await till(3000)
    await strip().getByRole('button', { name: '끝내기' }).click()
    await until(null)
    await expect(listen()).toBeVisible()

    await page.evaluate((x) => window.snotion.sync.enable(x), shared)
    await b.evaluate((x) => window.snotion.sync.enable(x), shared)
    await now(page)
    await now(b)
    const sound = (await page.evaluate((x) => window.snotion.attachments.list(x), id))[0]!
    expect(await b.evaluate((x) => window.snotion.attachments.list(x).then((l) => l.map((a) => a.id)), id)).toEqual([sound.id])

    // 한쪽이 고쳐 올렸고, 다른 쪽은 그것을 받기 전에 영구 삭제했다
    const was = await content(id)
    await page.evaluate(([x, c]) => window.snotion.entries.saveContent(x, c, `머리말\n\n${c}`), [id, was] as const)
    await now(page)
    await b.evaluate(async (x) => {
      await window.snotion.entries.remove([x])
      await window.snotion.entries.purge([x])
    }, id)
    // 목록은 왔는데 파일은 아직 오지 않은 폴더
    const files = readdirSync(shared, { recursive: true, encoding: 'utf8' }).filter((f) => /devices[\\/][^\\/]+[\\/]files$/.test(f)).map((f) => join(shared, f))
    expect(files.length).toBeGreaterThan(0)
    for (const f of files) renameSync(f, `${f}-늦음`)
    await now(b)
    expect(await b.evaluate((x) => window.snotion.entries.get(x).then((e) => e?.content), id)).toBe(`머리말\n\n${was}`)
    await other.app.evaluate(({ BrowserWindow }, x) => {
      BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes('index.html'))!.webContents.send('snotion:event', 'command', { id: 'open_entry', arg: x })
    }, id)
    const deck = b.getByRole('region', { name: '회의 녹음 듣기' })
    await expect(deck.getByRole('button', { name: '듣기' })).toBeDisabled()
    await expect(b.getByText('소리 파일을 찾을 수 없습니다. 첨부 휴지통에 있거나, 다른 컴퓨터에서 아직 오지 않았을 수 있습니다.')).toBeVisible()
    await expect(b.getByRole('button', { name: '녹음하며 쓰기' })).toHaveCount(0)
    await deck.getByRole('button', { name: '녹음 메뉴' }).click()
    const menu = b.getByRole('menu')
    await expect(menu.getByText('적은 글은 그대로 남습니다.', { exact: true })).toBeVisible()
    await expect(menu.getByRole('menuitem', { name: '녹음 지우기' })).toHaveAttribute('data-disabled', '')
    await look(b, 'late')
    await b.keyboard.press('Escape')

    for (const f of files) {
      rmSync(f, { recursive: true, force: true })
      renameSync(`${f}-늦음`, f)
    }
    const old = Date.now() / 1000 - 600
    if (existsSync(join(home, 'attachments', id))) utimesSync(join(home, 'attachments', id), old, old)
    await now(b)
    // 기록을 연 채로 둬도 바뀐다
    await expect(deck.getByRole('button', { name: '듣기' })).toBeEnabled()
    await expect(b.getByText('소리 파일을 찾을 수 없습니다.')).toHaveCount(0)
    const marks = b.getByRole('group', { name: '줄을 적은 시각' }).getByRole('button')
    await expect(marks).toHaveCount(1)
    const got = await b.evaluate((x) => window.snotion.voice.list(x), id)
    expect(got.voices).toHaveLength(1)
    expect(got.voices[0]!.duration).toBe((await voices(id)).voices[0]!.duration)
    expect((await b.evaluate((x) => window.snotion.attachments.list(x), id)).map((a) => a.id)).toEqual([sound.id])
    await marks.first().click()
    await expect(deck.getByRole('button', { name: '멈추기' })).toBeVisible()
    await look(b, 'back')

    // 고친 쪽은 아무것도 달라지지 않았다
    await now(page)
    await expect(body()).toContainText('머리말')
    await expect(listen().getByRole('button', { name: '듣기' })).toBeEnabled()
    await expect(times()).toHaveCount(1)
    expect(other.errors).toEqual([])
  } finally {
    await other.app.close()
    rmSync(root, { recursive: true, force: true })
  }
})
