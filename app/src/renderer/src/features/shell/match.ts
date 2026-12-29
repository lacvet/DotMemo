/** 빠른 전환·팔레트·태그 자동 완성에 쓰는 검색 점수. 점수 체계는 구버전 QuickSwitcher와 같다. */
import { type Msg, original, tr } from '../../../../shared/i18n'
import { getChoseong } from 'es-hangul'

const CHO_ONLY = /^[ㄱ-ㅎ\s]+$/
const cache = new Map<string, { lower: string; cho: string }>()
function keysOf(text: string): { lower: string; cho: string } {
  let k = cache.get(text)
  if (!k) {
    // 제목이 자주 바뀌어도 메모리가 계속 늘지 않게 한다
    if (cache.size > 40_000) cache.clear()
    k = { lower: text.toLowerCase(), cho: '' }
    cache.set(text, k)
  }
  return k
}
function choseong(text: string): string {
  const k = keysOf(text)
  if (!k.cho) k.cho = getChoseong(text).replace(/\s+/g, '') || '-'
  return k.cho
}

/** 0이면 불일치. 완전 120, 접두 100, 포함 85, 초성 70, 순서 부분 일치 50 */
export function scoreText(text: string, query: string): number {
  if (!text || !query) return 0
  const { lower } = keysOf(text)
  const q = query.toLowerCase()
  if (lower === q) return 120
  if (lower.startsWith(q)) return 100
  if (lower.includes(q)) return 85
  if (CHO_ONLY.test(query)) {
    const c = query.replace(/\s+/g, '')
    if (!c) return 0
    const at = choseong(text).indexOf(c)
    return at < 0 ? 0 : at === 0 ? 74 : 70
  }
  // 띄어 쓴 여러 단어는 순서와 상관없이 모두 들어 있으면 일치
  const words = q.split(/\s+/).filter(Boolean)
  if (words.length > 1) return words.every((w) => lower.includes(w)) ? 65 : 0
  if (q.length < 2) return 0
  let i = 0
  for (const ch of lower) if (ch === q[i] && ++i === q.length) return 50
  return 0
}

export interface Ranked<T> {
  item: T
  score: number
}
/** 점수순 상위 n개. 동점이면 원래 순서(최근 수정순)를 유지한다 */
export function rank<T>(items: readonly T[], score: (item: T) => number, limit: number): Ranked<T>[] {
  const hits: Ranked<T>[] = []
  for (const item of items) {
    const s = score(item)
    if (s > 0) hits.push({ item, score: s })
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, limit)
}

export { highlight } from '../../lib/highlight'

const DATES = /(?:^|\s)(?:>|📅 ?|⏳ ?|🛫 ?|✅ ?)\d{4}-\d{2}-\d{2}(?=\s|$)/gu
/** 찾은 문장에서 할 일 끝의 날짜 표시를 뗀다. 날짜를 찾은 것이면 그대로 보인다 */
export const plainSnippet = (text: string, terms: readonly string[]): string => (terms.some((t) => /\d/.test(t)) ? text : text.replace(DATES, '').trim())

const bare = (s: string): string => s.replace(/\s+/g, '').normalize('NFC').toLowerCase()
/** 이름이 맞는 화면. 띄어쓰기는 보지 않는다. 글자가 드문드문 맞는 것은 화면 이름처럼 짧은 말에서 엉뚱하므로 뺀다 */
export function findNames<T extends { label: Msg }>(list: readonly T[], query: string, limit = 3): { item: T; exact: boolean }[] {
  const q = bare(query)
  const score = (x: T): number => { const n = Math.max(scoreText(bare(tr(x.label)), q), scoreText(bare(original(x.label)), q)); return n > 50 ? n : 0 }
  return q ? rank(list, score, limit).map(({ item, score: n }) => ({ item, exact: n === 120 })) : []
}
