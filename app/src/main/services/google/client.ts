/** 구글과 말하는 어댑터. 요청하는 동안만, 정해 둔 구글 주소로만 문을 연다 */
import http from 'node:http'
import https from 'node:https'
import { tr } from '../../../shared/i18n'
import { through } from '../../net-guard/gate'
import { authorities } from '../authorities'

export interface Ends { sign: string; token: string; revoke: string; calendar: string }
export const GOOGLE: Ends = {
  sign: 'https://accounts.google.com/o/oauth2/v2/auth', token: 'https://oauth2.googleapis.com/token',
  revoke: 'https://oauth2.googleapis.com/revoke', calendar: 'https://www.googleapis.com/calendar/v3'
}
const WAIT_MS = 20_000
const MOST = 20_000_000

export class GoogleError extends Error {
  /** code는 구글이 적은 까닭(invalid_grant 따위) */
  constructor(readonly status: number, readonly code: string, message: string) { super(message) }
}
interface Problem { error?: string | { message?: string; status?: string }; error_description?: string }
function refused(status: number, text: string): GoogleError {
  let p: Problem | null = null
  try { p = JSON.parse(text) as Problem } catch { /* 아래에서 번호만 알린다 */ }
  const code = typeof p?.error === 'string' ? p.error : p?.error?.status ?? ''
  const detail = ((typeof p?.error === 'object' ? p.error.message : p?.error_description) || code).replace(/\s+/g, ' ').slice(0, 200)
  if (code === 'invalid_client' || code === 'unauthorized_client') return new GoogleError(status, code, tr('구글이 클라이언트 ID나 보안 비밀번호를 받지 않았습니다. 다시 확인하세요.'))
  if (status === 429 || status >= 500) return new GoogleError(status, code, tr('구글이 지금은 답하지 못합니다. 잠시 뒤에 다시 하세요.'))
  return new GoogleError(status, code, detail ? tr('구글이 거절했습니다({status}): {detail}', { status, detail }) : tr('구글이 거절했습니다({status}).', { status }))
}

/** JSON을 받는다. form이 있으면 그것을 보낸다. 다른 주소로 넘기는 답은 따라가지 않는다 */
export function ask<T>(address: string, o: { token?: string; form?: Record<string, string> }, signal: AbortSignal): Promise<T> {
  const url = new URL(address)
  const secure = url.protocol === 'https:'
  const data = o.form && Buffer.from(new URLSearchParams(o.form).toString())
  return through(url.hostname, Number(url.port) || (secure ? 443 : 80), () => new Promise<T>((resolve, reject) => {
    const failed = (): void => reject(signal.aborted ? Object.assign(new Error(tr('멈췄습니다.')), { name: 'AbortError' }) : new Error(tr('구글에 닿지 않습니다. 인터넷 연결을 확인하세요.')))
    const req = (secure ? https : http).request(url, {
      method: data ? 'POST' : 'GET', signal, agent: false, ...(secure && { ca: authorities() }),
      headers: { accept: 'application/json', ...(o.token && { authorization: `Bearer ${o.token}` }), ...(data && { 'content-type': 'application/x-www-form-urlencoded', 'content-length': data.length }) }
    }, (res) => {
      const out: Buffer[] = []
      let size = 0
      res.on('data', (c: Buffer) => { size += c.length; if (size > MOST) req.destroy(); else out.push(c) })
      res.on('error', failed)
      res.on('close', () => { if (!res.complete) failed() })
      res.on('end', () => {
        const text = Buffer.concat(out).toString('utf8')
        if (res.statusCode !== 200) return reject(refused(res.statusCode ?? 0, text))
        try { resolve((text ? JSON.parse(text) : {}) as T) } catch { reject(new Error(tr('구글의 답을 읽지 못했습니다. 잠시 뒤에 다시 하세요.'))) }
      })
    })
    req.setTimeout(WAIT_MS, () => req.destroy())
    req.on('error', failed)
    req.end(data)
  }))
}
/** 쪽을 넘기며 끝까지 읽는다 */
export async function askAll<T>(address: string, query: Record<string, string>, token: string, signal: AbortSignal): Promise<T[]> {
  const all: T[] = []
  let page: string | undefined
  for (let n = 0; n < 40; n++) {
    const r = await ask<{ items?: T[]; nextPageToken?: string }>(`${address}?${new URLSearchParams({ ...query, ...(page && { pageToken: page }) }).toString()}`, { token }, signal)
    all.push(...(Array.isArray(r.items) ? r.items : []))
    page = r.nextPageToken
    if (!page) break
  }
  return all
}
