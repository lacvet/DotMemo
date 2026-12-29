/** 새로 넣는 것의 처음 모습. 자리와 크기는 1920×1080에서 정하고 화면에 맞춰 줄인다 */
import type { NewClip } from './edits'
import { type Cover, type Clip, longOf, type Project } from './model'
import { FRAME, grid, gridDown, SECOND } from './time'
import { type Lang, lang } from '../../../../../../shared/i18n'

export type Fresh = 'zoom' | Cover['kind'] | 'arrow' | 'title' | 'end' | 'caption'
/** 아직 고쳐 쓰지 않은 글. 내보내기 전에 남아 있으면 알린다. 프로젝트에 저장되므로 글 묶음에 두지 않는다 */
const BLANK = {
  arrow: { ko: '여기를 누릅니다', en: 'Click here', ja: 'ここを押します', 'zh-Hans': '点击这里', vi: 'Nhấn vào đây' },
  title: { ko: '제목을 쓰세요', en: 'Type a title', ja: 'タイトルを入力', 'zh-Hans': '输入标题', vi: 'Nhập tiêu đề' },
  end: { ko: '감사합니다', en: 'Thank you', ja: 'ありがとうございました', 'zh-Hans': '谢谢观看', vi: 'Xin cảm ơn' },
  caption: { ko: '자막을 쓰세요', en: 'Type a caption', ja: '字幕を入力', 'zh-Hans': '输入字幕', vi: 'Nhập phụ đề' }
} as const satisfies Record<string, Record<Lang, string>>
type Blank = keyof typeof BLANK
export const blank = (kind: Blank): string => BLANK[kind][lang()]
/** 화면의 언어를 바꾼 뒤에도 앞서 넣은 것을 알아본다 */
export const isBlank = (kind: string, text: string): boolean => kind in BLANK && Object.values<string>(BLANK[kind as Blank]).includes(text)
const LONG: Record<Fresh, number> = { zoom: 4, hide: 4, blur: 4, mosaic: 4, spot: 4, arrow: 3, title: 4, end: 3, caption: 2.5 }
/** 이보다 짧게는 넣지 않는다 */
const LEAST = SECOND / 2

/** 영상의 끝을 넘지 않게 놓는다. 끝에서 넣으면 조금 앞에서 시작한다 */
export function span(p: Project, t: number, long: number): { at: number; long: number } {
  const end = longOf(p)
  const want = grid(long)
  const at = Math.max(0, Math.min(gridDown(t), end - Math.min(want, LEAST * 2)))
  return { at, long: Math.max(FRAME, Math.min(want, Math.max(end - at, end ? 0 : want))) }
}
/** aim: 눈여겨볼 자리(커서가 있던 곳). 없으면 화면의 가운데 */
export function fresh(p: Project, kind: Fresh, t: number, aim: { x: number; y: number } | null = null): NewClip {
  const time = span(p, t, LONG[kind] * SECOND)
  const spot = (x: number, y: number): { x: number; y: number } => ({ x: Math.round((x / 1920) * p.w), y: Math.round((y / 1080) * p.h) })
  if (kind === 'zoom') return { ...time, kind, ...(aim ?? spot(960, 540)), scale: 1.6 }
  if (kind === 'caption') return { ...time, kind, text: blank('caption') }
  if (kind === 'title' || kind === 'end') return { ...time, kind, text: blank(kind) }
  if (kind === 'arrow') {
    const tip = aim ?? spot(1040, 460)
    // 꼬리가 화면 밖으로 나가지 않는 쪽에 둔다
    const by = spot(150, 190)
    const tail = { tailX: tip.x + (tip.x > p.w * 0.7 ? -by.x : by.x), tailY: tip.y + (tip.y > p.h * 0.65 ? -by.y : by.y) }
    return { ...time, kind, text: blank('arrow'), ...tip, ...tail }
  }
  const size = spot(520, 260)
  return { ...time, kind, ...spot(700, 410), w: Math.max(1, size.x), h: Math.max(1, size.y) }
}
/** 고쳐 쓰지 않은 글의 수 */
export const blanksIn = (p: Project): number =>
  p.tracks.filter((t) => !t.off).flatMap((t) => t.clips as Clip[]).filter((c) => 'text' in c && isBlank(c.kind, c.text)).length
