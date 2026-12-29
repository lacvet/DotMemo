import { expect, it } from 'vitest'
import { keepOldLook, OLD_LOOK } from '../../../src/shared/settings'

it('5.0~5.2를 쓰던 사람의 모양만 지킨다. 5.10과 5.20은 옛 버전이 아니다', () => {
  for (const v of ['5.0.0', '5.1.3', '5.2.0']) expect(keepOldLook({ last_seen_version: v }), v).toEqual(OLD_LOOK)
  for (const v of ['5.3.0', '5.9.0', '5.10.0', '5.11.2', '5.20.0', '15.1.0', '6.0.0', '']) expect(keepOldLook({ last_seen_version: v }), v).toEqual({})
  expect(keepOldLook({ last_seen_version: '5.2.0', v5_theme_dark: 'Colorful' })).not.toHaveProperty('v5_theme_dark')
})
