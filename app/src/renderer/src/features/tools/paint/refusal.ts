/** 할 수 없는 일을 청했을 때의 답. 고장이 아니므로 오류 기록에 남기지 않고 까닭만 알린다 */
import { toastError, useToasts } from '../../../lib/toast'

export class Refusal extends Error {
  override name = 'Refusal'
}
export function tellError(e: unknown): void {
  if (e instanceof Refusal) useToasts.getState().push({ kind: 'error', message: e.message })
  else toastError(e)
}
