/** 회사 쉬는 날까지 넣은 영업일 달력. 셈은 shared/workdays에 있고 여기서는 읽어 두는 일만 한다 */
import { type HolidayCountry, readCountry } from '../../../shared/holidays'
import { tr } from '../../../shared/i18n'
import { QueryObserver } from '@tanstack/react-query'
import type { SavedView } from '../../../shared/types'
import { type CompanyDays, type DayMark, type DayOff, NO_NAME, OFF_SCOPE, PUBLIC_DAYS, readDaysOff, workDays, workedId, type WorkDays } from '../../../shared/workdays'
import { api } from './api'
import { queryClient, settingsNow, useSettings, useViews } from './queries'
import { toast, toastError } from './toast'

export const OFF_KEY = ['views', OFF_SCOPE] as const
/** 같은 목록과 나라면 해마다 셈한 결과를 다시 쓴다 */
const made = new WeakMap<SavedView[], { days: CompanyDays; cal: WorkDays }>()
function from(rows: SavedView[], country: HolidayCountry): { days: CompanyDays; cal: WorkDays } {
  let hit = made.get(rows)
  if (hit?.days.country !== country) hit = undefined
  if (!hit) {
    const days = readDaysOff(rows, country)
    made.set(rows, (hit = { days, cal: workDays(days) }))
  }
  return hit
}
const EMPTY: CompanyDays = { days: [], worked: [], country: 'kr' }
const useCountry = (): HolidayCountry => readCountry(useSettings()['v5_holiday_country'])
const countryNow = (): HolidayCountry => readCountry(settingsNow()['v5_holiday_country'])

export function useWorkDays(): WorkDays {
  const { data } = useViews(OFF_SCOPE)
  const country = useCountry()
  return data ? from(data, country).cal : PUBLIC_DAYS
}
export function useCompanyDays(): CompanyDays {
  const { data } = useViews(OFF_SCOPE)
  const country = useCountry()
  return data ? from(data, country).days : EMPTY
}
/** 그리기 밖에서 쓰는 달력: 편집기의 명령, 할 일을 끝낸 뒤의 알림 */
export function workDaysNow(): WorkDays {
  const data = queryClient.getQueryData<SavedView[]>(OFF_KEY)
  return data ? from(data, countryNow()).cal : PUBLIC_DAYS
}
/** 달력을 보이는 화면이 없어도 workDaysNow가 지금 값을 주도록 창이 열려 있는 동안 읽어 둔다 */
export function keepWorkDays(): void {
  const options = { queryKey: OFF_KEY, queryFn: () => api.views.list(OFF_SCOPE) }
  const kept = new QueryObserver(queryClient, options)
  kept.subscribe(() => {})
  // 잠그면 읽어 둔 것을 모두 지운다(App.tsx). 풀면 새로 읽어 이어서 본다
  api.on('lock:changed', (x) => { if (!x.enabled || x.unlocked) kept.setOptions(options) })
}
/** 달력에 이름을 보일 날. '쉬는 날 보이기'를 끄면 회사 쉬는 날도 보이지 않는다. 반복할 날을 셀 때는 이 설정을 보지 않는다 */
export function useDayMarks(): (date: string) => DayMark | null {
  const on = useSettings()['v5_holidays'] === 'true'
  const cal = useWorkDays()
  return on ? cal.markOf : none
}
const none = (): null => null

/** 회사 쉬는 날의 이름을 보일 때. 이름을 적지 않은 날만 옮기고, 적은 이름은 그대로 둔다 */
export const offLabel = (name: string): string => (name === NO_NAME ? tr('쉬는 날') : name)

// ── 고치기. 행마다 따로 적어 두 컴퓨터에서 정한 날이 서로 덮이지 않는다 ──
const ROW = { scope: OFF_SCOPE, type: 'list', sortOrder: 0 } as const
const put = (d: DayOff): Promise<unknown> =>
  api.views.save({ ...ROW, id: d.id, name: d.name, config: { dayOff: { from: d.from, to: d.to, ...(d.yearly && { yearly: true }) } } })
const drop = (id: string): Promise<void> => api.views.remove(id)
/** 쉬는 날을 정하거나 고친다. was는 고치기 전의 것. 있던 것이 바뀌면 되돌릴 수 있게 알린다 */
export async function saveDayOff(next: DayOff, was?: DayOff): Promise<void> {
  const rows = queryClient.getQueryData<SavedView[]>(OFF_KEY)
  const before = rows ? from(rows, countryNow()).days.days.filter((d) => d.id === next.id || d.id === was?.id) : []
  const back = async (): Promise<void> => {
    for (const d of before) await put(d)
    if (!before.some((d) => d.id === next.id)) await drop(next.id)
  }
  try {
    // 새 행을 먼저 적는다. 사이에 멈춰도 쉬는 날이 사라지지 않는다
    await put(next)
    if (was && was.id !== next.id) await drop(was.id)
    if (before.length) toast(tr('쉬는 날을 ‘{name}’(으)로 고쳤습니다.', { name: offLabel(next.name) }), { label: tr('실행 취소'), run: () => void back().catch(toastError) })
  } catch (e) {
    toastError(e)
  }
}
export async function dropDayOff(d: DayOff): Promise<void> {
  try {
    await drop(d.id)
    toast(tr('‘{name}’을(를) 쉬는 날에서 지웠습니다.', { name: offLabel(d.name) }), { label: tr('실행 취소'), run: () => void put(d).catch(toastError) })
  } catch (e) {
    toastError(e)
  }
}
/** 공휴일을 일하는 날로 바꾸거나 되돌린다. 해마다 같은 이름에 적용된다 */
export async function setWorked(names: readonly string[], work: boolean): Promise<void> {
  try {
    for (const name of names) await (work ? api.views.save({ ...ROW, id: workedId(name), name, config: { dayOff: { work: true } } }) : drop(workedId(name)))
  } catch (e) {
    toastError(e)
  }
}
