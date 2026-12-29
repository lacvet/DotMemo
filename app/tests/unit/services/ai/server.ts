/** vLLM처럼 답하는 가짜 서버. 이 컴퓨터 안에만 띄운다 */
import http, { type IncomingMessage, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'

export interface Seen { path: string; auth: string | undefined; body: { model: string; messages: { role: string; content: string }[]; response_format?: unknown; chat_template_kwargs?: unknown } | null }
export type Reply = (q: Seen, n: number, res: ServerResponse, req: IncomingMessage) => string | undefined
export const sse = (...chunks: object[]): string => `${chunks.map((c) => `data: ${JSON.stringify(c)}\n\n`).join('')}data: [DONE]\n\n`
export const say = (text: string, end = 'stop'): string => sse(...[...text.match(/[\s\S]{1,7}/gu) ?? []].map((content) => ({ choices: [{ delta: { content } }] })), { choices: [{ delta: {}, finish_reason: end }] })

export async function fakeServer(reply: Reply, models: object[] = [{ id: 'team/model-8b', max_model_len: 32768 }]) {
  const seen: Seen[] = []
  const server = http.createServer((req, res) => {
    let raw = ''
    req.on('data', (c) => { raw += c })
    req.on('end', () => {
      const q: Seen = { path: req.url!, auth: req.headers.authorization, body: raw ? JSON.parse(raw) : null }
      seen.push(q)
      if (req.url === '/v1/models') { res.setHeader('content-type', 'application/json'); return void res.end(JSON.stringify({ object: 'list', data: models })) }
      const out = reply(q, seen.filter((x) => x.body).length, res, req)
      if (out === undefined) return
      if (!res.headersSent) res.setHeader('content-type', 'text/event-stream')
      // 한글 한 글자가 두 덩어리로 갈라져 와도 읽어야 한다
      const b = Buffer.from(out)
      const mid = Math.floor(b.length / 2)
      res.write(b.subarray(0, mid))
      setTimeout(() => res.end(b.subarray(mid)), 5)
    })
  })
  await new Promise<void>((r) => void server.listen(0, '127.0.0.1', r))
  const port = (server.address() as AddressInfo).port
  return { url: `http://127.0.0.1:${port}`, port, seen, close: () => new Promise((r) => { server.closeAllConnections(); server.close(r) }) }
}
