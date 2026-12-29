/** 문서 파일을 연 결과. AI 도구가 시킨 것이면 무엇을 했고 어떻게 되돌리는지 */
import type { CarryUndo, EntryPatch, SavedView } from './types'

export interface OpenedFile {
  id: string
  title: string
  /** 새로 가져왔으면 true, 전에 가져온 기록을 찾았으면 false */
  isNew: boolean
  warnings: string[]
  /** AI 도구가 시킨 것이면 무엇을 넣었는지. leave는 열 기록이 없어 id가 비어 있다 */
  kind?: 'note' | 'event' | 'journal' | 'leave' | 'find' | 'edit'
  said?: string
  /** 기록을 찾거나 고치라는 파일인데 아직 허락하지 않았다 */
  ask?: true
  /** 새 기록을 휴지통에 넣는 것 말고 되돌릴 것. 여러 날 일정의 띠와 연차, 알림, 일지에 더한 글 */
  undo?: { views?: string[]; reminders?: string[]; carry?: CarryUndo; edit?: EditUndo }
}
/** AI 도구가 고친 기록 하나를 되돌릴 때 쓰는 값 */
export interface EditUndo {
  id: string
  before: EntryPatch
  after: EntryPatch
  /** 함께 옮긴 여러 날 띠의 앞의 값. 새로 만들었으면 비어 있다 */
  views: SavedView[]
  /** 고친 뒤의 띠. 그 뒤에 달라졌으면 되돌리지 않는다 */
  bands: SavedView[]
  /** 이번에 붙인 첨부 */
  files: string[]
}
