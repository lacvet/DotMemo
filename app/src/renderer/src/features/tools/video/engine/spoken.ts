/** 지금 말하는 낱말. 손으로 쓴 자막에는 낱말의 때가 없어, 자막의 길이를 글자 수로 나누어 어림한다 */
import { type Caption, FRAME, SECOND, type WordStyle } from '../project/model'

export interface Spoken {
  style: WordStyle
  /** 몇 번째 낱말인지 */
  at: number
  /** 앞 낱말에서 얼마나 옮겨 왔는지. 0보다 크고, 다 옮겨 오면 1이다 */
  k: number
  /** 움직임 줄이기. 커지거나 미끄러지지 않고 색만 바뀐다 */
  calm?: boolean
}
/** 다음 낱말로 옮겨 가는 시간. 짧은 낱말에서는 그 낱말의 길이를 넘지 않는다 */
const HOP = 0.14 * SECOND

export const wordsOf = (text: string): string[] => text.split(/\s+/).filter(Boolean)
/** 낱말마다 말하기 시작하는 때를 0에서 1로, 끝에 1을 더해서. 낱말 사이의 쉼을 한 글자로 친다 */
export function startsOf(words: readonly string[]): number[] {
  const sizes = words.map((w) => [...w].length + 1)
  const all = sizes.reduce((sum, n) => sum + n, 0)
  let sum = 0
  return [0, ...sizes.map((n) => (sum += n) / all)]
}
/** 첫 낱말은 옮겨 올 앞 낱말이 없어 첫 장부터 온전히 드러난다. 자막을 고르면 그 첫 장에 멈추므로, 거기서 고른 모양이 보여야 한다 */
export function spokenAt(c: Pick<Caption, 'at' | 'long' | 'text'>, style: WordStyle | undefined, t: number): Spoken | null {
  const starts = style ? startsOf(wordsOf(c.text)) : []
  if (!style || starts.length < 2) return null
  const since = Math.min(c.long - 1, Math.max(0, t - c.at))
  const at = Math.min(starts.length - 2, starts.findLastIndex((x) => x * c.long <= since))
  if (!at) return { style, at, k: 1 }
  const [from, to] = [starts[at]! * c.long, starts[at + 1]! * c.long]
  const x = Math.min(1, (since - from + FRAME) / Math.min(HOP, to - from))
  return { style, at, k: x * x * (3 - 2 * x) }
}
