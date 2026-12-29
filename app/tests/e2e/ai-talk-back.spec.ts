/** 근거 기록을 열어 보고 돌아와도 묻던 대화가 이어진다. 창을 닫거나 잠그면 비운다. 설정에서 서버를 점검한다. 서버는 이 컴퓨터 안의 가짜다 */
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Locator, type Page } from '@playwright/test'
import { fakeServer, say, type Reply } from '../unit/services/ai/server'
import { launchApp } from './launch'

let root: string
let app: ElectronApplication
let page: Page
let errors: string[]
let server: Awaited<ReturnType<typeof fakeServer>>
let reply: Reply = () => say('답')
test.use({ actionTimeout: 6000 })
test.beforeEach(async () => {
  root = mkdtempSync(join(tmpdir(), 'snotion-ai-back-'))
  mkdirSync(join(root, 'data'))
  server = await fakeServer((...a) => reply(...a))
  ;({ app, page, errors } = await launchApp(join(root, 'data')))
  await page.waitForFunction(() => (window as { __snotionReady?: boolean }).__snotionReady)
  await call('ai.save', { url: server.url, model: 'team/model-8b', room: 32768, quick: true })
  await call('entries.create', { title: '게이지 교체', content: '압력 게이지를 4월 13일에 바꿨다. 부품은 12만 원이다\n', entryDate: '2026-04-13' })
})
test.afterEach(async () => {
  expect(errors).toEqual([])
  await app.close()
  await server.close()
  rmSync(root, { recursive: true, force: true })
})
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
const serve = (answer: string, make = false, actions: object[] = []): Reply => (q) =>
  say(JSON.stringify(q.body!.messages[0]!.content.includes('search words') ? { question: '게이지', words: ['게이지'], make } : { answer, actions }))
const sent = (): string => server.seen.filter((q) => q.body).at(-1)!.body!.messages[1]!.content
const source = (box: Locator): Locator => box.getByRole('list', { name: '근거로 보낸 기록' }).getByRole('button', { name: /게이지 교체/ })

test('근거 기록을 열어도 대화가 남아, 돌아와서 이어 묻는다', async () => {
  reply = serve('4월 13일에 바꿨습니다 [1]', true, [{ kind: 'task', title: '게이지 점검', date: null, start: null, end: null, until: null }])
  const box = await askBox()
  await send(box, '게이지는 언제 바꿨지?')
  await expect(box.getByText('4월 13일에 바꿨습니다')).toBeVisible()
  await box.getByRole('form', { name: '할 일 만들기' }).getByLabel('제목').fill('게이지 다시 점검')
  await box.getByLabel('물음').fill('부품 값은')
  await source(box).click()
  await expect(box).toHaveCount(0)
  await expect(page.getByRole('main').getByText('부품은 12만 원이다')).toBeVisible()

  await page.getByRole('button', { name: '대화로 돌아가기' }).click()
  await expect(box.getByText('4월 13일에 바꿨습니다')).toBeVisible()
  // 고치던 카드와 적던 물음도 그대로다
  await expect(box.getByRole('form', { name: '할 일 만들기' }).getByLabel('제목')).toHaveValue('게이지 다시 점검')
  await expect(box.getByLabel('물음')).toHaveValue('부품 값은')
  reply = serve('12만 원입니다 [1]')
  await send(box, '부품 값은?')
  await expect(box.getByText('12만 원입니다')).toBeVisible()
  expect(sent()).toContain('<asked>게이지는 언제 바꿨지?</asked>')
  // 알림을 놓쳐도 메뉴로 다시 열면 이어진다
  await source(box).last().click()
  await expect(box).toHaveCount(0)
  await askBox()
  await expect(box.getByText('12만 원입니다')).toBeVisible()
})

test('창을 닫거나 앱을 잠그면 대화를 비운다', async () => {
  reply = serve('4월 13일에 바꿨습니다 [1]')
  const box = await askBox()
  await send(box, '게이지는?')
  await expect(box.getByText('4월 13일에 바꿨습니다')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(box).toHaveCount(0)
  await askBox()
  await expect(box.getByLabel('물음')).toBeEmpty()
  await expect(box.getByText('4월 13일에 바꿨습니다')).toHaveCount(0)

  await send(box, '게이지는?')
  await source(box).click()
  await expect(box).toHaveCount(0)
  await page.evaluate(() => window.snotion.lock.enable('시험-1234').then(() => window.snotion.lock.lockNow()))
  await expect(page.getByRole('main')).toHaveCount(0)
  await page.evaluate(() => window.snotion.lock.unlock('시험-1234'))
  await expect(page.getByRole('main')).toBeVisible()
  await askBox()
  await expect(box.getByLabel('물음')).toBeVisible()
  await expect(box.getByText('4월 13일에 바꿨습니다')).toHaveCount(0)
})

test('설정에서 서버를 점검한다. 멈출 수 있고, 안 되는 것을 알린다', async () => {
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.setContentSize(720, 700))
  let closed = 0
  reply = (_q, _n, res) => { res.on('close', () => { closed++ }); return undefined }
  await page.evaluate(() => window.snotion.settings.set('theme', 'Dark'))
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.webContents.send('snotion:event', 'command', { id: 'settings', arg: 'ai' }))
  const box = page.getByRole('dialog', { name: '설정' })
  await box.getByRole('button', { name: '점검', exact: true }).click()
  await expect(box.getByRole('status')).toContainText('점검하는 중입니다')
  await box.getByRole('button', { name: '멈추기' }).click()
  await expect.poll(() => closed).toBe(1)

  const result = box.getByRole('list', { name: '점검 결과' })
  await expect(result).toHaveCount(0)
  const picture = (q: Parameters<Reply>[0]): boolean => JSON.stringify(q.body?.messages ?? '').includes('data:image/png;base64,')
  reply = (q) => q.path === '/v1/embeddings' ? JSON.stringify({ data: [{ embedding: [0.1, 0.2] }, { embedding: [0.3, 0.4] }] })
    : say(q.body!.response_format ? '{"things":["펜"]}' : picture(q) ? '7305' : '기록하면 좋습니다')
  await box.getByRole('button', { name: '점검', exact: true }).click()
  await expect(result).toContainText('답을 받았습니다')
  await expect(result).toContainText('답의 모양을 지킵니다')
  await expect(result).toContainText('그림을 읽습니다')
  await expect(result).toContainText('임베딩이 됩니다. 모델: team/model-8b')
  if (process.env['SNOTION_SHOTS']) await page.screenshot({ path: join(process.env['SNOTION_SHOTS'], 'ai-check.png') })
  reply = (q, _n, res) => {
    if (q.path !== '/v1/embeddings') return say('펜이 있습니다')
    res.statusCode = 404
    return '{"detail":"Not Found"}'
  }
  await box.getByRole('button', { name: '점검', exact: true }).click()
  await expect(result).toContainText('답의 모양을 맞춰 주지 않습니다')
  await expect(result).toContainText('시험 그림의 숫자를 읽지 못했습니다')
  await expect(result).toContainText('임베딩 모델을 찾지 못했습니다')
  if (process.env['SNOTION_SHOTS']) await page.screenshot({ path: join(process.env['SNOTION_SHOTS'], 'ai-check-no.png') })
  const said = JSON.stringify(server.seen.map((q) => q.body?.messages))
  expect(said).not.toContain('게이지')
})
