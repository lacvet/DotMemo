import { afterEach, describe, expect, it } from 'vitest'
import { allTexts } from '../../../build/texts'
import { annotatedMark, editedMark, unmarked } from '../../../src/shared/file-marks'
import { setTexts, tr } from '../../../src/shared/i18n'
import { fullDate, fullDateWeek, monthDay, monthDayWeek, monthName, monthTick, num, numericDate, weekdays, yearMonth } from '../../../src/shared/i18n/dates'
import { fromSystem, type Lang, LANGS, readLang } from '../../../src/shared/i18n/langs'
import { dateWithin } from '../../../src/renderer/src/lib/format'
import { fill, parse } from '../../../src/shared/i18n/message'
import { repeatRule } from '../../../src/shared/repeat'
import { showRule, showTask } from '../../../src/shared/repeat-words'

const texts = allTexts()
const speak = (lang: Lang): void => setTexts(lang, lang === 'ko' ? {} : Object.fromEntries(Object.entries(texts).map(([k, row]) => [k, row[lang]!])))
afterEach(() => speak('ko'))

describe('언어를 정하는 차례', () => {
  it('시스템이 좋아하는 언어 가운데 처음 맞는 것을 쓴다', () => {
    expect(fromSystem(['ko-KR', 'en-US'])).toBe('ko')
    expect(fromSystem(['fr-FR', 'vi'])).toBe('vi')
    expect(fromSystem(['en-GB'])).toBe('en')
    expect(fromSystem(['ja'])).toBe('ja')
  })
  it('중국어는 어느 지역이어도 간체로 보인다', () => {
    for (const tag of ['zh-CN', 'zh-Hans-SG', 'zh_TW', 'zh-Hant-HK']) expect(fromSystem([tag])).toBe('zh-Hans')
  })
  it('다섯 언어가 아니면 영어다', () => {
    expect(fromSystem(['fr-FR', 'de'])).toBe('en')
    expect(fromSystem([])).toBe('en')
  })
  it('설정이 없는 자료는 시스템이 영어여도 한국어다', () => {
    expect(readLang(undefined, ['en-US'])).toBe('ko')
    expect(readLang('system', ['en-US'])).toBe('en')
    expect(readLang('ja', ['en-US'])).toBe('ja')
    expect(readLang('없는 언어', ['en-US'])).toBe('ko')
  })
})

describe('글에 값을 끼운다', () => {
  const say = (text: string, values: Record<string, string | number>): string => fill(parse(text), values, new Intl.PluralRules('en-US'))
  it('영어의 단수와 복수', () => {
    const t = '{n, plural, one {# note} other {# notes}} in {name}'
    expect(say(t, { n: 1, name: 'A' })).toBe('1 note in A')
    expect(say(t, { n: 0, name: 'A' })).toBe('0 notes in A')
    // 쉼표를 찍은 수도 센다
    expect(say(t, { n: '1,234', name: 'A' })).toBe('1,234 notes in A')
  })
  it('값에 괄호나 #이 있어도 다시 읽지 않는다', () => {
    expect(say('{n, plural, one {#: {name}} other {# ({name})}}', { n: 2, name: '{n} #1' })).toBe('2 ({n} #1)')
  })
  it('짝이 맞지 않는 괄호는 글자로 둔다', () => expect(say('a { b', {})).toBe('a { b'))
})

describe('날짜와 수', () => {
  it('한국어는 쓰던 모양 그대로다', () => {
    expect([monthDay('2026-03-05'), monthDayWeek('2026-03-05'), fullDate('2026-03-05'), fullDateWeek('2026-03-05'), yearMonth('2026-03'), monthName('2026-03'), numericDate('2026-03-05')])
      .toEqual(['3월 5일', '3월 5일 (목)', '2026년 3월 5일', '2026년 3월 5일 목요일', '2026년 3월', '3월', '2026. 3. 5.'])
    expect(weekdays().join('')).toBe('일월화수목금토')
  })
  it('다른 언어는 그 언어의 모양을 따른다', () => {
    const seen = LANGS.slice(1).map((l) => { speak(l.id); return [fullDate('2026-03-05'), weekdays()[4], num(1234567.5)] })
    expect(seen).toEqual([
      ['Mar 5, 2026', 'Thu', '1,234,567.5'], ['2026年3月5日', '木', '1,234,567.5'], ['2026年3月5日', '周四', '1,234,567.5'], ['5 thg 3, 2026', 'Thứ 5', '1.234.567,5']
    ])
  })
  it('열두 달을 늘어놓을 때는 베트남어만 더 짧게 적는다', () => {
    expect(LANGS.map((l) => { speak(l.id); return monthTick('2026-12') })).toEqual(['12월', 'Dec', '12月', '12月', 'Thg 12'])
  })
  it('문장 가운데의 어제와 내일은 작은 글자로 잇고, 요일과 달은 그대로 둔다', () => {
    const seen = LANGS.map((l) => { speak(l.id); return ['2026-12-23', '2026-12-28', '2026-12-31'].map((d) => tr('{date} 끝냄', { date: dateWithin(d, '2026-12-24') })) })
    expect(seen).toEqual([
      ['어제 끝냄', '월요일 끝냄', '12월 31일 끝냄'], ['Done yesterday', 'Done Monday', 'Done Dec 31'], ['昨日に完了', '月曜日に完了', '12月31日に完了'],
      ['昨天完成', '星期一完成', '12月31日完成'], ['Xong hôm qua', 'Xong Thứ Hai', 'Xong 31 thg 12']
    ])
  })
  it('달의 이름은 제목이라 큰 글자로 시작한다', () => {
    expect(LANGS.map((l) => { speak(l.id); return yearMonth('2026-03') })).toEqual(['2026년 3월', 'March 2026', '2026年3月', '2026年3月', 'Tháng 3 năm 2026'])
  })
})

describe('기록에 적힌 반복 규칙', () => {
  const RULES = ['매일', '평일마다', '매주', '매주 월', '매주 월·수·금', '3일마다', '2주마다', '6개월마다', '매달 15일', '매달 말일', '매년']
  it('시험하는 규칙은 모두 앱이 읽는 규칙이다', () => {
    for (const r of RULES) expect(repeatRule(`청소 (${r})`), r).toBe(r)
  })
  it('한국어는 적힌 그대로 보인다', () => expect(RULES.map(showRule)).toEqual(RULES))
  it('다른 언어의 화면에는 그 언어로 보이고 기록은 바뀌지 않는다', () => {
    const seen = Object.fromEntries(LANGS.slice(1).map((l) => { speak(l.id); return [l.id, RULES.map(showRule)] }))
    expect(seen).toMatchInlineSnapshot(`
      {
        "en": [
          "Every day",
          "Every weekday",
          "Every week",
          "Every Mon",
          "Every Mon, Wed, Fri",
          "Every 3 days",
          "Every 2 weeks",
          "Every 6 months",
          "Day 15 of every month",
          "Last day of every month",
          "Every year",
        ],
        "ja": [
          "毎日",
          "平日毎日",
          "毎週",
          "毎週月曜日",
          "毎週月・水・金曜日",
          "3日ごと",
          "2週ごと",
          "6か月ごと",
          "毎月15日",
          "毎月末日",
          "毎年",
        ],
        "vi": [
          "Hằng ngày",
          "Thứ Hai đến thứ Sáu",
          "Hằng tuần",
          "Hằng tuần vào Thứ 2",
          "Hằng tuần vào Thứ 2, Thứ 4, Thứ 6",
          "3 ngày một lần",
          "2 tuần một lần",
          "6 tháng một lần",
          "Ngày 15 hằng tháng",
          "Ngày cuối hằng tháng",
          "Hằng năm",
        ],
        "zh-Hans": [
          "每天",
          "每周一至周五",
          "每周",
          "每周一",
          "每周一、周三、周五",
          "每 3 天",
          "每 2 周",
          "每 6 个月",
          "每月 15 日",
          "每月最后一天",
          "每年",
        ],
      }
    `)
    speak('en')
    expect(showTask('Clean up (매주 월)', '매주 월')).toBe(`Clean up (${showRule('매주 월')})`)
    expect(showTask('Clean up', null)).toBe('Clean up')
  })
})

describe('번역과 코드가 함께 쓰는 말', () => {
  it('고친 그림의 이름은 어느 언어에서 붙인 것도 알아본다', () => {
    for (const l of LANGS) {
      speak(l.id)
      const names = [`photo${annotatedMark()}`, `photo${editedMark()}_2`, `photo${annotatedMark()}${editedMark()}`]
      speak('ko')
      expect(names.map(unmarked), l.id).toEqual(['photo', 'photo', 'photo'])
    }
  })
  it('마이크 문제를 알리는 글에는 어느 언어에서나 마이크라는 말이 있다', () => {
    const keys = Object.keys(texts).filter((k) => k.includes('마이크') && /못|없|막/.test(k))
    expect(keys.length).toBeGreaterThan(0)
    for (const l of LANGS) { speak(l.id); expect(keys.filter((k) => !(l.id === 'ko' ? k : texts[k]![l.id]!).toLowerCase().includes(tr('마이크').toLowerCase())), l.id).toEqual([]) }
  })
})
