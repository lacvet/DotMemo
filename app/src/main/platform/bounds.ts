/** 창 위치 계산 (Electron에 의존하지 않음) */
export interface Rect { x: number; y: number; width: number; height: number }

/** 제목 줄을 잡을 수 있을 만큼은 화면 안에 있어야 한다 */
const GRAB_W = 120
const GRAB_H = 40

const overlap = (a: Rect, b: Rect): number =>
  Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y))

const valid = (r: Partial<Rect> | null | undefined): r is Rect => !!r && [r.x, r.y, r.width, r.height].every((n) => Number.isFinite(n))

export function centered(size: { width: number; height: number }, area: Rect): Rect {
  const width = Math.min(size.width, area.width)
  const height = Math.min(size.height, area.height)
  return { width, height, x: Math.round(area.x + (area.width - width) / 2), y: Math.round(area.y + (area.height - height) / 2) }
}

/**
 * 저장된 위치를 지금 연결된 모니터에 맞춘다.
 * 모니터를 분리했거나 해상도가 바뀌어 제목 줄이 화면 밖이면 주 모니터 가운데로 옮긴다.
 */
export function fitBounds(saved: Partial<Rect> | null | undefined, areas: readonly Rect[], fallback: { width: number; height: number }, min: { width: number; height: number }): Rect {
  const primary = areas[0]!
  if (!valid(saved)) return centered(fallback, primary)
  const size = { width: Math.max(min.width, Math.round(saved.width)), height: Math.max(min.height, Math.round(saved.height)) }
  const head: Rect = { x: saved.x, y: saved.y, width: size.width, height: GRAB_H }
  const best = [...areas].sort((a, b) => overlap(head, b) - overlap(head, a))[0]!
  const visibleW = Math.min(head.x + head.width, best.x + best.width) - Math.max(head.x, best.x)
  const topVisible = saved.y >= best.y - 1 && saved.y + GRAB_H <= best.y + best.height
  if (visibleW < GRAB_W || !topVisible) return centered(size, primary)
  return { x: Math.round(saved.x), y: Math.round(saved.y), width: Math.min(size.width, best.width), height: Math.min(size.height, best.height) }
}

/**
 * 도구의 본 창 자리. 적어 둔 자리는 그대로 따른다. 처음이면 near(떠 있는 기록 창)가 가장 많이 걸친 화면의 가운데에 두고,
 * 기록 창이 없으면 첫 화면(주 화면)이다
 */
export function placed(saved: Partial<Rect> | null | undefined, areas: readonly Rect[], near: Rect | null, fallback: { width: number; height: number }, min: { width: number; height: number }): Rect {
  const best = !saved && near ? [...areas].sort((a, b) => overlap(near, b) - overlap(near, a))[0]! : null
  return fitBounds(saved, best && overlap(near!, best) > 0 ? [best, ...areas] : areas, fallback, min)
}
