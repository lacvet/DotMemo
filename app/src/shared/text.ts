/** 구버전 CountWords와 동일: 공백/개행/탭으로 분리한 비어있지 않은 토큰 수 */
import { lang, listed, tr } from './i18n'
import { fullDate, monthName, weekdayOf } from './i18n/dates'
export function countWords(text: string): number {
  return text.split(/[ \n\r\t]+/).filter(Boolean).length
}

const FENCE = /^(`{3,}|~{3,})/

export interface Derived {
  preview: string
  taskTotal: number
  taskDone: number
  firstImage: string | null
}

/** 목록 표시용 파생 정보. 코드블록 내부의 체크박스는 세지 않는다. plain은 한 줄을 평문으로 바꾸는 함수 */
const RULE_ROW = /^\|?\s*:?-+:?\s*(?:\|\s*:?-+:?\s*)*\|?$/
const BARE_MARKER = /^(?:[-*+]|\d+[.)])(?:\s+\[[ xX]\])?$/
/** 줄을 한 줄 글로 잇는다. 문장이 끝난 줄 뒤에는 빈칸만, 나머지에는 가운뎃점을 둔다 */
const flow = (lines: readonly string[]): string => lines.reduce((a, x) => (a ? `${a}${/[.!?:。…]$/.test(a) ? ' ' : ' · '}${x}` : x), '')

/** 목록에 보일 한 줄. 제목 줄은 빼고(제목뿐이면 넣고), 표는 머리 칸의 이름만 적는다 */
export function derive(content: string, previewLength = 160, plain = plainInline): Derived {
  let taskTotal = 0
  let taskDone = 0
  let firstImage: string | null = null
  let fence: string | null = null
  let table = false
  const heads: string[] = []
  const out: string[] = []
  let outLen = 0
  const lines = content.split(/\r?\n/)
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!.trim()
    const f = FENCE.exec(line)
    if (f) {
      const mark = f[1]!
      if (!fence) fence = mark
      else if (mark[0] === fence[0] && mark.length >= fence.length) fence = null
      continue
    }
    if (!fence) {
      const t = /^(?:[-*+]|\d+[.)])\s+\[([ xX])\]/.exec(line)
      if (t) {
        taskTotal++
        if (t[1] !== ' ') taskDone++
      }
      if (!firstImage) {
        const img = /!\[[^\]]*\]\(\s*(?:<([^>]+)>|((?:[^()]|\([^()]*\))+?))(?:\s+"[^"]*")?\s*\)/.exec(line)
        if (img) firstImage = (img[1] ?? img[2] ?? '').trim() || null
      }
    }
    if (outLen >= previewLength) continue
    if (table && line.includes('|')) continue
    table = !fence && line.includes('|') && !!lines[i + 1]?.includes('|') && RULE_ROW.test(lines[i + 1]!.trim())
    if (table) {
      const names = line.replace(/^\||\|$/g, '').split('|').map((x) => plain(x.trim())).filter(Boolean)
      const p = tr('표({names})', { names: listed(names) })
      if (names.length) out.push(p)
      outLen += p.length + 1
      continue
    }
    const p = fence ? line : BARE_MARKER.test(line) ? '' : plain(line)
    if (!p) continue
    if (!fence && /^#{1,6}\s/.test(line)) heads.push(p)
    else {
      out.push(p)
      outLen += p.length + 1
    }
  }
  return { preview: flow(out.length ? out : heads).slice(0, previewLength), taskTotal, taskDone, firstImage }
}

/** '정한 것'으로 읽는 성공 상자와 제목의 이름. 다른 언어로 쓴 기록도 맞추어 오므로 화면의 언어와 관계없이 다섯 언어를 모두 읽는다 */
export const DECISION_NAME = '(?:결정(?: ?사항)?|정한 것|합의 ?사항|decisions?|決定(?:事項)?|决定(?:事项)?|quyết định)'
const DECISION = new RegExp(`^${DECISION_NAME}$`, 'i')
export const isDecision = (title: string): boolean => DECISION.test(title.trim().normalize('NFC'))

/** 한 줄의 마크다운 기호를 제거한 평문 */
export function plainInline(line: string): string {
  if (/^([-*_]\s*){3,}$/.test(line) || /^\|?[\s:|-]+\|[\s:|-]*$/.test(line)) return ''
  return line
    .replace(/^#{1,6}\s+/, '')
    .replace(/^(>\s*)+(\[![^\]]*\][+-]?\s*)?/, '')
    .replace(/^(?:[-*+]|\d+[.)])\s+(\[[ xX]\]\s*)?/, '')
    .replace(/!\[([^\]]*)\]\((?:[^()]|\([^()]*\))*\)/g, '')
    .replace(/\[([^\]]+)\]\((?:[^()]|\([^()]*\))*\)/g, '$1')
    .replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, a: string, b?: string) => b ?? a)
    .replace(/(\*\*|__|~~|==|`)/g, '')
    .replace(/<\/?[a-z][^>]*>/gi, '')
    .replace(/\|/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** 로컬 시간 기준 yyyy-MM-dd */
export function localDate(d: Date = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
export function addDays(date: string, n: number): string {
  const [y, m, d] = date.split('-').map(Number)
  return localDate(new Date(y!, m! - 1, d! + n))
}

const WEEKDAYS = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일']

/** ISO 주차 (구버전: FirstFourDayWeek + 월요일 시작) */
export function isoWeek(date: Date): number {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()))
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7))
  const start = Date.UTC(d.getUTCFullYear(), 0, 1)
  return Math.ceil(((d.getTime() - start) / 86400000 + 1) / 7)
}

/** 그 달의 몇째 주인지. 월요일에 시작하고, 1일이 든 주를 1주로 센다 */
export function weekOfMonth(date: Date): number {
  const first = (new Date(date.getFullYear(), date.getMonth(), 1).getDay() + 6) % 7
  return Math.ceil((date.getDate() + first) / 7)
}

/**
 * 템플릿 변수 치환. 한국어 이름의 변수는 구버전 TemplateVariableService와 같고, 화면이 어느 언어여도 한국어로 채운다.
 * 영어 이름의 변수는 지금 화면의 언어로 채운다.
 */
export function resolveTemplate(content: string, ctx: { projectName?: string | null; userName?: string; now?: Date; /** 정한 기준으로 센 주차(shared/week). 없으면 ISO다 */ week?: number }): string {
  const now = ctx.now ?? new Date()
  const date = localDate(now)
  const [y, m, d] = date.split('-') as [string, string, string]
  const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
  const map: Record<string, string> = {
    '{{날짜}}': date,
    '{{날짜_한글}}': `${y}년 ${m}월 ${d}일`,
    '{{요일}}': WEEKDAYS[now.getDay()]!,
    '{{시간}}': time,
    '{{연도}}': y,
    '{{월}}': String(Number(m)),
    '{{일}}': String(Number(d)),
    '{{프로젝트}}': ctx.projectName || '없음',
    '{{주차}}': `${ctx.week ?? isoWeek(now)}주차`,
    '{{월주차}}': `${Number(m)}월 ${weekOfMonth(now)}주차`,
    '{{이번주}}': `${addDays(date, -((now.getDay() + 6) % 7))} ~ ${addDays(date, 6 - ((now.getDay() + 6) % 7))}`,
    '{{사용자}}': ctx.userName ?? '',
    '{날짜}': date,
    '{요일}': WEEKDAYS[now.getDay()]!
  }
  // 한국어 화면에서는 5.21까지처럼 적힌 그대로 둔다. 다른 프로그램의 `{{user}}` 같은 글을 적어 둔 템플릿이 있을 수 있다
  if (lang() !== 'ko') Object.assign(map, {
    '{{date}}': date,
    '{{long_date}}': fullDate(date),
    '{{weekday}}': weekdayOf(date, 'long'),
    '{{time}}': time,
    '{{year}}': y,
    '{{month}}': String(Number(m)),
    '{{day}}': String(Number(d)),
    '{{project}}': ctx.projectName || tr('없음'),
    '{{week}}': tr('{n}주차', { n: ctx.week ?? isoWeek(now) }),
    '{{month_week}}': tr('{달} {n}주차', { 달: monthName(date), n: weekOfMonth(now) }),
    '{{user}}': ctx.userName ?? '',
    '{{this_week}}': map['{{이번주}}']
  })
  return content.replace(/\{\{[^{}\n]+\}\}|\{[^{}\n]+\}/g, (k) => map[k] ?? k)
}
