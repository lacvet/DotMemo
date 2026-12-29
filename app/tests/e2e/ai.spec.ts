/** AI 서버 잇기, 정리, 기록에 묻기, 이 컴퓨터의 AI 도구에 안내 넣기. 서버는 이 컴퓨터 안의 가짜다 */
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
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
  root = mkdtempSync(join(tmpdir(), 'snotion-ai-'))
  mkdirSync(join(root, 'data'))
  mkdirSync(join(root, 'home/.codex'), { recursive: true })
  server = await fakeServer((...a) => reply(...a))
  process.env['SNOTION_AGENT_HOME'] = join(root, 'home')
  ;({ app, page, errors } = await launchApp(join(root, 'data')))
  await page.waitForFunction(() => (window as { __snotionReady?: boolean }).__snotionReady)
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
const command = (id: string): Promise<void> => app.evaluate(({ BrowserWindow }, c) => BrowserWindow.getAllWindows()[0]!.webContents.send('snotion:event', 'command', { id: c }), id)
const call = <T>(fn: string, ...args: unknown[]): Promise<T> => page.evaluate(({ f, a }) => {
  const [group, name] = f.split('.') as [string, string]
  return (window as unknown as { snotion: Record<string, Record<string, (...x: unknown[]) => unknown>> }).snotion[group]![name]!(...a)
}, { f: fn, a: args }) as Promise<T>
const join1 = async (): Promise<void> => {
  await call('ai.save', { url: server.url, model: 'team/model-8b', room: 32768, quick: true })
}
async function open(title: string, content: string): Promise<{ id: string; body: ReturnType<Page['locator']> }> {
  const { id } = await call<{ id: string }>('entries.create', { title, content, entryDate: '2026-04-13' })
  await app.evaluate(({ BrowserWindow }, i) => BrowserWindow.getAllWindows()[0]!.webContents.send('snotion:event', 'command', { id: 'open_entry', arg: i }), id)
  const body = page.locator('.ProseMirror[contenteditable="true"]').first()
  await expect(body).toBeVisible()
  return { id, body }
}
const content = async (id: string): Promise<string> => (await call<{ content: string }>('entries.get', id)).content

test('설정에서 서버를 잇고, 요약해 맨 아래에 넣고, 되돌린다', async () => {
  await command('settings')
  const settings = page.getByRole('dialog', { name: '설정' })
  await settings.getByRole('tab', { name: 'AI', exact: true }).or(settings.getByRole('button', { name: 'AI', exact: true })).click()
  await settings.getByLabel('주소').fill(server.url.replace('http://', ''))
  await settings.getByLabel('API 키').fill('test-key')
  await shot('ai-settings-1')
  await settings.getByRole('button', { name: '연결 확인' }).click()
  await expect(settings.getByRole('button', { name: '이 모델로 잇기' })).toBeVisible()
  await shot('ai-settings-2')
  await settings.getByRole('button', { name: '이 모델로 잇기' }).click()
  await expect(settings.getByText('API 키를 암호로 보관하고 있습니다', { exact: false })).toBeVisible()
  await page.keyboard.press('Escape')
  reply = () => say('게이지를 바꾸기로 했다.\n\n- 부품은 [[부품]]에 적었다')
  const { id, body } = await open('점검 회의', '게이지가 낡아서 바꾼다\n\n둘째 문단\n')
  await body.click()
  await command('ai')
  const box = page.getByRole('dialog', { name: 'AI로 정리' })
  await expect(box.getByText('‘점검 회의’ 전체')).toBeVisible()
  await shot('ai-jobs')
  await box.getByRole('button', { name: /^요약/ }).click()
  await expect(box.getByText('게이지를 바꾸기로 했다.')).toBeVisible()
  await shot('ai-summary')
  expect(await content(id)).toBe('게이지가 낡아서 바꾼다\n\n둘째 문단\n')
  await box.getByRole('button', { name: '맨 아래에 넣기' }).click()
  await expect(box).toHaveCount(0)
  await expect.poll(() => content(id)).toBe('게이지가 낡아서 바꾼다\n\n둘째 문단\n\n게이지를 바꾸기로 했다.\n\n- 부품은 [[부품]]에 적었다\n')
  await page.keyboard.press('ControlOrMeta+z')
  await expect.poll(() => content(id)).toBe('게이지가 낡아서 바꾼다\n\n둘째 문단\n')
  expect(server.seen.at(-1)!.auth).toBe('Bearer test-key')
})

test('고른 글만 다듬고, 바뀐 곳을 보고 그 자리만 바꾼다. 할 일은 고른 것만 넣는다', async () => {
  await join1()
  reply = () => say('오늘은 게이지를 바꿨다')
  const { id, body } = await open('일지', '첫 줄은 그대로\n\n오늘은 개이지를 바꿧다\n\n마지막 줄\n')
  await body.getByText('오늘은 개이지를 바꿧다').click({ clickCount: 3 })
  await page.getByRole('toolbar', { name: '서식' }).getByRole('button', { name: 'AI로 정리' }).click()
  const box = page.getByRole('dialog', { name: 'AI로 정리' })
  await expect(box.getByRole('radio', { name: '고른 글' })).toBeChecked()
  await box.getByRole('button', { name: /^글 다듬기/ }).click()
  await expect(box.locator('del').first()).toBeVisible()
  await expect(box.locator('ins').first()).toBeVisible()
  await shot('ai-polish')
  await box.getByRole('button', { name: '고른 글 바꾸기' }).click()
  await expect.poll(() => content(id)).toBe('첫 줄은 그대로\n\n오늘은 게이지를 바꿨다\n\n마지막 줄\n')
  expect(JSON.stringify(server.seen.at(-1)!.body)).not.toContain('첫 줄은 그대로')
  reply = () => say('{"tasks":[{"name":"도면 받기","due":"2026-04-20"},{"name":"견적 비교","due":null}]}')
  await command('ai')
  await box.getByRole('button', { name: /^할 일 뽑기/ }).click()
  await box.getByRole('checkbox').nth(1).uncheck()
  await shot('ai-tasks')
  await box.getByRole('button', { name: '맨 아래에 넣기' }).click()
  await expect.poll(() => content(id)).toBe('첫 줄은 그대로\n\n오늘은 게이지를 바꿨다\n\n마지막 줄\n\n- [ ] 도면 받기 >2026-04-20\n')
})

test('모두 골라도, 목록의 일부를 골라도 다른 글을 잃지 않는다. 가리고 보낸 글로는 바꾸지 않는다', async () => {
  await join1()
  const { id, body } = await open('목록', '# 큰 제목\n\n첫 문단\n\n- 가\n- 나\n- 다\n')
  const box = page.getByRole('dialog', { name: 'AI로 정리' })
  const sent = (): string => server.seen.at(-1)!.body!.messages[1]!.content
  await body.click()
  await page.keyboard.press('ControlOrMeta+a')
  reply = () => say('한 줄로 줄인 글')
  await command('ai')
  await expect(box.getByText('‘목록’ 전체')).toBeVisible()
  await box.getByRole('button', { name: /^글 다듬기/ }).click()
  await expect(box.getByRole('button', { name: '본문 바꾸기' })).toBeVisible()
  expect(sent()).toContain('# 큰 제목\n\n첫 문단\n\n- 가')
  await page.keyboard.press('Escape')
  await expect(box).toHaveCount(0)
  // 목록의 두 항목
  await body.getByText('가', { exact: true }).click()
  // 편집기가 고른 자리를 바꾼 뒤에 다음 글쇠를 누른다
  await expect(page.getByRole('toolbar', { name: '서식' })).toHaveCount(0)
  // 맥에서는 Home과 End가 글의 처음과 끝이다
  await page.keyboard.press('Shift+ArrowDown')
  await expect(page.getByRole('toolbar', { name: '서식' })).toBeVisible()
  reply = () => say('- 가를 고침\n- 나를 고침')
  await command('ai')
  await box.getByRole('button', { name: /^글 다듬기/ }).click()
  await box.getByRole('button', { name: '고른 글 바꾸기' }).click()
  await expect.poll(() => content(id)).toBe('# 큰 제목\n\n첫 문단\n\n- 가를 고침\n- 나를 고침\n- 다\n')
  // 번호를 가리고 보내면 더하기만 한다
  const { id: b, body: other } = await open('번호', '주민번호는 900101-1234568 입니다\n')
  await other.click()
  reply = () => say('주민번호는 가렸습니다')
  await command('ai')
  await box.getByRole('button', { name: /^글 다듬기/ }).click()
  await page.getByRole('button', { name: /가리고 보내기/ }).click()
  await expect(box.getByText('번호를 가리고 보냈습니다.', { exact: false })).toBeVisible()
  expect(sent()).not.toContain('1234568')
  await expect(box.getByRole('button', { name: '본문 바꾸기' })).toHaveCount(0)
  await box.getByRole('button', { name: '맨 아래에 넣기' }).click()
  await expect.poll(() => content(b)).toBe('주민번호는 900101-1234568 입니다\n\n주민번호는 가렸습니다\n')
})

test('기록에 묻고 근거를 연다. 멈추면 서버와 끊는다', async () => {
  await join1()
  await call('entries.create', { title: '게이지 교체', content: '압력 게이지를 4월 13일에 바꿨다\n', entryDate: '2026-04-13' })
  reply = (q) => (q.body!.messages[0]!.content.includes('search words') ? say('{"words":["압력 게이지"]}') : say('4월 13일에 바꿨습니다 [1]'))
  await command('ai_ask')
  const box = page.getByRole('dialog', { name: '기록에 묻기' })
  await box.getByLabel('물음').fill('압력 게이지는 언제 바꿨지?')
  await page.keyboard.press('Enter')
  await expect(box.getByText('4월 13일에 바꿨습니다')).toBeVisible()
  await shot('ai-ask')
  let gone = false
  reply = (_q, _n, res) => { res.on('close', () => { gone = true }); return undefined }
  // 답을 받으면 묻는 칸은 비고, 이어서 묻는다
  await box.getByLabel('물음').fill('그건 누가 바꿨지?')
  await box.getByRole('button', { name: '묻기', exact: true }).click()
  await box.getByRole('button', { name: '멈추기' }).click()
  await expect.poll(() => gone).toBe(true)
  reply = (q) => (q.body!.messages[0]!.content.includes('search words') ? say('{"words":["압력 게이지"]}') : say('4월 13일에 바꿨습니다 [1]'))
  await box.getByRole('button', { name: '묻기', exact: true }).click()
  // 앞의 답과 새 답에 근거가 하나씩 있다
  await box.getByRole('button', { name: /게이지 교체/ }).last().click()
  await expect(box).toHaveCount(0)
  await expect(page.locator('.ProseMirror').first()).toContainText('압력 게이지를 4월 13일에')
})

test('Codex에 안내를 넣고 뺀다. 없는 도구에는 넣지 않는다. 좁고 어두운 화면', async () => {
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.setContentSize(720, 700))
  await call('settings.set', 'theme', 'Dark')
  await command('settings')
  const settings = page.getByRole('dialog', { name: '설정' })
  await settings.getByRole('tab', { name: 'AI', exact: true }).or(settings.getByRole('button', { name: 'AI', exact: true })).click()
  await expect(settings.getByText('이 컴퓨터에서 Claude Code를 찾지 못했습니다', { exact: false })).toBeVisible()
  const add = settings.getByRole('button', { name: '안내 넣기' })
  await expect(add.first()).toBeDisabled()
  await add.last().scrollIntoViewIfNeeded()
  await shot('ai-agents')
  await add.last().click()
  await expect(settings.getByText('넣었습니다', { exact: true })).toBeVisible()
  expect(readFileSync(join(root, 'home/.codex/AGENTS.md'), 'utf8')).toContain('dotmemo:start')
  expect(readFileSync(join(root, 'home/.agents/skills/dotmemo/SKILL.md'), 'utf8')).toContain('until')
  await settings.getByRole('button', { name: '빼기' }).click()
  await expect.poll(() => existsSync(join(root, 'home/.codex/AGENTS.md'))).toBe(false)
  await page.keyboard.press('Escape')
  await command('ai')
  await expect(page.getByRole('dialog', { name: '기록에 묻기' }).getByRole('button', { name: 'AI 서버 잇기' })).toBeVisible()
  await shot('ai-none')
})

const HAND = join(import.meta.dirname, '../unit/services/agent-guide/copied-by-hand.md')
const openPath = (path: string): Promise<unknown> => app.evaluate(({ app: a }, f) => a.emit('open-file', { preventDefault: () => {} }, f), path)
const drop = (name: string, text: string): string => { const p = join(root, name); writeFileSync(p, text); return p }

test('예전 이름의 안내가 있으면 새 버전에서 새 이름으로 바꾸고 알림창으로 알린다', async () => {
  const at = (p: string): string => join(root, 'home', p)
  await call('settings.setMany', { onboarding_completed: 'true', last_seen_version: '1.3.0-old' })
  await app.close()
  mkdirSync(at('.claude/skills/snotion-record'), { recursive: true })
  cpSync(HAND, at('.claude/skills/snotion-record/SKILL.md'))
  cpSync(HAND, at('.codex/snotion-record.md'))
  writeFileSync(at('.codex/AGENTS.md'), 'S-Notion에 기록을 남기라고 하면 ~/.codex/snotion-record.md를 읽고 그대로 한다.\n')
  // 자동 안내를 켠다
  process.env['SNOTION_BACKGROUND'] = '1'
  ;({ app, page, errors } = await launchApp(join(root, 'data')).finally(() => delete process.env['SNOTION_BACKGROUND']))
  await page.waitForFunction(() => (window as { __snotionReady?: boolean }).__snotionReady)
  // 새 소식이 먼저 떠 있으면 닫은 뒤에 나온다
  const news = page.getByRole('dialog', { name: '새로운 기능' })
  const told = page.getByRole('dialog', { name: 'AI 도구에 새 스킬을 등록했습니다' })
  await expect(news).toBeVisible()
  await page.waitForTimeout(3500)
  await expect(told).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(told).toBeVisible({ timeout: 15_000 })
  await expect(told).toContainText('Claude Code, Codex')
  await shot('agent-notice')
  expect([existsSync(at('.claude/skills/dotmemo/SKILL.md')), existsSync(at('.claude/skills/snotion-record')), existsSync(at('.codex/snotion-record.md'))]).toEqual([true, false, false])
  await told.getByRole('button', { name: '할 수 있는 것 보기' }).click()
  const settings = page.getByRole('dialog', { name: '설정' })
  await expect(settings.getByText('넣었습니다', { exact: true })).toHaveCount(2)
  await settings.getByText('이렇게 말하면 됩니다').scrollIntoViewIfNeeded()
  await shot('agent-says')
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.setContentSize(720, 700))
  await call('settings.set', 'theme', 'Dark')
  await settings.getByText('이렇게 말하면 됩니다').scrollIntoViewIfNeeded()
  await shot('agent-says-dark')
})

test('AI가 넘긴 파일로 일정, 일지, 연차를 넣고 알림에서 모두 되돌린다', async () => {
  const views = async (scope: string): Promise<number> => (await call<unknown[]>('views.list', scope)).length
  const undo = page.getByRole('button', { name: '실행 취소' })
  await openPath(drop('trip.md', '---\ndotmemo: event\ntitle: 부산 출장\ndate: 2027-01-04\nuntil: 2027-01-06\n---\n- 묵는 곳\n'))
  await expect(page.getByText('넣었습니다: 일정 ‘부산 출장’', { exact: false })).toBeVisible()
  expect(await views('span')).toBe(1)
  await undo.click()
  await expect.poll(() => views('span')).toBe(0)
  await openPath(drop('leave.md', '---\ndotmemo: leave\ndate: 2027-01-11\nuntil: 2027-01-12\n---\n'))
  await expect(page.getByText('연차를 넣었습니다: 2027-01-11, 2027-01-12')).toBeVisible()
  expect(await views('leave')).toBe(2)
  await undo.last().click()
  await expect.poll(() => views('leave')).toBe(0)
  const day = await call<{ id: string }>('entries.journal', '2026-04-13', true)
  await call('entries.update', day.id, { content: '아침에 적은 글\n' })
  await openPath(drop('day.md', '---\ndotmemo: journal\ndate: 2026-04-13\n---\n- [ ] 견적서 >2026-04-17\n'))
  await expect(page.locator('.ProseMirror').first()).toContainText('견적서')
  expect(await content(day.id)).toMatch(/^아침에 적은 글\n[\s\S]*- \[ \] 견적서 >2026-04-17\n$/)
  await undo.last().click()
  await expect.poll(() => content(day.id)).toBe('아침에 적은 글\n')
  await openPath(drop('wrong.md', '---\ndotmemo: event\ntitle: 회의\ndate: 내일\n---\n'))
  await expect(page.getByText('date의 값 ‘내일’', { exact: false })).toBeVisible()
  expect(readFileSync(join(root, 'wrong.md.result.txt'), 'utf8')).toMatch(/^ERROR\n/)
})

test('안내대로 쓴 보고서의 구성도와 SVG 그림, 표, 콜아웃이 본문에 보인다', async () => {
  const guide = await call<string>('agentGuide.text')
  const report = /^````markdown\n([\s\S]*?)^````$/m.exec(guide)![1]!
  writeFileSync(join(root, '구성도.svg'), '<svg xmlns="http://www.w3.org/2000/svg" width="360" height="90" viewBox="0 0 360 90"><rect width="360" height="90" fill="#fff"/><rect x="10" y="20" width="140" height="50" rx="8" fill="#dbeafe" stroke="#2563eb"/><text x="80" y="50" text-anchor="middle" font-size="14">현장 PC</text><path d="M150 45h60" stroke="#475569" stroke-width="2"/><rect x="210" y="20" width="140" height="50" rx="8" fill="#dcfce7" stroke="#16a34a"/><text x="280" y="50" text-anchor="middle" font-size="14">기록 서버</text></svg>')
  await openPath(drop('report.md', report.replace('## 결과', '![구성도](구성도.svg)\n\n## 결과')))
  const body = page.locator('.ProseMirror').first()
  await expect(body.locator('.diagram svg')).toContainText('API 서버', { timeout: 20_000 })
  await expect.poll(() => body.locator('img[alt="구성도"]').evaluate((i) => (i as HTMLImageElement).naturalWidth)).toBeGreaterThan(100)
  await expect(body.locator('table')).toBeVisible()
  await shot('agent-report')
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.setContentSize(720, 900))
  await call('settings.set', 'theme', 'Dark')
  await expect(body.locator('.diagram svg')).toBeVisible()
  await shot('agent-report-dark')
})
