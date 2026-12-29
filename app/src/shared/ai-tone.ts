/** AI가 쓰는 글의 말투. 앱의 AI와 Claude Code·Codex의 안내가 함께 쓴다 */
export const AI_TONE = 'v5_ai_tone'
export const TONES = ['keep', 'formal', 'polite', 'plain', 'brief'] as const
export type AiTone = (typeof TONES)[number]
export const readTone = (v: string | null | undefined): AiTone => TONES.find((t) => t === v) ?? 'keep'

type End = 'formal' | 'polite' | 'plain'
/** ‘요’로 끝나는 이름씨 */
const NOUN_YO = /(?:필|개|수|주|중|소|강|동|가|긴|불필|저|비|민|대)요$/
const NOUN_DA = /(?:^|\s)(?:바다|판다|소다|캐나다|람다)$/
/** 한국어 문장의 끝. 이름씨로 끝나거나 한국어가 아니면 null */
function ending(sentence: string): End | null {
  const t = sentence.replace(/[\s"'”’)\]*_~`.!?…:]+$/u, '').replace(/\([^)]*$/, '').trimEnd()
  if (/(?:니다|니까|십시오|습니다만)$/.test(t)) return 'formal'
  // ‘하세요’는 두 높임말에서 모두 쓴다
  if (/세요$/.test(t)) return null
  if (/요$/.test(t)) return NOUN_YO.test(t) ? null : 'polite'
  if (/죠$/.test(t)) return 'polite'
  return /[가-힣]다$/.test(t) && !NOUN_DA.test(t) ? 'plain' : null
}
/** 말투를 따지지 않는 줄: 제목, 표, 할 일, 옮긴 글, 링크만 있는 줄 */
const SKIP = /^\s*(?:#{1,6}\s|\||>|[-*+]\s+\[[ xX]\]|!\[|---|\[\[[^\]]*\]\]\s*$)/

/** 고른 말투와 다르게 끝나는 문장. ‘개조식’은 문장으로 끝난 것이 모두 다르다 */
export function offTone(text: string, tone: AiTone): string[] {
  if (tone === 'keep') return []
  const out: string[] = []
  let fence = ''
  for (const line of text.split(/\r?\n/)) {
    const mark = /^\s*(`{3,}|~{3,})/.exec(line)?.[1]
    if (mark && (!fence || (mark[0] === fence[0] && mark.length >= fence.length))) { fence = fence ? '' : mark; continue }
    if (fence || SKIP.test(line)) continue
    // 남의 말을 옮긴 따옴표 안과 코드는 보지 않는다
    const own = line.replace(/`[^`]*`/g, '').replace(/[“"][^”"]*[”"]/g, '').replace(/^\s*(?:[-*+]|\d+[.)])\s+/, '')
    for (const part of own.split(/(?<=[.!?…])\s+/)) {
      const end = ending(part)
      if (end && end !== tone) out.push(part.trim())
    }
  }
  return out
}
