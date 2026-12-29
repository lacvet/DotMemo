/** 도구가 만든 것을 기록에 붙이는 자리 */
import type { Attachment } from '../types'

export interface Place {
  id: string
  title: string
}
/** here: 본문의 '/' 메뉴에서 시작한 그 자리 */
export type AttachTo = { type: 'here' } | { type: 'journal' } | { type: 'entry'; id: string } | { type: 'task'; text: string }
/** 본문의 '/' 메뉴에 돌려줄 것. 큰 파일은 첨부하지 않고 원본의 자리를 링크로 넣는다 */
export type Inserted = Attachment | { link: string }
