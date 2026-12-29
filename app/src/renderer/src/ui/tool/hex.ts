/** 색을 고를 때 쓰는 계산. 화면을 모른다. 색조 0~360, 채도와 밝기 0~1. 색은 '#rrggbb'로 주고받는다 */
import { type Msg, trLater } from '../../../../shared/i18n'
export type Hsv = readonly [h: number, s: number, v: number]

export function toHex([h, s, v]: Hsv): string {
  const part = (n: number): string => {
    const k = (n + h / 60) % 6
    return Math.round(255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1)))).toString(16).padStart(2, '0')
  }
  return `#${part(5)}${part(3)}${part(1)}`
}
export function toHsv(hex: string): Hsv {
  const [r, g, b] = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number]
  const most = Math.max(r, g, b)
  const n = most - Math.min(r, g, b)
  const h = n && (most === r ? ((g - b) / n) % 6 : most === g ? (b - r) / n + 2 : (r - g) / n + 4)
  return [(h * 60 + 360) % 360, most && n / most, most]
}
/** 적은 글을 색으로. '#fff', 'E5484D'도 받는다. 색이 아니면 null */
export function readHex(text: string): string | null {
  const t = text.trim().replace(/^#/, '').toLowerCase()
  if (/^[0-9a-f]{3}$/.test(t)) return `#${[...t].map((c) => c + c).join('')}`
  return /^[0-9a-f]{6}$/.test(t) ? `#${t}` : null
}
/**
 * 바깥에서 받은 색에 맞춘다. 회색에는 색조가 없고 검정에는 채도도 없어, 그대로 바꾸면 고르던 자리가 빨강으로 튄다.
 * 색이 말해 주지 않는 값은 고르던 것을 남긴다
 */
export function follow(keep: Hsv, hex: string): Hsv {
  if (toHex(keep) === hex.toLowerCase()) return keep
  const [h, s, v] = toHsv(hex)
  return v === 0 ? [keep[0], keep[1], 0] : s === 0 ? [keep[0], 0, v] : [h, s, v]
}

export interface Swatch { value: string; label: Msg }
/** 처음부터 있는 색. 주석 도구의 색과 같다 */
export const SWATCHES: readonly Swatch[] = [
  { value: '#e5484d', label: trLater('빨강') }, { value: '#f76b15', label: trLater('주황') }, { value: '#ffc53d', label: trLater('노랑') }, { value: '#30a46c', label: trLater('초록') },
  { value: '#0090ff', label: trLater('파랑') }, { value: '#8e4ec6', label: trLater('보라') }, { value: '#111113', label: trLater('검정') }, { value: '#ffffff', label: trLater('흰색') }
]
