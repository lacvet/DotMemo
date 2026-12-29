/** 끌어서 고른 네모 */
import { crop, fitArea } from '../geometry'
import { markIn, type Mode } from './types'

export const region: Mode<'region'> = {
  async take({ area }, { here, picture }) {
    const p = await picture(here)
    const a = fitArea(area, p)
    return { picture: crop(p, a), monitor: here, area: a, mark: markIn(here, a) }
  }
}
