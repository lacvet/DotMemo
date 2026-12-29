/** 도구가 놓이는 두 흐름: 만들고, 고치고, 남긴다. 첫 화면의 띠, 사이드바의 메뉴, '도구' 화면이 같은 차례를 쓴다 */
import { type Msg, tr, trLater } from '../../../../../shared/i18n'
import type { ToolDef } from '../../../../../shared/tools/registry'

export interface Spot {
  id: string
  /** 띠의 단추에 적는 짧은 이름. 도구의 이름에 든 말이어야 화면 낭독기가 읽는 이름과 맞는다 */
  short: Msg
  /** 이 도구로 만든 것을 부르는 말 */
  made: Msg
}
export interface Flow {
  id: string
  name: Msg
  make: Spot
  edit: Spot
  /** 남기는 방법 */
  keep: Msg
  /** 저장하는 폴더를 부르는 말 */
  folder: Msg
}
export const FLOWS: readonly Flow[] = [
  {
    id: 'picture', name: trLater('그림'), make: { id: 'capture', short: trLater('캡처'), made: trLater('캡처') }, edit: { id: 'paint', short: trLater('그림 편집'), made: trLater('그림') },
    keep: trLater('오늘 일지에 붙이거나, 파일로 저장하거나, 복사합니다.'), folder: trLater('그림@@폴더')
  },
  {
    id: 'movie', name: trLater('영상'), make: { id: 'record', short: trLater('녹화'), made: trLater('녹화') }, edit: { id: 'video', short: trLater('동영상 편집'), made: trLater('영상') },
    keep: trLater('오늘 일지에 붙이거나, 파일로 저장합니다.'), folder: trLater('비디오@@폴더')
  }
]
const SPOTS = FLOWS.flatMap((f) => [f.make, f.edit])
/** 흐름 없이 기록을 쓰면서 함께 쓰는 도구. '도구' 화면에서는 흐름 아래에 카드 하나로 둔다. start: 거기서 부르는 명령 */
export const BESIDE: readonly { id: string; start: string }[] = [
  { id: 'voice', start: 'voice_meeting' }, { id: 'steps', start: 'steps' }, { id: 'clips', start: 'clips' }
]
export const madeOf = (id: string): string => tr(SPOTS.find((x) => x.id === id)?.made ?? trLater('작업'))
/** 흐름의 차례로 늘어놓고, 기록에 딸린 도구를 뒤에 둔다 */
export const inOrder = (tools: readonly ToolDef[]): ToolDef[] => [...SPOTS, ...BESIDE].flatMap((x) => tools.find((t) => t.id === x.id) ?? [])
