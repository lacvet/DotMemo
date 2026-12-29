/** 회사 Word 양식 채우기: 화면과 주 프로세스가 함께 쓰는 모양 */

/** 목록 빈칸 `{{할 일.내용}}`의 점 뒤 */
export type ListField = 'no' | 'text' | 'person' | 'time' | 'due' | 'done'
export interface FormBlank {
  /** 양식에 처음 나온 모양 그대로. 값은 이 이름으로 보낸다 */
  name: string
  count: number
  /** 목록 빈칸의 점 앞(머리글)과 점 뒤 */
  list?: string
  field?: ListField
  /** 모든 자리가 글만 받는다. 표와 그림은 들어가지 않는다 */
  plain: boolean
}
export interface FormInfo { path: string; name: string; modified: number; blanks: FormBlank[] }
/** 열지 않는 양식 */
export type FormProblem = 'missing' | 'macro' | 'encrypted' | 'unreadable' | 'signed' | 'big'
export type FormValue = { text: string } | { markdown: string }
export type FormRow = Partial<Record<ListField, string>>
export interface FormFill {
  path: string
  values: Record<string, FormValue>
  /** 머리글 이름 → 목록의 줄 */
  lists: Record<string, FormRow[]>
  /** 본문의 그림을 찾을 기록. 보고서이면 없다 */
  entryId?: string
  fileName: string
}
/** same: 양식 파일 자리에는 저장하지 않는다. busy: 다른 프로그램이 그 파일을 열고 있다 */
export type FormSaved = { path: string } | { problem: FormProblem | 'same' | 'busy' }
export type SampleKind = 'meeting' | 'weekly'
/** 사용자가 빈칸에 정한 것: 머리글 아래의 글, 다른 이름의 값, 직접 적은 글 */
export type FormPick = { head: string } | { name: string } | { text: string }
