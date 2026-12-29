/**
 * 받아쓴 글의 화면: 띠의 단추와 판, 찾기, 전체 찾기에서 오기, 설정의 받아쓰기 파일.
 * 엔진과 받아쓰기 파일은 가짜다. 소리는 내보내지 않는다(--mute-audio).
 */
import { readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, type Locator, test } from '@playwright/test'
import type { FakeVoice } from '../../src/main/tools/voice/fake'
import { PRETEND_MODEL_TEXT } from '../../src/shared/tools/speech'
import { bringVoice } from './voice-long'
import { command, listen, show } from './voice-note-rig'
import { app, dir, look, note, page, till, until, voices, voiceTests } from './voice-rig'

test.describe.configure({ timeout: 120_000 })
voiceTests()

/** 몇 초짜리 녹음은 한 조각이라 첫 줄만 나온다 */
const LINES = [
  '설비 점검은 23일 오전으로 옮겼습니다.', '회의를 시작하겠습니다.',
  '단가표는 다음 주에 다시 봅니다.', '검사 기준을 바꾸기로 했습니다.'
]
const engine = (x: Partial<FakeVoice['hear']>): Promise<void> =>
  app.evaluate((_, more) => {
    const g = globalThis as { __snotionVoice?: Partial<FakeVoice> }
    g.__snotionVoice ??= {}
    g.__snotionVoice.hear = Object.assign(g.__snotionVoice.hear ?? { ms: 50, battery: false, free: 8 * 1024 ** 3, fail: null, opened: 0, lines: [] }, more)
  }, x)
/** 고를 파일을 정한다 */
async function choose(text: string): Promise<void> {
  const file = join(dir, 'pretend.gguf')
  writeFileSync(file, text)
  await app.evaluate((_, path) => {
    const g = globalThis as { __snotionVoice?: Partial<FakeVoice> }
    g.__snotionVoice ??= {}
    g.__snotionVoice.model = path
  }, file)
}
async function model(): Promise<void> {
  await choose(PRETEND_MODEL_TEXT)
  expect(await page.evaluate(() => window.snotion.voice.pickModel())).toMatchObject({ ready: true })
}
async function recorded(title: string, ms = 3000): Promise<{ entry: string; voice: string }> {
  const entry = await note(title, '- 안건\n')
  await page.evaluate((x) => window.snotion.voice.start(x), entry)
  await until('live')
  await till(ms)
  await page.evaluate(() => window.snotion.voice.order({ what: 'stop' }))
  await until(null)
  return { entry, voice: (await voices(entry)).voices[0]!.id }
}
/** 화면 없이 받아써 둔다 */
async function written(voice: string): Promise<void> {
  await page.evaluate((v) => window.snotion.voice.hear(v, 'start'), voice)
  await expect.poll(async () => (await page.evaluate((v) => window.snotion.voice.heard(v), voice)) !== null, { timeout: 30_000 }).toBe(true)
  await expect.poll(() => page.evaluate(() => window.snotion.voice.hearing().then((x) => x.jobs.length))).toBe(0)
}
const panel = (): Locator => page.getByRole('region', { name: '받아쓴 글' })
const find = (): Locator => panel().getByRole('textbox', { name: '녹음에서 찾을 말' })
const key = (name: string | RegExp): Locator => listen().getByRole('button', { name })
const caution = (): Locator => panel().getByRole('note')
/** 늘 보이는 말이 화면 안에 있다 */
async function cautionSeen(): Promise<void> {
  await expect(caution()).toBeInViewport({ ratio: 1 })
}
const quiet = (): Promise<boolean> => page.evaluate(() => [...document.querySelectorAll('audio, video')].every((x) => (x as HTMLMediaElement).paused))

test('처음에는 안내를 보이고, 받아쓰는 동안 어디까지인지 보이고, 마치면 말을 찾는다', async () => {
  await model()
  await engine({ lines: LINES, ms: 600_000 })
  const { entry } = await recorded('설비 점검 회의', 4000)
  await show(entry)
  await expect(panel()).toHaveCount(0)
  await key('받아쓰기').click()
  const ask = page.getByRole('dialog', { name: '녹음에서 말 찾기' })
  await expect(ask.getByText('틀린 글이 멀쩡하게 읽힙니다')).toBeVisible()
  await expect(ask.getByRole('button', { name: '받아쓰기 시작' })).toBeFocused()
  // 짧은 녹음은 1배와 4배가 같은 5분이 된다. 같은 값을 두 번 말하지 않는다
  await expect(ask).toContainText('5분쯤 걸립니다')
  await expect(ask).not.toContainText('5분에서')
  await look(page, '0-안내')
  await ask.getByRole('button', { name: '받아쓰기 시작' }).click()
  await expect(panel().getByRole('progressbar')).toBeVisible()
  await expect(panel().getByText('앱이나 컴퓨터를 꺼도 됩니다. 다시 켜면 이어서 합니다.')).toBeVisible()
  await expect(key(/받아쓰는 중 \d+%/)).toHaveAttribute('aria-expanded', 'true')
  await cautionSeen()

  // 멈추고 잇는다
  await panel().getByRole('button', { name: '멈추기' }).click()
  await expect(panel().getByRole('button', { name: '이어서 하기' })).toBeVisible()
  await expect(key(/멈춤/)).toBeVisible()
  await engine({ ms: 50, battery: true })
  await panel().getByRole('button', { name: '이어서 하기' }).click()
  await expect(panel().getByText('배터리로 쓰는 중이라 기다립니다. 전원을 꽂으면 저절로 이어서 합니다.')).toBeVisible()
  await cautionSeen()
  await panel().getByRole('button', { name: '기다리지 않고 하기' }).click()

  await expect(key('녹음에서 말 찾기')).toBeVisible({ timeout: 30_000 })
  await expect(panel().getByText('받아쓴 글의 끝')).toBeVisible()
  await expect(panel().getByText(LINES[0]!)).toBeVisible()
  await cautionSeen()

  // 찾기: 글쇠만으로
  await key('녹음에서 말 찾기').click()
  await key('녹음에서 말 찾기').click()
  await expect(find()).toBeFocused()
  await find().fill('점검')
  await expect(panel().locator('output')).toHaveText('1 / 1')
  await expect(panel().locator('mark')).toHaveText('점검')
  await cautionSeen()
  await page.keyboard.press('Enter')
  await expect(listen().getByRole('button', { name: '멈추기', exact: true })).toBeVisible()
  await listen().getByRole('button', { name: '멈추기', exact: true }).click()
  await find().fill('없는 말입니다')
  await expect(panel().getByText('받아쓴 글에는 없습니다')).toBeVisible()
  await cautionSeen()
  await find().press('Escape')
  await expect(find()).toHaveValue('')
  await find().press('ArrowDown')
  const first = panel()
    .getByRole('button', { name: /부터 듣기/ })
    .first()
  await expect(first).toBeFocused()
  await page.keyboard.press('Home')
  await page.keyboard.press('ArrowUp')
  await expect(find()).toBeFocused()
  await find().press('Escape')
  await expect(panel()).toHaveCount(0)
  await expect(key('녹음에서 말 찾기')).toBeFocused()
  expect(await quiet()).toBe(true)
})

test('안 되면 까닭과 할 일을 말하고, 글을 지우면 되돌릴 수 있다', async () => {
  await model()
  await engine({ fail: 'memory' })
  const { entry, voice } = await recorded('안 되는 회의')
  await page.evaluate(() => localStorage.setItem('sntn.voice.text-told', '1'))
  await show(entry)
  await key('받아쓰기').click()
  await expect(panel().getByRole('alert')).toContainText('메모리가 모자라 시작하지 못했습니다')
  await expect(key('받아쓰지 못함')).toBeVisible()
  await engine({ fail: null, lines: LINES })
  await panel().getByRole('button', { name: '다시 시도' }).click()
  await expect(key('녹음에서 말 찾기')).toBeVisible({ timeout: 30_000 })

  await panel().getByRole('button', { name: '받아쓴 글 메뉴' }).click()
  await page.getByRole('menuitem', { name: '받아쓴 글만 지우기' }).click()
  await expect.poll(async () => (await voices(entry)).voices[0]!.transcript).toBeNull()
  await expect(key('받아쓰기')).toBeVisible()
  await page.getByRole('button', { name: '실행 취소' }).click()
  await expect.poll(async () => (await voices(entry)).voices[0]!.transcript).not.toBeNull()

  // 소리만 지우면 글은 남고, 듣지 못하는 띠가 된다
  await listen().getByRole('button', { name: '녹음 메뉴' }).click()
  await page.getByRole('menuitem', { name: '소리만 지우기…' }).click()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /지우기/ })
    .click()
  await expect(listen().getByText('소리 없이 글만 있습니다')).toBeVisible()
  // 소리를 지워도 열어 둔 판은 그대로다
  if (!(await panel().count())) await key('녹음에서 말 찾기').click()
  await expect(caution()).toContainText('소리가 없어 확인할 수 없습니다.')
  await expect(panel().getByText(LINES[0]!)).toBeVisible()
  expect((await voices(entry)).voices[0]).toMatchObject({ id: voice, url: null })
})

test('전체 찾기에서 받아쓴 말을 찾고, 그 자리로 간다', async () => {
  await model()
  await engine({ lines: LINES })
  const { entry, voice } = await recorded('설비 점검 회의')
  await written(voice)
  await page.evaluate(() => window.snotion.search.readFiles())
  await expect.poll(() => page.evaluate(() => window.snotion.search.fileState().then((s) => [s.docs.total, s.docs.left])), { timeout: 30_000 }).toEqual([1, 0])

  await page.keyboard.press('ControlOrMeta+Shift+F')
  const box = page.getByRole('dialog').getByRole('combobox')
  await box.fill('점검')
  const hit = page.getByRole('option').filter({ hasText: '컴퓨터가 받아쓴 글' })
  await expect(hit).toContainText('회의 녹음')
  await look(page, '5-전체찾기')
  await hit.click()
  const peek = page.getByRole('dialog', { name: /회의 녹음/ })
  await expect(peek.getByRole('note')).toContainText('컴퓨터가 받아쓴 글')
  await expect(peek.getByRole('note')).toBeInViewport({ ratio: 1 })
  await look(page, '6-미리보기')
  await peek.getByRole('button', { name: '이 자리로 이동' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(panel()).toBeVisible()
  await expect(panel().getByText(LINES[0]!)).toBeInViewport()
  expect(await quiet()).toBe(true)

  // 틀리게 받아쓴 말: 눌렀을 때만 비슷한 말을 찾는다
  await panel().getByRole('button', { name: '닫기' }).click()
  await command('open_entry', entry)
  await page.keyboard.press('ControlOrMeta+Shift+F')
  await box.fill('설비 점껌')
  const near = page.getByRole('option').filter({ hasText: '녹음에서 비슷한 말 찾기' })
  await expect(near).toBeVisible()
  await near.click()
  await expect(page.getByRole('option').filter({ hasText: '컴퓨터가 받아쓴 글' })).toContainText('설비 점검')
  await page.keyboard.press('Escape')
})

test('설정에서 받아쓰기 파일을 고르고, 다른 파일이면 까닭을 말하고, 지울 수 있다', async () => {
  await choose('아닌 파일입니다')
  await page.keyboard.press('ControlOrMeta+,')
  const settings = page.getByRole('dialog', { name: '설정' })
  await settings.getByRole('navigation', { name: '설정 분류' }).getByRole('button', { name: '도구', exact: true }).click()
  await expect(settings.getByText('받아쓰기 파일', { exact: true })).toBeVisible()
  await expect(settings.getByText(/인터넷이 되는 컴퓨터에서 받아 옮겨야/)).toBeVisible()
  await settings.getByText('받아쓰기 파일', { exact: true }).scrollIntoViewIfNeeded()
  await look(page, '7-설정-없음')
  await settings.getByRole('button', { name: '파일 고르기…' }).click()
  await expect(settings.getByRole('alert')).toContainText(/다른 파일입니다|내용이 다릅니다/)
  await choose(PRETEND_MODEL_TEXT)
  await settings.getByRole('button', { name: '다시 고르기…' }).click()
  await expect(settings.getByRole('button', { name: '파일 지우기…' })).toBeVisible()
  await settings.getByRole('button', { name: '파일 지우기…' }).click()
  await page.getByRole('dialog').getByRole('button', { name: '파일 지우기', exact: true }).click()
  await expect(settings.getByRole('button', { name: '파일 고르기…' })).toBeVisible()
})

test('5천 줄이어도 보이는 줄만 그리고, 좁은 창과 어두운 화면에서 늘 보이는 말이 잘리지 않는다', async () => {
  await model()
  await engine({ lines: LINES })
  const { entry, voice } = await recorded('긴 회의')
  await written(voice)
  const vtt = readdirSync(join(dir, 'attachments'), { recursive: true, encoding: 'utf8' }).find((f) => f.endsWith('.vtt'))!
  const at = (s: number): string =>
    `${String(Math.floor(s / 3600)).padStart(2, '0')}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}.000`
  const long = Array.from({ length: 5000 }, (_, i) => `${at(i * 2)} --> ${at(i * 2 + 2)}\n${i + 1}번째 줄입니다. ${LINES[i % LINES.length]}\n`)
  writeFileSync(join(dir, 'attachments', vtt), `WEBVTT\n\nNOTE sntn-transcript 1\n\n${long.join('\n')}`)

  await show(entry)
  await key('녹음에서 말 찾기').click()
  await expect(panel().getByText(/^1번째 줄입니다/)).toBeVisible()
  expect(await panel().locator('li').count()).toBeLessThan(80)
  const before = Date.now()
  await find().fill('단가표')
  await expect(panel().locator('output')).toHaveText('1 / 1250')
  console.log(`5천 줄에서 찾기: ${Date.now() - before}ms`)
  expect(await panel().locator('li').count()).toBeLessThan(80)
  await cautionSeen()
  // Esc: 찾기를 지우고 고른 줄(첫 결과, 셋째 줄)을 전체 글에서 보인다
  await find().press('Escape')
  await expect(panel().getByRole('button', { name: '0:04부터 듣기' })).toBeFocused()

  // 글쇠로 줄을 옮긴다. 끝 줄까지 가도 그리는 줄은 적다
  const times = panel().getByRole('button', { name: /부터 듣기/ })
  await page.keyboard.press('Home')
  await expect(panel().getByRole('button', { name: '0:00부터 듣기' })).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(panel().getByRole('button', { name: '0:02부터 듣기' })).toBeFocused()
  await page.keyboard.press('End')
  await expect(panel().getByRole('button', { name: '2:46:38부터 듣기' })).toBeFocused()
  await expect(panel().getByText(/^5000번째 줄입니다/)).toBeInViewport()
  expect(await times.count()).toBeLessThan(80)

  await app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()
      .find((w) => w.webContents.getURL().includes('index.html'))!
      .setContentSize(720, 700)
  )
  await expect.poll(() => page.evaluate(() => innerWidth)).toBe(720)
  await cautionSeen()
  await find().fill('점검')
  await cautionSeen()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.evaluate(() => window.snotion.settings.set('theme', 'DiamondDark'))
  await expect(page.locator('[data-theme="diamond-dark"]').first()).toBeAttached()
  await app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()
      .find((w) => w.webContents.getURL().includes('index.html'))!
      .setContentSize(1280, 800)
  )
  await expect.poll(() => page.evaluate(() => innerWidth)).toBe(1280)
  await cautionSeen()
  await page.evaluate(() => window.snotion.settings.set('theme', 'DiamondLight'))
})

/** 지어낸 회의. 다섯 분 녹음은 조각 열 개 남짓이라 여러 줄이 나온다 */
const TALK = [
  '그럼 이번 주 설비 점검 일정부터 확인하겠습니다.',
  '설비 점검은 23일 오전으로 옮기기로 했습니다.',
  '점검하는 동안 2번 라인은 멈춥니다.',
  '단가표는 다음 주 화요일까지 다시 보기로 했습니다.',
  '거래처에는 김 대리가 먼저 알려 주세요.',
  '설비 점거은 끝나면 바로 결과를 공유해 주세요.',
  '검사 기준을 0.3밀리에서 0.2밀리로 바꿉니다.',
  '바뀐 기준은 다음 달 1일부터 적용합니다.',
  '교육 자료는 이번 주 금요일까지 만들겠습니다.',
  '설비 점검 체크리스트도 함께 고쳐 주세요.',
  '다른 의견 있으시면 지금 말씀해 주세요.',
  '없으면 여기서 마치겠습니다.'
]
const size = async (width: number, height: number): Promise<void> => {
  await app.evaluate(
    ({ BrowserWindow }, b) =>
      BrowserWindow.getAllWindows()
        .find((w) => w.webContents.getURL().includes('index.html'))!
        .setContentSize(b.width, b.height),
    { width, height }
  )
  await expect.poll(() => page.evaluate(() => innerWidth)).toBe(width)
}

test('받아쓰는 동안 나온 줄을 먼저 읽고 찾는다. 아직 다 아닌 것을 말해 준다', async () => {
  await model()
  await size(1280, 800)
  const entry = await note('설비 점검 회의', '- 점검 일정\n- 단가표\n- 검사 기준\n')
  await bringVoice(entry, '- 점검 일정\n- 단가표\n- 검사 기준\n', { seconds: 300, marks: [] })
  await page.evaluate(() => localStorage.setItem('sntn.voice.text-told', '1'))
  await engine({ lines: TALK, ms: 700 })
  await show(entry)
  await key('받아쓰기').click()
  await expect(panel().getByText(TALK[5]!)).toBeVisible({ timeout: 30_000 })
  await engine({ ms: 600_000 })
  await expect(panel().getByText('여기까지 받아썼습니다. 이어서 채워집니다.')).toBeVisible()
  await cautionSeen()
  await look(page, '2-받아쓰는중')
  await find().fill('점검')
  await expect(panel().getByText(/까지만 받아썼습니다/)).toBeVisible()
  await find().press('Escape')
  await panel().getByRole('button', { name: '멈추기' }).click()
  await engine({ ms: 20 })
  await panel().getByRole('button', { name: '이어서 하기' }).click()
  await expect(panel().getByText('받아쓴 글의 끝')).toBeVisible({ timeout: 30_000 })
  await find().fill('설비 점검')
  await expect(panel().getByText('그대로 맞은 줄')).toBeVisible()
  await expect(panel().getByText('틀리게 받아쓴 것일 수 있습니다')).toBeVisible()
  // 고른 줄은 앞뒤 줄이 없어도(첫 줄, 끝 줄) 글이 판의 너비를 쓴다
  const wide = (): Promise<number> =>
    panel()
      .locator('li[data-pick] p[lang]')
      .evaluate((x) => x.getBoundingClientRect().width / x.closest('li')!.getBoundingClientRect().width)
  expect(await wide()).toBeGreaterThan(0.7)
  await find().press('ArrowUp')
  await find().press('ArrowUp')
  await expect(panel().locator('output')).toHaveText('4 / 5')
  expect(await wide()).toBeGreaterThan(0.7)
  await find().press('ArrowDown')
  await find().press('ArrowDown')
  await expect(panel().locator('output')).toHaveText('1 / 5')
  await cautionSeen()
  await page.getByRole('status').getByRole('button', { name: '닫기' }).click()
  await look(page, '1-찾기')

  await page.evaluate(() => window.snotion.settings.set('theme', 'DiamondDark'))
  await expect(page.locator('[data-theme="diamond-dark"]').first()).toBeAttached()
  await cautionSeen()
  await look(page, '3-어두움')
  await page.evaluate(() => window.snotion.settings.set('theme', 'DiamondLight'))
  await size(720, 700)
  await cautionSeen()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await look(page, '4-폭720')
})
