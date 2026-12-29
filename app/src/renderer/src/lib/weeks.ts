/** 달력에 보이는 주차. 셈은 shared/week에 있고 여기서는 설정과 읽는 말만 다룬다 */
import { tr } from '../../../shared/i18n'
import { useMemo } from 'react'
import { weekRule, type Week, type WeekRule } from '../../../shared/week'
import { dateRange } from './format'
import { useSettings } from './queries'

/** on: 달력에 주차를 보인다. rule: 정한 기준. 꺼져 있어도 달력 줄의 첫 요일은 rule.start를 따른다 */
export function useWeeks(): { on: boolean; rule: WeekRule } {
  const s = useSettings()
  const [basis, start, firsts] = [s['v5_week_basis'], s['v5_week_start'], s['v5_week_firsts']]
  const rule = useMemo(() => weekRule({ v5_week_basis: basis, v5_week_start: start, v5_week_firsts: firsts }), [basis, start, firsts])
  return { on: s['v5_week_numbers'] === 'true', rule }
}
/** 마우스를 올렸을 때와 화면 낭독기가 읽는 글: '52주차, 12월 20일 – 26일' */
export const weekText = (w: Week): string => `${w.guess ? tr('{week}주차(짐작)', { week: w.week }) : tr('{week}주차', { week: w.week })}, ${dateRange(w.start, w.end)}`
