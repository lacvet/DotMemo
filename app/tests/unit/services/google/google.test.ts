/** 구글 달력: 로그인, 읽기, 막기, 끊기. 구글은 이 컴퓨터 안의 가짜 서버다 */
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { Google } from '../../../../src/main/services/google'
import { signIn } from '../../../../src/main/services/google/sign-in'
import { mergeRules } from '../../../../src/shared/company'
import { eventsOn, googleBlocked, onDay, readEvent } from '../../../../src/shared/google'
import { fakeGoogle, type FakeGoogle } from './server'

const CLIENT = { id: 'client-1', secret: 'secret-1' }
let g: FakeGoogle
let dir: string
let company = false
let at = Date.parse('2026-04-13T03:00:00Z')
let told = 0
const make = (): Google => new Google({
  file: join(dir, 'google.json'), cache: join(dir, 'google-events.json'), rules: () => mergeRules([], { on: company, hosts: ['googleapis.com', 'google.com'] }),
  sealer: { available: async () => true, seal: async (s) => Buffer.from(s).reverse(), open: async (b) => Buffer.from(b).reverse().toString() },
  ends: { sign: `${g.url}/sign`, token: `${g.url}/token`, revoke: `${g.url}/revoke`, calendar: `${g.url}/calendar` },
  openBrowser: async (url) => void g.browse(url).catch(() => {}), changed: () => { told++ }, now: () => at
})
beforeEach(async () => {
  g = await fakeGoogle()
  dir = mkdtempSync(join(tmpdir(), 'snotion-google-'))
  company = false
  at = Date.parse('2026-04-13T03:00:00Z')
  g.events = {
    'me@example.com': [
      { id: 'a', summary: '납품 회의', location: '3층', start: { dateTime: '2026-04-13T14:00:00' }, end: { dateTime: '2026-04-13T15:30:00' } },
      { id: 'b', summary: '전시회', start: { date: '2026-04-14' }, end: { date: '2026-04-17' } },
      { id: 'c', status: 'cancelled' }
    ],
    team: [{ id: 'd', summary: '팀 점심', start: { dateTime: '2026-04-13T12:00:00' }, end: { dateTime: '2026-04-13T13:00:00' } }]
  }
})
afterEach(async () => { await g.close(); rmSync(dir, { recursive: true, force: true }) })
const calls = (path: string): number => g.seen.filter((x) => x.path.startsWith(path)).length

describe('구글의 일정 읽기', () => {
  const cal = { id: 'c', color: null }
  it('종일 일정의 끝은 하루 앞이고, 자정에 끝나면 그날의 24시다', () => {
    expect(readEvent({ id: '1', start: { date: '2026-04-14' }, end: { date: '2026-04-17' } }, cal)).toMatchObject({ from: '2026-04-14', to: '2026-04-16', start: null })
    expect(readEvent({ id: '1', start: { date: '2026-04-14' } }, cal)).toMatchObject({ from: '2026-04-14', to: '2026-04-14' })
    expect(readEvent({ id: '2', start: { dateTime: '2026-04-13T22:00:00' }, end: { dateTime: '2026-04-14T00:00:00' } }, cal)).toMatchObject({ from: '2026-04-13', to: '2026-04-13', start: 1320, end: 1440 })
  })
  it('밤을 넘기는 일정은 날마다 그날의 시간만 차지한다', () => {
    const e = readEvent({ id: '3', summary: '야간 작업', start: { dateTime: '2026-04-13T22:00:00' }, end: { dateTime: '2026-04-15T02:00:00' } }, cal)!
    expect(['2026-04-13', '2026-04-14', '2026-04-15'].map((d) => onDay(e, d))).toEqual([{ start: 1320, end: 1440 }, { start: null, end: null }, { start: 0, end: 120 }])
    expect(eventsOn([e], '2026-04-16')).toEqual([])
  })
  it('지운 일정, 근무 장소, 때를 읽을 수 없는 것은 뺀다', () => {
    expect([{ id: 'x', status: 'cancelled' }, { id: 'x', eventType: 'workingLocation', start: { date: '2026-04-13' } }, { id: 'x', start: { dateTime: 'soon' } }, { id: 'x' }, { start: { date: '2026-04-13' } }].map((r) => readEvent(r, cal))).toEqual([null, null, null, null, null])
  })
})

describe('구글 잇기', () => {
  it('로그인하면 달력 목록과 일정을 읽고, 로그인은 암호로만 남긴다', async () => {
    const s = await make().connect(CLIENT)
    expect(s).toMatchObject({ on: true, error: null, again: false, client: 'client-1', calendars: [{ name: '내 달력', on: true }, { name: '팀 달력', on: false }] })
    const asked = new URL(`http://x${g.seen[0]!.path}`).searchParams
    expect(asked.get('scope')!.split(' ').every((x) => x.endsWith('.readonly'))).toBe(true)
    expect(asked.get('code_challenge_method')).toBe('S256')
    const file = readFileSync(join(dir, 'google.json'), 'utf8')
    for (const secret of ['secret-1', 'refresh-1', 'access-1']) expect(file).not.toContain(secret)
    // 다시 켜도 이어진다
    const again = make()
    expect((await again.events('2026-04-13', '2026-04-19')).map((e) => e.title)).toEqual(['납품 회의', '전시회'])
    expect((await again.choose('team', true)).calendars[1]!.on).toBe(true)
    expect((await again.events('2026-04-13', '2026-04-13')).map((e) => e.title)).toEqual(['납품 회의', '팀 점심'])
  })
  it('거절하거나 권한을 덜 주거나 비밀번호가 틀리면 잇지 않고 까닭을 알린다', async () => {
    g.answer = 'deny'
    await expect(make().connect(CLIENT)).rejects.toThrow('허락하지 않아')
    g.answer = 'less'
    await expect(make().connect(CLIENT)).rejects.toThrow('모두 체크')
    g.answer = 'allow'
    await expect(make().connect({ id: 'client-1', secret: 'wrong' })).rejects.toThrow('받지 않았습니다')
    expect(existsSync(join(dir, 'google.json'))).toBe(false)
  })
  it('다른 곳에서 온 답은 받지 않고, 그만두면 기다리지 않는다', async () => {
    const stop = new AbortController()
    let back = ''
    const wait = signIn(`${g.url}/sign`, 'c', async (url) => { back = new URL(url).searchParams.get('redirect_uri')! }, stop.signal)
    wait.catch(() => {})
    await expect.poll(() => back).not.toBe('')
    expect((await fetch(`${back}/?code=evil&state=guess`)).status).toBe(404)
    stop.abort()
    await expect(wait).rejects.toMatchObject({ name: 'AbortError' })
    await expect(fetch(back)).rejects.toThrow()
  })
})

describe('읽기와 막기', () => {
  it('10분 안에는 다시 읽지 않고, 지나면 뒤에서 읽어 알린다', async () => {
    const x = make()
    await x.connect(CLIENT)
    const n = calls('/calendar/calendars')
    await x.events('2026-04-13', '2026-04-13')
    expect(calls('/calendar/calendars')).toBe(n)
    at += 11 * 60_000
    g.events['me@example.com']!.push({ id: 'e', summary: '새 일정', start: { date: '2026-04-13' }, end: { date: '2026-04-14' } })
    told = 0
    expect(await x.events('2026-04-13', '2026-04-13')).toHaveLength(1)
    await expect.poll(() => told).toBe(1)
    expect((await x.events('2026-04-13', '2026-04-13')).map((e) => e.title)).toContain('새 일정')
  })
  it('사내 모드를 켜면 구글을 사내 주소에 더해 두었어도 요청하지 않고 읽어 둔 것도 보이지 않는다', async () => {
    const x = make()
    await x.connect(CLIENT)
    company = true
    at += 60 * 60_000
    const n = g.seen.length
    expect(await x.events('2026-04-13', '2026-04-13')).toEqual([])
    await expect(x.refresh()).rejects.toThrow('사내 모드')
    await expect(x.connect()).rejects.toThrow('사내 모드')
    expect((await x.state()).blocked).toBe('company')
    expect(g.seen).toHaveLength(n)
    company = false
    expect(await x.events('2026-04-13', '2026-04-13')).toHaveLength(1)
  })
  it('정책이 끄거나 바깥 주소를 막으면 막는다', () => {
    const rules = (policy: object) => mergeRules([{ path: 'p', policy: { version: 1, ...policy }, error: null, unknown: [] }], { on: false, hosts: [] })
    expect([rules({}), rules({ google: 'off' }), rules({ openLinks: 'internal' }), rules({ companyMode: 'on' })].map(googleBlocked)).toEqual([null, 'policy', 'company', 'company'])
  })
  it('구글이 답하지 못하면 읽어 둔 것을 그대로 두고 까닭을 보인다', async () => {
    const x = make()
    await x.connect(CLIENT)
    g.broken = 503
    const s = await x.refresh()
    expect(s.error).toContain('답하지 못합니다')
    expect(await x.events('2026-04-13', '2026-04-13')).toHaveLength(1)
    // 공유가 끊긴 달력 하나는 건너뛴다
    g.broken = 0
    await x.choose('team', true)
    delete g.events['team']
    expect((await x.refresh()).error).toBeNull()
  })
  it('로그인이 풀리면 다시 이으라고 하고, 비밀번호를 다시 적지 않아도 잇는다', async () => {
    const x = make()
    await x.connect(CLIENT)
    at += 2 * 3600_000
    g.revoked = true
    expect(await x.refresh()).toMatchObject({ on: false, again: true, client: 'client-1', error: expect.stringContaining('풀렸습니다') })
    expect(await x.connect()).toMatchObject({ on: true, again: false, error: null })
  })
  it('끊으면 구글에 알리고 파일을 모두 지운다. 닿지 않아도 지운다', async () => {
    const x = make()
    await x.connect(CLIENT)
    expect(await x.disconnect()).toMatchObject({ on: false, client: '', calendars: [], readAt: null })
    expect(g.seen.at(-1)).toMatchObject({ path: '/revoke' })
    expect(['google.json', 'google-events.json'].map((f) => existsSync(join(dir, f)))).toEqual([false, false])
    await x.connect(CLIENT)
    g.broken = 500
    expect((await x.disconnect()).on).toBe(false)
    expect(existsSync(join(dir, 'google.json'))).toBe(false)
    // 사내 모드에서는 구글에 알리지 않고 이 컴퓨터에서만 지운다
    g.broken = 0
    await x.connect(CLIENT)
    company = true
    const n = g.seen.length
    expect(await x.disconnect()).toMatchObject({ client: '', blocked: 'company' })
    expect(g.seen).toHaveLength(n)
    expect(['google.json', 'google-events.json'].map((f) => existsSync(join(dir, f)))).toEqual([false, false])
  })
})
