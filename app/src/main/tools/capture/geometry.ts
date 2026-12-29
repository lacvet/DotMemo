/** 자르기와 창 자리의 계산 */
import type { Rectangle } from 'electron'
import type { RawPicture } from '../../../shared/tools/capture'
import type { Area, Point } from '../../../shared/tools/capture-modes'

type Size = Pick<Rectangle, 'width' | 'height'>

/** 그림 안으로 들이고 점에 맞춘다. 적어도 한 점은 남는다 */
export function fitArea(a: Area, p: Size): Area {
  const x = Math.min(p.width - 1, Math.max(0, Math.round(a.x)))
  const y = Math.min(p.height - 1, Math.max(0, Math.round(a.y)))
  return { x, y, w: Math.max(1, Math.min(p.width - x, Math.round(a.w))), h: Math.max(1, Math.min(p.height - y, Math.round(a.h))) }
}
/** 고른 자리만 새로 담는다. 나머지 화면은 곧 버린다 */
export function crop(p: RawPicture, area: Area): RawPicture {
  const { x, y, w: width, h: height } = fitArea(area, p)
  const data = new Uint8Array(width * height * 4)
  for (let i = 0; i < height; i++) {
    const from = ((y + i) * p.width + x) * 4
    data.set(p.data.subarray(from, from + width * 4), i * width * 4)
  }
  return { data, width, height }
}
export function boundsOf(points: readonly Point[]): Area {
  let [x, y, r, b] = [Infinity, Infinity, -Infinity, -Infinity]
  for (const p of points) {
    x = Math.min(x, p.x)
    y = Math.min(y, p.y)
    r = Math.max(r, p.x)
    b = Math.max(b, p.y)
  }
  return { x, y, w: r - x, h: b - y }
}
/** 그린 모양의 바깥을 지운다. 비치게만 하면 색이 남으므로 점을 0으로 채운다. 선이 겹친 곳도 안쪽이다 */
export function cutOut({ data, width, height }: RawPicture, points: readonly Point[]): void {
  for (let y = 0; y < height; y++) {
    const line = y + 0.5
    const hits: { x: number; turn: number }[] = []
    for (let i = 0; i < points.length; i++) {
      const a = points[i]!
      const b = points[(i + 1) % points.length]!
      if (a.y <= line === b.y <= line) continue
      hits.push({ x: a.x + ((line - a.y) / (b.y - a.y)) * (b.x - a.x), turn: b.y > a.y ? 1 : -1 })
    }
    hits.sort((a, b) => a.x - b.x)
    const row = y * width * 4
    let clean = 0
    let depth = 0
    for (const { x, turn } of hits) {
      const at = Math.min(width, Math.max(0, Math.round(x)))
      // 안으로 들어가는 자리면 그 앞까지가 바깥이다
      if (!depth) data.fill(0, row + clean * 4, row + at * 4)
      depth += turn
      if (!depth) clean = at
    }
    data.fill(0, row + clean * 4, row + width * 4)
  }
}
export function paste(to: RawPicture, p: RawPicture, x: number, y: number): void {
  const w = Math.min(p.width, to.width - x)
  for (let i = 0; i < Math.min(p.height, to.height - y); i++) {
    to.data.set(p.data.subarray(i * p.width * 4, (i * p.width + w) * 4), ((y + i) * to.width + x) * 4)
  }
}
/** 한 장에 담을 수 있는 점의 수. 화면 쪽의 주석도 이만큼까지 받는다(common/picture.ts) */
const MAX_PIXELS = 48_000_000
/** 모니터를 놓인 자리대로 펼친다. 가장 촘촘한 모니터의 배율에 맞추고, 너무 크면 줄인다 */
export function layout<M extends { bounds: Rectangle; width: number }>(monitors: readonly M[]): { width: number; height: number; parts: (Area & { monitor: M })[] } {
  const all = monitors.map((m) => m.bounds)
  const x = Math.min(...all.map((b) => b.x))
  const y = Math.min(...all.map((b) => b.y))
  const w = Math.max(...all.map((b) => b.x + b.width)) - x
  const h = Math.max(...all.map((b) => b.y + b.height)) - y
  const k = Math.min(Math.max(...monitors.map((m) => m.width / m.bounds.width)), Math.sqrt(MAX_PIXELS / (w * h)))
  const at = (n: number): number => Math.round(n * k)
  return {
    width: Math.max(1, at(w)), height: Math.max(1, at(h)),
    parts: monitors.map((monitor) => {
      const b = monitor.bounds
      return { monitor, x: at(b.x - x), y: at(b.y - y), w: at(b.x - x + b.width) - at(b.x - x), h: at(b.y - y + b.height) - at(b.y - y) }
    })
  }
}

const GAP = 16
/** 오른쪽 아래. 화면보다 크면 줄인다 */
export function corner(size: Size, area: Rectangle): Rectangle {
  const width = Math.min(size.width, area.width - GAP * 2)
  const height = Math.min(size.height, area.height - GAP * 2)
  return { width, height, x: area.x + area.width - width - GAP, y: area.y + area.height - height - GAP }
}
export function middle(size: Size, area: Rectangle): Rectangle {
  const width = Math.min(size.width, area.width - GAP * 2)
  const height = Math.min(size.height, area.height - GAP * 2)
  return { width, height, x: Math.round(area.x + (area.width - width) / 2), y: Math.round(area.y + (area.height - height) / 2) }
}
