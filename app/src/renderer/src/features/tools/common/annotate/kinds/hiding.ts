/** 원래 점을 없애는 것: 가리기와 모자이크. 실제로 지우는 일은 burn.ts가 하고, 여기서는 끄는 동안의 모습만 그린다 */
import { BLACK, type Layer } from '../model'
import { around, type Spec } from './types'
import { trLater } from '../../../../../../../shared/i18n'

const spec = { form: 'box', ink: BLACK, sized: false, hides: true, bounds: (l: Layer) => around(l.w, l.h, 1) } as const
export const cover: Spec = {
  ...spec, label: trLater('가리기'), inked: true, help: trLater('가릴 곳을 끌어서 덮습니다. 저장한 그림에는 가린 내용이 남지 않습니다.'),
  draw(g, l) {
    g.fillStyle = l.ink
    g.fillRect(0, 0, l.w, l.h)
  }
}
export const mosaic: Spec = {
  ...spec, label: trLater('모자이크'), inked: false, help: trLater('모자이크한 글자는 맞혀 볼 수 있습니다. 꼭 숨길 것은 가리기로 덮으세요.'),
  draw(g, l) {
    const cell = Math.max(2, Math.min(l.w, l.h) / 3)
    for (let y = 0; y < l.h; y += cell) {
      for (let x = 0; x < l.w; x += cell) {
        g.fillStyle = (Math.round(x / cell) + Math.round(y / cell)) % 2 ? '#8b8d98' : '#b9bbc6'
        g.fillRect(x, y, Math.min(cell, l.w - x), Math.min(cell, l.h - y))
      }
    }
  }
}
