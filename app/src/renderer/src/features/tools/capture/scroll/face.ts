/** 찍은 한 장을 견주기 좋은 꼴로 바꾼다: 밝기, 작은 칸마다 무늬가 있는지, 줄마다 칸의 평균 밝기 */

/** 견주는 칸의 크기. 세로로 짧아야 줄마다 한 점씩 어긋난 것을 따로 맞출 수 있다 */
export const TILE = { w: 16, h: 8 }
/** 이보다 넓으면 가로로 줄여서 견준다. 세로는 줄이지 않는다 */
const WIDEST = 1600
/** 칸 안의 밝기가 이만큼은 달라야 무늬로 본다 */
const ROUGH = 14

export interface Face {
  w: number
  h: number
  /** 밝기. w × h */
  px: Uint8Array
  /** 칸의 수. 오른쪽과 아래에 남는 몇 점은 보지 않는다 */
  cols: number
  rows: number
  /** 줄마다, 칸 너비마다의 평균 밝기. h × cols */
  mean: Float32Array
  /** 무늬가 있는 칸. rows × cols */
  rough: Uint8Array
}
export function faceOf(rgba: Uint8ClampedArray, width: number, height: number): Face {
  const k = Math.max(1, Math.ceil(width / WIDEST))
  const w = Math.floor(width / k)
  const px = new Uint8Array(w * height)
  for (let y = 0, to = 0; y < height; y++) {
    let at = y * width * 4
    for (let x = 0; x < w; x++, to++) {
      let sum = 0
      for (let i = 0; i < k; i++, at += 4) sum += 77 * rgba[at]! + 150 * rgba[at + 1]! + 29 * rgba[at + 2]!
      px[to] = (sum / k) >> 8
    }
  }
  const cols = Math.max(1, Math.floor(w / TILE.w))
  const rows = Math.floor(height / TILE.h)
  const wide = Math.min(TILE.w, w)
  const mean = new Float32Array(height * cols)
  const rough = new Uint8Array(rows * cols)
  const low = new Uint8Array(cols)
  const high = new Uint8Array(cols)
  for (let y = 0; y < height; y++) {
    if (y % TILE.h === 0) {
      low.fill(255)
      high.fill(0)
    }
    for (let c = 0; c < cols; c++) {
      let sum = 0
      for (let x = y * w + c * TILE.w, end = x + wide; x < end; x++) {
        const v = px[x]!
        sum += v
        if (v < low[c]!) low[c] = v
        if (v > high[c]!) high[c] = v
      }
      mean[y * cols + c] = sum / wide
    }
    const r = (y / TILE.h) | 0
    if (y % TILE.h === TILE.h - 1 && r < rows) for (let c = 0; c < cols; c++) rough[r * cols + c] = high[c]! - low[c]! >= ROUGH ? 1 : 0
  }
  return { w, h: height, px, cols, rows, mean, rough }
}
/** 두 장이 점 하나까지 같은지 */
export function isSame(a: Face, b: Face): boolean {
  if (a.px.length !== b.px.length) return false
  for (let i = 0; i < a.px.length; i++) if (a.px[i] !== b.px[i]) return false
  return true
}
