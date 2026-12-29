/** 도구 막대의 표. 뜻이 가까운 것끼리 묶고, 도구마다 글자 키 하나를 둔다 */
import {
  Circle, CircleDashed, Crop, Eraser, EyeOff, Grid3x3, Highlighter, ImagePlus, ListOrdered, type LucideIcon, Minus, MousePointer2, MoveUpRight, Pencil, Ruler,
  RulerDimensionLine, Square, Type
} from 'lucide-react'
import { KINDS } from '../kinds'
import type { Kind, Tool } from '../model'
import { type Msg, trLater } from '../../../../../../../shared/i18n'

/** ruler: 눈금자를 놓거나 치운다 · picture: 얹을 그림을 고른다 */
export type Press = Tool | 'ruler' | 'picture'
export interface ToolItem {
  id: Press
  key: string
  label: Msg
  icon: LucideIcon
}
export const KIND_ICON: Record<Kind, LucideIcon> = {
  pen: Pencil, marker: Highlighter, arrow: MoveUpRight, line: Minus, box: Square, oval: Circle, text: Type, number: ListOrdered, spot: CircleDashed,
  measure: RulerDimensionLine, cover: EyeOff, mosaic: Grid3x3, picture: ImagePlus
}
const of = (id: Exclude<Kind, 'picture'>, key: string): ToolItem => ({ id, key, label: KINDS[id].label, icon: KIND_ICON[id] })
export const GROUPS: readonly { label: Msg; items: readonly ToolItem[] }[] = [
  { label: trLater('고르기'), items: [{ id: 'select', key: 'V', label: trLater('고르기'), icon: MousePointer2 }] },
  {
    label: trLater('그리기'),
    items: [of('pen', 'P'), of('marker', 'H'), { id: 'ruler', key: 'R', label: trLater('눈금자'), icon: Ruler }, { id: 'eraser', key: 'E', label: trLater('지우개'), icon: Eraser }]
  },
  { label: trLater('도형'), items: [of('arrow', 'A'), of('line', 'L'), of('box', 'B'), of('oval', 'O')] },
  { label: trLater('설명'), items: [of('text', 'T'), of('number', 'N'), of('spot', 'S'), of('measure', 'D')] },
  { label: trLater('가리기'), items: [of('cover', 'X'), of('mosaic', 'M')] },
  { label: trLater('바탕@@도구 묶음'), items: [{ id: 'crop', key: 'C', label: trLater('자르기'), icon: Crop }, { id: 'picture', key: 'I', label: trLater('그림 얹기'), icon: ImagePlus }] }
]
export const ITEMS: readonly ToolItem[] = GROUPS.flatMap((g) => g.items)
/** 한글 입력 상태에서도 되도록 글자가 아니라 자리(code)로 찾는다 */
export const itemFor = (code: string): ToolItem | undefined => ITEMS.find((x) => code === `Key${x.key}`)
