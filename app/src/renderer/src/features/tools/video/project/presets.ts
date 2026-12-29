/** 자막의 모양 견본과, 글씨체의 이름과 굵기. 한 줄을 더하면 견본이 하나 는다 */
import type { Back, CaptionStyle, Face, TitleStyle, WordWay } from './model'
import { type Msg, tr, trLater } from '../../../../../../shared/i18n'

export interface Preset {
  name: Msg
  style: CaptionStyle
}
export const PRESETS: readonly Preset[] = [
  { name: trLater('기본'), style: {} },
  { name: trLater('윤곽선'), style: { back: 'outline', weight: 'bold' } },
  { name: trLater('그림자'), style: { back: 'shadow', weight: 'bold' } },
  { name: trLater('강조색 띠'), style: { back: 'band', under: '#4a57d2' } },
  { name: trLater('밝은 판'), style: { color: '#1d2238', under: '#ffffff' } },
  { name: trLater('큰 글씨'), style: { face: 'heavy', size: 1.5, back: 'outline', color: '#ffe45c' } },
  { name: trLater('손글씨'), style: { face: 'hand', color: '#3b2f1e', under: '#fff1c9' } },
  { name: trLater('명조'), style: { face: 'serif', back: 'shadow' } }
]
/** 견본이 바꾸지 않는 것: 자리와 나타나는 모습 */
export const lookOf = ({ place: _, motion: __, ...look }: CaptionStyle): CaptionStyle => look

/** 말하는 낱말의 모양. 첫째는 강조하지 않는 것이다 */
export const WORD_NAMES: readonly { how: WordWay | undefined; name: Msg }[] = [
  { how: undefined, name: trLater('없음') }, { how: 'color', name: trLater('색') }, { how: 'plate', name: trLater('판') }, { how: 'grow', name: trLater('크게') }, { how: 'sofar', name: trLater('말한 데까지') }
]
/** 말하는 낱말의 색. 첫째가 정하지 않았을 때의 색이다. deep: 밝은 바탕에 짙은 글씨로 쓴 자막에서 쓴다 */
export const WORD_COLORS: readonly { value: string; deep: string; name: Msg }[] = [
  { value: '#ffe45c', deep: '#b45309', name: trLater('노랑') }, { value: '#7ee8c7', deep: '#0f766e', name: trLater('민트') },
  { value: '#ff9d8a', deep: '#c2341d', name: trLater('산호') }, { value: '#a9b8ff', deep: '#4f46e5', name: trLater('연보라') }
]

/** 고딕은 앱의 글꼴이라 칸이 없다 */
export const FACE_NAMES: Record<Face, { name: Msg; font: Msg }> = {
  round: { name: trLater('둥근 글씨'), font: trLater('주아') },
  heavy: { name: trLater('굵은 제목'), font: trLater('검은고딕') },
  hand: { name: trLater('손글씨'), font: trLater('감자꽃') },
  serif: { name: trLater('명조'), font: trLater('고운바탕') }
}
export const BACK_NAMES: Record<Back | 'plate', Msg> = { plate: trLater('판'), band: trLater('띠'), outline: trLater('윤곽선'), shadow: trLater('그림자'), none: trLater('없음') }
/** 굵기가 하나뿐인 글씨체 */
export const isSingle = (s: TitleStyle): boolean => !s.local && (s.face === 'round' || s.face === 'heavy' || s.face === 'hand')
/** 고를 수 있는 굵기. 정하지 않은 것(base)이 제목은 굵게, 자막은 보통이다. 명조의 보통은 굵은 것으로 그린다 */
export function weightsFor(s: TitleStyle, title: boolean): { value: 'light' | 'base' | 'bold'; label: string }[] {
  if (isSingle(s)) return []
  if (title || (s.face === 'serif' && !s.local)) return [{ value: 'light', label: tr('가늘게') }, { value: 'base', label: tr('굵게') }]
  return [{ value: 'light', label: tr('가늘게') }, { value: 'base', label: tr('보통') }, { value: 'bold', label: tr('굵게') }]
}
