/** '바로 하기'의 표. 하나를 더하면 여기에 한 줄을 넣는다 */
import { Columns2, Eraser, EyeOff, type LucideIcon, ScanLine } from 'lucide-react'
import { beginCover } from './cover'
import { beginCut } from './cut'
import { beginJoin } from './join'
import { beginQuad } from './quad'
import { type Msg, trLater } from '../../../../../../shared/i18n'

export interface Quick {
  id: string
  label: Msg
  /** 첫 화면에서 무엇을 하는지 알린다 */
  note: Msg
  icon: LucideIcon
  begin(): void
}
export const QUICK: readonly Quick[] = [
  { id: 'cut', label: trLater('배경 지우기'), note: trLater('물건만 남기고 뒤를 비칩니다'), icon: Eraser, begin: beginCut },
  { id: 'quad', label: trLater('원근 바로잡기'), note: trLater('비스듬한 문서를 반듯하게'), icon: ScanLine, begin: beginQuad },
  { id: 'join', label: trLater('이어 붙이기'), note: trLater('여러 장을 한 장으로'), icon: Columns2, begin: beginJoin },
  { id: 'cover', label: trLater('가리기'), note: trLater('이름과 번호를 되돌릴 수 없게'), icon: EyeOff, begin: beginCover }
]
