/** 일정 확인 창의 카드. 이미 만든 것을 다시 만들지 않게 견주고, 적은 글을 버려도 되는지 정한다 */
import type { AiAction, AiCard, AiPlanned } from '../../../../shared/ai-talk'

/** was: 처음에 받은 값. 고쳐서 만든 뒤에 다시 찾아도 알아본다 */
export type PlanCard = AiPlanned & AiCard & { key: string; was: string }
export type AiMade = PlanCard

/** 할 일과 일정은 바꿀 수 있으므로 종류는 보지 않는다 */
const sign = (a: AiAction): string => [a.title.trim().replace(/\s+/g, ' '), a.date, a.start, a.end, a.until].join('\n')
export const toCard = (a: AiPlanned, key: string): PlanCard => ({ ...a, state: 'open', key, was: sign(a) })

/**
 * 새로 찾은 카드. 만들었거나 만드는 것과 같으면 그 카드를 대신 둔다. 하나는 하나에만 맞춘다.
 * 이번 창에서 만든 것은 다시 찾지 못해도 남기고, made는 앞서 연 창에서 만든 것이다.
 */
export function merged(old: readonly PlanCard[], fresh: readonly PlanCard[], made: readonly AiMade[]): PlanCard[] {
  const held = old.filter((c) => c.state === 'made' || c.state === 'making')
  const pool = [...held, ...made.filter((m) => !held.some((h) => h.key === m.key))]
  const used = new Set<string>()
  const next = fresh.map((a) => {
    const same = pool.find((m) => !used.has(m.key) && (m.was === a.was || sign(m) === a.was))
    if (!same) return a
    used.add(same.key)
    return same
  })
  return [...held.filter((c) => !used.has(c.key)), ...next]
}

/** 찾은 것을 모두 만들었거나 그만두었고, 하나는 만들었다 */
export const allDone = (cards: readonly AiCard[]): boolean =>
  cards.every((c) => c.state === 'made' || c.state === 'dropped') && cards.some((c) => c.state === 'made')
