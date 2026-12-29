/** 창 하나의 상태. 그림의 자료는 작업자에 있고 여기에는 보여 줄 것만 있다 */
import { create } from 'zustand'
import type { Finish } from '../../../../../shared/tools/alone'
import type { Into, PictureHome, Spot } from '../../../../../shared/tools/paint'
import { connect, type Remote } from './adapter'
import type { Ask, DocState, FileState, LayerState, Note } from './engine/state'
import { INKS } from '../common/annotate/model'
import { Refusal, tellError } from './refusal'
import { FIRST_OPTIONS, type Options } from './tools/options'
import type { Writing } from './tools/notes'
import type { ToolId } from './tools/types'
import type { Task } from './tasks/task'
import { fitView, keep, type Room, type Viewport } from './view/viewport'
import { tr } from '../../../../../shared/i18n'

/** step: 그 파일에 든 것이 되돌리기 목록의 어느 때인지. 다른 곳에 저장한 뒤에도 그 파일이 예전 것인지 안다 */
export type Written = Spot & { step: number | undefined }
/** 그림이 온 곳. 기록에서 왔으면 homes에 따로 있다 */
export interface Origin {
  /** 연 파일이다. 저장할 때 이름을 이어받는다 */
  named: boolean
  /** 덮어쓸 수 있는 파일: 연 원래 파일과 방금 저장한 파일 */
  spots: readonly Written[]
  /** 본문의 '/' 메뉴가 기다리는 자리 */
  into: Into | null
}
export interface PaintState {
  ready: boolean
  /** 받은 파일을 읽는 중이다 */
  coming: boolean
  /** 기록에서 오지 않은 그림의 첫 단추 */
  first: Finish
  /** 화면 캡처를 쓸 수 있다 */
  shoots: boolean
  files: FileState[]
  /** 그림이 있던 기록. 저장하면 그 자리의 그림을 바꾼다 */
  homes: ReadonlyMap<number, PictureHome>
  origins: ReadonlyMap<number, Origin>
  /** 이어 하기 파일에 적어 둔 그림. 앱이 꺼져도 이어서 한다 */
  kept: ReadonlySet<number>
  doc: DocState | null
  /** '파일/레이어' 또는 '파일' */
  thumbs: ReadonlyMap<string, ImageBitmap>
  busy: { label: string; done: number } | null
  tool: ToolId
  opts: Options
  ink: string
  back: string
  view: Viewport
  room: Room
  /** 좁은 창에서 오른쪽 판을 띄웠는지 */
  panels: boolean
  /** 그림 아래에 떠 있는 일 */
  task: Task | null
  /** 그림 위에 쓰는 중인 글 */
  writing: Writing | null
  /** 아래 줄에 잠깐 보이는 말. 없으면 도구의 안내를 보인다 */
  say: string | null
  /** 저장하는 중이다. 그동안 고치지 못하게 한다 */
  saving: boolean
  /** 저장이 끝난 횟수. 저장 단추가 보고 한 번 움직인다 */
  done: number
}
export const usePaint = create<PaintState>(() => ({
  ready: false, coming: false, first: 'file', shoots: true, files: [], homes: new Map(), origins: new Map(), kept: new Set(), doc: null, thumbs: new Map(), busy: null, tool: 'brush', opts: FIRST_OPTIONS, ink: INKS[0].value, back: '#ffffff',
  view: { z: 1, x: 0, y: 0 }, room: { w: 0, h: 0 }, panels: false, task: null, writing: null, say: null, saving: false, done: 0
}))
const { getState: now, setState: set } = usePaint
/** 문서마다 보던 자리 */
const seen = new Map<number, Viewport>()

export const paint: Remote = connect(hear).paint
let answer: (ask: Ask) => Promise<unknown> = () => Promise.reject(new Error(tr('이어 하기를 맡은 곳이 없습니다.')))
/** 작업자의 부탁을 들어줄 것 */
export const answerWith = (f: typeof answer): void => { answer = f }

function hear(n: Note): void {
  if (n.type === 'state') {
    const { doc, view, room } = now()
    const next = n.doc
    set({ files: n.files, doc: next, ...(next?.file !== doc?.file && { say: null }) })
    if (!next) return
    if (next.file !== doc?.file) {
      if (doc) seen.set(doc.file, view)
      look(seen.get(next.file) ?? fitView(next, room))
    } else if (next.w !== doc.w || next.h !== doc.h) look(fitView(next, room))
  } else if (n.type === 'thumb') {
    const key = n.layer === undefined ? `${n.file}` : `${n.file}/${n.layer}`
    now().thumbs.get(key)?.close()
    set({ thumbs: new Map(now().thumbs).set(key, n.image) })
  } else if (n.type === 'busy') set({ busy: n.label === null ? null : { label: n.label, done: n.done } })
  else if (n.type === 'ask') {
    const { id, ask } = n
    answer(ask).then((v) => paint.send.desk.given(id, v), (e: unknown) => paint.send.desk.given(id, undefined, e instanceof Error ? e.message : String(e)))
  } else tellError(n.bug ? new Error(n.message) : new Refusal(n.message))
}
/** 보는 자리를 바꾸고 작업자에게도 알린다. 작업자는 화면의 실제 점으로 센다 */
export function look(v: Viewport): void {
  const { doc, room } = now()
  const view = doc ? keep(v, doc, room) : v
  set({ view })
  const k = devicePixelRatio
  void paint.send.desk.view({ z: view.z * k, x: view.x * k, y: view.y * k })
}
export function fitNow(): void {
  const { doc, room } = now()
  if (doc) look(fitView(doc, room))
}
export const layerNow = (d: DocState | null = now().doc): LayerState | undefined => d?.layers.find((l) => l.id === d.active)
export const setOptions = (o: Partial<Options>): void => set({ opts: { ...now().opts, ...o } })
export const swapInks = (): void => set({ ink: now().back, back: now().ink })
