/** 네모 안에 그리는 것: 상자, 타원, 비추기, 얹은 그림 */
import { BLACK, type Layer, lineOf, RED } from '../model'
import { around, type Env, type Ink2d, type Spec } from './types'
import { trLater } from '../../../../../../../shared/i18n'

const HELP = trLater('끌어서 그립니다. Shift를 누르면 가로와 세로가 같아집니다.')
const spec = {
  form: 'box', ink: RED, inked: true, sized: true, help: HELP,
  bounds: (l: Layer, { unit }: Env) => around(l.w, l.h, lineOf(l.size, unit))
} as const
/** 테두리와 그 안쪽 조금. 가운데를 누르면 아래에 있는 것을 집는다 */
const outline = (path: (g: Ink2d, l: Layer, unit: number) => void): Pick<Spec, 'draw' | 'hit'> => ({
  draw(g, l, { unit }) {
    g.strokeStyle = l.ink
    g.lineWidth = lineOf(l.size, unit)
    g.lineJoin = 'round'
    path(g, l, unit)
    g.stroke()
  },
  hit(g, l, { unit }, slack) {
    g.lineWidth = lineOf(l.size, unit) + slack
    path(g, l, unit)
    g.stroke()
  }
})
export const box: Spec = {
  ...spec, label: trLater('상자'),
  ...outline((g, l, unit) => {
    g.beginPath()
    g.roundRect(0, 0, l.w, l.h, Math.min(3 * unit, l.w / 2, l.h / 2))
  })
}
export const oval: Spec = {
  ...spec, label: trLater('타원'),
  ...outline((g, l) => {
    g.beginPath()
    g.ellipse(l.w / 2, l.h / 2, l.w / 2, l.h / 2, 0, 0, Math.PI * 2)
  })
}
export const spot: Spec = {
  ...spec, label: trLater('비추기'), ink: BLACK, inked: false, sized: false, veil: true, help: trLater('밝게 남길 곳을 끕니다. 나머지는 어두워집니다. 여러 곳을 비출 수 있습니다.'),
  bounds: (l) => around(l.w, l.h, 0),
  // 목록의 작은 그림. 그림 위에서는 paint.ts가 모두 모아 그린다
  draw(g, l) {
    g.fillStyle = '#ffffff'
    g.fillRect(0, 0, l.w, l.h)
  }
}
export const picture: Spec = {
  ...spec, label: trLater('얹은 그림'), ink: BLACK, inked: false, sized: false, help: trLater('얹은 그림을 끌어 옮기거나 크기를 바꿉니다.'),
  bounds: (l) => around(l.w, l.h, 0),
  draw(g, l) {
    if (l.picture) g.drawImage(l.picture.image, 0, 0, l.w, l.h)
  }
}
