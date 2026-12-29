/** 보고서 맨 앞의 요약: 번호를 붙여 보내기, 답 읽기, 줄마다 근거를 확인하기. 시킬 말은 prompts.ts */
import { BRIEF_LINES, type BriefLine, type ReportFact } from '../../../shared/ai-brief'
import { faithful, shared } from './faithful'
import { split, tokens } from './prompts'

/** 한 줄에 쓰는 근거의 수. 많이 적을수록 무엇이 근거인지 알 수 없다 */
const MOST_FROM = 8
/** 근거와 이만큼은 같은 말을 써야 한다. 바른 줄은 0.56보다 컸다(실제 모델로 잰 21줄). 번호를 잘못 적은 줄과 '순조롭게 진행했습니다' 같은 말이 걸린다 */
const LEAST_SHARED = 0.3

/** 번호와 제목을 붙여 토큰 수에 맞게 묶는다. 긴 줄은 같은 번호로 나누어 보낸다 */
export function briefBatches(facts: readonly ReportFact[], most: number): string[] {
  const out: string[] = []
  let [held, size, last]: [string[], number, readonly string[]] = [[], 0, []]
  for (const f of facts) {
    const heads = f.heads.map((h, i) => `${'#'.repeat(i + 2)} ${h}`)
    for (const piece of split([f.text, ...f.more].join('\n'), Math.max(100, most - tokens(heads.join('\n')) - 20))) {
      const one = `${f.n}. ${piece.text.trimEnd()}`
      /** 앞 줄과 달라진 제목부터 적는다 */
      const fresh = (): string[] => { const same = heads.findIndex((h, i) => h !== last[i]); return same < 0 ? [] : heads.slice(same) }
      const cost = (): number => tokens([...fresh(), one].join('\n')) + 4
      if (held.length && size + cost() > most) {
        out.push(held.join('\n'))
        ;[held, size, last] = [[], 0, []]
      }
      size += cost()
      held.push(...fresh(), one)
      last = heads
    }
  }
  if (held.length) out.push(held.join('\n'))
  return out
}
/** 나누어 받은 요약을 다시 고르게 할 때 보내는 글 */
export const briefAgain = (lines: readonly BriefLine[]): string => lines.map((l, i) => `${i + 1}. ${l.text}`).join('\n')

/** 답의 줄. 모양이 아니면 null */
export function readBrief(v: { lines?: unknown } | unknown[] | null): BriefLine[] | null {
  const list = Array.isArray(v) ? v : v?.lines
  if (!Array.isArray(list)) return null
  return (list as ({ text?: unknown; from?: unknown } | null)[]).flatMap((x) => {
    if (typeof x?.text !== 'string') return []
    const text = x.text.replace(/\s+/g, ' ').trim().replace(/^(?:[-*+•]\s+|\d+[.)]\s+)/, '').replace(/(?:\s*\[\d+(?:,\s*\d+)*\])+(?=[.。]?$)/, '')
    const from = [x.from].flat().flatMap((n) => (typeof n === 'number' ? [n] : typeof n === 'string' ? (n.match(/\d+/g) ?? []).map(Number) : []))
    return text ? [{ text, from: [...new Set(from)] }] : []
  })
}

const wholeOf = (f: ReportFact): string => [...f.heads, f.text, ...f.more].join('\n')
/** 근거로 적은 줄이 그 말을 뒷받침하는 것만 남긴다. dropped는 뺀 줄의 수다 */
export function checkBrief(lines: readonly BriefLine[], facts: readonly ReportFact[]): { lines: BriefLine[]; dropped: number } {
  const by = new Map(facts.map((f) => [f.n, f]))
  const said = new Set<string>()
  const good: BriefLine[] = []
  let dropped = 0
  for (const l of lines) {
    const key = l.text.replace(/[\s.。]+/g, '')
    if (said.has(key)) continue
    said.add(key)
    const from = l.from.filter((n) => by.has(n))
    const each = from.map((n) => wholeOf(by.get(n)!))
    const proof = each.join('\n')
    // 없는 번호를 섞어 적었으면 나머지 번호도 믿을 수 없다. '3건'처럼 근거의 수를 센 것은 앱이 맞는지 안다
    const known = from.length > 0 && from.length === l.from.length && from.length <= MOST_FROM
    // 바른 번호에 아무 상관 없는 번호를 섞은 것도 걸리게, 근거마다 겹치는 말이 있는지 본다
    const ok = known && faithful(proof, l.text, [from.length]) && shared(proof, l.text) >= LEAST_SHARED && each.every((x) => shared(x, l.text) > 0)
    if (ok) good.push({ text: l.text, from })
    else dropped++
  }
  return { lines: good, dropped }
}

/** 번호 붙은 글을 보내고 답을 받는다. again은 확인한 줄 가운데서 다시 고르는 차례다 */
type Ask = (text: string, again: boolean) => Promise<{ v: { lines?: unknown } | unknown[] | null; cut: boolean }>
/** 보내고, 검사하고, 여러 번에 나누었으면 다시 골라 세 줄로 줄인다. 하나도 읽지 못했으면 null */
export async function brief(facts: readonly ReportFact[], sets: readonly string[], ask: Ask): Promise<{ lines: BriefLine[]; dropped: number; cut: boolean } | null> {
  const found: BriefLine[][] = []
  let [dropped, cut, read] = [0, false, false]
  for (const text of sets) {
    const a = await ask(text, false)
    cut ||= a.cut
    const lines = readBrief(a.v)
    if (!lines) continue
    read = true
    const r = checkBrief(lines, facts)
    found.push(r.lines)
    dropped += r.dropped
  }
  if (!read) return null
  if (sets.length < 2) return { lines: found[0]!.slice(0, BRIEF_LINES), dropped, cut }
  const all = found.flat()
  // 앞에서 확인한 줄 가운데서만 고른다. 근거는 그 줄의 것을 잇는다
  const a = all.length > BRIEF_LINES ? await ask(briefAgain(all), true) : null
  const again = (a && readBrief(a.v))?.map((l) => ({ text: l.text, from: [...new Set(l.from.flatMap((n) => all[n - 1]?.from ?? [-1]))] })) ?? []
  const picked = checkBrief(again, facts).lines
  // 고르지 못했으면 나눈 묶음마다 첫 줄부터 돌아가며 넣는다
  const turns = Array.from({ length: BRIEF_LINES }, (_, i) => found.flatMap((x) => x.slice(i, i + 1))).flat()
  return { lines: (picked.length ? picked : turns).slice(0, BRIEF_LINES), dropped, cut }
}
