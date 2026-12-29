/** 목록에 보일 요약을 켠 뒤 쉬는 틈에 조금씩 만들어 둔다. 처음 여는 목록이 모든 본문을 한꺼번에 읽으며 멈추지 않게 한다 */
import type { Core } from '../core'

const AFTER = 2500
/** 한 번에 읽는 기록의 수와 쉬는 시간. 느린 PC에서도 한 번에 몇 ms다 */
const STEP = 25
const REST = 25

export function warmUp(core: Pick<Core, 'db' | 'entries'>): () => void {
  let timer: ReturnType<typeof setTimeout>
  const step = (): void => {
    // 복원하느라 닫았으면 그만둔다. 그 뒤에는 목록을 열 때 읽는다
    if (core.db.raw.isOpen && core.entries.warm(STEP)) next(REST)
  }
  const next = (ms: number): void => { timer = setTimeout(step, ms); timer.unref() }
  next(AFTER)
  return () => clearTimeout(timer)
}
