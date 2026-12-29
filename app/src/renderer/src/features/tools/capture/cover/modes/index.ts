/** 고르는 방법의 표. 방식을 더할 때는 파일을 만들고 한 줄을 적는다 */
import type { ModeId } from '../../../../../../../shared/tools/capture-modes'
import type { Picker, Stage } from '../stage'
import { free } from './free'
import { region } from './region'
import { screen } from './screen'
import { scroll } from './scroll'
import { window } from './window'

export const PICKERS: Record<ModeId, (st: Stage) => Picker> = { region, window, screen, scroll, free }
