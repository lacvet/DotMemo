/*
 * 흐림 세 가지. Pinta의 MotionBlurEffect, RadialBlurEffect, ZoomBlurEffect의 값과 모습을 따르고, 점마다 모으는 대신 그림을 겹쳐 빠르게 한다.
 * Copyright (C) dotPDN LLC, Rick Brewster, Tom Jackson, and contributors. Ported to Pinta by Olivier Dufour. MIT, vendor/pinta-license.txt
 */
import { averaged, CENTER, centerOf, swept, timesFor } from './average'
import type { Kernel } from './types'
import { trLater } from '../../../../../../shared/i18n'

export const motion: Kernel = {
  id: 'motion', name: trLater('움직임 흐림'), kind: 'more',
  params: [{ key: 'far', label: trLater('거리'), min: 1, max: 200, first: 30, unit: 'px' }, { key: 'angle', label: trLater('각도'), min: 0, max: 180, first: 25, unit: '°' }],
  sample: { n: { far: 80 } }, pad: ({ n }) => Math.ceil(n['far']! / 2) + 2,
  run(s, { n }) {
    const [far, angle] = [s.len(n['far']!), (n['angle']! * Math.PI) / 180]
    const [x, y] = [Math.cos(angle) * far, -Math.sin(angle) * far]
    // 장의 둘레에는 그림 끝의 점이 이어져 있어 가장자리가 옅어지지 않는다
    return swept(s.g.canvas, [s.board(), s.board()], timesFor(far), (g, t) => g.translate(x * t, y * t)).canvas
  }
}
export const spin: Kernel = {
  id: 'spin', name: trLater('방사 흐림'), kind: 'more', whole: true,
  params: [{ key: 'angle', label: trLater('각도'), min: 1, max: 60, first: 6, unit: '°' }, ...CENTER], sample: { n: { angle: 16 } },
  run(s, { n }) {
    const [c, angle] = [centerOf(s, n), (n['angle']! * Math.PI) / 180]
    return averaged(s, timesFor(c.far * angle), (g, t) => {
      g.translate(c.x, c.y)
      g.rotate(angle * t)
      g.translate(-c.x, -c.y)
    })
  }
}
export const zoom: Kernel = {
  id: 'zoom', name: trLater('확대 흐림'), kind: 'more', whole: true,
  params: [{ key: 'much', label: trLater('세기'), min: 1, max: 100, first: 20 }, ...CENTER], sample: { n: { much: 50 } },
  run(s, { n }) {
    // 가운데 쪽의 점만 모으므로 그림 밖을 보지 않는다
    const [c, far] = [centerOf(s, n), n['much']! / 256]
    return swept(s.g.canvas, [s.board(), s.board()], timesFor(c.far * far), (g, t) => {
      const k = Math.exp(far * t)
      g.translate(c.x, c.y)
      g.scale(k, k)
      g.translate(-c.x, -c.y)
    }, true).canvas
  }
}
