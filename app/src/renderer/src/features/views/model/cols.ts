/** 목록 보기의 오른쪽 칸. 폭이 모자라면 덜 급한 칸부터 뺀다 */
export const COL_GAP = 12
const WIDTH: Record<string, number> = { tasks: 84, tags: 152, status: 56, priority: 56, project: 124, entryDate: 76, pinned: 16, favorite: 16, attachment: 16 }
/** 연도까지 적는 날짜의 폭 */
const LONG_DATE = 98
/** 줄마다 같은 자리에 오도록 칸 폭을 정한다. long: 목록에 다른 해의 날짜가 있다 */
export const colWidth = (key: string, long = false): number => (long && key === 'entryDate' ? LONG_DATE : (WIDTH[key] ?? 96))
/** 줄의 여백, 체크 상자, 메뉴 단추와 그 사이가 쓰는 폭 */
const FIXED = 128
/** 제목이 알아볼 수 있게 남아야 하는 폭 */
export const MIN_TITLE = 220
/** 먼저 빼는 순서. 여기 없는 칸(사용자 속성 등)은 진행률 다음에 뒤에서부터 빼고, 날짜는 끝까지 남긴다 */
const FIRST = ['tags', 'tasks']
const LAST = ['priority', 'status', 'project', 'entryDate']

export const colsWidth = (keys: readonly string[], long = false): number => keys.reduce((n, k) => n + colWidth(k, long), 0) + COL_GAP * Math.max(0, keys.length - 1)
/** 오른쪽 칸이 쓸 수 있는 폭. 줄의 55%까지 쓰고 제목에 220px은 남긴다 */
export const sideRoom = (width: number): number => Math.min(width * 0.55, width - FIXED - MIN_TITLE)

export function fitCols(width: number, keys: readonly string[], long = false): string[] {
  const rank = (k: string): number => (FIRST.includes(k) ? FIRST.indexOf(k) : LAST.includes(k) ? 1000 + LAST.indexOf(k) : 500 - keys.indexOf(k))
  const out = [...keys]
  const room = sideRoom(width)
  while (out.length > 1 && colsWidth(out, long) > room) out.splice(out.indexOf([...out].sort((a, b) => rank(a) - rank(b))[0]!), 1)
  return out
}
