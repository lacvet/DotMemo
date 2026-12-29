/** Word 표의 열 폭(DXA). 글자 수에 비례해 나누되, 짧은 열은 글이 한 줄에 들어갈 만큼 먼저 준다 */

/** 반각 글자 하나의 폭과 칸의 좌우 여백. 굵은 글씨도 들어가게 넉넉히 잡는다 */
const CHAR = 120
const PAD = 240
/** 반각으로 이만큼까지는 꺾지 않는다. 한글은 여섯 글자. 폭이 모자라면 MIN까지 줄인다 */
const SHORT = 12
const MIN = 6

/** weights: 열마다 가장 긴 글의 반각 글자 수 */
export function columnWidths(weights: readonly number[], total: number): number[] {
  const w = weights.map((x) => Math.min(40, Math.max(MIN, x)))
  const spread = (room: number, by: readonly number[]): number[] => {
    const sum = by.reduce((a, b) => a + b, 0)
    return by.map((x) => Math.floor((room * x) / sum))
  }
  const least = (keep: number): number[] => w.map((x) => Math.min(x, keep) * CHAR + PAD)
  const room = (keep: number): number => total - least(keep).reduce((a, b) => a + b, 0)
  let keep = SHORT
  while (keep > MIN && room(keep) < 0) keep--
  // 열이 많아 다 줄 수 없으면 글자 수로만 나눈다
  if (room(keep) < 0) return spread(total, w)
  const more = w.map((x) => Math.max(0, x - keep))
  const rest = spread(room(keep), more.some((x) => x > 0) ? more : w)
  return least(keep).map((x, i) => x + rest[i]!)
}
