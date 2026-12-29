import type { TextTable } from '.'

/** 여러 날 일정 */
export default {
  '일정: {title}': { en: 'Schedule: {title}', ja: '予定: {title}', 'zh-Hans': '日程：{title}', vi: 'Lịch: {title}' },
  '여러 날 일정 넣기…': { en: 'Add multi-day event…', ja: '複数日の予定を追加…', 'zh-Hans': '添加多日日程…', vi: 'Thêm lịch nhiều ngày…' },
  '여러 날 일정 넣기': { en: 'Add multi-day event', ja: '複数日の予定を追加', 'zh-Hans': '添加多日日程', vi: 'Thêm lịch nhiều ngày' },
  '여러 날 일정 고치기': { en: 'Edit multi-day event', ja: '複数日の予定を編集', 'zh-Hans': '修改多日日程', vi: 'Sửa lịch nhiều ngày' },
  '일정 고치기…': { en: 'Edit event…', ja: '予定を編集…', 'zh-Hans': '修改日程…', vi: 'Sửa lịch…' },
  '일정 지우기': { en: 'Remove event', ja: '予定を削除', 'zh-Hans': '删除日程', vi: 'Xóa lịch' },
  '이 이름으로 새 기록': { en: 'New note with this name', ja: 'この名前で新しいノート', 'zh-Hans': '以此名称新建笔记', vi: 'Ghi chú mới với tên này' },
  '예: 부산 출장': { en: 'e.g. Busan trip', ja: '例: 釜山出張', 'zh-Hans': '例如：釜山出差', vi: 'VD: Công tác Busan' },
  '메모. 예: 숙소, 만날 사람': { en: 'Note, e.g. hotel, who to meet', ja: 'メモ。例: 宿、会う人', 'zh-Hans': '备注，例如：住处、要见的人', vi: 'Ghi chú, VD: chỗ ở, người cần gặp' },
  '마지막 날이 첫날보다 앞섭니다.': { en: 'The last day is before the first day.', ja: '最終日が初日より前です。', 'zh-Hans': '最后一天早于第一天。', vi: 'Ngày cuối ở trước ngày đầu.' },
  '날짜를 고르세요.': { en: 'Pick the dates.', ja: '日付を選んでください。', 'zh-Hans': '请选择日期。', vi: 'Hãy chọn ngày.' },
  '{n}일 동안': { en: '{n, plural, one {# day} other {# days}}', ja: '{n}日間', 'zh-Hans': '共 {n} 天', vi: 'Trong {n} ngày' },
  '일정 ‘{title}’을 넣었습니다.': { en: 'Added “{title}”.', ja: '予定「{title}」を追加しました。', 'zh-Hans': '已添加日程“{title}”。', vi: 'Đã thêm lịch “{title}”.' },
  '일정 ‘{title}’을 고쳤습니다.': { en: 'Updated “{title}”.', ja: '予定「{title}」を変更しました。', 'zh-Hans': '已修改日程“{title}”。', vi: 'Đã sửa lịch “{title}”.' },
  '일정 ‘{title}’을 지웠습니다.': { en: 'Removed “{title}”.', ja: '予定「{title}」を削除しました。', 'zh-Hans': '已删除日程“{title}”。', vi: 'Đã xóa lịch “{title}”.' },
  '일정 ‘{title}’을 {date}로 옮겼습니다.': { en: 'Moved “{title}” to {date}.', ja: '予定「{title}」を{date}に移動しました。', 'zh-Hans': '已将日程“{title}”移至{date}。', vi: 'Đã chuyển lịch “{title}” sang {date}.' }
} satisfies TextTable
