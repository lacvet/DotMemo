import type { TextTable } from '.'

export default {
  '지난 기록에 못 끝낸 할 일이 {count}개 있습니다.': {
    en: 'Earlier notes have {count, plural, one {# unfinished task} other {# unfinished tasks}}.',
    ja: '以前のノートに、終わっていないタスクが{count}件あります。',
    'zh-Hans': '以前的笔记中有 {count} 个未完成的待办。',
    vi: 'Các ghi chú trước còn {count} việc chưa xong.'
  },
  '골라서 가져오기': { en: 'Choose and bring in', ja: '選んで取り込む', 'zh-Hans': '选择并带入', vi: 'Chọn để đưa sang' },
  '오늘은 그만 보기': { en: 'Hide for today', ja: '今日は表示しない', 'zh-Hans': '今天不再显示', vi: 'Ẩn trong hôm nay' },
  '최근 2주 기록에 못 끝낸 할 일이 없습니다.': {
    en: 'No unfinished tasks in notes from the last 2 weeks.',
    ja: '直近2週間のノートに、終わっていないタスクはありません。',
    'zh-Hans': '最近两周的笔记中没有未完成的待办。',
    vi: 'Ghi chú trong 2 tuần gần đây không có việc nào chưa xong.'
  },
  '지난 회의에서 못 끝낸 할 일': { en: 'Unfinished tasks from the previous meeting', ja: '前回の会議で終わっていないタスク', 'zh-Hans': '上次会议未完成的待办', vi: 'Việc chưa xong từ cuộc họp trước' },
  '지난 회의에서는 지웁니다.': { en: 'They’ll be removed from the previous meeting.', ja: '前回の会議からは削除します。', 'zh-Hans': '将从上次会议中删除。', vi: 'Sẽ xóa khỏi cuộc họp trước.' },
  '지난 기록에서는 지웁니다.': { en: 'They’ll be removed from the earlier notes.', ja: '元のノートからは削除します。', 'zh-Hans': '将从以前的笔记中删除。', vi: 'Sẽ xóa khỏi các ghi chú trước.' },
  '지난 회의에는 새 회의 링크를 남깁니다.': {
    en: 'A link to the new meeting stays in the previous one.',
    ja: '前回の会議には、新しい会議へのリンクを残します。',
    'zh-Hans': '上次会议中会保留指向新会议的链接。',
    vi: 'Cuộc họp trước sẽ giữ liên kết đến cuộc họp mới.'
  },
  '지난 기록에는 오늘 일지 링크를 남깁니다.': {
    en: 'A link to today’s journal stays in the earlier notes.',
    ja: '元のノートには、今日の日誌へのリンクを残します。',
    'zh-Hans': '以前的笔记中会保留指向今日日志的链接。',
    vi: 'Các ghi chú trước sẽ giữ liên kết đến nhật ký hôm nay.'
  },
  '가져오지 않기': { en: 'Don’t bring in', ja: '取り込まない', 'zh-Hans': '不带入', vi: 'Không đưa sang' },
  '{n}개 가져오기': { en: 'Bring in {n}', ja: '{n}件を取り込む', 'zh-Hans': '带入 {n} 个', vi: 'Đưa {n} việc sang' },
  '{friendlyDate}까지': { en: 'Due: {friendlyDate}', ja: '{friendlyDate}まで', 'zh-Hans': '{friendlyDate}截止', vi: 'Hạn: {friendlyDate}' },
  '그 뒤에 고친 기록은 그대로 두었습니다: {map}': {
    en: 'Notes edited since then were left as they are: {map}',
    ja: 'その後に編集したノートはそのままにしました: {map}',
    'zh-Hans': '此后修改过的笔记保持不变：{map}',
    vi: 'Giữ nguyên các ghi chú đã sửa sau đó: {map}'
  },
  '할 일 {n}개를 새 회의로 옮겼습니다.': {
    en: 'Moved {n, plural, one {# task} other {# tasks}} to the new meeting.',
    ja: 'タスク{n}件を新しい会議に移しました。',
    'zh-Hans': '已将 {n} 个待办移到新会议。',
    vi: 'Đã chuyển {n} việc cần làm sang cuộc họp mới.'
  },
  '할 일 {n}개를 오늘 일지로 옮겼습니다.': {
    en: 'Moved {n, plural, one {# task} other {# tasks}} to today’s journal.',
    ja: 'タスク{n}件を今日の日誌に移しました。',
    'zh-Hans': '已将 {n} 个待办移到今日日志。',
    vi: 'Đã chuyển {n} việc cần làm sang nhật ký hôm nay.'
  },
  '{n}개는 본문이 바뀌어 옮기지 못했습니다.': {
    en: 'Couldn’t move {n, plural, one {# task} other {# tasks}} because the note changed.',
    ja: '{n}件は本文が変わったため、移せませんでした。',
    'zh-Hans': '有 {n} 个待办因正文已更改而无法移动。',
    vi: 'Không chuyển được {n} việc vì nội dung ghi chú đã thay đổi.'
  },
  '2026-04-08, 내일, 금요일': { en: '2026-04-08, tomorrow, Friday', ja: '2026-04-08、明日、金曜日', 'zh-Hans': '2026-04-08、明天、周五', vi: '2026-04-08, ngày mai, thứ sáu' },
  '날짜 입력': { en: 'Enter a date', ja: '日付を入力', 'zh-Hans': '输入日期', vi: 'Nhập ngày' },
  '2026-04-08이나 ‘내일’처럼 입력하세요.': {
    en: 'Enter a date such as “2026-04-08” or “tomorrow”.',
    ja: '「2026-04-08」や「明日」のように入力してください。',
    'zh-Hans': '请按“2026-04-08”或“明天”的格式输入。',
    vi: 'Hãy nhập như “2026-04-08” hoặc “ngày mai”.'
  },
  '기록을 불러오지 못했습니다@@하나': { en: 'Couldn’t load the note', ja: 'ノートを読み込めませんでした', 'zh-Hans': '无法加载笔记', vi: 'Không tải được ghi chú' },
  '기록을 찾을 수 없습니다': { en: 'Note not found', ja: 'ノートが見つかりません', 'zh-Hans': '找不到笔记', vi: 'Không tìm thấy ghi chú' },
  '영구 삭제되었거나 다른 데이터로 바뀌었습니다.': {
    en: 'It was deleted permanently, or the app is now using different data.',
    ja: '完全に削除されたか、別のデータに切り替わりました。',
    'zh-Hans': '已被永久删除，或已切换到其他数据。',
    vi: 'Ghi chú đã bị xóa vĩnh viễn hoặc ứng dụng đã chuyển sang dữ liệu khác.'
  },
  '이 기록을 영구 삭제할까요?': { en: 'Delete this note permanently?', ja: 'このノートを完全に削除しますか?', 'zh-Hans': '要永久删除这条笔记吗？', vi: 'Xóa vĩnh viễn ghi chú này?' },
  '첨부 파일과 버전 기록도 함께 지웁니다. 되돌릴 수 없습니다.': {
    en: 'Its attachments and version history are deleted too. This can’t be undone.',
    ja: '添付ファイルと版の履歴も一緒に削除します。元に戻せません。',
    'zh-Hans': '附件和版本历史也会一并删除，且无法撤销。',
    vi: 'Tệp đính kèm và lịch sử phiên bản cũng bị xóa. Không thể hoàn tác.'
  },
  '휴지통에 있는 기록입니다.': { en: 'This note is in Trash.', ja: 'ゴミ箱にあるノートです。', 'zh-Hans': '这条笔记在回收站中。', vi: 'Ghi chú này đang ở Thùng rác.' },
  '편집 잠그기': { en: 'Lock editing', ja: '編集をロック', 'zh-Hans': '锁定编辑', vi: 'Khóa chỉnh sửa' },
  '전체@@폭': { en: 'Full', ja: '画面いっぱい', 'zh-Hans': '占满屏幕', vi: 'Toàn chiều rộng' },
  '위치': { en: 'Location', ja: '場所', 'zh-Hans': '位置', vi: 'Vị trí' },
  '보관됨': { en: 'Archived', ja: 'アーカイブ済み', 'zh-Hans': '已归档', vi: 'Đã lưu trữ' },
  '눌러서 잠금 해제': { en: 'Click to unlock', ja: 'クリックしてロックを解除', 'zh-Hans': '点按解锁', vi: 'Bấm để mở khóa' },
  '잠김': { en: 'Locked', ja: 'ロック中', 'zh-Hans': '已锁定', vi: 'Đã khóa' },
  '즐겨찾기에 추가': { en: 'Add to favorites', ja: 'お気に入りに追加', 'zh-Hans': '添加到收藏', vi: 'Thêm vào yêu thích' },
  '기록 메뉴': { en: 'Note menu', ja: 'ノートのメニュー', 'zh-Hans': '笔记菜单', vi: 'Menu ghi chú' },
  '나란히 보기 닫기': { en: 'Close side-by-side view', ja: '並べて表示を閉じる', 'zh-Hans': '关闭并排显示', vi: 'Đóng chế độ xem cạnh nhau' },
  '저장하지 못함': { en: 'Not saved', ja: '保存できませんでした', 'zh-Hans': '未能保存', vi: 'Chưa lưu được' },
  '저장 중…': { en: 'Saving…', ja: '保存中…', 'zh-Hans': '正在保存…', vi: 'Đang lưu…' },
  '마지막 저장: {time}': { en: 'Last saved: {time}', ja: '最後の保存: {time}', 'zh-Hans': '上次保存：{time}', vi: 'Lưu lần cuối: {time}' },
  '방금 저장됨': { en: 'Saved just now', ja: 'たった今保存', 'zh-Hans': '刚刚保存', vi: 'Vừa lưu xong' },
  '{time} 저장됨': { en: 'Saved {time}', ja: '{time}に保存', 'zh-Hans': '{time}保存', vi: 'Đã lưu {time}' },
  '목표 {goal}단어 중 {n}단어': { en: '{n} of {goal} words', ja: '目標{goal}語のうち{n}語', 'zh-Hans': '目标 {goal} 词，已写 {n} 词', vi: '{n} trên {goal} từ' },
  '글자 수 {n}자': { en: '{n, plural, one {# character} other {# characters}}', ja: '{n}文字', 'zh-Hans': '{n} 个字符', vi: '{n} ký tự' },
  '{n} / {goal}단어': { en: '{n} / {goal} words', ja: '{n} / {goal}語', 'zh-Hans': '{n} / {goal} 词', vi: '{n} / {goal} từ' },
  '글자@@수': { en: 'Characters', ja: '文字数', 'zh-Hans': '字符', vi: 'Ký tự' },
  '목표 단어 수': { en: 'Word goal', ja: '目標の単語数', 'zh-Hans': '目标词数', vi: 'Số từ mục tiêu' },
  '목표 저장': { en: 'Save goal', ja: '目標を保存', 'zh-Hans': '保存目标', vi: 'Lưu mục tiêu' },
  '목표 없애기': { en: 'Remove goal', ja: '目標を削除', 'zh-Hans': '移除目标', vi: 'Bỏ mục tiêu' },
  '아이콘 바꾸기': { en: 'Change icon', ja: 'アイコンを変更', 'zh-Hans': '更改图标', vi: 'Đổi biểu tượng' },
  '아이콘 추가': { en: 'Add icon', ja: 'アイコンを追加', 'zh-Hans': '添加图标', vi: 'Thêm biểu tượng' },
  '커버 추가': { en: 'Add cover', ja: 'カバーを追加', 'zh-Hans': '添加封面', vi: 'Thêm ảnh bìa' },
  '커버 이미지를 찾을 수 없습니다': { en: 'Couldn’t find the cover image', ja: 'カバー画像が見つかりません', 'zh-Hans': '找不到封面图片', vi: 'Không tìm thấy ảnh bìa' },
  '커버 바꾸기': { en: 'Change cover', ja: 'カバーを変更', 'zh-Hans': '更改封面', vi: 'Đổi ảnh bìa' },
  '제거': { en: 'Remove', ja: '削除', 'zh-Hans': '移除', vi: 'Gỡ bỏ' },
  '커버 이미지 선택': { en: 'Choose a cover image', ja: 'カバー画像を選択', 'zh-Hans': '选择封面图片', vi: 'Chọn ảnh bìa' },
  '{color} 커버': { en: '{color} cover', ja: '{color}のカバー', 'zh-Hans': '{color}封面', vi: 'Bìa {color}' },
  '첨부한 이미지': { en: 'Attached images', ja: '添付した画像', 'zh-Hans': '已附加的图片', vi: 'Ảnh đã đính kèm' },
  '이미지 파일 선택': { en: 'Choose image file', ja: '画像ファイルを選択', 'zh-Hans': '选择图片文件', vi: 'Chọn tệp ảnh' },
  '하위 기록': { en: 'Notes inside', ja: '下位ノート', 'zh-Hans': '子笔记', vi: 'Ghi chú con' },
  '하위 기록 추가': { en: 'Add a note inside', ja: '下位ノートを追加', 'zh-Hans': '添加子笔记', vi: 'Thêm ghi chú con' },
  '금방 끝납니다. 끝나면 이어서 쓸 수 있습니다.': {
    en: 'This won’t take long. You can keep writing when it’s done.',
    ja: 'すぐに終わります。終わったら続きを書けます。',
    'zh-Hans': '很快就好。完成后即可继续编写。',
    vi: 'Sẽ xong ngay. Xong rồi bạn có thể viết tiếp.'
  },
  '표정': { en: 'Smileys', ja: '表情', 'zh-Hans': '表情', vi: 'Biểu cảm' },
  '사람': { en: 'People', ja: '人', 'zh-Hans': '人物', vi: 'Con người' },
  '동물·자연': { en: 'Animals and nature', ja: '動物と自然', 'zh-Hans': '动物与自然', vi: 'Động vật và thiên nhiên' },
  '음식': { en: 'Food', ja: '食べ物', 'zh-Hans': '食物', vi: 'Đồ ăn' },
  '여행·장소': { en: 'Travel and places', ja: '旅行と場所', 'zh-Hans': '旅行与地点', vi: 'Du lịch và địa điểm' },
  '활동': { en: 'Activities', ja: 'アクティビティ', 'zh-Hans': '活动', vi: 'Hoạt động' },
  '사물': { en: 'Objects', ja: 'もの', 'zh-Hans': '物品', vi: 'Đồ vật' },
  '기호': { en: 'Symbols', ja: '記号', 'zh-Hans': '符号', vi: 'Ký hiệu' },
  '깃발': { en: 'Flags', ja: '旗', 'zh-Hans': '旗帜', vi: 'Cờ' },
  '이모지 검색 (예: 회의, ㅎㅇ)': { en: 'Search emoji (example: calendar)', ja: '絵文字を検索 (例: カレンダー)', 'zh-Hans': '搜索表情符号（例如：日历）', vi: 'Tìm emoji (ví dụ: lịch)' },
  '이모지 검색': { en: 'Search emoji', ja: '絵文字を検索', 'zh-Hans': '搜索表情符号', vi: 'Tìm emoji' },
  '불러오지 못했습니다. 다시 시도': { en: 'Couldn’t load. Try again', ja: '読み込めませんでした。再試行', 'zh-Hans': '无法加载。重试', vi: 'Không tải được. Thử lại' },
  '‘{q}’에 맞는 이모지가 없습니다.': { en: 'No emoji match “{q}”.', ja: '「{q}」に一致する絵文字がありません。', 'zh-Hans': '没有与“{q}”匹配的表情符号。', vi: 'Không có emoji nào khớp với “{q}”.' },
  '최근 사용': { en: 'Recently used', ja: '最近使用', 'zh-Hans': '最近使用', vi: 'Dùng gần đây' },
  '자주 쓰는 아이콘': { en: 'Common icons', ja: 'よく使うアイコン', 'zh-Hans': '常用图标', vi: 'Biểu tượng hay dùng' },
  '첫 기록을 시작하세요': { en: 'Start your first note', ja: '最初のノートを書きましょう', 'zh-Hans': '开始写第一条笔记', vi: 'Bắt đầu ghi chú đầu tiên' },
  '모든 기록은 이 컴퓨터에만 저장됩니다.': { en: 'All your notes are saved only on this computer.', ja: 'すべてのノートは、このパソコンにだけ保存されます。', 'zh-Hans': '所有笔记都只保存在这台电脑上。', vi: 'Mọi ghi chú chỉ được lưu trên máy tính này.' },
  '날짜별로 업무 일지를 남깁니다. {formatShortcut}': {
    en: 'Keep a work journal for each day. {formatShortcut}',
    ja: '日付ごとに業務日誌を残します。{formatShortcut}',
    'zh-Hans': '按日期写工作日志。{formatShortcut}',
    vi: 'Viết nhật ký công việc theo từng ngày. {formatShortcut}'
  },
  '회의 기록 쓰기': { en: 'Write a meeting note', ja: '会議のノートを書く', 'zh-Hans': '写会议笔记', vi: 'Viết ghi chú cuộc họp' },
  '논의, 정한 것, 할 일을 적으면 화면마다 모입니다.': {
    en: 'Write the discussion, decisions and tasks, and each appears on its own page.',
    ja: '議論、決定事項、タスクを書くと、それぞれの画面に集まります。',
    'zh-Hans': '写下讨论、决定事项和待办，就会汇总到各自的页面。',
    vi: 'Viết phần thảo luận, quyết định và việc cần làm, mỗi loại sẽ được gom về trang riêng.'
  },
  '프로젝트 만들기': { en: 'Create project', ja: 'プロジェクトを作成', 'zh-Hans': '创建项目', vi: 'Tạo dự án' },
  '업무별로 기록을 묶습니다. 3단계까지 나눌 수 있습니다.': {
    en: 'Group notes by area of work, up to 3 levels deep.',
    ja: '業務ごとにノートをまとめます。3段階まで分けられます。',
    'zh-Hans': '按工作内容归类笔记，最多可分三级。',
    vi: 'Gom ghi chú theo từng mảng công việc, tối đa 3 cấp.'
  },
  '쓰던 데이터가 있으면 가져오기': { en: 'Import data you already have', ja: '使っていたデータをインポート', 'zh-Hans': '导入已有的数据', vi: 'Nhập dữ liệu có sẵn' },
  '화면을 표시하지 못했습니다': { en: 'Couldn’t show this page', ja: '画面を表示できませんでした', 'zh-Hans': '无法显示页面', vi: 'Không hiện được trang này' },
  '기록은 그대로 있습니다. 다시 시도하거나 다른 화면으로 이동하세요.': {
    en: 'Your notes are safe. Try again or go to another page.',
    ja: 'ノートはそのまま残っています。もう一度試すか、別の画面に移動してください。',
    'zh-Hans': '笔记没有受到影响。请重试或前往其他页面。',
    vi: 'Ghi chú vẫn còn nguyên. Hãy thử lại hoặc chuyển sang trang khác.'
  },
  '오늘 화면으로': { en: 'Go to Today page', ja: '今日の画面へ', 'zh-Hans': '前往今日页面', vi: 'Về trang Hôm nay' },
  '‘{title}’ 기록이 잠겨 있습니다. 잠금을 해제해야 합칠 수 있습니다.': {
    en: '“{title}” is locked. Unlock it to merge.',
    ja: 'ノート「{title}」はロックされています。結合するにはロックを解除してください。',
    'zh-Hans': '笔记“{title}”已锁定。解锁后才能合并。',
    vi: 'Ghi chú “{title}” đang bị khóa. Hãy mở khóa để gộp.'
  },
  '태그, 첨부, 알림, 하위 기록도 맨 위 기록으로 모읍니다. 나머지 기록은 휴지통으로 갑니다.': {
    en: 'Tags, attachments, reminders and notes inside also move to the top note. The other notes go to Trash.',
    ja: 'タグ、添付ファイル、リマインダー、下位ノートも一番上のノートにまとめます。残りのノートはゴミ箱に移動します。',
    'zh-Hans': '标签、附件、提醒和子笔记也会汇总到最上面的笔记。其余笔记将移到回收站。',
    vi: 'Thẻ, tệp đính kèm, lời nhắc và ghi chú con cũng được gom vào ghi chú trên cùng. Các ghi chú còn lại sẽ vào Thùng rác.'
  },
  '합치는 중…': { en: 'Merging…', ja: '結合中…', 'zh-Hans': '正在合并…', vi: 'Đang gộp…' },
  '맨 위 기록의 끝에 나머지 기록을 차례로 붙입니다.': {
    en: 'The other notes are added to the end of the top note, in order.',
    ja: '一番上のノートの末尾に、残りのノートを順番につなげます。',
    'zh-Hans': '其余笔记会按顺序接在最上面的笔记末尾。',
    vi: 'Các ghi chú còn lại được nối lần lượt vào cuối ghi chú trên cùng.'
  },
  '합칠 차례': { en: 'Merge order', ja: '結合する順番', 'zh-Hans': '合并顺序', vi: 'Thứ tự gộp' },
  '남길 기록': { en: 'Note to keep', ja: '残すノート', 'zh-Hans': '保留的笔记', vi: 'Ghi chú giữ lại' },
  '위로: {title}': { en: 'Move up: {title}', ja: '上へ: {title}', 'zh-Hans': '上移：{title}', vi: 'Lên trên: {title}' },
  '아래로: {title}': { en: 'Move down: {title}', ja: '下へ: {title}', 'zh-Hans': '下移：{title}', vi: 'Xuống dưới: {title}' },
  '빼기: {title}': { en: 'Remove: {title}', ja: '外す: {title}', 'zh-Hans': '移除：{title}', vi: 'Gỡ bỏ: {title}' },
  '합칠 기록 찾기': { en: 'Find a note to merge', ja: '結合するノートを検索', 'zh-Hans': '查找要合并的笔记', vi: 'Tìm ghi chú để gộp' },
  '찾은 기록': { en: 'Found notes', ja: '見つかったノート', 'zh-Hans': '找到的笔记', vi: 'Ghi chú tìm thấy' },
  '되돌렸습니다. 그 뒤에 고친 기록의 링크는 그대로 두었습니다: {map}': {
    en: 'The merge was undone. Links in notes edited since then were left as they are: {map}',
    ja: '元に戻しました。その後に編集したノートのリンクはそのままにしました: {map}',
    'zh-Hans': '已撤销合并。此后修改过的笔记中的链接保持不变：{map}',
    vi: 'Đã hoàn tác. Giữ nguyên liên kết trong các ghi chú đã sửa sau đó: {map}'
  },
  '합치기 전으로 되돌렸습니다.': { en: 'The merge was undone.', ja: '結合前の状態に戻しました。', 'zh-Hans': '已恢复到合并前的状态。', vi: 'Đã quay về trạng thái trước khi gộp.' },
  '기록 {n}개를 ‘{title}’에 합쳤습니다.': {
    en: 'Merged {n, plural, one {# note} other {# notes}} into “{title}”.',
    ja: 'ノート{n}件を「{title}」に結合しました。',
    'zh-Hans': '已将 {n} 条笔记合并到“{title}”。',
    vi: 'Đã gộp {n} ghi chú vào “{title}”.'
  },
  ' 다른 기록 {n}개의 링크도 고쳤습니다.': {
    en: ' Links in {n, plural, one {# other note} other {# other notes}} were updated too.',
    ja: '別のノート{n}件のリンクも更新しました。',
    'zh-Hans': '其他 {n} 条笔记中的链接也已更新。',
    vi: ' Liên kết trong {n} ghi chú khác cũng đã được cập nhật.'
  },
  '띄어쓰기가 다른 기록': { en: 'Notes with different spacing', ja: 'スペースの入れ方が違うノート', 'zh-Hans': '空格不同的笔记', vi: 'Ghi chú có dấu cách khác' },
  '본문까지 검색': { en: 'Search note contents too', ja: '本文も検索', 'zh-Hans': '同时搜索正文', vi: 'Tìm cả trong nội dung' },
  '명령 실행': { en: 'Run a command', ja: 'コマンドを実行', 'zh-Hans': '运行命令', vi: 'Chạy lệnh' },
  '옆에 열 기록 찾기': { en: 'Find a note to open side by side', ja: '横に開くノートを検索', 'zh-Hans': '查找要并排打开的笔记', vi: 'Tìm ghi chú để mở cạnh nhau' },
  '기록, 본문, 프로젝트, 태그 찾기': { en: 'Find notes, text, projects and tags', ja: 'ノート、本文、プロジェクト、タグを検索', 'zh-Hans': '查找笔记、正文、项目、标签', vi: 'Tìm ghi chú, nội dung, dự án, thẻ' },
  '결과': { en: 'Results', ja: '結果', 'zh-Hans': '结果', vi: 'Kết quả' },
  '맨 위에 고정': { en: 'Pin to top', ja: '一番上にピン留め', 'zh-Hans': '置顶', vi: 'Ghim lên đầu' },
  '<kbd>↑↓</kbd> 이동': { en: '<kbd>↑↓</kbd> Move', ja: '<kbd>↑↓</kbd> 移動', 'zh-Hans': '<kbd>↑↓</kbd> 移动', vi: '<kbd>↑↓</kbd> Di chuyển' },
  '<kbd>Enter</kbd> 열기': { en: '<kbd>Enter</kbd> Open', ja: '<kbd>Enter</kbd> 開く', 'zh-Hans': '<kbd>Enter</kbd> 打开', vi: '<kbd>Enter</kbd> Mở' },
  '새 탭': { en: 'New tab', ja: '新しいタブ', 'zh-Hans': '新标签页', vi: 'Tab mới' },
  '<kbd>></kbd> 명령': { en: '<kbd>></kbd> Commands', ja: '<kbd>></kbd> コマンド', 'zh-Hans': '<kbd>></kbd> 命令', vi: '<kbd>></kbd> Lệnh' },
  '‘{title}’ 새 기록 만들기': { en: 'Create new note “{title}”', ja: '新しいノート「{title}」を作成', 'zh-Hans': '新建笔记“{title}”', vi: 'Tạo ghi chú mới “{title}”' },
  '화면': { en: 'Pages', ja: '画面', 'zh-Hans': '页面', vi: 'Trang' },
  '{entryCount}개': { en: '{entryCount, plural, one {# note} other {# notes}}', ja: '{entryCount}件', 'zh-Hans': '{entryCount} 条', vi: '{entryCount} ghi chú' },
  '새로 만들기': { en: 'Create new', ja: '新規作成', 'zh-Hans': '新建', vi: 'Tạo mới' },
  '다른 방법': { en: 'Other ways', ja: 'その他の方法', 'zh-Hans': '其他方式', vi: 'Cách khác' },
  '모든 결과 보기': { en: 'Show all results', ja: 'すべての結果を表示', 'zh-Hans': '显示所有结果', vi: 'Xem mọi kết quả' },
  '기록 목록을 불러오지 못했습니다. 창을 닫고 다시 열어 보세요.': {
    en: 'Couldn’t load the list of notes. Close this window and open it again.',
    ja: 'ノートの一覧を読み込めませんでした。ウィンドウを閉じて、もう一度開いてください。',
    'zh-Hans': '无法加载笔记列表。请关闭窗口后重新打开。',
    vi: 'Không tải được danh sách ghi chú. Hãy đóng cửa sổ rồi mở lại.'
  },
  '‘{q}’에 맞는 기록이 없습니다.': { en: 'No notes match “{q}”.', ja: '「{q}」に一致するノートがありません。', 'zh-Hans': '没有与“{q}”匹配的笔记。', vi: 'Không có ghi chú nào khớp với “{q}”.' },
  '아직 기록이 없습니다.': { en: 'No notes yet.', ja: 'まだノートがありません。', 'zh-Hans': '还没有笔记。', vi: 'Chưa có ghi chú nào.' },
  '시스템 설정 따르기': { en: 'Follow system settings', ja: 'システム設定に従う', 'zh-Hans': '跟随系统设置', vi: 'Theo cài đặt hệ thống' },
  '테마: {label}': { en: 'Theme: {label}', ja: 'テーマ: {label}', 'zh-Hans': '主题：{label}', vi: 'Chủ đề: {label}' },
  '‘{q}’에 맞는 명령이 없습니다.': { en: 'No commands match “{q}”.', ja: '「{q}」に一致するコマンドがありません。', 'zh-Hans': '没有与“{q}”匹配的命令。', vi: 'Không có lệnh nào khớp với “{q}”.' },
  '<kbd>Enter</kbd> 실행': { en: '<kbd>Enter</kbd> Run', ja: '<kbd>Enter</kbd> 実行', 'zh-Hans': '<kbd>Enter</kbd> 运行', vi: '<kbd>Enter</kbd> Chạy' },
  '전체 기간': { en: 'All time', ja: '全期間', 'zh-Hans': '全部时间', vi: 'Mọi thời gian' },
  '최근 7일': { en: 'Last 7 days', ja: '直近7日間', 'zh-Hans': '最近 7 天', vi: '7 ngày gần đây' },
  '최근 30일': { en: 'Last 30 days', ja: '直近30日間', 'zh-Hans': '最近 30 天', vi: '30 ngày gần đây' },
  '올해': { en: 'This year', ja: '今年', 'zh-Hans': '今年', vi: 'Năm nay' },
  '프로젝트:"이름"': { en: 'project:"name"', ja: 'project:"名前"', 'zh-Hans': 'project:"名称"', vi: 'project:"tên"' },
  '태그:업무': { en: 'tag:work', ja: 'tag:仕事', 'zh-Hans': 'tag:工作', vi: 'tag:"công việc"' },
  '태그와 하위 태그': { en: 'Tag and the tags under it', ja: 'タグとその下位タグ', 'zh-Hans': '标签及其子标签', vi: 'Thẻ và thẻ con' },
  '부터:2026-01-01': { en: 'after:2026-01-01', ja: 'after:2026-01-01', 'zh-Hans': 'after:2026-01-01', vi: 'after:2026-01-01' },
  '이 날짜부터': { en: 'From this date', ja: 'この日付から', 'zh-Hans': '从此日期起', vi: 'Từ ngày này' },
  '까지:2026-12-31': { en: 'before:2026-12-31', ja: 'before:2026-12-31', 'zh-Hans': 'before:2026-12-31', vi: 'before:2026-12-31' },
  '이 날짜까지': { en: 'Up to this date', ja: 'この日付まで', 'zh-Hans': '到此日期为止', vi: 'Đến ngày này' },
  '제목:회의': { en: 'title:meeting', ja: 'title:会議', 'zh-Hans': 'title:会议', vi: 'title:họp' },
  '제목에서만': { en: 'Titles only', ja: 'タイトルのみ', 'zh-Hans': '仅标题', vi: 'Chỉ trong tiêu đề' },
  '상태:완료': { en: 'status:done', ja: 'status:done', 'zh-Hans': 'status:done', vi: 'status:done' },
  '진행·대기·완료·보류': { en: 'Status: active, waiting, done, hold', ja: '状態: active、waiting、done、hold', 'zh-Hans': '状态：active、waiting、done、hold', vi: 'Trạng thái: active, waiting, done, hold' },
  '표시:즐겨찾기': { en: 'is:favorite', ja: 'is:favorite', 'zh-Hans': 'is:favorite', vi: 'is:favorite' },
  '포함:첨부': { en: 'has:attachment', ja: 'has:attachment', 'zh-Hans': 'has:attachment', vi: 'has:attachment' },
  '첨부가 있는 기록': { en: 'Notes with attachments', ja: '添付ファイルのあるノート', 'zh-Hans': '带附件的笔记', vi: 'Ghi chú có tệp đính kèm' },
  '"정확한 문구"': { en: '"exact phrase"', ja: '"正確な語句"', 'zh-Hans': '"准确词句"', vi: '"cụm từ chính xác"' },
  '띄어쓰기까지 그대로': { en: 'Exactly as typed, spaces included', ja: 'スペースまで含めて完全に一致', 'zh-Hans': '连空格也完全一致', vi: 'Khớp đúng cả dấu cách' },
  '-단어': { en: '-word', ja: '-単語', 'zh-Hans': '-词语', vi: '-từ' },
  '이 말이 있으면 빼기': { en: 'Leave out notes with this word', ja: 'この言葉を含むノートを除外', 'zh-Hans': '排除包含此词的笔记', vi: 'Loại ghi chú có từ này' },
  '최근 검색': { en: 'Recent searches', ja: '最近の検索', 'zh-Hans': '最近的搜索', vi: 'Tìm kiếm gần đây' },
  '검색 기록을 지웠습니다.': { en: 'Search history cleared.', ja: '検索履歴を消去しました。', 'zh-Hans': '已清除搜索历史。', vi: 'Đã xóa lịch sử tìm kiếm.' },
  '검색 조건': { en: 'Search filters', ja: '検索条件', 'zh-Hans': '搜索条件', vi: 'Điều kiện tìm kiếm' },
  '모든 태그': { en: 'All tags', ja: 'すべてのタグ', 'zh-Hans': '所有标签', vi: 'Mọi thẻ' },
  '모든 상태': { en: 'All statuses', ja: 'すべての状態', 'zh-Hans': '所有状态', vi: 'Mọi trạng thái' },
  '보관 포함': { en: 'Include archived', ja: 'アーカイブを含む', 'zh-Hans': '包含已归档', vi: 'Gồm cả đã lưu trữ' },
  '스마트 폴더로 저장': { en: 'Save as smart folder', ja: 'スマートフォルダーとして保存', 'zh-Hans': '保存为智能文件夹', vi: 'Lưu thành thư mục thông minh' },
  '검색하지 못했습니다.': { en: 'Couldn’t search.', ja: '検索できませんでした。', 'zh-Hans': '无法搜索。', vi: 'Không tìm kiếm được.' },
  '맞는 기록이 없습니다. 낱말을 줄이거나 조건을 풀어 보세요.': {
    en: 'No notes match. Try fewer words or remove some filters.',
    ja: '一致するノートがありません。言葉を減らすか、条件を外してみてください。',
    'zh-Hans': '没有匹配的笔记。请减少词语或放宽条件。',
    vi: 'Không có ghi chú phù hợp. Hãy thử bớt từ hoặc bỏ bớt điều kiện.'
  },
  '검색 연산자': { en: 'Search operators', ja: '検索演算子', 'zh-Hans': '搜索运算符', vi: 'Toán tử tìm kiếm' },
  '조건을 직접 입력할 수도 있습니다': { en: 'You can also type filters yourself', ja: '条件を直接入力することもできます', 'zh-Hans': '也可以直接输入条件', vi: 'Bạn cũng có thể tự gõ điều kiện' },
  '검색 기록 지우기': { en: 'Clear search history', ja: '検索履歴を消去', 'zh-Hans': '清除搜索历史', vi: 'Xóa lịch sử tìm kiếm' },
  '낱말을 여러 개 쓰면 모두 들어 있는 기록을 찾습니다': {
    en: 'Type several words to find notes that contain all of them',
    ja: '言葉を複数入力すると、すべてを含むノートを検索します',
    'zh-Hans': '输入多个词语时，会查找包含全部词语的笔记',
    vi: 'Gõ nhiều từ để tìm ghi chú có đủ các từ đó'
  },
  '다중 선택': { en: 'Multi-select', ja: '複数選択', 'zh-Hans': '多选', vi: 'Chọn nhiều' },
  '날짜: {entryDate}': { en: 'Date: {entryDate}', ja: '日付: {entryDate}', 'zh-Hans': '日期：{entryDate}', vi: 'Ngày: {entryDate}' },
  '시간: {time}': { en: 'Time: {time}', ja: '時刻: {time}', 'zh-Hans': '时间：{time}', vi: 'Thời gian: {time}' },
  '시간을 정하면 시간표에 보입니다': { en: 'Set a time to show it in the timetable', ja: '時刻を設定するとタイムテーブルに表示されます', 'zh-Hans': '设定时间后会显示在时间表中', vi: 'Đặt thời gian để hiện trong thời gian biểu' },
  '상태: {STATUS_LABEL}': { en: 'Status: {STATUS_LABEL}', ja: '状態: {STATUS_LABEL}', 'zh-Hans': '状态：{STATUS_LABEL}', vi: 'Trạng thái: {STATUS_LABEL}' },
  '우선순위: {PRIORITY_LABEL}': { en: 'Priority: {PRIORITY_LABEL}', ja: '優先度: {PRIORITY_LABEL}', 'zh-Hans': '优先级：{PRIORITY_LABEL}', vi: 'Mức ưu tiên: {PRIORITY_LABEL}' },
  '{name} 속성 메뉴': { en: '{name} property menu', ja: 'プロパティ「{name}」のメニュー', 'zh-Hans': '属性“{name}”的菜单', vi: 'Menu thuộc tính {name}' },
  '{TYPE_LABEL} 속성 추가': { en: 'Add property: {TYPE_LABEL}', ja: 'プロパティを追加: {TYPE_LABEL}', 'zh-Hans': '添加属性：{TYPE_LABEL}', vi: 'Thêm thuộc tính: {TYPE_LABEL}' },
  '선택지 추가': { en: 'Add option', ja: '選択肢を追加', 'zh-Hans': '添加选项', vi: 'Thêm lựa chọn' },
  '‘{name}’ 프로젝트에서만 사용': { en: 'Use only in the project “{name}”', ja: 'プロジェクト「{name}」でのみ使用', 'zh-Hans': '仅在项目“{name}”中使用', vi: 'Chỉ dùng trong dự án “{name}”' },
  '숫자만 입력할 수 있습니다': { en: 'Only numbers can be entered', ja: '数字のみ入力できます', 'zh-Hans': '只能输入数字', vi: 'Chỉ nhập được số' },
  '{name} 링크 열기': { en: 'Open {name} link', ja: '{name}のリンクを開く', 'zh-Hans': '打开{name}链接', vi: 'Mở liên kết {name}' },
  '선택지 이름 바꾸기': { en: 'Rename option', ja: '選択肢の名前を変更', 'zh-Hans': '重命名选项', vi: 'Đổi tên lựa chọn' },
  '선택지 찾기': { en: 'Find an option', ja: '選択肢を検索', 'zh-Hans': '查找选项', vi: 'Tìm lựa chọn' },
  '{label} 이름 바꾸기': { en: 'Rename {label}', ja: '{label}の名前を変更', 'zh-Hans': '重命名{label}', vi: 'Đổi tên {label}' },
  '이름을 입력해 선택지를 만드세요.': { en: 'Enter a name to create an option.', ja: '名前を入力して選択肢を作成してください。', 'zh-Hans': '请输入名称以创建选项。', vi: 'Hãy nhập tên để tạo lựa chọn.' },
  '앱이 꺼져 끝내지 못한 바꾸기를 처음으로 되돌렸습니다.': {
    en: 'The app closed before a replacement finished, so the notes were put back as they were.',
    ja: 'アプリが終了して途中で止まった置換を、元の状態に戻しました。',
    'zh-Hans': '应用在替换完成前关闭，已恢复到替换前的状态。',
    vi: 'Ứng dụng đã tắt khi chưa thay xong, nên các ghi chú được đưa về như ban đầu.'
  },
  ' 그 뒤에 고친 기록은 바뀐 채로 두었습니다: {names}': {
    en: ' Notes edited since then keep the replaced text: {names}',
    ja: 'その後に編集したノートは、置換された状態のままにしました: {names}',
    'zh-Hans': '此后修改过的笔记保留替换后的内容：{names}',
    vi: ' Các ghi chú đã sửa sau đó vẫn giữ nội dung đã thay: {names}'
  },
  '바꾸는 중입니다. 끝나기 전에 앱을 끄면 바꾸기 전으로 되돌립니다.': {
    en: 'Replacing. If you quit the app before it finishes, the notes go back to how they were.',
    ja: '置換しています。終わる前にアプリを終了すると、置換前の状態に戻します。',
    'zh-Hans': '正在替换。如果在完成前退出应用，将恢复到替换前的状态。',
    vi: 'Đang thay thế. Nếu thoát ứng dụng trước khi xong, các ghi chú sẽ quay về như trước.'
  },
  '잠근 기록 {locked}개와 휴지통의 기록 {trashed}개는 뺍니다. ': {
    en: '{locked, plural, one {# locked note} other {# locked notes}} and {trashed, plural, one {# note} other {# notes}} in Trash are skipped. ',
    ja: 'ロックしたノート{locked}件とゴミ箱のノート{trashed}件は除きます。',
    'zh-Hans': '不包括 {locked} 条锁定的笔记和回收站中的 {trashed} 条笔记。',
    vi: 'Bỏ qua {locked} ghi chú đã khóa và {trashed} ghi chú trong Thùng rác. '
  },
  '잠근 기록 {locked}개는 뺍니다. ': {
    en: '{locked, plural, one {# locked note is} other {# locked notes are}} skipped. ',
    ja: 'ロックしたノート{locked}件は除きます。',
    'zh-Hans': '不包括 {locked} 条锁定的笔记。',
    vi: 'Bỏ qua {locked} ghi chú đã khóa. '
  },
  '휴지통의 기록 {trashed}개는 뺍니다. ': {
    en: '{trashed, plural, one {# note in Trash is} other {# notes in Trash are}} skipped. ',
    ja: 'ゴミ箱のノート{trashed}件は除きます。',
    'zh-Hans': '不包括回收站中的 {trashed} 条笔记。',
    vi: 'Bỏ qua {trashed} ghi chú trong Thùng rác. '
  },
  '주소와 기록 링크 {kept}곳은 빼고, 링크는 새 제목에 맞춰 고칩니다. ': {
    en: '{kept, plural, one {# match in addresses and note links is} other {# matches in addresses and note links are}} skipped. Links are updated to match the new titles. ',
    ja: 'アドレスとノートのリンク{kept}か所は除き、リンクは新しいタイトルに合わせて更新します。',
    'zh-Hans': '不包括网址和笔记链接中的 {kept} 处，链接会按新标题更新。',
    vi: 'Bỏ qua {kept} chỗ trong địa chỉ và liên kết ghi chú. Liên kết được cập nhật theo tiêu đề mới. '
  },
  '주소와 기록 링크 {kept}곳은 그대로 둡니다. ': {
    en: '{kept, plural, one {# match in addresses and note links stays as it is} other {# matches in addresses and note links stay as they are}}. ',
    ja: 'アドレスとノートのリンク{kept}か所はそのままにします。',
    'zh-Hans': '网址和笔记链接中的 {kept} 处保持不变。',
    vi: 'Giữ nguyên {kept} chỗ trong địa chỉ và liên kết ghi chú. '
  },
  '바꿀 곳이 많아 시간이 조금 걸립니다. ': {
    en: 'There’s a lot to replace, so this takes a little while. ',
    ja: '置換する場所が多いため、少し時間がかかります。',
    'zh-Hans': '需要替换的位置较多，会花一点时间。',
    vi: 'Có nhiều chỗ cần thay nên sẽ mất một chút thời gian. '
  },
  '제목이 비게 되는 기록 {blank}개는 제목을 그대로 둡니다.': {
    en: '{blank, plural, one {# note keeps its title because it} other {# notes keep their titles because they}} would become empty.',
    ja: 'タイトルが空になるノート{blank}件は、タイトルをそのままにします。',
    'zh-Hans': '有 {blank} 条笔记的标题会变为空，因此保留原标题。',
    vi: 'Giữ nguyên tiêu đề của {blank} ghi chú vì nếu thay thì tiêu đề sẽ trống.'
  },
  '바꾸는 중…': { en: 'Replacing…', ja: '置換中…', 'zh-Hans': '正在替换…', vi: 'Đang thay…' },
  '{places}곳 바꾸기': { en: 'Replace {places, plural, one {# match} other {# matches}}', ja: '{places}か所を置換', 'zh-Hans': '替换 {places} 处', vi: 'Thay {places} chỗ' },
  '{places}곳 지우기': { en: 'Delete {places, plural, one {# match} other {# matches}}', ja: '{places}か所を削除', 'zh-Hans': '删除 {places} 处', vi: 'Xóa {places} chỗ' },
  '제목도 바꾸기': { en: 'Replace in titles too', ja: 'タイトルも置換', 'zh-Hans': '同时替换标题', vi: 'Thay cả trong tiêu đề' },
  '범위': { en: 'Scope', ja: '範囲', 'zh-Hans': '范围', vi: 'Phạm vi' },
  '바꿀 말이 비어 있습니다. 찾은 글자를 지웁니다.': {
    en: '“Replace with” is empty. The text that’s found will be deleted.',
    ja: '「置換後の文字列」が空です。見つかった文字列を削除します。',
    'zh-Hans': '“替换为”为空。找到的文字将被删除。',
    vi: '“Thay bằng” đang trống. Phần chữ tìm thấy sẽ bị xóa.'
  },
  '바뀔 곳': { en: 'Matches to replace', ja: '置換される場所', 'zh-Hans': '将被替换的位置', vi: 'Những chỗ sẽ thay' },
  '찾을 말을 입력하면 바뀔 곳을 먼저 보여 줍니다.': {
    en: 'Enter what to find to see the matches first.',
    ja: '検索する文字列を入力すると、置換される場所を先に表示します。',
    'zh-Hans': '输入查找内容后，会先显示将被替换的位置。',
    vi: 'Nhập từ cần tìm để xem trước những chỗ sẽ thay.'
  },
  '찾지 못했습니다. {message}': { en: 'Couldn’t search. {message}', ja: '検索できませんでした。{message}', 'zh-Hans': '无法查找。{message}', vi: 'Không tìm được. {message}' },
  '찾을 말과 바꿀 말이 같습니다.': { en: 'The text to find and its replacement are the same.', ja: '検索する文字列と置換後の文字列が同じです。', 'zh-Hans': '查找内容与替换内容相同。', vi: 'Từ cần tìm và từ thay thế giống nhau.' },
  '바꿀 수 있는 곳이 없습니다. 아래에 적은 곳에만 있습니다.': {
    en: 'Nothing can be replaced. The only matches are the ones described below.',
    ja: '置換できる場所がありません。下に示した場所にしかありません。',
    'zh-Hans': '没有可以替换的位置。匹配内容只在下方说明的位置。',
    vi: 'Không có chỗ nào thay được. Chỉ tìm thấy ở những chỗ nêu bên dưới.'
  },
  '잠근 기록 {locked}개와 휴지통의 기록 {trashed}개에만 있어 바꾸지 않습니다.': {
    en: 'Nothing is replaced. The only matches are in {locked, plural, one {# locked note} other {# locked notes}} and {trashed, plural, one {# note} other {# notes}} in Trash.',
    ja: 'ロックしたノート{locked}件とゴミ箱のノート{trashed}件にしかないため、置換しません。',
    'zh-Hans': '匹配内容只在 {locked} 条锁定的笔记和回收站中的 {trashed} 条笔记里，因此不会替换。',
    vi: 'Không thay gì vì chỉ tìm thấy trong {locked} ghi chú đã khóa và {trashed} ghi chú trong Thùng rác.'
  },
  '잠근 기록 {locked}개에만 있어 바꾸지 않습니다.': {
    en: 'Nothing is replaced. The only matches are in {locked, plural, one {# locked note} other {# locked notes}}.',
    ja: 'ロックしたノート{locked}件にしかないため、置換しません。',
    'zh-Hans': '匹配内容只在 {locked} 条锁定的笔记里，因此不会替换。',
    vi: 'Không thay gì vì chỉ tìm thấy trong {locked} ghi chú đã khóa.'
  },
  '휴지통의 기록 {trashed}개에만 있어 바꾸지 않습니다.': {
    en: 'Nothing is replaced. The only matches are in {trashed, plural, one {# note} other {# notes}} in Trash.',
    ja: 'ゴミ箱のノート{trashed}件にしかないため、置換しません。',
    'zh-Hans': '匹配内容只在回收站中的 {trashed} 条笔记里，因此不会替换。',
    vi: 'Không thay gì vì chỉ tìm thấy trong {trashed} ghi chú ở Thùng rác.'
  },
  '‘{find}’이(가) 든 기록이 없습니다.': { en: 'No notes contain “{find}”.', ja: '「{find}」を含むノートがありません。', 'zh-Hans': '没有包含“{find}”的笔记。', vi: 'Không có ghi chú nào chứa “{find}”.' },
  '기록 {n}개에서 {places}곳을 찾았습니다.': {
    en: 'Found {places, plural, one {# match} other {# matches}} in {n, plural, one {# note} other {# notes}}.',
    ja: 'ノート{n}件で{places}か所見つかりました。',
    'zh-Hans': '在 {n} 条笔记中找到 {places} 处。',
    vi: 'Tìm thấy {places} chỗ trong {n} ghi chú.'
  },
  ' {n}개를 골랐습니다.': { en: ' {n, plural, one {# note} other {# notes}} selected.', ja: '{n}件を選択しました。', 'zh-Hans': '已选择 {n} 条。', vi: ' Đã chọn {n} ghi chú.' },
  '이 기록에 {more}곳 더': { en: '{more, plural, one {# more match} other {# more matches}} in this note', ja: 'このノートにあと{more}か所', 'zh-Hans': '此笔记中还有 {more} 处', vi: 'Còn {more} chỗ trong ghi chú này' },
  '아직 보이지 않는 기록 {n}개, {reduce}곳': {
    en: 'Not shown yet: {n, plural, one {# note} other {# notes}}, {reduce, plural, one {# match} other {# matches}}',
    ja: 'まだ表示していないノート{n}件、{reduce}か所',
    'zh-Hans': '尚未显示：{n} 条笔记，{reduce} 处',
    vi: 'Chưa hiện: {n} ghi chú, {reduce} chỗ'
  },
  '{count}곳': { en: '{count, plural, one {# match} other {# matches}}', ja: '{count}か所', 'zh-Hans': '{count} 处', vi: '{count} chỗ' },
  '되돌리는 중입니다.': { en: 'Undoing now.', ja: '元に戻しています。', 'zh-Hans': '正在撤销。', vi: 'Đang hoàn tác.' },
  '되돌렸습니다. 그 뒤에 고친 기록은 그대로 두었습니다: {names}': {
    en: 'The replacement was undone. Notes edited since then were left as they are: {names}',
    ja: '元に戻しました。その後に編集したノートはそのままにしました: {names}',
    'zh-Hans': '已撤销替换。此后修改过的笔记保持不变：{names}',
    vi: 'Đã hoàn tác. Giữ nguyên các ghi chú đã sửa sau đó: {names}'
  },
  '바꾸기 전으로 되돌렸습니다.': { en: 'The replacement was undone.', ja: '置換前の状態に戻しました。', 'zh-Hans': '已恢复到替换前的状态。', vi: 'Đã quay về trạng thái trước khi thay.' },
  '기록 {entries}개에서 {places}곳을 바꿨습니다.': {
    en: 'Replaced {places, plural, one {# match} other {# matches}} in {entries, plural, one {# note} other {# notes}}.',
    ja: 'ノート{entries}件で{places}か所を置換しました。',
    'zh-Hans': '已在 {entries} 条笔记中替换 {places} 处。',
    vi: 'Đã thay {places} chỗ trong {entries} ghi chú.'
  },
  ' 기록 {links}개의 링크도 고쳤습니다.': {
    en: ' Links in {links, plural, one {# note} other {# notes}} were updated too.',
    ja: 'ノート{links}件のリンクも更新しました。',
    'zh-Hans': '{links} 条笔记中的链接也已更新。',
    vi: ' Liên kết trong {links} ghi chú cũng đã được cập nhật.'
  },
  ' 가리키던 문단이 없어진 링크 {broken}개는 그대로 두었습니다.': {
    en: ' {broken, plural, one {# link was} other {# links were}} left as is because the linked paragraph no longer exists.',
    ja: 'リンク先の段落がなくなったリンク{broken}件はそのままにしました。',
    'zh-Hans': '有 {broken} 个链接指向的段落已不存在，因此保持不变。',
    vi: ' Giữ nguyên {broken} liên kết vì đoạn được liên kết không còn nữa.'
  },
  ' {skipped}개는 그사이 바뀌어 건너뛰었습니다.': {
    en: ' {skipped, plural, one {# note was} other {# notes were}} skipped because of changes made in the meantime.',
    ja: '{skipped}件は、その間に変更されたためスキップしました。',
    'zh-Hans': '有 {skipped} 条在此期间已更改，因此已跳过。',
    vi: ' Đã bỏ qua {skipped} ghi chú vì nội dung thay đổi trong lúc đó.'
  },
  '끌어서 폭 조절, 두 번 눌러 기본값': { en: 'Drag to resize, double-click to reset', ja: 'ドラッグで幅を調整、ダブルクリックで標準に戻す', 'zh-Hans': '拖动调整宽度，双击恢复默认', vi: 'Kéo để chỉnh độ rộng, nhấp đúp để về mặc định' },
  '링크@@여럿': { en: 'Links', ja: 'リンク', 'zh-Hans': '链接', vi: 'Liên kết' },
  '첨부 파일': { en: 'Attachments', ja: '添付ファイル', 'zh-Hans': '附件', vi: 'Tệp đính kèm' },
  '패널 닫기': { en: 'Close panel', ja: 'パネルを閉じる', 'zh-Hans': '关闭面板', vi: 'Đóng bảng' },
  '불러오지 못했습니다. <button>다시 시도</button>': {
    en: 'Couldn’t load. <button>Try again</button>',
    ja: '読み込めませんでした。<button>再試行</button>',
    'zh-Hans': '无法加载。<button>重试</button>',
    vi: 'Không tải được. <button>Thử lại</button>'
  },
  '만든 날': { en: 'Created', ja: '作成日', 'zh-Hans': '创建日期', vi: 'Ngày tạo' },
  '수정한 날': { en: 'Modified', ja: '更新日', 'zh-Hans': '修改日期', vi: 'Ngày sửa' },
  '글자 수': { en: 'Characters', ja: '文字数', 'zh-Hans': '字符数', vi: 'Số ký tự' },
  '{solid}자 (공백 포함 {chars}자)': { en: '{solid} ({chars} with spaces)', ja: '{solid}文字 (スペースを含めて{chars}文字)', 'zh-Hans': '{solid} 个字符（含空格 {chars} 个）', vi: '{solid} ký tự ({chars} tính cả dấu cách)' },
  '{wordCount}개': { en: '{wordCount}', ja: '{wordCount}語', 'zh-Hans': '{wordCount} 字', vi: '{wordCount}' },
  '목표': { en: 'Goal', ja: '目標', 'zh-Hans': '目标', vi: 'Mục tiêu' },
  '{wordGoal}단어 ({n}%)': { en: '{wordGoal, plural, one {# word} other {# words}} ({n}%)', ja: '{wordGoal}語 ({n}%)', 'zh-Hans': '{wordGoal} 词 ({n}%)', vi: '{wordGoal} từ ({n}%)' },
  '읽는 시간': { en: 'Reading time', ja: '読む時間', 'zh-Hans': '阅读时间', vi: 'Thời gian đọc' },
  '약 {minutes}분': { en: 'About {minutes} min', ja: '約{minutes}分', 'zh-Hans': '约 {minutes} 分钟', vi: 'Khoảng {minutes} phút' },
  '{taskTotal}개 중 {taskDone}개 완료': { en: '{taskDone} of {taskTotal} done', ja: '{taskTotal}件中{taskDone}件完了', 'zh-Hans': '{taskTotal} 个中已完成 {taskDone} 个', vi: 'Đã xong {taskDone}/{taskTotal}' },
  '이 기록에 연결한 알림이 없습니다.': { en: 'No reminders are linked to this note.', ja: 'このノートにリンクしたリマインダーはありません。', 'zh-Hans': '没有与此笔记关联的提醒。', vi: 'Không có lời nhắc nào liên kết với ghi chú này.' },
  '제목(#, ##)을 쓰면 여기에 목차가 생깁니다.': {
    en: 'Add headings (#, ##) to get an outline here.',
    ja: '見出し (#、##) を書くと、ここに目次ができます。',
    'zh-Hans': '写下标题（#、##）后，这里会生成目录。',
    vi: 'Viết tiêu đề (#, ##) thì mục lục sẽ hiện ở đây.'
  },
  '연결된 기록이 없습니다. 본문에 [[제목]]을 쓰면 기록끼리 이어집니다.': {
    en: 'No linked notes. Type [[title]] in a note to link notes together.',
    ja: 'リンクしたノートはありません。本文に[[タイトル]]と書くと、ノート同士がつながります。',
    'zh-Hans': '没有关联的笔记。在正文中输入 [[标题]] 即可关联笔记。',
    vi: 'Chưa có ghi chú liên kết. Viết [[tiêu đề]] trong nội dung để nối các ghi chú với nhau.'
  },
  '이 기록을 가리키는 기록 {n}': { en: 'Notes linking here {n}', ja: 'このノートへのリンク {n}', 'zh-Hans': '链接到此笔记的笔记 {n}', vi: 'Ghi chú liên kết đến đây {n}' },
  '이 기록이 가리키는 기록': { en: 'Notes linked from here', ja: 'このノートからのリンク', 'zh-Hans': '此笔记链接到的笔记', vi: 'Ghi chú được liên kết từ đây' },
  '아직 없는 기록입니다. 눌러서 만들기': { en: 'This note doesn’t exist yet. Click to create it', ja: 'まだないノートです。クリックして作成', 'zh-Hans': '此笔记尚不存在。点按即可创建', vi: 'Ghi chú này chưa có. Nhấn để tạo' },
  '제목이 언급된 기록': { en: 'Notes mentioning this title', ja: 'このタイトルが出てくるノート', 'zh-Hans': '提到此标题的笔记', vi: 'Ghi chú nhắc đến tiêu đề này' },
  '비슷한 기록': { en: 'Similar notes', ja: '似ているノート', 'zh-Hans': '相似的笔记', vi: 'Ghi chú tương tự' },
  '{n}% 비슷함': { en: '{n}% similar', ja: '類似度{n}%', 'zh-Hans': '相似度 {n}%', vi: 'Giống {n}%' },
  '파일 {n}개를 첨부했습니다.': { en: 'Attached {n, plural, one {# file} other {# files}}.', ja: 'ファイル{n}件を添付しました。', 'zh-Hans': '已附加 {n} 个文件。', vi: 'Đã đính kèm {n} tệp.' },
  '‘{fileName}’ 파일을 열 수 없습니다. 파일이 옮겨졌거나 삭제되었는지 확인하세요.': {
    en: 'Couldn’t open “{fileName}”. Check whether the file was moved or deleted.',
    ja: '「{fileName}」を開けませんでした。ファイルが移動または削除されていないか確認してください。',
    'zh-Hans': '无法打开“{fileName}”。请检查文件是否已被移动或删除。',
    vi: 'Không mở được “{fileName}”. Hãy kiểm tra xem tệp có bị chuyển đi hoặc bị xóa không.'
  },
  '다른 기록도 이 파일을 쓰고 있어, 파일은 남기고 이 기록의 첨부 목록에서만 뺍니다.': {
    en: 'Other notes use this file too, so the file is kept. It’s only removed from this note’s attachments.',
    ja: '別のノートもこのファイルを使っているため、ファイルは残し、このノートの添付ファイル一覧からだけ外します。',
    'zh-Hans': '其他笔记也在使用此文件，因此会保留文件，仅从此笔记的附件列表中移除。',
    vi: 'Ghi chú khác cũng đang dùng tệp này nên tệp được giữ lại, chỉ gỡ khỏi danh sách tệp đính kèm của ghi chú này.'
  },
  '본문에 넣은 이 파일도 더 이상 보이지 않습니다. 파일은 휴지통에 30일 동안 남습니다.': {
    en: 'The file will also stop showing in the note. It stays in Trash for 30 days.',
    ja: '本文に入れたこのファイルも表示されなくなります。ファイルはゴミ箱に30日間残ります。',
    'zh-Hans': '正文中插入的此文件也将不再显示。文件会在回收站中保留 30 天。',
    vi: 'Tệp này trong nội dung ghi chú cũng sẽ không hiện nữa. Tệp còn trong Thùng rác 30 ngày.'
  },
  '파일은 휴지통에 30일 동안 남습니다.': { en: 'The file stays in Trash for 30 days.', ja: 'ファイルはゴミ箱に30日間残ります。', 'zh-Hans': '文件会在回收站中保留 30 天。', vi: 'Tệp còn trong Thùng rác 30 ngày.' },
  '‘{fileName}’ 파일을 목록에서 뺄까요?': { en: 'Remove “{fileName}” from the list?', ja: '「{fileName}」をリストから外しますか?', 'zh-Hans': '要从列表中移除“{fileName}”吗？', vi: 'Bỏ “{fileName}” khỏi danh sách?' },
  '‘{fileName}’ 파일을 삭제할까요?': { en: 'Delete “{fileName}”?', ja: '「{fileName}」を削除しますか?', 'zh-Hans': '要删除“{fileName}”吗？', vi: 'Xóa “{fileName}”?' },
  '파일 삭제': { en: 'Delete file', ja: 'ファイルを削除', 'zh-Hans': '删除文件', vi: 'Xóa tệp' },
  '‘{fileName}’ 파일을 휴지통으로 옮겼습니다.': { en: 'Moved “{fileName}” to Trash.', ja: '「{fileName}」をゴミ箱に移動しました。', 'zh-Hans': '已将“{fileName}”移到回收站。', vi: 'Đã chuyển “{fileName}” vào Thùng rác.' },
  '‘{fileName}’ 파일을 목록에서 뺐습니다.': { en: 'Removed “{fileName}” from the list.', ja: '「{fileName}」をリストから外しました。', 'zh-Hans': '已从列表中移除“{fileName}”。', vi: 'Đã bỏ “{fileName}” khỏi danh sách.' },
  '{fileName} 열기': { en: 'Open {fileName}', ja: '{fileName}を開く', 'zh-Hans': '打开 {fileName}', vi: 'Mở {fileName}' },
  '파일을 찾을 수 없음': { en: 'File not found', ja: 'ファイルが見つかりません', 'zh-Hans': '找不到文件', vi: 'Không tìm thấy tệp' },
  '첨부 파일이 없습니다.': { en: 'No attachments.', ja: '添付ファイルはありません。', 'zh-Hans': '没有附件。', vi: 'Không có tệp đính kèm.' },
  '첨부 파일이 없습니다. 파일을 여기로 끌어 놓으세요.': { en: 'No attachments. Drag files here.', ja: '添付ファイルはありません。ファイルをここにドラッグしてください。', 'zh-Hans': '没有附件。请将文件拖到这里。', vi: 'Chưa có tệp đính kèm. Hãy kéo thả tệp vào đây.' },
  '파일 추가': { en: 'Add file', ja: 'ファイルを追加', 'zh-Hans': '添加文件', vi: 'Thêm tệp' },
  '마지막 버전과 내용이 같아 새로 남기지 않았습니다.': {
    en: 'Nothing has changed since the last version, so no new version was saved.',
    ja: '最後の版と内容が同じため、新しい版は残しませんでした。',
    'zh-Hans': '内容与上一个版本相同，因此没有保存新版本。',
    vi: 'Nội dung giống phiên bản gần nhất nên không lưu thêm phiên bản mới.'
  },
  '버전': { en: 'Versions', ja: '版', 'zh-Hans': '版本', vi: 'Phiên bản' },
  '{countWords}단어 ·': { en: '{countWords, plural, one {# word} other {# words}} ·', ja: '{countWords}語 ·', 'zh-Hans': '{countWords} 词 ·', vi: '{countWords} từ ·' },
  '지금 내용과 같음': { en: 'Same as the current contents', ja: '現在の内容と同じ', 'zh-Hans': '与当前内容相同', vi: 'Giống nội dung hiện tại' },
  '빈 내용': { en: 'Nothing written', ja: '内容なし', 'zh-Hans': '没有内容', vi: 'Không có nội dung' },
  '아직 남긴 버전이 없습니다. 기록을 고치면 이전 내용이 여기에 쌓입니다.': {
    en: 'No versions yet. When you edit the note, its earlier contents are saved here.',
    ja: 'まだ残した版はありません。ノートを編集すると、前の内容がここに残ります。',
    'zh-Hans': '还没有保存的版本。修改笔记后，之前的内容会保存在这里。',
    vi: 'Chưa có phiên bản nào. Khi bạn sửa ghi chú, nội dung trước đó được lưu ở đây.'
  },
  '그 뒤에 고친 글이 있어 그대로 두었습니다. 되돌리기 전 내용은 버전 기록에 있습니다.': {
    en: 'The note was edited since then, so it was left as it is. The contents from before are in the version history.',
    ja: 'その後に編集した内容があるため、そのままにしました。戻す前の内容は版の履歴にあります。',
    'zh-Hans': '此后又有修改，因此保持不变。恢复前的内容在版本历史中。',
    vi: 'Ghi chú đã được sửa sau đó nên được giữ nguyên. Nội dung trước khi quay về nằm trong lịch sử phiên bản.'
  },
  '{friendlyTime} 버전으로 되돌렸습니다.': { en: 'Went back to version: {friendlyTime}.', ja: '{friendlyTime}の版に戻しました。', 'zh-Hans': '已恢复到{friendlyTime}的版本。', vi: 'Đã quay về phiên bản: {friendlyTime}.' },
  '지금 내용과 비교': { en: 'Compare with current contents', ja: '現在の内容と比較', 'zh-Hans': '与当前内容比较', vi: 'So với nội dung hiện tại' },
  '바로 전 버전과 비교': { en: 'Compare with previous version', ja: '1つ前の版と比較', 'zh-Hans': '与上一个版本比较', vi: 'So với phiên bản ngay trước' },
  '이 버전 읽기': { en: 'Read this version', ja: 'この版を読む', 'zh-Hans': '阅读此版本', vi: 'Đọc phiên bản này' },
  '{friendlyTime} 남긴 버전': { en: 'Saved version: {friendlyTime}', ja: '{friendlyTime}に残した版', 'zh-Hans': '{friendlyTime}保存的版本', vi: 'Phiên bản đã lưu: {friendlyTime}' },
  '보기 방식': { en: 'View as', ja: '表示方法', 'zh-Hans': '查看方式', vi: 'Cách xem' },
  '차이가 없습니다': { en: 'No differences', ja: '違いはありません', 'zh-Hans': '没有差异', vi: 'Không có khác biệt' },
  '추가 {added}줄 · 삭제 {removed}줄': {
    en: '{added, plural, one {# line} other {# lines}} added · {removed, plural, one {# line} other {# lines}} removed',
    ja: '追加 {added}行 · 削除 {removed}行',
    'zh-Hans': '添加 {added} 行 · 删除 {removed} 行',
    vi: 'Thêm {added} dòng · Xóa {removed} dòng'
  },
  '두 내용이 같습니다': { en: 'Both are the same', ja: '2つの内容は同じです', 'zh-Hans': '两者内容相同', vi: 'Hai nội dung giống nhau' },
  '같은 내용 {count}줄': { en: '{count, plural, one {# identical line} other {# identical lines}}', ja: '同じ内容 {count}行', 'zh-Hans': '{count} 行相同内容', vi: '{count} dòng giống nhau' },
  '백업에서 복원': { en: 'Restore from backup', ja: 'バックアップから復元', 'zh-Hans': '从备份恢复', vi: 'Khôi phục từ bản sao lưu' },
  '사이드바 폭': { en: 'Sidebar width', ja: 'サイドバーの幅', 'zh-Hans': '侧边栏宽度', vi: 'Chiều rộng thanh bên' },
  '지난번에 저장하지 못한 내용이 있는 기록 {n}개를 찾았습니다.': {
    en: 'Found {n, plural, one {# note} other {# notes}} with text that wasn’t saved last time.',
    ja: '前回保存できなかった内容があるノートが{n}件見つかりました。',
    'zh-Hans': '发现 {n} 条笔记中有上次未能保存的内容。',
    vi: 'Tìm thấy {n} ghi chú có nội dung chưa lưu được lần trước.'
  },
  '확인하기': { en: 'Review', ja: '確認する', 'zh-Hans': '查看', vi: 'Xem lại' },
  '집중 모드 끝내기 (Esc)': { en: 'Leave focus mode (Esc)', ja: '集中モードを終了 (Esc)', 'zh-Hans': '退出专注模式 (Esc)', vi: 'Thoát chế độ tập trung (Esc)' },
  '정보 패널 폭': { en: 'Info panel width', ja: '情報パネルの幅', 'zh-Hans': '信息面板宽度', vi: 'Chiều rộng bảng thông tin' },
  '오늘까지 할 일': { en: 'Tasks due by today', ja: '今日までのタスク', 'zh-Hans': '截至今天的待办', vi: 'Việc cần làm đến hôm nay' },
  '사이드바 닫기': { en: 'Close sidebar', ja: 'サイドバーを閉じる', 'zh-Hans': '关闭侧边栏', vi: 'Đóng thanh bên' },
  '정한 것, 파일, 통계': { en: 'Decisions, files, stats', ja: '決定、ファイル、統計', 'zh-Hans': '决定事项、文件、统计', vi: 'Quyết định, tệp, v.v.' },
  '사내 모드가 켜져 있습니다': { en: 'Company mode is on', ja: '社内モードがオンです', 'zh-Hans': '公司模式已开启', vi: 'Chế độ công ty đang bật' },
  '사내 모드 설정': { en: 'Company mode settings', ja: '社内モードの設定', 'zh-Hans': '公司模式设置', vi: 'Cài đặt chế độ công ty' },
  '자주 쓰는 태그만 보기': { en: 'Show only common tags', ja: 'よく使うタグだけを表示', 'zh-Hans': '仅显示常用标签', vi: 'Chỉ hiện thẻ hay dùng' },
  '자주 쓰는 태그': { en: 'Common tags', ja: 'よく使うタグ', 'zh-Hans': '常用标签', vi: 'Thẻ hay dùng' },
  '{name}, 기록 {entryCount}개': {
    en: '{name}, {entryCount, plural, one {# note} other {# notes}}',
    ja: '{name}、ノート{entryCount}件',
    'zh-Hans': '{name}，{entryCount} 条笔记',
    vi: '{name}, {entryCount} ghi chú'
  },
  '작은 달력': { en: 'Mini calendar', ja: 'ミニカレンダー', 'zh-Hans': '迷你日历', vi: 'Lịch nhỏ' },
  '{getFullYear}년 {n}월 {getDate}일': { en: '{n}/{getDate}/{getFullYear}', ja: '{getFullYear}年{n}月{getDate}日', 'zh-Hans': '{getFullYear}年{n}月{getDate}日', vi: '{getDate}/{n}/{getFullYear}' },
  '이 날짜로 새 기록': { en: 'New note on this date', ja: 'この日付で新しいノート', 'zh-Hans': '用此日期新建笔记', vi: 'Ghi chú mới cho ngày này' },
  '이날 기록이 없습니다. 새 기록 만들기': { en: 'No notes on this day. Create a new note', ja: 'この日のノートはありません。新しいノートを作成', 'zh-Hans': '这一天没有笔记。新建笔记', vi: 'Ngày này chưa có ghi chú. Tạo ghi chú mới' },
  '새 스마트 폴더': { en: 'New smart folder', ja: '新しいスマートフォルダー', 'zh-Hans': '新建智能文件夹', vi: 'Thư mục thông minh mới' },
  '보관한 프로젝트 보기': { en: 'Show archived projects', ja: 'アーカイブしたプロジェクトを表示', 'zh-Hans': '显示已归档的项目', vi: 'Hiện dự án đã lưu trữ' },
  '기록 트리': { en: 'Note tree', ja: 'ノートのツリー', 'zh-Hans': '笔记树', vi: 'Cây ghi chú' },
  '스마트 폴더 추가': { en: 'Add smart folder', ja: 'スマートフォルダーを追加', 'zh-Hans': '添加智能文件夹', vi: 'Thêm thư mục thông minh' },
  '프로젝트 추가': { en: 'Add project', ja: 'プロジェクトを追加', 'zh-Hans': '添加项目', vi: 'Thêm dự án' },
  '이 프로젝트에 새 기록': { en: 'New note in this project', ja: 'このプロジェクトに新しいノート', 'zh-Hans': '在此项目中新建笔记', vi: 'Ghi chú mới trong dự án này' },
  '이 태그로 새 기록': { en: 'New note with this tag', ja: 'このタグで新しいノート', 'zh-Hans': '用此标签新建笔记', vi: 'Ghi chú mới với thẻ này' },
  '펼치기': { en: 'Expand', ja: '展開', 'zh-Hans': '展开', vi: 'Mở rộng' },
  '고정됨': { en: 'Pinned', ja: 'ピン留め済み', 'zh-Hans': '已置顶', vi: 'Đã ghim' },
  '{label} 메뉴': { en: '{label} menu', ja: '{label}のメニュー', 'zh-Hans': '{label}菜单', vi: 'Menu {label}' },
  '새 이름': { en: 'New name', ja: '新しい名前', 'zh-Hans': '新名称', vi: 'Tên mới' },
  '태그: {map}': { en: 'Tags: {map}', ja: 'タグ: {map}', 'zh-Hans': '标签：{map}', vi: 'Thẻ: {map}' },
  '태그 추가': { en: 'Add tag', ja: 'タグを追加', 'zh-Hans': '添加标签', vi: 'Thêm thẻ' },
  '{n} 태그 빼기': { en: 'Remove tag “{n}”', ja: 'タグ「{n}」を外す', 'zh-Hans': '移除标签“{n}”', vi: 'Gỡ bỏ thẻ “{n}”' },
  '태그 이름 (업무/회의)': { en: 'Tag name (work/meeting)', ja: 'タグ名 (仕事/会議)', 'zh-Hans': '标签名称（工作/会议）', vi: 'Tên thẻ (công việc/họp)' },
  '태그 이름': { en: 'Tag name', ja: 'タグ名', 'zh-Hans': '标签名称', vi: 'Tên thẻ' },
  '태그 추천': { en: 'Tag suggestions', ja: 'タグの候補', 'zh-Hans': '标签建议', vi: 'Gợi ý thẻ' },
  '이름을 입력하고 Enter를 누르세요.': { en: 'Type a name and press Enter.', ja: '名前を入力してEnterを押してください。', 'zh-Hans': '请输入名称并按 Enter。', vi: 'Hãy nhập tên rồi nhấn Enter.' },
  '이전 크기로': { en: 'Restore size', ja: '元のサイズに戻す', 'zh-Hans': '还原大小', vi: 'Về kích thước cũ' },
  '사이드바 열기': { en: 'Open sidebar', ja: 'サイドバーを開く', 'zh-Hans': '打开侧边栏', vi: 'Mở thanh bên' },
  '열린 탭': { en: 'Open tabs', ja: '開いているタブ', 'zh-Hans': '打开的标签页', vi: 'Các tab đang mở' },
  '탭 고정 해제': { en: 'Unpin tab', ja: 'タブのピン留めを外す', 'zh-Hans': '取消固定标签页', vi: 'Bỏ ghim tab' },
  '탭 고정': { en: 'Pin tab', ja: 'タブをピン留め', 'zh-Hans': '固定标签页', vi: 'Ghim tab' },
  '옆에 나란히 열기': { en: 'Open side by side', ja: '横に並べて開く', 'zh-Hans': '并排打开', vi: 'Mở cạnh nhau' },
  '다른 탭 닫기': { en: 'Close other tabs', ja: 'ほかのタブを閉じる', 'zh-Hans': '关闭其他标签页', vi: 'Đóng các tab khác' },
  '오른쪽 탭 닫기': { en: 'Close tabs to the right', ja: '右側のタブを閉じる', 'zh-Hans': '关闭右侧标签页', vi: 'Đóng các tab bên phải' },
  '탭': { en: 'Tab', ja: 'タブ', 'zh-Hans': '标签页', vi: 'Tab' },
  '{title} 탭 닫기': { en: 'Close {title} tab', ja: '{title}のタブを閉じる', 'zh-Hans': '关闭{title}标签页', vi: 'Đóng tab {title}' },
  '지난 회의가 잠겨 있어 못 끝낸 할 일을 가져오지 않았습니다.': {
    en: 'The previous meeting is locked, so its unfinished tasks weren’t brought in.',
    ja: '前回の会議がロックされているため、終わっていないタスクを取り込みませんでした。',
    'zh-Hans': '上次会议已锁定，因此没有带入未完成的待办。',
    vi: 'Cuộc họp trước đang bị khóa nên việc chưa xong không được đưa sang.'
  },
  '기록 {n}개를 휴지통으로 옮겼습니다.': { en: 'Moved {n, plural, one {# note} other {# notes}} to Trash.', ja: 'ノート{n}件をゴミ箱に移動しました。', 'zh-Hans': '已将 {n} 条笔记移到回收站。', vi: 'Đã chuyển {n} ghi chú vào Thùng rác.' },
  '휴지통으로 옮겼습니다.': { en: 'Moved to Trash.', ja: 'ゴミ箱に移動しました。', 'zh-Hans': '已移到回收站。', vi: 'Đã chuyển vào Thùng rác.' },
  '보관했습니다. 목록과 검색에서 숨깁니다.': {
    en: 'Archived. It’s hidden from lists and search.',
    ja: 'アーカイブしました。一覧と検索には表示されません。',
    'zh-Hans': '已归档。不会在列表和搜索中显示。',
    vi: 'Đã lưu trữ. Ghi chú sẽ ẩn khỏi danh sách và tìm kiếm.'
  },
  '보관을 해제했습니다.': { en: 'Unarchived.', ja: 'アーカイブを解除しました。', 'zh-Hans': '已取消归档。', vi: 'Đã bỏ lưu trữ.' },
  '‘{name}’(으)로 옮겼습니다.': { en: 'Moved to “{name}”.', ja: '「{name}」に移動しました。', 'zh-Hans': '已移到“{name}”。', vi: 'Đã chuyển sang “{name}”.' },
  '‘{title}’ 아래로 옮겼습니다.': { en: 'Moved under “{title}”.', ja: '「{title}」の下に移動しました。', 'zh-Hans': '已移到“{title}”下。', vi: 'Đã chuyển vào dưới “{title}”.' },
  '‘{label}’ 태그를 ‘{into}’ 아래로 묶었습니다.': {
    en: 'Grouped the tag “{label}” under “{into}”.',
    ja: 'タグ「{label}」を「{into}」の下にまとめました。',
    'zh-Hans': '已将标签“{label}”归到“{into}”下。',
    vi: 'Đã gom thẻ “{label}” vào dưới “{into}”.'
  },
  '‘{label}’ 태그를 맨 위로 꺼냈습니다.': { en: 'Moved the tag “{label}” to the top level.', ja: 'タグ「{label}」を最上位に移動しました。', 'zh-Hans': '已将标签“{label}”移到顶层。', vi: 'Đã chuyển thẻ “{label}” lên cấp cao nhất.' },
  '제목을 되돌렸습니다. 기록 {left}개는 그사이 고친 줄이 있어 그 줄의 링크를 그대로 두었습니다.': {
    en: 'The title was changed back. In {left, plural, one {# note} other {# notes}}, links on lines edited in the meantime were left as they are.',
    ja: 'タイトルを元に戻しました。ノート{left}件では、その間に編集した行のリンクをそのままにしました。',
    'zh-Hans': '已恢复标题。有 {left} 条笔记中的部分行在此期间被修改过，这些行的链接保持不变。',
    vi: 'Đã đưa tiêu đề về như cũ. Trong {left} ghi chú có dòng đã được sửa trong lúc đó, liên kết trên các dòng ấy được giữ nguyên.'
  },
  '다른 기록 {changed}개의 링크를 새 제목으로 고쳤습니다.': {
    en: 'Updated links in {changed, plural, one {# other note} other {# other notes}} to the new title.',
    ja: '別のノート{changed}件のリンクを新しいタイトルに更新しました。',
    'zh-Hans': '已将其他 {changed} 条笔记中的链接更新为新标题。',
    vi: 'Đã cập nhật liên kết trong {changed} ghi chú khác theo tiêu đề mới.'
  },
  '기록 {kept}개의 링크는 옛 제목으로 남아 이 기록으로 이어지지 않습니다.': {
    en: 'Links in {kept, plural, one {# note} other {# notes}} keep the old title and no longer lead to this note.',
    ja: 'ノート{kept}件のリンクは古いタイトルのまま残り、このノートにはつながりません。',
    'zh-Hans': '{kept} 条笔记中的链接仍为旧标题，不再指向此笔记。',
    vi: 'Liên kết trong {kept} ghi chú vẫn giữ tiêu đề cũ nên không còn dẫn đến ghi chú này.'
  },
  '링크를 복사했습니다. 다른 기록에 붙여 넣으세요.': {
    en: 'Link copied. Paste it into another note.',
    ja: 'リンクをコピーしました。別のノートに貼り付けてください。',
    'zh-Hans': '已复制链接。请粘贴到其他笔记中。',
    vi: 'Đã sao chép liên kết. Hãy dán vào ghi chú khác.'
  },
  '고정한 탭입니다. 닫으려면 먼저 고정을 해제하세요.': {
    en: 'This tab is pinned. Unpin it first to close it.',
    ja: 'ピン留めしたタブです。閉じるには先にピン留めを外してください。',
    'zh-Hans': '此标签页已固定。请先取消固定再关闭。',
    vi: 'Tab này đã được ghim. Hãy bỏ ghim trước khi đóng.'
  },
  '최상위': { en: 'Top level', ja: '最上位', 'zh-Hans': '顶层', vi: 'Cấp cao nhất' },
  '프로젝트 편집': { en: 'Edit project', ja: 'プロジェクトを編集', 'zh-Hans': '编辑项目', vi: 'Sửa dự án' },
  '프로젝트 아이콘': { en: 'Project icon', ja: 'プロジェクトのアイコン', 'zh-Hans': '项目图标', vi: 'Biểu tượng dự án' },
  '기존 색': { en: 'Current color', ja: '現在の色', 'zh-Hans': '当前颜色', vi: 'Màu hiện tại' },
  '상위 프로젝트': { en: 'Parent project', ja: '親プロジェクト', 'zh-Hans': '上级项目', vi: 'Dự án cha' },
  '기본 템플릿': { en: 'Default template', ja: '標準テンプレート', 'zh-Hans': '默认模板', vi: 'Mẫu mặc định' },
  '이 프로젝트에서 새 기록을 만들면 본문에 채웁니다.': {
    en: 'Fills in the body of new notes created in this project.',
    ja: 'このプロジェクトで新しいノートを作成すると、本文に使われます。',
    'zh-Hans': '在此项目中新建笔记时，会填入正文。',
    vi: 'Tự điền vào nội dung khi tạo ghi chú mới trong dự án này.'
  },
  '새 기록과 같게 ({shared})': { en: 'Same as new notes ({shared})', ja: '新しいノートと同じ ({shared})', 'zh-Hans': '与新笔记相同 ({shared})', vi: 'Giống ghi chú mới ({shared})' },
  '스마트 폴더 편집': { en: 'Edit smart folder', ja: 'スマートフォルダーを編集', 'zh-Hans': '编辑智能文件夹', vi: 'Sửa thư mục thông minh' },
  '예: 대기 중인 업무': { en: 'Example: Waiting for a reply', ja: '例: 返信待ちの仕事', 'zh-Hans': '例如：等待回复的工作', vi: 'Ví dụ: Việc chờ phản hồi' },
  '모든 우선순위': { en: 'All priorities', ja: 'すべての優先度', 'zh-Hans': '所有优先级', vi: 'Mọi mức ưu tiên' },
  '쉼표로 여러 개를 쓰면 하나라도 붙은 기록을 모읍니다.': {
    en: 'Separate several tags with commas to collect notes that have any of them.',
    ja: '半角カンマで区切って複数入力すると、どれか1つでも付いたノートを集めます。',
    'zh-Hans': '用英文逗号分隔多个标签，会汇总带有其中任意一个标签的笔记。',
    vi: 'Nhập nhiều thẻ cách nhau bằng dấu phẩy để gom ghi chú có ít nhất một thẻ trong số đó.'
  },
  '업무, 회의': { en: 'work, meeting', ja: '仕事, 会議', 'zh-Hans': 'OKR, 会议', vi: 'công việc, họp' },
  '시작 날짜가 끝 날짜보다 늦습니다.': { en: 'The start date is later than the end date.', ja: '開始日が終了日より後になっています。', 'zh-Hans': '开始日期晚于结束日期。', vi: 'Ngày bắt đầu muộn hơn ngày kết thúc.' },
  '검색어': { en: 'Search words', ja: '検索語', 'zh-Hans': '搜索词', vi: 'Từ tìm kiếm' },
  '제목이나 본문에 들어 있는 낱말': { en: 'Words in the title or body', ja: 'タイトルや本文に含まれる言葉', 'zh-Hans': '标题或正文中包含的词语', vi: 'Từ có trong tiêu đề hoặc nội dung' },
  '기록 {n}개를 복구했습니다. 이전 내용은 버전 기록에 있습니다.': {
    en: 'Recovered {n, plural, one {# note} other {# notes}}. The earlier contents are in the version history.',
    ja: 'ノート{n}件を復元しました。前の内容は版の履歴にあります。',
    'zh-Hans': '已恢复 {n} 条笔记。之前的内容在版本历史中。',
    vi: 'Đã khôi phục {n} ghi chú. Nội dung trước đó nằm trong lịch sử phiên bản.'
  },
  '복구했습니다. 이전 내용은 버전 기록에 있습니다.': {
    en: 'Recovered. The earlier contents are in the version history.',
    ja: '復元しました。前の内容は版の履歴にあります。',
    'zh-Hans': '已恢复。之前的内容在版本历史中。',
    vi: 'Đã khôi phục. Nội dung trước đó nằm trong lịch sử phiên bản.'
  },
  '초안 {n}개를 버릴까요?': { en: 'Discard {n, plural, one {# draft} other {# drafts}}?', ja: '下書き{n}件を破棄しますか?', 'zh-Hans': '要放弃 {n} 份草稿吗？', vi: 'Bỏ {n} bản nháp?' },
  '이 초안을 버릴까요?': { en: 'Discard this draft?', ja: 'この下書きを破棄しますか?', 'zh-Hans': '要放弃此草稿吗？', vi: 'Bỏ bản nháp này?' },
  '저장된 기록은 그대로 두고 저장하지 못한 내용만 지웁니다. 되돌릴 수 없습니다.': {
    en: 'Saved notes stay as they are. Only the unsaved contents are deleted. This can’t be undone.',
    ja: '保存済みのノートはそのまま残し、保存できなかった内容だけを削除します。元に戻せません。',
    'zh-Hans': '已保存的笔记保持不变，仅删除未能保存的内容。此操作无法撤销。',
    vi: 'Ghi chú đã lưu được giữ nguyên, chỉ xóa nội dung chưa lưu được. Không thể hoàn tác.'
  },
  '저장하지 못한 내용': { en: 'Unsaved contents', ja: '保存できなかった内容', 'zh-Hans': '未能保存的内容', vi: 'Nội dung chưa lưu được' },
  '모두 버리기': { en: 'Discard all', ja: 'すべて破棄', 'zh-Hans': '全部放弃', vi: 'Bỏ tất cả' },
  '모두 복구': { en: 'Recover all', ja: 'すべて復元', 'zh-Hans': '全部恢复', vi: 'Khôi phục tất cả' },
  '복구': { en: 'Recover', ja: '復元', 'zh-Hans': '恢复', vi: 'Khôi phục' },
  '진보라': { en: 'Deep purple', ja: '濃い紫', 'zh-Hans': '深紫色', vi: 'Tím đậm' },
  '목록 위에 고정': { en: 'Pin to top of list', ja: '一覧の一番上にピン留め', 'zh-Hans': '在列表中置顶', vi: 'Ghim lên đầu danh sách' },
  '링크 복사': { en: 'Copy link', ja: 'リンクをコピー', 'zh-Hans': '复制链接', vi: 'Sao chép liên kết' },
  '기록 {entryCount}개는 지우지 않고 미분류로 옮깁니다.': {
    en: '{entryCount, plural, one {# note isn’t deleted. It moves} other {# notes aren’t deleted. They move}} to Unsorted.',
    ja: 'ノート{entryCount}件は削除せず、未分類に移動します。',
    'zh-Hans': '{entryCount} 条笔记不会被删除，将移到未分类。',
    vi: '{entryCount} ghi chú không bị xóa mà được chuyển vào mục “Chưa phân loại”.'
  },
  ' 이 프로젝트의 속성 {own}개에 적은 값도 지웁니다.': {
    en: ' Values in {own, plural, one {# property} other {# properties}} of this project are deleted too.',
    ja: 'このプロジェクトのプロパティ{own}件に入力した値も削除します。',
    'zh-Hans': '此项目的 {own} 个属性中填写的值也会被删除。',
    vi: ' Giá trị đã nhập trong {own} thuộc tính của dự án này cũng bị xóa.'
  },
  ' 지운 직후에는 알림에서 되돌릴 수 있습니다.': {
    en: ' Right after deleting, you can undo it from the notification.',
    ja: '削除した直後は、通知から元に戻せます。',
    'zh-Hans': '刚删除后，可在通知中撤销。',
    vi: ' Ngay sau khi xóa, bạn có thể hoàn tác từ thông báo.'
  },
  '‘{name}’ 프로젝트를 삭제할까요?': { en: 'Delete the project “{name}”?', ja: 'プロジェクト「{name}」を削除しますか?', 'zh-Hans': '要删除项目“{name}”吗？', vi: 'Xóa dự án “{name}”?' },
  '프로젝트 삭제': { en: 'Delete project', ja: 'プロジェクトを削除', 'zh-Hans': '删除项目', vi: 'Xóa dự án' },
  '‘{name}’ 프로젝트를 삭제했습니다.': { en: 'Project “{name}” deleted.', ja: 'プロジェクト「{name}」を削除しました。', 'zh-Hans': '已删除项目“{name}”。', vi: 'Đã xóa dự án “{name}”.' },
  '‘{name}’ 프로젝트를 보관했습니다.': { en: 'Project “{name}” archived.', ja: 'プロジェクト「{name}」をアーカイブしました。', 'zh-Hans': '已归档项目“{name}”。', vi: 'Đã lưu trữ dự án “{name}”.' },
  '하위 프로젝트 추가': { en: 'Add subproject', ja: 'サブプロジェクトを追加', 'zh-Hans': '添加子项目', vi: 'Thêm dự án con' },
  '위에 고정': { en: 'Pin to top', ja: '一番上にピン留め', 'zh-Hans': '置顶', vi: 'Ghim lên đầu' },
  '위로 이동': { en: 'Move up', ja: '上へ移動', 'zh-Hans': '上移', vi: 'Chuyển lên trên' },
  '아래로 이동': { en: 'Move down', ja: '下へ移動', 'zh-Hans': '下移', vi: 'Chuyển xuống dưới' },
  '조건 편집': { en: 'Edit conditions', ja: '条件を編集', 'zh-Hans': '编辑条件', vi: 'Sửa điều kiện' },
  '‘{name}’ 스마트 폴더를 삭제했습니다. 기록은 그대로입니다.': {
    en: 'Smart folder “{name}” deleted. The notes are unchanged.',
    ja: 'スマートフォルダー「{name}」を削除しました。ノートはそのままです。',
    'zh-Hans': '已删除智能文件夹“{name}”。笔记没有改变。',
    vi: 'Đã xóa thư mục thông minh “{name}”. Ghi chú vẫn giữ nguyên.'
  },
  '다른 태그 아래로 묶기': { en: 'Group under another tag', ja: '別のタグの下にまとめる', 'zh-Hans': '归到其他标签下', vi: 'Gom vào dưới thẻ khác' },
  '맨 위로 꺼내기': { en: 'Move to top level', ja: '最上位に移動', 'zh-Hans': '移到顶层', vi: 'Chuyển lên cấp cao nhất' },
  '다른 태그와 합치기': { en: 'Merge with another tag', ja: '別のタグと結合', 'zh-Hans': '与其他标签合并', vi: 'Gộp với thẻ khác' },
  '‘{name}’을(를) ‘{name2}’에 합칠까요?': { en: 'Merge “{name}” into “{name2}”?', ja: '「{name}」を「{name2}」に結合しますか?', 'zh-Hans': '要将“{name}”合并到“{name2}”吗？', vi: 'Gộp “{name}” vào “{name2}”?' },
  '‘{name}’이(가) 붙은 기록에 ‘{name2}’을(를) 붙이고 ‘{name}’ 태그를 없앱니다. 되돌릴 수 없습니다.': {
    en: 'Notes tagged “{name}” get the tag “{name2}”, and the tag “{name}” is removed. This can’t be undone.',
    ja: '「{name}」が付いたノートに「{name2}」を付け、タグ「{name}」をなくします。元に戻せません。',
    'zh-Hans': '带有“{name}”的笔记将改用“{name2}”，标签“{name}”会被删除。此操作无法撤销。',
    vi: 'Ghi chú có thẻ “{name}” sẽ được gắn thẻ “{name2}” và thẻ “{name}” bị xóa. Không thể hoàn tác.'
  },
  '‘{name}’ 태그를 삭제할까요?': { en: 'Delete the tag “{name}”?', ja: 'タグ「{name}」を削除しますか?', 'zh-Hans': '要删除标签“{name}”吗？', vi: 'Xóa thẻ “{name}”?' },
  '기록 {entryCount}개에서 태그가 떨어집니다. 기록은 지우지 않습니다. 되돌릴 수 없습니다.': {
    en: 'The tag is removed from {entryCount, plural, one {# note} other {# notes}}. The notes aren’t deleted. This can’t be undone.',
    ja: 'ノート{entryCount}件からタグが外れます。ノートは削除しません。元に戻せません。',
    'zh-Hans': '标签将从 {entryCount} 条笔记中移除，笔记不会被删除。此操作无法撤销。',
    vi: 'Thẻ sẽ được gỡ khỏi {entryCount} ghi chú. Ghi chú không bị xóa. Không thể hoàn tác.'
  },
  '태그 삭제': { en: 'Delete tag', ja: 'タグを削除', 'zh-Hans': '删除标签', vi: 'Xóa thẻ' },
  '열 문서 파일을 고르세요': { en: 'Choose document files to open', ja: '開く文書ファイルを選択', 'zh-Hans': '选择要打开的文档文件', vi: 'Chọn tệp tài liệu để mở' },
  '‘{title}’의 내용을 새 기록으로 가져왔습니다. 원본 파일은 바뀌지 않습니다.': {
    en: 'The contents of “{title}” were imported as a new note. The original file doesn’t change.',
    ja: '「{title}」の内容を新しいノートとしてインポートしました。元のファイルは変わりません。',
    'zh-Hans': '已将“{title}”的内容导入为新笔记。源文件不会改变。',
    vi: 'Đã nhập nội dung của “{title}” thành ghi chú mới. Tệp gốc không bị thay đổi.'
  },
  '파일 {n}개의 내용을 새 기록으로 가져왔습니다. 원본 파일은 바뀌지 않습니다.': {
    en: 'Imported {n, plural, one {# file as a new note} other {# files as new notes}}. The original files don’t change.',
    ja: 'ファイル{n}件の内容を新しいノートとしてインポートしました。元のファイルは変わりません。',
    'zh-Hans': '已将 {n} 个文件的内容导入为新笔记。源文件不会改变。',
    vi: 'Đã nhập nội dung của {n} tệp thành ghi chú mới. Tệp gốc không bị thay đổi.'
  },
  '전에 가져온 기록을 열었습니다.': { en: 'Opened the note you imported earlier.', ja: '以前インポートしたノートを開きました。', 'zh-Hans': '已打开之前导入的笔记。', vi: 'Đã mở ghi chú đã nhập trước đây.' },
  '외 {n}건': { en: 'and {n} more', ja: 'ほか{n}件', 'zh-Hans': '另有 {n} 个', vi: 'và {n} mục khác' },
  '없는 기록': { en: 'Missing note', ja: '存在しないノート', 'zh-Hans': '不存在的笔记', vi: 'Ghi chú không tồn tại' },
  '하위 기록 없음': { en: 'No notes inside', ja: '下位ノートなし', 'zh-Hans': '没有子笔记', vi: 'Không có ghi chú con' },
  '기록 없음': { en: 'No notes', ja: 'ノートなし', 'zh-Hans': '没有笔记', vi: 'Không có ghi chú' }
} as const satisfies TextTable
