/** 새 회의의 처음 내용, 시간, 제목 */
import { tr, trLater } from './i18n'
import { titleDate } from './day-title'
import { toClock, toMinutes } from './task-time'

/** 할 일은 체크 상자로, 정한 것은 '결정 사항' 아래 목록으로 적어야 할 일과 정한 것 화면에 모인다. 옮긴 제목은 DECISION_NAME(text.ts)과 TASKS_HEAD(task-lines.ts)가 읽는 말이어야 한다 */
export const MEETING_BODY = trLater('참석자: \n\n## 논의\n\n- \n\n## 결정 사항\n\n- \n\n## 할 일\n\n- [ ] \n')

/** 다른 언어의 화면에서 만든 회의도 맞추어 온다 */
const WHO = ['참석자:', 'Attendees:', '出席者:', '参会人:', 'Người tham dự:']
/** 제목에서 본문으로 넘어올 때 이 줄뿐이면 그 뒤에 커서를 둔다 */
export const isBlankWho = (line: string): boolean => WHO.includes(line.trim())

/** 시작은 가장 가까운 30분, 길이는 한 시간. 하루를 넘기지 않는다 */
export function meetingTime(now = new Date(), minutes = 60): { startTime: string; endTime: string } {
  const start = Math.min(Math.round((now.getHours() * 60 + now.getMinutes()) / 30) * 30, 23 * 60 + 30)
  return { startTime: toClock(start), endTime: toClock(Math.min(start + minutes, 24 * 60)) }
}
export const lengthOf = (start: string | null, end: string | null): number => (start && end ? toMinutes(end) - toMinutes(start) : 60)

const DAY = '( ?\\([일월화수목금토](?:요일)?\\)| [일월화수목금토]요일)?([)\\]]?)(?: \\(\\d{1,2}\\))?$'
/** 제목 끝의 날짜. 요일, 닫는 괄호, 앱이 붙인 ' (2)'가 뒤에 있어도 읽는다 */
const TAIL = new RegExp(`(?<![\\d.])(?:(\\d{4}|\\d{2})(년 ?|[-./] ?))?(\\d{1,2})(월 ?|[-./] ?)(\\d{1,2})(일|\\.)?${DAY}`)
const PACKED = new RegExp(`(?<!\\d)(\\d{4}|\\d{2})?()(\\d{2})()(\\d{2})()${DAY}`)

/**
 * 다음 회의의 제목. 끝에 적은 날짜만 같은 모양으로 오늘로 바꾸고, 날짜가 없으면 붙인다.
 * 연도 네 자리를 적지 않은 숫자는 지난 회의의 날짜와 같을 때만 날짜로 본다('버전 5.7'을 바꾸지 않게).
 */
export function nextTitle(title: string, was: string, today: string): string {
  const t = title.trim()
  if (!t) return ''
  // 날짜뿐인 제목을 그대로 바꾸면 오늘 일지와 같은 제목이 된다
  if (titleDate(t)) return tr('회의 {today}', { today })
  for (const re of [TAIL, PACKED]) {
    const m = re.exec(t)
    if (!m) continue
    const [, y, ys = '', mo, ms = '', d, ds = '', day = '', close = ''] = m
    const date = `${y ? (y.length === 4 ? y : `20${y}`) : was.slice(0, 4)}-${mo!.padStart(2, '0')}-${d!.padStart(2, '0')}`
    if (y?.length === 4 ? !titleDate(date) : date !== was) continue
    const [ny, nm, nd] = today.split('-') as [string, string, string]
    const two = mo!.startsWith('0') || d!.startsWith('0') || !ms || (!ms.startsWith('월') && (!!y || ms[0] === '-') && mo!.length === 2 && d!.length === 2)
    const num = (v: string): string => (two ? v : String(Number(v)))
    const week = '일월화수목금토'[new Date(`${today}T00:00:00Z`).getUTCDay()]!
    return `${t.slice(0, m.index)}${y ? ny.slice(-y.length) + ys : ''}${num(nm)}${ms}${num(nd)}${ds}${day.replace(/[일월화수목금토](?=요일|\))/, week)}${close}`
  }
  return `${t} ${today}`
}
/** 이미 있는 제목이면 ' (2)'를 붙인다. 같은 제목이면 링크가 다른 기록으로 갈 수 있다 */
export function freeTitle(title: string, taken: (t: string) => boolean): string {
  if (!title || !taken(title)) return title
  let n = 2
  while (taken(`${title} (${n})`)) n++
  return `${title} (${n})`
}
/** 본문에 넣을 링크. 링크로 적을 수 없는 제목이면 글자로 적는다 */
export const titleLink = (title: string, date: string): string => {
  const t = title.trim()
  return t && !/[[\]|]/.test(t) ? `[[${t}]]` : t || date
}
