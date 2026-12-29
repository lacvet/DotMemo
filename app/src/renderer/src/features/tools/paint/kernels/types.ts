/** 조정과 효과. 하나를 더하려면 파일 하나를 만들고 kernels/index.ts의 표에 한 줄을 넣는다 */
import type { Msg } from '../../../../../../shared/i18n'
import type { Sheet } from './sheet'

export interface Param {
  key: string
  label: Msg
  min: number
  max: number
  first: number
  unit?: string
}
export interface Setting {
  n: Readonly<Record<string, number>>
  /** 곡선의 점. 0~255 */
  curve: readonly (readonly [x: number, y: number])[]
  /** 테두리처럼 색을 쓰는 것은 주 색을 쓴다 */
  ink: string
}
export interface Kernel {
  id: string
  name: Msg
  /** 조정, 기본 효과, 더 많은 효과 */
  kind: 'adjust' | 'effect' | 'more'
  params: readonly Param[]
  /** 목록의 작은 그림에 쓸 값. 처음 값으로는 달라지는 것이 없을 때 적는다 */
  sample?: Partial<Setting>
  /** 점 하나를 정하는 데 둘레로 이만큼을 본다(문서의 점). whole이면 그림 전체를 본다 */
  pad?(v: Setting, doc: { w: number; h: number }): number
  whole?: boolean
  /** 밝기의 분포를 함께 보인다. curve면 곡선을 끌어 고친다 */
  shows?: 'curve' | 'levels'
  /** 주 색으로 그린다. 판을 연 채로 색을 바꾸면 함께 바뀐다 */
  inked?: true
  /** 판에 한 줄로 알릴 것 */
  note?: Msg
  /** 계산한 그림. s의 점은 바꾸지 않는다 */
  run(s: Sheet, v: Setting): OffscreenCanvas
}
export const firstOf = (k: Kernel): Setting => ({ n: Object.fromEntries(k.params.map((p) => [p.key, p.first])), curve: [[0, 0], [255, 255]], ink: '#111113' })
export const mostOf = (k: Kernel): Setting => ({ ...firstOf(k), n: Object.fromEntries(k.params.map((p) => [p.key, p.max])) })
export const sampleOf = (k: Kernel): Setting => {
  const f = firstOf(k)
  return { ...f, ...k.sample, n: { ...f.n, ...k.sample?.n } }
}
