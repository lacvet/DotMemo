/** Excel 칸의 서식과 값을 적는 글. 저장된 값이 서식에 따라 화면에 보이는 뜻을 잃지 않게 적는다 */

/** dateOrTime: 언어에 따라 날짜이기도 시각이기도 한 표준 번호. 값이 1보다 작으면 시각이다 */
export type Format = 'date' | 'time' | 'datetime' | 'dateOrTime' | 'elapsed' | 'percent' | { pad: number } | null

/** 만들어 쓰는 서식의 글자를 읽는다 */
function formatCode(code: string): Format {
  // 숫자 뒤의 구역(음수, 0, 글)은 보지 않는다
  const first = code.split(';')[0]!
  if (/\[(h+|m+|s+)\]/i.test(first)) return 'elapsed'
  // 따옴표로 묶은 글, [빨강] 같은 조건, \x와 _x, *x는 서식 글자가 아니다
  const bare = first.replace(/"[^"]*"|\[[^\]]*\]|[\\_*]./g, '')
  const day = /[yd]/i.test(bare)
  const hour = /[hs]/i.test(bare) || /am\/pm|a\/p|上午/i.test(bare)
  if (day) return hour ? 'datetime' : 'date'
  if (hour) return 'time'
  if (/m/i.test(bare) && !/[0#?]/.test(bare)) return 'date'
  if (bare.includes('%')) return 'percent'
  return /^0{2,}$/.test(first) ? { pad: first.length } : null
}

/** 서식 번호의 뜻. 14~17과 22는 날짜, 18~21과 45~47은 시각, 27~36과 50~58은 한국어·일본어·중국어 Excel의 날짜와 시각이다 */
export function formatOf(id: number, code: string | undefined): Format {
  if (code !== undefined) return formatCode(code)
  if (id === 9 || id === 10) return 'percent'
  if (id === 22) return 'datetime'
  if (id === 46) return 'elapsed'
  if ((id >= 18 && id <= 21) || id === 45 || id === 47 || id === 32 || id === 33) return 'time'
  if (id === 34 || id === 35 || id === 55 || id === 56) return 'dateOrTime'
  return (id >= 14 && id <= 17) || (id >= 27 && id <= 36) || (id >= 50 && id <= 58) ? 'date' : null
}

const DAY = 86_400_000
const two = (n: number): string => String(n).padStart(2, '0')

/** 날짜로 적을 수 없는 값은 null */
function dated(serial: number, format: 'date' | 'time' | 'datetime', from1904: boolean): string | null {
  // 1900 방식의 60은 없는 날(1900-02-29)이다. 그 앞의 날은 하루를 더해야 Excel이 보이는 날이 된다
  if (serial < 0 || (!from1904 && format !== 'time' && serial >= 60 && serial < 61)) return null
  const shift = !from1904 && serial < 60 ? DAY : 0
  const at = new Date((from1904 ? Date.UTC(1904, 0, 1) : Date.UTC(1899, 11, 30)) + shift + Math.round(serial * DAY))
  if (!(at.getUTCFullYear() < 10_000)) return null
  const time = `${two(at.getUTCHours())}:${two(at.getUTCMinutes())}`
  if (format === 'time') return time
  const day = `${at.getUTCFullYear()}-${two(at.getUTCMonth() + 1)}-${two(at.getUTCDate())}`
  return format === 'datetime' ? `${day} ${time}` : day
}

/** 1.23E+18처럼 적지 않고 편다. Excel은 15자리까지만 갖는다 */
function long(n: number): string {
  const [mantissa, exponent] = Math.abs(n).toExponential(14).split('e') as [string, string]
  const digits = mantissa.replace('.', '')
  return `${n < 0 ? '-' : ''}${digits}${'0'.repeat(Math.max(0, Number(exponent) - digits.length + 1))}`
}

/** 저장된 숫자를 적는 글. 소수는 유효 숫자 12자리 */
export function numberText(raw: string, format: Format, from1904: boolean): string {
  const n = Number(raw)
  if (!raw.trim() || !Number.isFinite(n)) return raw
  if (format === 'elapsed') {
    const minutes = Math.round(n * 1440)
    if (minutes >= 0) return `${Math.floor(minutes / 60)}:${two(minutes % 60)}`
  } else if (format === 'percent') {
    return `${Number((n * 100).toPrecision(12))}%`
  } else if (typeof format === 'string') {
    const date = dated(n, format === 'dateOrTime' ? (n < 1 ? 'time' : 'date') : format, from1904)
    if (date) return date
  } else if (format && Number.isInteger(n) && n >= 0 && n < 1e15) {
    return String(n).padStart(format.pad, '0')
  }
  if (Math.abs(n) >= 1e15) return long(n)
  return /^-?\d+$/.test(raw) ? raw : String(Number(n.toPrecision(12)))
}

/** 글에 적을 수 없는 글자를 `_x000D_`처럼 적은 것을 푼다. 화면에 보이지 않는 제어 문자는 뺀다 */
export const unescapeText = (text: string): string =>
  text.replace(/_x([0-9a-fA-F]{4})_/g, (_, code: string) => String.fromCharCode(Number.parseInt(code, 16))).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '')

/** 칸 이름('BC12')의 열 번호. A가 1이고, 이름이 없으면 0 */
export function columnOf(ref: string): number {
  let n = 0
  for (const c of ref) {
    const at = c.charCodeAt(0) - 64
    if (at < 1 || at > 26) break
    n = n * 26 + at
  }
  return n
}
