/** happy-dom에서 실제 편집기를 띄우는 도구. 편집기 모듈보다 먼저 불러와야 한다. */
import { vi } from 'vitest'

const listeners = new Map<string, Set<(p: unknown) => void>>()
export const emit = (event: string, payload: unknown): void => listeners.get(event)?.forEach((f) => f(payload))
/** 부른 적 없는 API는 null을 돌려준다. 필요한 것만 calls에 넣는다 */
export const calls: Record<string, Record<string, ReturnType<typeof vi.fn>>> = {}
export const on = (ns: string, method: string, fn: (...a: never[]) => unknown): ReturnType<typeof vi.fn> => ((calls[ns] ??= {})[method] = vi.fn(fn as never))
/** 끌어 놓은 파일의 원래 경로 */
export const paths = new Map<File, string>()
const space = (ns: string): object => new Proxy({}, { get: (_t, m: string) => calls[ns]?.[m] ?? (async () => null) })
const bridge = new Proxy(
  {
    platform: 'darwin',
    pathForFile: (f: File) => paths.get(f) ?? '',
    on: (e: string, cb: (p: unknown) => void) => {
      if (!listeners.has(e)) listeners.set(e, new Set())
      listeners.get(e)!.add(cb)
      return () => listeners.get(e)!.delete(cb)
    }
  } as Record<string, unknown>,
  { get: (t, k: string) => t[k] ?? space(k) }
)
Object.assign(window, { snotion: bridge })
on('attachments', 'resolve', async () => ({}))
// happy-dom에는 배치 정보가 없다
const zero = { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0, x: 0, y: 0, toJSON: () => ({}) }
Range.prototype.getClientRects = () => [] as unknown as DOMRectList
Range.prototype.getBoundingClientRect = () => zero as DOMRect
Element.prototype.scrollIntoView = () => {}
document.elementFromPoint = () => null
Element.prototype.animate ??= (() => ({})) as unknown as typeof Element.prototype.animate
