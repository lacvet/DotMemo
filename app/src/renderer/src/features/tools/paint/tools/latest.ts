/** 끄는 동안 작업자에게 보내는 것. 앞의 것이 끝나야 다음을 보내고, 그 사이의 것은 마지막 하나만 남긴다 */
import { tellError } from '../refusal'

export function latest<A>(send: (a: A) => Promise<unknown>): { push(a: A): void; readonly failed: boolean } {
  let busy = false
  let next: { a: A } | null = null
  let failed = false
  const run = (a: A): void => {
    busy = true
    send(a).then(() => {
      busy = false
      const n = next
      next = null
      if (n) run(n.a)
    }, (e: unknown) => {
      // 잠긴 레이어처럼 안 되는 일이면 한 번만 알린다
      failed = true
      tellError(e)
    })
  }
  return {
    push(a) {
      if (failed) return
      if (busy) next = { a }
      else run(a)
    },
    get failed() {
      return failed
    }
  }
}
