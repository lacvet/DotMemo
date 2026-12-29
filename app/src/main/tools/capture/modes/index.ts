/** 얼린 화면에서 찍는 방식의 표. 방식을 더할 때는 파일을 만들고 한 줄을 적는다 */
import type { Choice } from '../../../../shared/tools/capture-modes'
import { all } from './all'
import { free } from './free'
import { last } from './last'
import { region } from './region'
import { screen } from './screen'
import type { Field, Mode, Taken } from './types'

const FROZEN = { region, free, screen, all, last } as const satisfies { [K in Choice['mode']]?: Mode<K> }
export type FrozenChoice = Extract<Choice, { mode: keyof typeof FROZEN }>
/** 창 고르기와 기다리기처럼 얼린 화면에서 끝나지 않는 것은 아니라고 한다 */
export const isFrozen = (c: Choice): c is FrozenChoice => Object.hasOwn(FROZEN, c.mode)
export const take = (c: FrozenChoice, field: Field): Promise<Taken> => (FROZEN[c.mode] as Mode<Choice['mode']>).take(c, field)
