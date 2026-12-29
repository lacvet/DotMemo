/** 왼쪽 판의 표. 한 줄을 더하면 판이 하나 는다 */
import { AudioLines, Blend, Captions, Images, type LucideIcon, Sparkles, Type, WandSparkles } from 'lucide-react'
import type { ReactElement } from 'react'
import type { PanelId } from '../state/mode'
import { CuePanel } from './Cues'
import { LookActs, LookPanel, MarkPanel, WordPanel } from './Items'
import { SoundPanel } from './Sounds'
import { SourceActs, SourcePanel } from './Sources'
import { TurnPanel } from './Turns'
import { type Msg, trLater } from '../../../../../../shared/i18n'

export interface PanelInfo {
  id: PanelId
  name: Msg
  icon: LucideIcon
  Body: () => ReactElement
  /** 제목 줄 오른쪽 */
  Acts?: () => ReactElement
}
export const PANELS: readonly PanelInfo[] = [
  { id: 'media', name: trLater('재료'), icon: Images, Body: SourcePanel, Acts: SourceActs },
  { id: 'words', name: trLater('글'), icon: Type, Body: WordPanel },
  { id: 'captions', name: trLater('자막'), icon: Captions, Body: CuePanel },
  { id: 'turns', name: trLater('전환'), icon: Blend, Body: TurnPanel },
  { id: 'looks', name: trLater('효과'), icon: WandSparkles, Body: LookPanel, Acts: LookActs },
  { id: 'marks', name: trLater('강조'), icon: Sparkles, Body: MarkPanel },
  { id: 'sounds', name: trLater('소리'), icon: AudioLines, Body: SoundPanel }
]
