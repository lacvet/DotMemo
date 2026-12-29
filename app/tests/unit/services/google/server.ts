/** 구글처럼 답하는 가짜 서버. 이 컴퓨터 안에만 띄운다. 자료는 모두 지어낸 것이다 */
import { createHash } from 'node:crypto'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { GOOGLE_SCOPES, type RawEvent } from '../../../../src/shared/google'

export interface FakeGoogle {
  url: string
  /** 받은 요청의 경로와 내용 */
  seen: { path: string; auth: string | undefined; form: URLSearchParams }[]
  calendars: object[]
  events: Record<string, RawEvent[]>
  /** 로그인 화면에서 사용자가 한 일 */
  answer: 'allow' | 'deny' | 'less'
  /** 갱신 토큰이 풀렸다 */
  revoked: boolean
  /** 이 번호로 거절한다. 0이면 답한다 */
  broken: number
  /** 브라우저처럼 로그인 주소를 열고, 돌려보내는 곳까지 따라간다 */
  browse(address: string): Promise<string>
  close(): Promise<unknown>
}
export async function fakeGoogle(): Promise<FakeGoogle> {
  let challenge = ''
  let back = ''
  const g: FakeGoogle = {
    url: '', seen: [], answer: 'allow', revoked: false, broken: 0,
    calendars: [{ id: 'me@example.com', summary: '내 달력', primary: true, backgroundColor: '#3f51b5' }, { id: 'team', summary: '팀 달력', backgroundColor: '#0b8043' }],
    events: {},
    browse: async (address) => (await fetch(address)).text(),
    close: async () => {}
  }
  const server = http.createServer((req, res) => {
    let raw = ''
    req.on('data', (c) => { raw += c })
    req.on('end', () => {
      const u = new URL(req.url!, 'http://x')
      const form = new URLSearchParams(raw)
      g.seen.push({ path: u.pathname + u.search, auth: req.headers.authorization, form })
      const json = (body: object, status = 200): void => { res.statusCode = status; res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(body)) }
      if (u.pathname === '/sign') {
        const q = u.searchParams
        challenge = q.get('code_challenge')!
        back = q.get('redirect_uri')!
        res.statusCode = 302
        res.setHeader('location', `${back}/?${new URLSearchParams({ state: q.get('state')!, ...(g.answer === 'deny' ? { error: 'access_denied' } : { code: 'code-1' }) }).toString()}`)
        return void res.end()
      }
      if (g.broken) return json({ error: { message: 'backend' } }, g.broken)
      if (u.pathname === '/token') {
        if (form.get('client_secret') !== 'secret-1') return json({ error: 'invalid_client' }, 401)
        if (form.get('grant_type') === 'refresh_token') return g.revoked ? json({ error: 'invalid_grant' }, 400) : json({ access_token: 'access-2', expires_in: 3600 })
        const proof = createHash('sha256').update(form.get('code_verifier') ?? '').digest('base64url')
        if (form.get('code') !== 'code-1' || proof !== challenge || form.get('redirect_uri') !== back) return json({ error: 'invalid_grant' }, 400)
        return json({ access_token: 'access-1', refresh_token: 'refresh-1', expires_in: 3600, scope: (g.answer === 'less' ? GOOGLE_SCOPES.slice(0, 1) : GOOGLE_SCOPES).join(' ') })
      }
      if (u.pathname === '/revoke') return json({})
      if (!/^Bearer access-\d$/.test(req.headers.authorization ?? '')) return json({ error: { message: 'no' } }, 401)
      if (u.pathname === '/calendar/users/me/calendarList') return json({ items: g.calendars })
      const id = decodeURIComponent(/^\/calendar\/calendars\/([^/]+)\/events$/.exec(u.pathname)?.[1] ?? '')
      const list = g.events[id]
      if (!list) return json({ error: { message: 'Not Found' } }, 404)
      // 두 쪽으로 나누어 준다
      const page = u.searchParams.get('pageToken')
      const half = Math.ceil(list.length / 2)
      json(page ? { items: list.slice(half) } : { items: list.slice(0, half), ...(list.length > half && { nextPageToken: 'p2' }) })
    })
  })
  await new Promise<void>((r) => void server.listen(0, '127.0.0.1', r))
  g.url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  g.close = () => new Promise((r) => { server.closeAllConnections(); server.close(r) })
  return g
}
