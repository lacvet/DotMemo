import type { TextTable } from '.'

/** 연차와 항목의 우클릭 메뉴 */
export default {
  '연차': { en: 'Leave', ja: '年休', 'zh-Hans': '年假', vi: 'Nghỉ phép' },
  '오전 반차': { en: 'Morning off', ja: '午前半休', 'zh-Hans': '上午半天假', vi: 'Nghỉ buổi sáng' },
  '오후 반차': { en: 'Afternoon off', ja: '午後半休', 'zh-Hans': '下午半天假', vi: 'Nghỉ buổi chiều' },
  '반반차': { en: 'Quarter day off', ja: '4分の1休', 'zh-Hans': '四分之一天假', vi: 'Nghỉ 1/4 ngày' },
  '연차 메모': { en: 'Leave note', ja: '年休のメモ', 'zh-Hans': '年假备注', vi: 'Ghi chú nghỉ phép' },
  '연차 메모…': { en: 'Leave note…', ja: '年休のメモ…', 'zh-Hans': '年假备注…', vi: 'Ghi chú nghỉ phép…' },
  '예: 가족 여행': { en: 'e.g. Family trip', ja: '例: 家族旅行', 'zh-Hans': '例如：家庭旅行', vi: 'VD: Du lịch gia đình' },
  '연차 지우기': { en: 'Remove leave', ja: '年休を削除', 'zh-Hans': '删除年假', vi: 'Xóa nghỉ phép' },
  '{date} 연차 지우기': { en: 'Remove leave on {date}', ja: '{date}の年休を削除', 'zh-Hans': '删除{date}的年假', vi: 'Xóa nghỉ phép {date}' },
  '연차 넣기': { en: 'Add leave', ja: '年休を追加', 'zh-Hans': '添加年假', vi: 'Thêm nghỉ phép' },
  '연차 고치기': { en: 'Edit leave', ja: '年休を編集', 'zh-Hans': '修改年假', vi: 'Sửa nghỉ phép' },
  '연차 {n}일 씀': { en: '{n, plural, one {# day} other {# days}} of leave used', ja: '年休 {n}日 使用', 'zh-Hans': '已休年假 {n} 天', vi: 'Đã nghỉ {n} ngày phép' },
  '연차 {n}일 남음': { en: '{n, plural, one {# day} other {# days}} of leave left', ja: '年休 残り{n}日', 'zh-Hans': '年假剩余 {n} 天', vi: 'Còn {n} ngày phép' },
  '쓴 연차와 남은 연차': { en: 'Leave used and left', ja: '使った年休と残りの年休', 'zh-Hans': '已休和剩余的年假', vi: 'Ngày phép đã nghỉ và còn lại' },
  '쓴 연차': { en: 'Used', ja: '使用', 'zh-Hans': '已休', vi: 'Đã nghỉ' },
  '쓸 예정': { en: 'Planned', ja: '予定', 'zh-Hans': '计划', vi: 'Dự định' },
  '남은 연차': { en: 'Left', ja: '残り', 'zh-Hans': '剩余', vi: 'Còn lại' },
  '받은 연차': { en: 'Leave granted', ja: '付与された年休', 'zh-Hans': '获得的年假', vi: 'Số ngày phép được cấp' },
  '예: 15': { en: 'e.g. 15', ja: '例: 15', 'zh-Hans': '例如：15', vi: 'VD: 15' },
  '한 해의 시작': { en: 'Year starts on', ja: '年度の始まり', 'zh-Hans': '年度开始日', vi: 'Ngày bắt đầu năm' },
  '시작하는 달': { en: 'Starting month', ja: '始まりの月', 'zh-Hans': '开始月份', vi: 'Tháng bắt đầu' },
  '시작하는 날': { en: 'Starting day', ja: '始まりの日', 'zh-Hans': '开始日期', vi: 'Ngày bắt đầu' },
  '{n}일@@날짜': { en: '{n}', ja: '{n}日', 'zh-Hans': '{n}日', vi: 'Ngày {n}' },
  '연차를 쓴 날': { en: 'Days off taken', ja: '年休の日', 'zh-Hans': '休假日期', vi: 'Các ngày nghỉ phép' },
  '달력의 날짜를 우클릭하면 연차와 반차를 넣을 수 있습니다.': {
    en: 'Right-click a day in the calendar to add a full or half day off.', ja: 'カレンダーの日付を右クリックすると、年休や半休を追加できます。',
    'zh-Hans': '右键点击日历中的日期即可添加年假或半天假。', vi: 'Nhấp chuột phải vào một ngày trên lịch để thêm nghỉ cả ngày hoặc nửa ngày.'
  },
  '여러 날 한꺼번에 넣기': { en: 'Add several days at once', ja: '複数の日をまとめて追加', 'zh-Hans': '一次添加多天', vi: 'Thêm nhiều ngày cùng lúc' },
  '첫날': { en: 'First day', ja: '初日', 'zh-Hans': '第一天', vi: 'Ngày đầu' },
  '마지막 날': { en: 'Last day', ja: '最終日', 'zh-Hans': '最后一天', vi: 'Ngày cuối' },
  '넣기@@날짜': { en: 'Add', ja: '追加', 'zh-Hans': '添加', vi: 'Thêm' },
  '주말과 쉬는 날은 빼고 넣습니다.': { en: 'Weekends and days off are skipped.', ja: '週末と休日は除いて追加します。', 'zh-Hans': '会跳过周末和休息日。', vi: 'Bỏ qua cuối tuần và ngày nghỉ.' },
  '넣을 날이 없습니다. 쉬는 날이거나 이미 연차가 있습니다.': {
    en: 'No days to add. They are days off or already have leave.', ja: '追加できる日がありません。休日か、すでに年休があります。',
    'zh-Hans': '没有可添加的日期。这些日期是休息日或已有年假。', vi: 'Không có ngày nào để thêm. Đó là ngày nghỉ hoặc đã có nghỉ phép.'
  },
  '{date} {leave}를 넣었습니다.': { en: 'Added for {date}: {leave}.', ja: '{date}に{leave}を追加しました。', 'zh-Hans': '已添加{date}的{leave}。', vi: 'Đã thêm cho {date}: {leave}.' },
  '{date} {leave}를 지웠습니다.': { en: 'Removed from {date}: {leave}.', ja: '{date}の{leave}を削除しました。', 'zh-Hans': '已删除{date}的{leave}。', vi: 'Đã xóa khỏi {date}: {leave}.' },
  '{leave}를 {date}로 옮겼습니다.': { en: 'Moved to {date}: {leave}.', ja: '{leave}を{date}に移動しました。', 'zh-Hans': '已将{leave}移至{date}。', vi: 'Đã chuyển sang {date}: {leave}.' },
  '연차 {n}일을 넣었습니다.': { en: 'Added {n, plural, one {# day} other {# days}} of leave.', ja: '年休を{n}日追加しました。', 'zh-Hans': '已添加 {n} 天年假。', vi: 'Đã thêm {n} ngày phép.' },
  '그날에는 이미 연차가 있습니다.': { en: 'That day already has leave.', ja: 'その日にはすでに年休があります。', 'zh-Hans': '那天已有年假。', vi: 'Ngày đó đã có nghỉ phép.' },
  '이 날에 새 기록': { en: 'New note on this day', ja: 'この日に新しいノート', 'zh-Hans': '在这一天新建笔记', vi: 'Ghi chú mới cho ngày này' },
  '회사 쉬는 날로 정하기…': { en: 'Set as company day off…', ja: '会社の休日に設定…', 'zh-Hans': '设为公司休息日…', vi: 'Đặt làm ngày nghỉ của công ty…' },
  '이 날 보기': { en: 'View this day', ja: 'この日を表示', 'zh-Hans': '查看这一天', vi: 'Xem ngày này' },
  '이 주 보기': { en: 'View this week', ja: 'この週を表示', 'zh-Hans': '查看这一周', vi: 'Xem tuần này' },
  '글 복사': { en: 'Copy text', ja: 'テキストをコピー', 'zh-Hans': '复制文本', vi: 'Sao chép văn bản' },
  '이름 복사': { en: 'Copy name', ja: '名前をコピー', 'zh-Hans': '复制名称', vi: 'Sao chép tên' }
} satisfies TextTable
