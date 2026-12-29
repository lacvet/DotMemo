/** 주석 창의 레이어(v1)와 그림 편집의 레이어를 서로 바꾼다. 그림 편집에만 있는 것을 쓰지 않았으면 주석 창에서도 다시 고칠 수 있다 */
import { KINDS, titleOf } from '../common/annotate/kinds'
import type { Layer as Mark } from '../common/annotate/model'
import type { Doc, MarkLayer, PixelLayer } from './model'
import { tr } from '../../../../../shared/i18n'

/** 파일에 적히고 marksOf가 견주는 이름이라 언어를 따르지 않는다. 보일 때 옮긴다(shownName) */
export const BASE_NAME = '바탕'
export const shownName = (name: string): string => (name === BASE_NAME ? tr('바탕@@레이어') : name)

export function layerFrom(m: Mark, id: number, unit: number): MarkLayer {
  const { name, hidden, locked, opacity, ...mark } = m
  // 가리기는 비치지 않는다
  const seen = KINDS[m.kind].hides ? 1 : (opacity ?? 1)
  return { kind: 'mark', id, name: name ?? titleOf(m), hidden: !!hidden, locked: !!locked, opacity: seen, blend: 'normal', mark, unit, turn: 0 }
}
/** 바탕과 그 위의 주석. 주석 창이 모르는 것이 있으면 null */
export function marksOf<T>(d: Doc<T>): { base: PixelLayer<T>; marks: Mark[]; unit: number } | null {
  const [base, ...rest] = d.layers
  const first = rest[0]
  if (base?.kind !== 'pixels' || first?.kind !== 'mark') return null
  if (base.name !== BASE_NAME || base.hidden || base.locked || base.opacity !== 1 || base.blend !== 'normal') return null
  const { unit } = first
  const plain = rest.filter((l): l is MarkLayer => l.kind === 'mark' && !l.turn && l.blend === 'normal' && l.opacity > 0 && l.unit === unit)
  if (plain.length !== rest.length || unit < 0.1 || unit > 100) return null
  const marks = plain.map(({ id, mark: { group: _, ...mark }, name, hidden, locked, opacity }): Mark => ({
    ...mark, id, ...(name !== titleOf(mark) && { name }), ...(hidden && { hidden }), ...(locked && { locked }), ...(opacity !== 1 && { opacity })
  }))
  return { base, marks: grouped(marks, plain), unit }
}
/** 묶음은 목록에서 이어져 있어야 한다. 흩어졌으면 푼다 */
function grouped(marks: Mark[], from: readonly MarkLayer[]): Mark[] {
  const groups = from.map((l) => l.mark.group)
  const whole = new Set(groups.filter((g) => {
    const at = groups.flatMap((x, i) => (g !== undefined && x === g ? [i] : []))
    return at.length > 1 && at.at(-1)! - at[0]! === at.length - 1
  }))
  return marks.map((m, i) => (whole.has(groups[i]) && groups[i] !== undefined ? { ...m, group: groups[i] } : m))
}
