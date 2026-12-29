/** 백업을 얼마나 남길지 정하는 규칙. 파일을 다루지 않는다 */
const DAY = 86_400_000

export interface DatedFile { path: string; time: number }

/** 시계가 앞서 있을 때 찍힌 시각. 진짜 최신으로 보면 다음 백업이 멈춘다 */
export const inFuture = (time: number, now: Date): boolean => time > now.getTime() + DAY
/** 최신 순. 앞선 시각이 찍힌 파일은 가장 오래된 것으로 본다 */
export const newestFirst = <F extends DatedFile>(files: F[], now: Date): F[] => {
  const at = (f: F): number => (inFuture(f.time, now) ? 0 : f.time)
  return [...files].sort((a, b) => at(b) - at(a))
}

const day = (d: Date): string => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
/** 그 주 월요일의 날짜 */
const week = (d: Date): string => day(new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7)))

/** 안전 백업에서 지울 파일. 최근 7일치는 하루 하나씩, 그 전은 한 주에 하나씩 4주를 남긴다 */
export function oldSafety(files: DatedFile[], now: Date, days = 7, weeks = 4): DatedFile[] {
  const byDay = new Set<string>()
  const byWeek = new Set<string>()
  return newestFirst(files, now).filter((f) => {
    const d = new Date(f.time)
    if (byDay.has(day(d))) return true
    if (byDay.size < days) {
      byDay.add(day(d))
      return false
    }
    if (byWeek.has(week(d)) || byWeek.size >= weeks) return true
    byWeek.add(week(d))
    return false
  })
}

/** 기록이 크게 줄었는지. 데이터가 사라진 뒤의 백업이 멀쩡한 백업을 밀어내지 않게 한다 */
export const shrunk = (before: number, after: number): boolean => before - after >= 10 && after < before / 2
