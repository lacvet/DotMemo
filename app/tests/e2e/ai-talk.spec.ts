/** 기록에 이어서 묻기와, 확인 카드로 만드는 할 일·일정. 서버는 이 컴퓨터 안의 가짜다 */
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Locator, type Page } from '@playwright/test'
import { fakeServer, say, type Reply } from '../unit/services/ai/server'
import { launchApp } from './launch'

const SHOTS = process.env['SNOTION_SHOTS']
let root: string
let app: ElectronApplication
let page: Page
let errors: string[]
let server: Awaited<ReturnType<typeof fakeServer>>
let reply: Reply = () => say('답')
test.use({ actionTimeout: 6000 })
test.beforeEach(async () => {
  root = mkdtempSync(join(tmpdir(), 'snotion-ai-talk-'))
  mkdirSync(join(root, 'data'))
  server = await fakeServer((...a) => reply(...a))
  ;({ app, page, errors } = await launchApp(join(root, 'data')))
  await page.waitForFunction(() => (window as { __snotionReady?: boolean }).__snotionReady)
  await call('ai.save', { url: server.url, model: 'team/model-8b', room: 32768, quick: true })
})
test.afterEach(async () => {
  expect(errors).toEqual([])
  await app.close()
  await server.close()
  rmSync(root, { recursive: true, force: true })
})
const shot = async (name: string): Promise<void> => {
  if (!SHOTS) return
  mkdirSync(SHOTS, { recursive: true })
  await page.waitForTimeout(300)
  await page.screenshot({ path: join(SHOTS, `${name}.png`) })
}
const call = <T>(fn: string, ...args: unknown[]): Promise<T> => page.evaluate(({ f, a }) => {
  const [group, name] = f.split('.') as [string, string]
  return (window as unknown as { snotion: Record<string, Record<string, (...x: unknown[]) => unknown>> }).snotion[group]![name]!(...a)
}, { f: fn, a: args }) as Promise<T>
async function askBox(): Promise<Locator> {
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.webContents.send('snotion:event', 'command', { id: 'ai_ask' }))
  return page.getByRole('dialog', { name: '기록에 묻기' })
}
async function send(box: Locator, question: string): Promise<void> {
  await box.getByLabel('물음').fill(question)
  await page.keyboard.press('Enter')
}
/** 낱말을 뽑는 요청인지 답을 받는 요청인지는 시키는 말로 가른다 */
const serve = (search: object, answer: object): Reply => (q) =>
  say(JSON.stringify(q.body!.messages[0]!.content.includes('search words') ? search : answer))
const sent = (): string => server.seen.filter((q) => q.body).at(-1)!.body!.messages[1]!.content
type Summary = { title: string; entryDate: string; startTime: string | null; endTime: string | null }

test('이어서 묻고, 대화 전체를 기록으로 만든다. 새로 묻기로 비운다', async () => {
  await call('entries.create', { title: '게이지 교체', content: '압력 게이지를 4월 13일에 바꿨다. 부품은 12만 원이다\n', entryDate: '2026-04-13' })
  reply = serve({ question: '게이지', words: ['게이지'], make: false }, { answer: '4월 13일에 바꿨습니다 [1]', actions: [] })
  const box = await askBox()
  await send(box, '게이지는 언제 바꿨지?')
  await expect(box.getByText('4월 13일에 바꿨습니다')).toBeVisible()
  await expect(box.getByLabel('물음')).toBeEmpty()
  await expect(box.getByLabel('물음')).toBeFocused()
  reply = serve({ question: '게이지 부품 값은?', words: ['게이지'], make: false }, { answer: '12만 원입니다 [1]', actions: [] })
  await send(box, '그 부품 값은?')
  await expect(box.getByText('12만 원입니다')).toBeVisible()
  await expect(box.getByText('4월 13일에 바꿨습니다')).toBeVisible()
  expect(sent()).toContain('<asked>게이지는 언제 바꿨지?</asked>')
  await shot('ai-talk')
  await box.getByRole('button', { name: '새 기록으로' }).click()
  await expect(box).toHaveCount(0)
  await expect.poll(async () => (await call<Summary[]>('entries.list', {})).map((e) => e.title)).toContain('게이지는 언제 바꿨지?')

  const again = await askBox()
  await expect(again.getByText('4월 13일에 바꿨습니다')).toHaveCount(0)
  await send(again, '게이지?')
  await expect(again.getByRole('button', { name: '새로 묻기' })).toBeVisible()
  await again.getByRole('button', { name: '새로 묻기' }).click()
  await expect(again.getByRole('button', { name: '새로 묻기' })).toHaveCount(0)
  await expect(again.getByText('많아야 8개의', { exact: false })).toBeVisible()
})

test('만들기는 카드를 누를 때만. 제목과 날짜를 고치고, 만들지 않을 수 있다. 좁고 어두운 화면', async () => {
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.setContentSize(720, 700))
  await call('settings.set', 'theme', 'Dark')
  const before = (await call<Summary[]>('entries.list', {})).length
  reply = serve({ question: 'q', words: ['업체'], make: true }, {
    answer: '아래 카드를 확인하세요.',
    actions: [
      { kind: 'event', title: '업체 전화', date: '2027-01-05', start: '14:00', end: null, until: null },
      { kind: 'task', title: '견적 받기', date: '2027-01-06', start: null, end: null, until: null },
      { kind: 'task', title: '필요 없는 일', date: null, start: null, end: null, until: null }
    ]
  })
  const box = await askBox()
  // 맞는 기록이 없어도 만들어 달라는 말은 보낸다
  await send(box, '1월 5일 2시에 업체 전화 일정과 견적 받기 할 일 만들어 줘')
  const event = box.getByRole('form', { name: '일정 만들기' })
  await expect(event).toBeVisible()
  await shot('ai-talk-cards')
  expect((await call<Summary[]>('entries.list', {})).length).toBe(before)
  await event.getByLabel('제목').fill('업체 통화')
  await event.getByLabel('날짜').fill('2027-01-07')
  await event.getByRole('button', { name: '만들기' }).click()
  await expect(box.getByText('만들었습니다.')).toBeVisible()
  await expect.poll(async () => (await call<Summary[]>('entries.list', {})).find((e) => e.title === '업체 통화'))
    .toMatchObject({ entryDate: '2027-01-07', startTime: '14:00' })
  const task = box.getByRole('form', { name: '할 일 만들기' })
  await task.first().getByRole('button', { name: '만들기' }).click()
  await expect.poll(async () => (await call<{ text: string; dueDate: string }[]>('tasks.list', {})).map((t) => `${t.text} ${t.dueDate}`))
    .toContain('견적 받기 2027-01-06')
  // 만든 카드가 바뀐 뒤에는 남은 카드가 하나다
  await expect(box.getByText('만들었습니다.')).toHaveCount(2)
  await expect(task).toHaveCount(1)
  await task.getByRole('button', { name: '만들지 않기' }).click()
  await expect(task).toHaveCount(0)
  // 다음 물음에는 고친 값과 만들었는지가 함께 간다
  reply = serve({ question: 'q', words: ['업체'], make: false }, { answer: '1월 7일 통화입니다', actions: [] })
  await send(box, '그 일정은 언제지?')
  await expect(box.getByText('1월 7일 통화입니다')).toBeVisible()
  expect(sent()).toContain('<card>event "업체 통화" 2027-01-07 14:00: created</card>')
  expect(sent()).toContain('<card>task "필요 없는 일": not created, the user turned it down</card>')
})

test('앞 대화에 든 번호도 가리고 보낸다. 카드의 제목도 그렇다', async () => {
  await call('entries.create', { title: '서류', content: '신청 서류를 냈다\n', entryDate: '2026-04-13' })
  reply = serve({ question: 'q', words: ['서류'], make: true }, {
    answer: '번호는 900101-1234568 입니다', actions: [{ kind: 'task', title: '900101-1234568 확인', date: null, start: null, end: null, until: null }]
  })
  const box = await askBox()
  await send(box, '서류 확인 할 일 만들어 줘')
  await expect(box.getByText('번호는 900101-1234568 입니다')).toBeVisible()
  const from = server.seen.length
  reply = serve({ question: '서류', words: ['서류'], make: false }, { answer: '네, 냈습니다', actions: [] })
  await send(box, '서류는 냈지?')
  await page.getByRole('button', { name: /가리고 보내기/ }).click()
  await expect(box.getByText('네, 냈습니다')).toBeVisible()
  const after = JSON.stringify(server.seen.slice(from).map((q) => q.body))
  expect(after).toContain('<card>task')
  expect(after).not.toContain('1234568')
})

test('답이 흘러오는 중에 멈추거나, 창을 닫거나, 앱을 잠그면 서버와 끊는다', async () => {
  await call('entries.create', { title: '게이지 교체', content: '압력 게이지를 바꿨다\n', entryDate: '2026-04-13' })
  let closed = 0
  // 답의 앞부분만 보내고 연결을 붙든다
  reply = (q, _n, res) => {
    if (q.body!.messages[0]!.content.includes('search words')) return say('{"words":["게이지"]}')
    res.setHeader('content-type', 'text/event-stream')
    res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: '{"answer":"쓰는 중인 답' } }] })}\n\n`)
    res.on('close', () => { closed++ })
    return undefined
  }
  const box = await askBox()
  await send(box, '게이지?')
  await expect(box.getByText('쓰는 중인 답')).toBeVisible()
  await box.getByRole('button', { name: '멈추기' }).click()
  await expect.poll(() => closed).toBe(1)
  await expect(box.getByLabel('물음')).toHaveValue('게이지?')
  await expect(box.getByRole('button', { name: '새로 묻기' })).toHaveCount(0)

  await box.getByRole('button', { name: '묻기', exact: true }).click()
  await expect(box.getByText('쓰는 중인 답')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(box).toHaveCount(0)
  await expect.poll(() => closed).toBe(2)

  const again = await askBox()
  await send(again, '게이지?')
  await expect(again.getByText('쓰는 중인 답')).toBeVisible()
  await page.evaluate(() => window.snotion.lock.enable('시험-1234').then(() => window.snotion.lock.lockNow()))
  await expect(again).toHaveCount(0)
  await expect.poll(() => closed).toBe(3)
})
