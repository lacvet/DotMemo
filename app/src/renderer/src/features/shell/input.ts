export { parseDateInput } from '../../lib/date-input'
/** 사용자가 친 태그를 저장 형식으로 바꾼다 */
import type { Tag } from '../../../../shared/types'
import { rank, scoreText } from './match'

export const cleanTag = (v: string): string => v.trim().replace(/^#+/, '').replace(/,/g, '').replace(/\s*\/\s*/g, '/').replace(/^\/+|\/+$/g, '').toLowerCase()

export function suggestTags(all: readonly Tag[], query: string, chosen: readonly string[], limit = 8): Tag[] {
  const q = query.trim().replace(/^#/, '').toLowerCase()
  const rest = all.filter((t) => !chosen.includes(t.name))
  if (!q) return [...rest].sort((a, b) => (b.entryCount ?? 0) - (a.entryCount ?? 0)).slice(0, limit)
  if (q.endsWith('/')) return rest.filter((t) => t.name.startsWith(q)).slice(0, limit)
  // 순서만 맞는 느슨한 일치(50점)는 Enter로 엉뚱한 태그가 붙을 수 있어 뺀다
  const score = (t: Tag): number => Math.max(scoreText(t.name, q), scoreText(t.name.slice(t.name.lastIndexOf('/') + 1), q) - 2)
  return rank(rest, (t) => (score(t) >= 60 ? score(t) : 0), limit).map((r) => r.item)
}

const OPERATOR = /^(?:프로젝트|태그|제목|본문|부터|까지|기한|상태|우선순위|포함|표시|project|tag|title|body|content|after|before|due|updated-after|updated-before|status|priority|has|is):/i
/** 검색어에서 조건(태그:업무, -단어)을 뺀 찾을 말 */
export function wordsOf(query: string): string {
  return [...query.matchAll(/(?:[^\s":]+:)?-?"[^"]*"|\S+/g)].map((m) => m[0]).filter((t) => !OPERATOR.test(t) && !/^-[^-\d]/.test(t)).map((t) => t.replace(/^"(.*)"$/, '$1')).join(' ').trim()
}
