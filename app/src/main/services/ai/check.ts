/** AI 서버 점검: 지어낸 짧은 부탁과 그림을 보내 빠르기, 답의 모양, 그림 읽기, 임베딩을 본다. 기록은 보내지 않는다 */
import type { AiCheck } from '../../../shared/ai'
import { ServerError, type Answer } from './client'
import type { Prompt } from './prompts'

type Send = (p: Prompt, onText?: (text: string, thinking: boolean) => void) => Promise<Answer>
const PLAIN = 'Follow the request exactly. Answer in plain text without headings.'
/** 한꺼번에 온 답으로는 빠르기를 재지 않는다 */
const SHORTEST = 0.2
/** 숫자 7305만 있는 348×156 그림. 네모로 그린 것이라 글꼴이 들어 있지 않다. 글로는 숫자를 알려 주지 않는다 */
const NUMBER = '7305'
const PICTURE = 'data:image/png;base64,'
  + 'iVBORw0KGgoAAAANSUhEUgAAAVwAAACcAQAAAAAb8i6BAAAAb0lEQVR42u3XQQrAIAxE0dyg979lbtBC08ZqkCIu52c1kOduELVzYQwMBoPB4B/sFvOE415EyBVYE8e4teDWhdo6sBKO/lSc1QKL4rcwebeM'
  + '1QKr4taioUhg8Ax3p8DCuD5cPwGsifnRg8FgMHgbX/Pc47ttY1o0AAAAAElFTkSuQmCC'
/** 서버 하나에 모델이 여럿이면 임베딩일 듯한 이름부터 이만큼만 물어본다 */
const TRIES = 4
const LIKELY = /embed|bge|gte|\be5\b/i

export interface Finds {
  models(): Promise<string[]>
  embed(model: string, texts: string[]): Promise<number[][]>
}
/** 서버가 못 한다고 답하면 false, 바쁘거나 끊겨 알 수 없으면 null. 사용자가 멈추면 그대로 멈춘다 */
async function able<T>(work: () => Promise<T>): Promise<T | false | null> {
  try {
    return await work()
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e
    return e instanceof ServerError && [400, 404, 405, 415, 422, 501].includes(e.status) ? false : null
  }
}
async function embedder({ models, embed }: Finds): Promise<string | false | null> {
  const all = await able(models)
  if (!all) return all
  const rank = (m: string): number => (LIKELY.test(m) ? 0 : 1)
  let sure = true
  for (const m of [...all].sort((a, b) => rank(a) - rank(b)).slice(0, TRIES)) {
    const got = await able(() => embed(m, ['meeting schedule', 'lunch menu']))
    if (got && got.length === 2 && got.every((v) => v.length > 1)) return m
    if (got === null) sure = false
  }
  return sure ? false : null
}

export async function checkServer(send: Send, finds: Finds, now: () => number = () => performance.now() / 1000): Promise<AiCheck> {
  const start = now()
  let first: number | null = null
  let thinks = false
  let early = 0
  const long = await send({ system: PLAIN, user: 'Write about 300 characters in Korean on why a daily work log is useful.' }, (text, thinking) => {
    if (thinking) thinks = true
    else if (text && first === null) { first = now(); early = text.length }
  })
  const end = now()
  const from = first ?? end
  const took = end - from
  // 부탁에는 JSON을 말하지 않는다. 그래도 JSON이 오면 서버가 모양을 맞춰 준 것이다
  const shaped = await send({
    system: PLAIN, user: 'Name three things found on an office desk in one sentence.',
    schema: { name: 'desk', schema: { type: 'object', properties: { things: { type: 'array', items: { type: 'string' } } }, required: ['things'], additionalProperties: false } }
  })
  const seen = await able(() => send({ system: PLAIN, user: 'What number is written in this picture? Answer with the number only.', image: PICTURE }))
  return {
    first: from - start, speed: took >= SHORTEST ? (long.text.length - early) / took : null, thinks, shape: isDesk(shaped.text),
    sees: seen && seen.text.replace(/\D/g, '').includes(NUMBER), embeds: await embedder(finds)
  }
}
function isDesk(text: string): boolean {
  try {
    return Array.isArray((JSON.parse(text) as { things?: unknown } | null)?.things)
  } catch {
    return false
  }
}
