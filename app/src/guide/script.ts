/**
 * 장면을 적는 말. 장면 파일(chapters/)은 '무엇을 하고 무슨 자막을 낸다'만 적는다.
 * 커서의 자리, 화면이 바뀌는 때, 장면의 길이는 화면 만들기(capture/)가 실제 화면에서 얻는다.
 *
 * 자막의 표기: ‘단추 이름’은 앱에 실제로 있는 이름, [[Ctrl+N]]은 키, `글자`는 적는 글.
 */

/** 화면에서 가리킬 것. 이름으로 찾으므로 앱의 이름이 바뀌면 만들기가 멈추고 알린다 */
export interface Target {
  by: 'role' | 'label' | 'text' | 'css'
  role?: string
  name: string
  inside?: Target
  /** 이름의 일부만 맞아도 된다 */
  part?: boolean
  /** 여럿일 때 몇 번째인지. 기본은 첫째 */
  nth?: number
}
/** 요소의 왼쪽 위에서 잰 비율(0~1) 또는 px. 기본은 가운데 */
export interface Spot { x?: number; y?: number; dx?: number; dy?: number }

export type Step =
  | { do: 'click'; at: Target; spot?: Spot; times?: 2; right?: true; hold?: string; into?: { name: string; ready: Target } }
  | { do: 'point'; at: Target; spot?: Spot }
  | { do: 'type'; text: string }
  | { do: 'press'; keys: string }
  | { do: 'drag'; at: Target; to: Target; spot?: Spot; drop?: Spot }
  | { do: 'look'; at: readonly Target[] }
  | { do: 'rest'; ms: number }
  /** 앱이 하는 일이 끝나 이것이 보일 때까지 기다린다. 걸리는 시간이 컴퓨터마다 다른 일에 쓴다 */
  | { do: 'until'; at: Target }
  /** 누르면 저절로 움직이는 것. ends가 사라졌다가 다시 보일 때까지, 움직이는 모습을 차례로 담는다. 천천히 움직이는 그림은 every번에 한 번만 담는다 */
  | { do: 'watch'; at: Target; ends: Target; every?: number }
  | { do: 'scroll'; at: Target; by: number }
  /** 다음에 열리는 고르기 창이 돌려줄 것: data/files.ts의 파일 이름, 또는 shared·backup 폴더. 저장할 때는 그 폴더에 앱이 권하는 이름으로 */
  | { do: 'choose'; file: string }
  /** 그림을 [[Ctrl+V]]로 붙인다(data/files.ts의 이름). 시스템 클립보드는 쓰지 않는다 */
  | { do: 'paste'; file: string }
  /** 화면 밖에서 이 제목의 기록을 휴지통에 넣는다. gone이면 휴지통에서도 지운다 */
  | { do: 'trash'; title: string; gone: boolean }
  /** 화면에 남기지 않고 한다 */
  | { do: 'off'; steps: readonly Step[] }
  /** 다른 컴퓨터의 화면으로 바꾼다(data/work.ts의 COMPUTERS). 화면 위에 그 이름이 나온다 */
  | { do: 'pc'; name: string }
  /** 앱이 띄운 다른 창으로 옮긴다(data/work.ts의 WINDOWS). 창이 뜰 때까지 기다린다 */
  | { do: 'window'; name: string }
  /** 화면 캡처가 찍을 화면(data/files.ts의 이름). 실제 화면은 읽지 않는다 */
  | { do: 'screen'; file: string }
  /** 다른 프로그램의 창(data/work.ts의 OTHER)을 띄운다. 화면 캡처와 녹화는 이 창을 찍는다. file은 창에 보일 HTML */
  | { do: 'other'; file: string }
  /** 다른 프로그램의 창을 마우스로 by만큼 내린다. 지금 창에 바뀌는 것도 함께 담는다 */
  | { do: 'roll'; by: number; spot: Spot }
  /** 다른 프로그램을 쓰는 중에 누르는 앱의 단축키 */
  | { do: 'hotkey'; keys: string }
  /** 절차 기록에서 찍는 키를 누른다. 다른 프로그램의 창 spot 자리에 커서를 두고 누른다. 지금 창은 절차 막대여야 한다 */
  | { do: 'shoot'; keys: string; spot: Spot }
  /** 다른 프로그램에서 복사한 글. 가짜 클립보드에 담고 알린다 */
  | { do: 'copy'; text: string }
  /** 받아쓰기의 가짜 엔진과 파일을 마련한다. lines: 받아써질 줄 */
  | { do: 'speech'; lines: readonly string[] }

export interface SceneScript { say: string; steps: readonly Step[] }
export interface Chapter {
  id: string
  title: string
  /** 어떤 자료로 시작할지. empty는 처음 켠 앱이다 */
  start: 'work' | 'empty'
  /** 첫 장면 전에 화면 밖에서 할 일 */
  before: readonly Step[]
  scenes: readonly SceneScript[]
}

// ── 가리키기 ──
export const role = (r: string, name: string, inside?: Target): Target => ({ by: 'role', role: r, name, ...(inside && { inside }) })
export const button = (name: string, inside?: Target): Target => role('button', name, inside)
export const dialog = (name: string): Target => role('dialog', name)
export const field = (name: string, inside?: Target): Target => ({ by: 'label', name, ...(inside && { inside }) })
export const words = (name: string, inside?: Target): Target => ({ by: 'text', name, ...(inside && { inside }) })
/** 이름이 없는 것을 가리킬 때만 쓴다 */
export const css = (name: string, inside?: Target): Target => ({ by: 'css', name, ...(inside && { inside }) })
/** 이름의 일부로 찾는다. 수나 날짜가 붙는 단추에 쓴다 */
export const like = (t: Target): Target => ({ ...t, part: true })
export const nth = (t: Target, n: number): Target => ({ ...t, nth: n })
export const sidebar = role('navigation', '사이드바')

// ── 하기 ──
export const click = (at: Target, spot?: Spot): Step => ({ do: 'click', at, ...(spot && { spot }) })
export const doubleClick = (at: Target, spot?: Spot): Step => ({ do: 'click', at, times: 2, ...(spot && { spot }) })
export const rightClick = (at: Target): Step => ({ do: 'click', at, right: true })
export const point = (at: Target, spot?: Spot): Step => ({ do: 'point', at, ...(spot && { spot }) })
export const type = (text: string): Step => ({ do: 'type', text })
export const press = (keys: string): Step => ({ do: 'press', keys })
export const drag = (at: Target, to: Target, o: { spot?: Spot; drop?: Spot } = {}): Step => ({ do: 'drag', at, to, ...o })
/** 가리킨 것이 모두 보이게 확대한다. 비우면 화면 전체로 돌아간다 */
export const look = (...at: Target[]): Step => ({ do: 'look', at })
export const rest = (ms: number): Step => ({ do: 'rest', ms })
export const until = (at: Target): Step => ({ do: 'until', at })
export const watch = (at: Target, ends: Target, every = 1): Step => ({ do: 'watch', at, ends, every })
export const scroll = (at: Target, by: number): Step => ({ do: 'scroll', at, by })
export const choose = (file: string): Step => ({ do: 'choose', file })
export const paste = (file: string): Step => ({ do: 'paste', file })
export const trash = (title: string, gone = false): Step => ({ do: 'trash', title, gone })
export const off = (...steps: Step[]): Step => ({ do: 'off', steps })
export const pc = (name: string): Step => ({ do: 'pc', name })
/** 누르면 창의 자리와 크기가 바뀌는 단추. 바뀌는 도중은 담지 않고, ready가 보이면 name으로 옮긴다 */
export const clickInto = (at: Target, name: string, ready: Target): Step => ({ do: 'click', at, into: { name, ready } })
export const windowOf = (name: string): Step => ({ do: 'window', name })
export const screen = (file: string): Step => ({ do: 'screen', file })
export const other = (file: string): Step => ({ do: 'other', file })
export const roll = (by: number, spot: Spot): Step => ({ do: 'roll', by, spot })
export const hotkey = (keys: string): Step => ({ do: 'hotkey', keys })
export const shoot = (keys: string, spot: Spot): Step => ({ do: 'shoot', keys, spot })
export const copy = (text: string): Step => ({ do: 'copy', text })
export const speech = (...lines: string[]): Step => ({ do: 'speech', lines })

export const scene = (say: string, ...steps: Step[]): SceneScript => ({ say, steps })
export function chapter(id: string, title: string, scenes: readonly SceneScript[], o: { start?: Chapter['start']; before?: readonly Step[] } = {}): Chapter {
  return { id, title, scenes, start: o.start ?? 'work', before: o.before ?? [] }
}
