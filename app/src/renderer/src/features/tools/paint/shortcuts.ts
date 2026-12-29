/**
 * 그림 편집의 단축키: 이름, 묶음, 글쇠. 하는 일은 commands.ts와 tools/에 있다.
 * 편집기 코드를 하나도 부르지 않아 설정 화면도 가볍게 읽는다. 단축키는 자판의 자리로 적어 한글 자판에서도 같다
 */
import { type KeyGroup, keyGroups, type KeyRow } from '../common/keys/model'
import { type Msg, named, original, tr, trLater } from '../../../../../shared/i18n'

/** 묶음의 이름과 차례 */
export const GROUPS = {
  tool: trLater('도구'), draw: trLater('그릴 때'), file: trLater('파일'), edit: trLater('되돌리기와 복사'), pick: trLater('고르기'), layer: trLater('레이어'), page: trLater('그림'), color: trLater('색 맞추기'), view: trLater('보기')
} as const
export interface Shortcut {
  label: Msg
  group: keyof typeof GROUPS
  /** 'Ctrl+Shift+KeyN'. 맥에서 Ctrl은 Cmd다. 첫째를 메뉴에 보인다 */
  keys: readonly string[]
}
/** 맥은 Cmd+H와 Cmd+M을 운영체제가 쓴다 */
export const SHORTCUTS = {
  swap: { label: trLater('두 색 바꾸기'), group: 'draw', keys: ['KeyX'] },
  thinner: { label: trLater('굵기 줄이기'), group: 'draw', keys: ['BracketLeft'] },
  thicker: { label: trLater('굵기 늘리기'), group: 'draw', keys: ['BracketRight'] },

  open: { label: trLater('파일 열기…'), group: 'file', keys: ['Ctrl+KeyO'] },
  create: { label: trLater('새 그림…'), group: 'file', keys: ['Ctrl+KeyN'] },
  save: { label: trLater('저장'), group: 'file', keys: ['Ctrl+KeyS'] },
  fileAs: { label: trLater('다른 이름으로 저장…'), group: 'file', keys: ['Ctrl+Shift+KeyS'] },
  close: { label: trLater('그림 닫기'), group: 'file', keys: ['Ctrl+KeyW'] },

  undo: { label: trLater('되돌리기'), group: 'edit', keys: ['Ctrl+KeyZ'] },
  redo: { label: trLater('다시 하기'), group: 'edit', keys: ['Ctrl+KeyY', 'Ctrl+Shift+KeyZ'] },
  cut: { label: trLater('잘라내기'), group: 'edit', keys: ['Ctrl+KeyX'] },
  copy: { label: trLater('복사'), group: 'edit', keys: ['Ctrl+KeyC'] },
  copyAll: { label: trLater('합친 그림 복사'), group: 'edit', keys: ['Ctrl+Shift+KeyC'] },
  paste: { label: trLater('붙여넣기'), group: 'edit', keys: ['Ctrl+KeyV'] },
  pasteNew: { label: trLater('새 그림으로 붙여넣기'), group: 'edit', keys: ['Ctrl+Alt+KeyV'] },

  all: { label: trLater('모두 고르기'), group: 'pick', keys: ['Ctrl+KeyA'] },
  none: { label: trLater('고르기 풀기'), group: 'pick', keys: ['Ctrl+KeyD'] },
  invert: { label: trLater('고른 곳 뒤집기'), group: 'pick', keys: ['Ctrl+KeyI'] },
  erase: { label: trLater('고른 곳 지우기'), group: 'pick', keys: ['Delete', 'Backspace'] },
  flood: { label: trLater('주 색으로 채우기'), group: 'pick', keys: ['Shift+Backspace', 'Shift+Delete'] },
  crop: { label: trLater('고른 곳으로 자르기'), group: 'pick', keys: ['Ctrl+Shift+KeyX'] },

  newLayer: { label: trLater('새 레이어'), group: 'layer', keys: ['Ctrl+Shift+KeyN'] },
  copyLayer: { label: trLater('레이어 복제'), group: 'layer', keys: ['Ctrl+Shift+KeyD'] },
  merge: { label: trLater('아래와 합치기'), group: 'layer', keys: ['Ctrl+Shift+KeyE', 'Ctrl+KeyM'] },
  flatten: { label: trLater('모두 합치기'), group: 'layer', keys: ['Ctrl+Shift+KeyF'] },

  resize: { label: trLater('그림 크기…'), group: 'page', keys: ['Ctrl+KeyR'] },
  canvas: { label: trLater('바탕 크기…'), group: 'page', keys: ['Ctrl+Shift+KeyR'] },
  right: { label: trLater('오른쪽으로 90도'), group: 'page', keys: ['Ctrl+Alt+ArrowRight'] },
  left: { label: trLater('왼쪽으로 90도'), group: 'page', keys: ['Ctrl+Alt+ArrowLeft'] },

  curves: { label: trLater('곡선'), group: 'color', keys: ['Ctrl+Shift+KeyM'] },
  levels: { label: trLater('레벨'), group: 'color', keys: ['Ctrl+KeyL'] },
  hue: { label: trLater('색조와 채도'), group: 'color', keys: ['Ctrl+Shift+KeyU'] },
  mono: { label: trLater('흑백'), group: 'color', keys: ['Ctrl+Shift+KeyG'] },
  negative: { label: trLater('반전'), group: 'color', keys: ['Ctrl+Shift+KeyI'] },
  again: { label: trLater('마지막 효과 한 번 더'), group: 'color', keys: ['Ctrl+KeyF'] },

  fit: { label: trLater('그림 전체 보기'), group: 'view', keys: ['Ctrl+Digit0'] },
  real: { label: trLater('실제 크기'), group: 'view', keys: ['Ctrl+Digit1'] },
  larger: { label: trLater('크게@@화면'), group: 'view', keys: ['Ctrl+Equal', 'Ctrl+Shift+Equal'] },
  smaller: { label: trLater('작게@@화면'), group: 'view', keys: ['Ctrl+Minus'] },
  help: { label: trLater('단축키와 화면 안내'), group: 'view', keys: ['Shift+Slash'] }
} as const satisfies Record<string, Shortcut>

/** 도구를 고르는 글쇠. 같은 글쇠를 다시 누르면 다음 도구로 넘어간다 */
export const TOOL_KEYS = {
  rect: { label: trLater('네모로 고르기'), key: 'S' },
  oval: { label: trLater('타원으로 고르기'), key: 'S' },
  lasso: { label: trLater('올가미'), key: 'S' },
  poly: { label: trLater('다각형으로 고르기'), key: 'S' },
  wand: { label: trLater('색으로 고르기'), key: 'S' },
  crop: { label: trLater('자르기'), key: 'C' },
  move: { label: trLater('옮기기'), key: 'M' },
  moveEdge: { label: trLater('테두리만 옮기기'), key: 'M' },
  brush: { label: trLater('붓'), key: 'B' },
  pencil: { label: trLater('연필'), key: 'P' },
  eraser: { label: trLater('지우개'), key: 'E' },
  stamp: { label: trLater('복제 도장'), key: 'L' },
  fill: { label: trLater('채우기'), key: 'F' },
  gradient: { label: trLater('그러데이션'), key: 'G' },
  text: { label: trLater('글'), key: 'T' },
  shape: { label: trLater('도형'), key: 'O' },
  pick: { label: trLater('스포이트'), key: 'K' },
  hand: { label: trLater('손'), key: 'H' }
} as const

/** 글쇠 하나를 여러 도구가 나눠 쓰면 한 줄로 적는다 */
const SHARED: Record<string, Msg> = { S: trLater('고르기. 누를 때마다 네모, 타원, 올가미, 다각형, 색으로'), M: trLater('옮기기. 한 번 더 누르면 고른 테두리만') }
const tools = (): KeyRow[] => {
  const all = Object.values(TOOL_KEYS)
  return [
    ...[...new Set(all.map((t) => t.key))].map((key) => {
      const same = all.filter((t) => t.key === key)
      return { label: tr(SHARED[key] ?? same[0]!.label), keys: [key], words: same.flatMap((t) => [tr(t.label), original(t.label)]).join(' ') }
    }),
    { label: tr('같은 글쇠의 앞 도구로'), keys: ['Shift+S', 'Shift+M'] }
  ]
}
/** 명령이 아니라 누르고 있거나, 하던 일에 따라 듣는 글쇠 (keys.ts, tools/, tasks/, view/Layers.tsx) */
const MORE: Record<'draw' | 'layer', readonly { label: Msg; keys: readonly string[] }[]> = {
  draw: [
    { label: trLater('누르는 동안 손'), keys: ['Space'] },
    { label: trLater('하던 일 마치기'), keys: ['Enter'] },
    { label: trLater('하던 일 그만두기'), keys: ['Esc'] },
    { label: trLater('다각형의 마지막 꼭짓점 지우기'), keys: ['Backspace'] },
    { label: trLater('옮기기 도구로 1점씩, 10점씩'), keys: ['← ↑ → ↓', 'Shift+← ↑ → ↓'] }
  ],
  layer: [
    { label: trLater('목록에서 위와 아래 레이어로'), keys: ['↑', '↓'] },
    { label: trLater('레이어를 위로, 아래로'), keys: ['Alt+↑', 'Alt+↓'] },
    { label: trLater('레이어 이름 바꾸기'), keys: ['F2'] }
  ]
}
export const paintKeys = (): KeyGroup[] => keyGroups(GROUPS, SHORTCUTS, { tool: tools(), draw: named(MORE.draw), layer: named(MORE.layer) })
