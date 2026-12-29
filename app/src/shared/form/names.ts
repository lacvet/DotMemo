/** 빈칸 이름을 읽는 표. 화면의 언어와 상관없이 다섯 언어의 이름을 모두 알아본다 */
import type { Lang } from '../i18n'
import type { ListField } from './types'

/** 이름을 견줄 때 쓰는 모양 */
export const blankKey = (name: string): string => name.trim().normalize('NFC').toLowerCase()

export const LIST_FIELDS: Record<ListField, Record<Lang, string>> = {
  no: { ko: '번호', en: 'No', ja: '番号', 'zh-Hans': '编号', vi: 'Số thứ tự' },
  text: { ko: '내용', en: 'Text', ja: '内容', 'zh-Hans': '内容', vi: 'Nội dung' },
  person: { ko: '담당', en: 'Assignee', ja: '担当者', 'zh-Hans': '负责人', vi: 'Phụ trách' },
  time: { ko: '시간', en: 'Time', ja: '時刻', 'zh-Hans': '时间', vi: 'Thời gian' },
  due: { ko: '기한', en: 'Due', ja: '期限', 'zh-Hans': '截止日期', vi: 'Hạn' },
  done: { ko: '완료', en: 'Done', ja: '完了', 'zh-Hans': '完成', vi: 'Hoàn thành' }
}
const FIELD_OF = new Map<string, ListField>(
  (Object.entries(LIST_FIELDS) as [ListField, Record<Lang, string>][]).flatMap(([field, names]) => [field, ...Object.values(names)].map((n) => [blankKey(n), field] as const))
)
// 앱 화면이 '번호'와 '내용'을 옮긴 글
FIELD_OF.set('number', 'no').set('contents', 'text')

/** `할 일.내용` → 머리글과 칸. 점 뒤가 아는 칸 이름이 아니면 그냥 이름이다(`Rev.No` 같은 것도 있다) */
export function listBlank(name: string): { list: string; field: ListField } | null {
  const at = name.lastIndexOf('.')
  if (at <= 0) return null
  const field = FIELD_OF.get(blankKey(name.slice(at + 1)))
  const list = name.slice(0, at).trim()
  return field && list ? { list, field } : null
}

/** 앱이 값을 아는 이름. 템플릿 변수와 같은 말에 제목, 시작, 끝, 기간, 태그, 상태, 본문을 더했다 */
export type Base =
  | 'title' | 'date' | 'longDate' | 'weekday' | 'year' | 'month' | 'day' | 'time' | 'start' | 'end' | 'period'
  | 'project' | 'tags' | 'status' | 'author' | 'today' | 'week' | 'monthWeek' | 'thisWeek' | 'body'

export const BASE_NAMES: Record<Base, Record<Lang, string>> = {
  title: { ko: '제목', en: 'Title', ja: 'タイトル', 'zh-Hans': '标题', vi: 'Tiêu đề' },
  date: { ko: '날짜', en: 'Date', ja: '日付', 'zh-Hans': '日期', vi: 'Ngày' },
  longDate: { ko: '날짜_한글', en: 'Long_date', ja: '日付_長', 'zh-Hans': '长日期', vi: 'Ngày_đầy_đủ' },
  weekday: { ko: '요일', en: 'Weekday', ja: '曜日', 'zh-Hans': '星期', vi: 'Thứ' },
  year: { ko: '연도', en: 'Year', ja: '年', 'zh-Hans': '年份', vi: 'Năm' },
  month: { ko: '월', en: 'Month', ja: '月', 'zh-Hans': '月份', vi: 'Tháng' },
  day: { ko: '일', en: 'Day', ja: '日', 'zh-Hans': '日', vi: 'Ngày_trong_tháng' },
  time: { ko: '시간', en: 'Time', ja: '時刻', 'zh-Hans': '时间', vi: 'Thời gian' },
  start: { ko: '시작', en: 'Start', ja: '開始', 'zh-Hans': '开始', vi: 'Bắt đầu' },
  end: { ko: '끝', en: 'End', ja: '終了', 'zh-Hans': '结束', vi: 'Kết thúc' },
  period: { ko: '기간', en: 'Period', ja: '期間', 'zh-Hans': '期间', vi: 'Kỳ' },
  project: { ko: '프로젝트', en: 'Project', ja: 'プロジェクト', 'zh-Hans': '项目', vi: 'Dự án' },
  tags: { ko: '태그', en: 'Tags', ja: 'タグ', 'zh-Hans': '标签', vi: 'Thẻ' },
  status: { ko: '상태', en: 'Status', ja: '状態', 'zh-Hans': '状态', vi: 'Trạng thái' },
  author: { ko: '작성자', en: 'Author', ja: '作成者', 'zh-Hans': '作者', vi: 'Người viết' },
  today: { ko: '오늘', en: 'Today', ja: '今日', 'zh-Hans': '今天', vi: 'Hôm nay' },
  week: { ko: '주차', en: 'Week', ja: '週', 'zh-Hans': '周次', vi: 'Tuần' },
  monthWeek: { ko: '월주차', en: 'Month_week', ja: '月の週', 'zh-Hans': '月周次', vi: 'Tuần_trong_tháng' },
  thisWeek: { ko: '이번주', en: 'This_week', ja: '今週', 'zh-Hans': '本周', vi: 'Tuần này' },
  body: { ko: '본문', en: 'Body', ja: '本文', 'zh-Hans': '正文', vi: 'Nội dung' }
}
/** 같은 뜻의 다른 이름 */
const MORE: readonly (readonly [Base, string])[] = [
  ['author', '사용자'], ['author', 'User'], ['tags', 'Tag'], ['week', '週番号'],
  // 앱 화면이 같은 말을 옮긴 글. 화면에서 본 이름을 양식에 적어도 읽는다
  ['weekday', 'Days of the week'], ['weekday', 'Thứ trong tuần'], ['period', 'Khoảng thời gian']
]
const BASE_OF = new Map<string, Base>([
  ...(Object.entries(BASE_NAMES) as [Base, Record<Lang, string>][]).flatMap(([base, names]) => Object.values(names).map((n) => [blankKey(n), base] as const)),
  ...MORE.map(([base, n]) => [blankKey(n), base] as const)
])
export const baseOf = (name: string): Base | null => BASE_OF.get(blankKey(name)) ?? null

/** 머리글을 견줄 때 쓰는 모양. 앞의 번호, 빈칸, 문장 부호를 뺀다: `1. 결정 사항:`과 `결정사항`은 같다 */
export const headKey = (heading: string): string =>
  blankKey(heading)
    .replace(/^(?:\d+(?:\.\d+)*[.)]?|[가-힣a-z][.)]|\(\d+\)|[ivx]+[.)])\s+/u, '')
    .replace(/[\s\p{P}\p{S}]/gu, '')
