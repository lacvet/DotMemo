/** 도구의 옵션. 화면에 보이는 모양은 view/Options.tsx가 이 표를 읽어 만든다 */
import { type Size, SIZES } from '../../common/annotate/model'
import type { Combine } from '../vendor/selection-mask'
import { type Msg, trLater } from '../../../../../../shared/i18n'

export type ShapeKind = 'box' | 'oval' | 'line' | 'arrow'
export interface Options {
  size: number
  /** 0~100 */
  hard: number
  /** 한 번 그은 것의 진하기 1~100 */
  flow: number
  /** 흔들림 줄이기 0~100 */
  steady: number
  tolerance: number
  /** 이어진 곳만 */
  near: boolean
  combine: Combine
  shape: ShapeKind
  /** 도형의 굵기 */
  line: Size
  /** 글자의 크기 */
  letter: Size
  mono: boolean
  /** 그러데이션을 둥글게 */
  round: boolean
  /** 그러데이션의 끝을 보조 색 대신 비치게 */
  clear: boolean
}
export const FIRST_OPTIONS: Options = {
  size: 26, hard: 60, flow: 100, steady: 0, tolerance: 32, near: true, combine: 'replace', shape: 'box', line: 1, letter: 1, mono: false, round: false,
  clear: false
}
type Keys<T> = { [K in keyof Options]: Options[K] extends T ? K : never }[keyof Options]
type Range = { type: 'range'; key: Keys<number>; label: Msg; min: number; max: number; unit: string }
type Choice<K extends keyof Options> = { type: 'choice'; key: K; label: Msg; options: readonly { value: Options[K]; label: Msg }[] }
export type OptionDef = Range | { [K in keyof Options]: Choice<K> }[keyof Options]
export const OPTIONS = {
  size: { type: 'range', key: 'size', label: trLater('굵기'), min: 1, max: 400, unit: 'px' },
  hard: { type: 'range', key: 'hard', label: trLater('단단하기'), min: 0, max: 100, unit: '%' },
  flow: { type: 'range', key: 'flow', label: trLater('진하기'), min: 1, max: 100, unit: '%' },
  steady: { type: 'range', key: 'steady', label: trLater('손떨림 줄이기'), min: 0, max: 100, unit: '' },
  tolerance: { type: 'range', key: 'tolerance', label: trLater('허용 오차'), min: 0, max: 128, unit: '' },
  near: { type: 'choice', key: 'near', label: trLater('고르는 곳'), options: [{ value: true, label: trLater('이어진 곳') }, { value: false, label: trLater('그림 전체') }] },
  combine: {
    type: 'choice', key: 'combine', label: trLater('고르는 방법'), options: [
      { value: 'replace', label: trLater('새로') }, { value: 'add', label: trLater('더하기') }, { value: 'subtract', label: trLater('빼기@@고르기') }, { value: 'intersect', label: trLater('겹친 곳') }
    ]
  },
  shape: {
    type: 'choice', key: 'shape', label: trLater('모양'), options: [
      { value: 'box', label: trLater('상자') }, { value: 'oval', label: trLater('타원') }, { value: 'line', label: trLater('선') }, { value: 'arrow', label: trLater('화살표') }
    ]
  },
  line: { type: 'choice', key: 'line', label: trLater('굵기'), options: SIZES },
  letter: { type: 'choice', key: 'letter', label: trLater('글자 크기'), options: [{ value: 0, label: trLater('작게') }, { value: 1, label: trLater('보통') }, { value: 2, label: trLater('크게') }] },
  mono: { type: 'choice', key: 'mono', label: trLater('글꼴'), options: [{ value: false, label: trLater('기본') }, { value: true, label: trLater('고정폭') }] },
  round: { type: 'choice', key: 'round', label: trLater('모양'), options: [{ value: false, label: trLater('곧게') }, { value: true, label: trLater('둥글게') }] },
  clear: { type: 'choice', key: 'clear', label: trLater('끝의 색'), options: [{ value: false, label: trLater('보조 색으로') }, { value: true, label: trLater('비치게') }] }
} as const satisfies Record<string, OptionDef>
export type OptionId = keyof typeof OPTIONS
