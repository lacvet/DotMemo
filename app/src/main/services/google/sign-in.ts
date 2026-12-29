/** 브라우저로 하는 구글 로그인(데스크톱 앱용 OAuth, PKCE). 답은 이 컴퓨터 안의 임시 주소로 한 번만 받는다 */
import { createHash, randomBytes } from 'node:crypto'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { GOOGLE_SCOPES } from '../../../shared/google'
import { lang, tr } from '../../../shared/i18n'

export interface Granted { code: string; verifier: string; redirect: string }
const WAIT_MS = 5 * 60_000
const esc = (t: string): string => t.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)
const page = (text: string): string =>
  `<!doctype html><html lang="${lang()}"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>DotMemo</title><body style="font:16px/1.6 system-ui;display:grid;place-items:center;min-height:90vh;margin:0 24px"><p>${esc(text)}</p></body></html>`

export async function signIn(address: string, client: string, open: (url: string) => Promise<void>, signal: AbortSignal, wait = WAIT_MS): Promise<Granted> {
  const verifier = randomBytes(48).toString('base64url')
  const state = randomBytes(24).toString('base64url')
  const server = http.createServer()
  try {
    await new Promise<void>((ok, no) => { server.once('error', no); server.listen(0, '127.0.0.1', ok) })
    const redirect = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
    const code = new Promise<string>((ok, no) => {
      const stop = (): void => no(Object.assign(new Error(tr('멈췄습니다.')), { name: 'AbortError' }))
      if (signal.aborted) return stop()
      signal.addEventListener('abort', stop, { once: true })
      const late = setTimeout(() => no(new Error(tr('5분 동안 로그인하지 않아 그만두었습니다. 다시 이으세요.'))), wait)
      server.once('close', () => clearTimeout(late))
      server.on('request', (req, res) => {
        const q = new URL(req.url ?? '/', redirect).searchParams
        // 다른 쪽이 보낸 답과 브라우저의 아이콘 요청은 받지 않고 계속 기다린다
        if (q.get('state') !== state) { res.statusCode = 404; return void res.end() }
        const got = q.get('code')
        res.setHeader('content-type', 'text/html; charset=utf-8')
        res.setHeader('connection', 'close')
        res.end(page(got ? tr('다 됐습니다. 이 창을 닫고 DotMemo로 돌아가세요.') : tr('잇지 않았습니다. 이 창을 닫고 DotMemo로 돌아가세요.')), () => (got ? ok(got) : no(new Error(tr('구글에서 허락하지 않아 잇지 않았습니다.')))))
      })
    })
    // 브라우저를 여는 동안 먼저 실패해도 처리되지 않은 오류가 되지 않게 한다
    code.catch(() => {})
    await open(`${address}?${new URLSearchParams({
      client_id: client, redirect_uri: redirect, response_type: 'code', scope: GOOGLE_SCOPES.join(' '), state,
      code_challenge: createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256', access_type: 'offline', prompt: 'consent'
    }).toString()}`)
    return { code: await code, verifier, redirect }
  } finally {
    server.close()
    server.closeAllConnections()
  }
}
