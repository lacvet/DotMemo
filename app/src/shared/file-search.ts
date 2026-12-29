/** 첨부 파일 속 글자 찾기에서 두 쪽이 함께 쓰는 것: 확장자의 종류, 자리와 까닭의 글 */
import { type Msg, tr, trLater } from './i18n'

export type FileKind = 'pdf' | 'docx' | 'xlsx' | 'pptx' | 'plain' | 'cue' | 'image'
export type FileWhy = 'empty' | 'locked' | 'old' | 'sealed' | 'broken' | 'big' | 'slow' | 'cut'
export type FilePlaceKind = 'name' | 'page' | 'body' | 'header' | 'footer' | 'note' | 'comment' | 'sheet' | 'slide' | 'memo' | 'picture' | 'time'

export type FileSearchMode = 'all' | 'docs' | 'off'

/** 파일 안에서 말이 맞은 자리 하나 */
export interface FilePlace {
  part: number
  place: FilePlaceKind
  no: number | null
  name: string | null
  /** 시트의 행 번호 */
  row: number | null
  hidden: boolean
  snippet: string
  terms: string[]
  /** 띄어쓰기만 다르게 맞았다 */
  spaced: boolean
}
export interface FileHit {
  attachmentId: string
  fileName: string
  /** 회의 녹음의 받아쓴 글이면 파일 이름 대신 보일 말 */
  say?: string
  kind: FileKind
  url: string | null
  entryId: string
  entryTitle: string
  entryIcon: string | null
  entryDate: string
  projectId: string | null
  projectName: string | null
  isArchived: boolean
  /** 앞부분만 읽은 파일 */
  cut: boolean
  at: FilePlace
  places: number
}
export interface FileSearch {
  hits: FileHit[]
  total: number
  /** 아직 읽지 않은 첨부 */
  left: { docs: number; images: number }
  on: boolean
}
export interface FilePiece {
  text: string
  rows: number[] | null
  /** 그림의 줄마다 자리 [x, y, 폭, 높이](천분율) */
  boxes: number[][] | null
  /** 파일에서 뽑은 글의 마지막 조각 */
  last: boolean
}
/** 읽지 않고 기다리는 까닭. folder: 고른 데이터 폴더가 연결되지 않았다. away: 그림은 자리를 비운 동안 */
export type FileWait = 'battery' | 'busy' | 'away' | 'memory' | 'disk' | 'folder' | 'error'
export interface FileSkipped { attachmentId: string; fileName: string; entryId: string; entryTitle: string; why: FileWhy }
export interface FileSearchState {
  mode: FileSearchMode
  docs: { total: number; left: number }
  images: { total: number; left: number }
  wait: FileWait | null
  skipped: FileSkipped[]
  bytes: number
  /** 읽어 본 파일 수. 문서만 읽는 때에도 전에 읽은 그림을 센다 */
  read: number
  /** 껐는데 뽑은 글을 지우지 못했다 */
  kept: boolean
}

const KINDS: Readonly<Record<string, FileKind>> = {
  pdf: 'pdf', docx: 'docx', docm: 'docx', doc: 'docx', xlsx: 'xlsx', xlsm: 'xlsx', xls: 'xlsx', xlsb: 'xlsx', pptx: 'pptx', pptm: 'pptx', ppt: 'pptx',
  txt: 'plain', md: 'plain', csv: 'plain', log: 'plain', vtt: 'cue', srt: 'cue', png: 'image', jpg: 'image', jpeg: 'image', webp: 'image', bmp: 'image'
}
/** 형식마다 다른 해석기가 있어야 해서 읽지 않는 예전 Office 형식 */
const OLD = new Set(['doc', 'xls', 'xlsb', 'ppt'])

const extension = (name: string): string => name.slice(name.lastIndexOf('.') + 1).toLowerCase()
export const fileKind = (name: string): FileKind | null => (name.includes('.') ? (KINDS[extension(name)] ?? null) : null)
export const isOldFormat = (name: string): boolean => OLD.has(extension(name))

const PLACES = {
  name: trLater('파일 이름@@자리'), body: null, header: trLater('머리글@@문서'), footer: trLater('바닥글@@문서'), note: trLater('각주'), comment: trLater('메모@@문서'),
  picture: trLater('그림 속 글자')
} as const

/** 시트 이름이 이보다 길면 줄여 끼운다. 행 번호가 잘리지 않는다 */
const SHEET = 16
export const shortSheet = (name: string): string => ([...name].length > SHEET ? `${[...name].slice(0, SHEET - 1).join('')}…` : name)

/** 결과에 적는 자리. Word 본문은 쪽을 알 수 없어 비운다. short: 긴 시트 이름을 줄인다 */
export function placeLabel(at: { place: string; no?: number | null; name?: string | null; row?: number | null; hidden?: boolean }, short = false): string {
  const { place, no = null, name = null, row = null } = at
  if (place === 'page') return tr('{no}쪽@@자리', { no: no ?? 1 })
  if (place === 'slide') return tr('슬라이드 {no}@@자리', { no: no ?? 1 })
  if (place === 'memo') return tr('슬라이드 {no} 발표자 메모', { no: no ?? 1 })
  if (place === 'sheet') {
    const sheet = short ? shortSheet(name ?? '') : (name ?? '')
    if (row === null) return at.hidden ? tr('숨긴 시트 ‘{name}’', { name: sheet }) : tr('시트 ‘{name}’', { name: sheet })
    return at.hidden ? tr('숨긴 시트 ‘{name}’ {row}행', { name: sheet, row }) : tr('시트 ‘{name}’ {row}행', { name: sheet, row })
  }
  const fixed = PLACES[place as keyof typeof PLACES]
  // 시각이 자리인 것(받아쓴 글, 자막)은 안쪽에서 시각의 글을 name에 적어 보낸다
  return fixed ? tr(fixed) : (name ?? '')
}

const WHY: Readonly<Record<FileWhy, Msg>> = {
  empty: trLater('글자가 없습니다. 스캔한 문서는 아직 읽지 못합니다'),
  locked: trLater('암호가 걸려 있습니다'),
  sealed: trLater('글 복사를 막아 둔 PDF라 읽지 않았습니다'),
  old: trLater('예전 Office 형식입니다. docx, xlsx, pptx로 저장하면 읽습니다'),
  broken: trLater('파일이 깨졌거나 보안이 걸려 있어 열 수 없습니다'),
  big: trLater('너무 크거나 오래 걸려 읽지 않았습니다'),
  slow: trLater('너무 크거나 오래 걸려 읽지 않았습니다'),
  cut: trLater('앞부분만 읽었습니다')
}
/** 읽지 못했거나 일부만 읽은 까닭 */
export const whyLabel = (why: FileWhy, kind?: FileKind): string => tr(why === 'cut' && kind === 'image' ? trLater('글자가 많아 위쪽만 읽었습니다') : WHY[why])
