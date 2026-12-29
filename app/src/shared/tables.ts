/** Excel과 CSV의 표를 기록으로 가져오는 일의 타입과 한도. 화면과 주 프로세스가 함께 쓴다 */
import type { EntryCreate, PropertyOption, PropertyType, PropertyValue } from './types'

/** 한 번에 만드는 기록 */
export const TABLE_ROWS = 2000
/** 값이 있는 열 */
export const TABLE_COLS = 100
/** 열 이름 줄은 이 줄 안에서 고른다 */
export const HEAD_ROWS = 20
export const TABLE_EXTS = ['xlsx', 'xlsm', 'csv', 'tsv'] as const

/** encrypted: 암호를 걸었거나 예전 형식(.xls). unreadable: 깨졌거나 잠긴 파일 */
export type TableProblem = 'missing' | 'encrypted' | 'unreadable' | 'big'
export interface TableSheet { name: string; hidden: boolean }
/** cells는 TableFile.cols와 같은 차례다 */
export interface TableRow { r: number; hidden: boolean; cells: string[] }
export interface TableFile {
  name: string
  sheets: TableSheet[]
  /** 읽은 시트 */
  at: number
  /** 글이 든 줄. 열 이름을 고를 줄과 가져올 줄까지만 담는다 */
  rows: TableRow[]
  /** 글이 든 줄의 수. rows에 담지 않은 것도 센다 */
  total: number
  /** 글이 든 열의 번호. A가 1이다 */
  cols: number[]
  /** 숨긴 열의 번호 */
  hiddenCols: number[]
  /** 합친 칸. 'A2:A5' */
  merges: string[]
  /** 저장된 값이 없는 수식 칸 */
  noValue: number
  /** 담지 않은 줄이 있다 */
  more: boolean
}

export interface TableCreate {
  /** 결과 화면에 적는 파일 이름. 기록에는 적지 않는다 */
  file: string
  project: { id: string | null } | { name: string }
  /** 새 속성. key는 rows와 columns가 가리키는 이름이다 */
  defs: { key: string; name: string; type: PropertyType; options: PropertyOption[] }[]
  /** 있는 속성에 더할 선택지 */
  options: { defId: string; add: PropertyOption[] }[]
  /** 새 프로젝트의 표에 보일 열의 차례: 'status' | 'priority' | 'tags' | 'entryDate' | 새 속성의 key | 있는 속성의 id */
  columns: string[]
  /** 표 하나로: rows는 하나이고 표 보기를 만들지 않는다. attach면 마지막에 읽은 파일을 그 기록에 첨부한다 */
  whole?: { attach: boolean }
  /** 파일의 위 줄부터. 표에도 이 차례로 보인다 */
  rows: { data: Pick<EntryCreate, 'title' | 'content' | 'entryDate' | 'status' | 'priority' | 'tags'>; props: { key: string; value: PropertyValue }[] }[]
}
export interface TableMade { undo: string; entries: number; projectId: string | null; file: string }
export interface TableUndone {
  /** 휴지통으로 옮긴 기록 */
  entries: number
  /** 가져온 뒤에 고쳐 남긴 기록 */
  edited: number
  /** 다른 것이 쓰거나 고쳐서 남긴 속성, 선택지, 프로젝트의 이름 */
  kept: string[]
  /** 새 속성을 지웠다. 그 값은 휴지통의 기록을 되살려도 돌아오지 않는다 */
  cleared: boolean
}
