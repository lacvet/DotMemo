/** vLLM의 OpenAI 호환 서버와 말하는 어댑터. 흘러오는 답은 eventsource-parser로 읽는다 */
import http, { type IncomingMessage } from 'node:http'
import https from 'node:https'
import { createParser } from 'eventsource-parser'
import type { AiAddress, AiModel } from '../../../shared/ai'
import { tr } from '../../../shared/i18n'
import { through } from '../../net-guard/gate'
import { authorities } from '../authorities'

export interface Target { at: AiAddress; key: string | null }
export interface Ask {
  model: string
  system: string
  user: string
  /** 함께 보낼 그림의 data URL */
  image?: string
  /** 정해진 모양의 JSON으로 답하게 한다 */
  schema?: { name: string; schema: object }
  quick: boolean
}
export interface Answer { text: string; cut: boolean }

const CONNECT_MS = 10_000
/** 다른 사람의 요청이 밀려 있으면 첫 글자가 늦다 */
const QUIET_MS = 180_000
const MOST = 4_000_000
const CHAT = '/chat/completions'

function why(e: NodeJS.ErrnoException, signal: AbortSignal): Error {
  const code = e.code ?? ''
  // 받는 도중에 멈추면 Node는 끊어진 것으로 알린다
  if (signal.aborted) return Object.assign(new Error(signal.reason?.name === 'TimeoutError' ? tr('서버에 닿지 않습니다. 주소와 회사 네트워크 연결을 확인하세요.') : tr('멈췄습니다.')), { name: 'AbortError' })
  if (code === 'ECONNREFUSED') return new Error(tr('서버가 답하지 않습니다. 서버가 켜져 있는지, 포트가 맞는지 확인하세요.'))
  if (/^(ENOTFOUND|EAI_AGAIN)$/.test(code)) return new Error(tr('그 이름의 서버를 찾지 못했습니다. 주소를 확인하세요.'))
  if (/^(ETIMEDOUT|EHOSTUNREACH|ENETUNREACH|EHOSTDOWN)$/.test(code)) return new Error(tr('서버에 닿지 않습니다. 주소와 회사 네트워크 연결을 확인하세요.'))
  if (/CERT|SELF_SIGNED|UNABLE_TO_VERIFY/.test(code)) return new Error(tr('서버의 인증서를 믿을 수 없습니다. 회사의 인증서를 이 컴퓨터에 설치한 뒤 다시 하세요.'))
  if (code === 'EPROTO' || code === 'ERR_SSL_WRONG_VERSION_NUMBER') return new Error(tr('https가 아닌 서버입니다. 주소를 http://로 적어 보세요.'))
  if (/^(ECONNRESET|EPIPE)$/.test(code) || code.startsWith('HPE_')) return new Error(tr('답을 받는 도중에 연결이 끊어졌습니다. 다시 하세요.'))
  return e
}

/** 답의 머리를 받을 때까지. 다른 주소로 넘기는 답(3xx)은 따라가지 않는다 */
function open({ at, key }: Target, path: string, body: object | null, signal: AbortSignal): Promise<IncomingMessage> {
  return new Promise((resolve, reject) => {
    const data = body && Buffer.from(JSON.stringify(body))
    const req = (at.secure ? https : http).request(`${at.base}${path}`, {
      method: data ? 'POST' : 'GET', signal, agent: false, ...(at.secure && { ca: authorities() }),
      headers: { accept: path === CHAT ? 'text/event-stream' : 'application/json', ...(data && { 'content-type': 'application/json', 'content-length': data.length }), ...(key && { authorization: `Bearer ${key}` }) }
    }, resolve)
    const slow = setTimeout(() => req.destroy(Object.assign(new Error('timeout'), { code: 'ETIMEDOUT' })), CONNECT_MS)
    req.on('socket', (s) => s.once(at.secure ? 'secureConnect' : 'connect', () => clearTimeout(slow)))
    req.setTimeout(QUIET_MS, () => req.destroy(Object.assign(new Error('timeout'), { code: 'ETIMEDOUT' })))
    req.on('error', reject)
    req.on('close', () => clearTimeout(slow))
    req.end(data ?? undefined)
  })
}
async function whole(res: IncomingMessage, most = MOST): Promise<string> {
  const out: Buffer[] = []
  let size = 0
  for await (const c of res as AsyncIterable<Buffer>) {
    size += c.length
    if (size > most) { res.destroy(); break }
    out.push(c)
  }
  return Buffer.concat(out).toString('utf8')
}
export class ServerError extends Error {
  constructor(readonly status: number, message: string) { super(message) }
}
interface Problem { error?: { message?: string } | string; message?: string; detail?: unknown }
const said = (p: Problem): string => (typeof p.error === 'string' ? p.error : p.error?.message) || p.message || (typeof p.detail === 'string' ? p.detail : '')
async function refused(res: IncomingMessage): Promise<ServerError> {
  const status = res.statusCode ?? 0
  const text = await whole(res, 20_000).catch(() => '')
  let detail = ''
  try { detail = said(JSON.parse(text) as Problem) } catch { /* HTML로 답하는 서버가 있다 */ }
  detail = detail.replace(/\s+/g, ' ').slice(0, 300)
  if (status === 401 || status === 403) return new ServerError(status, tr('서버가 키를 받지 않았습니다. API 키를 확인하세요.'))
  if (status === 404) return new ServerError(status, tr('이 주소에서 AI 서버를 찾지 못했습니다. 주소와 모델을 확인하세요.'))
  if (status === 429 || status === 503) return new ServerError(status, tr('서버가 바쁩니다. 잠시 뒤에 다시 하세요.'))
  return new ServerError(status, detail ? tr('서버가 거절했습니다({status}): {detail}', { status, detail }) : tr('서버가 거절했습니다({status}).', { status }))
}

export function listModels(t: Target, signal: AbortSignal): Promise<AiModel[]> {
  return through(t.at.host, t.at.port, async () => {
    try {
      const res = await open(t, '/models', null, signal)
      if (res.statusCode !== 200) throw await refused(res)
      let list: { id?: unknown; max_model_len?: unknown }[] | undefined
      try { list = (JSON.parse(await whole(res)) as { data?: [] }).data } catch { /* 아래에서 알린다 */ }
      if (!Array.isArray(list)) throw new Error(tr('이 주소에서 AI 서버를 찾지 못했습니다. 주소와 모델을 확인하세요.'))
      return list.flatMap((m) => (typeof m?.id === 'string' ? [{ id: m.id, room: Number(m.max_model_len) || null }] : []))
    } catch (e) {
      throw why(e as Error, signal)
    }
  })
}

/** 글마다 숫자 묶음 하나를 받는다. 임베딩 모델이 아니면 서버가 거절한다 */
export function embed(t: Target, model: string, texts: string[], signal: AbortSignal): Promise<number[][]> {
  return through(t.at.host, t.at.port, async () => {
    try {
      const res = await open(t, '/embeddings', { model, input: texts, encoding_format: 'float' }, signal)
      if (res.statusCode !== 200) throw await refused(res)
      let list: { embedding?: unknown }[] | undefined
      try { list = (JSON.parse(await whole(res)) as { data?: [] } | null)?.data } catch { /* 모양이 다르면 빈 것으로 본다 */ }
      return Array.isArray(list) ? list.flatMap((v) => (Array.isArray(v?.embedding) && v.embedding.every((n) => typeof n === 'number') ? [v.embedding as number[]] : [])) : []
    } catch (e) {
      throw why(e as Error, signal)
    }
  })
}

/** 답을 흘려 받는다. 생각한 글은 버리고, 생각하는 중이라는 것만 알린다 */
export function chat(t: Target, ask: Ask, signal: AbortSignal, onText: (text: string, thinking: boolean) => void): Promise<Answer> {
  const user = ask.image ? [{ type: 'image_url', image_url: { url: ask.image } }, { type: 'text', text: ask.user }] : ask.user
  const body = (extras: boolean): object => ({
    model: ask.model, stream: true, temperature: 0.2, messages: [{ role: 'system', content: ask.system }, { role: 'user', content: user }],
    ...(extras && ask.schema && { response_format: { type: 'json_schema', json_schema: ask.schema } }),
    ...(extras && ask.quick && { chat_template_kwargs: { enable_thinking: false } })
  })
  return through(t.at.host, t.at.port, async () => {
    try {
      let res = await open(t, CHAT, body(true), signal)
      // 모르는 항목을 거절하는 서버가 있다. 모양은 시키는 말에도 적어 두었으므로 빼고 한 번 더 한다
      if ((res.statusCode === 400 || res.statusCode === 422) && (ask.schema || ask.quick)) {
        res.resume()
        res = await open(t, CHAT, body(false), signal)
      }
      if (res.statusCode !== 200) throw await refused(res)
      return await stream(res, onText)
    } catch (e) {
      throw why(e as Error, signal)
    }
  })
}

interface Chunk extends Problem {
  object?: string
  choices?: { delta?: { content?: string | null; reasoning?: string | null; reasoning_content?: string | null }; message?: { content?: string | null }; finish_reason?: string | null }[]
}
async function stream(res: IncomingMessage, onText: (text: string, thinking: boolean) => void): Promise<Answer> {
  let raw = ''
  let sent = 0
  let [cut, ended] = [false, false]
  let failed: Error | null = null
  const take = (json: string): void => {
    if (json === '[DONE]') { ended = true; return }
    const c = JSON.parse(json) as Chunk
    if (c.error || c.object === 'error') { failed = new Error(tr('서버가 답을 만들다가 멈췄습니다: {why}', { why: said(c).slice(0, 300) })); return }
    const one = c.choices?.[0]
    if (!one) return
    raw += one.delta?.content ?? one.message?.content ?? ''
    if (one.finish_reason) ended = true
    if (one.finish_reason === 'length') cut = true
    const text = spoken(raw)
    // 태그가 반쯤 온 동안은 보이지 않는다
    if (text === null || (!text && (one.delta?.reasoning || one.delta?.reasoning_content))) { onText('', true); return }
    if (text.length > sent) { onText(text.slice(sent), false); sent = text.length }
  }
  // 흘려 보내지 못하는 서버는 한 덩어리로 답한다
  if (/json/.test(res.headers['content-type'] ?? '')) take(await whole(res))
  else {
    const parser = createParser({ onEvent: (e) => take(e.data) })
    const read = new TextDecoder()
    let size = 0
    for await (const c of res as AsyncIterable<Buffer>) {
      size += c.length
      if (size > MOST * 4) { res.destroy(); throw new Error(tr('답이 너무 길어 멈췄습니다.')) }
      parser.feed(read.decode(c, { stream: true }))
      // 다 답하고도 연결을 열어 두는 서버가 있다. for를 나가면 연결도 닫힌다
      if (failed || ended) break
    }
  }
  if (failed) throw failed as Error
  if (!ended) throw new Error(tr('답을 받는 도중에 연결이 끊어졌습니다. 다시 하세요.'))
  return { text: (spoken(raw) ?? '').trim(), cut }
}
/** 생각을 따로 나누지 않는 서버는 답 앞에 <think>…</think>로 보낸다. 아직 생각하는 중이면 null */
export function spoken(raw: string): string | null {
  const t = raw.trimStart()
  if (!t) return ''
  if (t.length < 7 && '<think>'.startsWith(t)) return null
  if (!t.startsWith('<think>')) return raw
  const end = t.indexOf('</think>')
  return end < 0 ? null : t.slice(end + 8).trimStart()
}
