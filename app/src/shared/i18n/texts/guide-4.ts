import type { TextTable } from '.'

/** 5.30.0의 가이드와 새로운 기능 */
export default {
  '연차와 반차': {
    en: 'Full and half days off',
    ja: '年休と半休',
    'zh-Hans': '年假和半天假',
    vi: 'Nghỉ phép cả ngày và nửa ngày'
  },
  '우클릭 메뉴': {
    en: 'Right-click menus',
    ja: '右クリックメニュー',
    'zh-Hans': '右键菜单',
    vi: 'Menu chuột phải'
  },
  '달력의 날짜를 우클릭해 연차, 오전 반차, 오후 반차, 반반차를 넣고, 같은 메뉴에서 메모를 적거나 지웁니다. 여러 날은 달력 위의 ‘연차’를 누르고 ‘여러 날 한꺼번에 넣기’로 넣습니다. 주말과 쉬는 날은 빠집니다. 쓴 개수는 3월 1일부터 1년으로 세고, 회사가 다르면 ‘한 해의 시작’을 바꿉니다.': {
    en: 'Right-click a day in the calendar to add a full day, a morning, an afternoon or a quarter day off, and write a note or remove it from the same menu. For several days, click the leave button above the calendar and choose “Add several days at once”. Weekends and days off are skipped. Used days are counted for a year from March 1; if your company differs, change “Year starts on”.',
    ja: 'カレンダーの日付を右クリックして年休、午前半休、午後半休、4分の1休を入れ、同じメニューでメモを書いたり削除したりします。複数の日は、カレンダー上の「年休」を押して「複数の日をまとめて追加」で入れます。週末と休日は除きます。使った日数は3月1日から1年で数え、会社が違うときは「年度の始まり」を変えます。',
    'zh-Hans': '右键点击日历中的日期，可添加年假、上午半天假、下午半天假或四分之一天假，并在同一菜单中写备注或删除。要添加多天，请点击日历上方的“年假”，选择“一次添加多天”。周末和休息日会跳过。已休天数从3月1日起按一年计算，若公司不同，请修改“年度开始日”。',
    vi: 'Nhấp chuột phải vào một ngày trên lịch để thêm nghỉ cả ngày, buổi sáng, buổi chiều hoặc 1/4 ngày, rồi ghi chú hoặc xóa trong cùng menu. Với nhiều ngày, bấm nút nghỉ phép phía trên lịch và chọn “Thêm nhiều ngày cùng lúc”. Cuối tuần và ngày nghỉ được bỏ qua. Số ngày đã nghỉ tính trong một năm từ ngày 1 tháng 3; nếu công ty bạn khác, hãy đổi “Ngày bắt đầu năm”.'
  },
  '기록뿐 아니라 할 일, 알림, 첨부 파일, 정한 것, 연결된 기록, 휴지통의 줄과 달력의 날짜도 우클릭하면 할 수 있는 일이 나옵니다. 키보드로는 줄에 초점을 두고 [[Shift+F10]]이나 메뉴 키를 누릅니다.': {
    en: 'Besides notes, right-click a task, reminder, attachment, decision, linked note, trash item or calendar day to see what you can do with it. On the keyboard, focus the row and press [[Shift+F10]] or the menu key.',
    ja: 'ノートだけでなく、タスク、通知、添付ファイル、決めたこと、リンクされたノート、ゴミ箱の行、カレンダーの日付も右クリックすると、できることが出ます。キーボードでは行に焦点を置いて[[Shift+F10]]かメニューキーを押します。',
    'zh-Hans': '除了笔记，右键点击待办、提醒、附件、决定、关联笔记、回收站中的项目或日历中的日期，也会显示可执行的操作。用键盘时，将焦点放在该行，按[[Shift+F10]]或菜单键。',
    vi: 'Ngoài ghi chú, nhấp chuột phải vào việc cần làm, lời nhắc, tệp đính kèm, điều đã quyết, ghi chú liên kết, mục trong thùng rác hoặc ngày trên lịch để xem những việc làm được. Trên bàn phím, đặt tiêu điểm vào dòng rồi nhấn [[Shift+F10]] hoặc phím menu.'
  }
} satisfies TextTable
