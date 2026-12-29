import type { TextTable } from '.'

export default {
  '10분': { en: '10 minutes', ja: '10分', 'zh-Hans': '10 分钟', vi: '10 phút' },
  '10분 동안 가려 두고 지웁니다': { en: 'Hidden for 10 min, then deleted', ja: '10分間隠してから削除', 'zh-Hans': '隐藏 10 分钟后删除', vi: 'Ẩn 10 phút rồi xóa' },
  '10분 동안 멈추기': { en: 'Pause for 10 minutes', ja: '10分間停止', 'zh-Hans': '暂停 10 分钟', vi: 'Tạm dừng 10 phút' },
  '1시간': { en: '1 hour', ja: '1時間', 'zh-Hans': '1 小时', vi: '1 giờ' },
  '1시간 동안 멈추기': { en: 'Pause for 1 hour', ja: '1時間停止', 'zh-Hans': '暂停 1 小时', vi: 'Tạm dừng 1 giờ' },
  '1일': { en: '1 day', ja: '1日', 'zh-Hans': '1 天', vi: '1 ngày' },
  '30일': { en: '30 days', ja: '30日', 'zh-Hans': '30 天', vi: '30 ngày' },
  '7일': { en: '7 days', ja: '7日', 'zh-Hans': '7 天', vi: '7 ngày' },
  'Markdown 표로 복사': { en: 'Copy as Markdown', ja: 'Markdown表でコピー', 'zh-Hans': '复制为 Markdown 表格', vi: 'Chép bảng Markdown' },
  'macOS가 읽지 못하게 했습니다. 시스템 설정의 ‘다른 앱에서 붙여넣기’에서 DotMemo를 허용하세요.': {
    en: 'macOS is blocking access. In System Settings, allow DotMemo under “Paste from Other Apps”.',
    ja: 'macOSが読み取りをブロックしています。システム設定の「ほかのアプリからペースト」でDotMemoを許可してください。',
    'zh-Hans': 'macOS 阻止了读取。请在系统设置的“从其他 App 粘贴”中允许 DotMemo。',
    vi: 'macOS đang chặn đọc. Hãy cho phép DotMemo trong mục “Dán từ ứng dụng khác” của Cài đặt hệ thống.'
  },
  '{n}개 가운데 고정 {pins}개 · {size}': {
    en: '{n} items, {pins} pinned · {size}',
    ja: '{n}件 (ピン留め{pins}件) · {size}',
    'zh-Hans': '{n} 项，其中置顶 {pins} 项 · {size}',
    vi: '{n} mục, {pins} đã ghim · {size}'
  },
  '{n}개를 고른 차례로 붙입니다.': {
    en: 'Adds {n} items in the order you picked them.',
    ja: '選んだ順に{n}件を追加します。',
    'zh-Hans': '按选择顺序添加 {n} 项。',
    vi: 'Thêm {n} mục theo thứ tự bạn đã chọn.'
  },
  '{n}개를 고른 차례로 합칩니다': { en: 'Merge {n} in the order selected', ja: '{n}件を選んだ順に結合', 'zh-Hans': '按选择顺序合并 {n} 项', vi: 'Gộp {n} mục theo thứ tự chọn' },
  '{n}개를 합쳐 복사했습니다. 붙일 곳에서 {key}를 누르세요': {
    en: 'Merged and copied {n}. Press {key} where you want it',
    ja: '{n}件を結合してコピーしました。貼り付けたい場所で{key}を押してください',
    'zh-Hans': '已合并并复制 {n} 项。请在需要的位置按 {key}',
    vi: 'Đã gộp và sao chép {n} mục. Nhấn {key} ở nơi cần dán'
  },
  '{n}글자': { en: '{n, plural, one {# character} other {# characters}}', ja: '{n}文字', 'zh-Hans': '{n} 个字符', vi: '{n} ký tự' },
  '{n}분 뒤 지움': { en: 'Deleted in {n} min', ja: '{n}分後に削除', 'zh-Hans': '{n} 分钟后删除', vi: 'Xóa sau {n} phút' },
  '{n}일이 지나면 지웁니다.': {
    en: 'They’re deleted after {n, plural, one {# day} other {# days}}.',
    ja: '{n}日たつと削除します。',
    'zh-Hans': '{n} 天后删除。',
    vi: 'Sẽ bị xóa sau {n} ngày.'
  },
  '{rows}행 {cols}열': { en: '{rows} × {cols}', ja: '{rows}行{cols}列', 'zh-Hans': '{rows} 行 {cols} 列', vi: '{rows} hàng {cols} cột' },
  '{when}까지': { en: 'Due {when}', ja: '期限: {when}', 'zh-Hans': '截止：{when}', vi: 'Hạn: {when}' },
  '‘남기기’로 가기': { en: 'Go to “Keep”', ja: '「残す」へ移動', 'zh-Hans': '转到“保留”', vi: 'Đến “Giữ lại”' },
  '가렸음': { en: 'Redacted', ja: '伏せ字', 'zh-Hans': '已遮盖', vi: 'Đã che' },
  '같은 줄임말이 이미 있습니다. 다른 말을 적어 주세요.': {
    en: 'That shortcut word already exists. Type a different one.',
    ja: '同じ略語がすでにあります。別の言葉を入力してください。',
    'zh-Hans': '该缩写词已存在。请输入其他词。',
    vi: 'Từ tắt này đã có. Hãy nhập từ khác.'
  },
  '개인정보 번호가 들어 있어 남길 수 없습니다.': {
    en: 'This can’t be kept because it contains a personal ID number.',
    ja: '個人番号が含まれているため、残せません。',
    'zh-Hans': '其中包含个人证件号码，无法保留。',
    vi: 'Không thể giữ lại vì có số định danh cá nhân.'
  },
  '개인정보 번호는 가린 글만 남깁니다.': {
    en: 'Personal ID numbers are kept only in redacted form.',
    ja: '個人情報の番号は伏せた形だけ残します。',
    'zh-Hans': '个人信息号码仅保留遮盖后的内容。',
    vi: 'Số thông tin cá nhân chỉ được giữ ở dạng đã che.'
  },
  '걸러냅니다': { en: 'What’s filtered', ja: '除くもの', 'zh-Hans': '会过滤', vi: 'Sẽ lọc' },
  '고른 것으로 할 일': { en: 'Actions for the selected item', ja: '選んだものの操作', 'zh-Hans': '对所选内容的操作', vi: 'Thao tác với mục đã chọn' },
  '고정 해제@@클립보드': { en: 'Unpin', ja: 'ピンを外す', 'zh-Hans': '取消置顶', vi: 'Bỏ ghim' },
  '고정@@하기': { en: 'Pin', ja: 'ピン留め', 'zh-Hans': '置顶', vi: 'Ghim' },
  '고정은 {n}개까지입니다.': { en: 'You can pin up to {n}.', ja: 'ピン留めできるのは{n}件までです。', 'zh-Hans': '最多只能置顶 {n} 项。', vi: 'Chỉ ghim được tối đa {n} mục.' },
  '고정한 것 {pins}개까지 모두 {n}개를 지웁니다. 되돌릴 수 없습니다.': {
    en: 'This deletes all {n} items, including {pins} pinned. This can’t be undone.',
    ja: 'ピン留めの{pins}件を含む{n}件をすべて削除します。元に戻せません。',
    'zh-Hans': '将删除全部 {n} 项，包括已置顶的 {pins} 项。此操作无法撤销。',
    vi: 'Sẽ xóa toàn bộ {n} mục, kể cả {pins} mục đã ghim. Không thể hoàn tác.'
  },
  '고정한 것은 기간이 지나도 남습니다. 50개까지 고정할 수 있습니다.': {
    en: 'Pinned items stay past the time limit. You can pin up to 50.',
    ja: 'ピン留めしたものは期間を過ぎても残ります。50件までピン留めできます。',
    'zh-Hans': '已置顶的内容到期后仍会保留，最多可置顶 50 项。',
    vi: 'Mục đã ghim vẫn còn khi hết hạn. Có thể ghim tối đa 50 mục.'
  },
  '그 뒤에 기록이 바뀌어 되돌리지 않았습니다. 기록에서 직접 지워 주세요.': {
    en: 'The note changed afterwards, so nothing was undone. Delete it in the note yourself.',
    ja: 'その後にノートが変わったため、元に戻しませんでした。ノートで直接削除してください。',
    'zh-Hans': '之后笔记已更改，因此未撤销。请在笔记中手动删除。',
    vi: 'Ghi chú đã thay đổi sau đó nên không hoàn tác. Hãy tự xóa trong ghi chú.'
  },
  '그대로 남습니다': { en: 'Kept as is', ja: 'そのまま残ります', 'zh-Hans': '原样保留', vi: 'Giữ nguyên' },
  '그림 속의 글과 가린 번호는 찾을 수 없습니다.': {
    en: 'Text inside images and redacted numbers can’t be searched.',
    ja: '画像の中の文字と伏せた番号は検索できません。',
    'zh-Hans': '无法搜索图片中的文字和已遮盖的号码。',
    vi: 'Không tìm được chữ trong ảnh và số đã che.'
  },
  '그림 속의 비밀번호와 번호는 보지 않습니다.': {
    en: 'Passwords and numbers inside images aren’t checked.',
    ja: '画像の中のパスワードや番号は確認しません。',
    'zh-Hans': '不检查图片中的密码和号码。',
    vi: 'Không kiểm tra mật khẩu và số trong ảnh.'
  },
  '그림도 모으기': { en: 'Collect images too', ja: '画像も収集', 'zh-Hans': '也收集图片', vi: 'Thu thập cả ảnh' },
  '그림은 모으지 않습니다': { en: 'Images aren’t collected', ja: '画像は収集しません', 'zh-Hans': '不收集图片', vi: 'Không thu thập ảnh' },
  '그림은 첨부로 붙습니다.': { en: 'Images are added as attachments.', ja: '画像は添付ファイルとして入ります。', 'zh-Hans': '图片会作为附件添加。', vi: 'Ảnh được thêm dưới dạng tệp đính kèm.' },
  '그림은 합쳐서 200MB까지 둡니다. 넘으면 오래된 것부터 지웁니다.': {
    en: 'Images can use up to 200 MB in total. Past that, the oldest go first.',
    ja: '画像は合計200MBまでです。超えると古いものから削除します。',
    'zh-Hans': '图片总计最多 200MB，超出时从最旧的开始删除。',
    vi: 'Ảnh dùng tối đa 200 MB. Khi vượt quá, ảnh cũ nhất bị xóa trước.'
  },
  '그림은 합친 글에 들어가지 않습니다. 기록으로 보낼 때는 함께 갑니다.': {
    en: 'Images aren’t part of the merged text. They’re included when you send to a note.',
    ja: '画像は結合した文字には入りません。ノートに送るときは一緒に入ります。',
    'zh-Hans': '图片不会进入合并后的文字，但发送到笔记时会一并附加。',
    vi: 'Ảnh không có trong phần chữ đã gộp, nhưng sẽ đi kèm khi gửi vào ghi chú.'
  },
  '글, 이름, ‘어제’로 찾기': { en: 'Search text, names, or “yesterday”', ja: '文字、名前、「昨日」で検索', 'zh-Hans': '搜索文字、名称或“昨天”', vi: 'Tìm theo chữ, tên hoặc “hôm qua”' },
  '글만': { en: 'Text only', ja: '文字だけ', 'zh-Hans': '仅文字', vi: 'Chỉ chữ' },
  '기간이 지난 {n}개를 바로 지웁니다. 되돌릴 수 없습니다. 고정한 것은 남습니다.': {
    en: '{n, plural, one {# older item} other {# older items}} will be deleted right away. This can’t be undone. Pinned items stay.',
    ja: '期間を過ぎた{n}件をすぐに削除します。元に戻せません。ピン留めしたものは残ります。',
    'zh-Hans': '将立即删除已到期的 {n} 项。此操作无法撤销。已置顶的会保留。',
    vi: 'Sẽ xóa ngay {n} mục quá hạn. Không thể hoàn tác. Mục đã ghim vẫn còn.'
  },
  '기록으로@@붙이기': { en: 'To note', ja: 'ノートへ', 'zh-Hans': '到笔记', vi: 'Ghi chú' },
  '기호가 없는 비밀번호는 그대로 남을 때가 많습니다.': {
    en: 'Passwords without symbols are often kept as is.',
    ja: '記号のないパスワードは、そのまま残ることがよくあります。',
    'zh-Hans': '没有符号的密码经常会原样保留。',
    vi: 'Mật khẩu không có ký hiệu thường bị giữ nguyên.'
  },
  '꺼져 있습니다. 켤 때 무엇이 남는지 먼저 보여 줍니다.': {
    en: 'It’s off. Before it turns on, you’ll see what is kept.',
    ja: 'オフです。オンにする前に、何が残るかを表示します。',
    'zh-Hans': '已关闭。开启前会先说明保留哪些内容。',
    vi: 'Đang tắt. Trước khi bật, bạn sẽ thấy những gì được giữ lại.'
  },
  '끄고 모두 지우기': { en: 'Turn off and delete all', ja: 'オフにしてすべて削除', 'zh-Hans': '关闭并全部删除', vi: 'Tắt và xóa tất cả' },
  '끄면 모은 것을 모두 지웁니다.': {
    en: 'Turning it off deletes everything collected.',
    ja: 'オフにすると履歴をすべて削除します。',
    'zh-Hans': '关闭后会删除所有已收集的内容。',
    vi: 'Khi tắt sẽ xóa mọi nội dung đã thu thập.'
  },
  '남기기@@클립보드': { en: 'Keep', ja: '残す', 'zh-Hans': '保留', vi: 'Giữ lại' },
  '내 계정으로 도는 다른 프로그램은 막지 못합니다.': {
    en: 'Other programs running under your account aren’t blocked.',
    ja: '自分のアカウントで動くほかのプログラムは防げません。',
    'zh-Hans': '无法阻止以您的账户运行的其他程序。',
    vi: 'Không chặn được chương trình khác chạy bằng tài khoản của bạn.'
  },
  '누르면 글쇠가 보임': { en: 'Hold to see keys', ja: '押すとキーを表示', 'zh-Hans': '按住显示按键', vi: 'Giữ để xem phím' },
  '다 걸러내지는 못합니다': { en: 'It can’t catch everything', ja: 'すべては除けません', 'zh-Hans': '无法全部过滤', vi: 'Không lọc được hết' },
  '다른 앱에서 복사하면 여기에 쌓입니다.': {
    en: 'Things you copy in other apps show up here.',
    ja: 'ほかのアプリでコピーすると、ここにたまります。',
    'zh-Hans': '在其他应用中复制的内容会显示在这里。',
    vi: 'Nội dung bạn sao chép ở ứng dụng khác sẽ hiện ở đây.'
  },
  '다른 앱에서 복사한 것을 모아 두었다가 다시 찾아 씁니다.': {
    en: 'Keeps what you copy in other apps so you can find it again.',
    ja: 'ほかのアプリでコピーしたものをためておき、あとで探して使います。',
    'zh-Hans': '保存在其他应用中复制的内容，方便以后查找使用。',
    vi: 'Giữ lại nội dung bạn sao chép ở ứng dụng khác để tìm dùng lại.'
  },
  '다른 앱에서 복사한 글, 표, 그림을 모아 두었다가 다시 찾아 씁니다. 지금은 꺼져 있습니다.': {
    en: 'Text, tables, and images you copy in other apps are kept so you can find them again. It’s off right now.',
    ja: 'ほかのアプリでコピーした文字、表、画像をためておき、あとで探して使えます。今はオフです。',
    'zh-Hans': '保存在其他应用中复制的文字、表格和图片，方便以后查找使用。目前已关闭。',
    vi: 'Chữ, bảng và ảnh bạn sao chép ở ứng dụng khác được giữ lại để tìm dùng lại. Hiện đang tắt.'
  },
  '다시 모으기': { en: 'Resume', ja: '再開', 'zh-Hans': '恢复收集', vi: 'Thu thập lại' },
  '다시 시작': { en: 'Restart', ja: '再開', 'zh-Hans': '重新开始', vi: 'Bắt đầu lại' },
  '다음 한 번만 빼기': { en: 'Skip the next copy', ja: '次の1回だけ除く', 'zh-Hans': '仅跳过下一次', vi: 'Bỏ qua lần sao chép tới' },
  '다음에 복사하는 것 하나는 남기지 않습니다.': {
    en: 'The next thing you copy won’t be kept.',
    ja: '次にコピーするもの1件は残しません。',
    'zh-Hans': '下一次复制的内容不会保留。',
    vi: 'Nội dung sao chép tiếp theo sẽ không được giữ lại.'
  },
  '담당 900101-1234567': { en: 'Contact 900101-1234567', ja: '担当 900101-1234567', 'zh-Hans': '负责人 900101-1234567', vi: 'Phụ trách 900101-1234567' },
  '되돌렸습니다.': { en: 'Undone.', ja: '元に戻しました。', 'zh-Hans': '已撤销。', vi: 'Đã hoàn tác.' },
  '두는 기간': { en: 'Keep for', ja: '残す期間', 'zh-Hans': '保留时间', vi: 'Thời gian giữ' },
  '두는 기간을 {to}로 줄일까요?': { en: 'Shorten the limit to {to}?', ja: '残す期間を{to}に短縮しますか?', 'zh-Hans': '要将保留时间缩短为 {to}吗？', vi: 'Rút ngắn thời gian giữ còn {to}?' },
  '모두 지우기…': { en: 'Clear all…', ja: 'すべてクリア…', 'zh-Hans': '全部清除…', vi: 'Xóa tất cả…' },
  '모두 지울까요?': { en: 'Clear everything?', ja: 'すべて消去しますか?', 'zh-Hans': '要全部清除吗？', vi: 'Xóa tất cả?' },
  '모두에서 찾기': { en: 'Search all types', ja: 'すべての種類で検索', 'zh-Hans': '在全部类型中搜索', vi: 'Tìm trong tất cả' },
  '모아 둔 것은 앱을 다시 켜면 지웁니다.': {
    en: 'What was collected is deleted the next time the app starts.',
    ja: '集めたものは、アプリを次に起動したときに削除します。',
    'zh-Hans': '下次启动应用时会删除已收集的内容。',
    vi: 'Những gì đã thu thập sẽ bị xóa vào lần khởi động ứng dụng sau.'
  },
  '모아 둔 것은 지우지 않았습니다.': {
    en: 'What was collected has not been deleted.',
    ja: '集めたものは削除していません。',
    'zh-Hans': '已收集的内容未删除。',
    vi: 'Những gì đã thu thập chưa bị xóa.'
  },
  '회사의 컴퓨터 담당자에게 알려 주세요. 파일 이름과 까닭은 ‘사내 모드 설정’에 있습니다.': {
    en: 'Tell your IT team. The file and the reason are in “Company mode settings”.',
    ja: '会社のIT担当者に知らせてください。ファイル名と理由は「社内モードの設定」にあります。',
    'zh-Hans': '请告知公司的 IT 人员。文件名和原因见“公司模式设置”。',
    vi: 'Hãy báo cho bộ phận IT của công ty. Tên tệp và lý do có trong “Cài đặt chế độ công ty”.'
  },
  '모아 둔 것을 고정한 것까지 모두 지우고 클립보드 모음을 끕니다. 되돌릴 수 없습니다.': {
    en: 'Deletes everything collected, including pinned items, and turns clipboard history off. This can’t be undone.',
    ja: 'ピン留めしたものも含めて集めたものをすべて削除し、クリップボード履歴をオフにします。元に戻せません。',
    'zh-Hans': '删除所有已收集的内容（包括已置顶的内容）并关闭剪贴板历史。无法恢复。',
    vi: 'Xóa mọi thứ đã thu thập, kể cả mục đã ghim, và tắt lịch sử bảng nhớ tạm. Không thể khôi phục.'
  },
  '모아 둔 것을 비우고 새로 시작할까요?': {
    en: 'Empty the saved items and start over?',
    ja: '保存したものを空にしてやり直しますか？',
    'zh-Hans': '要清空已保存的内容并重新开始吗？',
    vi: 'Xóa các mục đã lưu và bắt đầu lại?'
  },
  '모아 둔 것을 열지 못했습니다. 지금 복사하는 것은 앱을 끌 때까지만 둡니다.': {
    en: 'The saved items couldn’t be opened. What you copy now is kept only until you quit the app.',
    ja: '保存したものを開けませんでした。今コピーするものは、アプリを終了するまでだけ保持します。',
    'zh-Hans': '无法打开已保存的内容。现在复制的内容仅保留到退出应用为止。',
    vi: 'Không mở được những mục đã lưu. Nội dung sao chép lúc này chỉ được giữ cho đến khi bạn thoát ứng dụng.'
  },
  '모아 둔 것을 읽지 못해 켜지 않았습니다. 지운 것은 없습니다. 잠시 뒤 다시 해 주세요. ({why})': {
    en: 'Could not read your clips, so it was not turned on. Nothing was erased. Try again in a moment. ({why})',
    ja: '集めたものを読み取れなかったため、オンにしませんでした。何も消していません。少し待ってからもう一度お試しください。({why})',
    'zh-Hans': '无法读取收集的内容，因此未开启。没有删除任何内容。请稍后再试。({why})',
    vi: 'Không đọc được các mục đã lưu nên chưa bật. Chưa xóa gì cả. Hãy thử lại sau giây lát. ({why})'
  },
  '모아 둔 것을 옮기지 못했습니다. 지금 모은 것은 그대로 있습니다. 디스크를 확인한 뒤 다시 해 주세요. ({why})': {
    en: 'Couldn’t move what was collected. What you have now is still here. Check the disk and try again. ({why})',
    ja: '集めたものを移せませんでした。今あるものはそのまま残っています。ディスクを確認してからもう一度お試しください。（{why}）',
    'zh-Hans': '无法转存已收集的内容。当前的内容仍然保留。请检查磁盘后重试。（{why}）',
    vi: 'Không chuyển được những gì đã thu thập. Những gì đang có vẫn còn nguyên. Hãy kiểm tra ổ đĩa rồi thử lại. ({why})'
  },
  '모으기를 멈췄습니다. {n}분 뒤에 다시 모읍니다.': {
    en: 'Paused. Collecting resumes in {n} min.',
    ja: '一時停止中です。{n}分後に再開します。',
    'zh-Hans': '已暂停收集，{n} 分钟后恢复。',
    vi: 'Đã tạm dừng. Thu thập lại sau {n} phút.'
  },
  '모으는 동안에만 씁니다.': { en: 'Works only while collecting.', ja: '収集中だけ使います。', 'zh-Hans': '仅在收集时有效。', vi: 'Chỉ dùng khi đang thu thập.' },
  '모으는 중': { en: 'Collecting', ja: '収集中', 'zh-Hans': '正在收集', vi: 'Đang thu thập' },
  '모은 것': { en: 'Collected items', ja: '履歴', 'zh-Hans': '已收集的内容', vi: 'Nội dung đã thu thập' },
  '모은 것 모두 지우기…': { en: 'Delete everything collected…', ja: '集めたものをすべて削除…', 'zh-Hans': '删除所有已收集内容…', vi: 'Xóa tất cả đã thu thập…' },
  '무엇을 막았는지 알 수 없어 모으지 않습니다.': {
    en: 'Nothing is collected because it’s unknown what the policy blocks.',
    ja: '何を禁止しているか分からないため、収集しません。',
    'zh-Hans': '由于无法得知禁止了什么，因此不收集。',
    vi: 'Không thu thập vì không biết chính sách chặn những gì.'
  },
  '방금 복사한 것은 너무 커서 남기지 않았습니다. 글은 10만 자, 그림은 10MB까지입니다.': {
    en: 'What you just copied was too big to keep. The limits are 100,000 characters for text and 10 MB for images.',
    ja: '今コピーしたものは大きすぎるため残していません。文字は10万字、画像は10MBまでです。',
    'zh-Hans': '刚才复制的内容太大，未保留。文字最多 10 万字，图片最大 10MB。',
    vi: 'Nội dung vừa sao chép quá lớn nên không được giữ lại. Chữ tối đa 100.000 ký tự, ảnh tối đa 10 MB.'
  },
  '백업과 맞추기에 넣지 않고, 끄면 지웁니다. 윈도우의 그룹 정책이 클립보드 기록을 꺼 두었으면 켜지지 않습니다.': {
    en: 'It is not included in backups or sync and is deleted when turned off. It doesn’t turn on if Windows Group Policy has clipboard history turned off.',
    ja: 'バックアップと同期には含めず、オフにすると削除します。Windows のグループポリシーがクリップボードの履歴を無効にしている場合はオンになりません。',
    'zh-Hans': '不包含在备份和同步中，关闭时删除。如果 Windows 组策略已禁用剪贴板历史记录，则无法开启。',
    vi: 'Không đưa vào sao lưu và đồng bộ, và bị xóa khi tắt. Không bật được nếu chính sách nhóm của Windows đã tắt lịch sử bảng nhớ tạm.'
  },
  '번호를 가려서 남깁니다': { en: 'Kept, number redacted', ja: '番号を伏せて残します', 'zh-Hans': '遮盖号码后保留', vi: 'Che số rồi giữ lại' },
  '보낸 것은 보통 기록이라 백업과 맞추기에 들어갑니다.': {
    en: 'What you send becomes a normal note, so it is included in backups and sync.',
    ja: '送ったものは通常のノートになり、バックアップと同期に含まれます。',
    'zh-Hans': '发送的内容会成为普通笔记，包含在备份和同步中。',
    vi: 'Nội dung đã gửi là ghi chú thông thường nên có trong sao lưu và đồng bộ.'
  },
  '복사한 것 모으기': { en: 'Collect what I copy', ja: 'コピーしたものを収集', 'zh-Hans': '收集复制的内容', vi: 'Thu thập nội dung sao chép' },
  '복사한 것을 모아 둘까요?': { en: 'Keep a history of what you copy?', ja: 'コピーしたものを履歴に残しますか?', 'zh-Hans': '要保留复制过的内容吗？', vi: 'Giữ lại những gì bạn sao chép?' },
  '복사한 것을 알아채지 못하고 있어 모으기를 멈췄습니다.': {
    en: 'Collecting stopped because copies can’t be detected right now.',
    ja: 'コピーを検知できないため、収集を停止しました。',
    'zh-Hans': '目前无法检测到复制操作，已停止收集。',
    vi: 'Đã dừng thu thập vì hiện không nhận biết được thao tác sao chép.'
  },
  '복사할 수 없는 것입니다.': { en: 'This can’t be copied.', ja: 'コピーできないものです。', 'zh-Hans': '此内容无法复制。', vi: 'Không thể sao chép mục này.' },
  '복사했습니다. 붙일 곳에서 {key}를 누르세요': {
    en: 'Copied. Press {key} where you want it',
    ja: 'コピーしました。貼り付けたい場所で{key}を押してください',
    'zh-Hans': '已复制。请在需要的位置按 {key}',
    vi: 'Đã sao chép. Nhấn {key} ở nơi cần dán'
  },
  '비밀번호 앱이 표시한 것은 읽지 않고, 비밀번호로 보이는 것은 파일에 적지 않습니다. 다 걸러내지는 못합니다.': {
    en: 'Content marked by a password app is not read, and content that looks like a password is not written to a file. It can’t filter out everything.',
    ja: 'パスワード管理アプリが印を付けた内容は読み取らず、パスワードに見える内容はファイルに書きません。すべてを除外できるわけではありません。',
    'zh-Hans': '密码管理应用标记过的内容不会读取，看起来像密码的内容不会写入文件。无法过滤掉所有内容。',
    vi: 'Nội dung được ứng dụng quản lý mật khẩu đánh dấu sẽ không được đọc, nội dung giống mật khẩu sẽ không ghi vào tệp. Không thể lọc hết mọi thứ.'
  },
  '비밀번호 앱이 표시한 것은 읽지 않습니다.': {
    en: 'Anything a password manager marks isn’t read.',
    ja: 'パスワード管理アプリが印を付けたものは読みません。',
    'zh-Hans': '不读取密码管理器标记的内容。',
    vi: 'Không đọc nội dung trình quản lý mật khẩu đánh dấu.'
  },
  '비밀번호 앱이 표시해 둔 것은 읽지 않고 넘어갑니다.': {
    en: 'Things marked by a password manager are skipped without being read.',
    ja: 'パスワード管理アプリが印を付けたものは、読まずにスキップします。',
    'zh-Hans': '密码管理器标记过的内容会直接跳过，不会读取。',
    vi: 'Nội dung được trình quản lý mật khẩu đánh dấu sẽ được bỏ qua mà không đọc.'
  },
  '비밀번호로 보여 남기지 않았습니다': { en: 'Password-like, not kept', ja: 'パスワードのようなので未保存', 'zh-Hans': '疑似密码，未保留', vi: 'Giống mật khẩu, không giữ lại' },
  '비밀번호로 보이는 것은 파일에 적지 않습니다.': {
    en: 'Anything that looks like a password isn’t saved to a file.',
    ja: 'パスワードのようなものはファイルに書きません。',
    'zh-Hans': '疑似密码的内容不会写入文件。',
    vi: 'Không ghi vào tệp nội dung giống mật khẩu.'
  },
  '비밀번호로 보임': { en: 'Looks like a password', ja: 'パスワードの可能性', 'zh-Hans': '疑似密码', vi: 'Giống mật khẩu' },
  '비밀번호여도 그대로 남습니다': { en: 'Kept, even if it’s a password', ja: 'パスワードでもそのまま残ります', 'zh-Hans': '即使是密码也会原样保留', vi: 'Vẫn giữ nguyên, dù là mật khẩu' },
  '비우고 새로 시작': { en: 'Empty and start over', ja: '空にしてやり直す', 'zh-Hans': '清空并重新开始', vi: 'Xóa hết và bắt đầu lại' },
  '빈 줄': { en: 'Blank line', ja: '空行', 'zh-Hans': '空行', vi: 'Dòng trống' },
  '사이에 넣을 것': { en: 'Separator', ja: '間に入れるもの', 'zh-Hans': '分隔符', vi: 'Dấu ngăn cách' },
  '새 기록을 만들어 붙였습니다.': { en: 'Added to a new note.', ja: '新しいノートを作成して追加しました。', 'zh-Hans': '已新建笔记并附加。', vi: 'Đã thêm vào ghi chú mới.' },
  '서식은 빼고 글만 붙습니다.': {
    en: 'Only the text is added, without formatting.',
    ja: '書式を除いて文字だけ入ります。',
    'zh-Hans': '仅附加文字，不含格式。',
    vi: 'Chỉ thêm chữ, không kèm định dạng.'
  },
  '쉼표': { en: 'Comma', ja: 'カンマ', 'zh-Hans': '逗号', vi: 'Dấu phẩy' },
  '스니펫과 기록으로 보낸 것은 남습니다.': {
    en: 'Snippets and anything you sent to notes stay.',
    ja: 'スニペットと、ノートに送ったものは残ります。',
    'zh-Hans': '片段和已发送到笔记的内容会保留。',
    vi: 'Đoạn mẫu và những gì đã gửi vào ghi chú vẫn còn.'
  },
  '스니펫으로 저장': { en: 'Save as snippet', ja: 'スニペットとして保存', 'zh-Hans': '保存为片段', vi: 'Lưu thành đoạn mẫu' },
  '스니펫으로 저장…': { en: 'Save as snippet…', ja: 'スニペットとして保存…', 'zh-Hans': '保存为片段…', vi: 'Lưu thành đoạn mẫu…' },
  '앱을 끌 때까지만 둘까요?': { en: 'Keep only until you quit?', ja: 'アプリを終了するまでだけ残しますか?', 'zh-Hans': '仅保留到退出应用为止吗？', vi: 'Chỉ giữ đến khi thoát ứng dụng?' },
  '필요하면 회사의 컴퓨터 담당자에게 물어보세요.': { en: 'If you need it, ask your IT team.', ja: '必要な場合は、会社のIT担当者に確認してください。', 'zh-Hans': '如有需要，请咨询公司的 IT 人员。', vi: 'Nếu cần, hãy hỏi bộ phận IT của công ty.' },
  '스니펫으로 저장했습니다.': { en: 'Saved as a snippet.', ja: 'スニペットとして保存しました。', 'zh-Hans': '已保存为片段。', vi: 'Đã lưu thành đoạn mẫu.' },
  '스니펫은 백업과 맞추기에 들어갑니다. 클립보드 모음을 지우거나 꺼도 남습니다.': {
    en: 'Snippets are included in backups and syncing. They stay even if you clear or turn off clipboard history.',
    ja: 'スニペットはバックアップと同期に含まれます。クリップボード履歴を消したりオフにしたりしても残ります。',
    'zh-Hans': '片段会包含在备份和同步中。即使清除或关闭剪贴板历史，也会保留。',
    vi: 'Đoạn mẫu có trong bản sao lưu và đồng bộ. Vẫn còn dù bạn xóa hay tắt lịch sử bảng nhớ tạm.'
  },
  '아직 모은 것이 없습니다': { en: 'Nothing collected yet', ja: 'まだ何もありません', 'zh-Hans': '还没有收集内容', vi: 'Chưa có gì' },
  '암호를 푸는 열쇠를 읽지 못해 전에 모은 것을 비웠습니다. 되살릴 수 없습니다.': {
    en: 'The encryption key couldn’t be read, so your earlier history was cleared. It can’t be recovered.',
    ja: '暗号の鍵を読み取れなかったため、以前の履歴を消去しました。元に戻せません。',
    'zh-Hans': '无法读取加密密钥，之前收集的内容已清空，且无法恢复。',
    vi: 'Không đọc được khóa mã hóa nên lịch sử trước đây đã bị xóa. Không thể khôi phục.'
  },
  '앱을 끄면 지웁니다.': { en: 'They’re deleted when you quit the app.', ja: 'アプリを終了すると削除します。', 'zh-Hans': '退出应用后删除。', vi: 'Sẽ bị xóa khi thoát ứng dụng.' },
  '앱을 끌 때까지': { en: 'Until I quit', ja: '終了するまで', 'zh-Hans': '直到退出应用', vi: 'Đến khi thoát' },
  '앱을 다시 켤 때까지': { en: 'Until the app restarts', ja: 'アプリを再起動するまで', 'zh-Hans': '直到重新启动应用', vi: 'Đến khi mở lại ứng dụng' },
  '앱을 다시 켤 때까지 모으지 않습니다.': {
    en: 'Paused until you restart the app.',
    ja: 'アプリを再起動するまで一時停止します。',
    'zh-Hans': '在重新启动应用之前不会收集。',
    vi: 'Tạm dừng cho đến khi mở lại ứng dụng.'
  },
  '앱이 켜져 있을 때만 모으고 지웁니다. 앱을 켜지 않으면 기간이 지나도 남아 있습니다. 메모리를 100MB까지 더 씁니다.': {
    en: 'It collects and deletes only while the app is running, so items can outlast the limit if you don’t open the app. It uses up to 100 MB more memory.',
    ja: 'アプリの起動中だけ収集と削除をします。アプリを開かなければ、期間を過ぎても残ります。メモリを最大100MB多く使います。',
    'zh-Hans': '仅在应用运行时收集和删除。如果不打开应用，到期后内容仍会保留。最多多占用 100MB 内存。',
    vi: 'Chỉ thu thập và xóa khi ứng dụng đang chạy. Nếu không mở ứng dụng, nội dung quá hạn vẫn còn. Dùng thêm tối đa 100 MB bộ nhớ.'
  },
  '앱이 켜져 있을 때만 모읍니다. 메모리를 100MB까지 더 씁니다.': {
    en: 'It collects only while the app is running, and uses up to 100 MB more memory.',
    ja: 'アプリの起動中だけ収集します。メモリを最大100MB多く使います。',
    'zh-Hans': '仅在应用运行时收集。最多多占用 100MB 内存。',
    vi: 'Chỉ thu thập khi ứng dụng đang chạy. Dùng thêm tối đa 100 MB bộ nhớ.'
  },
  '어느 기록에 붙일까요?': { en: 'Add to which note?', ja: 'どのノートに追加しますか?', 'zh-Hans': '要附加到哪条笔记？', vi: 'Thêm vào ghi chú nào?' },
  '언제든 끌 수 있고, 끄면 모두 지웁니다.': {
    en: 'You can turn it off anytime. That deletes everything.',
    ja: 'いつでもオフにでき、オフにするとすべて削除します。',
    'zh-Hans': '可随时关闭，关闭后会全部删除。',
    vi: 'Có thể tắt bất cứ lúc nào. Khi tắt sẽ xóa tất cả.'
  },
  '여는 단축키': { en: 'Shortcut to open', ja: '開くショートカット', 'zh-Hans': '打开的快捷键', vi: 'Phím tắt để mở' },
  '여러 개': { en: 'Select several', ja: '複数選択', 'zh-Hans': '多选', vi: 'Chọn nhiều' },
  '열지 못한 것은 고정한 것까지 모두 지워지고 되돌릴 수 없습니다.': {
    en: 'Everything that couldn’t be opened, including pinned items, will be deleted. This can’t be undone.',
    ja: '開けなかったものは、ピン留めしたものも含めてすべて削除され、元に戻せません。',
    'zh-Hans': '无法打开的内容（包括已置顶的）将全部删除，且无法恢复。',
    vi: 'Mọi mục không mở được, kể cả mục đã ghim, sẽ bị xóa và không thể khôi phục.'
  },
  '예: 인사': { en: 'e.g. hello', ja: '例: あいさつ', 'zh-Hans': '例如：问候', vi: 'Ví dụ: chào' },
  '오늘 {n}번 넘어감': { en: '{n} skipped today', ja: '今日{n}件スキップ', 'zh-Hans': '今天跳过 {n} 次', vi: 'Hôm nay bỏ qua {n}' },
  '오늘 일지에 적습니다.': { en: 'It’s added to today’s journal.', ja: '今日の日誌に書き込みます。', 'zh-Hans': '将写入今日日志。', vi: 'Sẽ ghi vào nhật ký hôm nay.' },
  '오늘 일지에 할 일로 적었습니다.': {
    en: 'Added to today’s journal as a task.',
    ja: '今日の日誌にタスクとして書きました。',
    'zh-Hans': '已作为待办写入今日日志。',
    vi: 'Đã ghi vào nhật ký hôm nay thành việc cần làm.'
  },
  '옮겨 적는 일이 많아 처음에는 가리지 않습니다.': {
    en: 'Off at first, because they’re often copied for work.',
    ja: '書き写すことが多いため、初期設定では伏せません。',
    'zh-Hans': '因工作中常需复制，默认不遮盖。',
    vi: 'Mặc định không che vì thường cần sao chép khi làm việc.'
  },
  '원래 번호는 남기지 않았습니다. 복사하면 가린 글이 들어갑니다.': {
    en: 'The original number wasn’t kept. Copying gives you the redacted text.',
    ja: '元の番号は残していません。コピーすると伏せた文字が入ります。',
    'zh-Hans': '未保留原号码。复制得到的是遮盖后的文字。',
    vi: 'Không giữ số gốc. Khi sao chép, bạn nhận được chữ đã che.'
  },
  '윈도우의 회사 정책을 읽을 수 없어 켜지 않았습니다. 회사의 컴퓨터 담당자에게 물어보세요.': {
    en: 'Windows company policy couldn’t be read, so it wasn’t turned on. Ask your IT team.',
    ja: 'Windowsの会社ポリシーを読み取れないため、オンにしませんでした。会社のIT担当者に確認してください。',
    'zh-Hans': '无法读取 Windows 的公司策略，因此未开启。请咨询公司的 IT 人员。',
    vi: 'Không đọc được chính sách công ty trên Windows nên chưa bật. Hãy hỏi bộ phận IT của công ty.'
  },
  '이 컴퓨터에만 암호로 바꿔 둡니다. 백업과 맞추기에 넣지 않고, 다른 컴퓨터나 다른 사용자는 읽지 못합니다.': {
    en: 'It’s stored encrypted, only on this computer. It isn’t in backups or syncing, and other computers and users can’t read it.',
    ja: 'このパソコンだけに暗号化して保存します。バックアップと同期には含めず、ほかのパソコンやほかのユーザーは読めません。',
    'zh-Hans': '仅加密保存在此电脑上。不包含在备份和同步中，其他电脑和其他用户无法读取。',
    vi: 'Chỉ lưu trên máy tính này và được mã hóa. Không có trong bản sao lưu hay đồng bộ, máy tính và người dùng khác không đọc được.'
  },
  '이 컴퓨터에서는 암호를 쓸 수 없어 파일로 남기지 않습니다. 앱을 끄면 모두 지워집니다.': {
    en: 'Encryption isn’t available on this computer, so nothing is saved to files. Everything is deleted when you quit the app.',
    ja: 'このパソコンでは暗号化が使えないため、ファイルには残しません。アプリを終了するとすべて消えます。',
    'zh-Hans': '此电脑无法使用加密，因此不会保存为文件。退出应用后将全部删除。',
    vi: 'Máy tính này không dùng được mã hóa nên không lưu thành tệp. Khi thoát ứng dụng, mọi thứ sẽ bị xóa.'
  },
  '이름 붙이기': { en: 'Name it', ja: '名前を付ける', 'zh-Hans': '命名', vi: 'Đặt tên' },
  '이름 붙이기…': { en: 'Name it…', ja: '名前を付ける…', 'zh-Hans': '命名…', vi: 'Đặt tên…' },
  '전에 모은 것이 있었다면 모두 지웠습니다.': {
    en: 'Anything collected before was deleted.',
    ja: '以前の履歴があった場合は、すべて削除しました。',
    'zh-Hans': '如果之前有收集的内容，已全部删除。',
    vi: 'Nội dung thu thập trước đây (nếu có) đã bị xóa hết.'
  },
  '줄바꿈': { en: 'New line', ja: '改行', 'zh-Hans': '换行', vi: 'Xuống dòng' },
  '줄이기@@기간': { en: 'Shorten', ja: '短くする', 'zh-Hans': '缩短', vi: 'Rút ngắn' },
  '줄임말': { en: 'Shortcut word', ja: '短縮語', 'zh-Hans': '缩写', vi: 'Từ viết tắt' },
  '지금 지우기': { en: 'Delete now', ja: '今すぐ削除', 'zh-Hans': '立即删除', vi: 'Xóa ngay' },
  '지난 것은 앱이 켜져 있을 때 지웁니다. 고정한 것은 남습니다.': {
    en: 'Older items are deleted while the app is running. Pinned items stay.',
    ja: '期間を過ぎたものは、アプリの起動中に削除します。ピン留めしたものは残ります。',
    'zh-Hans': '到期内容会在应用运行时删除，已置顶的会保留。',
    vi: 'Mục quá hạn được xóa khi ứng dụng đang chạy. Mục đã ghim vẫn còn.'
  },
  '지우기와 설정': { en: 'Delete and settings', ja: '削除と設定', 'zh-Hans': '删除和设置', vi: 'Xóa và cài đặt' },
  '찾은 것이 없습니다': { en: 'Nothing found', ja: '見つかりませんでした', 'zh-Hans': '未找到内容', vi: 'Không tìm thấy gì' },
  '처음에는 꺼져 있습니다. 사용자가 켜면 다른 앱에서 복사한 글, 표, 그림을 이 사용자의 앱 폴더 아래 Clips에 암호로 바꿔 두고, 정한 기간(1일, 7일, 30일)이 지나면 지웁니다. 고정한 것은 남습니다. ‘앱을 끌 때까지’를 고르면 파일을 만들지 않습니다.': {
    en: 'Off at first. When the user turns it on, text, tables and pictures copied in other apps are kept encrypted in Clips under this user’s app folder and deleted after the chosen period (1, 7 or 30 days). Pinned items stay. With “Until you quit” no files are made.',
    ja: '最初はオフです。ユーザーがオンにすると、ほかのアプリでコピーしたテキスト、表、画像を、このユーザーのアプリフォルダー内の Clips に暗号化して保存し、指定した期間（1日、7日、30日）が過ぎると削除します。ピン留めしたものは残ります。「アプリを終了するまで」を選ぶとファイルを作りません。',
    'zh-Hans': '默认关闭。用户开启后，在其他应用中复制的文本、表格和图片会加密保存在该用户应用文件夹下的 Clips 中，超过所选期限（1天、7天、30天）后删除。已置顶的内容会保留。选择“直到退出应用”时不创建文件。',
    vi: 'Ban đầu đang tắt. Khi người dùng bật, văn bản, bảng và hình ảnh sao chép ở ứng dụng khác được mã hóa và lưu trong Clips thuộc thư mục ứng dụng của người dùng này, rồi bị xóa sau thời hạn đã chọn (1, 7 hoặc 30 ngày). Mục đã ghim vẫn còn. Nếu chọn “Đến khi thoát ứng dụng” thì không tạo tệp.'
  },
  '최근 10분 지우기': { en: 'Delete last 10 minutes', ja: '直近10分を削除', 'zh-Hans': '删除最近 10 分钟', vi: 'Xóa 10 phút gần đây' },
  '최근 1시간 지우기': { en: 'Delete last hour', ja: '直近1時間を削除', 'zh-Hans': '删除最近 1 小时', vi: 'Xóa 1 giờ gần đây' },
  '켜기': { en: 'Turn on', ja: 'オンにする', 'zh-Hans': '开启', vi: 'Bật' },
  '켜기…': { en: 'Turn on…', ja: 'オンにする…', 'zh-Hans': '开启…', vi: 'Bật…' },
  '클립보드 모으기 멈추기': { en: 'Pause clipboard history', ja: 'クリップボードの収集を一時停止', 'zh-Hans': '暂停收集剪贴板', vi: 'Tạm dừng thu thập bảng nhớ tạm' },
  '클립보드 모으기 멈춤': { en: 'Clipboard history paused', ja: 'クリップボードの収集を停止中', 'zh-Hans': '剪贴板收集已暂停', vi: 'Đã tạm dừng thu thập bảng nhớ tạm' },
  '클립보드 모으기 멈춤 · {n}분 남음': {
    en: 'Clipboard paused · {n} min left',
    ja: 'クリップボードの収集を停止中 · 残り{n}分',
    'zh-Hans': '已暂停收集剪贴板 · 剩余 {n} 分钟',
    vi: 'Tạm dừng thu thập bảng nhớ tạm · còn {n} phút'
  },
  '클립보드 모으는 중': { en: 'Collecting clipboard', ja: 'クリップボードを収集中', 'zh-Hans': '正在收集剪贴板', vi: 'Đang thu thập bảng nhớ tạm' },
  '클립보드 모음': { en: 'Clipboard history', ja: 'クリップボード履歴', 'zh-Hans': '剪贴板历史', vi: 'Lịch sử bảng nhớ tạm' },
  '클립보드 모음 열기': { en: 'Open clipboard history', ja: 'クリップボード履歴を開く', 'zh-Hans': '打开剪贴板历史', vi: 'Mở lịch sử bảng nhớ tạm' },
  '클립보드 모음에서 찾기': { en: 'Search clipboard history', ja: 'クリップボード履歴を検索', 'zh-Hans': '搜索剪贴板历史', vi: 'Tìm trong lịch sử bảng nhớ tạm' },
  '클립보드 모음을 끌까요?': { en: 'Turn off clipboard history?', ja: 'クリップボード履歴をオフにしますか?', 'zh-Hans': '要关闭剪贴板历史吗？', vi: 'Tắt lịch sử bảng nhớ tạm?' },
  '클립보드 복사 붙여넣기 모음 clipboard': {
    en: 'clipboard copy paste history',
    ja: 'クリップボード コピー 貼り付け 履歴 clipboard',
    'zh-Hans': '剪贴板 复制 粘贴 历史 clipboard',
    vi: 'bảng nhớ tạm sao chép dán lịch sử clipboard'
  },
  '클립보드에 넣지 못했습니다. 잠시 뒤 다시 해 주세요.': {
    en: 'Couldn’t copy to the clipboard. Try again in a moment.',
    ja: 'クリップボードにコピーできませんでした。しばらくしてからもう一度お試しください。',
    'zh-Hans': '无法写入剪贴板。请稍后再试。',
    vi: 'Không chép được vào bảng nhớ tạm. Hãy thử lại sau giây lát.'
  },
  '탭@@글쇠': { en: 'Tab', ja: 'タブ', 'zh-Hans': '制表符', vi: 'Tab' },
  '파일로 남기지 않습니다. 앱을 끄면 고정한 것까지 모두 지워집니다.': {
    en: 'Nothing is saved to files. Quitting the app deletes everything, including pinned items.',
    ja: 'ファイルには残しません。アプリを終了すると、ピン留めしたものもすべて消えます。',
    'zh-Hans': '不会保存为文件。退出应用后，包括已置顶的内容在内将全部删除。',
    vi: 'Không lưu thành tệp. Khi thoát ứng dụng, mọi thứ sẽ bị xóa, kể cả mục đã ghim.'
  },
  '파일에 적지 않고 가려 두었습니다. {n}분 뒤에 지웁니다. 비밀번호가 아니면 남길 수 있습니다.': {
    en: 'It’s hidden and not saved to a file. It’s deleted in {n} min. If it isn’t a password, you can keep it.',
    ja: 'ファイルには書かず、隠してあります。{n}分後に削除します。パスワードでなければ残せます。',
    'zh-Hans': '已隐藏且未写入文件，{n} 分钟后删除。如果不是密码，可以保留。',
    vi: 'Đã ẩn và không ghi vào tệp. Sẽ xóa sau {n} phút. Nếu không phải mật khẩu, bạn có thể giữ lại.'
  },
  '표는 표로 붙습니다.': { en: 'Tables stay tables.', ja: '表は表のまま入ります。', 'zh-Hans': '表格会保持表格形式。', vi: 'Bảng vẫn giữ dạng bảng.' },
  '할 일로@@클립보드': { en: 'To task', ja: 'タスクへ', 'zh-Hans': '到待办', vi: 'Việc' },
  '회사 정책 파일을 읽지 못했습니다': {
    en: 'Couldn’t read the company policy file',
    ja: '会社のポリシーファイルを読み取れませんでした',
    'zh-Hans': '无法读取公司策略文件',
    vi: 'Không đọc được tệp chính sách công ty'
  },
  '회사 정책이 클립보드 모음을 껐습니다': {
    en: 'Company policy has turned off clipboard history',
    ja: '会社のポリシーでクリップボード履歴がオフです',
    'zh-Hans': '公司策略已关闭剪贴板历史',
    vi: 'Chính sách công ty đã tắt lịch sử bảng nhớ tạm'
  },
  '회사 정책이 화면 캡처를 꺼 두어 그림은 모으지 않습니다.': {
    en: 'Company policy has turned off screen capture, so pictures aren’t collected.',
    ja: '会社のポリシーで画面キャプチャがオフのため、画像は収集しません。',
    'zh-Hans': '公司策略已关闭屏幕截图，因此不收集图片。',
    vi: 'Chính sách công ty đã tắt chụp màn hình nên không thu thập hình ảnh.'
  },
  '회사 정책이 화면 캡처를 꺼 두어서, 복사한 그림도 남기지 않습니다.': {
    en: 'Company policy has turned off screen capture, so copied images aren’t kept either.',
    ja: '会社のポリシーで画面キャプチャがオフのため、コピーした画像も残しません。',
    'zh-Hans': '公司策略已关闭截图，因此复制的图片也不会保留。',
    vi: 'Chính sách công ty đã tắt chụp màn hình nên ảnh sao chép cũng không được giữ lại.'
  },
  '회사 컴퓨터라면 클립보드를 모아도 되는지 먼저 확인하세요.': {
    en: 'On a work computer, check first whether this is allowed.',
    ja: '会社のパソコンでは、履歴を残してよいか先に確認してください。',
    'zh-Hans': '如果是公司电脑，请先确认是否允许保留剪贴板内容。',
    vi: 'Nếu là máy tính công ty, hãy hỏi trước xem có được phép không.'
  },
  '회사가 막았는지 확인하지 못했습니다': {
    en: 'Couldn’t check whether your company blocks this',
    ja: '会社の制限を確認できませんでした',
    'zh-Hans': '无法确认公司是否禁止',
    vi: 'Không kiểm tra được công ty có chặn hay không'
  },
  '회사가 막은 일이라 이 앱에서도 켜지 않습니다. 필요하면 회사의 컴퓨터 담당자에게 물어보세요.': {
    en: 'Because your company blocks it, it stays off in this app too. If you need it, ask your IT team.',
    ja: '会社が制限しているため、このアプリでもオンにしません。必要な場合は、会社のIT担当者に確認してください。',
    'zh-Hans': '由于公司已禁止，本应用也不会开启。如有需要，请咨询公司的 IT 人员。',
    vi: 'Vì công ty đã chặn nên ứng dụng này cũng không bật. Nếu cần, hãy hỏi bộ phận IT của công ty.'
  },
  '회사가 윈도우의 클립보드 기록을 꺼 두었습니다': {
    en: 'Your company has turned off Windows clipboard history',
    ja: '会社がWindowsのクリップボードの履歴をオフにしています',
    'zh-Hans': '公司已关闭 Windows 剪贴板历史记录',
    vi: 'Công ty đã tắt lịch sử bảng nhớ tạm của Windows'
  },
  '회의는 3시, 3층입니다': { en: 'Meeting at 3, 3rd floor', ja: '会議は3時、3階です', 'zh-Hans': '会议 3 点，在 3 楼', vi: 'Họp lúc 3 giờ, tầng 3' },
  '휴대전화 번호도 가리기': { en: 'Redact mobile numbers too', ja: '携帯電話番号も伏せる', 'zh-Hans': '也遮盖手机号码', vi: 'Che cả số di động' },
  '전에 모은 것을 지우고 켤까요?': {
    en: 'Delete what was collected before and turn on?', ja: '以前に集めたものを削除してオンにしますか？', 'zh-Hans': '要删除之前收集的内容并开启吗？',
    vi: 'Xóa những gì đã gom trước đây rồi bật?'
  },
  '지금 데이터에서 모은 것이 아닌 클립보드 모음이 이 컴퓨터에 남아 있습니다. 데이터 폴더를 바꿨거나 백업을 복원한 뒤일 수 있습니다. 켜면 고정한 것까지 모두 지워지며 되돌릴 수 없습니다.': {
    en: 'This computer still holds a clipboard history that was not collected with the current data, for example after changing the data folder or restoring a backup. Turning it on deletes all of it, pinned items included, and this cannot be undone.', ja: '今のデータで集めたものではないクリップボード履歴がこのコンピューターに残っています。データフォルダーを変えたか、バックアップを復元した後かもしれません。オンにするとピン留めしたものも含めてすべて削除され、元に戻せません。', 'zh-Hans': '这台电脑上还留有并非用当前数据收集的剪贴板记录，可能是更换了数据文件夹或恢复过备份。开启后包括固定项在内会全部删除，且无法撤销。',
    vi: 'Máy này còn lịch sử bảng nhớ tạm không được gom bằng dữ liệu hiện tại, có thể do đã đổi thư mục dữ liệu hoặc khôi phục bản sao lưu. Bật lên sẽ xóa tất cả, kể cả mục đã ghim, và không thể hoàn tác.'
  },
  '지우고 켜기': {
    en: 'Delete and turn on', ja: '削除してオンにする', 'zh-Hans': '删除并开启',
    vi: 'Xóa rồi bật'
  }
} as const satisfies TextTable
