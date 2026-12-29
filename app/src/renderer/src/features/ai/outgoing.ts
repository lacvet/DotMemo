/** 보낼 글을 나가기 전에 확인한다. 제목도 서버로 가므로 본문과 같이 보고 가린다 */
import type { AiPart } from '../../../../shared/ai'

/** 번호가 있으면 물어보고, 가리기로 한 것을 가리는 함수를 준다. 그만두면 null */
export type Check = (texts: string[]) => Promise<((text: string) => string) | null>

/** masked: 본문에서 가린 것이 있다. 그때는 답으로 본문을 바꾸지 않는다 */
export async function outgoing(sent: readonly AiPart[], check: Check): Promise<{ parts: AiPart[]; masked: boolean } | null> {
  const clean = await check([...sent.map((p) => p.title), ...sent.map((p) => p.text)])
  if (!clean) return null
  const parts = sent.map((p) => ({ ...p, title: clean(p.title), text: clean(p.text) }))
  return { parts, masked: parts.some((p, i) => p.text !== sent[i]!.text) }
}
