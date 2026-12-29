/** 말한 글에서 일정 만들기 화면 시험의 공통 준비. 서버는 이 컴퓨터 안의 가짜다 */
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { fakeServer, say, type Reply } from '../unit/services/ai/server'
import { launchApp } from './launch'

const SHOTS = process.env['SNOTION_SHOTS']
export let root: string
export let app: ElectronApplication
export let page: Page
export let server: Awaited<ReturnType<typeof fakeServer>>
let errors: string[]
let reply: Reply = () => say('{"items":[]}')
export const answer = (next: Reply): void => { reply = next }

/** 시험마다 빈 자료로 앱과 가짜 서버를 켠다. 정책 파일의 자리는 root/policy.json이고 처음에는 없다 */
export function planTests(): void {
  test.use({ actionTimeout: 6000 })
  test.beforeEach(async () => {
    root = mkdtempSync(join(tmpdir(), 'snotion-ai-plan-'))
    mkdirSync(join(root, 'data'))
    answer(() => say('{"items":[]}'))
    server = await fakeServer((...a) => reply(...a))
    process.env['SNOTION_POLICY'] = join(root, 'policy.json')
    ;({ app, page, errors } = await launchApp(join(root, 'data')).finally(() => delete process.env['SNOTION_POLICY']))
    await ready()
    // 기록이 하나도 없으면 첫 화면은 시작 안내라 할 일 칸이 없다
    await call('entries.create', { title: '준비', content: '', entryDate: day(0) })
  })
  test.afterEach(async () => {
    expect(errors).toEqual([])
    await app.close()
    await server.close()
    rmSync(root, { recursive: true, force: true })
  })
}
export const ready = (): Promise<unknown> => page.waitForFunction(() => (window as { __snotionReady?: boolean }).__snotionReady)
export const shot = async (name: string): Promise<void> => {
  if (!SHOTS) return
  mkdirSync(SHOTS, { recursive: true })
  await page.waitForTimeout(300)
  await page.screenshot({ path: join(SHOTS, `${name}.png`) })
}
export const call = <T>(fn: string, ...args: unknown[]): Promise<T> => page.evaluate(({ f, a }) => {
  const [group, name] = f.split('.') as [string, string]
  return (window as unknown as { snotion: Record<string, Record<string, (...x: unknown[]) => unknown>> }).snotion[group]![name]!(...a)
}, { f: fn, a: args }) as Promise<T>
/** 그림을 읽으면 숨은 창이 생기므로 본 창을 주소로 고른다 */
export const command = (id: string, arg?: string): Promise<void> =>
  app.evaluate(({ BrowserWindow }, x) => BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes('index.html'))!.webContents.send('snotion:event', 'command', x), { id, arg })
/** 잇고 화면을 다시 연다. 설정 화면에서 이으면 다시 열지 않아도 된다 */
export async function connect(): Promise<void> {
  await call('ai.save', { url: server.url, model: 'team/model-8b', room: 32768, quick: true })
  await page.reload()
  await ready()
}
export const asked = (): string[] => server.seen.flatMap((q) => (q.body ? [q.body.messages[1]!.content] : []))
export const items = (...list: object[]): Reply => () => say(JSON.stringify({ items: list }))
export const item = (more: object): object => ({ kind: 'event', title: '회의', date: null, start: null, end: null, until: null, from: '', ...more })
/** 오늘에서 n일 뒤 */
export const day = (n: number): string => {
  const d = new Date()
  d.setDate(d.getDate() + n)
  return d.toLocaleDateString('sv')
}
export type Summary = { title: string; entryDate: string; startTime: string | null }
export type Task = { text: string; dueDate: string }
export const entries = (): Promise<Summary[]> => call('entries.list', {})
export const tasks = (): Promise<Task[]> => call('tasks.list', {})
export const dialog = () => page.getByRole('dialog', { name: 'AI로 일정 만들기' })
