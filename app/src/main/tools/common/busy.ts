/** 무거운 일이 도는지를 도구끼리 알린다. 도구끼리는 서로 부르지 않으므로 여기를 거친다 */
import type { Capturing } from '../../../shared/tools/speech'

const held = new Set<{ what: Capturing }>()
const watchers = new Set<() => void>()
const ORDER: readonly Capturing[] = ['voice', 'screen', 'video']
const told = (): void => {
  for (const fn of watchers) {
    // 지켜보는 쪽이 실패해도 녹음과 녹화는 시작한다
    try {
      fn()
    } catch (e) {
      console.error('[busy]', e)
    }
  }
}

export const capturing = {
  /** on인 동안 잡는다. 돌려준 함수에 지금 값을 주면 된다 */
  flag(what: Capturing): (on: boolean) => void {
    let release: (() => void) | null = null
    return (on) => {
      if (on) release ??= capturing.hold(what)
      else {
        release?.()
        release = null
      }
    }
  },
  /** 시작할 때 부르고, 돌려주는 것으로 놓는다. 두 번 놓아도 된다 */
  hold(what: Capturing): () => void {
    const one = { what }
    held.add(one)
    told()
    return () => void (held.delete(one) && told())
  },
  now(): Capturing | null {
    const whats = [...held].map((x) => x.what)
    return ORDER.find((w) => whats.includes(w)) ?? null
  },
  watch(fn: () => void): () => void {
    watchers.add(fn)
    return () => void watchers.delete(fn)
  }
}

/** 받아쓰기 엔진이 돌고 있다. 그동안 그림 속 글자는 읽지 않는다(메모리) */
export const hearing = { on: false }
