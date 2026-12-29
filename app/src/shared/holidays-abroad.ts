/**
 * 일본, 중국, 베트남, 미국의 공휴일. 한국(holidays.ts)처럼 인터넷 없이 계산하고, 이름도 한국어로 두고 보일 때 옮긴다(day-names.ts).
 * 정부가 해마다 따로 정하는 것(중국의 이어 쉬기와 대체 근무, 베트남의 국경일 하루 더)은 알 수 없어 넣지 않는다. 회사 쉬는 날로 더한다.
 */
import { addDays } from './text'

export type Abroad = 'jp' | 'cn' | 'vn' | 'us'
/** 대체공휴일을 정하는 법: 일요일이면 다음 평일(일본) / 주말이면 다음 평일 / 토요일은 앞, 일요일은 뒤(미국) / 없음 */
type Move = 'sunday' | 'weekend' | 'near' | 'none'
interface Day {
  date: string
  name: string
  move: Move
}

const ymd = (y: number, m: number, d: number): string => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
const dow = (d: string): number => new Date(`${d}T00:00:00Z`).getUTCDay()
/** 그 달의 n번째 요일. n이 -1이면 마지막 */
function nth(y: number, m: number, day: number, n: number): string {
  if (n > 0) return addDays(ymd(y, m, 1), ((day - dow(ymd(y, m, 1)) + 7) % 7) + (n - 1) * 7)
  const last = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10)
  return addDays(last, -((dow(last) - day + 7) % 7))
}

let made: Intl.DateTimeFormat | undefined
/**
 * 운영체제의 음력이 하루 어긋나는 날. 그믐의 시각이 자정에 걸려 나라마다 날이 갈린다.
 * 2024~2045년의 110개를 그믐의 시각을 따로 셈해 견주었고, 이것만 달랐다
 */
const FIXED: Readonly<Record<string, string>> = {
  'cn 1/1 2027': '02-06', 'vn 1/1 2027': '02-06', 'cn 1/1 2030': '02-03', 'vn 3/10 2037': '04-24', 'vn 3/10 2038': '04-13'
}
/** 음력 날짜('5/5')의 양력. m월 d일부터 34일 안에서 찾는다. 중국 음력이 없는 환경에서는 null */
function lunar(country: 'cn' | 'vn', year: number, key: string, m: number, d: number): string | null {
  const fixed = FIXED[`${country} ${key} ${year}`]
  if (fixed) return `${year}-${fixed}`
  made ??= new Intl.DateTimeFormat('en-u-ca-chinese', { month: 'numeric', day: 'numeric', timeZone: 'UTC' })
  if (made.resolvedOptions().calendar !== 'chinese') return null
  for (let i = 0; i < 34; i++) {
    const t = Date.UTC(year, m - 1, d + i)
    if (made.format(t) === key) return new Date(t).toISOString().slice(0, 10)
  }
  return null
}
// 춘분과 추분은 해마다 하루쯤 움직인다. 1980~2099년에 맞는 셈이다
const equinox = (y: number, base: number): number => Math.floor(base + 0.242194 * (y - 1980) - Math.floor((y - 1980) / 4))

function japan(y: number): Day[] {
  const list: [string, string][] = [
    [ymd(y, 1, 1), '신정'], [nth(y, 1, 1, 2), '성인의 날'], [ymd(y, 2, 11), '건국기념일'], [ymd(y, 2, 23), '천황 탄생일'],
    [ymd(y, 3, equinox(y, 20.8431)), '춘분의 날'], [ymd(y, 4, 29), '쇼와의 날'], [ymd(y, 5, 3), '헌법기념일'], [ymd(y, 5, 4), '녹색의 날'], [ymd(y, 5, 5), '어린이날'],
    [nth(y, 7, 1, 3), '바다의 날'], [ymd(y, 8, 11), '산의 날'], [nth(y, 9, 1, 3), '경로의 날'], [ymd(y, 9, equinox(y, 23.2488)), '추분의 날'],
    [nth(y, 10, 1, 2), '스포츠의 날'], [ymd(y, 11, 3), '문화의 날'], [ymd(y, 11, 23), '근로감사의 날']
  ]
  const on = new Set(list.map(([d]) => d))
  // 두 공휴일 사이에 낀 평일도 쉰다
  for (const [d] of [...list]) if (!on.has(addDays(d, 1)) && on.has(addDays(d, 2)) && dow(addDays(d, 1)) !== 0) list.push([addDays(d, 1), '국민의 휴일'])
  return list.map(([date, name]) => ({ date, name, move: 'sunday' }))
}
function america(y: number): Day[] {
  const list: [string, string][] = [
    [ymd(y, 1, 1), '신정'], [nth(y, 1, 1, 3), '마틴 루서 킹의 날'], [nth(y, 2, 1, 3), '대통령의 날'], [nth(y, 5, 1, -1), '메모리얼 데이'],
    [ymd(y, 6, 19), '준틴스'], [ymd(y, 7, 4), '독립기념일'], [nth(y, 9, 1, 1), '미국 노동절'], [nth(y, 10, 1, 2), '콜럼버스의 날'],
    [ymd(y, 11, 11), '재향군인의 날'], [nth(y, 11, 4, 4), '추수감사절'], [ymd(y, 12, 25), '성탄절']
  ]
  return list.map(([date, name]) => ({ date, name, move: 'near' }))
}
/** 첫날부터 며칠을 잇는다. key번째 날만 그 이름이고 나머지는 '연휴'다 */
const run = (from: string | null, days: number, name: string, move: Move, key = 0): Day[] =>
  from ? Array.from({ length: days }, (_, i) => ({ date: addDays(from, i), name: i === key ? name : `${name} 연휴`, move })) : []
function china(y: number): Day[] {
  const first = lunar('cn', y, '1/1', 1, 20)
  // 청명은 4월 4일이나 5일이다. 2000~2099년에 맞는 셈이다
  const clear = Math.floor((y % 100) * 0.2422 + 4.81) - Math.floor((y % 100) / 4)
  return [
    { date: ymd(y, 1, 1), name: '신정', move: 'weekend' },
    // 2025년부터 섣달그믐과 5월 2일도 쉰다
    ...(y >= 2025 ? run(first && addDays(first, -1), 4, '음력 설', 'none', 1) : run(first, 3, '음력 설', 'none')),
    { date: ymd(y, 4, clear), name: '청명절', move: 'weekend' },
    ...run(ymd(y, 5, 1), y >= 2025 ? 2 : 1, '노동절', 'none'),
    ...run(lunar('cn', y, '5/5', 5, 27), 1, '단오절', 'weekend'),
    ...run(lunar('cn', y, '8/15', 9, 7), 1, '중추절', 'weekend'),
    ...run(ymd(y, 10, 1), 3, '국경절', 'none')
  ]
}
function vietnam(y: number): Day[] {
  const first = lunar('vn', y, '1/1', 1, 20)
  return [
    { date: ymd(y, 1, 1), name: '신정', move: 'weekend' },
    // 섣달그믐부터 닷새. 해에 따라 하루 앞에서 시작하기도 한다
    ...run(first && addDays(first, -1), 5, '음력 설', 'weekend', 1),
    ...run(lunar('vn', y, '3/10', 3, 28), 1, '흥왕 기일', 'weekend'),
    { date: ymd(y, 4, 30), name: '통일의 날', move: 'weekend' }, { date: ymd(y, 5, 1), name: '노동절', move: 'weekend' },
    { date: ymd(y, 9, 2), name: '국경절', move: 'weekend' }
  ]
}
const DAYS_OF: Record<Abroad, (y: number) => Day[]> = { jp: japan, cn: china, vn: vietnam, us: america }

/** 날짜 → 이름들. 앞뒤 해의 대체공휴일이 이 해에 놓이는 것(미국의 신정)도 본다 */
export function abroadOf(year: number, country: Abroad): Map<string, string[]> {
  const all = [year, year + 1].flatMap(DAYS_OF[country]).sort((a, b) => (a.date < b.date ? -1 : 1))
  const names = new Map<string, string[]>()
  const add = (date: string, name: string): void => void names.set(date, [...(names.get(date) ?? []), name])
  for (const d of all) add(d.date, d.name)
  for (const { date, name, move } of all) {
    const w = dow(date)
    if (move === 'none' || (move === 'sunday' ? w !== 0 : w !== 0 && w !== 6)) continue
    const step = move === 'near' && w === 6 ? -1 : 1
    let to = addDays(date, step)
    while (names.has(to) || (move !== 'sunday' && dow(to) % 6 === 0)) to = addDays(to, step)
    add(to, `대체공휴일(${name.replace(/ 연휴$/, '')})`)
  }
  for (const d of names.keys()) if (!d.startsWith(`${year}-`)) names.delete(d)
  return names
}
