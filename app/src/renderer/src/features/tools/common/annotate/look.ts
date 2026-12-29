/** 그림 둘레의 꾸밈: 테두리, 그림자, 여백과 배경색. 화면의 미리 보기와 저장할 그림이 같은 치수를 쓴다 */
import { type Box, hasLook, type Look } from './model'
import { trLater } from '../../../../../../shared/i18n'

const PAD = [24, 48, 88]
export const PADS = [trLater('좁게'), trLater('보통'), trLater('넓게')] as const
export interface Frame {
  pad: number
  border: number
  blur: number
  drop: number
}
export function frameOf(look: Look, unit: number): Frame {
  // 그림자는 여백이 있어야 보인다
  const pad = look.pad ?? (look.shadow ? 0 : null)
  return {
    pad: pad === null ? 0 : PAD[pad]! * unit, border: look.border === null ? 0 : 2 * unit, blur: look.shadow ? 20 * unit : 0, drop: look.shadow ? 6 * unit : 0
  }
}
export function dress(source: HTMLCanvasElement, look: Look, unit: number): HTMLCanvasElement {
  if (!hasLook(look)) return source
  const { pad, border, blur, drop } = frameOf(look, unit)
  const by = Math.round(pad + border)
  const out = document.createElement('canvas')
  out.width = source.width + 2 * by
  out.height = source.height + 2 * by
  const g = out.getContext('2d')!
  const at: Box = { x: by, y: by, w: source.width, h: source.height }
  if (pad) {
    g.fillStyle = look.back
    g.fillRect(0, 0, out.width, out.height)
  }
  g.save()
  g.shadowColor = 'rgba(0, 0, 0, 0.35)'
  g.shadowBlur = blur
  g.shadowOffsetY = drop
  g.fillStyle = look.border ?? look.back
  if (blur || border) g.fillRect(at.x - border, at.y - border, at.w + 2 * border, at.h + 2 * border)
  g.restore()
  // 비치는 곳이 있는 그림에서 테두리의 색이 안으로 번지지 않게 한다
  if (border) g.clearRect(at.x, at.y, at.w, at.h)
  if (border && pad) {
    g.fillStyle = look.back
    g.fillRect(at.x, at.y, at.w, at.h)
  }
  g.drawImage(source, at.x, at.y)
  return out
}
