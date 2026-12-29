/** 하는 일의 표: 이름, 묶음, 단축키. 글쇠(keys.ts)와 단추의 도움말이 함께 읽는다. 단축키는 자판의 자리로 적어 한글 자판에서도 같다 */
import {
  ArrowLeftToLine, ArrowRightToLine, ArrowUpRight, Blend, Captions, ClipboardCopy, ClipboardPaste, CopyPlus, Download, EyeOff, FolderOpen, type LucideIcon, Magnet, Maximize2, Plus,
  Redo2, Replace, Scissors, SkipBack, SkipForward, StepBack, StepForward, Trash2, Type, Undo2, ZoomIn, ZoomOut
} from 'lucide-react'
import { openHelp } from '../common/Help'
import { type KeyGroup, keyGroups, plainKey } from '../common/keys/model'
import { FRAME, SECOND } from './project/time'
import {
  addTurn, copy, cut, cutAway, cutSide, erase, hideLane, hop, insert, nudge, pasteHere, pasteLook, twice, unpick, zoomAll, zoomIn, zoomOut
} from './state/acts'
import { openFind } from './state/cues'
import { newProject, openFiles } from './state/desk'
import { redo, undo } from './state/edit'
import { useMode } from './state/mode'
import { play, seek, step, toggle } from './state/screen'
import { end, headAt, useVideo } from './state/store'
import { type Msg, tr, trLater } from '../../../../../shared/i18n'

/** 묶음의 이름과 차례 */
export const GROUPS = { play: trLater('재생'), cut: trLater('자르기와 옮기기'), put: trLater('넣기'), edit: trLater('고치기'), view: trLater('시간 줄'), file: trLater('파일과 도움말') } as const
export interface Command {
  label: Msg
  group: keyof typeof GROUPS
  /** 'Ctrl+Shift+KeyN'. 맥에서 Ctrl은 Cmd다. 첫째를 화면에 보인다 */
  keys: readonly string[]
  icon?: LucideIcon
  /** 전문가 모드에서만 듣는다 */
  expert?: true
  /** 프로젝트를 열지 않았을 때도 듣는다 */
  always?: true
  /** 누르고 있으면 되풀이한다 */
  repeat?: true
  /** 글을 쓰는 칸에서도 듣는다 */
  typing?: true
  run(): unknown
}
const playing = (): boolean => useVideo.getState().playing
export const COMMANDS = {
  toggle: { label: trLater('재생과 멈춤'), group: 'play', keys: ['Space', 'KeyK'], run: toggle },
  play: { label: trLater('재생'), group: 'play', keys: ['KeyL'], run: () => (playing() ? undefined : play()) },
  back: { label: trLater('2초 전으로'), group: 'play', keys: ['KeyJ'], repeat: true, run: () => seek(headAt() - 2 * SECOND) },
  before: { label: trLater('한 장 앞'), group: 'play', icon: StepBack, keys: ['ArrowLeft'], repeat: true, run: () => step(-FRAME) },
  after: { label: trLater('한 장 뒤'), group: 'play', icon: StepForward, keys: ['ArrowRight'], repeat: true, run: () => step(FRAME) },
  before1: { label: trLater('1초 앞'), group: 'play', keys: ['Shift+ArrowLeft'], repeat: true, run: () => step(-SECOND) },
  after1: { label: trLater('1초 뒤'), group: 'play', keys: ['Shift+ArrowRight'], repeat: true, run: () => step(SECOND) },
  prev: { label: trLater('앞의 자른 자리'), group: 'play', keys: ['ArrowUp'], repeat: true, run: () => hop(-1) },
  next: { label: trLater('뒤의 자른 자리'), group: 'play', keys: ['ArrowDown'], repeat: true, run: () => hop(1) },
  first: { label: trLater('처음으로'), group: 'play', icon: SkipBack, keys: ['Home'], run: () => seek(0) },
  last: { label: trLater('끝으로'), group: 'play', icon: SkipForward, keys: ['End'], run: () => seek(end()) },

  cut: { label: trLater('나누기'), group: 'cut', icon: Scissors, keys: ['KeyS', 'Ctrl+KeyB'], run: cut },
  head: { label: trLater('여기까지 앞을 잘라내기'), group: 'cut', icon: ArrowLeftToLine, keys: ['KeyQ'], run: () => cutSide(-1) },
  tail: { label: trLater('여기부터 뒤를 잘라내기'), group: 'cut', icon: ArrowRightToLine, keys: ['KeyW'], run: () => cutSide(1) },
  erase: { label: trLater('지우기'), group: 'cut', icon: Trash2, keys: ['Delete', 'Backspace'], run: () => erase() },
  pull: { label: trLater('지우고 뒤를 당기기'), group: 'cut', keys: ['Shift+Delete', 'Shift+Backspace'], run: () => erase(true) },
  left: { label: trLater('고른 것을 한 장 앞으로'), group: 'cut', keys: ['Alt+ArrowLeft'], repeat: true, run: () => nudge(-FRAME) },
  right: { label: trLater('고른 것을 한 장 뒤로'), group: 'cut', keys: ['Alt+ArrowRight'], repeat: true, run: () => nudge(FRAME) },
  left1: { label: trLater('고른 것을 1초 앞으로'), group: 'cut', keys: ['Alt+Shift+ArrowLeft'], repeat: true, run: () => nudge(-SECOND) },
  right1: { label: trLater('고른 것을 1초 뒤로'), group: 'cut', keys: ['Alt+Shift+ArrowRight'], repeat: true, run: () => nudge(SECOND) },

  zoom: { label: trLater('확대'), group: 'put', icon: ZoomIn, keys: ['Digit1'], run: () => insert('zoom') },
  hide: { label: trLater('가리기'), group: 'put', icon: EyeOff, keys: ['Digit2'], run: () => insert('hide') },
  arrow: { label: trLater('화살표'), group: 'put', icon: ArrowUpRight, keys: ['Digit3'], run: () => insert('arrow') },
  title: { label: trLater('제목'), group: 'put', icon: Type, keys: ['Digit4'], run: () => insert('title') },
  caption: { label: trLater('자막'), group: 'put', icon: Captions, keys: ['Digit5'], run: () => insert('caption') },
  turn: { label: trLater('전환 넣기'), group: 'put', icon: Blend, keys: ['KeyT'], expert: true, run: () => addTurn() },

  undo: { label: trLater('되돌리기'), group: 'edit', icon: Undo2, keys: ['Ctrl+KeyZ'], repeat: true, run: undo },
  redo: { label: trLater('다시 하기'), group: 'edit', icon: Redo2, keys: ['Ctrl+KeyY', 'Ctrl+Shift+KeyZ'], repeat: true, run: redo },
  copy: { label: trLater('복사'), group: 'edit', icon: ClipboardCopy, keys: ['Ctrl+KeyC'], run: copy },
  away: { label: trLater('오려 두기'), group: 'edit', keys: ['Ctrl+KeyX'], run: cutAway },
  paste: { label: trLater('붙이기@@복사한 것'), group: 'edit', icon: ClipboardPaste, keys: ['Ctrl+KeyV'], run: pasteHere },
  pasteLook: { label: trLater('복사한 것의 효과와 모양만 붙이기'), group: 'edit', icon: ClipboardPaste, keys: ['Ctrl+Alt+KeyV'], expert: true, run: pasteLook },
  twice: { label: trLater('바로 뒤에 하나 더'), group: 'edit', icon: CopyPlus, keys: ['Ctrl+KeyD'], run: twice },
  find: { label: trLater('자막에서 찾아 바꾸기'), group: 'edit', icon: Replace, keys: ['Ctrl+KeyF'], expert: true, typing: true, run: openFind },
  none: { label: trLater('고르기 풀기'), group: 'edit', keys: ['Escape'], run: unpick },

  lane: { label: trLater('고른 것의 줄 숨기기와 보이기'), group: 'view', icon: EyeOff, keys: ['KeyH'], expert: true, run: hideLane },
  snap: { label: trLater('끝에 붙기'), group: 'view', icon: Magnet, keys: ['KeyN'], expert: true, run: () => useVideo.setState((x) => ({ snap: !x.snap })) },
  larger: { label: trLater('넓게 보기'), group: 'view', icon: ZoomIn, keys: ['Ctrl+Equal', 'Ctrl+Shift+Equal'], repeat: true, run: zoomIn },
  smaller: { label: trLater('좁게 보기'), group: 'view', icon: ZoomOut, keys: ['Ctrl+Minus'], repeat: true, run: zoomOut },
  whole: { label: trLater('모두 보기'), group: 'view', icon: Maximize2, keys: ['Shift+KeyZ', 'Ctrl+Digit0'], run: zoomAll },

  open: { label: trLater('영상 열기'), group: 'file', icon: FolderOpen, keys: ['Ctrl+KeyO'], always: true, run: () => openFiles() },
  create: { label: trLater('새 프로젝트'), group: 'file', icon: Plus, keys: ['Ctrl+KeyN'], always: true, run: newProject },
  out: { label: trLater('내보내기'), group: 'file', icon: Download, keys: ['Ctrl+KeyE'], run: () => useVideo.setState({ out: true }) },
  help: { label: trLater('단축키와 화면 안내'), group: 'file', keys: ['Shift+Slash'], always: true, run: openHelp }
} as const satisfies Record<string, Command>
export type CommandId = keyof typeof COMMANDS
/** 간단 모드의 넣기 막대 */
export const INSERTS = ['zoom', 'hide', 'arrow', 'title', 'caption'] as const satisfies readonly CommandId[]

const BY_KEY = new Map(Object.values<Command>(COMMANDS).flatMap((c) => c.keys.map((k) => [k, c] as const)))
export const commandFor = (key: string): Command | undefined => BY_KEY.get(key)
export const canDo = (c: Command): boolean => (!!c.always || useVideo.getState().history !== null) && (!c.expert || useMode.getState().expert)

export const keyOf = (id: CommandId): string => plainKey(COMMANDS[id].keys[0])
/** 단추에 붙일 이름과 단축키 */
export const tip = (id: CommandId): { label: string; shortcut: string } => ({ label: tr(COMMANDS[id].label), shortcut: keyOf(id) })
/** '?'와 설정의 '단축키 모음'에 보일 표. 끌 때 누르고 있는 글쇠는 위의 표에 없어 따로 적는다 */
export const videoKeys = (): KeyGroup[] => keyGroups(GROUPS, COMMANDS, { cut: [{ label: tr('누른 채 영상 위를 끌어 구간 고르기'), keys: ['Shift'], expert: true }] })
