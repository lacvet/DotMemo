import { toolCallOf } from '../../../../shared/tools/registry'
import { api } from '../../lib/api'

/** 표에 적힌 명령을 그대로 부른다. 부르지 못하면 까닭이 토스트로 뜬다 */
export function callTool(command: string, method?: string, ...more: unknown[]): Promise<unknown> {
  const { tool, method: own, args } = toolCallOf(command)!
  return apiOf(tool.id)[method ?? own]!(...args, ...more)
}
/** 도구의 계약을 이름으로 부른다 */
export const apiOf = (id: string): Record<string, (...a: unknown[]) => Promise<unknown>> => api[id as keyof typeof api] as unknown as ReturnType<typeof apiOf>
