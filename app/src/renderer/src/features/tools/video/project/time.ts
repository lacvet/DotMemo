/** 시각 계산. 1초를 9만으로 나눈 정수다 */
import { FRAME, SECOND } from '../../../../../../shared/tools/video-project'
import { sentences, tr } from '../../../../../../shared/i18n'

export { FRAME, SECOND }
/** 가장 가까운 장에 맞춘다 */
export const grid = (t: number): number => Math.max(0, Math.round(t / FRAME)) * FRAME
/** 비율을 곱한 값은 딱 떨어지는 것도 조금 넘거나 모자란다 */
const NEAR = 1e-6
export const gridUp = (t: number): number => Math.max(0, Math.ceil(t / FRAME - NEAR)) * FRAME
export const gridDown = (t: number): number => Math.max(0, Math.floor(t / FRAME + NEAR)) * FRAME
export const seconds = (t: number): number => t / SECOND
export const ticks = (s: number): number => Math.round(s * SECOND)
const two = (n: number): string => String(n).padStart(2, '0')

/** 1:02:03 또는 02:03. 시간 줄의 눈금 */
export function clock(t: number): string {
  const s = Math.floor(t / SECOND)
  const [h, m] = [Math.floor(s / 3600), Math.floor(s / 60) % 60]
  return h ? `${h}:${two(m)}:${two(s % 60)}` : `${two(m)}:${two(s % 60)}`
}
/** 02:03.15. 뒤의 둘은 그 초의 몇 번째 장인지 */
export const fine = (t: number): string => `${clock(t)}.${two(Math.floor((t % SECOND) / FRAME))}`
/** '3.4초', '2분 5초' */
export function spoken(t: number): string {
  const s = Math.round(seconds(t) * 10) / 10
  if (s < 60) return tr('{x}초', { x: s % 1 ? s.toFixed(1) : s })
  const all = Math.round(s)
  const [h, m] = [Math.floor(all / 3600), Math.floor(all / 60) % 60]
  return sentences(h && tr('{h}시간', { h }), m && tr('{m}분', { m }), all % 60 && tr('{n}초', { n: all % 60 }))
}
