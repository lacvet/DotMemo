/** 목록에서 친 글에 맞는 것을 찾는 점수. 편집기의 자동 완성과 할 일 추가의 프로젝트 목록이 함께 쓴다 */
import { convertHangulToQwerty, disassemble, getChoseong } from 'es-hangul'

const squash = (t: string): string => t.toLowerCase().replace(/\s+/g, '')
/** 부분 일치, 초성(ㅈㅁ), 치는 중인 글자(젬 → 제목), 한/영 키를 잘못 둔 입력(ㅗ1 → h1)을 모두 받는다. 낮을수록 앞 */
export function matchScore(query: string, label: string, keywords = ''): number | null {
  const q = squash(query)
  if (!q) return 0
  const l = squash(label)
  if (l.startsWith(q)) return 0
  const words = keywords.toLowerCase().split(' ').filter(Boolean)
  const latin = squash(convertHangulToQwerty(q))
  if (words.some((w) => w.startsWith(q))) return 1
  if (/[가-힣ㄱ-ㅣ]/.test(q) && disassemble(l).startsWith(disassemble(q))) return 1
  const initials = /^[ㄱ-ㅎ\d]+$/.test(q) ? squash(getChoseong(label) + (/\d+/.exec(label)?.[0] ?? '')) : ''
  if (initials.startsWith(q)) return 1
  if (l.includes(q)) return 2
  if (initials.includes(q)) return 3
  // 자판을 잘못 둔 입력으로 보는 것은 한글로 맞는 것이 없을 때다 (ㅈㅁ은 wa가 아니라 제목)
  if (latin !== q && words.some((w) => w.startsWith(latin))) return 4
  return null
}
