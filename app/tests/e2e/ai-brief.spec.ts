/** 보고서 맨 앞의 요약과 근거, Claude·Codex에 시킬 말 복사하고 답 붙여 넣기. 서버는 이 컴퓨터 안의 가짜다 */
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Locator, type Page } from '@playwright/test'
import { fakeServer, say } from '../unit/services/ai/server'
import { launchApp } from './launch'

const SHOTS = process.env['SNOTION_SHOTS']
let root: string
let app: ElectronApplication
let page: Page
let errors: string[]
let server: Awaited<ReturnType<typeof fakeServer>>
test.use({ actionTimeout: 6000 })
/** 보낸 글에서 그 말이 든 줄의 번호를 찾아 근거로 단다 */
const answer = (sent: string, ...lines: [string, ...string[]][]): string => JSON.stringify({
  lines: lines.map(([text, ...words]) => ({ text, from: words.map((w) => Number(sent.split('\n').find((l) => /^\d+\. /.test(l) && l.includes(w))?.split('.')[0])) }))
})
const LINES: [string, ...string[]][] = [
  ['게이지 99개를 교체했다', '게이지 12개'], ['게이지 12개를 교체하고 배관 도면을 받았다', '게이지 12개', '배관 도면'], ['게이지는 디지털로 바꾸기로 했다', '디지털로'], ['견적 2곳은 기한이 지났다', '견적 2곳 받기 (설비, 4월']
]
test.beforeEach(async () => {
  root = mkdtempSync(join(tmpdir(), 'snotion-ai-brief-'))
  mkdirSync(join(root, 'data'))
  server = await fakeServer((q) => say(answer(q.body!.messages.at(-1)!.content, ...LINES)))
  ;({ app, page, errors } = await launchApp(join(root, 'data')))
  await page.waitForFunction(() => (window as { __snotionReady?: boolean }).__snotionReady)
  await page.evaluate(async () => {
    const at = (n: number): string => { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
    const { id: projectId } = await window.snotion.projects.create({ name: '설비' })
    await window.snotion.entries.create({ title: '점검 회의', entryDate: at(0), projectId, content: `## 결정 사항\n\n- 게이지를 디지털로 바꾼다\n\n- [x] 게이지 12개 교체 ✅ ${at(0)}\n- [ ] 견적 2곳 받기 >2026-04-14\n` })
    await window.snotion.entries.create({ title: '점검 회의', entryDate: at(0), content: `- [x] 배관 도면 받기 ✅ ${at(0)}\n` })
    await window.snotion.entries.create({ title: '징계', entryDate: at(0), tags: ['비공개'], content: `- [x] 면담 준비 ✅ ${at(0)}\n` })
    await window.snotion.settings.set('v5_ai_skip_tags', '비공개')
  })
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
const joined = (): Promise<unknown> => page.evaluate((url) => window.snotion.ai.save({ url, model: 'team/model-8b', room: 32768, quick: true }), server.url)
const command = (id: string): Promise<void> => app.evaluate(({ BrowserWindow }, c) => BrowserWindow.getAllWindows()[0]!.webContents.send('snotion:event', 'command', { id: c }), id)
const clip = (): Promise<string> => app.evaluate(({ clipboard }) => clipboard.readText())
async function menu(item: string): Promise<Locator> {
  if (!(await page.getByRole('heading', { name: '주간 보고서' }).first().isVisible())) await command('report')
  await page.getByRole('button', { name: '다른 형식으로 저장하거나 복사' }).click()
  await page.getByRole('menuitem', { name: item }).click()
  return page.getByRole('dialog', { name: 'AI로 정리' })
}

test('요약을 맨 앞에 넣고, 근거 기록을 열어 보고 돌아오며, 복사한 글에는 링크가 없다', async () => {
  await joined()
  let box = await menu('AI로 정리')
  await shot('brief-jobs')
  await box.getByRole('button', { name: /^맨 앞에 요약 넣기/ }).click()
  const brief = box.getByRole('region', { name: '핵심 요약' })
  await expect(brief.getByRole('listitem').filter({ hasText: '게이지 12개를 교체하고' }).first()).toContainText('금주 실적 · 설비')
  await expect(brief).not.toContainText('99')
  await expect(box.getByText('요약 1줄을 뺐습니다', { exact: false })).toBeVisible()
  // 보내지 않기로 한 기록은 서버로 가지 않지만 앱이 만든 보고서에는 그대로 있다
  expect(server.seen.at(-1)!.body!.messages.at(-1)!.content).not.toContain('면담')
  await expect(box.getByText('면담 준비')).toBeVisible()
  await shot('brief-result')
  await box.getByRole('button', { name: '복사', exact: true }).click()
  await expect.poll(clip).toContain('게이지 12개를 교체하고 배관 도면을 받았다')
  expect(await clip()).not.toContain('[[')
  expect(await clip()).not.toContain('점검 회의')

  await brief.getByRole('button', { name: /점검 회의/ }).nth(1).click()
  await expect(page.locator('.ProseMirror[contenteditable="true"]').first()).toContainText('배관 도면 받기')
  await page.getByRole('button', { name: '요약으로 돌아가기' }).click()
  box = page.getByRole('dialog', { name: 'AI로 정리' })
  await expect(box.getByRole('region', { name: '핵심 요약' })).toContainText('게이지 12개를 교체하고')
  expect(server.seen.filter((q) => q.body)).toHaveLength(1)
  await box.getByRole('button', { name: '새 기록으로' }).click()
  const body = page.locator('.ProseMirror[contenteditable="true"]').first()
  await expect(body).toContainText('핵심 요약')
  const made = await page.evaluate(async () => {
    const list = await window.snotion.entries.list({})
    return (await window.snotion.entries.get(list.find((e) => e.title.includes('주간 보고서'))!.id))!.content
  })
  expect(made).toMatch(/^# 주간 보고서 -- .*\n\n## 핵심 요약\n- 게이지 12개를 교체하고 배관 도면을 받았다 \(\[\[점검 회의\]\]\)\n/)
})

test('서버 없이 보고서 메뉴에서 지시를 복사하고, 받은 답을 붙여 넣어 같은 요약을 본다', async () => {
  const box = await menu('Claude·Codex에 시킬 말 복사')
  const field = box.getByRole('textbox', { name: '받은 답' })
  await expect(field).toBeFocused()
  await expect.poll(clip).toContain('게이지 12개 교체')
  const sheet = await clip()
  expect(sheet).not.toContain('면담')
  await shot('brief-paste')
  await field.fill('무슨 말인지 모르겠습니다')
  await box.getByRole('button', { name: '답 확인하기' }).click()
  await expect(box.getByRole('alert')).toContainText('답을 읽지 못했습니다')
  await field.fill(`정리했습니다.\n\n\`\`\`\`json\n${answer(sheet, ...LINES)}\n\`\`\`\``)
  await box.getByRole('button', { name: '답 확인하기' }).click()
  await expect(box.getByRole('region', { name: '핵심 요약' })).toContainText('게이지 12개를 교체하고')
  await expect(box.getByText('요약 1줄을 뺐습니다', { exact: false })).toBeVisible()
  expect(server.seen).toHaveLength(0)
  // 다른 일도 같은 길로 시킨다. 서버가 없으면 고를 것 없이 복사한다
  await box.getByRole('button', { name: '다른 일 시키기' }).click()
  await expect(box.getByRole('button', { name: 'AI 서버 잇기' })).toBeVisible()
  await shot('brief-jobs-copy')
  await box.getByRole('button', { name: /^할 일 뽑기/ }).click()
  await field.fill('{"tasks":[{"name":"견적 받기","due":null}]}')
  await box.getByRole('button', { name: '답 확인하기' }).click()
  await expect(box.getByText('견적 받기')).toBeVisible()
})

test('서버를 이었어도 기록에서 Claude·Codex를 골라 시킨다', async () => {
  await joined()
  const id = await page.evaluate(async () => (await window.snotion.entries.create({ title: '메모', content: '게이지가 낡아서 바꾼다\n', entryDate: '2026-04-13' })).id)
  await app.evaluate(({ BrowserWindow }, i) => BrowserWindow.getAllWindows()[0]!.webContents.send('snotion:event', 'command', { id: 'open_entry', arg: i }), id)
  const body = page.locator('.ProseMirror[contenteditable="true"]').first()
  await expect(body).toContainText('게이지가')
  await body.click()
  await command('ai')
  const box = page.getByRole('dialog', { name: 'AI로 정리' })
  await box.getByRole('radio', { name: 'Claude · Codex' }).click()
  await box.getByRole('button', { name: /^요약/ }).click()
  await expect.poll(clip).toContain('게이지가 낡아서 바꾼다')
  await box.getByRole('textbox', { name: '받은 답' }).fill('````markdown\n게이지를 바꾼다.\n````')
  await box.getByRole('button', { name: '답 확인하기' }).click()
  await box.getByRole('button', { name: '맨 아래에 넣기' }).click()
  await expect(body).toContainText('게이지를 바꾼다.')
  expect(server.seen.filter((q) => q.body)).toHaveLength(0)
})
