/** 다른 앱의 자료 가져오기의 계약 */
import type { ImportReport } from './types'

export type NoteApp = 'obsidian' | 'notion' | 'logseq' | 'joplin' | 'evernote' | 'markdown'
export interface NotesFound {
  app: NoteApp
  /** 기록이 될 글의 수 */
  notes: number
  /** 폴더나 수첩의 이름. 프로젝트로 만들 수 있다 */
  folders: string[]
}
export interface NotesReport extends ImportReport {
  /** 새로 만든 기록. 한꺼번에 휴지통으로 보낼 때 쓴다 */
  ids: string[]
  stopped: boolean
}
export interface NotesInApi {
  /** 고른 폴더나 파일이 어느 앱의 것인지 보고 센다. 아무것도 바꾸지 않는다. 가져올 글이 없으면 null */
  inspect(paths: string[]): Promise<NotesFound | null>
  /** project: 프로젝트 id. null이면 미분류, 'folders'면 폴더의 이름으로 찾거나 만든다 */
  run(paths: string[], project: string | null): Promise<NotesReport>
  /** 지금 글까지만 가져오고 멈춘다 */
  cancel(): Promise<void>
}
