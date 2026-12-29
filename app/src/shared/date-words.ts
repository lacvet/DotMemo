/**
 * 한국어가 아닌 말로 적은 날짜, 시각, 반복. 화면의 언어 하나만 quick-task.ts가 한국어 규칙과 함께 쓴다.
 * 규칙은 한국어와 같다. 앞이나 끝에 적은 것만 보고, 뜻이 분명한 말만 받는다. 반복은 저장하는 글인 한국어 규칙으로 바꾼다.
 */
import type { OtherLang } from './i18n/langs'
import { type DateRule, DAYS, fromToday, inWeek, monthDay, monthEnd, nextDay, real } from './date-rules'

export interface RepeatWords {
  re: string
  /** '매주 월'처럼 저장하는 규칙. 뜻이 맞지 않으면 null */
  rule(g: readonly (string | undefined)[]): string | null
}
export interface DateWords {
  dates: readonly DateRule[]
  /** 이름 붙인 묶음: h, m, half, pm, am, noon과 끝 시각의 h2, m2, half2, pm2, am2 */
  clock: string
  /** 시각인지 알 수 없는 것. 'Buy 3'의 3은 시각이 아니다 */
  vague?(text: string, g: Readonly<Record<string, string | undefined>>): boolean
  repeats: readonly RepeatWords[]
  /** 날짜와 시각의 앞에 붙는 말('by '), 뒤에 붙는 말('까지') */
  head: string
  tail: string
  /** 날짜 뒤를 띄지 않아도 되는 말 */
  tight?: true
}

/** 배열에서 몇 번째인지를 요일(일요일 = 0)로 */
const dayAt = (list: readonly string[], word: string): number => list.findIndex((x) => new RegExp(`^(?:${x})$`, 'i').test(word))
const weekly = (n: number): string | null => (DAYS[n] ? `매주 ${DAYS[n]}` : null)
const every = (n: number, unit: '일' | '주' | '개월'): string | null => (n > 0 && n < 100 ? (n === 1 ? (unit === '일' ? '매일' : unit === '개월' ? null : '1주마다') : `${n}${unit}마다`) : null)
const monthly = (n: number): string | null => (n > 0 && n < 32 ? `매달 ${n}일` : null)

// ── 영어 ──
const EN_DAYS = ['sun(?:day)?', 'mon(?:day)?', 'tue(?:s|sday)?', 'wed(?:nesday)?', 'thu(?:rs?|rsday)?', 'fri(?:day)?', 'sat(?:urday)?']
/** 줄인 요일은 첫 글자를 크게 적은 것만 받는다. 'sat', 'sun'은 다른 낱말이기도 하다 */
const EN_DAY = '([Ss]unday|[Mm]onday|[Tt]uesday|[Ww]ednesday|[Tt]hursday|[Ff]riday|[Ss]aturday|Sun|Mon|Tues?|Wed|Thu(?:rs?)?|Fri|Sat)'
const EN_MONTHS = ['jan(?:uary)?', 'feb(?:ruary)?', 'mar(?:ch)?', 'apr(?:il)?', 'may', 'june?', 'july?', 'aug(?:ust)?', 'sept?(?:ember)?', 'oct(?:ober)?', 'nov(?:ember)?', 'dec(?:ember)?']
const EN_MONTH = `(${EN_MONTHS.map((m) => `[${m[0]!.toUpperCase()}${m[0]}]${m.slice(1)}`).join('|')})\\.?`
const enDay = (w: string): number => dayAt(EN_DAYS, w)
const enMonth = (w: string): number => dayAt(EN_MONTHS, w) + 1
const count = (w: string): number => (/^an?$/i.test(w) ? 1 : Number(w))
const en: DateWords = {
  head: '(?:(?:[Bb]y|[Oo]n|[Dd]ue|[Uu]ntil) )?',
  tail: '',
  dates: [
    ['(\\d{1,2})/(\\d{1,2})/(\\d{4})', ([m, d, y]) => real(Number(y), Number(m), Number(d))],
    [`${EN_MONTH} (\\d{1,2})(?:st|nd|rd|th)?(?:,? (\\d{4}))?`, ([m, d, y], t) => (y ? real(Number(y), enMonth(m!), Number(d)) : monthDay(enMonth(m!), Number(d), t))],
    [`(\\d{1,2})(?:st|nd|rd|th)? ${EN_MONTH}(?: (\\d{4}))?`, ([d, m, y], t) => (y ? real(Number(y), enMonth(m!), Number(d)) : monthDay(enMonth(m!), Number(d), t))],
    ['(?:[Tt]he )?[Dd]ay after tomorrow', (_g, t) => fromToday(t, 2)],
    ['([Tt]oday|[Tt]omorrow)', ([w], t) => fromToday(t, w!.toLowerCase() === 'today' ? 0 : 1)],
    [`([Tt]his|[Nn]ext) ${EN_DAY}`, ([w, d], t) => inWeek(enDay(d!), w!.toLowerCase() === 'this' ? 0 : 1, t)],
    [EN_DAY, ([d], t) => nextDay(enDay(d!), t)],
    ['[Ii]n (\\d{1,3}|a) days?', ([n], t) => fromToday(t, count(n!))],
    ['[Ii]n (\\d{1,2}|a) weeks?', ([n], t) => fromToday(t, count(n!) * 7)],
    ['(\\d{1,3}) days (?:later|from now)', ([n], t) => fromToday(t, Number(n))],
    ['(\\d{1,2}|[Aa]) weeks? (?:later|from now)', ([n], t) => fromToday(t, count(n!) * 7)],
    ['(?:[Tt]he )?[Ee]nd of (?:the|this) month', (_g, t) => monthEnd(t)]
  ],
  clock: '(?:at )?(?:(?<noon>noon)|(?<h>\\d{1,2})(?::(?<m>[0-5]\\d))? ?(?:(?<am>am|AM|a\\.m\\.)|(?<pm>pm|PM|p\\.m\\.))?(?: ?(?:-|–|to) ?(?<h2>\\d{1,2})(?::(?<m2>[0-5]\\d))? ?(?:(?<am2>am|AM|a\\.m\\.)|(?<pm2>pm|PM|p\\.m\\.)))?)',
  vague: (text, g) => !(g['noon'] || g['m'] || g['am'] || g['pm'] || g['am2'] || g['pm2'] || /^at /.test(text)),
  repeats: [
    { re: '(?:[Ee]very day|[Dd]aily)', rule: () => '매일' },
    { re: '(?:[Ee]very weekday|[Oo]n weekdays)', rule: () => '평일마다' },
    { re: `[Ee]very ${EN_DAY}`, rule: ([d]) => weekly(enDay(d!)) },
    { re: '[Ee]very (\\d{1,2}) (day|week|month)s', rule: ([n, u]) => every(Number(n), u === 'day' ? '일' : u === 'week' ? '주' : '개월') },
    { re: '[Ee]very month on the (\\d{1,2})(?:st|nd|rd|th)', rule: ([n]) => monthly(Number(n)) },
    { re: '(?:[Oo]n )?[Tt]he last day of every month', rule: () => '매달 말일' },
    { re: '(?:[Ee]very year|[Yy]early)', rule: () => '매년' }
  ]
}

// ── 일본어와 중국어 ──
/** 아라비아 숫자, 전각 숫자, 한자 숫자(열아홉까지) */
const N = '([0-9０-９]{1,3}|[一二两三四五六七八九]?十[一二三四五六七八九]?|[一二两三四五六七八九])'
const HAN = '〇一二三四五六七八九'
const num = (w: string): number => {
  const plain = w.replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace('两', '二')
  if (/^\d+$/.test(plain)) return Number(plain)
  const [a, b] = plain.includes('十') ? plain.split('十') : ['', plain]
  return (plain.includes('十') ? (a ? HAN.indexOf(a) : 1) * 10 : 0) + (b ? HAN.indexOf(b) : 0)
}
const JA_DAYS = '日月火水木金土'
/** '明日香'은 사람 이름, '毎日新聞'은 신문, '3時間'은 세 시간이다 */
const ja: DateWords = {
  head: '',
  tail: '(?:までに|まで|に|の|は)?',
  tight: true,
  dates: [
    [`${N}月${N}日`, ([m, d], t) => monthDay(num(m!), num(d!), t)],
    ['(今日|明日(?![香葉奈])|あした|明後日|あさって)', ([w], t) => fromToday(t, w === '今日' ? 0 : w === '明日' || w === 'あした' ? 1 : 2)],
    ['(今週|来週|再来週)の?([月火水木金土日])曜日?', ([w, d], t) => inWeek(JA_DAYS.indexOf(d!), ['今週', '来週', '再来週'].indexOf(w!), t)],
    ['([月火水木金土日])曜日?', ([d], t) => nextDay(JA_DAYS.indexOf(d!), t)],
    [`${N}日後`, ([n], t) => fromToday(t, num(n!))],
    [`${N}週間後`, ([n], t) => fromToday(t, num(n!) * 7)],
    ['(?:今月末|月末)', (_g, t) => monthEnd(t)]
  ],
  clock: `(?:(?<am>午前)|(?<pm>午後))?${N.replace('(', '(?<h>')}時(?!間)(?:(?<half>半)|${N.replace('(', '(?<m>')}分)?(?:(?:から|〜|～|-)(?:(?<am2>午前)|(?<pm2>午後))?${N.replace('(', '(?<h2>')}時(?:(?<half2>半)|${N.replace('(', '(?<m2>')}分)?)?`,
  repeats: [
    { re: '毎日(?!新聞)', rule: () => '매일' },
    { re: '(?:平日は?毎日|毎平日|平日ごとに?)', rule: () => '평일마다' },
    { re: '毎週([月火水木金土日])曜日?', rule: ([d]) => weekly(JA_DAYS.indexOf(d!)) },
    { re: `${N}(日|週間|か月|ヶ月|カ月)(?:ごと|おき)`, rule: ([n, u]) => every(num(n!), u === '日' ? '일' : u === '週間' ? '주' : '개월') },
    { re: `毎月${N}日`, rule: ([n]) => monthly(num(n!)) },
    { re: '毎月末日?', rule: () => '매달 말일' },
    { re: '毎年', rule: () => '매년' }
  ]
}
const ZH_DAYS = '日一二三四五六'
const zhDay = (w: string): number => ZH_DAYS.indexOf(w === '天' ? '日' : w)
const ZH_DAY = '(?:周|星期|礼拜|週|禮拜)([一二三四五六日天])(?!报)'
const zh: DateWords = {
  head: '',
  tail: '(?:之前|以前|前)?',
  tight: true,
  dates: [
    [`${N}月${N}[日号號]`, ([m, d], t) => monthDay(num(m!), num(d!), t)],
    ['(今天|明天|大后天|大後天|后天|後天)', ([w], t) => fromToday(t, w === '今天' ? 0 : w === '明天' ? 1 : w!.startsWith('大') ? 3 : 2)],
    [`(这个?|這個?|本|下下个?|下下個?|下个?|下個?)${ZH_DAY}`, ([w, d], t) => inWeek(zhDay(d!), w!.startsWith('下下') ? 2 : w!.startsWith('下') ? 1 : 0, t)],
    [ZH_DAY, ([d], t) => nextDay(zhDay(d!), t)],
    [`${N}天[之以]?[后後]`, ([n], t) => fromToday(t, num(n!))],
    [`${N}(?:周|週|个?星期|個?星期)[之以]?[后後]`, ([n], t) => fromToday(t, num(n!) * 7)],
    ['(?:这个月底|這個月底|本月底|月底)', (_g, t) => monthEnd(t)]
  ],
  clock: `(?:(?<am>早上|上午|凌晨)|(?<pm>下午|晚上|中午))?${N.replace('(', '(?<h>')}[点點时時](?:(?<half>半)|${N.replace('(', '(?<m>')}分?)?(?:(?:到|至|-|~)(?:(?<am2>早上|上午)|(?<pm2>下午|晚上))?${N.replace('(', '(?<h2>')}[点點时時](?:(?<half2>半)|${N.replace('(', '(?<m2>')}分?)?)?`,
  repeats: [
    { re: '每[天日]', rule: () => '매일' },
    { re: '(?:每个?工作日|工作日每天)', rule: () => '평일마다' },
    { re: `每个?${ZH_DAY}`, rule: ([d]) => weekly(zhDay(d!)) },
    { re: `每${N}(天|周|个月)`, rule: ([n, u]) => every(num(n!), u === '天' ? '일' : u === '周' ? '주' : '개월') },
    { re: `每个?月${N}[日号]`, rule: ([n]) => monthly(num(n!)) },
    { re: '每个?月(?:底|最后一天)', rule: () => '매달 말일' },
    { re: '每年', rule: () => '매년' }
  ]
}

// ── 베트남어 ──
const VI_DAYS = ['[Cc]hủ nhật|CN', '[Tt]hứ (?:hai|2)|T2', '[Tt]hứ (?:ba|3)|T3', '[Tt]hứ (?:tư|4)|T4', '[Tt]hứ (?:năm|5)|T5', '[Tt]hứ (?:sáu|6)|T6', '[Tt]hứ (?:bảy|7)|T7']
const VI_DAY = `(${VI_DAYS.join('|')})`
const viDay = (w: string): number => dayAt(VI_DAYS, w)
const vi: DateWords = {
  head: '(?:(?:[Tt]rước|[Vv]ào|[Đđ]ến|[Hh]ạn) )?',
  tail: '',
  dates: [
    // 일/월 차례로 적는다
    ['(?:[Nn]gày )?(\\d{1,2})[/-](\\d{1,2})[/-](\\d{4})', ([d, m, y]) => real(Number(y), Number(m), Number(d))],
    ['(?:[Nn]gày )?(\\d{1,2})/(\\d{1,2})', ([d, m], t) => monthDay(Number(m), Number(d), t)],
    ['(?:[Nn]gày )?(\\d{1,2}) tháng (\\d{1,2})', ([d, m], t) => monthDay(Number(m), Number(d), t)],
    ['[Hh]ôm nay', (_g, t) => t],
    // 첫 글자를 크게 적은 Mai는 사람 이름일 때가 많다
    ['(?:[Nn]gày mai|mai)', (_g, t) => fromToday(t, 1)],
    ['[Nn]gày (?:kia|mốt)', (_g, t) => fromToday(t, 2)],
    [`${VI_DAY} tuần (này|sau|tới)`, ([d, w], t) => inWeek(viDay(d!), w === 'này' ? 0 : 1, t)],
    [VI_DAY, ([d], t) => nextDay(viDay(d!), t)],
    ['(\\d{1,3}) ngày (?:nữa|sau)', ([n], t) => fromToday(t, Number(n))],
    ['(\\d{1,2}) tuần (?:nữa|sau)', ([n], t) => fromToday(t, Number(n) * 7)],
    ['[Cc]uối tháng(?: này)?', (_g, t) => monthEnd(t)]
  ],
  clock: '(?:lúc )?(?<h>\\d{1,2})(?: ?giờ|h)(?: ?(?:(?<half>rưỡi)|(?<m>[0-5]?\\d)(?: ?phút)?))?(?: ?(?:(?<am>sáng)|(?<pm>chiều|tối|trưa)))?(?: ?(?:-|–|đến) ?(?<h2>\\d{1,2})(?: ?giờ|h)(?: ?(?:(?<half2>rưỡi)|(?<m2>[0-5]?\\d)(?: ?phút)?))?(?: ?(?:(?<am2>sáng)|(?<pm2>chiều|tối)))?)?',
  // 'họp 2 giờ'는 두 시간 회의일 수 있다
  vague: (text, g) => /giờ$/.test(text) && !/^lúc /.test(text) && Number(g['h']) < 7,
  repeats: [
    { re: '(?:[Hh][àằ]ng ngày|[Mm]ỗi ngày)', rule: () => '매일' },
    { re: '[Mm]ỗi ngày làm việc', rule: () => '평일마다' },
    { re: `[Mm]ỗi ${VI_DAY}`, rule: ([d]) => weekly(viDay(d!)) },
    { re: `${VI_DAY} h[àằ]ng tuần`, rule: ([d]) => weekly(viDay(d!)) },
    { re: '[Mm]ỗi (\\d{1,2}) (ngày|tuần|tháng)', rule: ([n, u]) => every(Number(n), u === 'ngày' ? '일' : u === 'tuần' ? '주' : '개월') },
    { re: '[Nn]gày (\\d{1,2}) h[àằ]ng tháng', rule: ([n]) => monthly(Number(n)) },
    { re: '[Cc]uối mỗi tháng', rule: () => '매달 말일' },
    { re: '(?:[Hh][àằ]ng năm|[Mm]ỗi năm)', rule: () => '매년' }
  ]
}

export const DATE_WORDS: Record<OtherLang, DateWords> = { en, ja, 'zh-Hans': zh, vi }
/** 시각의 숫자. 전각과 한자로 적은 것도 읽는다 */
export const clockNumber = num
