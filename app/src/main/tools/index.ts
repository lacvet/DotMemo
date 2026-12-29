/** 도구의 문지기. 정책을 보고, 처음 부를 때 그 도구의 코드를 읽는다. 쓰지 않는 도구는 읽지 않는다 */
import { TOOLS, type ToolDef } from '../../shared/tools/registry'
import type { CallInfo } from '../ipc'
import type { ToolHost } from './common/host'

/** this에는 부른 창이 들어 있다. 메뉴, 트레이, 전역 단축키가 부르면 비어 있다 */
type Fn = (this: CallInfo | undefined, ...args: never[]) => unknown
type Api = Record<string, (this: CallInfo | undefined, ...args: unknown[]) => Promise<unknown>>
/** main/tools/<id>/index.ts가 내보내는 것 */
export interface ToolModule {
  create(host: ToolHost): Record<string, Fn>
}
export interface Gate {
  /** 쓸 수 없으면 까닭. 단추를 숨기는 것과 별개로 여기서 거절한다 */
  blocked(tool: ToolDef): string | null
  host(tool: ToolDef): ToolHost
}
type Loaders = Record<string, () => Promise<ToolModule>>
const loaders = import.meta.glob<ToolModule>('./*/index.ts')
const pathOf = (id: string): string => `./${id}/index.ts`

export function toolApi(gate: Gate, tools: readonly ToolDef[] = TOOLS, code: Loaders = loaders): Record<string, Api> {
  const live = new Map<string, Promise<Api>>()
  const load = (t: ToolDef): Promise<Api> => {
    let api = live.get(t.id)
    if (!api) {
      api = code[pathOf(t.id)]!().then((m) => m.create(gate.host(t)) as Api)
      live.set(t.id, api)
      // 읽지 못했으면 다음에 다시 읽는다
      api.catch(() => live.delete(t.id))
    }
    return api
  }
  const guard = (t: ToolDef, name: string): Api[string] =>
    async function (...args) {
      const why = gate.blocked(t)
      if (why) throw new Error(why)
      return (await load(t))[name]!.apply(this, args)
    }
  return Object.fromEntries(tools.map((t) => [t.id, Object.fromEntries(Object.keys(t.api).map((name) => [name, guard(t, name)]))]))
}
/** 표에는 있는데 폴더가 없는 도구 */
export const missingTools = (tools: readonly ToolDef[] = TOOLS, code: Loaders = loaders): string[] =>
  tools.map((t) => t.id).filter((id) => !code[pathOf(id)])
