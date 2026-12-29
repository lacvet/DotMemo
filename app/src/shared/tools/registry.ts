/**
 * 도구 등록 표. 주 프로세스, preload, 화면이 함께 읽으므로 글과 이름만 둔다.
 * 코드는 main/tools/<id>/와 renderer의 features/tools/<id>/에서 쓸 때 읽는다.
 * 도구를 더할 때는 ToolApis와 TOOL_TABLE에 한 묶음씩 적는다. IPC, 명령, 단축키, 설정, 메뉴는 이 표를 읽는다.
 */
import { type Msg, trLater } from '../i18n'
import type { CommandDef } from '../commands'
import type { ToolAlone } from './alone'
import { CAPTURE_API, CAPTURE_READY, CAPTURE_SLOW, type CaptureApi } from './capture'
import { CLIPS_API, CLIPS_KEY, CLIPS_ON, CLIPS_PERIOD, CLIPS_SEP, type ClipsApi, DEFAULT_PERIOD, CLIPS_PICTURES, CLIPS_MOBILE } from './clips'
import { PAINT_API, type PaintApi } from './paint'
import { OPEN_RECORD, RECORD_API, RECORD_WHEN_LOCKED, type RecordApi } from './record'
import { OPEN_STEPS, SHOT_KEY, STEPS_API, STEPS_WHEN_LOCKED, type StepsApi } from './steps'
import { VIDEO_API, VIDEO_FILES, VIDEO_WHEN_LOCKED, type VideoApi } from './video'
import { HEAR_JOBS, OPEN_VOICE, TOLD_VOICE, VOICE_API, VOICE_MIC, VOICE_WHEN_LOCKED, type VoiceApi } from './voice'

/** 도구마다 IPC 계약 하나 */
export interface ToolApis {
  capture: CaptureApi
  clips: ClipsApi
  paint: PaintApi
  record: RecordApi
  steps: StepsApi
  video: VideoApi
  voice: VoiceApi
}
export type ToolId = keyof ToolApis
/** 사내 모드의 정책 파일이 끌 수 있는 것 */
export type ToolPolicy = 'capture' | 'recording' | 'video' | 'voice'
export type ToolSetting = `v5_tool_${string}`
export type ToolSettings = Record<ToolSetting, string>

export interface ToolCommand extends CommandDef {
  /** 부를 이름과 인자. 메뉴, 명령 창, 단축키가 모두 이것을 부른다. 'page'면 부르지 않고 주 창에 도구의 화면을 연다 */
  call: readonly [method: string, ...args: string[]] | 'page'
  /** 본문의 '/' 메뉴에 둔다. 찾을 때 쓰는 다른 말을 함께 적는다. 이 도구의 insert(call의 인자…, 기록)를 부른다 */
  slash?: Msg
  /** 도구의 카드에 적는 짧은 이름. 한국어는 도구 이름과 같은 끝말을 떼어 만든다 */
  short?: Msg
  /** 그 메뉴의 오른쪽에 적는 글. 없으면 찍어서 이 자리에 넣는다고 적는다 */
  slashNote?: Msg
  /** 지금 연 기록을 마지막 인자로 준다 */
  here?: true
}
/** 다른 앱을 쓰는 중에도 듣는 단축키. 조합은 설정에 저장한다. 비우면 끈다 */
export interface GlobalKey {
  setting: ToolSetting
  name: Msg
  note: Msg
  command: string
  /** 도구가 쓰는 동안에만 듣는다(ToolHost.holdKey). 다른 때는 다른 프로그램이 그 조합을 쓴다 */
  held?: true
}
export interface ToolDef {
  id: string
  name: Msg
  note: Msg
  policy?: ToolPolicy
  /** 부를 수 있는 이름 */
  api: Record<string, true>
  commands: readonly ToolCommand[]
  globalKeys: readonly GlobalKey[]
  settings: ToolSettings
  /** 앱이 잠겨 있어도 부를 수 있는 이름. 하던 일을 마치는 데 필요한 것만 둔다 */
  whenLocked?: readonly string[]
  /** 앞서 켰을 때 끝내지 못한 일. 설정에 값이 있으면 주 창이 뜬 뒤 부른다. always면 도구만 켠 때에도 부른다 */
  resume?: { setting: ToolSetting; call: string; always?: boolean }
  /** 뒤에서 이어 할 일. 이 컴퓨터의 앱 폴더 아래 folder에 파일이 남아 있으면 켠 뒤 30초에 주 프로세스가 부른다 */
  later?: { folder: string; call: string }
  /** 켠 뒤 한가할 때 미리 해 둘 일. 설정에 값이 있을 때만 주 프로세스가 부른다 */
  ready?: { setting: ToolSetting; call: string }
  /** 트레이에 늘 한 줄을 둔다. 도구가 제 줄을 내면 그것으로 바꾼다 */
  tray?: boolean
  /** 기록 없이 따로 쓰는 길. 적으면 켜는 길에 모두 붙는다 */
  alone?: ToolAlone
}
type Table = { [K in ToolId]: ToolDef & { id: K; api: { [M in keyof ToolApis[K]]: true } } }

export const TOOL_TABLE: Table = {
  capture: {
    id: 'capture',
    name: trLater('화면 캡처'),
    note: trLater('화면을 찍어 파일로 저장하거나 기록에 붙입니다.'),
    policy: 'capture',
    api: CAPTURE_API,
    commands: [
      { id: 'capture', name: trLater('화면 캡처'), category: 'tool', shortcut: '', call: ['start', 'palette'], slash: trLater('스크린샷 영역 찍기 갈무리') },
      { id: 'capture_region', name: trLater('영역 캡처'), short: trLater('영역@@찍는 방법'), category: 'tool', shortcut: '', call: ['start', 'region'] },
      { id: 'capture_window', name: trLater('창 캡처'), short: trLater('창@@찍는 방법'), category: 'tool', shortcut: '', call: ['start', 'window'], slash: trLater('스크린샷 프로그램 윈도우') },
      { id: 'capture_screen', name: trLater('화면 전체 캡처'), short: trLater('화면 전체@@찍는 방법'), category: 'tool', shortcut: '', call: ['start', 'now-screen'] },
      { id: 'capture_scroll', name: trLater('스크롤 캡처'), category: 'tool', shortcut: '', call: ['start', 'scroll'], slash: trLater('스크린샷 긴 화면 전체 페이지 이어 붙이기') },
      { id: 'capture_free', name: trLater('자유형 캡처'), category: 'tool', shortcut: '', call: ['start', 'free'] },
      { id: 'capture_last', name: trLater('지난 자리 다시 캡처'), category: 'tool', shortcut: '', call: ['start', 'now-last'], slash: trLater('스크린샷 되풀이 반복 같은 자리') },
      { id: 'capture_text', name: trLater('화면 글자 복사'), short: trLater('글자 복사'), category: 'tool', shortcut: '', call: ['startText'] },
      { id: 'capture_delay', name: trLater('몇 초 뒤 화면 캡처'), category: 'tool', shortcut: '', call: ['start', 'delay'], slash: trLater('스크린샷 메뉴 지연 타이머 3초') }
    ],
    // Ctrl+Alt+C는 워드와 맥의 '서식 복사'와 겹쳐 쓰지 않는다
    globalKeys: [
      { setting: 'v5_tool_capture_key', name: trLater('화면 캡처'), note: trLater('다른 앱을 쓰는 중에도 화면 캡처의 도구 막대를 엽니다.'), command: 'capture' },
      { setting: 'v5_tool_capture_text_key', name: trLater('화면 글자 복사'), note: trLater('다른 앱을 쓰는 중에도 고른 자리의 글자를 읽어 복사합니다.'), command: 'capture_text' }
    ],
    settings: { v5_tool_capture_key: 'Ctrl+Alt+X', v5_tool_capture_text_key: '', v5_tool_capture_plan: '', [CAPTURE_READY]: 'auto', [CAPTURE_SLOW]: '' },
    ready: { setting: 'v5_tool_capture_key', call: 'prepare' },
    alone: { command: 'capture', saves: 'pictures' }
  },
  paint: {
    id: 'paint',
    name: trLater('그림 편집'),
    note: trLater('레이어로 그림을 고치고, 배경을 지우고, 비뚤어진 사진을 바로잡습니다.'),
    api: PAINT_API,
    commands: [{ id: 'paint', name: trLater('그림 편집'), category: 'tool', shortcut: '', call: ['start'] }],
    globalKeys: [{ setting: 'v5_tool_paint_key', name: trLater('그림 편집'), note: trLater('다른 앱을 쓰는 중에도 그림 편집 창을 엽니다.'), command: 'paint' }],
    settings: { v5_tool_paint_key: '' },
    alone: { command: 'paint', saves: 'pictures', opens: { name: trLater('그림'), extensions: ['png', 'jpg', 'jpeg', 'webp', 'bmp'] }, edits: 'picture' }
  },
  record: {
    id: 'record',
    name: trLater('화면 녹화'),
    note: trLater('화면과 말소리를 영상으로 남겨 파일로 저장하거나 기록에 붙입니다.'),
    policy: 'recording',
    api: RECORD_API,
    commands: [
      { id: 'record', name: trLater('화면 녹화'), category: 'tool', shortcut: '', call: ['start', 'again'], slash: trLater('동영상 비디오 영상 찍기 레코드') },
      { id: 'record_region', name: trLater('영역 녹화'), short: trLater('영역@@찍는 방법'), category: 'tool', shortcut: '', call: ['start', 'region'] },
      { id: 'record_window', name: trLater('창 녹화'), short: trLater('창@@찍는 방법'), category: 'tool', shortcut: '', call: ['start', 'window'] },
      { id: 'record_screen', name: trLater('화면 전체 녹화'), short: trLater('화면 전체@@찍는 방법'), category: 'tool', shortcut: '', call: ['start', 'screen'] },
      { id: 'record_files', name: trLater('녹화한 파일'), category: 'tool', shortcut: '', call: 'page' }
    ],
    globalKeys: [
      { setting: 'v5_tool_record_key', name: trLater('화면 녹화'), note: trLater('다른 앱을 쓰는 중에도 녹화 막대를 열고, 찍는 중이면 끝냅니다.'), command: 'record' }
    ],
    settings: { v5_tool_record_key: '', v5_tool_record_plan: '', [OPEN_RECORD]: '' },
    whenLocked: RECORD_WHEN_LOCKED,
    resume: { setting: OPEN_RECORD, call: 'resume' },
    alone: { command: 'record', saves: 'videos' }
  },
  steps: {
    id: 'steps',
    name: trLater('절차 기록'),
    note: trLater('일하는 순서대로 화면을 찍어 단계 번호가 든 설명서로 만듭니다.'),
    policy: 'capture',
    api: STEPS_API,
    commands: [
      { id: 'steps', name: trLater('절차 기록'), category: 'tool', shortcut: '', call: ['start'] },
      {
        id: 'steps_here', name: trLater('이 기록에 절차 기록'), short: trLater('이 기록에'), category: 'tool', shortcut: '', call: ['here'], here: true,
        slash: trLater('단계 순서 설명서 매뉴얼 인수인계 화면 찍기'), slashNote: trLater('찍어서 이 기록 끝에')
      },
      { id: 'steps_files', name: trLater('끝내지 않은 절차'), category: 'tool', shortcut: '', call: 'page' }
    ],
    globalKeys: [
      { setting: 'v5_tool_steps_key', name: trLater('절차 기록'), note: trLater('다른 앱을 쓰는 중에도 절차 기록을 시작합니다. 기록하는 중이면 막대를 보입니다.'), command: 'steps' },
      // Ctrl+Shift와 숫자는 엑셀의 표시 형식과 모두 겹친다. X는 엑셀, 워드, 엣지가 쓰지 않고 왼손만으로 눌러 마우스를 놓지 않는다
      { setting: SHOT_KEY, name: trLater('절차 기록에서 한 장 찍기'), note: trLater('절차를 기록하는 동안에만 듣습니다. 멈추거나 끝내면 이 조합은 다시 다른 앱의 것입니다.'), command: 'steps', held: true }
    ],
    settings: { v5_tool_steps_key: '', [SHOT_KEY]: 'Ctrl+Shift+X', [OPEN_STEPS]: '' },
    whenLocked: STEPS_WHEN_LOCKED,
    resume: { setting: OPEN_STEPS, call: 'resume' },
    alone: { command: 'steps' }
  },
  video: {
    id: 'video',
    name: trLater('동영상 편집'),
    note: trLater('영상을 자르고 이어 붙이고, 가리기와 글과 자막을 넣어 새 영상으로 만듭니다.'),
    policy: 'video',
    api: VIDEO_API,
    commands: [{ id: 'video', name: trLater('동영상 편집'), category: 'tool', shortcut: '', call: ['start'] }],
    globalKeys: [{ setting: 'v5_tool_video_key', name: trLater('동영상 편집'), note: trLater('다른 앱을 쓰는 중에도 동영상 편집 창을 엽니다.'), command: 'video' }],
    settings: { v5_tool_video_key: '' },
    whenLocked: VIDEO_WHEN_LOCKED,
    alone: { command: 'video', saves: 'videos', opens: { name: trLater('영상'), extensions: VIDEO_FILES } }
  },
  // 켜 두는 동안 모으는 도구라 따로 켜는 길(alone)이 없다
  clips: {
    id: 'clips',
    name: trLater('클립보드 모음'),
    note: trLater('다른 앱에서 복사한 것을 모아 두었다가 다시 찾아 씁니다.'),
    api: CLIPS_API,
    commands: [
      { id: 'clips', name: trLater('클립보드 모음'), category: 'tool', shortcut: '', call: ['open'] },
      { id: 'clips_pause', name: trLater('클립보드 모으기 멈추기'), category: 'tool', shortcut: '', call: ['pause', 'toggle'] }
    ],
    // 모으는 동안에만 듣는다. Ctrl+Alt+V는 Word의 단축키다
    globalKeys: [{ setting: CLIPS_KEY, name: trLater('클립보드 모음'), note: trLater('모으는 동안에만 씁니다.'), command: 'clips', held: true }],
    settings: { [CLIPS_KEY]: 'Ctrl+Alt+B', [CLIPS_ON]: '', [CLIPS_PERIOD]: DEFAULT_PERIOD, [CLIPS_SEP]: 'line', [CLIPS_PICTURES]: 'true', [CLIPS_MOBILE]: 'false' },
    resume: { setting: CLIPS_ON, call: 'resume', always: true },
    tray: true
  },
  // 기록에 딸린 도구라 따로 켜는 길(alone)이 없다. 글이 없으면 운영체제의 녹음기보다 나을 것이 없다
  voice: {
    id: 'voice',
    name: trLater('회의 녹음'),
    note: trLater('기록을 쓰면서 녹음하고, 줄의 시각을 누르면 그때부터 듣습니다.'),
    policy: 'voice',
    api: VOICE_API,
    commands: [
      { id: 'voice', name: trLater('회의 녹음'), category: 'tool', shortcut: '', call: ['start'], here: true, slash: trLater('녹음 녹취 음성 마이크 소리 레코드'), slashNote: trLater('이 기록에') },
      { id: 'voice_meeting', name: trLater('새 회의 기록에 녹음'), category: 'tool', shortcut: '', call: ['meet'] }
    ],
    globalKeys: [
      { setting: 'v5_tool_voice_key', name: trLater('새 회의 기록에 녹음'), note: trLater('다른 앱을 쓰는 중에도 새 회의 기록을 만들고 녹음합니다. 녹음하는 중이면 그 기록을 엽니다.'), command: 'voice_meeting' }
    ],
    settings: { v5_tool_voice_key: '', [OPEN_VOICE]: '', [TOLD_VOICE]: '', [VOICE_MIC]: '' },
    whenLocked: VOICE_WHEN_LOCKED,
    resume: { setting: OPEN_VOICE, call: 'resume' },
    later: { folder: HEAR_JOBS, call: 'wake' }
  }
}
export const TOOLS: readonly ToolDef[] = Object.values(TOOL_TABLE)

/** 표를 쓰는 곳마다 필요한 모양으로 편다 */
export const apiShapeOf = (tools: readonly ToolDef[]): Record<string, Record<string, true>> => Object.fromEntries(tools.map((t) => [t.id, t.api]))
/** 파일로 저장하는 도구에는 저장 폴더와 첫 단추를 적는 칸이 저절로 붙는다 */
export const dirKey = (id: string): ToolSetting => `v5_tool_${id}_dir`
export const firstKey = (id: string): ToolSetting => `v5_tool_${id}_first`
export const settingsOf = (tools: readonly ToolDef[]): ToolSettings =>
  Object.assign({}, ...tools.map((t) => ({ ...(t.alone?.saves && { [dirKey(t.id)]: '', [firstKey(t.id)]: '' }), ...t.settings }))) as ToolSettings
export const commandsOf = (tools: readonly ToolDef[]): ToolCommand[] => tools.flatMap((t) => t.commands)
export const globalKeysOf = (tools: readonly ToolDef[]): GlobalKey[] => tools.flatMap((t) => t.globalKeys)
/** 회사 정책이 끈 도구인지. 화면에서 숨기는 데만 쓴다. 거절은 main/tools의 문지기가 한다 */
export const isOff = (t: Pick<ToolDef, 'policy'>, off: readonly string[] | undefined): boolean => !!t.policy && !!off?.includes(t.policy)
/** 이 명령을 맡은 도구와 부를 것 */
export function toolCallOf(command: string, tools: readonly ToolDef[] = TOOLS): { tool: ToolDef; method: string; args: readonly string[] } | null {
  for (const tool of tools) {
    const c = tool.commands.find((x) => x.id === command)
    if (c) return { tool, method: c.call === 'page' ? 'page' : c.call[0], args: c.call === 'page' ? [] : c.call.slice(1) }
  }
  return null
}
