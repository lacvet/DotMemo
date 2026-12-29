/**
 * 도메인 타입. 예전 이름 S-Notion(C#) SQLite 스키마와 1:1로 대응한다.
 * 날짜: entryDate/dueDate = 'yyyy-MM-dd', 그 외 시각 = ISO 8601 문자열.
 */
import { type Msg, trLater } from './i18n'
export type { FileHit, FileKind, FilePiece, FilePlace, FileSearch, FileSearchMode, FileSearchState, FileSkipped, FileWait, FileWhy } from './file-search'

export type EntryStatus = 'Active' | 'Waiting' | 'Done' | 'Hold'
export type EntryPriority = 'Low' | 'Normal' | 'High' | 'Critical'
export type ProjectStatus = 'active' | 'hold' | 'done' | 'archive'

export const ENTRY_STATUSES: readonly EntryStatus[] = ['Active', 'Waiting', 'Done', 'Hold']
export const ENTRY_PRIORITIES: readonly EntryPriority[] = ['Low', 'Normal', 'High', 'Critical']
export const PROJECT_STATUSES: readonly ProjectStatus[] = ['active', 'hold', 'done', 'archive']

export const STATUS_LABEL: Record<EntryStatus, Msg> = {
  Active: trLater('진행'),
  Waiting: trLater('대기'),
  Done: trLater('완료'),
  Hold: trLater('보류')
}
export const PRIORITY_LABEL: Record<EntryPriority, Msg> = {
  Low: trLater('낮음'),
  Normal: trLater('보통'),
  High: trLater('높음'),
  Critical: trLater('긴급')
}
export const PROJECT_STATUS_LABEL: Record<ProjectStatus, Msg> = {
  active: trLater('진행'),
  hold: trLater('보류'),
  done: trLater('완료'),
  archive: trLater('보관')
}

export interface Tag {
  id: string
  /** 항상 소문자. '/'로 계층을 표현한다 (업무/개발) */
  name: string
  color: string
  createdAt: string
  /** listTags에서만 채워짐 */
  entryCount?: number
}

/** 목록용 경량 기록. 본문 전체 대신 preview만 포함한다. */
export interface EntrySummary {
  id: string
  title: string
  preview: string
  entryDate: string
  /** v5.4: 회의처럼 시간이 있는 기록. 'HH:mm'. endTime은 startTime이 있을 때만 있다 */
  startTime: string | null
  endTime: string | null
  projectId: string | null
  /** v5: 하위 페이지 부모 (Notion식 중첩). 구버전 앱은 무시한다. */
  parentId: string | null
  icon: string | null
  cover: string | null
  status: EntryStatus
  priority: EntryPriority
  isPinned: boolean
  isFavorite: boolean
  isArchived: boolean
  isLocked: boolean
  wordCount: number
  wordGoal: number | null
  sortOrder: number
  tags: Tag[]
  /** 체크리스트 진행률 */
  taskTotal: number
  taskDone: number
  /** 갤러리 뷰용. 본문의 첫 이미지 참조 원문 (attachments.resolve 대상) */
  firstImage: string | null
  hasAttachment: boolean
  createdAt: string
  updatedAt: string
  deletedAt: string | null
}

/** 나누어 받는 목록의 한 조각. more가 있으면 그것으로 다음 조각을 받는다 */
export interface Part<T> {
  items: T[]
  more: number | null
}

/** 빠른 전환이 쓰는 가벼운 목록 */
export type EntryTitle = Pick<EntrySummary, 'id' | 'title' | 'icon' | 'entryDate' | 'projectId' | 'isPinned' | 'isFavorite'>

export interface Entry extends EntrySummary {
  /** Markdown 원문. 편집하지 않은 부분은 절대 재작성하지 않는다. */
  content: string
}

export interface EntryCreate {
  id?: string
  title?: string
  content?: string
  entryDate?: string
  startTime?: string | null
  endTime?: string | null
  projectId?: string | null
  parentId?: string | null
  icon?: string | null
  cover?: string | null
  status?: EntryStatus
  priority?: EntryPriority
  isPinned?: boolean
  isFavorite?: boolean
  isArchived?: boolean
  wordGoal?: number | null
  tags?: string[]
}

/** 편집기가 본문을 저장한 결과. conflict는 읽은 뒤에 다른 곳에서 바뀐 것이고, gone은 기록이 없는 것이다 */
export type SaveResult = { state: 'saved'; entry: Entry } | { state: 'conflict'; content: string } | { state: 'gone' }
export interface EntryPatch {
  title?: string
  content?: string
  entryDate?: string
  startTime?: string | null
  endTime?: string | null
  projectId?: string | null
  parentId?: string | null
  icon?: string | null
  cover?: string | null
  status?: EntryStatus
  priority?: EntryPriority
  isPinned?: boolean
  isFavorite?: boolean
  isArchived?: boolean
  isLocked?: boolean
  wordGoal?: number | null
  sortOrder?: number
  tags?: string[]
}

export type EntrySortKey = 'entryDate' | 'updatedAt' | 'createdAt' | 'title' | 'priority' | 'wordCount' | 'manual'

export interface EntryFilter {
  projectId?: string | null
  /** true면 하위 프로젝트까지 포함 */
  includeSubprojects?: boolean
  /** true면 프로젝트 없는 기록만 */
  unassigned?: boolean
  parentId?: string | null
  tag?: string
  dateFrom?: string
  dateTo?: string
  status?: EntryStatus[]
  priority?: EntryPriority[]
  favorite?: boolean
  pinned?: boolean
  /** 기본 'exclude' */
  archived?: 'exclude' | 'only' | 'include'
  /** 기본 false: 휴지통 제외 */
  deleted?: boolean
  text?: string
  sort?: EntrySortKey
  ascending?: boolean
  limit?: number
  offset?: number
}

export interface Project {
  id: string
  name: string
  parentId: string | null
  color: string
  icon: string | null
  status: ProjectStatus
  isPinned: boolean
  sortOrder: number
  defaultTemplateId: string | null
  entryCount: number
  createdAt: string
  updatedAt: string
}
export type ProjectCreate = Partial<Omit<Project, 'entryCount' | 'createdAt' | 'updatedAt'>> & { name: string }
export type ProjectPatch = Partial<Omit<Project, 'id' | 'entryCount' | 'createdAt' | 'updatedAt'>>

export interface Attachment {
  id: string
  entryId: string
  fileName: string
  /** DB 원문 (구버전은 Windows 절대경로). 표시/열기에는 url·attachments.open을 쓴다. */
  filePath: string
  mimeType: string
  fileSize: number
  createdAt: string
  isImage: boolean
  /** 렌더러에서 바로 쓸 수 있는 snotion-file:// URL. 파일이 없으면 null */
  url: string | null
  /** 본문에 삽입할 참조 '<entryId>/<file>'. 공백·괄호가 있으면 ![이름](<ref>)처럼 꺾쇠로 감싼다 */
  ref: string
}
/** 바꾸려는 그림과 같은 그림이 따로 남아 있는 파일 */
export interface SameImage {
  fileName: string
  entryTitle: string
  /** 첨부 휴지통에 있다 */
  trashed: boolean
}
/** 글 파일의 앞부분. more: 뒤에 글이 더 있다 */
export interface FileText { text: string; more: boolean }
/** 주석을 달 그림 */
export interface ImageForEdit {
  bytes: Uint8Array<ArrayBuffer>
  /** 앞서 단 주석을 다시 고치는 자료. 없거나 깨졌으면 null이고, 합친 그림을 바탕으로 연다 */
  layers: Uint8Array<ArrayBuffer> | null
  /** 바꿔 저장할 때 돌려준다. 그사이 파일이 바뀌었으면 저장하지 않는다 */
  stamp: string
  fileName: string
  /** 다른 기록도 쓰는 파일이다 */
  shared: boolean
  /** 이 그림을 바꿔도 그대로 남는 것. 화살표만 달기 전의 그림, 지웠다가 다시 넣은 그림이 그렇다 */
  same: SameImage[]
}
/** 첨부 삭제를 되돌리는 데 필요한 것 */
export interface AttachmentUndo extends Pick<Attachment, 'id' | 'entryId' | 'fileName' | 'filePath' | 'mimeType' | 'fileSize' | 'createdAt'> {
  /** 첨부 폴더 안의 원래 자리. 파일이 없던 첨부는 null */
  file: string | null
  /** 옮겨 둔 자리. 다른 기록도 쓰는 파일은 옮기지 않으므로 null */
  stored: string | null
}
/** 지워서 옮겨 둔 첨부. 30일 뒤에 지워진다 */
export interface TrashedFile {
  /** 옮겨 둔 자리: 기록 ID/지운 때/파일 이름 */
  stored: string
  entryId: string
  entryTitle: string
  fileName: string
  fileSize: number
  deletedAt: string
  daysLeft: number
}

export interface Snapshot {
  id: string
  entryId: string
  content: string
  createdAt: string
}

export interface Template {
  id: string
  name: string
  content: string
  createdAt: string
  /** 'tpl-'로 시작하는 기본 제공 템플릿 */
  isBuiltin: boolean
}

export interface Reminder {
  id: string
  entryId: string | null
  entryTitle: string | null
  title: string
  remindAt: string
  isDone: boolean
  createdAt: string
}

export interface ScheduledTask {
  id: string
  entryId: string
  entryTitle: string
  projectId: string | null
  /** 기록의 프로젝트. 줄의 표시를 빼면 돌아갈 곳이다 */
  entryProjectId?: string | null
  text: string
  dueDate: string
  isDone: boolean
  createdAt: string
}
/** 본문의 할 일 한 줄. line은 읽을 때의 줄 번호(0부터)이며, 본문이 바뀌었으면 text로 다시 찾는다 */
export interface TaskRef {
  entryId: string
  line: number
  text: string
  dueDate: string | null
  /** 끝낸 할 일의 글이나 날짜를 고칠 때 true. 없으면 끝내지 않은 줄에서 찾는다 */
  done?: boolean
}
/** text를 주면 할 일 글을 바꾼다(날짜 제외). due가 null이면 날짜를 뗀다. doneOn은 끝낸 할 일의 끝낸 날 */
export interface TaskChange {
  done?: boolean
  doneOn?: string
  due?: string | null
  text?: string
}
/** 여러 할 일을 고치기 전후의 본문. 그 뒤에 고치지 않은 기록만 되돌린다 */
export type TaskUndo = { id: string; title: string; before: string; after: string }[]
/** 기록을 합치기 전으로 되돌리는 데 필요한 것 */
export interface MergeUndo {
  /** 남긴 기록 */
  id: string
  before: string
  after: string
  tags: string[]
  /** 휴지통으로 보낸 기록 */
  sources: string[]
  links: TaskUndo
  children: { id: string; parentId: string | null }[]
  reminders: { id: string; entryId: string }[]
  /** 남긴 기록에 더한 첨부 */
  attachments: string[]
  /** 남긴 기록에 더한 녹음 */
  voices?: string[]
}
/** 곧 시작하는 할 일이나 회의 */
export interface PlanAlert {
  /** scheduled_tasks나 entries의 id */
  id: string
  entryId: string
  title: string
  /** 할 일이 적힌 기록의 제목. 회의면 null */
  entryTitle: string | null
  /** 시작하는 때(ISO) */
  start: string
  /** 할 일이면 본문에서 그 줄을 찾을 글과 날짜 */
  task: { text: string; dueDate: string } | null
}
/** 본문에서 바로 읽은, 끝내지 않은 할 일 */
export interface OpenTask extends TaskRef {
  entryTitle: string
  projectId: string | null
  /** 기록의 프로젝트. 줄의 표시를 빼면 돌아갈 곳이다 */
  entryProjectId?: string | null
  entryDate: string
}
/** 끝낸 날을 적은 할 일 */
export interface FinishedTask extends OpenTask {
  doneOn: string
}
export interface CarryList {
  /** 오늘 일지. 아직 없으면 null */
  todayId: string | null
  tasks: OpenTask[]
  /** 오늘 기록에 날짜 없이 적은 할 일의 수. 남에게 맡긴 일은 빼고 센다 */
  undatedToday: number
}
/** 옮기기 전후의 본문. 그 뒤에 고치지 않은 기록만 되돌린다 */
export interface CarryUndo {
  todayId: string
  before: string
  after: string
  sources: { id: string; title: string; before: string; after: string; items: string[] }[]
}

/** 회의 등에서 정한 것 하나 */
/** 프로젝트의 이름과 자리. 표시를 되돌릴 때 견준다 */
export interface ProjectPlace { name: string; parentId: string | null; sortOrder: number }
/** 이름이 바뀌며 다시 적은 표시를 되돌리는 데 필요한 것 */
export interface MarkUndo {
  projects: { id: string; from: ProjectPlace; to: ProjectPlace }[]
  /** 기록마다 [다시 적은 줄, 전의 줄] */
  entries: { id: string; lines: [string, string][] }[]
}
export interface MarkChange {
  /** 표시를 다시 적은 기록의 수 */
  changed: number
  /** 새 이름으로 적을 수 없는 표시가 남은 기록의 수 */
  missed: number
  /** 프로젝트를 만들 때처럼 되돌릴 이름이 없으면 null */
  undo: MarkUndo | null
}
/** 이름을 정하는 창이 저장 전에 알리는 것 */
export interface NameCheck {
  /** 같은 자리에 같은 이름이 있다. 줄에 적을 `#`을 뺀 글 */
  samePlace: string | null
  /** 다른 자리의 같은 이름 때문에 다시 적을 표시 */
  other: { where: string; mark: string; full: string; entries: number } | null
}
/** 다른 기록에서 한 프로젝트의 표시를 따르는 자리 하나 */
export interface ProjectLine {
  entryId: string
  entryTitle: string
  entryDate: string
  /** 본문의 줄 번호(0부터)와, 그 줄로 갈 때 찾는 글 */
  line: number
  spot: string
  kind: 'head' | 'text' | 'task'
  text: string
  /** 들여 쓴 아랫줄과 표시한 제목 아래의 글 */
  rest: string[]
  /** 할 일이면 바로 끝낼 수 있게 함께 준다 */
  task?: TaskRef & { person: string | null }
}
export interface ProjectLines {
  rows: ProjectLine[]
  /** 이 프로젝트의 기록에서 센 끝낸 수에 더할 값: 다른 기록에서 끝낸 것에서, 남의 프로젝트로 적은 끝낸 것을 뺀다 */
  done: number
}
export interface Decision {
  entryId: string
  entryTitle: string
  entryDate: string
  projectId: string | null
  text: string
  /** 덧붙인 설명. 없으면 '' */
  detail: string
  /** 본문의 줄 번호(0부터) */
  line: number
}
export const REPORT_SECTIONS = ['status', 'done', 'decisions', 'open', 'next', 'issues', 'stats'] as const
export type ReportSection = (typeof REPORT_SECTIONS)[number]
export interface ReportOptions {
  /** 빼면 모두 넣는다 */
  sections?: ReportSection[]
  /** 넣을 프로젝트. null은 미분류. 빼면 모두 넣는다 */
  projects?: (string | null)[]
  /** 줄 끝에 출처를 [[제목]]으로 단다. 'id'면 제목 대신 기록의 id를 단다(AI의 요약에 근거를 이을 때) */
  links?: boolean | 'id'
  /** 주간 보고서의 제목에 적을 주차. 달력에 주차를 보일 때만 넣는다 */
  week?: number
  /** 실적에 일지에 적은 글을 넣는다 */
  journal?: boolean
  /** 제목을 붙인 다른 기록에 적은 글도 넣는다 */
  notes?: boolean
  /** 다른 기록의 글을 결론이나 첫 문단만 넣는다 */
  brief?: boolean
  /** 글과 함께 그림, 표, 코드도 넣는다. false일 때만 뺀다 */
  figures?: boolean
  /** AI로 보낼 글이다. 보내지 않기로 한 태그가 붙은 기록을 뺀다 */
  forAi?: boolean
}

// ── 분기, 반기, 연간 정리(review.ts) ──
export type ReviewPart = 'done' | 'decisions' | 'meetings'
/** 이름이 같은 일을 묶은 한 줄 */
export interface ReviewLine {
  /** 이름을 맞춰 보는 글자. 꼽은 것을 찾을 때 쓴다 */
  key: string
  text: string
  /** 한 날. 이른 날부터 */
  dates: string[]
  /** 가장 나중에 한 것이 적힌 기록 */
  entryId: string
}
export interface ReviewProject { id: string | null; name: string; color: string; done: ReviewLine[]; decisions: ReviewLine[]; meetings: ReviewLine[] }
export interface Review { from: string; to: string; projects: ReviewProject[] }

/** 여러 기록에서 바꾸기. 찾을 말은 글자 그대로 찾는다 */
export interface ReplaceQuery {
  find: string
  replace: string
  matchCase: boolean
  wholeWord: boolean
  /** 제목도 바꾼다 */
  titles: boolean
  /** null이면 모든 기록 */
  projectId: string | null
}
/** 문맥 한 조각. hit이면 바뀔 글자 */
export interface ReplacePart {
  text: string
  hit?: boolean
}
export interface ReplaceEntry {
  id: string
  title: string
  icon: string | null
  entryDate: string
  projectName: string | null
  isArchived: boolean
  titleParts: ReplacePart[] | null
  lines: ReplacePart[][]
}
export interface ReplacePreview {
  /** 바뀔 모든 기록과 바뀔 곳의 수. 최근 기록부터 */
  counts: [id: string, places: number][]
  /** counts의 앞부분. 문맥이 들어 있다 */
  entries: ReplaceEntry[]
  places: number
  /** 찾았지만 빼는 기록 수 */
  locked: number
  trashed: number
  /** 주소, 블록 id, 기록 링크라서 그대로 두는 곳의 수 */
  kept: number
  /** 바꾸면 제목이 비어서 제목을 그대로 두는 기록 수 */
  blank: number
}
/** 바꾸기 전 본문은 버전에 있다. after는 바꾼 뒤 본문의 해시 */
export interface ReplaceUndo {
  linked: boolean
  items: { id: string; from: string; to: string; snapshotId: string | null; after: string }[]
  /** 글이 바뀌어 id가 달라진 문단. 링크가 있던 것만 */
  blocks?: [from: string, to: string][]
}
export interface ReplaceResult {
  entries: number
  places: number
  /** 새 제목이나 달라진 문단에 맞춰 링크를 고친 기록 수 */
  links: number
  /** 가리키던 문단이 없어져 고치지 못한 문단 링크 수 */
  broken: number
  /** 골랐지만 그사이 바뀌어 건너뛴 기록 수 */
  skipped: number
  undo: ReplaceUndo
}

export type RecurType = 'daily' | 'weekly' | 'monthly'
export interface RecurringTemplate {
  id: string
  templateId: string
  templateName: string
  projectId: string | null
  recurType: RecurType
  /** weekly: '1,3,5' (0=일) · monthly: '1,15' */
  recurDays: string | null
  isEnabled: boolean
  lastRunAt: string | null
  createdAt: string
}

export interface SmartFolder {
  id: string
  name: string
  filterProject: string | null
  filterTags: string | null
  filterDateFrom: string | null
  filterDateTo: string | null
  filterKeyword: string | null
  filterStatus: string | null
  filterPriority: string | null
  sortOrder: number
  createdAt: string
}

export interface SearchQuery {
  /** 연산자 포함 원문. project: tag: title: body: after: before: due: updated-after: updated-before: status: priority: is:favorite is:archived is:all has:attachment */
  text: string
  projectId?: string
  tag?: string
  after?: string
  before?: string
  status?: EntryStatus
  priority?: EntryPriority
  favoriteOnly?: boolean
  hasAttachment?: boolean
  textMode?: 'all' | 'title' | 'content'
  archiveMode?: 'active' | 'archived' | 'all'
  limit?: number
  /** 첨부 찾기에서만: 녹음의 받아쓴 글에서 비슷하게 적힌 말을 찾는다 */
  near?: boolean
}

export interface SearchHit {
  entryId: string
  title: string
  icon: string | null
  /** 일반 텍스트. 강조는 terms로 렌더러가 처리한다 (HTML 아님) */
  snippet: string
  /** 본문에 적힌 대로의 검색어 */
  terms: string[]
  /** 제목에 적힌 대로의 검색어 */
  titleTerms: string[]
  /** 띄어쓰기만 다른 기록 */
  spaced: boolean
  entryDate: string
  projectId: string | null
  projectName: string | null
  status: EntryStatus
  priority: EntryPriority
  isFavorite: boolean
  isArchived: boolean
  hasAttachment: boolean
  score: number
}

export interface LinkItem {
  entryId: string
  title: string
  icon: string | null
  entryDate: string
  context: string
}
export interface EntryLinks {
  backlinks: LinkItem[]
  outgoing: LinkItem[]
  /** 대상 기록이 없는 [[제목]] */
  unresolved: string[]
  unlinkedMentions: LinkItem[]
}
export interface RelatedEntry {
  entryId: string
  title: string
  icon: string | null
  score: number
}
export interface GraphData {
  nodes: { id: string; title: string; icon: string | null; projectId: string | null; degree: number }[]
  edges: { source: string; target: string }[]
}

export interface BlockRef {
  blockId: string
  entryId: string
  entryTitle: string
  content: string
  lineStart: number
}

export interface CalendarDay {
  date: string
  entryCount: number
  /** 최대 5개 */
  titles: { id: string; title: string; icon: string | null; projectId: string | null }[]
  /** 미완료 예정 작업 수 */
  taskCount: number
  reminderCount: number
}

export interface StatsOverview {
  totalEntries: number
  totalWords: number
  totalProjects: number
  totalTags: number
  totalAttachments: number
  attachmentBytes: number
  /** 그 가운데 회의 녹음 */
  voiceBytes: number
  currentStreak: number
  longestStreak: number
  /** 최근 371일(53주) */
  daily: { date: string; entries: number; words: number }[]
  byProject: { projectId: string | null; name: string; color: string; entries: number; words: number }[]
  byTag: { name: string; color: string; entries: number }[]
  byStatus: { status: EntryStatus; entries: number }[]
  /** 0=일 ~ 6=토 */
  byWeekday: number[]
  byMonth: { month: string; entries: number; words: number }[]
}

/** v5 신규: 사용자 정의 속성 (Notion 데이터베이스 속성) */
export type PropertyType = 'text' | 'number' | 'select' | 'multiSelect' | 'date' | 'checkbox' | 'url'
export interface PropertyOption {
  id: string
  label: string
  color: string
}
export interface PropertyDef {
  id: string
  /** null이면 전체 공통, 아니면 해당 프로젝트 전용 */
  projectId: string | null
  name: string
  type: PropertyType
  options: PropertyOption[]
  sortOrder: number
}
/** 속성 삭제를 되돌리는 데 필요한 것. row는 표의 한 줄 그대로다 */
export interface PropertyUndo { row: Record<string, unknown>; values: { entryId: string; value: string }[] }
/** 프로젝트 삭제를 되돌리는 데 필요한 것 */
/** 제목을 바꾸면서 고친 링크를 되돌릴 때 쓴다 */
export interface RenameUndo {
  from: string
  to: string
  /** 새 제목을 가리키는 링크가 있는 줄의 지금 글과 바꾸기 전 글. 전부터 새 제목을 적어 둔 줄은 둘이 같다 */
  entries: { id: string; lines: [now: string, before: string][] }[]
}
export interface RenamedLinks {
  /** 링크를 고친 기록 수 */
  changed: number
  /** 새 제목을 링크로 적을 수 없어 옛 제목으로 남긴 기록 수와 그 이유 */
  kept: number
  why: string | null
  undo: RenameUndo
}
export interface ProjectUndo {
  row: Record<string, unknown>
  /** 상위로 옮긴 하위 프로젝트 */
  children: string[]
  /** 미분류로 옮긴 기록. before와 after는 수정한 때 */
  entries: { id: string; before: string; after: string }[]
  properties: PropertyUndo[]
  recurring: string[]
}
export type PropertyValue = string | number | boolean | string[] | null
export type PropertyValues = Record<string, PropertyValue>

/** v5 신규: 저장된 뷰 (Notion 데이터베이스 뷰) */
export type ViewType = 'list' | 'table' | 'board' | 'calendar' | 'gallery' | 'timeline'
export interface SavedView {
  id: string
  /** 'all' | 'project:<id>' | 'tag:<name>' | 'smart:<id>' */
  scope: string
  name: string
  type: ViewType
  config: ViewConfig
  sortOrder: number
}
/** 표 아래 계산 */
export type SummaryKind = 'count' | 'filled' | 'empty' | 'sum' | 'avg' | 'min' | 'max' | 'earliest' | 'latest' | 'checked'
export interface ViewConfig {
  filter?: EntryFilter
  sort?: EntrySortKey
  ascending?: boolean
  /** status | priority | project | tag | prop:<id> */
  groupBy?: string
  visibleProps?: string[]
  columnWidths?: Record<string, number>
  /** 속성 키 → 표 아래 계산 */
  summaries?: Record<string, SummaryKind>
  /** ORDER_VIEW: 끌어서 정한 할 일 순서 [기록 id, 할 일 이름, 자리]. 최근에 정한 것이 앞이다 */
  order?: [entryId: string, name: string, pos: number][]
  /** REPORT_VIEW: 보고서에서 뺀 것 */
  report?: ReportPick
  /** OFF_SCOPE(shared/workdays.ts): 회사가 쉬는 날 하나, 또는 회사가 일하는 공휴일 하나 */
  dayOff?: DayOffRow
  /** LEAVE_SCOPE(shared/leave.ts): 연차를 쓴 날 하나, 한 해에 받은 개수, 또는 기준일 */
  leave?: LeaveRow
  /** SPAN_SCOPE(shared/span.ts): 여러 날 이어지는 일정 하나. 이름은 name에 둔다 */
  span?: SpanRow
  /** PICK_SCOPE(shared/review.ts): 정리에서 꼽은 것 하나. 연도|프로젝트|종류|이름 */
  pick?: string
}
export interface SpanRow {
  from?: string
  /** 마지막 날. 이 날까지 든다 */
  to?: string
  color?: string
  memo?: string
}
export interface LeaveRow {
  date?: string
  kind?: string
  memo?: string
  year?: number
  given?: number
  start?: string
}
/** 이름은 행의 name에 적는다. work가 true면 name은 일하는 공휴일의 이름이고 날짜는 없다 */
export interface DayOffRow {
  from?: string
  to?: string
  yearly?: boolean
  work?: boolean
}
/** 뺀 것만 적는다. 나중에 생긴 프로젝트와 항목은 저절로 들어간다 */
export interface ReportPick {
  weekly: string[]
  monthly: string[]
  projects: string[]
  links: boolean
  /** 일지에 적은 글을 주간 보고서에 넣을지. 남에게 내는 글이라 직접 켠 때(true)만 넣는다. false면 넣지 않기로 한 것이라 묻지도 않는다. 5.11까지는 이 값을 모르고 그대로 둔다 */
  journal?: boolean
  /** 일지가 아닌 기록에 적은 글도 넣을지. 직접 켠 때만 넣는다. 1.6.0까지는 이 값을 모르고 그대로 둔다 */
  notes?: boolean
  /** 다른 기록의 글을 줄여 넣을지, 그림·표·코드를 뺄지(false). 1.7.0까지는 이 값들을 모르고 그대로 둔다 */
  brief?: boolean
  figures?: boolean
  /** 월간 보고서에 넣을 글. 주간과 따로 고른다. 한 달은 길어 줄여 넣는 것이 처음 값이다 */
  month?: { journal?: boolean; notes?: boolean; brief?: boolean }
  /** 분기, 반기, 연간 정리. 뺀 것과 프로젝트마다 보일 줄(0은 모두). 5.20까지는 이 값을 모르고 그대로 둔다 */
  review?: { off: string[]; lines: number; blank: boolean }
}
/**
 * 두 컴퓨터에서 맞추려고 saved_views에 두는 행. 맞추기는 5.1부터 이 표를 다루고, 저장한 보기 목록은 scope로만 찾아 이 행이 보이지 않는다.
 * 사용자가 처음 바꿀 때 만든다. 미리 만들면 나중에 업데이트한 컴퓨터의 옛 값이 이긴다.
 */
export const ORDER_VIEW = { id: 'v5-task-order', scope: 'task-order', name: '할 일 순서', type: 'list' } as const
export const REPORT_VIEW = { id: 'v5-report', scope: 'report', name: '보고서', type: 'list' } as const

export interface Draft {
  entryId: string
  title: string
  content: string
  savedAt: string
  entryTitle: string | null
}

export interface BackupInfo {
  path: string
  fileName: string
  size: number
  createdAt: string
  kind: 'manual' | 'auto' | 'safety' | 'migration'
  /** 'v5' = DB 전체 포함, 'legacy' = 구버전 Markdown ZIP */
  format: 'v5' | 'legacy' | 'db'
  /** 파일이 깨졌거나 조각이 모자라 읽을 수 없다 */
  broken?: boolean
  /** 암호가 걸려 있다 */
  sealed?: boolean
  /** 같은 폴더를 쓰는 다른 컴퓨터의 자동 백업이면 그 이름 */
  computer?: string
  /** 두 번째 위치에만 있다 */
  second?: boolean
  /** 두 번째 위치에 있는 같은 백업의 경로 */
  copy?: string
  /** 방금 만든 백업에 읽지 못해 넣지 못한 동영상 프로젝트의 수 */
  missedVideos?: number
}
/** content는 제목과 본문, properties는 직접 만든 속성의 값 */
export type BackupDiff = 'content' | 'tags' | 'project' | 'status' | 'priority' | 'icon' | 'properties'
/** 백업에 든 기록과 지금 있는 기록을 견준 결과 */
export interface BackupEntry {
  id: string
  title: string
  date: string
  project: string | null
  state: 'missing' | 'trashed' | 'changed' | 'same'
  /** 되살리면 지금과 달라지는 것. changed일 때만 있다 */
  differs?: BackupDiff[]
  /** 백업할 때 휴지통에 있었다 */
  trashed: boolean
}
export interface RestoredEntries {
  /** 새로 만든 기록 */
  ids: string[]
  /** 파일이 없어 되살리지 못한 첨부 */
  lostFiles: number
  /** 속성이 없어져 되살리지 못한 값 */
  lostValues: number
}
export interface BackupStatus {
  /** 마지막으로 만든 백업 */
  lastAt: string | null
  lastKind: BackupInfo['kind'] | null
  dir: string | null
  /** 정한 자동 백업 폴더를 쓸 수 없어 데이터 폴더에 저장했다 */
  fallback: boolean
  failedAt: string | null
  reason: string | null
  /** 알려야 하는 상태. damaged = 데이터베이스 손상, failing = 백업이 이어서 실패, second = 두 번째 위치에 사흘 넘게 저장하지 못함, videos = 읽지 못해 백업에 넣지 못한 동영상 프로젝트가 사흘 넘게 있음 */
  warning: 'damaged' | 'failing' | 'second' | 'videos' | null
  /** 저절로 만든 마지막 백업에 넣지 못한 동영상 프로젝트의 수 */
  missedVideos: number
  /** 자동 백업이 꺼져 있어 첨부가 백업되지 않는다 */
  attachmentsUnsaved: boolean
  /** 두 번째 위치. at = 마지막으로 저장한 시각, reason = 지금 저장하지 못하는 이유 */
  second: { dir: string; at: string | null; reason: string | null } | null
}
/** 복원하기 전에 견줘 볼 기록 수. 휴지통도 센다 */
export interface BackupPreview {
  now: { entries: number; attachments: number }
  /** merges: 구버전 ZIP이라 전체를 바꾸지 않고 없는 기록만 추가한다 */
  backup: { entries: number; attachments: number; includesAttachments: boolean; merges: boolean; videos?: number }
}

export interface ImportReport {
  entries: number
  projects: number
  tags: number
  attachments: number
  templates: number
  skipped: number
  warnings: string[]
}

/** shown: 열지 않고 폴더에서 보였다. elsewhere: 다른 운영체제의 경로이거나 읽을 수 없는 주소. slow: 정한 시간 안에 답이 없다 */
export type FileLinkResult = { status: 'opened' | 'shown' | 'elsewhere' | 'missing' | 'slow' } | { status: 'ask'; server: string }

/** 컴퓨터의 문서 파일을 연 결과 */
export type { EditUndo, OpenedFile } from './opened-file'

export type LegacySourceKind = 'data-folder' | 'backup-zip' | 'database-file'
export interface LegacySource {
  kind: LegacySourceKind
  path: string
  entries: number
  projects: number
  tags: number
  attachments: number
  /** 잠금 비밀번호(encryption.dat) 존재 여부 */
  hasLock: boolean
  lastUpdatedAt: string | null
}

export type ExportFormat = 'md' | 'html' | 'pdf' | 'docx' | 'txt' | 'png'
export interface ExportRequest {
  entryIds: string[]
  format: ExportFormat
  /** 여러 건일 때 하나로 합칠지 */
  merge?: boolean
  includeFrontMatter?: boolean
  includeAttachments?: boolean
  /** 회의 녹음도 함께 담을지. 대화가 든 파일이라 따로 고른다 */
  includeVoices?: boolean
  /** 프로젝트 폴더 구조로 저장 */
  folderByProject?: boolean
  styleId?: string
  /** 가려서 내보낼 개인정보의 종류. 원본 기록은 바꾸지 않는다 */
  mask?: import('./privacy-kinds').PrivacyKind[]
  /** 이 앱에서 열 수 있는 모양으로 담는다. 있으면 형식과 나머지 고르기는 쓰지 않는다 */
  app?: import('./notes-out').OutApp
}

export interface AppInfo {
  version: string
  platform: 'darwin' | 'win32' | 'linux'
  dataDir: string
  defaultDataDir: string
  isCustomDataDir: boolean
  dbPath: string
  dbSize: number
  isPackaged: boolean
  userName: string
}

/** 설정의 '상태 확인'. 제목·이름·경로를 넣지 않는다 */
export interface AppStatus {
  version: string
  install: 'installed' | 'portable' | 'zip' | 'mac' | 'dev'
  os: string
  /** Apple 칩에서 Intel용 앱을 변환해 실행하고 있다 */
  translated: boolean
  /** 앱을 켠 때부터 첫 화면이 그려질 때까지 */
  startupMs: number | null
  /** 다른 앱에서도 듣는 단축키. keys가 비었으면 껐거나 등록하지 못했다 */
  shortcuts: { setting: string; name: string; keys: string; error: string | null }[]
  /** 이번 실행에서 마지막으로 띄운 알림. sent: 운영체제가 아직 답하지 않았다 */
  notification: { at: string; state: 'sent' | 'shown' | 'failed' } | null
  /** 윈도우 알림에 필요한 시작 메뉴 바로가기. none: 앱이 만들 필요가 없다 */
  startMenu: 'none' | 'missing' | 'made'
  /** 최근 오류. 최근 것부터 */
  errors: { at: string; where: string; kind: string; places: string[] }[]
}

export type LockState = { enabled: boolean; unlocked: boolean }

export interface Progress {
  task: string
  percent: number
  message: string
}

/** 첨부의 충돌 사본이면 id는 그 첨부가 붙은 기록이고 title은 파일 이름이다 */
export interface SyncConflict { id: string; title: string }
/** 새로 이은 결과. kept는 양쪽 내용이 달라 나중에 고친 쪽을 쓴 기록 수, list는 그 가운데 화면에 보일 것 */
export interface SyncJoined { entries: number; kept: number; list: SyncConflict[] }
export interface SyncState {
  /** paused: 데이터가 바뀌어 다시 이어야 한다 */
  status: 'off' | 'ok' | 'syncing' | 'error' | 'paused'
  folder: string | null
  lastAt: string | null
  /** error·paused일 때의 이유 */
  message: string | null
  /** 같은 폴더를 쓰는 다른 컴퓨터 */
  peers: SyncPeer[]
  /** 아직 올리지 못한 변경 수 */
  pending: number
  /** 오래 맞추지 못해 알려야 한다. lastAt은 마지막으로 맞춘 때이고, 모르면 null */
  stalled: { message: string; lastAt: string | null } | null
  /** 다른 컴퓨터의 파일이 아직 다 도착하지 않았다 */
  waiting: boolean
  /** 보내거나 받지 않고 미룬 첨부가 있으면 그 이유. 다른 프로그램이 열어 두었거나, 형식이 달라졌거나, 너무 자주 바뀌었거나, 충돌 사본이 많거나, 상대가 예전 버전이다 */
  held: string | null
  /** 이번에 앱을 켠 뒤 만든 충돌 사본 */
  conflicts: SyncConflict[]
  /** 이번에 앱을 켠 뒤 새로 이었으면 그 결과 */
  joined: SyncJoined | null
  /** 꺼져 있을 때, 다시 켜면 이어서 맞출 수 있는 폴더 */
  resume: string | null
}
export interface SyncPeer {
  device: string
  /** 처음 맞추기를 끝내지 않아 아직 모르면 비어 있다 */
  name: string
  platform: string
  /** 마지막으로 변경을 올린 시각 */
  at: string
}
/** 컴퓨터를 빼려면 버려야 하는 것. 그 컴퓨터가 올리다 말아 폴더에 끝내 오지 않는다 */
export interface SyncLoss {
  /** 파일이 오지 않은 첨부의 이름과 기록 */
  files: string[]
  /** 저장된 자리가 올바르지 않아 그 컴퓨터가 돌아와도 받지 못하는 첨부의 이름과 기록 */
  stuck: string[]
  /** 오지 않았거나 읽지 못하는 변경 묶음의 수. 무엇이 들어 있는지는 알 수 없다 */
  batches: number
  /** 묶음의 번호가 비어 있어, 몇 개인지 모르지만 더 있었을 수 있다 */
  more: boolean
  /** 사용자가 확인한 것과 지금 버릴 것을 견주는 값 */
  keys: string[]
}
export interface SyncRemoval {
  state: SyncState
  /** 있으면 아직 빼지 않았다. 사용자가 확인하면 그 keys를 넘겨 다시 부른다 */
  loss: SyncLoss | null
  /** 뺐지만 그 컴퓨터가 올리다 멈춘 뒤여서, 그 컴퓨터에만 남은 것이 있을 수 있다 */
  stopped: boolean
}
export interface SyncPlan {
  folder: string
  /** 이미 다른 컴퓨터와 맞추던 폴더인지 */
  exists: boolean
  peers: { name: string; at: string }[]
  /** 동기화·네트워크 폴더면 서비스 이름 */
  service: string | null
  /** 끄기 전에 맞추던 폴더라 바뀐 것부터 이어서 맞출 수 있는지 */
  resume: boolean
}
