/**
 * 맞춘 뒤에 다른 프로그램에서 고쳐 저장한 첨부.
 *
 * 5.12.2까지의 앱은 이미 있는 첨부의 새 파일을 받지 않는다. 그래서 고친 파일은 '예전 첨부를 떼고 같은 자리에 새 첨부를 붙인 것'으로 알린다.
 * 첨부 하나의 내용은 바뀌지 않으므로 합칠 일이 없고, 두 컴퓨터가 다르게 고치면 새 첨부가 둘 생겨 둘 다 남는다.
 * 새 id의 앞부분은 처음 첨부에서, 가운데는 몇 번째로 고친 것인지에서, 뒷부분은 파일의 요약값에서 온다. 그래서 id만 보고도 어느 첨부를 고친 것인지,
 * 둘 가운데 어느 것이 더 여러 번 고친 것인지 알고, 어느 컴퓨터에서나 같은 쪽을 고른다.
 */
import { tr } from '../../../shared/i18n'
import { createHash } from 'node:crypto'
import { statSync, type Stats } from 'node:fs'
import { open } from 'node:fs/promises'
import { extname, parse } from 'node:path'
import { stableId } from '../data/files'

/** 붙일 때 만드는 id는 넷째 토막이 4나 5로 시작한다 */
const EDITED = /^[0-9a-f]{8}-[0-9a-f]{4}-8/
export const isEdited = (id: string): boolean => EDITED.test(id)
const family = (id: string): string => {
  if (isEdited(id)) return id.slice(0, 13)
  const h = createHash('sha256').update(id).digest('hex')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}`
}
/** 몇 번째로 고친 것인지. 처음 첨부는 0 */
const turn = (id: string): number => (isEdited(id) ? Number.parseInt(id.slice(15, 18), 16) : 0)
export const editedId = (id: string, sha: string): string => `${family(id)}-8${Math.min(turn(id) + 1, 0xfff).toString(16).padStart(3, '0')}-8${sha.slice(0, 3)}-${sha.slice(3, 15)}`
/** 부딪힌 두 첨부 가운데 a가 원래 이름을 쓰는지. 더 여러 번 고친 쪽이 쓴다. 그래야 고치기 전의 파일이 백업이나 실행 취소로 돌아와도 고친 파일을 밀어내지 않는다 */
export const outranks = (a: string, sha: string, b: string, own: string): boolean => (turn(a) === turn(b) ? sha > own : turn(a) > turn(b))
/** 같은 첨부에서 갈라져 나왔는지 */
export const sameFamily = (a: string, b: string): boolean => family(a) === family(b)
/** 이 첨부를 나중에 고쳐 만든 첨부인지 보는 함수 */
export const heirOf = (id: string): ((x: string) => boolean) => {
  const from = `${family(id)}-8`
  return (x) => x.startsWith(from) && turn(x) > turn(id)
}
/** 충돌 사본의 id. 두 컴퓨터가 같은 id로 만들어 한 개가 된다 */
export const copyId = (id: string, sha: string): string => stableId('sync-conflict', id, sha)
/** 여러 번 부딪혀도 이름이 길어지지 않게 한다. 두 컴퓨터가 같은 이름을 만들도록 화면의 언어와 관계없이 한국어다 */
export const copyName = (file: string): string => {
  const { name, ext } = parse(file)
  return `${name.replace(/ \(충돌 사본\)(_\w+)?$/, '')} (충돌 사본)${ext}`
}
/** 한 첨부에서 고칠 때마다 생기는 id의 범위 */
export const editedRange = (id: string): [string, string] => [`${family(id)}-8`, `${family(id)}-9`]

/** 크기와 고친 시각. 그대로면 파일을 읽지 않는다 */
export const stampOf = (s: Stats): string => `${s.size}:${s.mtimeMs}`
export const statOf = (file: string): Stats | null => statSync(file, { throwIfNoEntry: false }) ?? null
export const stampAt = (file: string): string | null => {
  const s = statOf(file)
  return s && stampOf(s)
}

/** 저장이 끝났는지 알 수 없는 동안. 이만큼 지나지 않은 파일은 다음에 본다 */
export const QUIET = 2000
/** 비어 있는 파일은 저장하는 도중일 때가 많아 더 기다린다 */
export const EMPTY = 60_000
/** 방금 고친 첨부의 파일이 이만큼 없으면 정말 없는 것으로 본다 */
export const GONE = 10 * 60_000
/** 하루에 이만큼 바뀐 파일은 저장이 한동안 멎은 뒤에 보낸다. 파일을 스스로 바꾸는 보안 프로그램이 두 컴퓨터에 있으면 끝없이 오갈 수 있다 */
export const OFTEN = 20
export const OFTEN_QUIET = 30 * 60_000
/** 앱을 올린 뒤 처음 볼 때 한 번에 파일을 읽는 시간. 나머지는 다음에 이어서 읽는다 */
export const FIRST_LOOK = 2000
/** 한 기록에 하루 동안 만드는 충돌 사본의 수. 두 컴퓨터의 프로그램이 파일을 저마다 다시 쓰면 끝없이 늘 수 있다 */
export const COPIES = 10
/** 앱에서 연 첨부를 기억하는 날 */
export const OPENED_DAYS = 7

/** 앱에서 연 첨부 파일(기록/이름) → 그때 그 자리에 있던 첨부와 연 때 */
export type Opened = Map<string, { ids: string[]; at: string }>

const PK = '504b'
const OLE = 'd0cf11e0a1b11ae1'
/** 확장자마다 파일이 시작하는 값. 암호를 건 오피스 파일은 OLE에 담긴다 */
const HEADS = new Map<string, string[]>([
  ['xlsx xlsm xlsb docx docm pptx pptm', [PK, OLE]], ['hwpx zip', [PK]], ['xls doc ppt hwp', [OLE]], ['png', ['89504e47']], ['jpg jpeg', ['ffd8ff']], ['gif', ['47494638']]
].flatMap(([names, heads]) => (names as string).split(' ').map((n) => [`.${n}`, heads as string[]] as const)))
/** 확장자에 맞는 값으로 시작하는지. 모르는 확장자면 맞는 것으로 본다. 문서 보안 프로그램이 암호화했거나 백신이 바꾼 파일을 가려낸다 */
export async function isWhole(file: string, name = file): Promise<boolean> {
  const ext = extname(name).toLowerCase()
  const heads = HEADS.get(ext)
  if (!heads && ext !== '.pdf') return true
  const f = await open(file, 'r')
  try {
    const { buffer, bytesRead } = await f.read(Buffer.alloc(1024), 0, 1024, 0)
    const head = buffer.subarray(0, bytesRead)
    // PDF는 앞에 다른 글자가 조금 있어도 된다
    return heads ? heads.some((h) => head.toString('hex').startsWith(h)) : head.includes('%PDF')
  } finally {
    await f.close()
  }
}

export interface Edited { file: string; sha: string; size: number; stamp: string }

/** 보내거나 받지 않고 둔 첨부. older와 odd와 often은 파일 이름, full은 기록 제목이다 */
export interface Notes { odd: Set<string>; often: Set<string>; full: Set<string>; older: Set<string> }
const many = (names: Set<string>): string => (names.size > 1 ? tr('‘{name}’ 외 {n}개를', { name: [...names][0]!, n: names.size - 1 }) : tr('‘{name}’를', { name: [...names][0]! }))
/** 설정에 보여 줄 말. older: 고친 첨부를 받을 줄 모르는 컴퓨터의 이름. 아직 버전을 모르는 컴퓨터는 null */
export function noteText(n: Notes, older: (string | null)[]): string[] {
  const out: string[] = []
  if (n.odd.size) out.push(tr('첨부 {names} 보내지 않았습니다. 파일의 형식이 달라졌습니다. 문서 보안 프로그램이나 백신이 바꾸었을 수 있습니다. 맞는 파일이면 떼었다가 다시 붙이세요.', { names: many(n.odd) }))
  if (n.often.size) out.push(tr('첨부 {names} 아직 보내지 않았습니다. 하루에 {OFTEN}번 넘게 바뀌어, 저장이 30분 멎거나 앱을 끝낼 때 보냅니다.', { names: many(n.often), OFTEN }))
  if (n.full.size) {
    const [title] = n.full as Iterable<string>
    const rest = tr('하루 동안 충돌 사본이 {COPIES}개 생겨 더 만들지 않고 미뤘습니다. 파일은 컴퓨터마다 그대로 있습니다. 필요 없는 사본을 지우면 이어서 맞춥니다.', { COPIES })
    out.push(n.full.size > 1 ? tr('‘{title}’ 외 {n}개 기록에 {rest}', { title: title!, n: n.full.size - 1, rest }) : tr('‘{title}’ 기록에 {rest}', { title: title!, rest }))
  }
  if (n.older.size && older.length) {
    const names = older.filter((x) => x !== null)
    const files = many(n.older)
    out.push(!names.length ? tr('고친 첨부 {files} 아직 보내지 않았습니다. 아직 목록을 올리지 않은 컴퓨터가 맞추기를 끝내면 보냅니다. 쓰지 않는 컴퓨터면 목록에서 빼세요.', { files })
      : names.length > 1 ? tr('고친 첨부 {files} 아직 보내지 않았습니다. ‘{name}’ 외 {n}대의 DotMemo를 업데이트하면 보냅니다. 쓰지 않는 컴퓨터면 목록에서 빼세요.', { files, name: names[0]!, n: names.length - 1 })
        : tr('고친 첨부 {files} 아직 보내지 않았습니다. ‘{name}’의 DotMemo를 업데이트하면 보냅니다. 쓰지 않는 컴퓨터면 목록에서 빼세요.', { files, name: names[0]! }))
  }
  return out
}
