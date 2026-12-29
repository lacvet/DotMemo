/** AI 서버 점검: 지어낸 짧은 부탁을 두 번 보내 빠르기와 답의 모양을 본다. 기록은 보내지 않는다 */
import type { AiCheck } from '../../../shared/ai'
import type { Answer } from './client'
import type { Prompt } from './prompts'

type Send = (p: Prompt, onText?: (text: string, thinking: boolean) => void) => Promise<Answer>
const PLAIN = 'Follow the request exactly. Answer in plain text without headings.'
/** 한꺼번에 온 답으로는 빠르기를 재지 않는다 */
const SHORTEST = 0.2

export async function checkServer(send: Send, now: () => number = () => performance.now() / 1000): Promise<AiCheck> {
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
  return { first: from - start, speed: took >= SHORTEST ? (long.text.length - early) / took : null, thinks, shape: isDesk(shaped.text) }
}
function isDesk(text: string): boolean {
  try {
    return Array.isArray((JSON.parse(text) as { things?: unknown } | null)?.things)
  } catch {
    return false
  }
}
