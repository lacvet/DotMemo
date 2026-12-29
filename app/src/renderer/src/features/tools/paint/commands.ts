/** 메뉴와 단축키가 함께 쓰는 일의 표. 단축키가 있는 것의 이름과 글쇠는 shortcuts.ts에 있다 */
import {
  ClipboardCopy, ClipboardPaste, Crop, Download, Eraser, FilePlus, FlipHorizontal2, FlipVertical2, FolderOpen, Image, ImageDown, ImagePlus, Layers, type LucideIcon,
  Maximize2, Merge, Minimize2, NotebookPen, NotebookText, PaintBucket, RotateCcw, RotateCw, Scan, Scissors, SquareDashed, X
} from 'lucide-react'
import { prompt } from '../../../ui'
import { openHelp } from '../common/Help'
import { plainKey } from '../common/keys/model'
import { closeFile, copyPicture, copyPiece, openAsLayer, openFiles, pastePicture } from './actions'
import { saveFile, saveFileAs } from './exporting'
import { saveFirst } from './first'
import { placePicture, putPicture } from './saving'
import { SHORTCUTS as K } from './shortcuts'
import { fitNow, layerNow, paint, setOptions, swapInks, usePaint } from './store'
import { openFx, repeatFx } from './view/fx'
import { newPicture } from './view/NewPicture'
import { askSize } from './view/SizeDialogs'
import { zoomStep, zoomTo } from './view/zoom'
import { type Msg, tr, trLater } from '../../../../../shared/i18n'

export interface Command {
  label: Msg
  icon?: LucideIcon
  /** 'Ctrl+Shift+KeyN'. 맥에서 Ctrl은 Cmd다 */
  keys?: readonly string[]
  /** 고른 곳이 있어야 한다 */
  sel?: true
  /** 연 그림이 없어도 된다 */
  always?: true
  run(): unknown
}
const { files, layers, select, page, notes, pour } = paint.send
const now = usePaint.getState
const active = (fn: (id: number) => unknown) => (): unknown => fn(now().doc!.active)
const size = (by: number) => (): void => {
  const { size: n } = now().opts
  setOptions({ size: Math.max(1, Math.min(400, n + by * Math.max(1, Math.round(n * 0.12)))) })
}
async function ask(title: string, initial: string, fn: (n: number) => unknown): Promise<void> {
  const text = await prompt({ title, message: tr('1부터 200까지의 점(px)으로 적습니다.'), initial, confirmLabel: tr('바꾸기@@크기') })
  const n = Math.round(Number(text))
  if (n >= 1) fn(Math.min(200, n))
}
/** 고른 곳을 주 색으로 채운다 */
const flood = (): void => {
  const { sel } = now().doc!
  if (sel) void pour.flood(now().ink)
}
export const COMMANDS = {
  open: { ...K.open, icon: FolderOpen, always: true, run: () => openFiles().then(() => {}) },
  create: { ...K.create, icon: FilePlus, always: true, run: newPicture },
  save: { ...K.save, run: saveFirst },
  put: { label: trLater('기록의 그림 바꾸기'), icon: NotebookPen, run: putPicture },
  place: { label: trLater('기록에 붙이기…'), icon: NotebookText, run: placePicture },
  file: { label: trLater('파일로 저장'), icon: Download, run: saveFile },
  fileAs: { ...K.fileAs, icon: ImageDown, run: saveFileAs },
  close: { ...K.close, icon: X, run: () => closeFile(now().doc!.file) },
  undo: { ...K.undo, run: files.undo },
  redo: { ...K.redo, run: files.redo },
  cut: { ...K.cut, icon: Scissors, run: () => copyPiece(true) },
  copy: { ...K.copy, icon: ClipboardCopy, run: () => copyPiece(false) },
  copyAll: { ...K.copyAll, icon: ClipboardCopy, run: copyPicture },
  paste: { ...K.paste, icon: ClipboardPaste, always: true, run: () => pastePicture(false) },
  pasteNew: { ...K.pasteNew, icon: ClipboardPaste, always: true, run: () => pastePicture(true) },

  all: { ...K.all, icon: SquareDashed, run: select.all },
  none: { ...K.none, icon: X, sel: true, run: select.none },
  invert: { ...K.invert, run: select.invert },
  grow: { label: trLater('고른 곳 넓히기…'), icon: Maximize2, sel: true, run: () => ask(tr('얼마나 넓힐까요?'), '4', select.grow) },
  shrink: { label: trLater('고른 곳 좁히기…'), icon: Minimize2, sel: true, run: () => ask(tr('얼마나 좁힐까요?'), '4', (n) => select.grow(-n)) },
  soften: { label: trLater('가장자리 부드럽게…'), sel: true, run: () => ask(tr('얼마나 부드럽게 할까요?'), '6', select.soften) },
  shape: { label: trLater('레이어 모양으로 고르기'), icon: Layers, run: active(select.layer) },
  erase: { ...K.erase, icon: Eraser, sel: true, run: () => select.erase() },
  flood: { ...K.flood, icon: PaintBucket, sel: true, run: flood },
  crop: { ...K.crop, icon: Crop, sel: true, run: () => page.crop(null) },

  resize: { ...K.resize, icon: Scan, run: () => askSize('picture') },
  canvas: { ...K.canvas, icon: Scan, run: () => askSize('canvas') },
  right: { ...K.right, icon: RotateCw, run: () => page.turn(1) },
  left: { ...K.left, icon: RotateCcw, run: () => page.turn(3) },
  half: { label: trLater('180도 돌리기'), icon: RotateCw, run: () => page.turn(2) },
  flipH: { label: trLater('좌우 뒤집기'), icon: FlipHorizontal2, run: () => page.flip(true) },
  flipV: { label: trLater('위아래 뒤집기'), icon: FlipVertical2, run: () => page.flip(false) },
  insert: { label: trLater('파일을 레이어로 넣기…'), icon: ImagePlus, run: openAsLayer },

  newLayer: { ...K.newLayer, icon: Layers, run: layers.add },
  copyLayer: { ...K.copyLayer, run: active(layers.copy) },
  merge: { ...K.merge, icon: Merge, run: active(layers.mergeDown) },
  flatten: { ...K.flatten, icon: Merge, run: layers.flatten },
  dots: { label: trLater('글과 도형을 그림으로 바꾸기'), icon: Image, run: active(notes.flatten) },

  curves: { ...K.curves, run: () => openFx('curves') },
  levels: { ...K.levels, run: () => openFx('levels') },
  hue: { ...K.hue, run: () => openFx('hue') },
  mono: { ...K.mono, run: () => openFx('mono') },
  negative: { ...K.negative, run: () => openFx('invert') },
  again: { ...K.again, run: repeatFx },

  fit: { ...K.fit, run: fitNow },
  real: { ...K.real, run: () => zoomTo(1) },
  help: { ...K.help, always: true, run: openHelp },
  larger: { ...K.larger, run: () => zoomStep(true) },
  smaller: { ...K.smaller, run: () => zoomStep(false) },
  swap: { ...K.swap, run: swapInks },
  thinner: { ...K.thinner, run: size(-1) },
  thicker: { ...K.thicker, run: size(1) }
} as const satisfies Record<string, Command>
export type CommandId = keyof typeof COMMANDS

export function canDo(c: Command): boolean {
  const { doc } = now()
  return !!c.always || (!!doc && (!c.sel || !!doc.sel))
}
export const isMark = (): boolean => layerNow()?.kind === 'mark'
const BY_KEY = new Map(Object.values<Command>(COMMANDS).flatMap((c) => (c.keys ?? []).map((k) => [k, c] as const)))
export const commandFor = (key: string): Command | undefined => BY_KEY.get(key)
/** 메뉴와 도움말에 보일 글쇠 */
export const shownKey = (c: Command): string | undefined => c.keys?.[0] && plainKey(c.keys[0])
