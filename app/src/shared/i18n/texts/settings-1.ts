import type { TextTable } from '.'

export default {
  '집중': { en: 'Focus', ja: '集中', 'zh-Hans': '专注', vi: 'Tập trung' },
  '휴식': { en: 'Break', ja: '休憩', 'zh-Hans': '休息', vi: 'Nghỉ' },
  '긴 휴식': { en: 'Long break', ja: '長い休憩', 'zh-Hans': '长休息', vi: 'Nghỉ dài' },
  '집중 시간이 끝났습니다. {MINUTES}분 쉬세요.': {
    en: 'Focus time is over. Take a {MINUTES}-minute break.',
    ja: '集中時間が終わりました。{MINUTES}分休憩してください。',
    'zh-Hans': '专注时间结束。休息 {MINUTES} 分钟吧。',
    vi: 'Hết giờ tập trung. Hãy nghỉ {MINUTES} phút.'
  },
  '휴식이 끝났습니다. 다시 집중할 시간입니다.': { en: 'The break is over. Time to focus again.', ja: '休憩が終わりました。また集中する時間です。', 'zh-Hans': '休息结束。该重新专注了。', vi: 'Hết giờ nghỉ. Đã đến lúc tập trung trở lại.' },
  ' · {rounds}회 완료': { en: ' · {rounds, plural, one {# round} other {# rounds}} done', ja: ' · {rounds}回完了', 'zh-Hans': ' · 已完成 {rounds} 轮', vi: ' · xong {rounds} lượt' },
  '잠시 멈춤': { en: 'Pause', ja: '一時停止', 'zh-Hans': '暂停', vi: 'Tạm dừng' },
  '계속': { en: 'Resume', ja: '再開', 'zh-Hans': '继续', vi: 'Tiếp tục' },
  '휴식으로 넘어가기': { en: 'Skip to break', ja: '休憩に進む', 'zh-Hans': '跳到休息', vi: 'Chuyển sang nghỉ' },
  '집중으로 넘어가기': { en: 'Skip to focus', ja: '集中に進む', 'zh-Hans': '跳到专注', vi: 'Chuyển sang tập trung' },
  '타이머 끄기': { en: 'Turn off timer', ja: 'タイマーをオフにする', 'zh-Hans': '关闭计时器', vi: 'Tắt hẹn giờ' },
  '가이드 목차': { en: 'Guide contents', ja: 'ガイドの目次', 'zh-Hans': '指南目录', vi: 'Mục lục hướng dẫn' },
  '가이드에서 찾기': { en: 'Search the guide', ja: 'ガイド内を検索', 'zh-Hans': '在指南中查找', vi: 'Tìm trong hướng dẫn' },
  '찾는 내용이 없습니다.': { en: 'Nothing in the guide matches.', ja: '一致する内容がありません。', 'zh-Hans': '没有匹配的内容。', vi: 'Không có nội dung phù hợp.' },
  '버전 {version}': { en: 'Version {version}', ja: 'バージョン {version}', 'zh-Hans': '版本 {version}', vi: 'Phiên bản {version}' },
  '새 모양으로 바꿨습니다': { en: 'You’re using the new look', ja: '新しい外観に変えました', 'zh-Hans': '已换成新外观', vi: 'Đã đổi sang giao diện mới' },
  '새 모양으로 바꿔 볼까요?': { en: 'Try the new look?', ja: '新しい外観に変えてみますか?', 'zh-Hans': '要试试新外观吗？', vi: 'Thử giao diện mới?' },
  '설정의 ‘모양’에서 언제든 바꿀 수 있습니다.': {
    en: 'You can change it at any time under “Appearance” in Settings.',
    ja: '設定の「外観」でいつでも変更できます。',
    'zh-Hans': '可随时在设置的“外观”中更改。',
    vi: 'Bạn có thể đổi bất cứ lúc nào trong mục “Giao diện” của Cài đặt.'
  },
  '새 모양 쓰기': { en: 'Use the new look', ja: '新しい外観を使う', 'zh-Hans': '使用新外观', vi: 'Dùng giao diện mới' },
  '지금 버전 {version}': { en: 'Current version {version}', ja: '現在のバージョン {version}', 'zh-Hans': '当前版本 {version}', vi: 'Phiên bản hiện tại {version}' },
  '이전 버전 보기@@한국어로만 있음': { en: 'Show earlier versions (in Korean)', ja: '以前のバージョンを表示 (韓国語)', 'zh-Hans': '查看早期版本（韩语）', vi: 'Xem các phiên bản trước (tiếng Hàn)' },
  '이전 버전 보기': { en: 'Show earlier versions', ja: '以前のバージョンを表示', 'zh-Hans': '显示以前的版本', vi: 'Xem các phiên bản trước' },
  '비밀번호가 맞지 않습니다.': { en: 'The password is wrong.', ja: 'パスワードが違います。', 'zh-Hans': '密码不正确。', vi: 'Mật khẩu không đúng.' },
  'DotMemo가 잠겨 있습니다': { en: 'DotMemo is locked', ja: 'DotMemoはロックされています', 'zh-Hans': 'DotMemo 已锁定', vi: 'DotMemo đang bị khóa' },
  '비밀번호': { en: 'Password', ja: 'パスワード', 'zh-Hans': '密码', vi: 'Mật khẩu' },
  '설명서를 저장했습니다.': { en: 'Guide saved.', ja: 'ガイドを保存しました。', 'zh-Hans': '已保存指南。', vi: 'Đã lưu hướng dẫn.' },
  '움직이는 설명서 보기@@설정': { en: 'View animated guide', ja: '動くガイドを見る', 'zh-Hans': '查看动画指南', vi: 'Xem hướng dẫn động' },
  '움직이는 설명서 보기': { en: 'View animated guide (Korean)', ja: '動くガイドを見る (韓国語)', 'zh-Hans': '查看动画指南（韩语）', vi: 'Xem hướng dẫn động (tiếng Hàn)' },
  '{date} 메모': { en: '{date} quick note', ja: '{date} メモ', 'zh-Hans': '{date} 快速笔记', vi: 'Ghi chú nhanh {date}' },
  '메모 내용': { en: 'Quick note text', ja: 'メモの内容', 'zh-Hans': '快速笔记内容', vi: 'Nội dung ghi chú nhanh' },
  '한 줄에 하나씩 적으세요 (예: 금요일까지 견적서)': {
    en: 'One task per line (example: “Send the quote by Friday”)',
    ja: '1行に1つずつ入力 (例:「見積書を送る 金曜日まで」)',
    'zh-Hans': '每行写一条（例如：“发送报价单 周五之前”）',
    vi: 'Mỗi dòng một việc (ví dụ: “Gửi báo giá trước thứ sáu”)'
  },
  '생각난 것을 적으세요': { en: 'Write down what’s on your mind', ja: '思いついたことを書いてください', 'zh-Hans': '写下想到的内容', vi: 'Viết điều bạn vừa nghĩ ra' },
  '저장할 곳': { en: 'Save to', ja: '保存先', 'zh-Hans': '保存到', vi: 'Nơi lưu' },
  '알림 내용을 입력하세요.': { en: 'Enter the reminder text.', ja: 'リマインダーの内容を入力してください。', 'zh-Hans': '请输入提醒内容。', vi: 'Hãy nhập nội dung lời nhắc.' },
  '날짜와 시각을 입력하세요.': { en: 'Enter a date and time.', ja: '日付と時刻を入力してください。', 'zh-Hans': '请输入日期和时间。', vi: 'Hãy nhập ngày và giờ.' },
  '이미 지난 시각입니다.': { en: 'That time has already passed.', ja: 'すでに過ぎた時刻です。', 'zh-Hans': '该时间已过。', vi: 'Thời điểm này đã qua.' },
  '{friendlyTime}에 알립니다.': { en: 'Reminder set: {friendlyTime}.', ja: '{friendlyTime}にお知らせします。', 'zh-Hans': '已设定提醒：{friendlyTime}。', vi: 'Đã đặt lời nhắc: {friendlyTime}.' },
  '1시간 뒤': { en: 'In 1 hour', ja: '1時間後', 'zh-Hans': '1 小时后', vi: '1 giờ nữa' },
  '3시간 뒤': { en: 'In 3 hours', ja: '3時間後', 'zh-Hans': '3 小时后', vi: '3 giờ nữa' },
  '내일 오전 9시': { en: 'Tomorrow at 9 AM', ja: '明日の午前9時', 'zh-Hans': '明天上午 9 点', vi: '9 giờ sáng mai' },
  '다음 주 월요일': { en: 'Next Monday', ja: '来週の月曜日', 'zh-Hans': '下周一', vi: 'Thứ Hai tuần sau' },
  '무엇을 알릴까요?': { en: 'What do you want to be reminded of?', ja: '何をお知らせしますか?', 'zh-Hans': '要提醒什么？', vi: 'Cần nhắc việc gì?' },
  '알림 내용': { en: 'Reminder text', ja: 'リマインダーの内容', 'zh-Hans': '提醒内容', vi: 'Nội dung lời nhắc' },
  '시각': { en: 'Time', ja: '時刻', 'zh-Hans': '时间', vi: 'Giờ' },
  '‘{title}’ 기록에 연결': { en: 'Linked to “{title}”', ja: 'ノート「{title}」にリンク', 'zh-Hans': '已关联到笔记“{title}”', vi: 'Liên kết với ghi chú “{title}”' },
  '알림을 지웠습니다.': { en: 'Reminder deleted.', ja: 'リマインダーを削除しました。', 'zh-Hans': '已删除提醒。', vi: 'Đã xóa lời nhắc.' },
  '예정된 알림이 없습니다': { en: 'No upcoming reminders', ja: '予定されたリマインダーはありません', 'zh-Hans': '没有即将到来的提醒', vi: 'Không có lời nhắc sắp tới' },
  '{title} 완료': { en: 'Mark {title} as done', ja: '{title}を完了', 'zh-Hans': '完成{title}', vi: 'Hoàn thành {title}' },
  '완료한 알림 숨기기': { en: 'Hide finished reminders', ja: '完了したリマインダーを非表示', 'zh-Hans': '隐藏已完成的提醒', vi: 'Ẩn lời nhắc đã xong' },
  '완료한 알림 {n}개 보기': { en: 'Show {n, plural, one {# finished reminder} other {# finished reminders}}', ja: '完了したリマインダー{n}件を表示', 'zh-Hans': '显示 {n} 个已完成的提醒', vi: 'Hiện {n} lời nhắc đã xong' },
  '알림: {title}': { en: 'Reminder: {title}', ja: 'リマインダー: {title}', 'zh-Hans': '提醒：{title}', vi: 'Lời nhắc: {title}' },
  '{SNOOZE}분 뒤에 다시 알립니다.': { en: 'You’ll be reminded again in {SNOOZE} min.', ja: '{SNOOZE}分後にもう一度お知らせします。', 'zh-Hans': '{SNOOZE} 分钟后再次提醒。', vi: 'Sẽ nhắc lại sau {SNOOZE} phút.' },
  '{SNOOZE}분 뒤': { en: 'In {SNOOZE} min', ja: '{SNOOZE}分後', 'zh-Hans': '{SNOOZE} 分钟后', vi: '{SNOOZE} phút nữa' },
  '알림 {n}개 더 보기': { en: 'Show {n, plural, one {# more reminder} other {# more reminders}}', ja: 'リマインダーをさらに{n}件表示', 'zh-Hans': '再显示 {n} 个提醒', vi: 'Hiện thêm {n} lời nhắc' },
  '곧 시작: {title}': { en: 'Starting soon: {title}', ja: 'まもなく開始: {title}', 'zh-Hans': '即将开始：{title}', vi: 'Sắp bắt đầu: {title}' },
  '매주 {map}': { en: 'Every {map}', ja: '毎週{map}', 'zh-Hans': '每{map}', vi: 'Hằng tuần vào {map}' },
  '매월 {days}일': { en: 'Day {days} of every month', ja: '毎月{days}日', 'zh-Hans': '每月 {days} 日', vi: 'Ngày {days} hằng tháng' },
  '반복 기록을 추가했습니다.': { en: 'Recurring note added.', ja: '繰り返しノートを追加しました。', 'zh-Hans': '已添加重复笔记。', vi: 'Đã thêm ghi chú lặp lại.' },
  '반복 기록을 지웠습니다.': { en: 'Recurring note deleted.', ja: '繰り返しノートを削除しました。', 'zh-Hans': '已删除重复笔记。', vi: 'Đã xóa ghi chú lặp lại.' },
  '주기': { en: 'Repeat', ja: '繰り返し', 'zh-Hans': '重复', vi: 'Lặp lại' },
  '매월': { en: 'Every month', ja: '毎月', 'zh-Hans': '每月', vi: 'Hằng tháng' },
  '요일': { en: 'Days of the week', ja: '曜日', 'zh-Hans': '星期', vi: 'Thứ trong tuần' },
  '그 날짜가 없는 달에는 만들지 않습니다.': { en: 'Nothing is created in months that don’t have that date.', ja: 'その日付がない月には作成しません。', 'zh-Hans': '没有该日期的月份不会创建。', vi: 'Không tạo vào những tháng không có ngày đó.' },
  '앱이 실행 중일 때 그날 한 번 만듭니다.': {
    en: 'Created once on that day while the app is running.',
    ja: 'アプリの起動中に、その日に1回作成します。',
    'zh-Hans': '应用运行时，在当天创建一次。',
    vi: 'Được tạo một lần vào ngày đó khi ứng dụng đang chạy.'
  },
  '반복 기록이 없습니다': { en: 'No recurring notes', ja: '繰り返しノートはありません', 'zh-Hans': '没有重复笔记', vi: 'Không có ghi chú lặp lại' },
  '지워진 템플릿': { en: 'Deleted template', ja: '削除されたテンプレート', 'zh-Hans': '已删除的模板', vi: 'Mẫu đã bị xóa' },
  ' · 마지막 생성 {friendlyTime}': { en: ' · last created: {friendlyTime}', ja: ' · 最後の作成: {friendlyTime}', 'zh-Hans': ' · 最近一次创建：{friendlyTime}', vi: ' · tạo gần nhất: {friendlyTime}' },
  '{templateName} 반복 사용': { en: 'Repeat {templateName}', ja: '{templateName}の繰り返しを使う', 'zh-Hans': '重复{templateName}', vi: 'Lặp lại {templateName}' },
  '기본값': { en: 'Default', ja: '標準', 'zh-Hans': '默认', vi: 'Mặc định' },
  '{n}시간마다': { en: '{n, plural, one {Every hour} other {Every # hours}}', ja: '{n}時間ごと', 'zh-Hans': '每 {n} 小时', vi: '{n} giờ một lần' },
  '기본값으로': { en: 'Reset to default', ja: '標準に戻す', 'zh-Hans': '恢复默认', vi: 'Đưa về mặc định' },
  '로그인할 때 시작': { en: 'Start at login', ja: 'ログイン時に起動', 'zh-Hans': '登录时启动', vi: 'Khởi động khi đăng nhập' },
  '시스템 설정에 맞추기': { en: 'Match system settings', ja: 'システム設定に合わせる', 'zh-Hans': '跟随系统设置', vi: 'Theo cài đặt hệ thống' },
  '밝을 때': { en: 'When light', ja: 'ライトモード時', 'zh-Hans': '浅色模式', vi: 'Khi sáng' },
  '밝을 때 테마': { en: 'Theme when light', ja: 'ライトモード時のテーマ', 'zh-Hans': '浅色模式的主题', vi: 'Chủ đề khi sáng' },
  '어두울 때': { en: 'When dark', ja: 'ダークモード時', 'zh-Hans': '深色模式', vi: 'Khi tối' },
  '어두울 때 테마': { en: 'Theme when dark', ja: 'ダークモード時のテーマ', 'zh-Hans': '深色模式的主题', vi: 'Chủ đề khi tối' },
  '회의 녹음 {n}개({size})도 백업마다 들어가, {kept}개를 남기면 녹음만 {total}입니다.': {
    en: 'Every backup also holds {n, plural, one {# meeting recording} other {# meeting recordings}} ({size}). With {kept} backups kept, the recordings alone take up {total}.',
    ja: '会議の録音{n}件({size})もバックアップごとに含まれ、{kept}件残すと録音だけで{total}になります。',
    'zh-Hans': '每次备份还包含 {n} 段会议录音（{size}）。保留 {kept} 个备份时，仅录音就占 {total}。',
    vi: 'Mỗi bản sao lưu còn chứa {n} bản ghi âm cuộc họp ({size}). Nếu giữ {kept} bản, riêng phần ghi âm đã chiếm {total}.'
  },
  '일반': { en: 'General', ja: '一般', 'zh-Hans': '常规', vi: 'Chung' },
  '시작과 창': { en: 'Startup and window', ja: '起動とウィンドウ', 'zh-Hans': '启动与窗口', vi: 'Khởi động và cửa sổ' },
  '시작할 때 열 화면': { en: 'Page to open at startup', ja: '起動時に開く画面', 'zh-Hans': '启动时打开的页面', vi: 'Trang mở khi khởi động' },
  '오늘 일지 마지막': { en: 'today journal last startup', ja: '今日 日誌 最後 起動', 'zh-Hans': '今天 日志 上次 启动', vi: 'hôm nay nhật ký gần nhất khởi động' },
  '마지막에 고친 기록': { en: 'Last edited note', ja: '最後に編集したノート', 'zh-Hans': '上次编辑的笔记', vi: 'Ghi chú sửa gần nhất' },
  '이전에 열었던 탭': { en: 'Tabs from last time', ja: '前回開いていたタブ', 'zh-Hans': '上次打开的标签页', vi: 'Các tab mở lần trước' },
  '창을 닫아도 계속 실행': { en: 'Keep running when the window is closed', ja: 'ウィンドウを閉じても実行を続ける', 'zh-Hans': '关闭窗口后继续运行', vi: 'Tiếp tục chạy khi đóng cửa sổ' },
  '끄면 창을 닫을 때 앱도 끝납니다. 알림은 앱이 실행 중일 때만 울립니다.': {
    en: 'When this is off, closing the window also quits the app. Reminders only go off while the app is running.',
    ja: 'オフにすると、ウィンドウを閉じたときにアプリも終了します。リマインダーはアプリの実行中だけ通知されます。',
    'zh-Hans': '关闭此项后，关闭窗口时应用也会退出。提醒只在应用运行时才会响起。',
    vi: 'Khi tắt, đóng cửa sổ cũng thoát ứng dụng. Lời nhắc chỉ báo khi ứng dụng đang chạy.'
  },
  '종료 트레이': { en: 'quit exit tray', ja: '終了 トレイ', 'zh-Hans': '退出 托盘', vi: 'thoát khay' },
  '닫으면 트레이에서 계속 실행': { en: 'Keep running in the tray when closed', ja: '閉じてもトレイで実行を続ける', 'zh-Hans': '关闭后在托盘中继续运行', vi: 'Tiếp tục chạy ở khay khi đóng' },
  '종료 백그라운드': { en: 'quit exit background', ja: '終了 バックグラウンド', 'zh-Hans': '退出 后台', vi: 'thoát chạy nền' },
  '창을 띄우지 않고 백그라운드에서 시작합니다.': { en: 'Starts in the background without opening a window.', ja: 'ウィンドウを開かず、バックグラウンドで起動します。', 'zh-Hans': '在后台启动，不打开窗口。', vi: 'Khởi động ở chế độ nền, không mở cửa sổ.' },
  '자동 실행 시작 프로그램 부팅': { en: 'auto start startup launch boot', ja: '自動起動 スタートアップ 起動', 'zh-Hans': '自动启动 开机 启动项', vi: 'tự động khởi động cùng máy' },
  '오늘과 달력': { en: 'Today and calendar', ja: '今日とカレンダー', 'zh-Hans': '今日与日历', vi: 'Hôm nay và lịch' },
  '일지형은 오늘 일지를 바로 쓰고, 계획표형은 할 일을 시간표에 놓습니다. 오늘 화면 위쪽에서도 바꿀 수 있습니다.': {
    en: 'Journal lets you write today’s journal right away, and Schedule places tasks on the timetable. You can also change this at the top of the Today page.',
    ja: '日誌型は今日の日誌をすぐに書け、予定表型はタスクをタイムテーブルに置きます。今日の画面の上部でも変更できます。',
    'zh-Hans': '日志型可直接撰写今日日志，日程型可将待办放到时间表上。也可以在今日页面顶部更改。',
    vi: 'Kiểu nhật ký cho viết ngay nhật ký hôm nay, kiểu lịch trình đặt việc cần làm lên thời gian biểu. Cũng có thể đổi ở đầu trang Hôm nay.'
  },
  '홈 일지 계획표 시간표 레이아웃': { en: 'home journal schedule timetable layout', ja: 'ホーム 日誌 予定表 タイムテーブル レイアウト', 'zh-Hans': '主页 日志 日程表 时间表 布局', vi: 'trang chủ nhật ký lịch trình thời gian biểu bố cục' },
  '일지형': { en: 'Journal', ja: '日誌型', 'zh-Hans': '日志型', vi: 'Kiểu nhật ký' },
  '계획표형': { en: 'Schedule', ja: '予定表型', 'zh-Hans': '日程型', vi: 'Kiểu lịch trình' },
  '달력에 쉬는 날 표시': { en: 'Show days off on the calendar', ja: 'カレンダーに休日を表示', 'zh-Hans': '在日历中显示休息日', vi: 'Hiện ngày nghỉ trên lịch' },
  '공휴일과 대체공휴일, 회사 쉬는 날의 이름을 달력에 보입니다. 꺼도 영업일은 똑같이 셉니다.': {
    en: 'Shows the names of public holidays, substitute holidays, and company days off on the calendar. Working days are counted the same even when this is off.',
    ja: '祝日、振替休日、会社の休日の名前をカレンダーに表示します。オフにしても営業日の数え方は変わりません。',
    'zh-Hans': '在日历中显示公共假日、补休日和公司休息日的名称。关闭后工作日的计算方式不变。',
    vi: 'Hiện tên ngày lễ, ngày nghỉ bù và ngày nghỉ của công ty trên lịch. Khi tắt, số ngày làm việc vẫn được tính như cũ.'
  },
  '공휴일 휴일 빨간날 명절 설날 추석': { en: 'public holiday national holiday lunar new year chuseok', ja: '祝日 休日 連休 正月', 'zh-Hans': '公共假日 节假日 春节 中秋', vi: 'ngày lễ nghỉ tết trung thu' },
  '영업일마다 되풀이하는 할 일과 달력에 씁니다. 임시공휴일과 선거일은 해마다 달라 직접 더합니다.': {
    en: 'Used for tasks that repeat every working day and on the calendar. Temporary holidays and election days change every year, so add them yourself.',
    ja: '営業日ごとに繰り返すタスクとカレンダーに使います。臨時の祝日や選挙日は年ごとに違うため、自分で追加します。',
    'zh-Hans': '用于每个工作日重复的待办和日历。临时公共假日和选举日每年不同，需要自行添加。',
    vi: 'Dùng cho việc lặp lại mỗi ngày làm việc và cho lịch. Ngày nghỉ lễ đột xuất và ngày bầu cử mỗi năm một khác nên hãy tự thêm.'
  },
  '영업일 근무일 휴무 임시공휴일 선거일 창립기념일 노동절 일하는 공휴일': {
    en: 'working day business day day off leave temporary holiday election company anniversary labor day',
    ja: '営業日 勤務日 休業 臨時 選挙 創立記念日 メーデー',
    'zh-Hans': '工作日 上班 休假 临时公共假日 选举日 公司成立日 劳动节',
    vi: 'ngày làm việc nghỉ phép ngày bầu cử ngày thành lập quốc tế lao động'
  },
  '달력에 주차 보이기': { en: 'Show week numbers on the calendar', ja: 'カレンダーに週番号を表示', 'zh-Hans': '在日历中显示周数', vi: 'Hiện số tuần trên lịch' },
  '달력, 오늘 화면, 타임라인, 주간 보고서에 몇 주차인지 적습니다. 달력에서 주차를 누르면 그 주를 봅니다.': {
    en: 'Shows the week number on the calendar, Today page, timeline, and weekly report. Click a week number on the calendar to see that week.',
    ja: 'カレンダー、今日の画面、タイムライン、週間レポートに第何週かを表示します。カレンダーの週番号をクリックすると、その週を表示します。',
    'zh-Hans': '在日历、今日页面、时间轴和周报中显示周数。点按日历中的周数即可查看该周。',
    vi: 'Hiện số tuần trên lịch, trang Hôm nay, dòng thời gian và báo cáo tuần. Bấm số tuần trên lịch để xem tuần đó.'
  },
  '주차 몇째 주 week 위크': { en: 'week number', ja: '週番号 第何週 week', 'zh-Hans': '周数 第几周 week', vi: 'số tuần thứ mấy week' },
  '달력의 한 주 시작': { en: 'First day of the week', ja: 'カレンダーの週の始まり', 'zh-Hans': '日历每周的第一天', vi: 'Ngày đầu tuần trên lịch' },
  '월 달력, 작은 달력, 날짜를 고르는 창에 씁니다. 주 보기와 보고서는 늘 월요일에 시작합니다.': {
    en: 'Used in the month calendar, the small calendar, and date pickers. The week view and reports always start on Monday.',
    ja: '月のカレンダー、小さいカレンダー、日付の選択画面に使います。週表示とレポートは常に月曜日から始まります。',
    'zh-Hans': '用于月历、小日历和日期选择窗口。周视图和报告始终从周一开始。',
    vi: 'Dùng cho lịch tháng, lịch nhỏ và cửa sổ chọn ngày. Chế độ xem tuần và báo cáo luôn bắt đầu từ thứ Hai.'
  },
  '요일 일요일 월요일': { en: 'weekday sunday monday', ja: '曜日 日曜日 月曜日', 'zh-Hans': '星期 周日 周一', vi: 'thứ chủ nhật thứ hai' },
  '1주차 기준': { en: 'Week 1 rule', ja: '第1週の基準', 'zh-Hans': '第1周的标准', vi: 'Cách tính tuần 1' },
  '이번 주 숫자가 회사와 같은 줄을 고르세요. 같은 것이 없으면 회사 기준에 맞춥니다. 템플릿의 {week}도 이 기준으로 적습니다.': {
    en: 'Choose the row whose number for this week matches your company’s. If none matches, set it to your company’s numbering. {week} in templates follows this too.',
    ja: '今週の番号が会社と同じ行を選んでください。同じものがなければ、会社の基準に合わせます。テンプレートの{week}もこの基準で書き込みます。',
    'zh-Hans': '请选择本周数字与公司一致的那一行。如果没有一致的，则按公司的标准设定。模板中的 {week} 也按此标准填写。',
    vi: 'Hãy chọn dòng có số của tuần này giống với công ty. Nếu không có, hãy đặt theo cách tính của công ty. {week} trong mẫu cũng theo cách này.'
  },
  '주차 ISO 회사 기준 첫 주 week': { en: 'week number ISO company rule first week', ja: '週番号 ISO 会社 基準 第1週 week', 'zh-Hans': '周数 ISO 公司 标准 第一周 week', vi: 'số tuần ISO công ty tuần đầu tiên week' },
  '다른 앱을 쓰는 중에도': { en: 'While using other apps', ja: 'ほかのアプリの使用中でも', 'zh-Hans': '使用其他应用时', vi: 'Khi đang dùng ứng dụng khác' },
  '{name} 전역 단축키': { en: '{name} global shortcut', ja: '{name}のグローバルショートカット', 'zh-Hans': '{name}全局快捷键', vi: 'Phím tắt toàn cục của {name}' },
  '핫키 어디서나': { en: 'hotkey anywhere system-wide', ja: 'ホットキー どこでも', 'zh-Hans': '热键 任何位置', vi: 'phím nóng mọi nơi' },
  '기록과 할 일': { en: 'Notes and tasks', ja: 'ノートとタスク', 'zh-Hans': '笔记与待办', vi: 'Ghi chú và việc cần làm' },
  '제목을 바꾸면 링크도 고치기': { en: 'Update links when a title changes', ja: 'タイトルを変えたらリンクも直す', 'zh-Hans': '更改标题时同时更新链接', vi: 'Cập nhật liên kết khi đổi tiêu đề' },
  '다른 기록에 있는 [[옛 제목]]을 새 제목으로 바꿉니다.': {
    en: 'Replaces [[old title]] in other notes with the new title.',
    ja: 'ほかのノートにある[[元のタイトル]]を新しいタイトルに置き換えます。',
    'zh-Hans': '将其他笔记中的 [[旧标题]] 替换为新标题。',
    vi: 'Thay [[tiêu đề cũ]] trong các ghi chú khác bằng tiêu đề mới.'
  },
  '위키링크 백링크': { en: 'wiki link backlink', ja: 'ウィキリンク バックリンク', 'zh-Hans': '维基链接 反向链接', vi: 'liên kết wiki liên kết ngược' },
  '할 일을 끝낸 날 적기': { en: 'Write the date a task was done', ja: 'タスクの完了日を書く', 'zh-Hans': '记录待办的完成日期', vi: 'Ghi ngày hoàn thành việc' },
  '끝낸 할 일에 ‘업체 전화 ✅ 2026-12-23’처럼 끝낸 날을 적습니다. 주간 보고서가 이 날짜로 그 주에 끝낸 일을 고릅니다.': {
    en: 'Adds the completion date to done tasks, as in “Call the supplier ✅ 2026-12-23”. The weekly report uses this date to pick what was done that week.',
    ja: '完了したタスクに「取引先に電話 ✅ 2026-12-23」のように完了日を書きます。週間レポートはこの日付で、その週に完了したものを選びます。',
    'zh-Hans': '在已完成的待办后写上完成日期，例如“给供应商打电话 ✅ 2026-12-23”。周报根据此日期选出当周完成的事项。',
    vi: 'Ghi ngày hoàn thành vào việc đã xong, như “Gọi nhà cung cấp ✅ 2026-12-23”. Báo cáo tuần dùng ngày này để chọn việc đã xong trong tuần.'
  },
  '완료 날짜 체크 보고서 실적': { en: 'done date check report results', ja: '完了 日付 チェック レポート 実績', 'zh-Hans': '完成 日期 勾选 报告 业绩', vi: 'hoàn thành ngày đánh dấu báo cáo kết quả' },
  '오늘로 옮긴 할 일의 원래 줄': { en: 'Original line of tasks moved to today', ja: '今日に移したタスクの元の行', 'zh-Hans': '移到今天的待办的原始行', vi: 'Dòng gốc của việc đã chuyển sang hôm nay' },
  '못 끝낸 할 일을 오늘 일지로 가져온 뒤 지난 기록에 있던 줄을 어떻게 할지 정합니다.': {
    en: 'Decides what happens to the line in the earlier note after an unfinished task is brought into today’s journal.',
    ja: '終わらなかったタスクを今日の日誌に移した後、前のノートにあった行をどうするかを決めます。',
    'zh-Hans': '将未完成的待办移到今日日志后，决定如何处理之前笔记中的那一行。',
    vi: 'Chọn cách xử lý dòng trong ghi chú cũ sau khi đưa việc chưa xong vào nhật ký hôm nay.'
  },
  '미완료 이월 체크리스트': { en: 'unfinished carry over checklist', ja: '未完了 持ち越し チェックリスト', 'zh-Hans': '未完成 结转 检查清单', vi: 'chưa xong chuyển tiếp danh sách kiểm tra' },
  '오늘 일지 링크 남기기': { en: 'Leave a link to today’s journal', ja: '今日の日誌へのリンクを残す', 'zh-Hans': '保留今日日志的链接', vi: 'Để lại liên kết tới nhật ký hôm nay' },
  '모양@@설정': { en: 'Appearance', ja: '外観', 'zh-Hans': '外观', vi: 'Giao diện' },
  '다크 라이트 색 어두운 밝은 노션 드라큘라 nord github': {
    en: 'dark light color bright notion dracula nord github',
    ja: 'ダーク ライト 色 暗い 明るい notion dracula nord github',
    'zh-Hans': '深色 浅色 颜色 暗 亮 notion dracula nord github',
    vi: 'tối sáng màu notion dracula nord github'
  },
  '화면 글자 크기': { en: 'Interface text size', ja: '画面の文字サイズ', 'zh-Hans': '界面文字大小', vi: 'Cỡ chữ giao diện' },
  '사이드바와 목록의 글자 크기입니다.': { en: 'The text size of the sidebar and lists.', ja: 'サイドバーと一覧の文字サイズです。', 'zh-Hans': '侧边栏和列表的文字大小。', vi: 'Cỡ chữ của thanh bên và danh sách.' },
  '화면 글꼴': { en: 'Interface font', ja: '画面のフォント', 'zh-Hans': '界面字体', vi: 'Phông chữ giao diện' },
  '폰트': { en: 'font typeface', ja: 'フォント 書体', 'zh-Hans': '字体', vi: 'phông chữ font' },
  '{font} (기본)': { en: '{font} (default)', ja: '{font} (標準)', 'zh-Hans': '{font}（默认）', vi: '{font} (mặc định)' },
  '운영체제 글꼴': { en: 'System font', ja: 'OSのフォント', 'zh-Hans': '操作系统字体', vi: 'Phông chữ hệ điều hành' },
  '줄이면 자리가 옮겨 가는 것을 빼고 옅어지는 것만 남깁니다. 운영체제에서 ‘동작 줄이기’를 켜면 기본도 줄어듭니다.': {
    en: '“Reduced” removes movement from place to place and keeps only fades. If “reduce motion” is on in your operating system, “Default” is reduced too.',
    ja: '減らすと、位置が動く効果をなくし、フェードだけを残します。OSで「視差効果を減らす」などをオンにしていると、標準でも動きが減ります。',
    'zh-Hans': '减弱后会去掉位置移动的效果，仅保留淡入淡出。如果操作系统开启了“减弱动态效果”，选择“默认”时也会减弱。',
    vi: '“Giảm” bỏ các hiệu ứng dịch chuyển, chỉ giữ mờ dần. Nếu hệ điều hành đang bật “giảm chuyển động” thì “Mặc định” cũng giảm theo.'
  },
  '애니메이션 효과 동작 줄이기 모션 어지러움': { en: 'animation effects reduce motion dizziness', ja: 'アニメーション 効果 動きを減らす モーション 酔い', 'zh-Hans': '动画 效果 减弱动态效果 减少 眩晕', vi: 'hoạt ảnh hiệu ứng giảm chuyển động chóng mặt' },
  '줄이기': { en: 'Reduced', ja: '減らす', 'zh-Hans': '减弱', vi: 'Giảm' },
  '끄기@@선택지': { en: 'Off', ja: 'オフ', 'zh-Hans': '关闭', vi: 'Tắt' },
  '너비 넓게': { en: 'width wide', ja: '幅 広く', 'zh-Hans': '宽度 加宽', vi: 'chiều rộng rộng' },
  '화면 전체@@폭': { en: 'Full width', ja: '画面いっぱい', 'zh-Hans': '占满屏幕', vi: 'Toàn chiều rộng' },
  '편집기': { en: 'Editor', ja: 'エディター', 'zh-Hans': '编辑器', vi: 'Trình soạn thảo' },
  '본문 글자 크기': { en: 'Body text size', ja: '本文の文字サイズ', 'zh-Hans': '正文文字大小', vi: 'Cỡ chữ nội dung' },
  '본문 글꼴': { en: 'Body font', ja: '本文のフォント', 'zh-Hans': '正文字体', vi: 'Phông chữ nội dung' },
  '화면 글꼴과 같게': { en: 'Same as the interface font', ja: '画面のフォントと同じ', 'zh-Hans': '与界面字体相同', vi: 'Giống phông chữ giao diện' },
  '탭 크기': { en: 'Tab size', ja: 'タブのサイズ', 'zh-Hans': '制表符宽度', vi: 'Kích thước tab' },
  '들여쓰기': { en: 'indent indentation', ja: 'インデント 字下げ', 'zh-Hans': '缩进', vi: 'thụt lề' },
  '{n}칸@@탭': { en: '{n, plural, one {# space} other {# spaces}}', ja: '{n}文字分', 'zh-Hans': '{n} 格', vi: '{n} khoảng trắng' },
  '원문 편집에서 자동 줄바꿈': { en: 'Word wrap in the source editor', ja: 'ソース編集で自動的に折り返す', 'zh-Hans': '在源代码编辑中自动换行', vi: 'Tự động xuống dòng khi sửa mã nguồn' },
  '워드랩': { en: 'word wrap line wrap', ja: 'ワードラップ 折り返し', 'zh-Hans': '换行 折行', vi: 'ngắt dòng word wrap' },
  '글자 수 표시': { en: 'Show character count', ja: '文字数を表示', 'zh-Hans': '显示字数', vi: 'Hiện số ký tự' },
  '기록 위쪽에 글자 수를 보여 줍니다.': { en: 'Shows the character count at the top of the note.', ja: 'ノートの上部に文字数を表示します。', 'zh-Hans': '在笔记顶部显示字符数。', vi: 'Hiện số ký tự ở đầu ghi chú.' },
  '맞춤법 검사': { en: 'Check spelling', ja: 'スペルチェック', 'zh-Hans': '拼写检查', vi: 'Kiểm tra chính tả' },
  'macOS의 맞춤법 검사기를 씁니다.': { en: 'Uses the macOS spelling checker.', ja: 'macOSのスペルチェックを使います。', 'zh-Hans': '使用 macOS 的拼写检查。', vi: 'Dùng trình kiểm tra chính tả của macOS.' },
  '새 기록에 채울 템플릿': { en: 'Template for new notes', ja: '新しいノートに使うテンプレート', 'zh-Hans': '新笔记使用的模板', vi: 'Mẫu cho ghi chú mới' },
  '새 기록을 만들면 본문에 채웁니다. 일지에는 넣지 않고, 프로젝트에 정한 템플릿이 있으면 그것을 씁니다.': {
    en: 'Fills the body when you create a note. It isn’t used for journals, and a template set for the project comes first.',
    ja: '新しいノートを作ると本文に入れます。日誌には入れず、プロジェクトにテンプレートを設定していればそちらを使います。',
    'zh-Hans': '新建笔记时填入正文。日志不使用此模板；如果项目设置了模板，则使用项目的模板。',
    vi: 'Điền vào nội dung khi tạo ghi chú mới. Không dùng cho nhật ký, và nếu dự án có mẫu riêng thì dùng mẫu đó.'
  },
  '기본 양식 서식': { en: 'default form format', ja: '標準 書式 ひな形', 'zh-Hans': '默认 格式 样式', vi: 'mặc định biểu mẫu định dạng' },
  '새 회의에 채울 템플릿': { en: 'Template for new meetings', ja: '新しい会議に使うテンプレート', 'zh-Hans': '新会议使用的模板', vi: 'Mẫu cho cuộc họp mới' },
  '‘새 회의’와 ‘다음 회의 쓰기’의 본문에 채웁니다. 앱의 틀에는 논의, 결정 사항, 할 일이 있습니다.': {
    en: 'Fills the body of “New meeting” and “Write the next meeting”. The app’s own layout has sections for discussion, decisions, and tasks.',
    ja: '「新しい会議」と「次の会議を書く」の本文に入れます。アプリのひな形には、議論、決定事項、タスクがあります。',
    'zh-Hans': '填入“新建会议”和“写下一次会议”的正文。应用自带的格式包含讨论、决定事项和待办。',
    vi: 'Điền vào nội dung của “Cuộc họp mới” và “Viết cuộc họp tiếp theo”. Khung của ứng dụng có phần thảo luận, quyết định và việc cần làm.'
  },
  '회의록 양식 서식': { en: 'meeting minutes form format', ja: '議事録 書式 ひな形', 'zh-Hans': '会议纪要 格式 样式', vi: 'biên bản họp biểu mẫu định dạng' },
  '앱의 틀': { en: 'App’s own layout', ja: 'アプリのひな形', 'zh-Hans': '应用自带的格式', vi: 'Khung của ứng dụng' },
  '템플릿@@여럿': { en: 'Templates', ja: 'テンプレート', 'zh-Hans': '模板', vi: 'Mẫu' },
  '양식 서식': { en: 'form format', ja: '書式 ひな形', 'zh-Hans': '格式 样式', vi: 'biểu mẫu định dạng' },
  '템플릿 관리…': { en: 'Manage templates…', ja: 'テンプレートを管理…', 'zh-Hans': '管理模板…', vi: 'Quản lý mẫu…' },
  '줄임말을 입력하고 Tab을 누르면 정해 둔 내용으로 바뀝니다.': {
    en: 'Type a shortcut word and press Tab to replace it with the text you set.',
    ja: '短縮語を入力してTabを押すと、決めておいた内容に置き換わります。',
    'zh-Hans': '输入缩写并按 Tab，即可替换为预设的内容。',
    vi: 'Gõ từ viết tắt rồi nhấn Tab để thay bằng nội dung đã đặt.'
  },
  '약어 단축어 상용구': { en: 'abbreviation shortcut word boilerplate', ja: '略語 短縮語 定型文', 'zh-Hans': '缩写 常用语', vi: 'từ viết tắt câu mẫu' },
  '스니펫 관리…': { en: 'Manage snippets…', ja: 'スニペットを管理…', 'zh-Hans': '管理片段…', vi: 'Quản lý đoạn mẫu…' },
  '오늘 화면에 도구 보이기': { en: 'Show tools on the Today page', ja: '今日の画面にツールを表示', 'zh-Hans': '在今日页面显示工具', vi: 'Hiện công cụ trên trang Hôm nay' },
  '날짜 아래에 캡처, 그림 편집, 녹화, 동영상 편집과 마지막에 하던 일을 둡니다.': {
    en: 'Puts capture, image editor, recording, video editor, and your latest work under the date.',
    ja: '日付の下に、キャプチャ、画像編集、録画、動画編集と、最後の作業を表示します。',
    'zh-Hans': '在日期下方显示截图、图片编辑、录屏、视频编辑以及最近的工作。',
    vi: 'Đặt chụp màn hình, sửa ảnh, quay màn hình, dựng video và việc gần nhất dưới ngày.'
  },
  '첫 화면 홈 띠 이어서 고치기': { en: 'start page home strip continue editing', ja: '最初の画面 ホーム 帯 続きから', 'zh-Hans': '首页 主页 工具栏 继续编辑', vi: 'trang đầu trang chủ dải công cụ sửa tiếp' },
  '{name} 저장 폴더': { en: '{name} save folder', ja: '{name}の保存フォルダー', 'zh-Hans': '{name}保存文件夹', vi: 'Thư mục lưu của {name}' },
  '‘파일로 저장’을 누르면 묻지 않고 여기에 저장합니다. 이름이 겹치면 번호를 붙입니다.': {
    en: '“Save as file” saves here without asking. If the name is taken, a number is added.',
    ja: '「ファイルに保存」を押すと、確認せずにここへ保存します。名前が重なる場合は番号を付けます。',
    'zh-Hans': '点按“保存为文件”时，会直接保存到此处而不询问。名称重复时会加上编号。',
    vi: 'Khi bấm “Lưu thành tệp”, tệp được lưu vào đây mà không hỏi. Nếu trùng tên thì thêm số.'
  },
  '저장 위치 경로 그림 비디오': { en: 'save location path image video', ja: '保存場所 パス 画像 動画', 'zh-Hans': '保存位置 路径 图片 视频', vi: 'nơi lưu đường dẫn ảnh video' },
  '{name}: 파일을 저장할 폴더': { en: '{name}: folder for saved files', ja: '{name}: ファイルを保存するフォルダー', 'zh-Hans': '{name}：保存文件的文件夹', vi: '{name}: thư mục để lưu tệp' },
  '메뉴 막대에 아이콘 두기': { en: 'Show icon in the menu bar', ja: 'メニューバーにアイコンを表示', 'zh-Hans': '在菜单栏显示图标', vi: 'Hiện biểu tượng trên thanh menu' },
  '기록 창을 열지 않고 화면 위쪽의 메뉴 막대에서 도구를 바로 켭니다.': {
    en: 'Starts tools right from the menu bar at the top of the screen, without opening the notes window.',
    ja: 'ノートのウィンドウを開かずに、画面上部のメニューバーからツールをすぐに起動します。',
    'zh-Hans': '无需打开笔记窗口，即可从屏幕顶部的菜单栏直接启动工具。',
    vi: 'Mở công cụ ngay từ thanh menu ở đầu màn hình mà không cần mở cửa sổ ghi chú.'
  },
  '트레이 상단 메뉴바': { en: 'tray top menu bar', ja: 'トレイ 上部 メニューバー', 'zh-Hans': '托盘 顶部 菜单栏', vi: 'khay thanh menu trên cùng' },
  '알림·반복': { en: 'Reminders and repeats', ja: '通知と繰り返し', 'zh-Hans': '提醒与重复', vi: 'Nhắc và lặp lại' },
  '정한 시각에 {os} 알림을 띄웁니다. 보이지 않으면 시스템 설정에서 DotMemo 알림을 허용하세요.': {
    en: 'Shows a {os} notification at the time you set. If none appear, allow DotMemo notifications in your system settings.',
    ja: '指定した時刻に{os}の通知を表示します。表示されない場合は、システム設定でDotMemoの通知を許可してください。',
    'zh-Hans': '在设定的时间显示 {os} 通知。如果没有显示，请在系统设置中允许 DotMemo 的通知。',
    vi: 'Hiện thông báo {os} vào giờ đã đặt. Nếu không thấy, hãy cho phép thông báo của DotMemo trong cài đặt hệ thống.'
  },
  '리마인더': { en: 'reminder alert notification', ja: 'リマインダー 通知', 'zh-Hans': '提醒 通知', vi: 'lời nhắc thông báo' },
  '알림 관리…': { en: 'Manage reminders…', ja: 'リマインダーを管理…', 'zh-Hans': '管理提醒…', vi: 'Quản lý lời nhắc…' },
  '오늘과 내일의 회의와 할 일이 시작하기 전에 알립니다. 끝낸 일과 맡긴 일은 알리지 않습니다.': {
    en: 'Notifies you before today’s and tomorrow’s meetings and tasks start. Done tasks and tasks assigned to others are left out.',
    ja: '今日と明日の会議とタスクが始まる前に通知します。完了したものと、ほかの人に任せたものは通知しません。',
    'zh-Hans': '在今天和明天的会议和待办开始前提醒。已完成和已交给他人的事项不会提醒。',
    vi: 'Báo trước khi cuộc họp và việc cần làm của hôm nay và ngày mai bắt đầu. Không báo việc đã xong và việc đã giao cho người khác.'
  },
  '미리 회의 시간표 일정': { en: 'advance meeting timetable event', ja: '事前 会議 タイムテーブル 予定', 'zh-Hans': '提前 会议 时间表 日程', vi: 'nhắc trước cuộc họp thời gian biểu lịch' },
  '정각': { en: 'On time', ja: 'ちょうどの時刻', 'zh-Hans': '准时', vi: 'Đúng giờ' },
  '{n}분 전@@시작': { en: '{n} min before', ja: '{n}分前', 'zh-Hans': '提前 {n} 分钟', vi: 'Trước {n} phút' },
  '매일·매주·매월 정한 날에 템플릿으로 기록을 만듭니다.': {
    en: 'Creates a note from a template on set days: daily, weekly, or monthly.',
    ja: '毎日・毎週・毎月の決めた日に、テンプレートからノートを作ります。',
    'zh-Hans': '每天、每周或每月在指定日期用模板创建笔记。',
    vi: 'Tạo ghi chú từ mẫu vào ngày đã đặt hằng ngày, hằng tuần hoặc hằng tháng.'
  },
  '일정 자동 생성 템플릿': { en: 'schedule automatic create template', ja: '予定 自動 作成 テンプレート', 'zh-Hans': '日程 自动 创建 模板', vi: 'lịch tự động tạo mẫu' },
  '반복 관리…': { en: 'Manage recurring notes…', ja: '繰り返しを管理…', 'zh-Hans': '管理重复…', vi: 'Quản lý ghi chú lặp lại…' },
  '데이터': { en: 'Data', ja: 'データ', 'zh-Hans': '数据', vi: 'Dữ liệu' },
  '기록, 첨부, 설정이 들어 있는 폴더입니다. 바꾸면 복사하고 확인한 뒤 다시 시작합니다.': {
    en: 'The folder that holds your notes, attachments, and settings. When you change it, the data is copied and checked, and the app restarts.',
    ja: 'ノート、添付ファイル、設定が入っているフォルダーです。変更すると、コピーして確認した後に再起動します。',
    'zh-Hans': '存放笔记、附件和设置的文件夹。更改后会先复制并检查，然后重新启动。',
    vi: 'Thư mục chứa ghi chú, tệp đính kèm và cài đặt. Khi đổi, dữ liệu được sao chép và kiểm tra rồi ứng dụng khởi động lại.'
  },
  '저장 위치 경로 옮기기': { en: 'save location path move', ja: '保存場所 パス 移動', 'zh-Hans': '保存位置 路径 移动', vi: 'nơi lưu đường dẫn di chuyển' },
  '두 컴퓨터가 함께 보는 폴더(Synology Drive, NAS, USB 등)를 고르면 기록을 서로 맞춥니다. 기록은 각 컴퓨터에 따로 저장됩니다.': {
    en: 'Choose a folder both computers can see (Synology Drive, NAS, USB, and so on) to keep the notes in sync. Each computer stores its own copy of the notes.',
    ja: '2台のパソコンが共に使えるフォルダー(Synology Drive、NAS、USBなど)を選ぶと、ノートを互いに同期します。ノートはそれぞれのパソコンに保存されます。',
    'zh-Hans': '选择两台电脑都能访问的文件夹（Synology Drive、NAS、USB 等），即可互相同步笔记。笔记分别保存在每台电脑上。',
    vi: 'Chọn một thư mục mà cả hai máy cùng thấy (Synology Drive, NAS, USB…) để đồng bộ ghi chú. Mỗi máy lưu ghi chú riêng.'
  },
  '동기화 싱크 sync 클라우드 회사 집 충돌': { en: 'sync synchronize cloud work home conflict', ja: '同期 シンク sync クラウド 会社 自宅 競合', 'zh-Hans': '同步 sync 云 公司 家 冲突', vi: 'đồng bộ sync đám mây công ty nhà xung đột' },
  '이전 마이그레이션 구버전': { en: 'migrate migration old version', ja: '移行 旧バージョン', 'zh-Hans': '迁移 旧版本', vi: 'chuyển dữ liệu phiên bản cũ' },
  '휴지통 자동 비우기': { en: 'Empty Trash automatically', ja: 'ゴミ箱を自動で空にする', 'zh-Hans': '自动清空回收站', vi: 'Tự động dọn sạch Thùng rác' },
  '휴지통에 넣은 지 이 기간이 지나면 완전히 지웁니다.': {
    en: 'Notes are deleted for good once they have been in Trash this long.',
    ja: 'ゴミ箱に入れてからこの期間が過ぎると、完全に削除します。',
    'zh-Hans': '放入回收站超过此期限后会永久删除。',
    vi: 'Ghi chú nằm trong Thùng rác quá thời gian này sẽ bị xóa hẳn.'
  },
  '삭제 보관': { en: 'delete keep', ja: '削除 保管', 'zh-Hans': '删除 保留', vi: 'xóa giữ lại' },
  '{n}일 뒤@@지나면': { en: 'After {n, plural, one {# day} other {# days}}', ja: '{n}日後', 'zh-Hans': '{n} 天后', vi: 'Sau {n} ngày' },
  '데이터베이스 점검': { en: 'Check the database', ja: 'データベースの確認', 'zh-Hans': '检查数据库', vi: 'Kiểm tra cơ sở dữ liệu' },
  '손상 여부를 검사하고 검색 색인을 다시 만듭니다. 기록 내용은 바뀌지 않습니다.': {
    en: 'Checks for damage and rebuilds the search index. Your notes aren’t changed.',
    ja: '破損がないか確認し、検索インデックスを作り直します。ノートの内容は変わりません。',
    'zh-Hans': '检查是否损坏并重建搜索索引。笔记内容不会改变。',
    vi: 'Kiểm tra hư hỏng và tạo lại chỉ mục tìm kiếm. Nội dung ghi chú không thay đổi.'
  },
  '유지보수 최적화 무결성': { en: 'maintenance optimize integrity', ja: 'メンテナンス 最適化 整合性', 'zh-Hans': '维护 优化 完整性', vi: 'bảo trì tối ưu toàn vẹn' },
  '되돌리기 지금 백업 목록 마지막': { en: 'restore now backup list last', ja: '戻す 今すぐ バックアップ 一覧 最後', 'zh-Hans': '恢复 立即 备份 列表 上次', vi: 'khôi phục ngay bản sao lưu danh sách gần nhất' },
  '기록, 첨부, 설정을 정한 때마다 저장합니다. 꺼도 기록만 담은 안전 백업은 하루에 하나씩 만듭니다.': {
    en: 'Saves your notes, attachments, and settings on schedule. Even when this is off, one safety backup with just the notes is made each day.',
    ja: 'ノート、添付ファイル、設定を決めた間隔で保存します。オフにしても、ノートだけの安全バックアップを1日に1つ作ります。',
    'zh-Hans': '按设定的周期保存笔记、附件和设置。即使关闭，每天也会生成一个仅含笔记的安全备份。',
    vi: 'Lưu ghi chú, tệp đính kèm và cài đặt theo chu kỳ đã đặt. Dù tắt, mỗi ngày vẫn có một bản sao lưu an toàn chỉ gồm ghi chú.'
  },
  '디스크가 고장 나도 남도록 외장 디스크나 NAS를 고르면, 백업을 만들 때마다 그곳에도 복사합니다.': {
    en: 'Choose an external disk or NAS, and every backup is copied there too, so it survives a disk failure.',
    ja: 'ディスクが壊れても残るように、外付けディスクやNASを選ぶと、バックアップのたびにそこにもコピーします。',
    'zh-Hans': '选择外置硬盘或 NAS 后，每次备份都会同时复制到那里，即使硬盘损坏也能保留。',
    vi: 'Chọn ổ đĩa ngoài hoặc NAS để mỗi bản sao lưu cũng được chép sang đó, phòng khi ổ đĩa hỏng.'
  },
  '두 번째 위치 usb 네트워크': { en: 'second location usb network', ja: '2つ目 場所 usb ネットワーク', 'zh-Hans': '第二 位置 usb 网络', vi: 'vị trí thứ hai usb mạng' },
  '자동 백업 주기': { en: 'Automatic backup interval', ja: '自動バックアップの間隔', 'zh-Hans': '自动备份周期', vi: 'Chu kỳ sao lưu tự động' },
  '남겨 둘 자동 백업': { en: 'Automatic backups to keep', ja: '残す自動バックアップ', 'zh-Hans': '保留的自动备份', vi: 'Số bản sao lưu tự động giữ lại' },
  '자동 백업 보관 기간': { en: 'Keep automatic backups for', ja: '自動バックアップの保管期間', 'zh-Hans': '自动备份保留期限', vi: 'Thời gian giữ bản sao lưu tự động' },
  '자동 백업 폴더': { en: 'Automatic backup folder', ja: '自動バックアップのフォルダー', 'zh-Hans': '自动备份文件夹', vi: 'Thư mục sao lưu tự động' },
  '저장 위치 경로': { en: 'save location path', ja: '保存場所 パス', 'zh-Hans': '保存位置 路径', vi: 'nơi lưu đường dẫn' },
  '자동 백업을 저장할 폴더': { en: 'Folder for automatic backups', ja: '自動バックアップの保存先フォルダー', 'zh-Hans': '用于保存自动备份的文件夹', vi: 'Thư mục lưu bản sao lưu tự động' },
  '데이터 폴더의 AutoBackups': { en: 'AutoBackups in the data folder', ja: 'データフォルダーのAutoBackups', 'zh-Hans': '数据文件夹中的 AutoBackups', vi: 'AutoBackups trong thư mục dữ liệu' },
  '큰 백업 나누기': { en: 'Split large backups', ja: '大きいバックアップを分割', 'zh-Hans': '拆分大型备份', vi: 'Chia nhỏ bản sao lưu lớn' },
  '정한 크기를 넘으면 직접 만든 백업을 여러 파일로 나눕니다. 복원할 때는 조각이 모두 있어야 합니다.': {
    en: 'Backups you make yourself are split into several files when they pass this size. You need every part to restore.',
    ja: '決めたサイズを超えると、自分で作ったバックアップを複数のファイルに分けます。復元にはすべての分割ファイルが必要です。',
    'zh-Hans': '超过设定大小时，手动备份会拆分为多个文件。恢复时需要所有分卷。',
    vi: 'Khi vượt quá kích thước đã đặt, bản sao lưu tự tạo được chia thành nhiều tệp. Cần đủ mọi phần để khôi phục.'
  },
  '분할 용량': { en: 'split size', ja: '分割 サイズ', 'zh-Hans': '拆分 大小', vi: 'chia nhỏ dung lượng' },
  '나눌 크기': { en: 'Split size', ja: '分割するサイズ', 'zh-Hans': '拆分大小', vi: 'Kích thước mỗi phần' },
  '직접 백업할 때 여는 폴더': { en: 'Folder opened for manual backups', ja: '手動バックアップで開くフォルダー', 'zh-Hans': '手动备份时打开的文件夹', vi: 'Thư mục mở khi tự sao lưu' },
  '백업을 저장할 폴더': { en: 'Folder for backups', ja: 'バックアップの保存先フォルダー', 'zh-Hans': '用于保存备份的文件夹', vi: 'Thư mục lưu bản sao lưu' },
  '문서 폴더': { en: 'Documents folder', ja: 'ドキュメントフォルダー', 'zh-Hans': '文档文件夹', vi: 'Thư mục Tài liệu' },
  '{n}개 남김': { en: 'Keeps {n}', ja: '{n}件残す', 'zh-Hans': '保留 {n} 个', vi: 'Giữ {n} bản' },
  '{n}일 보관': { en: 'Kept for {n, plural, one {# day} other {# days}}', ja: '{n}日間保管', 'zh-Hans': '保留 {n} 天', vi: 'Giữ {n} ngày' },
  '자동 백업 폴더 {v}': { en: 'Automatic backup folder {v}', ja: '自動バックアップのフォルダー {v}', 'zh-Hans': '自动备份文件夹 {v}', vi: 'Thư mục sao lưu tự động {v}' },
  '나누지 않음': { en: 'Not split', ja: '分割しない', 'zh-Hans': '不拆分', vi: 'Không chia nhỏ' },
  '{v}MB마다 나눔': { en: 'Split every {v}MB', ja: '{v}MBごとに分割', 'zh-Hans': '每 {v}MB 拆分', vi: 'Chia mỗi {v}MB' },
  '직접 백업 폴더 {v}': { en: 'Manual backup folder {v}', ja: '手動バックアップのフォルダー {v}', 'zh-Hans': '手动备份文件夹 {v}', vi: 'Thư mục tự sao lưu {v}' },
  '보안': { en: 'Security', ja: 'セキュリティ', 'zh-Hans': '安全', vi: 'Bảo mật' },
  '앱을 시작하거나 잠갔을 때 비밀번호를 묻습니다. 화면만 가리며 기록 파일을 암호화하지는 않습니다.': {
    en: 'Asks for a password when the app starts or is locked. It only covers the screen and doesn’t encrypt the note files.',
    ja: 'アプリを起動したときやロックしたときにパスワードを確認します。画面を隠すだけで、ノートのファイルは暗号化しません。',
    'zh-Hans': '启动应用或锁定后需要输入密码。仅遮挡屏幕，不会加密笔记文件。',
    vi: 'Hỏi mật khẩu khi khởi động hoặc khi đã khóa ứng dụng. Chỉ che màn hình, không mã hóa tệp ghi chú.'
  },
  '비밀번호 암호': { en: 'password passcode', ja: 'パスワード 暗証番号', 'zh-Hans': '密码 口令', vi: 'mật khẩu mã' },
  '자동 잠금': { en: 'Lock automatically', ja: '自動ロック', 'zh-Hans': '自动锁定', vi: 'Tự động khóa' },
  '컴퓨터를 쓰지 않은 시간이 지나거나 화면이 잠기면 함께 잠급니다.': {
    en: 'Locks the app when the computer has been idle this long or its screen locks.',
    ja: 'パソコンを一定時間使わないか、画面がロックされると、アプリもロックします。',
    'zh-Hans': '电脑闲置超过此时间或屏幕锁定时，应用也会一起锁定。',
    vi: 'Khóa ứng dụng khi máy tính không được dùng quá thời gian này hoặc khi màn hình bị khóa.'
  },
  '{n}분 뒤@@지나면': { en: 'After {n} min', ja: '{n}分後', 'zh-Hans': '{n} 分钟后', vi: 'Sau {n} phút' },
  '내보내기, 보고서 복사, 인쇄를 할 때 주민등록번호처럼 보이는 번호가 있으면 알리고, 가려서 보낼 수 있게 합니다. 막지는 않고, 찾은 번호는 어디에도 적지 않습니다.': {
    en: 'When you export, copy a report, or print, this warns you about numbers that look like Korean resident registration numbers and lets you redact them first. Nothing is blocked, and the numbers found aren’t recorded anywhere.',
    ja: 'エクスポート、レポートのコピー、印刷のときに、韓国の住民登録番号のような番号があれば知らせ、隠してから送れるようにします。止めることはなく、見つかった番号はどこにも記録しません。',
    'zh-Hans': '导出、复制报告或打印时，如果发现类似韩国居民登记号码的号码，会进行提示，并可遮盖后再发送。不会阻止操作，也不会在任何地方记录发现的号码。',
    vi: 'Khi xuất, sao chép báo cáo hoặc in, ứng dụng báo nếu có số trông giống số đăng ký cư trú Hàn Quốc và cho che trước khi gửi. Không chặn thao tác và không ghi lại số tìm thấy ở bất cứ đâu.'
  },
  '주민등록번호 외국인등록번호 여권 운전면허 카드 계좌 휴대전화 마스킹 가리기': {
    en: 'resident registration number passport driver license card account mobile phone mask redact',
    ja: '住民登録番号 外国人登録番号 パスポート 運転免許 カード 口座 携帯電話 マスキング 隠す',
    'zh-Hans': '居民登记号码 外国人登录号 护照 驾驶证 驾照 银行卡 账号 手机 打码 遮盖',
    vi: 'số đăng ký cư trú hộ chiếu bằng lái thẻ tài khoản điện thoại che'
  },
  '알릴 번호': { en: 'Numbers to flag', ja: '知らせる番号', 'zh-Hans': '要提示的号码', vi: 'Loại số cần báo' },
  '끈 번호는 그것만 있을 때는 알리지 않고, 다른 번호와 함께 있으면 보입니다. 휴대전화 번호는 업무 기록에 흔해서 처음에는 꺼 두었습니다.': {
    en: 'A number type you turn off isn’t flagged on its own, but it’s shown when other types are found too. Mobile numbers are common in work notes, so they start off.',
    ja: 'オフにした番号は、それだけのときは知らせず、ほかの番号と一緒にあるときに表示します。携帯電話番号は仕事のノートによく出るため、最初はオフにしてあります。',
    'zh-Hans': '关闭的号码类型单独出现时不会提示，与其他号码一起出现时会显示。手机号码在工作笔记中很常见，因此默认关闭。',
    vi: 'Loại số đã tắt sẽ không được báo khi chỉ có riêng nó, nhưng vẫn hiện khi có kèm loại số khác. Số điện thoại di động rất hay gặp trong ghi chú công việc nên ban đầu được tắt.'
  },
  '개인정보 종류 휴대전화': { en: 'personal information types mobile phone', ja: '個人情報 種類 携帯電話', 'zh-Hans': '个人信息 类型 手机', vi: 'thông tin cá nhân loại điện thoại di động' },
  '연결을 허용한 서버': { en: 'Servers allowed to connect', ja: '接続を許可したサーバー', 'zh-Hans': '已允许连接的服务器', vi: 'Máy chủ được phép kết nối' },
  '공유 폴더의 파일 링크를 열 때 허용한 서버입니다. 취소하면 다음에 열 때 다시 묻습니다.': {
    en: 'Servers you allowed when opening file links in shared folders. If you remove one, you’re asked again the next time you open it.',
    ja: '共有フォルダーのファイルリンクを開くときに許可したサーバーです。取り消すと、次に開くときにもう一度確認します。',
    'zh-Hans': '打开共享文件夹中的文件链接时允许的服务器。取消后，下次打开时会再次询问。',
    vi: 'Các máy chủ bạn đã cho phép khi mở liên kết tệp trong thư mục dùng chung. Nếu hủy, lần mở sau sẽ hỏi lại.'
  },
  '공유 폴더 네트워크 nas 파일 링크 취소': {
    en: 'shared folder network nas file link revoke',
    ja: '共有フォルダー ネットワーク nas ファイル リンク 取り消し',
    'zh-Hans': '共享文件夹 网络 nas 文件链接 取消',
    vi: 'thư mục dùng chung mạng nas liên kết tệp hủy'
  },
  '회사 보안 폐쇄망 오프라인 브라우저 링크': {
    en: 'company security closed network offline browser link',
    ja: '会社 セキュリティ 閉域網 オフライン ブラウザー リンク',
    'zh-Hans': '公司 安全 内网 离线 浏览器 链接',
    vi: 'công ty bảo mật mạng nội bộ ngoại tuyến trình duyệt liên kết'
  },
  '인터넷이 막힌 회사에서 쓰도록 잠급니다. 켜면 바깥 주소를 눌러도 브라우저를 열지 않고 주소만 보여 줍니다.': {
    en: 'Locks the app down for companies without internet access. When it’s on, clicking an outside address shows the address instead of opening the browser.',
    ja: 'インターネットが使えない会社向けに制限します。オンにすると、外部のアドレスをクリックしてもブラウザーを開かず、アドレスだけを表示します。',
    'zh-Hans': '为无法上网的公司环境进行限制。开启后，点按外部地址时只显示地址，不会打开浏览器。',
    vi: 'Giới hạn ứng dụng để dùng ở công ty không có internet. Khi bật, bấm vào địa chỉ bên ngoài sẽ chỉ hiện địa chỉ chứ không mở trình duyệt.'
  },
  '사설 IP와 점 없는 이름(http://groupware)은 처음부터 사내로 봅니다. 도메인을 더하면 그 아래 주소까지 브라우저로 엽니다.': {
    en: 'Private IPs and names without a dot (http://groupware) always count as internal. Add a domain to let every address under it open in the browser.',
    ja: 'プライベートIPと、ドットのない名前(http://groupware)は最初から社内とみなします。ドメインを追加すると、その下のアドレスもブラウザーで開きます。',
    'zh-Hans': '私有 IP 和不含点的名称（http://groupware）默认视为内部地址。添加域名后，其下的地址也会用浏览器打开。',
    vi: 'IP riêng và tên không có dấu chấm (http://groupware) luôn được coi là nội bộ. Thêm tên miền để mở cả các địa chỉ bên dưới bằng trình duyệt.'
  },
  '회사 도메인 그룹웨어 인트라넷 링크 허용': {
    en: 'company domain groupware intranet link allow',
    ja: '会社 ドメイン グループウェア イントラネット リンク 許可',
    'zh-Hans': '公司 域名 办公系统 内网 链接 允许',
    vi: 'công ty tên miền groupware mạng nội bộ liên kết cho phép'
  },
  'DotMemo는 스스로 인터넷에 연결하지 않습니다. 앱 안에서 밖으로 나가는 연결은 사내 모드를 끄더라도 늘 막습니다. 사용자가 이은 AI 서버와 구글 달력만, 쓰는 동안에만 엽니다. 사내 모드를 켜면 구글 달력도 막습니다.': {
    en: 'DotMemo doesn’t connect to the internet on its own. Connections going out from the app are always blocked, even with company mode off. Only the AI server and Google Calendar you connect yourself are opened, and only while in use. Company mode blocks Google Calendar too.',
    ja: 'DotMemoが自分からインターネットに接続することはありません。アプリから外部への接続は、社内モードをオフにしても常にブロックします。自分で接続したAIサーバーとGoogleカレンダーだけを、使っている間だけ開きます。社内モードをオンにするとGoogleカレンダーもブロックします。',
    'zh-Hans': 'DotMemo 不会自行连接互联网。即使关闭公司模式，应用内向外的连接也始终会被阻止。只有您自己连接的 AI 服务器和 Google 日历会在使用期间开放。开启公司模式后，Google 日历也会被阻止。',
    vi: 'DotMemo không tự kết nối internet. Mọi kết nối đi ra ngoài từ ứng dụng luôn bị chặn, kể cả khi tắt chế độ công ty. Chỉ máy chủ AI và Google Lịch do bạn tự kết nối được mở, và chỉ trong lúc dùng. Bật chế độ công ty thì Google Lịch cũng bị chặn.'
  },
  '점검 네트워크 차단 인터넷 통신': { en: 'check network block internet traffic', ja: '確認 ネットワーク 遮断 インターネット 通信', 'zh-Hans': '检查 网络 阻止 互联网 通信', vi: 'kiểm tra mạng chặn internet kết nối' },
  '저장하는 곳, 쓰는 권한, 막은 연결, 실행 파일의 SHA-256, 오픈소스를 한 장에 모읍니다.': {
    en: 'Puts storage locations, permissions used, blocked connections, the program’s SHA-256, and open source software on one page.',
    ja: '保存する場所、使う権限、ブロックした接続、実行ファイルのSHA-256、オープンソースを1枚にまとめます。',
    'zh-Hans': '将保存位置、使用的权限、已阻止的连接、可执行文件的 SHA-256 和开源软件汇总在一页中。',
    vi: 'Gom nơi lưu, quyền sử dụng, kết nối đã chặn, SHA-256 của tệp chạy và mã nguồn mở vào một trang.'
  },
  '보안 요약 심사 허가 해시 보고': { en: 'security summary review approval hash report', ja: 'セキュリティ 概要 要約 審査 許可 ハッシュ 報告', 'zh-Hans': '安全 摘要 审查 许可 哈希 报告', vi: 'bảo mật tóm tắt xét duyệt cấp phép mã băm báo cáo' },
  '요약 보기': { en: 'Show summary', ja: '概要を表示', 'zh-Hans': '查看摘要', vi: 'Xem bản tóm tắt' },
  '관리자가 둔 파일입니다. 정책으로 정한 것은 여기서 바꿀 수 없습니다.': {
    en: 'A file placed by your administrator. What the policy sets can’t be changed here.',
    ja: '管理者が置いたファイルです。ポリシーで決めたものは、ここでは変更できません。',
    'zh-Hans': '由管理员放置的文件。策略规定的内容无法在此更改。',
    vi: 'Tệp do quản trị viên đặt. Những gì chính sách quy định không đổi được ở đây.'
  },
  '관리자 policy': { en: 'administrator admin policy', ja: '管理者 ポリシー policy', 'zh-Hans': '管理员 策略 policy', vi: 'quản trị viên chính sách policy' },
  '정보@@설정': { en: 'About', ja: '情報', 'zh-Hans': '关于', vi: 'Giới thiệu' },
  '도움말 사용법': { en: 'help how to manual', ja: 'ヘルプ 使い方', 'zh-Hans': '帮助 使用方法', vi: 'trợ giúp cách dùng' },
  '가이드 열기': { en: 'Open guide', ja: 'ガイドを開く', 'zh-Hans': '打开指南', vi: 'Mở hướng dẫn' },
  '실제 화면으로 사용법을 보여 줍니다. 파일로 저장해 보내면 DotMemo가 없는 컴퓨터에서도 브라우저로 볼 수 있습니다.': {
    en: 'Shows how to use the app with its real screens. The guide is available only in Korean for now. Save it as a file and send it, and it opens in a browser even on computers without DotMemo.',
    ja: '実際の画面で使い方を見せます。今のところ韓国語版だけです。ファイルに保存して送れば、DotMemoのないパソコンでもブラウザーで見られます。',
    'zh-Hans': '用实际画面展示使用方法。目前只有韩语版。保存为文件发送后，没有 DotMemo 的电脑也能用浏览器查看。',
    vi: 'Trình bày cách dùng bằng màn hình thật. Hiện chỉ có bản tiếng Hàn. Lưu thành tệp rồi gửi đi, máy không có DotMemo vẫn xem được bằng trình duyệt.'
  },
  '도움말 사용법 동영상 영상 가이드 html': { en: 'help how to video animated guide html', ja: 'ヘルプ 使い方 動画 映像 ガイド html', 'zh-Hans': '帮助 使用方法 视频 动画 指南 html', vi: 'trợ giúp cách dùng video hướng dẫn html' },
  '단축키 보기': { en: 'Show shortcuts', ja: 'ショートカットを表示', 'zh-Hans': '查看快捷键', vi: 'Xem phím tắt' },
  '문제가 있으면 결과를 복사해 알려 주세요. 기록의 제목과 본문, 이름, 폴더 경로는 넣지 않습니다.': {
    en: 'If something is wrong, copy the results and send them to us. Note titles, body text, names, and folder paths aren’t included.',
    ja: '問題があれば、結果をコピーして知らせてください。ノートのタイトルと本文、名前、フォルダーのパスは含めません。',
    'zh-Hans': '如有问题，请复制结果并告知我们。结果中不含笔记的标题和正文、姓名以及文件夹路径。',
    vi: 'Nếu có sự cố, hãy sao chép kết quả và gửi cho chúng tôi. Không kèm tiêu đề, nội dung ghi chú, tên và đường dẫn thư mục.'
  },
  '진단 오류 로그 알림 시험 버전 문제 점검': {
    en: 'diagnosis error log notification test version problem check',
    ja: '診断 エラー ログ 通知 テスト バージョン 問題 確認',
    'zh-Hans': '诊断 错误 日志 通知 测试 版本 问题 检查',
    vi: 'chẩn đoán lỗi nhật ký thông báo thử phiên bản sự cố kiểm tra'
  },
  'DotMemo는 스스로 인터넷에 연결하지 않습니다. 기록은 이 컴퓨터의 데이터 폴더에 저장되고, 두 컴퓨터 맞추기를 켜면 고른 폴더에도 저장됩니다. AI 서버를 이으면 시킬 때만 고른 글을 그 서버로 보냅니다. 구글 달력을 이으면 일정을 읽어 오기만 합니다.': {
    en: 'DotMemo doesn’t connect to the internet on its own. Your notes are saved in the data folder on this computer, and also in the folder you choose if you turn on syncing two computers. If you connect an AI server, the text you pick is sent to it only when you ask. If you connect Google Calendar, events are only read.',
    ja: 'DotMemoが自分からインターネットに接続することはありません。ノートはこのパソコンのデータフォルダーに保存され、2台のパソコンの同期をオンにすると、選んだフォルダーにも保存されます。AIサーバーに接続すると、頼んだときだけ選んだ文章をそのサーバーに送ります。Googleカレンダーに接続すると、予定を読み込むだけです。',
    'zh-Hans': 'DotMemo 不会自行连接互联网。笔记保存在这台电脑的数据文件夹中；开启同步两台电脑后，也会保存到所选文件夹。连接 AI 服务器后，仅在您执行时把所选文字发送到该服务器。连接 Google 日历后，只读取日程。',
    vi: 'DotMemo không tự kết nối internet. Ghi chú được lưu trong thư mục dữ liệu trên máy này, và cả trong thư mục bạn chọn nếu bật đồng bộ hai máy tính. Nếu kết nối máy chủ AI, phần bạn chọn chỉ được gửi tới đó khi bạn yêu cầu. Nếu kết nối Google Lịch, ứng dụng chỉ đọc lịch.'
  },
  '오프라인 개인정보': { en: 'offline privacy personal information', ja: 'オフライン 個人情報 プライバシー', 'zh-Hans': '离线 个人信息 隐私', vi: 'ngoại tuyến thông tin cá nhân quyền riêng tư' },
  'DotMemo에 든 오픈소스의 이름과 라이선스 전문입니다. 글 파일로 저장할 수 있습니다.': {
    en: 'Names and full license texts of the open source software in DotMemo. You can save them as a text file.',
    ja: 'DotMemoに含まれるオープンソースの名前とライセンス全文です。テキストファイルに保存できます。',
    'zh-Hans': 'DotMemo 所含开源软件的名称和许可证全文。可以保存为文本文件。',
    vi: 'Tên và toàn văn giấy phép của các phần mềm mã nguồn mở trong DotMemo. Có thể lưu thành tệp văn bản.'
  },
  '저작권 고지 license mit': { en: 'copyright notice license mit', ja: '著作権 表示 ライセンス license mit', 'zh-Hans': '版权 声明 许可证 license mit', vi: 'bản quyền thông báo giấy phép license mit' },
  '라이선스 보기': { en: 'Show licenses', ja: 'ライセンスを表示', 'zh-Hans': '查看许可证', vi: 'Xem giấy phép' },
  '자세한 설정': { en: 'More settings', ja: '詳細設定', 'zh-Hans': '详细设置', vi: 'Cài đặt chi tiết' },
  '설정 분류': { en: 'Settings sections', ja: '設定の分類', 'zh-Hans': '设置分类', vi: 'Nhóm cài đặt' },
  '설정 찾기': { en: 'Search settings', ja: '設定を検索', 'zh-Hans': '搜索设置', vi: 'Tìm cài đặt' },
  '‘{q}’에 맞는 설정이 없습니다.': { en: 'No settings match “{q}”.', ja: '「{q}」に一致する設定がありません。', 'zh-Hans': '没有与“{q}”匹配的设置。', vi: 'Không có cài đặt nào khớp với “{q}”.' },
  '{label} 단축키 {value}': { en: '{label} shortcut: {value}', ja: '{label}のショートカット: {value}', 'zh-Hans': '{label}快捷键：{value}', vi: 'Phím tắt của {label}: {value}' },
  '· 어디서나 {formatShortcut}': { en: '· Anywhere {formatShortcut}', ja: '· どこでも {formatShortcut}', 'zh-Hans': '· 随处可用 {formatShortcut}', vi: '· Ở mọi nơi {formatShortcut}' },
  '서로 바꾸기': { en: 'Swap', ja: '入れ替える', 'zh-Hans': '交换', vi: 'Đổi chỗ' },
  '‘{map}’와 겹칩니다.': { en: 'Conflicts with “{map}”.', ja: '「{map}」と重複しています。', 'zh-Hans': '与“{map}”冲突。', vi: 'Trùng với “{map}”.' },
  '다른 앱을 쓰는 중에도 빠른 메모 창을 엽니다.': {
    en: 'Opens the quick note window even while you use another app.',
    ja: 'ほかのアプリを使っているときも、クイックメモのウィンドウを開きます。',
    'zh-Hans': '即使正在使用其他应用，也可打开快速笔记窗口。',
    vi: 'Mở cửa sổ ghi chú nhanh ngay cả khi đang dùng ứng dụng khác.'
  },
  '전역 {name}': { en: '{name} (global)', ja: '{name} (グローバル)', 'zh-Hans': '{name}（全局）', vi: '{name} (toàn cục)' },
  '단축키를 기본값으로 되돌렸습니다.': { en: 'Shortcuts were reset to default.', ja: 'ショートカットを標準に戻しました。', 'zh-Hans': '已将快捷键恢复为默认。', vi: 'Đã đưa phím tắt về mặc định.' },
  '단축키를 누른 다음 새 조합을 입력하세요. Esc로 취소합니다.': {
    en: 'Click a shortcut, then press the new keys. Esc cancels.',
    ja: 'ショートカットをクリックしてから、新しい組み合わせを入力してください。Escで取り消します。',
    'zh-Hans': '点按快捷键，然后按下新的组合键。按 Esc 取消。',
    vi: 'Nhấn vào phím tắt rồi nhập tổ hợp phím mới. Nhấn Esc để hủy.'
  },
  '모두 기본값으로': { en: 'Reset all to default', ja: 'すべて標準に戻す', 'zh-Hans': '全部恢复默认', vi: 'Đưa tất cả về mặc định' },
  '어디서나': { en: 'Anywhere', ja: 'どこでも', 'zh-Hans': '随处可用', vi: 'Ở mọi nơi' },
  '{name} (다른 앱에서도)': { en: '{name} (also in other apps)', ja: '{name} (ほかのアプリでも)', 'zh-Hans': '{name}（在其他应用中也可用）', vi: '{name} (cả trong ứng dụng khác)' },
  '단축키 바꾸기': { en: 'Change shortcuts', ja: 'ショートカットを変更', 'zh-Hans': '更改快捷键', vi: 'Đổi phím tắt' },
  '단축키 찾기': { en: 'Search shortcuts', ja: 'ショートカットを検索', 'zh-Hans': '查找快捷键', vi: 'Tìm phím tắt' },
  '어디의 단축키': { en: 'Shortcuts for', ja: 'ショートカットの対象', 'zh-Hans': '快捷键所属', vi: 'Phím tắt của' },
  '찾는 단축키가 없습니다.': { en: 'No shortcuts match.', ja: '一致するショートカットがありません。', 'zh-Hans': '没有匹配的快捷键。', vi: 'Không có phím tắt phù hợp.' },
  '오늘 날짜 (2026-01-31)': { en: 'Today’s date (2026-01-31)', ja: '今日の日付 (2026-01-31)', 'zh-Hans': '今天的日期 (2026-01-31)', vi: 'Ngày hôm nay (2026-01-31)' },
  '2026년 01월 31일': { en: 'Jan 31, 2026', ja: '2026年1月31日', 'zh-Hans': '2026年1月31日', vi: '31 thg 1, 2026' },
  '토요일': { en: 'Saturday', ja: '土曜日', 'zh-Hans': '星期六', vi: 'Thứ Bảy' },
  '지금 시각 (14:30)': { en: 'Current time (14:30)', ja: '現在の時刻 (14:30)', 'zh-Hans': '当前时间 (14:30)', vi: 'Giờ hiện tại (14:30)' },
  '5주차 (설정의 1주차 기준)': { en: 'Week 5 (by the week 1 rule in Settings)', ja: '第5週 (設定の「第1週の基準」による)', 'zh-Hans': '第5周（按设置中的“第1周的标准”）', vi: 'Tuần 5 (theo “Cách tính tuần 1” trong Cài đặt)' },
  '1월 5주차': { en: 'Week 5 of Jan', ja: '1月第5週', 'zh-Hans': '1月第5周', vi: 'Tuần 5 của Tháng 1' },
  '새 기록의 프로젝트 이름': { en: 'Project name of the new note', ja: '新しいノートのプロジェクト名', 'zh-Hans': '新笔记的项目名称', vi: 'Tên dự án của ghi chú mới' },
  '이 컴퓨터의 사용자 이름': { en: 'User name on this computer', ja: 'このパソコンのユーザー名', 'zh-Hans': '这台电脑的用户名', vi: 'Tên người dùng trên máy tính này' },
  '템플릿 파일이 아니거나 내용이 비어 있습니다.': {
    en: 'This isn’t a template file, or it’s empty.',
    ja: 'テンプレートファイルではないか、内容が空です。',
    'zh-Hans': '这不是模板文件，或内容为空。',
    vi: 'Đây không phải tệp mẫu hoặc tệp không có nội dung.'
  },
  '템플릿이 없습니다. ‘템플릿 관리’에서 만들 수 있습니다.': {
    en: 'No templates yet. You can create them in “Manage templates”.',
    ja: 'テンプレートがありません。「テンプレートの管理」で作成できます。',
    'zh-Hans': '没有模板。可在“管理模板”中创建。',
    vi: 'Chưa có mẫu nào. Bạn có thể tạo trong “Quản lý mẫu”.'
  },
  '새 템플릿': { en: 'New template', ja: '新しいテンプレート', 'zh-Hans': '新建模板', vi: 'Mẫu mới' },
  '템플릿 이름': { en: 'Template name', ja: 'テンプレート名', 'zh-Hans': '模板名称', vi: 'Tên mẫu' },
  '템플릿 {n}개를 가져왔습니다.': { en: 'Imported {n, plural, one {# template} other {# templates}}.', ja: 'テンプレート{n}件をインポートしました。', 'zh-Hans': '已导入 {n} 个模板。', vi: 'Đã nhập {n} mẫu.' },
  '이미 모두 있는 템플릿입니다.': { en: 'You already have all of these templates.', ja: 'すべて登録済みのテンプレートです。', 'zh-Hans': '这些模板都已存在。', vi: 'Bạn đã có tất cả các mẫu này.' },
  '프로젝트 기본 템플릿': { en: 'Project default template', ja: 'プロジェクトの標準テンプレート', 'zh-Hans': '项目默认模板', vi: 'Mẫu mặc định của dự án' },
  '‘{name}’ 템플릿을 지울까요?': { en: 'Delete the template “{name}”?', ja: 'テンプレート「{name}」を削除しますか?', 'zh-Hans': '要删除模板“{name}”吗？', vi: 'Xóa mẫu “{name}”?' },
  '{uses}에서 쓰고 있습니다. 지우면 그 설정도 함께 사라집니다.': {
    en: 'It’s used in: {uses}. If you delete it, those settings are removed too.',
    ja: '使用中の場所: {uses}。削除すると、その設定も一緒になくなります。',
    'zh-Hans': '使用此模板的位置：{uses}。删除后，这些设置也会一并删除。',
    vi: 'Mẫu đang được dùng ở: {uses}. Nếu xóa, các thiết lập đó cũng mất theo.'
  },
  '‘{name}’ 템플릿을 지웠습니다.': { en: 'Template “{name}” deleted.', ja: 'テンプレート「{name}」を削除しました。', 'zh-Hans': '已删除模板“{name}”。', vi: 'Đã xóa mẫu “{name}”.' },
  '가져오기와 내보내기': { en: 'Import and export', ja: 'インポートとエクスポート', 'zh-Hans': '导入和导出', vi: 'Nhập và xuất' },
  '템플릿 파일 가져오기…': { en: 'Import template file…', ja: 'テンプレートファイルをインポート…', 'zh-Hans': '导入模板文件…', vi: 'Nhập tệp mẫu…' },
  '모두 내보내기…': { en: 'Export all…', ja: 'すべてエクスポート…', 'zh-Hans': '全部导出…', vi: 'Xuất tất cả…' },
  'DotMemo 템플릿': { en: 'DotMemo templates', ja: 'DotMemoテンプレート', 'zh-Hans': 'DotMemo 模板', vi: 'Mẫu DotMemo' },
  '템플릿 찾기': { en: 'Search templates', ja: 'テンプレートを検索', 'zh-Hans': '查找模板', vi: 'Tìm mẫu' },
  '새 기록에 늘 채움': { en: 'Used for every new note', ja: '新しいノートに常に使用中', 'zh-Hans': '已用于所有新笔记', vi: 'Đang dùng cho mọi ghi chú mới' },
  '찾는 템플릿이 없습니다.': { en: 'No templates match.', ja: '一致するテンプレートがありません。', 'zh-Hans': '没有匹配的模板。', vi: 'Không có mẫu phù hợp.' },
  '템플릿이 없습니다': { en: 'No templates', ja: 'テンプレートはありません', 'zh-Hans': '没有模板', vi: 'Chưa có mẫu nào' },
  '미리보기': { en: 'Preview', ja: 'プレビュー', 'zh-Hans': '预览', vi: 'Xem trước' },
  '템플릿 내용': { en: 'Template contents', ja: 'テンプレートの内容', 'zh-Hans': '模板内容', vi: 'Nội dung mẫu' },
  '내용이 없습니다. ‘편집’을 눌러 작성하세요.': {
    en: 'Nothing here yet. Choose “Edit” to start writing.',
    ja: '内容がありません。「編集」を押して書いてください。',
    'zh-Hans': '没有内容。点按“编辑”开始编写。',
    vi: 'Chưa có nội dung. Chọn “Chỉnh sửa” để viết.'
  },
  '변수 넣기': { en: 'Insert variable', ja: '変数を挿入', 'zh-Hans': '插入变量', vi: 'Chèn biến' },
  '새 기록을 만들 때 실제 값으로 바뀝니다.': {
    en: 'Replaced with the actual value when a new note is created.',
    ja: '新しいノートを作成するとき、実際の値に置き換わります。',
    'zh-Hans': '新建笔记时会替换为实际的值。',
    vi: 'Được thay bằng giá trị thật khi tạo ghi chú mới.'
  },
  '파일로 내보내기…': { en: 'Export to file…', ja: 'ファイルにエクスポート…', 'zh-Hans': '导出为文件…', vi: 'Xuất thành tệp…' },
  '새 기록을 빈 본문으로 시작합니다.': { en: 'New notes will start with an empty body.', ja: '新しいノートは空の本文から始まります。', 'zh-Hans': '新笔记将以空白正文开始。', vi: 'Ghi chú mới sẽ bắt đầu với nội dung trống.' },
  '새 기록을 만들면 ‘{name}’ 템플릿으로 시작합니다.': {
    en: 'New notes will start with the template “{name}”.',
    ja: '新しいノートはテンプレート「{name}」から始まります。',
    'zh-Hans': '新笔记将使用模板“{name}”开始。',
    vi: 'Ghi chú mới sẽ bắt đầu bằng mẫu “{name}”.'
  },
  '반복 기록 만들기…': { en: 'Create recurring note…', ja: '繰り返しノートを作成…', 'zh-Hans': '创建重复笔记…', vi: 'Tạo ghi chú lặp lại…' },
  '이 템플릿으로 새 기록': { en: 'New note from this template', ja: 'このテンプレートで新しいノート', 'zh-Hans': '用此模板新建笔记', vi: 'Ghi chú mới từ mẫu này' },
  '새 스니펫': { en: 'New snippet', ja: '新しいスニペット', 'zh-Hans': '新建片段', vi: 'Đoạn mẫu mới' },
  '본문에 입력할 줄임말입니다. 띄어쓰기 없이 적으세요.': {
    en: 'The shortcut word you’ll type in a note. Write it without spaces.',
    ja: '本文に入力する短縮語です。スペースを入れずに書いてください。',
    'zh-Hans': '在正文中输入的缩写。请不要包含空格。',
    vi: 'Từ viết tắt sẽ gõ trong nội dung ghi chú. Hãy viết liền, không có dấu cách.'
  },
  '예: 회의': { en: 'Example: meeting', ja: '例: 会議', 'zh-Hans': '例如：会议', vi: 'Ví dụ: họp' },
  '줄임말에는 띄어쓰기를 넣을 수 없습니다.': { en: 'Shortcut words can’t contain spaces.', ja: '短縮語にスペースは使えません。', 'zh-Hans': '缩写中不能包含空格。', vi: 'Từ viết tắt không được có dấu cách.' },
  '이미 있는 줄임말입니다.': { en: 'This shortcut word already exists.', ja: 'すでにある短縮語です。', 'zh-Hans': '此缩写已存在。', vi: 'Từ viết tắt này đã có.' },
  '‘{k}’ 스니펫을 지웠습니다.': { en: 'Snippet “{k}” deleted.', ja: 'スニペット「{k}」を削除しました。', 'zh-Hans': '已删除片段“{k}”。', vi: 'Đã xóa đoạn mẫu “{k}”.' },
  '내용 없음': { en: 'No contents', ja: '内容なし', 'zh-Hans': '没有内容', vi: 'Không có nội dung' },
  '스니펫이 없습니다': { en: 'No snippets', ja: 'スニペットはありません', 'zh-Hans': '没有片段', vi: 'Chưa có đoạn mẫu nào' },
  '본문에서 <b>{name}</b> 다음에 Tab을 누르면 아래 내용으로 바뀝니다.': {
    en: 'In a note, type <b>{name}</b> and press Tab to replace it with the text below.',
    ja: '本文で<b>{name}</b>に続けてTabを押すと、下の内容に置き換わります。',
    'zh-Hans': '在正文中输入 <b>{name}</b> 后按 Tab，会替换为以下内容。',
    vi: 'Trong ghi chú, gõ <b>{name}</b> rồi nhấn Tab để thay bằng nội dung bên dưới.'
  },
  '{name} 스니펫 내용': { en: 'Contents of the snippet {name}', ja: 'スニペット{name}の内容', 'zh-Hans': '片段{name}的内容', vi: 'Nội dung đoạn mẫu {name}' },
  '날짜 넣기': { en: 'Insert date', ja: '日付を挿入', 'zh-Hans': '插入日期', vi: 'Chèn ngày' },
  '시각 넣기': { en: 'Insert time', ja: '時刻を挿入', 'zh-Hans': '插入时间', vi: 'Chèn giờ' },
  '날짜와 시각 넣기': { en: 'Insert date and time', ja: '日付と時刻を挿入', 'zh-Hans': '插入日期和时间', vi: 'Chèn ngày và giờ' },
  '4일 이상 든 첫 주': { en: 'First week with at least 4 days', ja: '4日以上ある最初の週', 'zh-Hans': '至少有 4 天的第一周', vi: 'Tuần đầu tiên có ít nhất 4 ngày' },
  '국제 표준(ISO 8601)입니다. 늘 월요일에 시작하는 주로 셉니다.': {
    en: 'The international standard (ISO 8601). Weeks always start on Monday.',
    ja: '国際標準 (ISO 8601) です。常に月曜日から始まる週で数えます。',
    'zh-Hans': '国际标准 (ISO 8601)。始终以星期一作为一周的开始。',
    vi: 'Tiêu chuẩn quốc tế (ISO 8601). Tuần luôn bắt đầu từ Thứ Hai.'
  },
  '1월 1일이 든 주': { en: 'Week that contains January 1', ja: '1月1日を含む週', 'zh-Hans': '包含1月1日的那一周', vi: 'Tuần có ngày 1 tháng 1' },
  'Excel의 WEEKNUM 함수가 처음에 쓰는 기준입니다.': {
    en: 'The default rule of Excel’s WEEKNUM function.',
    ja: 'ExcelのWEEKNUM関数の標準の基準です。',
    'zh-Hans': 'Excel 的 WEEKNUM 函数默认使用的标准。',
    vi: 'Cách tính mặc định của hàm WEEKNUM trong Excel.'
  },
  '이레가 모두 든 첫 주': { en: 'First full week', ja: '7日すべてそろった最初の週', 'zh-Hans': '第一个完整的周', vi: 'Tuần đầu tiên có đủ 7 ngày' },
  '1월 1일이 든 주에 지난해가 섞여 있으면 그다음 주가 1주차입니다.': {
    en: 'If the week of January 1 also includes days from the previous year, week 1 is the week after it.',
    ja: '1月1日を含む週に前年の日が混ざっている場合は、その次の週が第1週です。',
    'zh-Hans': '如果1月1日所在的周包含上一年的日期，则下一周为第1周。',
    vi: 'Nếu tuần có ngày 1 tháng 1 còn lẫn ngày của năm trước thì tuần kế tiếp là tuần 1.'
  },
  '회사 기준에 맞추기': { en: 'Match your company’s week numbers', ja: '会社の基準に合わせる', 'zh-Hans': '与公司标准保持一致', vi: 'Theo cách tính của công ty' },
  '이번 주가 몇 주차인지만 적으면 1주차가 시작하는 날을 셈합니다.': {
    en: 'Enter which week this is, and the start of week 1 is worked out for you.',
    ja: '今週が第何週かを入力するだけで、第1週が始まる日を計算します。',
    'zh-Hans': '只需填写本周是第几周，即可算出第1周的开始日期。',
    vi: 'Chỉ cần nhập tuần này là tuần mấy, ngày bắt đầu tuần 1 sẽ được tính ra.'
  },
  '{label}, 이번 주는 {own}주차': { en: '{label}, this week is week {own}', ja: '{label}、今週は第{own}週', 'zh-Hans': '{label}，本周是第{own}周', vi: '{label}, tuần này là tuần {own}' },
  '이번 주 <b>{own}</b>주차': { en: 'This week: week <b>{own}</b>', ja: '今週は第<b>{own}</b>週', 'zh-Hans': '本周：第<b>{own}</b>周', vi: 'Tuần này: tuần <b>{own}</b>' },
  '1주차가 시작하는 날': { en: 'Start of week 1', ja: '第1週が始まる日', 'zh-Hans': '第1周开始的日期', vi: 'Ngày bắt đầu tuần 1' },
  '{y}년': { en: '{y}', ja: '{y}年', 'zh-Hans': '{y}年', vi: 'Năm {y}' },
  '짐작': { en: 'Estimated', ja: '推定', 'zh-Hans': '推测', vi: 'Ước tính' },
  '{y}년 시작일 지우기': { en: 'Clear the start date for {y}', ja: '{y}年の開始日を削除', 'zh-Hans': '清除{y}年的开始日期', vi: 'Xóa ngày bắt đầu của năm {y}' },
  '{year}년 시작일 정하기': { en: 'Set the start date for {year}', ja: '{year}年の開始日を設定', 'zh-Hans': '设定{year}年的开始日期', vi: 'Đặt ngày bắt đầu của năm {year}' },
  '{year}년 시작일 고치기': { en: 'Edit the start date for {year}', ja: '{year}年の開始日を編集', 'zh-Hans': '修改{year}年的开始日期', vi: 'Sửa ngày bắt đầu của năm {year}' },
  '미리 보기': { en: 'Preview', ja: 'プレビュー', 'zh-Hans': '预览', vi: 'Xem trước' },
  '먼저 잠금 비밀번호를 정하세요.': { en: 'Set a lock password first.', ja: '先にロック用のパスワードを決めてください。', 'zh-Hans': '请先设定锁定密码。', vi: 'Hãy đặt mật khẩu khóa trước.' },
  '할 일 체크': { en: 'Check off task', ja: 'タスクのチェック', 'zh-Hans': '勾选待办', vi: 'Đánh dấu việc cần làm' },
  '아래에 새 문단': { en: 'New paragraph below', ja: '下に新しい段落', 'zh-Hans': '在下方新建段落', vi: 'Đoạn mới bên dưới' },
  'Ctrl(⌘)이나 Alt(⌥)를 함께 누르세요.': {
    en: 'Press it together with Ctrl (⌘) or Alt (⌥).',
    ja: 'Ctrl (⌘) かAlt (⌥) と一緒に押してください。',
    'zh-Hans': '请同时按住 Ctrl (⌘) 或 Alt (⌥)。',
    vi: 'Hãy nhấn cùng với Ctrl (⌘) hoặc Alt (⌥).'
  },
  '‘{RESERVED}’에 쓰는 단축키입니다.': { en: 'This shortcut is reserved for “{RESERVED}”.', ja: '「{RESERVED}」に使うショートカットです。', 'zh-Hans': '此快捷键用于“{RESERVED}”。', vi: 'Phím tắt này dành cho “{RESERVED}”.' },
  '‘{name}’에서 쓰는 단축키입니다.': { en: 'This shortcut is already used by “{name}”.', ja: '「{name}」で使用中のショートカットです。', 'zh-Hans': '此快捷键已被“{name}”使用。', vi: 'Phím tắt này đang được dùng cho “{name}”.' },
  '블록을 위로': { en: 'Move block up', ja: 'ブロックを上へ', 'zh-Hans': '向上移动块', vi: 'Chuyển khối lên trên' },
  '블록을 아래로': { en: 'Move block down', ja: 'ブロックを下へ', 'zh-Hans': '向下移动块', vi: 'Chuyển khối xuống dưới' },
  '들여쓰기, 스니펫 넣기': { en: 'Indent, insert snippet', ja: 'インデント、スニペットの挿入', 'zh-Hans': '增加缩进、插入片段', vi: 'Thụt lề, chèn đoạn mẫu' },
  '내어쓰기': { en: 'Outdent', ja: 'インデントを減らす', 'zh-Hans': '减少缩进', vi: 'Giảm thụt lề' },
  '목록과 표': { en: 'Lists and tables', ja: 'リストと表', 'zh-Hans': '列表和表格', vi: 'Danh sách và bảng' },
  '칸 편집': { en: 'Edit cell', ja: 'セルを編集', 'zh-Hans': '编辑单元格', vi: 'Sửa ô' },
  '건너뜀': { en: 'Skipped', ja: 'スキップ', 'zh-Hans': '已跳过', vi: 'Đã bỏ qua' },
  '확인할 내용 {n}건': { en: '{n, plural, one {# item} other {# items}} to check', ja: '確認が必要な項目{n}件', 'zh-Hans': '需要确认的内容 {n} 项', vi: '{n} mục cần kiểm tra' },
  '맑은 고딕': { en: 'Malgun Gothic', ja: 'Malgun Gothic', 'zh-Hans': 'Malgun Gothic', vi: 'Malgun Gothic' },
  '나눔고딕': { en: 'Nanum Gothic', ja: 'Nanum Gothic', 'zh-Hans': 'Nanum Gothic', vi: 'Nanum Gothic' },
  '나눔스퀘어': { en: 'NanumSquare', ja: 'NanumSquare', 'zh-Hans': 'NanumSquare', vi: 'NanumSquare' },
  'Apple SD 산돌고딕 Neo': { en: 'Apple SD Gothic Neo', ja: 'Apple SD Gothic Neo', 'zh-Hans': 'Apple SD Gothic Neo', vi: 'Apple SD Gothic Neo' },
  '애플명조': { en: 'AppleMyungjo', ja: 'AppleMyungjo', 'zh-Hans': 'AppleMyungjo', vi: 'AppleMyungjo' },
  '바탕@@글꼴': { en: 'Batang', ja: 'Batang', 'zh-Hans': 'Batang', vi: 'Batang' }
} as const satisfies TextTable
