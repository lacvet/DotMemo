/** 작업자의 문. 부른 차례대로 하나씩 하고 답을 보낸다 */
import '../../../../../../shared/i18n/worker-texts'
import { Desk } from './desk'
import { partsOf } from './parts'
import type { Note } from './state'

export interface Call {
  /** 답을 기다리지 않는 부름은 0이다 */
  id: number
  part: string
  method: string
  args: unknown[]
}
export type Reply = { type: 'reply'; id: number; value?: unknown; error?: string; bug?: boolean } | Note

const post = (m: Reply, move: Transferable[] = []): void => self.postMessage(m, { transfer: move })
const parts = partsOf(new Desk(post)) as unknown as Record<string, Record<string, (...a: unknown[]) => unknown>>
let tail: Promise<void> | null = null
/** 줄을 서지 않는 말: 하던 일을 그만두라는 말과, 앞의 일이 기다리는 답 */
const AT_ONCE = new Set(['abort', 'given'])

function answer(id: number, value: unknown): void {
  if (id) post({ type: 'reply', id, value }, value instanceof Uint8Array ? [value.buffer] : value instanceof ImageBitmap ? [value] : [])
}
function fail(id: number, e: unknown): void {
  const message = e instanceof Error ? e.message : String(e)
  // 책상과 도구가 던지는 Error는 할 수 없는 까닭이다. TypeError 같은 나머지는 고장이다
  const bug = !(e instanceof Error) || e.constructor !== Error
  if (bug) console.error(e)
  if (id) post({ type: 'reply', id, error: message, bug })
  else post({ type: 'error', message, bug })
}
function run({ id, part, method, args }: Call): Promise<void> | undefined {
  try {
    const value = parts[part]![method]!(...args)
    if (value instanceof Promise) return value.then((v) => answer(id, v), (e: unknown) => fail(id, e))
    answer(id, value)
  } catch (e) {
    fail(id, e)
  }
  return undefined
}
self.onmessage = ({ data }: MessageEvent<Call>) => {
  if (data.part === 'desk' && AT_ONCE.has(data.method)) {
    void run(data)
    return
  }
  const next = tail ? tail.then(() => run(data)) : run(data)
  if (!next) return
  const mine: Promise<void> = next.then(() => { if (tail === mine) tail = null })
  tail = mine
}
