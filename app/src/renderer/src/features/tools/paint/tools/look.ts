/** 손과 스포이트: 그림을 고치지 않는다 */
import { Hand, Pipette } from 'lucide-react'
import { fitNow, look, paint, usePaint } from '../store'
import type { Drag, Press, Tool } from './types'
import { TOOL_KEYS } from '../shortcuts'
import { trLater } from '../../../../../../shared/i18n'

export function pan(p: Press): Drag {
  const { view } = usePaint.getState()
  return { move: (q) => look({ ...view, x: view.x + q.sx - p.sx, y: view.y + q.sy - p.sy }) }
}
async function pickInk(p: Press): Promise<void> {
  const dot = await paint.read.dot(p.x, p.y)
  if (!dot?.[3]) return
  const ink = `#${dot.slice(0, 3).map((v) => v.toString(16).padStart(2, '0')).join('')}`
  usePaint.setState(p.second ? { back: ink } : { ink })
}
export const LOOK: Tool[] = [
  {
    id: 'pick', ...TOOL_KEYS.pick, icon: Pipette, cursor: 'crosshair', options: [],
    hint: trLater('누른 곳의 색을 가져옵니다. 오른쪽 단추는 보조 색으로 가져옵니다.'),
    press(p) {
      void pickInk(p)
      return { move: (q) => void pickInk(q) }
    }
  },
  {
    id: 'hand', ...TOOL_KEYS.hand, icon: Hand, cursor: 'grab', options: [],
    hint: trLater('끌어서 보는 곳을 옮깁니다. 다른 도구를 쓰는 중에는 Space를 누르고 끕니다.'), press: pan, twice: fitNow
  }
]
