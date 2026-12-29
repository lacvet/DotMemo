/** '도구' 화면이 부르는 것. 도구의 카드는 등록 표에서 만들고, 여기에는 최근 작업만 있다 */
export interface WorkItem {
  /** '<도구>:<key>' */
  id: string
  tool: string
  title: string
  note: string | null
  /** 파일로 저장한 자리. 없으면 도구가 이어서 여는 것이다 */
  path: string | null
  /** 가리키던 파일이 옮겨졌거나 지워졌다 */
  lost: boolean
  at: string
  /** 기록에 붙인 그림이면 그 기록. 그림을 지웠거나 기록이 휴지통에 있으면 lost이고 제목이 비어 있다 */
  entry: { id: string; title: string } | null
  /** 작은 그림을 뽑는 파일을 마지막으로 바꾼 때. 바뀌면 그림을 새로 읽는다. 가린 그림이 옛 모습으로 남지 않게 한다 */
  version: number
}
export interface WorksApi {
  list(): Promise<WorkItem[]>
  /** 작은 그림. data: 주소. 뽑을 수 없으면 null */
  picture(id: string): Promise<string | null>
  /** 이어서 연다. 기록에 붙인 그림은 그림 편집으로, 파일이면 받는 도구로, 받는 도구가 없으면 운영체제의 기본 앱으로 연다. job: 파일을 열고 바로 할 일 */
  open(id: string, job?: string): Promise<void>
  /** 이 도구로 열 파일을 고르게 한다. 고르지 않으면 false */
  pick(tool: string, job?: string): Promise<boolean>
  /** 폴더에서 보기 */
  reveal(id: string): Promise<void>
  /** 목록에서만 뺀다. 파일은 그대로 있다 */
  forget(id: string): Promise<void>
  /** 이 도구가 파일을 저장하는 자리 */
  dirs(): Promise<Record<string, string>>
  /** 이 도구가 파일을 저장하는 폴더를 연다. 아직 저장한 적이 없으면 만든다 */
  openDir(tool: string): Promise<void>
}
export const WORKS_API: { [M in keyof WorksApi]: true } = { list: true, picture: true, open: true, pick: true, reveal: true, forget: true, dirs: true, openDir: true }
