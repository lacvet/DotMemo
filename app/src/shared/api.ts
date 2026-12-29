/**
 * 메인 ↔ 렌더러 IPC 계약. 이 파일이 유일한 기준이다.
 * - 렌더러: `window.snotion.<namespace>.<method>()` (항상 Promise)
 * - 메인:   `registerApi({ namespace: { method } })` 로 구현 (src/main/ipc.ts)
 * - 메서드를 추가하면 API_SHAPE에도 이름을 추가해야 타입체크를 통과한다.
 */
import type { AgentGuideApi } from './agent-guide'
import { GOOGLE_API, type GoogleApi } from './google'
import type { AiApi, AiText } from './ai'
import type { AiTalkApi } from './ai-talk'
import type { NotesInApi } from './notes-in'
import type { Hearing } from './tools/speech'
import type { Place } from './places'
import type { Lang } from './i18n/langs'
import type { TableCreate, TableFile, TableMade, TableProblem, TableUndone } from './tables'
import type { CompanyApi } from './company'
import type { LicensesApi } from './licenses'
import type { PrivacyReport } from './privacy'
import type { FormFill, FormInfo, FormProblem, FormSaved, SampleKind } from './form/types'
import type { SheetOut } from './office/sheet'
import { apiShapeOf, TOOLS, type ToolApis } from './tools/registry'
import { WORKS_API, type WorksApi } from './tools/works'
import type { VoiceKept, VoiceLive, VoicePlaced, VoicePulse, VoiceSaving } from './tools/voice'
import type * as T from './types'

export interface SNotionApi extends ToolApis {
  app: {
    info(): Promise<T.AppInfo>
    status(): Promise<T.AppStatus>
    /** 시험 알림을 띄운다. 결과는 status()로 본다 */
    testNotification(): Promise<void>
    /** 무설치·zip으로 쓰는 윈도우에서 알림에 필요한 시작 메뉴 바로가기를 만든다 */
    makeStartMenu(): Promise<void>
    openLogs(): Promise<void>
    /** 움직이는 설명서를 따로 여는 창으로 본다 */
    openMovingGuide(): Promise<void>
    /** 움직이는 설명서를 파일 하나로 저장한다. 저장한 경로를 돌려주고, 취소하면 null */
    saveMovingGuide(): Promise<string | null>
    openExternal(url: string): Promise<void>
    /** 본문의 파일 링크를 연다. 처음 여는 서버면 'ask'를 돌려주고, 사용자가 허락하면 allow에 그 서버를 넣어 다시 부른다 */
    openFileLink(ref: string, opts?: { reveal?: boolean; allow?: string }): Promise<T.FileLinkResult>
    showInFolder(path: string): Promise<void>
    relaunch(): Promise<void>
    quit(): Promise<void>
    /** 데이터 폴더 변경 (복사 후 재시작 필요) */
    pickDirectory(title?: string): Promise<string | null>
    /** 탐색기나 Finder에서 DotMemo로 연 문서 파일. 한 번 받아 가면 비운다 */
    takeOpenedFiles(): Promise<string[]>
    pickFile(opts?: { title?: string; extensions?: string[]; multiple?: boolean }): Promise<string[]>
    changeDataDir(path: string): Promise<void>
    resetDataDir(): Promise<void>
  }
  window: {
    minimize(): Promise<void>
    toggleMaximize(): Promise<void>
    close(): Promise<void>
    setFullScreen(on: boolean): Promise<void>
    openEntry(entryId: string): Promise<void>
    openQuickCapture(): Promise<void>
    closeQuickCapture(): Promise<void>
    /** 모든 창에서 편집 중인 글을 저장한다. 저장하지 못한 창이 있으면 이유를 던진다 */
    saveAll(): Promise<void>
    print(): Promise<void>
  }
  entries: {
    list(filter?: T.EntryFilter): Promise<T.EntrySummary[]>
    /** list와 같은 목록의 첫 조각. 길면 나머지를 listMore로 이어 받는다 */
    listPart(filter?: T.EntryFilter): Promise<T.Part<T.EntrySummary>>
    /** 다음 조각. 오래되어 버린 목록이면 reject */
    listMore(more: number): Promise<T.Part<T.EntrySummary>>
    /** 보관하지 않은 기록 전체. 최근에 고친 것부터 */
    titles(): Promise<T.EntryTitle[]>
    get(id: string): Promise<T.Entry | null>
    /** 제목 완전 일치(대소문자 무시). 위키링크 이동용 */
    findByTitle(title: string): Promise<T.EntrySummary | null>
    /** 위키링크/빠른 전환용 제목 검색 */
    suggest(query: string, limit?: number): Promise<T.EntrySummary[]>
    /** 이 기록에 회의 녹음이 있는지. 기록을 열 때마다 물으므로 녹음의 코드를 읽지 않고 답한다 */
    hasVoice(id: string): Promise<boolean>
    /** 이 기록들에 있는 회의 녹음의 수와 크기. null이면 모든 기록 */
    voiceSize(ids: string[] | null): Promise<{ count: number; bytes: number; texts: number; textBytes: number }>
    /** 이 기록에서 보던 자리를 이 컴퓨터에 남긴다. null이면 지운다 */
    keepPlace(id: string, place: Place | null): Promise<void>
    create(data: T.EntryCreate): Promise<T.Entry>
    update(id: string, patch: T.EntryPatch): Promise<T.Entry>
    updateMany(ids: string[], patch: T.EntryPatch): Promise<void>
    /** 편집기의 저장. 본문이 base 그대로일 때만 쓰고, 덮는 본문은 10분에 하나씩 버전으로 남긴다 */
    saveContent(id: string, base: string, content: string): Promise<T.SaveResult>
    duplicate(id: string): Promise<T.Entry>
    /** 가까운 30분에 시작하는 회의 기록. from을 주면 그 회의의 프로젝트와 태그를 이어받고, 본문 첫 줄에 링크를 둔다 */
    startMeeting(opts?: Pick<T.EntryCreate, 'projectId' | 'tags' | 'entryDate'> & { from?: string }): Promise<T.Entry>
    /** 휴지통으로 이동 */
    remove(ids: string[]): Promise<void>
    restore(ids: string[]): Promise<string[]>
    purge(ids: string[]): Promise<void>
    emptyTrash(): Promise<number>
    /** 오늘 일지를 찾거나 만든다 */
    ensureToday(): Promise<T.Entry>
    /** 그날의 일지. create면 없을 때 만든다 */
    journal(date: string, create?: boolean): Promise<T.Entry | null>
    reorder(items: { id: string; parentId: string | null; sortOrder: number }[]): Promise<void>
    calendar(from: string, to: string): Promise<T.CalendarDay[]>
    counts(): Promise<{ all: number; favorite: number; archived: number; trash: number; unassigned: number; today: number }>
    /** 첫 기록의 본문 끝에 나머지를 차례로 잇는다. 나머지는 휴지통으로 간다. 결과는 undoMerge로 되돌린다 */
    merge(ids: string[]): Promise<T.MergeUndo>
    /** 링크를 되돌리지 못한 기록의 제목을 돌려준다. 합친 뒤에 본문을 고쳤으면 reject */
    undoMerge(undo: T.MergeUndo): Promise<string[]>
  }
  projects: {
    list(): Promise<T.Project[]>
    /** 만들기, 고치기, 옮기기는 본문의 #이름을 다시 적을 수 있다. 다시 적었으면 marks에 담는다 */
    create(data: T.ProjectCreate): Promise<T.Project & { marks?: T.MarkChange }>
    update(id: string, patch: T.ProjectPatch): Promise<T.Project & { marks?: T.MarkChange }>
    /** 소속 기록은 미분류로 옮기고 이 프로젝트의 속성과 값은 지운다. 되돌리는 데 필요한 것을 돌려준다 */
    remove(id: string): Promise<T.ProjectUndo | null>
    undoRemove(undo: T.ProjectUndo): Promise<void>
    reorder(items: { id: string; parentId: string | null; sortOrder: number }[]): Promise<T.MarkChange | null>
    /** 이름, 자리와 다시 적은 표시를 되돌린다. 그 뒤에 다시 바꿨으면 null */
    undoMarks(undo: T.MarkUndo): Promise<{ left: number } | null>
    checkName(draft: { id: string | null; name: string; parentId: string | null }): Promise<T.NameCheck>
  }
  tags: {
    list(): Promise<T.Tag[]>
    /** 이미 쓰는 태그 가운데 이 기록에 어울리는 것. sure면 묻지 않고 붙여도 될 만큼 분명한 것만 */
    guess(entryId: string, sure?: boolean): Promise<string[]>
    update(id: string, patch: { name?: string; color?: string }): Promise<T.Tag>
    remove(id: string): Promise<void>
    merge(fromId: string, intoId: string): Promise<void>
    /** 태그를 하위 태그와 함께 into 아래로 옮긴다. null이면 맨 위로 꺼낸다. 새 이름을 돌려준다 */
    move(name: string, into: string | null): Promise<string>
  }
  attachments: {
    list(entryId: string): Promise<T.Attachment[]>
    listAll(): Promise<T.Attachment[]>
    addFiles(entryId: string, paths: string[]): Promise<T.Attachment[]>
    /** layers: 이 그림의 주석을 다시 고치는 자료. 첨부와 따로 둔다 */
    addBytes(entryId: string, bytes: Uint8Array, fileName: string, mimeType: string, layers?: Uint8Array | null): Promise<T.Attachment>
    /** 본문의 참조 원문(절대경로·상대경로·file://) → 표시용 URL. 없으면 null */
    resolve(refs: string[], entryId?: string): Promise<Record<string, string | null>>
    /** 글 파일의 앞부분. 파일이 없으면 null */
    text(id: string): Promise<T.FileText | null>
    open(refOrId: string): Promise<boolean>
    reveal(refOrId: string): Promise<boolean>
    /** 다른 기록도 쓰는 파일인지 */
    shared(id: string): Promise<boolean>
    /** 파일을 30일 동안 옮겨 둔다. 다른 기록도 쓰는 파일은 목록에서만 뺀다 */
    remove(id: string): Promise<T.AttachmentUndo | null>
    undoRemove(undo: T.AttachmentUndo): Promise<void>
    /** 지워서 옮겨 둔 파일. 최근에 지운 것부터 */
    trash(): Promise<T.TrashedFile[]>
    /** 원래 기록에 다시 붙인다. 같은 이름이 있으면 번호를 붙인다 */
    restoreTrash(stored: string): Promise<T.Attachment>
    removeTrash(stored: string[]): Promise<number>
    /** 본문의 그림을 주석을 달려고 읽는다 */
    image(ref: string, entryId: string): Promise<T.ImageForEdit>
    /** 같은 자리에 덮어쓴다. 원래 그림은 휴지통으로 가지 않고 사라진다 */
    replaceImage(ref: string, entryId: string, bytes: Uint8Array, stamp: string, layers: Uint8Array | null): Promise<void>
  }
  snapshots: {
    list(entryId: string): Promise<T.Snapshot[]>
    create(entryId: string): Promise<T.Snapshot>
    /** 받은 글을 버전으로 남긴다. 본문은 바꾸지 않는다 */
    keep(entryId: string, content: string): Promise<void>
    /** 현재 내용을 스냅샷으로 남긴 뒤 복원 */
    restore(snapshotId: string): Promise<T.Entry>
  }
  drafts: {
    save(entryId: string, title: string, content: string): Promise<void>
    clear(entryId: string): Promise<void>
    pending(): Promise<T.Draft[]>
    restore(entryId: string): Promise<T.Entry | null>
    discardAll(): Promise<void>
  }
  templates: {
    list(): Promise<T.Template[]>
    save(data: { id?: string; name: string; content: string }): Promise<T.Template>
    /** 템플릿 파일에서 없는 것만 더한다. 더한 id */
    bring(list: { name: string; content: string }[]): Promise<string[]>
    remove(id: string): Promise<void>
    /** 변수({{날짜}} 등) 치환 결과 */
    render(id: string, projectId?: string | null): Promise<string>
  }
  snippets: {
    all(): Promise<Record<string, string>>
    save(key: string, body: string): Promise<void>
    remove(key: string): Promise<void>
  }
  reminders: {
    list(opts?: { entryId?: string; includeDone?: boolean }): Promise<T.Reminder[]>
    create(data: { entryId?: string | null; title: string; remindAt: string }): Promise<T.Reminder>
    update(id: string, patch: { title?: string; remindAt?: string; isDone?: boolean }): Promise<T.Reminder>
    remove(id: string): Promise<void>
  }
  tasks: {
    list(opts?: { from?: string; to?: string; includeDone?: boolean }): Promise<T.ScheduledTask[]>
    /** 본문의 해당 체크박스까지 함께 바꾼다 */
    toggle(id: string, done: boolean): Promise<void>
    /** 날짜 없이 적은 끝내지 않은 할 일. 최근 기록부터 */
    undated(): Promise<T.OpenTask[]>
    /** 끝낸 날을 적은 할 일. 최근에 끝낸 것부터 */
    finished(): Promise<T.FinishedTask[]>
    /** 그날 끝낸 할 일. saved는 기한이 있어 표에 있는 것, finished는 끝낸 날을 적은 것(기한이 없는 것도 있다) */
    finishedOn(date: string): Promise<{ saved: T.ScheduledTask[]; finished: T.FinishedTask[] }>
    /** 오늘 일지 끝에 할 일을 더한다. 결과는 undoCarry로 되돌린다. 그 뒤에 일지를 고쳤으면 더한 줄만 뺀다 */
    add(items: { text: string; due: string | null }[]): Promise<T.CarryUndo>
    /** 본문의 할 일 한 줄을 고친다 */
    edit(task: T.TaskRef, change: T.TaskChange): Promise<void>
    /** 여러 할 일을 한 번에 고친다. 찾지 못한 할 일은 건너뛰고 고친 수를 알려 준다. 결과는 undoEdits로 되돌린다 */
    editMany(items: { task: T.TaskRef; change: T.TaskChange }[]): Promise<{ changed: number; undo: T.TaskUndo }>
    /** 되돌리지 못한 기록의 제목을 돌려준다 */
    undoEdits(undo: T.TaskUndo): Promise<string[]>
    /** 할 일의 순서를 준 차례대로 기억한다. 본문은 바꾸지 않는다 */
    reorder(tasks: Pick<T.TaskRef, 'entryId' | 'text'>[]): Promise<void>
    /** 할 일을 맡긴 적이 있는 사람. 자주 맡긴 순서 */
    people(): Promise<string[]>
    /** 최근 14일 기록에서 끝내지 못한 할 일(날짜 없음, 기한 지남) */
    carryList(): Promise<T.CarryList>
    /** 고른 할 일을 오늘 일지로 옮긴다. toId를 주면 그 기록의 '할 일' 아래로 옮긴다. 원본에 남기는 방식은 설정 v5_carry_over를 따른다 */
    carryOver(tasks: T.TaskRef[], toId?: string): Promise<{ moved: number; undo: T.CarryUndo }>
    /** 되돌리지 못한 기록의 제목을 돌려준다 */
    undoCarry(undo: T.CarryUndo): Promise<string[]>
  }
  recurring: {
    list(): Promise<T.RecurringTemplate[]>
    create(data: { templateId: string; projectId?: string | null; recurType: T.RecurType; recurDays?: string | null }): Promise<T.RecurringTemplate>
    setEnabled(id: string, enabled: boolean): Promise<void>
    remove(id: string): Promise<void>
  }
  smartFolders: {
    list(): Promise<T.SmartFolder[]>
    save(data: Partial<T.SmartFolder> & { name: string }): Promise<T.SmartFolder>
    remove(id: string): Promise<void>
    entries(id: string): Promise<T.EntrySummary[]>
  }
  search: {
    query(q: T.SearchQuery): Promise<T.SearchHit[]>
    rebuildIndex(): Promise<void>
    /** 첨부 파일 속 글 찾기. 본문 찾기와 따로 물어 늦어도 기록이 먼저 보인다 */
    files(q: T.SearchQuery): Promise<T.FileSearch>
    /** 파일 하나에서 맞은 자리 모두(200개까지). 지웠거나 바뀌었으면 비어 있다 */
    filePlaces(attachmentId: string, text: string): Promise<T.FilePlace[]>
    /** 자리 하나의 글. 그 사이 다시 읽었거나 지웠으면 null */
    filePiece(part: number): Promise<T.FilePiece | null>
    fileState(): Promise<T.FileSearchState>
    /** 기다리지 않고 이어 읽는다. again: 뽑은 글을 지우고 처음부터. 끈 뒤 지우지 못했으면 다시 지운다 */
    readFiles(again?: boolean): Promise<void>
  }
  /** 여러 기록에서 바꾸기 */
  replace: {
    /** 전체 수는 정확하고, 문맥은 앞의 limit개 기록에만 붙는다 */
    preview(q: T.ReplaceQuery, limit?: number): Promise<T.ReplacePreview>
    /** 고른 기록을 한 번에 바꾼다. 바꾸기 전 본문은 버전으로 남긴다 */
    apply(q: T.ReplaceQuery, ids: string[]): Promise<T.ReplaceResult>
    /** 그 뒤에 고치지 않은 기록만 되돌린다. 되돌리지 못한 기록의 제목을 돌려준다 */
    undo(undo: T.ReplaceUndo): Promise<string[]>
  }
  links: {
    forEntry(entryId: string): Promise<T.EntryLinks>
    related(entryId: string, limit?: number): Promise<T.RelatedEntry[]>
    graph(): Promise<T.GraphData>
    /** 다른 기록이 가리키는 기록의 id. 그래프의 화살표가 닿는 기록과 같다 */
    targets(): Promise<string[]>
    resolveBlock(blockId: string): Promise<T.BlockRef | null>
    searchBlocks(query: string): Promise<T.BlockRef[]>
    /** 제목 변경 시 다른 기록의 [[옛 제목]]을 갱신. 변경된 기록 수 반환 */
    /** id: 제목을 바꾼 기록. 일지이면 날짜를 다른 모양으로 적은 링크도 고친다 */
    renameReferences(oldTitle: string, newTitle: string, id?: string): Promise<T.RenamedLinks>
    /** 제목을 되돌린 뒤에 부른다. 그사이 고친 줄이라 어느 링크인지 알 수 없어 그대로 둔 기록 수를 돌려준다 */
    undoRename(undo: T.RenameUndo): Promise<number>
  }
  properties: {
    defs(projectId?: string | null): Promise<T.PropertyDef[]>
    saveDef(def: Partial<T.PropertyDef> & { name: string; type: T.PropertyType }): Promise<T.PropertyDef>
    removeDef(id: string): Promise<T.PropertyUndo | null>
    undoRemoveDef(undo: T.PropertyUndo): Promise<void>
    values(entryIds: string[]): Promise<Record<string, T.PropertyValues>>
    setValue(entryId: string, propertyId: string, value: T.PropertyValue): Promise<void>
  }
  views: {
    list(scope: string): Promise<T.SavedView[]>
    save(view: Partial<T.SavedView> & { scope: string; name: string; type: T.ViewType }): Promise<T.SavedView>
    remove(id: string): Promise<void>
  }
  stats: {
    overview(): Promise<T.StatsOverview>
    report(kind: 'weekly' | 'monthly', anchorDate: string, opts?: T.ReportOptions): Promise<string>
    /** 분기, 반기, 연간 정리. 작업 스레드에서 읽는다. projects는 ReportOptions와 같다 */
    /** forAi: AI로 보내지 않기로 한 태그가 붙은 기록을 뺀다 */
    review(from: string, to: string, projects?: (string | null)[], forAi?: boolean): Promise<T.Review>
    /** 그 주의 일지 가운데 보고서에 넣을 글이 있는 것의 수 */
    journals(anchorDate: string, projects?: (string | null)[]): Promise<number>
    /** 정한 것. 최근 것부터. projectId는 하위 프로젝트까지 포함한다 */
    decisions(opts?: { projectId?: string; from?: string; to?: string }): Promise<T.Decision[]>
    /** 그 프로젝트(하위 포함)의 것으로 다른 기록의 줄에 적은 것 */
    projectLines(id: string): Promise<T.ProjectLines>
    wordFrequency(entryId: string | null, limit?: number): Promise<{ word: string; count: number }[]>
  }
  settings: {
    all(): Promise<Record<string, string>>
    set(key: string, value: string): Promise<void>
    setMany(values: Record<string, string>): Promise<void>
    /** 도구의 화면 안내를 권했고 답을 들었다. 다시 권하지 않는다. 도구 창도 부른다 */
    toured(tool: string): Promise<void>
  }
  backup: {
    list(): Promise<T.BackupInfo[]>
    /** targetPath 생략 시 저장 대화상자. password를 주면 파일을 잠근다. 암호는 저장하지 않는다 */
    create(targetPath?: string, password?: string): Promise<T.BackupInfo | null>
    /** 현재 DB를 안전 백업한 뒤 전체 교체. 아래에서 백업을 여는 일은 암호가 걸려 있으면 NEED_PASSWORD, 틀리면 WRONG_PASSWORD로 reject */
    restore(path: string, password?: string): Promise<T.ImportReport>
    remove(path: string): Promise<void>
    runMaintenance(): Promise<{ step: string; ok: boolean; message: string }[]>
    status(): Promise<T.BackupStatus>
    /** 복원하기 전에 보여 줄 기록 수 */
    preview(path: string, password?: string): Promise<T.BackupPreview>
    /** 백업 파일을 끝까지 읽어 본다. 깨졌으면 reject */
    check(path: string, password?: string): Promise<void>
    /** 백업에 든 기록 목록. 다 쓰면 closeEntries로 풀어 둔 파일을 치운다 */
    entries(path: string, password?: string): Promise<T.BackupEntry[]>
    entryText(path: string, id: string): Promise<string>
    /** 고른 기록만 새 기록으로 더한다. 지금 있는 기록은 고치지 않는다 */
    restoreEntries(path: string, ids: string[]): Promise<T.RestoredEntries>
    closeEntries(): Promise<void>
    /** 백업을 한 곳 더 저장할 폴더. null이면 끈다. 쓸 수 없는 폴더면 reject */
    setSecondDir(dir: string | null): Promise<T.BackupStatus>
  }
  legacy: {
    /** 폴더/ZIP/DB를 검사만 한다 */
    inspect(path: string, password?: string): Promise<T.LegacySource | null>
    /** 기존 앱의 기본 데이터 위치 자동 탐지 */
    detect(): Promise<T.LegacySource[]>
    /** merge: 없는 기록만 추가 · replace: 전체 교체(안전 백업 후) */
    import(path: string, mode: 'merge' | 'replace', password?: string): Promise<T.ImportReport>
  }
  /** Excel·CSV 표를 기록으로 가져온다. 파일은 읽기만 한다. 마지막으로 가져온 것은 앱을 끌 때까지 되돌릴 수 있다 */
  tables: {
    read(path: string, sheet?: number): Promise<TableFile | { problem: TableProblem }>
    /** 진행은 progress의 'table-import'다. 취소하면 그때까지 만든 것을 되돌리고 null */
    create(req: TableCreate): Promise<TableMade | null>
    cancel(): Promise<void>
    undo(id: string): Promise<TableUndone>
    last(): Promise<TableMade | null>
  }
  /** 회사 Word 양식 채우기. inspect, fill, open은 이 앱에서 고르거나 저장한 양식의 경로만 받는다 */
  forms: {
    pick(): Promise<string | null>
    inspect(path: string): Promise<FormInfo | { problem: FormProblem }>
    /** 글만 받는 자리에 적힐 글. 저장할 때와 같은 함수로 만든다 */
    plain(markdown: string, entryId?: string): Promise<string>
    /** 저장 위치를 묻고 채운 문서를 저장한다. 취소하면 null */
    fill(req: FormFill): Promise<FormSaved | null>
    saveSample(kind: SampleKind): Promise<string | null>
    open(path: string): Promise<void>
  }
  /** 다른 앱(Obsidian, Notion, Logseq, Joplin, Evernote, Markdown 폴더)의 자료 가져오기. 진행은 progress의 'notes-in'이다 */
  notesIn: NotesInApi
  ai: AiApi & AiTalkApi
  google: GoogleApi
  agentGuide: AgentGuideApi
  exporter: {
    /** 저장 위치 대화상자를 띄우고 저장한 경로를 반환. 취소 시 null */
    run(req: T.ExportRequest): Promise<string[] | null>
    /** 내보낼 기록에서 개인정보로 보이는 번호를 찾는다. 찾은 값은 가린 모양으로만 돌려주고 어디에도 적지 않는다 */
    privacy(entryIds: string[]): Promise<PrivacyReport>
    /** Markdown/TXT/CSV 파일 가져오기 */
    importFiles(paths: string[], projectId?: string | null): Promise<T.ImportReport>
    /** 문서 파일 하나를 기록으로 연다. 전에 가져온 파일이면 그 기록을 돌려준다. 원본 파일은 바꾸지 않는다 */
    openFile(path: string): Promise<T.OpenedFile>
    /** AI 도구가 고친 기록을 되돌린다. 그 뒤에 더 고쳤으면 그대로 두고 false */
    undoEdit(undo: T.EditUndo): Promise<boolean>
    /** 월간 보고서 등 임의 Markdown을 파일로 저장 */
    saveMarkdownAs(markdown: string, format: T.ExportFormat, suggestedName: string): Promise<string | null>
    /** 표 보기의 CSV를 파일로 저장. 취소 시 null */
    saveCsv(csv: string, suggestedName: string): Promise<string | null>
    /** 표 하나를 Excel 파일로 저장. 취소 시 null */
    saveXlsx(sheet: SheetOut, suggestedName: string): Promise<string | null>
  }
  lock: {
    state(): Promise<T.LockState>
    unlock(password: string): Promise<boolean>
    lockNow(): Promise<void>
    enable(password: string): Promise<void>
    change(oldPassword: string, newPassword: string): Promise<boolean>
    disable(password: string): Promise<boolean>
  }
  /** 사내 모드: 정책, 막은 연결, 점검 */
  company: CompanyApi
  /** 앱에 든 오픈소스 */
  licenses: LicensesApi
  /** 두 컴퓨터의 기록을 함께 보는 폴더로 맞춘다 */
  sync: {
    state(): Promise<T.SyncState>
    /** 고른 폴더에 무엇이 있는지 본다. 아무것도 만들지 않는다 */
    inspect(path: string): Promise<T.SyncPlan>
    enable(path: string): Promise<T.SyncState>
    disable(): Promise<T.SyncState>
    runNow(): Promise<T.SyncState>
    /** 쓰지 않는 컴퓨터의 자리를 폴더에서 지운다. 아직 지울 수 없으면 그 까닭으로 실패한다. agreed: 사용자가 버리기로 한 것(SyncLoss.keys) */
    removePeer(device: string, agreed?: string[]): Promise<T.SyncRemoval>
  }
  /** 도구의 최근 작업 */
  works: WorksApi
  clipboard: {
    write(data: { text?: string; html?: string }): Promise<void>
    /** Markdown을 서식 있는 글과 기호 없는 일반 글로 함께 넣는다 */
    writeMarkdown(markdown: string): Promise<void>
    /** 클립보드 이미지를 첨부로 저장 */
    pasteImage(entryId: string): Promise<T.Attachment | null>
  }
}

type Shape = { [N in keyof SNotionApi]: { [M in keyof SNotionApi[N]]: true } }

export const API_SHAPE: Shape = {
  ...(apiShapeOf(TOOLS) as Pick<Shape, keyof ToolApis>),
  app: { info: true, status: true, testNotification: true, makeStartMenu: true, openLogs: true, openMovingGuide: true, saveMovingGuide: true, openExternal: true, openFileLink: true, showInFolder: true, relaunch: true, quit: true, pickDirectory: true, takeOpenedFiles: true, pickFile: true, changeDataDir: true, resetDataDir: true },
  window: { minimize: true, toggleMaximize: true, close: true, setFullScreen: true, openEntry: true, openQuickCapture: true, closeQuickCapture: true, saveAll: true, print: true },
  entries: { journal: true, list: true, listPart: true, listMore: true, titles: true, get: true, findByTitle: true, suggest: true, hasVoice: true, voiceSize: true, keepPlace: true, create: true, update: true, updateMany: true, saveContent: true, duplicate: true, startMeeting: true, remove: true, restore: true, purge: true, emptyTrash: true, ensureToday: true, reorder: true, calendar: true, counts: true, merge: true, undoMerge: true },
  projects: { list: true, create: true, update: true, remove: true, undoRemove: true, reorder: true, undoMarks: true, checkName: true },
  tags: { list: true, guess: true, update: true, remove: true, merge: true, move: true },
  attachments: {
    list: true, listAll: true, addFiles: true, addBytes: true, resolve: true, text: true, open: true, reveal: true, shared: true, remove: true, undoRemove: true, trash: true,
    restoreTrash: true, removeTrash: true, image: true, replaceImage: true
  },
  snapshots: { list: true, create: true, keep: true, restore: true },
  drafts: { save: true, clear: true, pending: true, restore: true, discardAll: true },
  templates: { list: true, save: true, bring: true, remove: true, render: true },
  snippets: { all: true, save: true, remove: true },
  reminders: { list: true, create: true, update: true, remove: true },
  tasks: { list: true, toggle: true, undated: true, finished: true, finishedOn: true, add: true, edit: true, editMany: true, undoEdits: true, reorder: true, people: true, carryList: true, carryOver: true, undoCarry: true },
  recurring: { list: true, create: true, setEnabled: true, remove: true },
  smartFolders: { list: true, save: true, remove: true, entries: true },
  search: { query: true, rebuildIndex: true, files: true, filePlaces: true, filePiece: true, fileState: true, readFiles: true },
  replace: { preview: true, apply: true, undo: true },
  links: { forEntry: true, related: true, graph: true, targets: true, resolveBlock: true, searchBlocks: true, renameReferences: true, undoRename: true },
  properties: { defs: true, saveDef: true, removeDef: true, undoRemoveDef: true, values: true, setValue: true },
  views: { list: true, save: true, remove: true },
  stats: { overview: true, report: true, review: true, journals: true, decisions: true, projectLines: true, wordFrequency: true },
  settings: { all: true, set: true, setMany: true, toured: true },
  backup: { list: true, create: true, restore: true, remove: true, runMaintenance: true, status: true, preview: true, check: true, entries: true, entryText: true, restoreEntries: true, closeEntries: true, setSecondDir: true },
  legacy: { inspect: true, detect: true, import: true },
  forms: { pick: true, inspect: true, plain: true, fill: true, saveSample: true, open: true },
  tables: { read: true, create: true, cancel: true, undo: true, last: true },
  notesIn: { inspect: true, run: true, cancel: true },
  ai: {
    state: true, models: true, save: true, forget: true, pick: true, draft: true, find: true, run: true, sheet: true, readSheet: true, stop: true,
    lookUp: true, talk: true, plan: true, ready: true, readPicture: true, check: true
  },
  agentGuide: { state: true, install: true, refresh: true, remove: true, text: true },
  google: GOOGLE_API,
  exporter: { run: true, privacy: true, importFiles: true, openFile: true, undoEdit: true, saveMarkdownAs: true, saveCsv: true, saveXlsx: true },
  lock: { state: true, unlock: true, lockNow: true, enable: true, change: true, disable: true },
  sync: { state: true, inspect: true, enable: true, disable: true, runNow: true, removePeer: true },
  company: { state: true, blocked: true, check: true, facts: true, saveReport: true },
  licenses: { list: true, save: true, openChromium: true },
  works: WORKS_API,
  clipboard: { write: true, writeMarkdown: true, pasteImage: true }
}

/** 메인 → 렌더러 이벤트 */
export interface SNotionEvents {
  /** 데이터 변경 알림. 모든 창에 전달되며 react-query 무효화에 사용 */
  'data:changed': { scope: DataScope; ids?: string[]; origin?: number }
  /** 네이티브 메뉴/전역 단축키/트레이가 보낸 명령 id (src/shared/commands.ts) */
  command: { id: string; arg?: string }
  'reminder:due': T.Reminder
  /** 시간을 정한 할 일과 회의가 곧 시작한다 */
  'plan:due': T.PlanAlert[]
  progress: T.Progress
  /** AI의 답이 흘러온다 */
  'ai:text': AiText
  /** AI를 잇거나 끊었다. 다른 창의 단추와 명령도 바뀐다 */
  'ai:changed': null
  /** 구글 달력을 잇거나 끊었거나, 새로 읽었다 */
  'google:changed': null
  'lock:changed': T.LockState
  'sync:changed': T.SyncState
  'backup:changed': T.BackupStatus
  /** 첨부 읽기의 상태. 1초에 한 번까지 */
  'filesearch:changed': T.FileSearchState
  /** 같은 곳을 다르게 고쳐 사본을 만들었다 */
  'sync:conflict': T.SyncConflict[]
  'sync:joined': T.SyncJoined
  /** 정책 파일이 바뀌었다 */
  'company:changed': null
  /** 도구의 최근 작업이 바뀌었다 */
  'works:changed': null
  /** 누른 주소를 사내 모드나 정책이 열지 않았다. 누른 창에만 보낸다 */
  'link:blocked': { url: string; why: 'outside' | 'off' | 'mail' }
  /** 도구 창이 보일 것이 바뀌었다. 그 도구의 창에만 보낸다 */
  'tool:changed': null
  /** 화면의 언어가 바뀌었다 */
  language: Lang
  /** 회의 녹음이 시작하거나 멈추거나 끝났다. null이면 녹음하지 않는다 */
  'voice:live': VoiceLive | null
  'voice:pulse': VoicePulse
  /** 녹음을 끝내 기록에 붙였다 */
  'voice:kept': VoiceKept
  /** 녹음을 파일로 저장하는 중이다. null이면 끝났다 */
  'voice:saving': VoiceSaving | null
  /** 받아쓰기의 지금이 바뀌었다 */
  'voice:hearing': Hearing
  /** 받아쓰기를 마쳤다 */
  'voice:heard': { voice: string; entry: string; title: string }
  /** 적은 줄에 시각이 붙었다. 같은 기록을 연 다른 창도 보인다 */
  'voice:marks': VoicePlaced
  /** 처음 녹음할 때의 안내. 녹음을 누른 창에만 보낸다 */
  'voice:ask': null
  'window:state': { maximized: boolean; fullScreen: boolean; focused: boolean }
}
export type DataScope =
  /** content: 본문만 바뀌었다. 개수와 이름이 그대로라 다시 읽을 것이 적다. open: 열어 둔 기록만 바로 다시 읽는다. 목록은 곧 entries로 알린다 */
  | 'entries' | 'content' | 'open' | 'projects' | 'tags' | 'attachments' | 'templates' | 'reminders' | 'tasks' | 'recurring'
  | 'smartFolders' | 'properties' | 'views' | 'settings' | 'snippets' | 'all'

export interface SNotionBridge extends SNotionApi {
  on<K extends keyof SNotionEvents>(event: K, cb: (payload: SNotionEvents[K]) => void): () => void
  /** 드래그&드롭된 File의 실제 경로 (webUtils.getPathForFile) */
  pathForFile(file: File): string
  /** 동기 상수: 단축키 표기·레이아웃용 */
  platform: 'darwin' | 'win32' | 'linux'
  /** 움직임을 모두 끈다. 시험과 설명서 찍기에서만 켠다(SNOTION_STILL=1) */
  still: boolean
  /** 창을 띄울 때의 언어. 그 뒤에 바뀐 것은 'language' 이벤트로 온다 */
  lang: Lang
}
