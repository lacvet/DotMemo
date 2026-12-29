/** 편집기 한 개의 화면 상태. ProseMirror 쪽에서 쓰고 React 오버레이가 읽는다. */
import { create, type StoreApi, type UseBoundStore } from 'zustand'

/** 화면 좌표 사각형을 언제든 다시 잴 수 있는 기준점 */
export type Anchor = () => { left: number; right: number; top: number; bottom: number } | null
export type SuggestKind = 'slash' | 'wiki' | 'block' | 'tag' | 'date' | 'due'
export interface SuggestQuery {
  kind: SuggestKind
  query: string
  /** 바꿔 넣을 범위 */
  from: number
  to: number
  /** 할 일 줄에서 친 '@'. 맡긴 사람도 고를 수 있다 */
  inTask?: boolean
}
export type Popup =
  | { type: 'block'; pos: number; anchor: Anchor }
  | { type: 'language'; pos: number; anchor: Anchor }
  | { type: 'callout'; pos: number; anchor: Anchor }
  | { type: 'math'; pos: number; anchor: Anchor }
  | { type: 'source'; pos: number; anchor: Anchor }
  | { type: 'link'; from: number; to: number; href: string; anchor: Anchor }
export interface EditorUi {
  suggest: SuggestQuery | null
  /** 자동 완성 목록이 열려 있을 때의 키 처리 */
  onKey: ((e: KeyboardEvent) => boolean) | null
  popup: Popup | null
  /** 선택이나 문서가 바뀔 때마다 오른다 */
  tick: number
  focused: boolean
  /** 마우스로 고르는 중에는 서식 막대를 띄우지 않는다 */
  selecting: boolean
  /** first: 검색에서 왔다. 처음부터 글자 그대로 찾는다 */
  find: { replace: boolean; seed: string; at: number; first?: boolean } | null
}
export type UiStore = UseBoundStore<StoreApi<EditorUi>>
export const createUi = (): UiStore => create<EditorUi>()(() => ({ suggest: null, onKey: null, popup: null, tick: 0, focused: false, selecting: false, find: null }))
