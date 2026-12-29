/** 일정 확인 창에서 적은 글을 잃지 않고, 같은 것을 두 번 만들지 않는다 */
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { say } from '../unit/services/ai/server'
import { answer, app, call, command, connect, day, dialog, entries, item, items, page, planTests, root, server, tasks } from './ai-plan-rig'

planTests()

const two = (): void => answer(items(
  item({ title: '주간 회의', date: day(8), start: '15:00', from: '다음 주 화요일 3시 회의' }),
  item({ title: '출장', date: day(2), until: day(4), from: '모레부터 사흘 출장' })
))
const words = '다음 주 화요일 3시 회의, 모레부터 사흘 출장'
const events = () => dialog().getByRole('form', { name: '일정 만들기' })
const made = () => dialog().getByText('만들었습니다.')
const titles = async (title: string): Promise<number> => (await entries()).filter((e) => e.title === title).length
const openBox = () => page.getByRole('button', { name: 'AI로 일정 만들기' }).first().click()
const close = async (): Promise<void> => {
  await page.keyboard.press('Escape')
  await expect(dialog()).toHaveCount(0)
}

test('할 일 칸의 글은 모두 처리했을 때만 비우고, 다시 열면 만든 것은 만든 것으로 보인다', async () => {
  await connect()
  two()
  const box = page.getByRole('combobox', { name: '할 일 추가' }).first()
  await box.fill(words)
  await openBox()
  await events().first().getByRole('button', { name: '만들기' }).click()
  await expect(made()).toHaveCount(1)
  await close()
  await expect(box).toHaveValue(words)

  await openBox()
  await expect(made()).toHaveCount(1)
  await expect(events()).toHaveCount(1)
  await events().getByRole('button', { name: '만들지 않기' }).click()
  await close()
  await expect(box).toHaveValue('')
  expect(await titles('주간 회의')).toBe(1)
})

test('시간 칸에 적은 글은 만들지 않고 닫거나 서버가 틀린 답을 주어도 남고, 모두 만들면 비운다', async () => {
  await connect()
  await page.getByRole('radio', { name: '계획표' }).click()
  const grid = page.locator('[data-timetable]')
  const slot = page.getByRole('textbox', { name: /에 할 일 추가$/ })
  const openSlot = async (text: string, y: number): Promise<void> => {
    await grid.click({ position: { x: 200, y } })
    await slot.fill(text)
    await page.getByRole('button', { name: 'AI로 일정 만들기' }).last().click()
  }
  answer(() => say('모르겠습니다'))
  await openSlot('자재 업체와 통화', 62)
  await expect(dialog().getByRole('alert')).toBeVisible()
  await close()
  await expect(slot).toHaveValue('자재 업체와 통화')
  await expect(slot).toBeFocused()
  // 칸을 떠나면 지금처럼 저장한다
  await page.getByRole('heading', { level: 1 }).click()
  await expect.poll(async () => (await tasks()).map((t) => t.text).join()).toContain('자재 업체와 통화')

  answer(items(item({ title: '설비 점검', start: '16:00', from: '설비 점검' })))
  await openSlot('설비 점검', 300)
  await events().getByRole('button', { name: '만들기' }).click()
  await expect(made()).toHaveCount(1)
  await close()
  await expect(slot).toHaveCount(0)
  expect((await tasks()).filter((t) => t.text.includes('설비 점검'))).toHaveLength(0)
})

test('확인 창이 열려 있을 때 온 글은 적어 둔 글 아래에 잇는다', async () => {
  await connect()
  await command('ai_plan')
  const text = dialog().getByRole('textbox', { name: '일정 글' })
  await text.fill('적어 둔 말')
  await command('ai_plan_read', '캡처에서 읽은 말')
  await expect(dialog().getByRole('textbox', { name: '읽은 글' })).toHaveValue('적어 둔 말\n캡처에서 읽은 말')
})

test('하나를 만든 뒤 다시 찾아도 같은 것은 만든 것으로 보인다', async () => {
  await connect()
  two()
  await command('ai_plan')
  await dialog().getByRole('textbox', { name: '일정 글' }).fill(words)
  const find = dialog().getByRole('button', { name: '일정 찾기' })
  await find.click()
  await events().first().getByRole('button', { name: '만들기' }).click()
  await expect(made()).toHaveCount(1)
  await find.click()
  await expect.poll(() => server.seen.filter((q) => q.body).length).toBe(2)
  await expect(find).toBeEnabled()
  await expect(events()).toHaveCount(1)
  await expect(made()).toHaveCount(1)
  expect(await titles('주간 회의')).toBe(1)
})

test('만드는 동안에는 종류를 바꾸거나 다시 찾지 못한다', async () => {
  await connect()
  answer(items(item({ kind: 'task', title: '견적서 보내기', date: day(1), from: '견적서' })))
  await command('ai_plan')
  await dialog().getByRole('textbox', { name: '일정 글' }).fill('견적서')
  await dialog().getByRole('button', { name: '일정 찾기' }).click()
  const card = dialog().getByRole('form', { name: '할 일 만들기' })
  await expect(card).toBeVisible()
  // 할 일 더하기를 붙잡아 둔다
  await app.evaluate(({ ipcMain }) => {
    type Call = (e: unknown, ns: string, method: string, args: unknown) => unknown
    const orig = (ipcMain as unknown as { _invokeHandlers: Map<string, Call> })._invokeHandlers.get('snotion:call')!
    ipcMain.removeHandler('snotion:call')
    ipcMain.handle('snotion:call', async (e, ns: string, method: string, args: unknown) => {
      if (ns === 'tasks' && method === 'add') await new Promise<void>((done) => { (globalThis as { release?: () => void }).release = done })
      return orig(e, ns, method, args)
    })
  })
  await card.getByRole('button', { name: '만들기' }).click()
  await expect.poll(() => app.evaluate(() => !!(globalThis as { release?: () => void }).release)).toBe(true)
  await expect(dialog().getByRole('button', { name: '일정으로 바꾸기' })).toHaveCount(0)
  await expect(dialog().getByRole('button', { name: '일정 찾기' })).toBeDisabled()
  await expect(card.getByRole('button', { name: '만들기' })).toBeDisabled()
  await app.evaluate(() => (globalThis as { release?: () => void }).release!())
  await expect(made()).toHaveCount(1)
})

test('다른 창에서 끊거나 회사 정책이 막으면 AI 단추와 명령이 사라진다', async () => {
  await connect()
  const add = page.getByRole('button', { name: 'AI로 일정 만들기' })
  await expect(add.first()).toBeVisible()
  // 다른 창의 설정에서 끊은 것과 같다. 이 창의 화면은 거치지 않는다
  await call('ai.forget')
  await expect(add).toHaveCount(0)
  await call('ai.save', { url: server.url, model: 'team/model-8b', room: 32768, quick: true })
  await expect(add.first()).toBeVisible()
  writeFileSync(join(root, 'policy.json'), '{"version":1,"ai":"off"}')
  await app.evaluate(({ app: main }) => void main.emit('browser-window-focus'))
  await expect(add).toHaveCount(0)
})
