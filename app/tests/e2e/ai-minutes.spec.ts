/** 받아쓴 글이 있는 기록에서 회의록을 쓰고, 하루 초안을 만든다. 서버는 이 컴퓨터 안의 가짜다 */
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { writeTranscript } from '../../src/shared/tools/transcript'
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
  root = mkdtempSync(join(tmpdir(), 'snotion-minutes-'))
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
const command = (id: string, arg?: string): Promise<void> =>
  app.evaluate(({ BrowserWindow }, c) => BrowserWindow.getAllWindows()[0]!.webContents.send('snotion:event', 'command', c), { id, arg })
const call = <T>(fn: string, ...args: unknown[]): Promise<T> => page.evaluate(({ f, a }) => {
  const [group, name] = f.split('.') as [string, string]
  return (window as unknown as { snotion: Record<string, Record<string, (...x: unknown[]) => unknown>> }).snotion[group]![name]!(...a)
}, { f: fn, a: args }) as Promise<T>
const content = async (id: string): Promise<string> => (await call<{ content: string }>('entries.get', id)).content
async function open(body: string, lines: string[] = []): Promise<string> {
  const { id } = await call<{ id: string }>('entries.create', { title: '점검 회의', content: body, entryDate: '2026-04-13' })
  if (lines.length) {
    const vtt = writeTranscript({ lines: lines.map((text, i) => ({ from: i * 60_000, to: i * 60_000 + 900, text })), gaps: [] })
    type Bridge = { snotion: { attachments: { addBytes(...a: unknown[]): Promise<unknown> } } }
    const add = ([entry, text]: readonly [string, string]): Promise<unknown> =>
      (window as unknown as Bridge).snotion.attachments.addBytes(entry, new TextEncoder().encode(text), 'voice_20260413_100000_0a1b2c3d.vtt', 'text/vtt')
    await page.evaluate(add, [id, vtt] as const)
  }
  await command('open_entry', id)
  await expect(page.locator('.ProseMirror[contenteditable="true"]').first()).toBeVisible()
  return id
}

test('회의록을 써 맨 아래에만 넣고, 받아쓴 글의 번호도 가리고 보낸다', async () => {
  const id = await open('게이지 교체 논의\n', ['게이지 오차가 큽니다.', '새것으로 바꿉시다.', '제 번호는 900101-1234568 입니다.'])
  reply = () => say(JSON.stringify({
    discussion: [{ text: '게이지 오차', at: '0:00' }],
    decisions: [{ text: '게이지를 새것으로 바꾼다', at: '1:00' }],
    tasks: [{ name: '견적 받기', owner: null, due: '2026-04-17', at: '9:00' }]
  }))
  await command('ai')
  const box = page.getByRole('dialog', { name: 'AI로 정리' })
  await expect(box.getByRole('button', { name: /^회의록 쓰기/ })).toBeFocused()
  await shot('ai-minutes-jobs')
  await box.getByRole('button', { name: /^회의록 쓰기/ }).click()
  await page.getByRole('button', { name: /가리고 보내기/ }).click()
  await expect(box.getByRole('heading', { name: '결정 사항' })).toBeVisible()
  await expect(box.getByText('근거 시각을 확인하지 못한 줄이 1개', { exact: false })).toBeVisible()
  await expect(box.getByRole('button', { name: '다른 곳에 넣기' })).toHaveCount(0)
  await expect(box.getByRole('button', { name: '새 기록으로' })).toHaveCount(0)
  await shot('ai-minutes-result')
  expect(JSON.stringify(server.seen.at(-1)!.body)).not.toContain('1234568')
  await box.getByRole('button', { name: '맨 아래에 넣기' }).click()
  await expect.poll(() => content(id)).toContain('## 할 일')
  expect(await content(id)).toMatch(/^게이지 교체 논의\n\n## 논의\n/)
  expect(await content(id)).toContain('- [ ] 견적 받기 (근거 확인 필요) >2026-04-17')
})

test('받아쓴 글이 없으면 회의록 쓰기를 보이지 않는다', async () => {
  await open('글만 있다\n')
  await command('ai')
  const box = page.getByRole('dialog', { name: 'AI로 정리' })
  await expect(box.getByRole('button', { name: /^요약/ })).toBeVisible()
  await expect(box.getByRole('button', { name: /^회의록 쓰기/ })).toHaveCount(0)
})

test('하루 초안은 앱이 모은 것만 보내고, 본문 아래에 넣는다', async () => {
  const id = await open('## 결정 사항\n\n- 게이지를 바꾼다\n\n- [x] 도면 받기 ✅ 2026-04-13\n\n메모는 보내지 않는다\n')
  reply = () => say(JSON.stringify({ items: [{ n: 1, text: '도면 수령을 마쳤습니다.' }, { n: 2, text: '게이지를 바꾸기로 했습니다.' }] }))
  await command('ai')
  const box = page.getByRole('dialog', { name: 'AI로 정리' })
  await shot('ai-draft-jobs')
  await box.getByRole('button', { name: '하루 초안' }).click()
  await expect(box.getByRole('heading', { name: '끝낸 일' })).toBeVisible()
  await expect(box.getByText('도면 수령을 마쳤습니다.')).toBeVisible()
  await shot('ai-draft-result')
  expect(JSON.stringify(server.seen.at(-1)!.body)).not.toContain('메모는 보내지 않는다')
  await box.getByRole('button', { name: '맨 아래에 넣기' }).click()
  await expect.poll(() => content(id)).toContain('## 끝낸 일')
  expect(await content(id)).toContain('메모는 보내지 않는다\n\n## 끝낸 일')
})
