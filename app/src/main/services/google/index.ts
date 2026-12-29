/** 구글 달력 보기: 잇기, 읽기, 보관. 일정은 기록과 섞지 않고 이 컴퓨터의 파일 하나에만 둔다 */
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import type { CompanyRules } from '../../../shared/company'
import { GOOGLE_SCOPES, googleBlocked, readEvent, type GoogleCalendar, type GoogleClient, type GoogleEvent, type GoogleState, type RawEvent } from '../../../shared/google'
import { tr } from '../../../shared/i18n'
import type { Sealer } from '../sealer'
import { ask, askAll, GoogleError, type Ends } from './client'
import { signIn } from './sign-in'

export interface GoogleHost {
  /** 이은 계정과 읽어 둔 일정을 두는 파일. 데이터 폴더 밖이라 백업과 맞추기에 들지 않는다 */
  file: string
  cache: string
  ends: Ends
  rules(): CompanyRules
  sealer: Sealer
  openBrowser(url: string): Promise<void>
  changed(): void
  now?(): number
}
interface Kept { client: string; secret: string; token: string | null; calendars: GoogleCalendar[] }
interface Cache { readAt: string; events: GoogleEvent[] }
interface Tokens { access_token?: string; expires_in?: number; refresh_token?: string; scope?: string }
interface RawCalendar { id?: string; summary?: string; summaryOverride?: string; backgroundColor?: string; selected?: boolean; primary?: boolean; deleted?: boolean }

const STALE_MS = 10 * 60_000
const DAY_MS = 86_400_000
/** 읽어 두는 기간 */
const BACK = 366
const AHEAD = 550
const EMPTY: Cache = { readAt: '', events: [] }

async function load<T>(file: string): Promise<T | null> {
  try { return JSON.parse(await readFile(file, 'utf8')) as T } catch { return null }
}
async function store(file: string, value: unknown): Promise<void> {
  await mkdir(dirname(file), { recursive: true })
  await writeFile(`${file}.tmp`, JSON.stringify(value), { mode: 0o600 })
  await rename(`${file}.tmp`, file)
}

export class Google {
  private kept: Promise<Kept | null> | undefined
  private cached: Promise<Cache> | undefined
  private access: { token: string; until: number } | null = null
  private signing: AbortController | null = null
  private reading: { work: Promise<void>; stop: AbortController } | null = null
  private tried = 0
  private writing: Promise<unknown> = Promise.resolve()
  private error: string | null = null
  constructor(private readonly host: GoogleHost) {}

  private now(): number { return this.host.now?.() ?? Date.now() }
  private read(): Promise<Kept | null> {
    return (this.kept ??= load<Kept>(this.host.file).then((k) => (k && typeof k.client === 'string' && typeof k.secret === 'string' && Array.isArray(k.calendars) ? k : null)))
  }
  private cache(): Promise<Cache> {
    return (this.cached ??= load<Cache>(this.host.cache).then((c) => (c && Array.isArray(c.events) ? c : EMPTY)))
  }
  private async save(next: Kept): Promise<void> {
    await store(this.host.file, next)
    this.kept = Promise.resolve(next)
  }
  /** 고르기와 읽기가 겹쳐도 서로의 것을 덮지 않게 한 줄로 세워 쓴다 */
  private update(change: (k: Kept) => Kept): Promise<void> {
    const next = this.writing.then(async () => {
      const k = await this.read()
      if (k) await this.save(change(k))
    })
    this.writing = next.catch(() => {})
    return next
  }
  private allowed(): void {
    const why = googleBlocked(this.host.rules())
    if (why) throw new Error(why === 'policy' ? tr('회사 정책으로 구글 달력을 쓸 수 없습니다.') : tr('사내 모드에서는 구글에 연결하지 않습니다.'))
  }
  async state(): Promise<GoogleState> {
    const k = await this.read()
    return {
      on: !!k?.token, blocked: googleBlocked(this.host.rules()), client: k?.client ?? '', calendars: k?.token ? k.calendars : [],
      readAt: (await this.cache()).readAt || null, error: this.error, again: !!k && !k.token
    }
  }

  async connect(client?: GoogleClient): Promise<GoogleState> {
    this.allowed()
    if (!(await this.host.sealer.available())) throw new Error(tr('이 컴퓨터에서는 로그인을 암호로 보관할 수 없어 잇지 않았습니다.'))
    const old = await this.read()
    const id = client?.id.trim() || old?.client
    const secret = client ? client.secret.trim() : old ? await this.open(old.secret) : ''
    if (!id || !secret) throw new Error(tr('클라이언트 ID와 보안 비밀번호를 적으세요.'))
    this.signing?.abort()
    const stop = (this.signing = new AbortController())
    try {
      const got = await signIn(this.host.ends.sign, id, this.host.openBrowser, stop.signal)
      const t = await ask<Tokens>(this.host.ends.token, { form: { client_id: id, client_secret: secret, code: got.code, code_verifier: got.verifier, grant_type: 'authorization_code', redirect_uri: got.redirect } }, stop.signal)
      if (!t.access_token || !t.refresh_token) throw new Error(tr('구글의 답을 읽지 못했습니다. 잠시 뒤에 다시 하세요.'))
      // 구글의 화면에서는 권한을 하나씩 뺄 수 있다
      const given = new Set((t.scope ?? '').split(' '))
      if (t.scope && !GOOGLE_SCOPES.every((s) => given.has(s))) throw new Error(tr('구글 화면에서 달력을 보는 권한에 모두 체크해야 합니다. 다시 이으세요.'))
      this.keepAccess(t)
      const calendars = await this.listCalendars(t.access_token, old?.calendars ?? [], stop.signal)
      const seal = async (s: string): Promise<string> => (await this.host.sealer.seal(s)).toString('base64')
      await this.save({ client: id, secret: await seal(secret), token: await seal(t.refresh_token), calendars })
    } finally {
      if (this.signing === stop) this.signing = null
    }
    await this.fetch(true)
    return this.state()
  }
  cancel(): void { this.signing?.abort() }
  /** 잠그거나 사내 모드를 켰을 때 */
  stopAll(): void { this.cancel(); this.reading?.stop.abort() }

  /** 구글에도 끊었다고 알린다. 닿지 않아도 이 컴퓨터에서는 지운다 */
  async disconnect(): Promise<GoogleState> {
    this.stopAll()
    const k = await this.read()
    if (k?.token && !googleBlocked(this.host.rules())) {
      await this.open(k.token).then((token) => ask(this.host.ends.revoke, { form: { token } }, AbortSignal.timeout(8000))).catch(() => {})
    }
    await this.reading?.work
    await this.writing
    await Promise.all([rm(this.host.file, { force: true }), rm(this.host.cache, { force: true })])
    this.kept = Promise.resolve(null)
    this.cached = Promise.resolve(EMPTY)
    this.access = this.error = null
    this.tried = 0
    return this.state()
  }
  async choose(calendar: string, on: boolean): Promise<GoogleState> {
    await this.update((k) => ({ ...k, calendars: k.calendars.map((c) => (c.id === calendar ? { ...c, on } : c)) }))
    if (on) await this.fetch(true)
    return this.state()
  }
  async refresh(): Promise<GoogleState> {
    this.allowed()
    await this.fetch(true)
    return this.state()
  }
  async events(from: string, to: string): Promise<GoogleEvent[]> {
    const k = await this.read()
    if (!k || googleBlocked(this.host.rules())) return []
    void this.fetch(false)
    const on = new Set(k.calendars.filter((c) => c.on).map((c) => c.id))
    return (await this.cache()).events.filter((e) => on.has(e.calendar) && e.from <= to && e.to >= from)
  }

  private async open(sealed: string): Promise<string> {
    try {
      return await this.host.sealer.open(Buffer.from(sealed, 'base64'))
    } catch {
      throw new Error(tr('보관한 구글 로그인을 풀지 못했습니다. 끊은 뒤 다시 이으세요.'))
    }
  }
  private keepAccess(t: Tokens): void {
    this.access = { token: t.access_token!, until: this.now() + ((t.expires_in ?? 3600) - 60) * 1000 }
  }
  private async token(k: Kept, signal: AbortSignal): Promise<string> {
    if (this.access && this.access.until > this.now()) return this.access.token
    try {
      const t = await ask<Tokens>(this.host.ends.token, { form: { client_id: k.client, client_secret: await this.open(k.secret), refresh_token: await this.open(k.token!), grant_type: 'refresh_token' } }, signal)
      if (!t.access_token) throw new Error(tr('구글의 답을 읽지 못했습니다. 잠시 뒤에 다시 하세요.'))
      this.keepAccess(t)
      return t.access_token
    } catch (e) {
      if (!(e instanceof GoogleError) || e.code !== 'invalid_grant') throw e
      // 구글에서 끊었거나 오래 쓰지 않았다. 읽어 둔 일정은 다시 이을 때까지 둔다
      await this.update((x) => ({ ...x, token: null }))
      throw new Error(tr('구글 로그인이 풀렸습니다. 다시 이으세요.'))
    }
  }
  private async listCalendars(token: string, old: readonly GoogleCalendar[], signal: AbortSignal): Promise<GoogleCalendar[]> {
    const was = new Map(old.map((c) => [c.id, c.on]))
    const list = await askAll<RawCalendar>(`${this.host.ends.calendar}/users/me/calendarList`, { maxResults: '250' }, token, signal)
    return list.flatMap((c) => (c.id && !c.deleted
      ? [{ id: c.id, name: c.summaryOverride || c.summary || c.id, color: /^#[\da-f]{6}$/i.test(c.backgroundColor ?? '') ? c.backgroundColor! : null, on: was.get(c.id) ?? (!!c.primary || !!c.selected) }] : []))
  }

  /** 한 번에 하나만 읽는다. 읽는 동안 또 부탁하면 끝난 뒤에 한 번 더 읽는다 */
  private async fetch(force: boolean): Promise<void> {
    if (this.reading) {
      if (!force) return
      await this.reading.work
    }
    if (!force && this.now() - this.tried < STALE_MS) return
    this.tried = this.now()
    const stop = new AbortController()
    const work = this.readAll(stop.signal).then(() => { this.error = null }, (e: Error) => { if (e.name !== 'AbortError') this.error = e.message })
    this.reading = { work, stop }
    await work
    if (this.reading?.stop === stop) this.reading = null
    this.host.changed()
  }
  private async readAll(signal: AbortSignal): Promise<void> {
    const k = await this.read()
    if (!k?.token || googleBlocked(this.host.rules())) return
    const token = await this.token(k, signal)
    const calendars = await this.listCalendars(token, k.calendars, signal)
    const at = (days: number): string => new Date(this.now() + days * DAY_MS).toISOString()
    const events: GoogleEvent[] = []
    for (const c of calendars.filter((x) => x.on)) {
      const url = `${this.host.ends.calendar}/calendars/${encodeURIComponent(c.id)}/events`
      const raw = await askAll<RawEvent>(url, { singleEvents: 'true', maxResults: '2500', timeMin: at(-BACK), timeMax: at(AHEAD) }, token, signal).catch((e) => {
        // 공유가 끊긴 달력 하나 때문에 나머지를 못 읽지 않게 한다
        if (e instanceof GoogleError && (e.status === 403 || e.status === 404)) return []
        throw e
      })
      events.push(...raw.flatMap((x) => readEvent(x, c) ?? []))
    }
    signal.throwIfAborted()
    // 읽는 사이에 고른 달력이 바뀌었을 수 있다
    await this.update((x) => {
      const now = new Map(x.calendars.map((c) => [c.id, c.on]))
      return { ...x, calendars: calendars.map((c) => ({ ...c, on: now.get(c.id) ?? c.on })) }
    })
    const next: Cache = { readAt: new Date(this.now()).toISOString(), events }
    await store(this.host.cache, next)
    this.cached = Promise.resolve(next)
  }
}
