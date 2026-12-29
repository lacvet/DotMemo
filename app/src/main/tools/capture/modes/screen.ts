/** 모니터 하나 */
import { markIn, type Mode } from './types'

export const screen: Mode<'screen'> = {
  async take(_, { here, picture }) {
    const p = await picture(here)
    return { picture: p, monitor: here, mark: markIn(here, { x: 0, y: 0, w: p.width, h: p.height }) }
  }
}
