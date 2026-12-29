import type { Kernel } from './types'
import { trLater } from '../../../../../../shared/i18n'

/** 가우시안은 표준편차의 세 배 밖에서 거의 0이다 */
export const spread = (r: number): number => Math.ceil(r * 3) + 1
export const blur: Kernel = {
  id: 'blur', name: trLater('흐리게'), kind: 'effect', params: [{ key: 'far', label: trLater('반지름'), min: 0, max: 100, first: 8, unit: 'px' }],
  pad: ({ n }) => spread(n['far']!), note: trLater('개인정보를 가리는 데에는 쓰지 마세요. 흐린 글자는 되살릴 수 있습니다. ‘가리기’를 쓰세요.'),
  run: (s, { n }) => s.filtered(`blur(${s.len(n['far']!)}px)`).canvas
}
