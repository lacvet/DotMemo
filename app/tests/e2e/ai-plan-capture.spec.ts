/** 캡처한 그림에서 읽은 글로 일정 만들기. 화면은 가짜, 읽는 모델은 진짜, AI 서버는 이 컴퓨터 안의 가짜다 */
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { fakeServer, say } from '../unit/services/ai/server'
import { app, captureTests, covers, drag, fake, page, tool } from './capture-rig'

captureTests()
let files: string
let server: Awaited<ReturnType<typeof fakeServer>>
test.beforeEach(async () => {
  files = mkdtempSync(join(tmpdir(), 'snotion-plan-capture-'))
  server = await fakeServer(() => say(JSON.stringify({ items: [{ kind: 'event', title: '자재 점검', date: null, start: '15:00', end: null, until: null, from: '자재 점검' }] })))
})
test.afterEach(async () => {
  await server.close()
  rmSync(files, { recursive: true, force: true })
})

async function screen(): Promise<void> {
  const base64 = await page.evaluate(async () => {
    const canvas = new OffscreenCanvas(640, 400)
    const g = canvas.getContext('2d')!
    g.fillStyle = 'white'
    g.fillRect(0, 0, 640, 400)
    g.fillStyle = '#222'
    g.font = "16px 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif"
    g.fillText('자재 점검 오후 3시', 40, 60)
    let out = ''
    for (const b of new Uint8Array(await (await canvas.convertToBlob()).arrayBuffer())) out += String.fromCharCode(b)
    return btoa(out)
  })
  const file = join(files, 'screen.png')
  writeFileSync(file, Buffer.from(base64, 'base64'))
  await fake(new Function('s', `s.picture = ${JSON.stringify(file)}`) as (s: unknown) => void)
}
const read = async () => {
  await page.evaluate(() => void window.snotion.capture.startText().catch((e) => console.error(String(e))))
  const [w] = await covers()
  await drag(w, [20, 30], [420, 140])
  const panel = (await tool('panel'))[0]!
  await expect(panel.getByRole('heading', { name: '글자를 복사했습니다' })).toBeVisible({ timeout: 30_000 })
  await panel.getByRole('textbox', { name: '읽은 글' }).focus()
  return panel
}

test('읽은 글로 ‘일정으로’를 누르면 기록 창에서 확인 창이 열리고, 살펴본 뒤에 글만 보낸다. 잇지 않았으면 단추가 없다', async () => {
  await screen()
  let panel = await read()
  await expect(panel.getByRole('button', { name: '그림 보기' })).toBeVisible()
  await expect(panel.getByRole('button', { name: '일정으로' })).toHaveCount(0)
  await panel.getByRole('button', { name: '닫기' }).last().click()
  await tool('panel', 0)

  await page.evaluate((url) => window.snotion.ai.save({ url, model: 'team/model-8b', room: 32768, quick: true }), server.url)
  panel = await read()
  await panel.getByRole('button', { name: '일정으로' }).click()
  await tool('panel', 0)
  const dialog = page.getByRole('dialog', { name: 'AI로 일정 만들기' })
  await expect(dialog.getByRole('textbox', { name: '읽은 글' })).toHaveValue(/점검/)
  expect(server.seen.filter((q) => q.body)).toHaveLength(0)
  await dialog.getByRole('button', { name: '일정 찾기' }).click()
  await expect(dialog.getByRole('form', { name: '일정 만들기' })).toBeVisible()
  const sent = JSON.stringify(server.seen.filter((q) => q.body).map((q) => q.body))
  expect(sent).toContain('점검')
  expect(sent).not.toContain('image')
  expect(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length)).toBeGreaterThan(0)
})
