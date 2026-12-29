/** 명령 창과 메뉴에 붙이는 도구의 그림 */
import { Camera, ClipboardList, Images, LayoutList, type LucideIcon, Mic, Video, Wrench } from 'lucide-react'
import { toolCallOf } from '../../../../shared/tools/registry'

const ICONS: Record<string, LucideIcon> = { capture: Camera, paint: Images, record: Video, voice: Mic, steps: LayoutList, clips: ClipboardList }
/** 명령을 맡은 도구의 그림. 도구의 명령이 아니면 null */
export const toolIconOf = (command: string): LucideIcon | null => {
  const call = toolCallOf(command)
  return call && (ICONS[call.tool.id] ?? Wrench)
}
