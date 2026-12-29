/** 화면의 언어로 적은 날짜, 시각, 반복. 오늘은 2026-12-29(화)다 */
import { afterEach, describe, expect, it } from 'vitest'
import { setTexts } from '../../../src/shared/i18n'
import type { OtherLang } from '../../../src/shared/i18n/langs'
import { parseDateWords, parseTimeWords, readQuickTask } from '../../../src/shared/quick-task'

const today = '2026-12-29'
afterEach(() => setTexts('ko'))
/** 읽은 결과를 '날짜 | 남은 글'로. 읽지 못하면 날짜가 '-'다 */
const read = (text: string): string => {
  const r = readQuickTask(text, today)
  return `${r.due ?? '-'} | ${r.text}`
}
const CASES: Record<OtherLang, [string, string][]> = {
  en: [
    ['Call the supplier tomorrow at 2pm', '2026-12-30 | Call the supplier 14:00'],
    ['Tomorrow, call the supplier', '2026-12-30 | call the supplier'],
    ['Quote by Friday', '2027-01-01 | Quote'],
    ['Review next Monday 9:30 am', '2027-01-04 | Review 09:30'],
    ['Send the report by Jan 5th', '2027-01-05 | Send the report'],
    ['5 February 2027 Audit', '2027-02-05 | Audit'],
    ['Prototype in 2 weeks', '2027-01-12 | Prototype'],
    ['Close the books end of the month', '2026-12-31 | Close the books'],
    ['Meeting tomorrow 2-4pm', '2026-12-30 | Meeting 14:00-16:00'],
    ['Meeting tomorrow 11am-1pm', '2026-12-30 | Meeting 11:00-13:00'],
    ['Meeting tomorrow 11-1pm', '2026-12-30 | Meeting 11:00-13:00'],
    ['12/31/2026 Party', '2026-12-31 | Party'],
    ['Every Monday at 9:30 team report', '2027-01-04 | team report 09:30 (매주 월)'],
    ['Every 2 weeks clean the filter', '2026-12-29 | clean the filter (2주마다)'],
    ['Daily backup', '2026-12-29 | backup (매일)'],
    // 읽지 않을 것
    ['Buy 3', '- | Buy 3'],
    ['Sort what may 5', '2027-05-05 | Sort what'],
    ['Where the team sat', '- | Where the team sat'],
    ['Plan for 2027', '- | Plan for 2027']
  ],
  ja: [
    ['明日14時に業者へ電話', '2026-12-30 | 業者へ電話 14:00'],
    ['業者へ電話 明日14時', '2026-12-30 | 業者へ電話 14:00'],
    ['業者へ電話 明日午後2時半', '2026-12-30 | 業者へ電話 14:30'],
    ['金曜日までに見積書', '2027-01-01 | 見積書'],
    ['見積書 金曜まで', '2027-01-01 | 見積書'],
    ['来週の月曜日 定例会議', '2027-01-04 | 定例会議'],
    ['1月5日 監査', '2027-01-05 | 監査'],
    ['３日後 確認', '2027-01-01 | 確認'],
    ['2週間後 試作品', '2027-01-12 | 試作品'],
    ['月末 締め', '2026-12-31 | 締め'],
    ['明後日10時から12時 会議', '2026-12-31 | 会議 10:00-12:00'],
    ['毎週月曜日 週報', '2027-01-04 | 週報 (매주 월)'],
    ['毎月25日 請求書', '2027-01-25 | 請求書 (매달 25일)'],
    ['明日香さんに連絡', '- | 明日香さんに連絡'],
    ['毎日新聞に連絡', '- | 毎日新聞に連絡'],
    ['3時間の会議を準備', '- | 3時間の会議を準備']
  ],
  'zh-Hans': [
    ['明天下午3点给供应商打电话', '2026-12-30 | 给供应商打电话 15:00'],
    ['给供应商打电话 明天下午三点半', '2026-12-30 | 给供应商打电话 15:30'],
    ['周五之前提交报价单', '2027-01-01 | 提交报价单'],
    ['下周一 例会', '2027-01-04 | 例会'],
    ['下下周三 评审', '2027-01-13 | 评审'],
    ['1月5号 审核', '2027-01-05 | 审核'],
    ['三天后 确认', '2027-01-01 | 确认'],
    ['月底 结账', '2026-12-31 | 结账'],
    ['后天上午10点到12点 会议', '2026-12-31 | 会议 10:00-12:00'],
    ['每周一 周报', '2027-01-04 | 周报 (매주 월)'],
    ['每天 备份', '2026-12-29 | 备份 (매일)'],
    ['3点意见要整理', '- | 3点意见要整理'],
    ['周日报要改', '- | 周日报要改']
  ],
  vi: [
    ['Gọi nhà cung cấp ngày mai 14h', '2026-12-30 | Gọi nhà cung cấp 14:00'],
    ['Ngày mai lúc 2 giờ chiều gọi nhà cung cấp', '2026-12-30 | gọi nhà cung cấp 14:00'],
    ['Báo giá trước thứ sáu', '2027-01-01 | Báo giá'],
    ['Họp thứ hai tuần sau 9h30', '2027-01-04 | Họp 09:30'],
    ['Báo cáo 15/1', '2027-01-15 | Báo cáo'],
    ['Báo cáo 4/8', '2027-08-04 | Báo cáo'],
    ['Kiểm tra 3 ngày nữa', '2027-01-01 | Kiểm tra'],
    ['Chốt sổ cuối tháng', '2026-12-31 | Chốt sổ'],
    ['Mỗi thứ hai báo cáo tuần', '2027-01-04 | báo cáo tuần (매주 월)'],
    ['Gọi cho Mai', '- | Gọi cho Mai'],
    ['Họp 2 giờ', '- | Họp 2 giờ']
  ]
}
for (const [lang, cases] of Object.entries(CASES) as [OtherLang, [string, string][]][]) describe(lang, () => {
  it.each(cases)('%s', (text, want) => {
    setTexts(lang)
    expect(read(text)).toBe(want)
  })
  it('남긴 글자의 자리가 적은 글과 맞는다', () => {
    setTexts(lang)
    for (const [text] of cases) {
      const r = readQuickTask(text, today)
      expect(r.keep.map((i) => text[i]).join('') + r.tail).toBe(r.text)
    }
  })
  it('한국어도 그대로 읽는다', () => {
    setTexts(lang)
    expect(read('내일 14시 업체 전화')).toBe('2026-12-30 | 업체 전화 14:00')
    expect(read('2027-01-15 14:00-15:30 회의')).toBe('2027-01-15 | 회의 14:00-15:30')
  })
})
describe('한 가지만 적은 칸', () => {
  it('날짜', () => {
    const only: [OtherLang, string, string][] = [['en', 'tomorrow', '2026-12-30'], ['en', 'fri', ''], ['en', 'Friday', '2027-01-01'], ['ja', '明日', '2026-12-30'], ['zh-Hans', '下周一', '2027-01-04'], ['vi', 'ngày mai', '2026-12-30'], ['vi', '4/8', '2027-08-04']]
    for (const [l, text, want] of only) {
      setTexts(l)
      expect(parseDateWords(text, today) ?? '', `${l} ${text}`).toBe(want)
    }
  })
  it('시각', () => {
    const only: [OtherLang, string, number, number | null][] = [['en', '2pm', 840, null], ['en', '9:30', 570, null], ['en', '12am', 0, null], ['ja', '午後2時', 840, null], ['zh-Hans', '下午两点', 840, null], ['vi', '14h30', 870, null], ['vi', '2 giờ', 840, null], ['ja', '1400', 840, null]]
    for (const [l, text, start, end] of only) {
      setTexts(l)
      expect(parseTimeWords(text), `${l} ${text}`).toMatchObject({ start, end })
    }
  })
  it('한국어 화면에서는 다른 말을 읽지 않는다', () => {
    setTexts('ko')
    expect(read('Quote by Friday')).toBe('- | Quote by Friday')
    expect(parseDateWords('明日', today)).toBeNull()
  })
})
