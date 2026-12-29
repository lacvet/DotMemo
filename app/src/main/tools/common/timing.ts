/**
 * 캡처와 단계 찍기에 걸린 시간. 이름과 숫자(ms)만 메모리에 둔다. 제목, 경로, 그림은 받지 않고, 파일에 적거나 밖으로 보내지 않는다.
 * 100ms 아래를 버리는 slow.log와 따로, 빠른 구간도 본다.
 *   grab.sources: 운영체제에 화면을 청해 받기까지(부를 때마다) · grab.copy: 받은 그림을 베끼기(모니터마다)
 *   cover.window: 덮는 창을 쓰기 시작해 그 창이 그림을 청하기까지 · cover.shown: 누르고 커서 모니터의 창이 다 그리기까지
 *   step.saved: 찍는 키를 누르고 단계를 다 적기까지
 */
export const TIMINGS = ['grab.sources', 'grab.copy', 'cover.window', 'cover.shown', 'step.saved'] as const
export type Timing = (typeof TIMINGS)[number]

/** 이름마다 최근 것만 남긴다 */
export const KEPT = 32
const kept = new Map<Timing, number[]>()
const taps = new Set<(name: Timing, ms: number) => void>()

export function took(name: Timing, ms: number): void {
  if (!Number.isFinite(ms) || ms < 0) return
  const n = Math.round(ms)
  const list = kept.get(name)
  if (!list) kept.set(name, [n])
  else if (list.push(n) > KEPT) list.shift()
  for (const tap of taps) tap(name, n)
}
export const since = (name: Timing, from: number): void => took(name, performance.now() - from)
/** 지금까지의 사본. 오래된 것부터 */
export const timings = (): Partial<Record<Timing, number[]>> => Object.fromEntries([...kept].map(([name, list]) => [name, [...list]]))
/** 재는 동안 새로 적히는 것을 듣는다. 돌려주는 것을 부르면 그만 듣는다 */
export function tap(fn: (name: Timing, ms: number) => void): () => void {
  taps.add(fn)
  return () => void taps.delete(fn)
}
export const forget = (): void => kept.clear()
