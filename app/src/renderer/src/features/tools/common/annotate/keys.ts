/** 주석 화면의 키. 한글 입력 상태에서도 되도록 글자가 아니라 자리(code)로 본다 */
import type { KeyboardEvent } from 'react'
import { itemFor, type Press } from './palette/table'
import type { Editor } from './useEditor'

const ARROWS: Record<string, readonly [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
export interface KeyHost {
  ed: Editor
  /** 초점이 그림에 있는지. 화살표와 Enter는 그림에서만 듣는다 */
  onPaper: boolean
  press(id: Press): void
  zoom(by: 1 | -1 | 0): void
}
const withCtrl = ({ ed, zoom }: KeyHost, e: KeyboardEvent): (() => void) | null => {
  switch (e.code) {
    case 'KeyZ': return e.shiftKey ? ed.redo : ed.undo
    case 'KeyY': return ed.redo
    case 'KeyD': return ed.picked.length ? ed.copy : null
    case 'KeyG': return ed.picked.length ? () => ed.group(!e.shiftKey) : null
    case 'KeyA': return () => ed.pick(ed.doc.layers.filter((l) => !l.hidden && !l.locked).map((l) => l.id))
    case 'Equal': case 'NumpadAdd': return () => zoom(1)
    case 'Minus': case 'NumpadSubtract': return () => zoom(-1)
    case 'Digit0': case 'Numpad0': return () => zoom(0)
    default: return null
  }
}
/** 이 키로 할 일. 없으면 null */
export function actionFor(host: KeyHost, e: KeyboardEvent): (() => void) | null {
  const { ed, onPaper, press } = host
  if (e.ctrlKey || e.metaKey) return withCtrl(host, e)
  const item = !e.altKey && !e.shiftKey && itemFor(e.code)
  if (item) return () => press(item.id)
  const some = ed.picked.length > 0
  if ((e.key === 'Delete' || e.key === 'Backspace') && some) return () => ed.drop(ed.picked)
  if (some && (e.code === 'BracketRight' || e.code === 'BracketLeft')) return () => ed.move(e.code === 'BracketRight' ? 1 : -1)
  if (!onPaper) return null
  if (e.key === 'Enter') return ed.chosen.length === 1 && ed.chosen[0]!.kind === 'text' ? () => ed.edit(ed.chosen[0]!.id) : ed.placeHere
  const by = ARROWS[e.key]
  if (!by || !(some || (ed.tool === 'crop' && ed.doc.crop))) return null
  const far = (e.shiftKey ? 10 : 1) * ed.doc.unit
  return () => ed.nudge(by[0] * far, by[1] * far, e.altKey)
}
