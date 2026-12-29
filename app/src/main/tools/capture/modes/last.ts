/** 지난번에 찍은 자리. 창을 옮겨 가며 같은 곳을 되풀이해 찍을 때 쓴다 */
import type { LastPlace } from '../../../../shared/tools/capture-modes'
import type { Monitor } from '../adapter'
import { region } from './region'
import type { Mode } from './types'
import { tr } from '../../../../shared/i18n'

/** 모니터를 바꾸거나 크기를 바꾸었으면 자리가 맞지 않는다 */
export const monitorOf = (last: LastPlace | null, monitors: readonly Monitor[]): Monitor | null =>
  monitors.find((m) => m.id === last?.monitor && m.width === last.width && m.height === last.height) ?? null

export const last: Mode<'last'> = {
  async take(_, field) {
    const here = monitorOf(field.last, field.monitors)
    if (!here) throw new Error(tr('지난번에 찍은 자리가 없습니다. 모니터가 바뀌었으면 새로 고르세요.'))
    return region.take({ mode: 'region', area: field.last!.area }, { ...field, here })
  }
}
