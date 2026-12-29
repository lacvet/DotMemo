/** 도구의 표. 도구를 더하면 여기의 묶음에 넣는다. 화면, 단축키, 안내가 이 표를 읽는다 */
import { CROP } from './crop'
import { DRAW } from './draw'
import { LOOK } from './look'
import { MOVE } from './move'
import { NOTES } from './notes'
import { POUR } from './pour'
import { SELECT } from './select'
import type { Tool, ToolId } from './types'
import { type Msg, trLater } from '../../../../../../shared/i18n'

export const GROUPS: readonly { name: Msg; tools: readonly Tool[] }[] = [
  { name: trLater('고르기'), tools: SELECT },
  { name: trLater('자르기와 옮기기'), tools: [CROP, ...MOVE] },
  { name: trLater('그리기'), tools: DRAW },
  { name: trLater('칠하기'), tools: POUR },
  { name: trLater('글과 도형'), tools: NOTES },
  { name: trLater('보기'), tools: LOOK }
]
const TOOLS = new Map(GROUPS.flatMap((g) => g.tools.map((t) => [t.id, t] as const)))
export const toolOf = (id: ToolId): Tool => TOOLS.get(id) ?? SELECT[0]!
/** 같은 글쇠를 다시 누르면 다음 도구로 넘어간다 */
export function nextTool(key: string, now: ToolId, back: boolean): ToolId | null {
  const same = [...TOOLS.values()].filter((t) => t.key === key)
  if (!same.length) return null
  const at = same.findIndex((t) => t.id === now)
  return same.at(at < 0 ? 0 : (at + (back ? -1 : 1) + same.length) % same.length)!.id
}
export type { Tool, ToolId } from './types'
