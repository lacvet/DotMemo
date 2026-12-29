/** 날짜 칸에 친 글을 날짜로 바꾼다 */
import { lang } from '../../../shared/i18n'
import { parseDateWords } from '../../../shared/quick-task'
import { localDate } from './format'

/** '2026-4-8', '2026. 4. 8.', '20260408', '4/8', '내일', '금요일'을 yyyy-MM-dd로. 없는 날짜면 null */
export function parseDateInput(raw: string, today = localDate()): string | null {
  const t = raw.trim()
  const m = /^(\d{4})[-./\s]*(\d{1,2})[-./\s]*(\d{1,2})\.?$/.exec(t) ?? /^()(\d{1,2})[-./](\d{1,2})$/.exec(t)
  if (!m) return parseDateWords(t, today)
  const y = Number(m[1] || today.slice(0, 4))
  // 베트남어는 해를 뺀 날짜를 일/월로 적는다
  const [mo, d] = !m[1] && lang() === 'vi' ? [Number(m[3]), Number(m[2])] : [Number(m[2]), Number(m[3])]
  const x = new Date(y, mo - 1, d)
  return y >= 1000 && x.getMonth() === mo - 1 && x.getDate() === d ? localDate(x) : null
}
