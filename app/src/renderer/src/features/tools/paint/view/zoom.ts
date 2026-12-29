import { look, usePaint } from '../store'
import { stepZoom, zoomAt } from './viewport'

/** 보이는 곳의 가운데를 두고 키우거나 줄인다 */
export function zoomTo(z: number): void {
  const { view, room } = usePaint.getState()
  look(zoomAt(view, z, room.w / 2, room.h / 2))
}
export const zoomStep = (up: boolean): void => zoomTo(stepZoom(usePaint.getState().view.z, up))
