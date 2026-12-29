/** 문서 또렷하게: 둘레의 종이 밝기로 나누어, 그늘진 종이를 고르게 희게 한다 */
import { make } from '../engine/tiles'
import { spread } from './blur'
import type { Dots } from './sheet'
import type { Kernel } from './types'
import { trLater } from '../../../../../../shared/i18n'

/** 둘레를 볼 크기. 그림의 긴 쪽에 맞춘다 */
const reach = (doc: { w: number; h: number }): number => Math.max(8, Math.max(doc.w, doc.h) * 0.03)
/** 넓게 흐릴 때는 이만큼 줄여서 흐려도 차이가 없다 */
const SMALL = 8

export function whiten(from: Dots, paper: Dots, to: Dots, much: number): void {
  for (let i = 0; i < from.length; i += 4) {
    for (let j = i; j < i + 3; j++) {
      const v = Math.min(255, (from[j]! / Math.max(60, paper[j]!)) * 250)
      to[j] = from[j]! * (1 - much) + v * much
    }
  }
}
export const tone: Kernel = {
  id: 'tone', name: trLater('문서 또렷하게'), kind: 'effect', params: [{ key: 'much', label: trLater('종이 희게'), min: 0, max: 100, first: 70, unit: '%' }],
  pad: (_, doc) => spread(reach(doc)),
  run(s, { n }) {
    const small = make(Math.ceil(s.w / SMALL), Math.ceil(s.h / SMALL))
    small.imageSmoothingQuality = 'medium'
    small.filter = `blur(${s.len(reach(s.at.doc)) / SMALL}px)`
    small.drawImage(s.g.canvas, 0, 0, s.w / SMALL, s.h / SMALL)
    const wide = s.blank()
    wide.drawImage(small.canvas, 0, 0, small.canvas.width * SMALL, small.canvas.height * SMALL)
    const paper = wide.getImageData(0, 0, s.w, s.h).data
    small.canvas.width = 0
    return s.each((from, to) => whiten(from, paper, to, n['much']! / 100))
  }
}
