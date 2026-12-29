/** 손으로 그린 모양. 바깥은 비친다 */
import { boundsOf, crop, cutOut, fitArea } from '../geometry'
import { markIn, type Mode } from './types'

export const free: Mode<'free'> = {
  async take({ points }, { here, picture }) {
    const p = await picture(here)
    const a = fitArea(boundsOf(points), p)
    const cut = crop(p, a)
    cutOut(cut, points.map((q) => ({ x: q.x - a.x, y: q.y - a.y })))
    const at = markIn(here, a)
    return {
      picture: cut, monitor: here, area: a, clear: true,
      // 커서의 끝이 오려 낸 바깥이면 그리지 않는다
      mark: (m, q) => {
        const c = at(m, q)
        return c && cut.data[(Math.floor(c.y) * cut.width + Math.floor(c.x)) * 4 + 3] ? c : null
      }
    }
  }
}
