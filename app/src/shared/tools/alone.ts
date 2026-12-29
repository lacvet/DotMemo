/**
 * 도구를 기록 없이 따로 쓰는 계약.
 * 등록 표의 alone에 한 묶음을 적으면 실행 인자(--tool=<id>), 시작 메뉴, 작업 표시줄, 트레이, 메뉴 막대, Dock, 연결 프로그램, '도구' 화면에 모두 붙는다.
 * 아이콘은 칸을 두지 않는다. build/tools/<id>.svg와 <id>.ico로 정한다.
 */
import { type Msg, tr } from '../i18n'

/**
 * 어디서 켰는지. alone.command가 부르는 이름의 마지막 인자로 온다. 없으면 기록 창에서 켠 것이다.
 *   key: 전역 단축키 · alone: 실행 인자, 시작 메뉴, 트레이, 메뉴 막대, '도구' 화면
 *   file: 연결 프로그램이나 다른 도구가 파일을 넘겼다 · work: 최근 작업을 다시 열었다 · picture: 다른 도구가 그림을 넘겼다
 * file, work, picture면 ToolHost.received()로 받은 것을 가져간다.
 * 부른 약속(Promise)이 끝날 때까지는 창이 없어도 앱이 끝나지 않는다. 창을 띄우기 전에 하는 일은 그 안에서 한다.
 */
export type ToolFrom = 'key' | 'alone' | 'file' | 'work' | 'picture'

export interface ToolAlone {
  /** 켤 때 부를 명령. 이 도구의 commands 가운데 하나 */
  command: string
  /** 파일로 저장할 처음 자리. 운영체제의 그림 폴더나 비디오 폴더 아래 DotMemo. 사용자가 고른 폴더는 v5_tool_<id>_dir에 적는다. 파일로 저장하지 않는 도구면 비운다 */
  saves?: 'pictures' | 'videos'
  /** 여는 파일. 확장자는 점 없이 소문자로 적는다. '연결 프로그램' 목록에만 넣고 기본 앱은 바꾸지 않는다 */
  opens?: { name: Msg; extensions: readonly string[] }
  /** 다른 도구가 넘기는 그림을 받는다(ToolHost.editPicture). 표에 하나만 있다 */
  edits?: 'picture'
}

/** 다 만든 뒤 한 번 눌러 끝내는 일. 마지막에 고른 것이 다음의 첫 단추가 된다 */
export type Finish = 'journal' | 'file' | 'copy'
const FINISHES: readonly Finish[] = ['journal', 'file', 'copy']
type Slot = 'app' | 'key' | 'alone'
/** 단축키는 기록을 쓰다가도, 따로도 누른다. 서로의 첫 단추를 바꾸지 않게 셋으로 나눈다 */
const slotOf = (from: ToolFrom | undefined): Slot => (from === undefined || from === 'key' ? (from ?? 'app') : 'alone')
const FIRST: Record<Slot, Finish> = { app: 'journal', key: 'file', alone: 'file' }
function saved(json: string): Partial<Record<Slot, Finish>> {
  try {
    const x: unknown = JSON.parse(json || '{}')
    return typeof x === 'object' && x !== null ? x : {}
  } catch {
    return {}
  }
}
/** json: 설정 v5_tool_<id>_first의 값 */
export function firstFinish(json: string, from: ToolFrom | undefined): Finish {
  const slot = slotOf(from)
  const got = saved(json)[slot]
  return FINISHES.find((f) => f === got) ?? FIRST[slot]
}
export const keepFinish = (json: string, from: ToolFrom | undefined, chosen: Finish): string => JSON.stringify({ ...saved(json), [slotOf(from)]: chosen })

// ── 운영체제에 보이는 이름. 설치 프로그램의 바로가기와 켜진 창이 같은 값을 써야 작업 표시줄에서 하나로 묶인다 ──
export const TOOL_ARG = '--tool='
export const titleOf = (t: { name: Msg }): string => `DotMemo ${tr(t.name)}`
export const appIdOf = (base: string, t: { id: string }): string => `${base}.${t.id}`
