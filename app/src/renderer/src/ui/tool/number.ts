/** 숫자 칸과 미끄럼 막대의 계산. 화면을 모른다 */
export interface Range { min?: number; max?: number; step?: number }

const digits = (step: number): number => (String(step).split('.')[1] ?? '').length
/** 칸에 맞는 값으로: 끝을 넘지 않고 step의 배수가 된다. 0.1 + 0.2 같은 끝자리도 정리한다 */
export function fit(n: number, { min = -Infinity, max = Infinity, step = 1 }: Range): number {
  const base = Number.isFinite(min) ? min : 0
  const v = base + Math.round((n - base) / step) * step
  return Number(Math.min(max, Math.max(min, v)).toFixed(digits(step)))
}
/** 적은 글을 숫자로. 단위와 쉼표는 있어도 된다. 숫자가 없으면 null */
export function readNumber(text: string): number | null {
  const m = /^[+-]?(\d+\.?\d*|\.\d+)/.exec(text.trim().replace(/,/g, '').replace(/^[−–]/, '-'))
  return m ? Number(m[0]) : null
}
export interface Held { shiftKey: boolean; altKey: boolean }
/** Shift를 누르면 열 배로, Alt를 누르면 십 분의 일로 움직인다 */
export const pace = ({ shiftKey, altKey }: Held): number => (shiftKey ? 10 : altKey ? 0.1 : 1)
/** 끝이 정해진 칸은 이만큼 끌면 처음부터 끝까지 간다 (px) */
const REACH = 240
/** 숫자를 옆으로 dx만큼 끌었을 때의 값. 끝이 없는 칸은 1px에 한 칸씩 간다 */
export function scrub(from: number, dx: number, r: Range, held: Held): number {
  const { min = -Infinity, max = Infinity, step = 1 } = r
  const perPx = Number.isFinite(max - min) ? Math.max(step / 4, (max - min) / REACH) : step
  return fit(from + dx * perPx * pace(held), r)
}
