/** 저장 단추와 Ctrl+S가 하는 일. 그림이 온 곳에 따라 다르다 */
import { saveFile } from './exporting'
import { placePicture, putPicture } from './saving'
import { type PaintState, usePaint } from './store'
import { type Msg, trLater } from '../../../../../shared/i18n'

/** home: 기록에서 연 그림 · here: 본문의 '/' 메뉴가 기다리는 그림 · 나머지는 켠 곳과 마지막에 고른 것으로 정한다 */
export type First = 'home' | 'here' | 'journal' | 'file'
export const FIRST_LABEL: Record<First, Msg> = { home: trLater('기록의 그림 바꾸기'), here: trLater('쓰던 자리에 넣기'), journal: trLater('기록에 붙이기'), file: trLater('파일로 저장') }
const RUN: Record<First, () => Promise<void>> = { home: putPicture, here: putPicture, journal: placePicture, file: saveFile }

export function firstOf({ doc, homes, origins, first }: PaintState): First {
  if (doc && homes.has(doc.file)) return 'home'
  if (doc && origins.get(doc.file)?.into) return 'here'
  return first === 'journal' ? 'journal' : 'file'
}
export const saveFirst = (): Promise<void> => RUN[firstOf(usePaint.getState())]()
