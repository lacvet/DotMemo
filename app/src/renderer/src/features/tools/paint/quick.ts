import { openFiles } from './actions'
import { usePaint } from './store'
import { QUICK, type Quick } from './tasks'

/** 그림을 고르게 하고 바로 그 일을 시작한다 */
export async function beginQuick(q: Quick): Promise<void> {
  if ((await openFiles()) && usePaint.getState().doc) q.begin()
}
/** '도구' 화면의 '바로 하기'에서 켰다 */
export async function beginJob(id: string | null): Promise<void> {
  const q = QUICK.find((x) => x.id === id)
  if (q) await beginQuick(q)
}
