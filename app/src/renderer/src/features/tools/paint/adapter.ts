/** 작업자와 말하기. 화면은 작업자가 있는 줄 모르고 paint.layers.add()처럼 부른다 */
import type { Parts } from './engine/parts'
import type { Note } from './engine/state'
import type { Call, Reply } from './engine/worker'
import { Refusal } from './refusal'
import { tr } from '../../../../../shared/i18n'
import { shareTexts } from '../../../../../shared/i18n/relay'

type Fn = (...a: never[]) => unknown
type Methods<P> = { [M in keyof P as P[M] extends Fn ? M : never]: P[M] extends (...a: infer A) => infer R ? (...a: A) => Promise<Awaited<R>> : never }
/** 답을 기다리는 부름과, 보내고 잊는 부름(send) */
export type Remote = { [K in keyof Parts]: Methods<Parts[K]> } & { send: { [K in keyof Parts]: Methods<Parts[K]> } }

export interface Link {
  paint: Remote
  stop(): void
}
export function connect(hear: (n: Note) => void): Link {
  const worker = new Worker(new URL('./engine/worker.ts', import.meta.url), { type: 'module' })
  const quiet = shareTexts(worker)
  const waiting = new Map<number, { ok: (v: unknown) => void; no: (e: Error) => void }>()
  let seq = 0
  worker.onmessage = ({ data }: MessageEvent<Reply>) => {
    if (data.type !== 'reply') return hear(data)
    const w = waiting.get(data.id)
    waiting.delete(data.id)
    if (data.error === undefined) w?.ok(data.value)
    else w?.no(data.bug ? new Error(data.error) : new Refusal(data.error))
  }
  worker.onerror = (e) => hear({ type: 'error', message: tr('그림을 다루는 중에 문제가 생겼습니다. {message}', { message: e.message }), bug: true })
  const parts = (wait: boolean): unknown => new Proxy({}, {
    get: (_, part: string) => (part === 'send' ? parts(false) : new Proxy({}, {
      get: (_p, method: string) => (...args: unknown[]) => {
        const call: Call = { id: wait ? ++seq : 0, part, method, args }
        worker.postMessage(call, { transfer: args.flatMap(movable) })
        return wait ? new Promise((ok, no) => waiting.set(call.id, { ok, no })) : undefined
      }
    }))
  })
  return { paint: parts(true) as Remote, stop: () => { quiet(); worker.terminate() } }
}
/** 복사하지 않고 넘길 수 있는 것. 넘긴 뒤에는 이쪽에서 쓸 수 없다 */
function movable(a: unknown): Transferable[] {
  if (a instanceof OffscreenCanvas || a instanceof ImageBitmap) return [a]
  const { canvas } = (a ?? {}) as { canvas?: unknown }
  return canvas instanceof OffscreenCanvas ? [canvas] : []
}
