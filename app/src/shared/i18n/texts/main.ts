import type { TextTable } from '.'

export default {
  '기록과 첨부': { en: 'Notes and attachments', ja: 'ノートと添付ファイル', 'zh-Hans': '笔记和附件', vi: 'Ghi chú và tệp đính kèm' },
  '창 상태, 도구의 최근 작업, 로그': { en: 'Window state, recent tool work, logs', ja: 'ウィンドウの状態、ツールの最近の作業、ログ', 'zh-Hans': '窗口状态、工具的最近工作、运行日志', vi: 'Trạng thái cửa sổ, việc gần đây của công cụ, log' },
  '{name}: 회사 정책으로 쓸 수 없습니다.': {
    en: '{name}: not available because of company policy.',
    ja: '{name}: 会社のポリシーにより使えません。',
    'zh-Hans': '{name}：因公司策略而无法使用。',
    vi: '{name}: không dùng được do chính sách công ty.'
  },
  ' 문의: {contact}': { en: ' Contact: {contact}', ja: '問い合わせ先: {contact}', 'zh-Hans': '联系人：{contact}', vi: ' Liên hệ: {contact}' },
  '보안 요약 저장': { en: 'Save security summary', ja: 'セキュリティの概要を保存', 'zh-Hans': '保存安全摘要', vi: 'Lưu bản tóm tắt bảo mật' },
  'DotMemo 보안 요약': { en: 'DotMemo security summary', ja: 'DotMemoのセキュリティの概要', 'zh-Hans': 'DotMemo 安全摘要', vi: 'Tóm tắt bảo mật DotMemo' },
  '오픈소스 라이선스 저장': { en: 'Save open source licenses', ja: 'オープンソースライセンスを保存', 'zh-Hans': '保存开源许可证', vi: 'Lưu giấy phép mã nguồn mở' },
  'DotMemo 오픈소스 라이선스': { en: 'DotMemo open source licenses', ja: 'DotMemoのオープンソースライセンス', 'zh-Hans': 'DotMemo 开源许可证', vi: 'Giấy phép mã nguồn mở DotMemo' },
  'BSD-3-Clause 외': { en: 'BSD-3-Clause and others', ja: 'BSD-3-Clause ほか', 'zh-Hans': 'BSD-3-Clause 等', vi: 'BSD-3-Clause và các giấy phép khác' },
  'Chromium과 그 안에 든 라이브러리(FFmpeg, V8, Skia 등)의 고지는 양이 많아 파일로 함께 들어 있습니다.': {
    en: 'The notices for Chromium and the libraries in it (FFmpeg, V8, Skia and others) are long, so they come with the app as a file.',
    ja: 'Chromiumと、それに含まれるライブラリ (FFmpeg、V8、Skiaなど) の告知は分量が多いため、ファイルとして同梱しています。',
    'zh-Hans': 'Chromium 及其所含的库（FFmpeg、V8、Skia 等）的声明篇幅很长，因此以文件形式随应用附带。',
    vi: 'Thông báo của Chromium và các thư viện bên trong (FFmpeg, V8, Skia…) rất dài nên được kèm theo ứng dụng dưới dạng tệp.'
  },
  '파일을 열지 못했습니다.': { en: 'Couldn’t open the file.', ja: 'ファイルを開けませんでした。', 'zh-Hans': '无法打开文件。', vi: 'Không mở được tệp.' },
  '파일을 열지 못했습니다 ({code})': { en: 'Couldn’t open the file ({code})', ja: 'ファイルを開けませんでした ({code})', 'zh-Hans': '无法打开文件 ({code})', vi: 'Không mở được tệp ({code})' },
  '파일이 너무 큽니다': { en: 'The file is too large', ja: 'ファイルが大きすぎます', 'zh-Hans': '文件太大', vi: 'Tệp quá lớn' },
  'JSON 형식이 아닙니다': { en: 'The file isn’t in JSON format', ja: 'JSON形式ではありません', 'zh-Hans': '文件不是 JSON 格式', vi: 'Tệp không đúng định dạng JSON' },
  '\'{path}\' 항목이 올바르지 않습니다': { en: 'The entry “{path}” isn’t valid', ja: '項目「{path}」が正しくありません', 'zh-Hans': '“{path}”项无效', vi: 'Mục “{path}” không hợp lệ' },
  '전체@@정책': { en: 'whole file', ja: '全体', 'zh-Hans': '整个文件', vi: 'toàn bộ tệp' },
  '본문에서 이 할 일을 찾지 못했습니다. 기록을 열어 확인하세요.': {
    en: 'Couldn’t find this task in the text. Open the note to check.',
    ja: '本文にこのタスクが見つかりませんでした。ノートを開いて確認してください。',
    'zh-Hans': '在正文中找不到这项待办。请打开笔记确认。',
    vi: 'Không tìm thấy việc này trong nội dung. Hãy mở ghi chú để kiểm tra.'
  },
  '본문에서 고른 할 일을 찾지 못했습니다. 기록을 열어 확인하세요.': {
    en: 'Couldn’t find the selected tasks in the text. Open the note to check.',
    ja: '選択したタスクが本文に見つかりませんでした。ノートを開いて確認してください。',
    'zh-Hans': '在正文中找不到所选待办。请打开笔记确认。',
    vi: 'Không tìm thấy các việc đã chọn trong nội dung. Hãy mở ghi chú để kiểm tra.'
  },
  '지난 회의: {link}': { en: 'Last meeting: {link}', ja: '前回の会議: {link}', 'zh-Hans': '上次会议：{link}', vi: 'Cuộc họp trước: {link}' },
  '옮길 기록이 잠겨 있습니다. 잠금을 해제한 뒤 다시 하세요.': {
    en: 'The note to move to is locked. Unlock it and try again.',
    ja: '移動先のノートがロックされています。ロックを解除してからやり直してください。',
    'zh-Hans': '目标笔记已锁定。请解除锁定后重试。',
    vi: 'Ghi chú đích đang bị khóa. Hãy mở khóa rồi thử lại.'
  },
  '옮길 할 일을 본문에서 찾지 못했습니다. 창을 닫고 다시 골라 주세요.': {
    en: 'Couldn’t find the tasks to move in the text. Close this window and select them again.',
    ja: '移動するタスクが本文に見つかりませんでした。ウィンドウを閉じて選び直してください。',
    'zh-Hans': '在正文中找不到要移动的待办。请关闭窗口后重新选择。',
    vi: 'Không tìm thấy các việc cần chuyển trong nội dung. Hãy đóng cửa sổ rồi chọn lại.'
  },
  '‘{name}’에서 이 데이터 폴더를 쓰고 있습니다': { en: '“{name}” is using this data folder', ja: '「{name}」がこのデータフォルダーを使用しています', 'zh-Hans': '“{name}”正在使用此数据文件夹', vi: '“{name}” đang dùng thư mục dữ liệu này' },
  '그래도 열어 두기': { en: 'Keep open anyway', ja: 'それでも開いておく', 'zh-Hans': '仍然保持打开', vi: 'Vẫn mở' },
  '두 컴퓨터에서 함께 열면 한쪽에서 쓴 기록이 사라질 수 있습니다. 다른 컴퓨터의 DotMemo를 끝내고 동기화가 끝난 뒤 여세요.\n\n두 컴퓨터를 함께 쓰려면 설정의 ‘두 컴퓨터 맞추기’를 켜세요.': {
    en: 'If you open it on two computers at once, notes written on one of them can be lost. Quit DotMemo on the other computer, wait until syncing finishes, and then open it here.\n\nTo use two computers together, turn on “Sync two computers” in Settings.',
    ja: '2台のパソコンで同時に開くと、片方で書いたノートが消えることがあります。もう一方のDotMemoを終了し、同期が終わってから開いてください。\n\n2台で一緒に使うには、設定の「2台のパソコンを同期」をオンにしてください。',
    'zh-Hans': '在两台电脑上同时打开，可能会丢失其中一台写下的笔记。请退出另一台电脑上的 DotMemo，等同步完成后再打开。\n\n要在两台电脑上一起使用，请在设置中开启“同步两台电脑”。',
    vi: 'Nếu mở cùng lúc trên hai máy tính, ghi chú viết trên một máy có thể bị mất. Hãy thoát DotMemo trên máy kia, đợi đồng bộ xong rồi mở ở đây.\n\nĐể dùng cả hai máy, hãy bật “Đồng bộ hai máy tính” trong Cài đặt.'
  },
  '앱 끝내기': { en: 'Quit app', ja: 'アプリを終了', 'zh-Hans': '退出应用', vi: 'Thoát ứng dụng' },
  'DotMemo를 시작할 수 없습니다': { en: 'Couldn’t start DotMemo', ja: 'DotMemoを起動できません', 'zh-Hans': '无法启动 DotMemo', vi: 'Không khởi động được DotMemo' },
  '데이터는 변경되지 않았습니다.': { en: 'Your data hasn’t been changed.', ja: 'データは変更されていません。', 'zh-Hans': '数据没有改动。', vi: 'Dữ liệu không bị thay đổi.' },
  '구현되지 않은 기능입니다: {key}': { en: 'This feature isn’t implemented: {key}', ja: '実装されていない機能です: {key}', 'zh-Hans': '此功能尚未实现：{key}', vi: 'Tính năng này chưa được xây dựng: {key}' },
  '앱이 잠겨 있습니다.': { en: 'The app is locked.', ja: 'アプリはロックされています。', 'zh-Hans': '应用已锁定。', vi: 'Ứng dụng đang bị khóa.' },
  '‘{name}’ 파일이 다른 프로그램에서 열려 있습니다. 닫은 뒤 다시 하세요.': {
    en: '“{name}” is open in another program. Close it and try again.',
    ja: '「{name}」は別のプログラムで開かれています。閉じてからもう一度お試しください。',
    'zh-Hans': '“{name}”已在其他程序中打开。请关闭后重试。',
    vi: '“{name}” đang được mở trong chương trình khác. Hãy đóng lại rồi thử lại.'
  },
  '‘{name}’ 파일을 읽거나 옮길 권한이 없습니다.': {
    en: 'You don’t have permission to read or move “{name}”.',
    ja: '「{name}」を読み取ったり移動したりする権限がありません。',
    'zh-Hans': '没有读取或移动“{name}”的权限。',
    vi: 'Không có quyền đọc hoặc di chuyển “{name}”.'
  },
  '‘{fileName}’ 외 {n}개 파일': {
    en: '“{fileName}” and {n, plural, one {# other file} other {# other files}}',
    ja: '「{fileName}」ほか{n}件のファイル',
    'zh-Hans': '“{fileName}”及另外 {n} 个文件',
    vi: '“{fileName}” và {n} tệp khác'
  },
  '‘{fileName}’ 파일': { en: '“{fileName}”', ja: '「{fileName}」', 'zh-Hans': '“{fileName}”', vi: '“{fileName}”' },
  '{what}이 다른 프로그램에서 열려 있습니다. 닫으면 이어서 맞춥니다. 나머지는 맞췄습니다.': {
    en: 'Open in another program: {what}. Syncing continues when you close it there. Everything else is synced.',
    ja: '{what}が別のプログラムで開かれています。閉じると続けて同期します。ほかはすべて同期しました。',
    'zh-Hans': '{what}已在其他程序中打开。关闭后将继续同步。其余内容已同步。',
    vi: '{what} đang được mở trong chương trình khác. Khi đóng lại, việc đồng bộ sẽ tiếp tục. Phần còn lại đã đồng bộ xong.'
  },
  '{what}을 읽거나 옮길 권한이 없습니다. 나머지는 맞췄습니다.': {
    en: 'You don’t have permission to read or move {what}. Everything else is synced.',
    ja: '{what}を読み取ったり移動したりする権限がありません。ほかはすべて同期しました。',
    'zh-Hans': '没有读取或移动{what}的权限。其余内容已同步。',
    vi: 'Không có quyền đọc hoặc di chuyển {what}. Phần còn lại đã đồng bộ xong.'
  },
  'DotMemo는 밖으로 연결하지 않습니다: {to}': {
    en: 'DotMemo doesn’t make outside connections: {to}',
    ja: 'DotMemoは外部に接続しません: {to}',
    'zh-Hans': 'DotMemo 不会连接外部：{to}',
    vi: 'DotMemo không kết nối ra bên ngoài: {to}'
  },
  '복사한 데이터베이스가 손상되었습니다.': { en: 'The copied database is damaged.', ja: 'コピーしたデータベースが破損しています。', 'zh-Hans': '复制的数据库已损坏。', vi: 'Cơ sở dữ liệu vừa sao chép bị hỏng.' },
  '이미 사용 중인 폴더입니다.': { en: 'This folder is already in use.', ja: 'すでに使用中のフォルダーです。', 'zh-Hans': '此文件夹已在使用中。', vi: 'Thư mục này đang được dùng rồi.' },
  '지금 쓰는 데이터 폴더 안으로는 옮길 수 없습니다. 다른 폴더를 고르세요.': {
    en: 'You can’t move it into the current data folder. Choose a different folder.',
    ja: '現在のデータフォルダーの中には移動できません。別のフォルダーを選んでください。',
    'zh-Hans': '无法移到当前数据文件夹中。请选择其他文件夹。',
    vi: 'Không thể chuyển vào bên trong thư mục dữ liệu đang dùng. Hãy chọn thư mục khác.'
  },
  '고른 폴더의 snotion.db를 읽을 수 없습니다. 다른 폴더를 고르세요.': {
    en: 'Couldn’t read snotion.db in the folder you chose. Choose a different folder.',
    ja: '選んだフォルダーのsnotion.dbを読み取れません。別のフォルダーを選んでください。',
    'zh-Hans': '无法读取所选文件夹中的 snotion.db。请选择其他文件夹。',
    vi: 'Không đọc được snotion.db trong thư mục đã chọn. Hãy chọn thư mục khác.'
  },
  '고른 폴더에 쓸 수 없습니다. 권한을 확인하거나 다른 폴더를 고르세요. ({code})': {
    en: 'Couldn’t write to the folder you chose. Check its permissions or choose a different folder. ({code})',
    ja: '選んだフォルダーに書き込めません。権限を確認するか、別のフォルダーを選んでください。({code})',
    'zh-Hans': '无法写入所选文件夹。请检查权限或选择其他文件夹。（{code}）',
    vi: 'Không ghi được vào thư mục đã chọn. Hãy kiểm tra quyền hoặc chọn thư mục khác. ({code})'
  },
  '고른 폴더의 남은 공간이 부족합니다. {n}MB가 필요합니다.': {
    en: 'There isn’t enough free space in the folder you chose. {n} MB is needed.',
    ja: '選んだフォルダーの空き容量が足りません。{n}MB必要です。',
    'zh-Hans': '所选文件夹的剩余空间不足，需要 {n}MB。',
    vi: 'Thư mục đã chọn không còn đủ dung lượng trống. Cần {n} MB.'
  },
  '복사한 내용을 확인하는 중': { en: 'Checking the copied data', ja: 'コピーした内容を確認中', 'zh-Hans': '正在检查复制的内容', vi: 'Đang kiểm tra nội dung vừa sao chép' },
  '파일이 제대로 복사되지 않았습니다: {rel}': { en: 'This file wasn’t copied correctly: {rel}', ja: 'ファイルが正しくコピーされませんでした: {rel}', 'zh-Hans': '文件没有正确复制：{rel}', vi: 'Tệp chưa được sao chép đúng: {rel}' },
  '복사한 데이터베이스의 내용이 원본과 다릅니다.': {
    en: 'The copied database doesn’t match the original.',
    ja: 'コピーしたデータベースの内容が元のものと異なります。',
    'zh-Hans': '复制的数据库内容与原数据库不一致。',
    vi: 'Nội dung cơ sở dữ liệu vừa sao chép khác với bản gốc.'
  },
  '새 폴더로 바꾸는 중': { en: 'Switching to the new folder', ja: '新しいフォルダーに切り替え中', 'zh-Hans': '正在切换到新文件夹', vi: 'Đang chuyển sang thư mục mới' },
  'Ctrl(⌘)이나 Alt(⌥)를 포함한 조합을 쓰세요.': {
    en: 'Use a combination that includes Ctrl (⌘) or Alt (⌥).',
    ja: 'Ctrl (⌘) かAlt (⌥) を含む組み合わせを使ってください。',
    'zh-Hans': '请使用包含 Ctrl (⌘) 或 Alt (⌥) 的组合键。',
    vi: 'Hãy dùng tổ hợp phím có Ctrl (⌘) hoặc Alt (⌥).'
  },
  '다른 프로그램이 이미 쓰는 단축키입니다. 다른 조합을 고르세요.': {
    en: 'Another program already uses this shortcut. Choose a different combination.',
    ja: '別のプログラムがすでに使っているショートカットです。別の組み合わせを選んでください。',
    'zh-Hans': '此快捷键已被其他程序使用。请选择其他组合键。',
    vi: 'Phím tắt này đã được chương trình khác dùng. Hãy chọn tổ hợp phím khác.'
  },
  '맥이 화면을 찍을 때 쓰는 단축키입니다. 다른 조합을 고르세요.': {
    en: 'macOS uses this shortcut to capture the screen. Choose a different combination.',
    ja: 'macOSが画面の撮影に使うショートカットです。別の組み合わせを選んでください。',
    'zh-Hans': 'macOS 用此快捷键截取屏幕。请选择其他组合键。',
    vi: 'macOS dùng phím tắt này để chụp màn hình. Hãy chọn tổ hợp phím khác.'
  },
  '‘{name}’ 단축키와 같습니다. 다른 조합을 고르세요.': {
    en: 'This is the same as the shortcut for “{name}”. Choose a different combination.',
    ja: '「{name}」のショートカットと同じです。別の組み合わせを選んでください。',
    'zh-Hans': '与“{name}”的快捷键相同。请选择其他组合键。',
    vi: 'Phím tắt này trùng với phím tắt của “{name}”. Hãy chọn tổ hợp phím khác.'
  },
  '단축키를 등록하지 못했습니다: {why}': { en: 'Couldn’t register the shortcut: {why}', ja: 'ショートカットを登録できませんでした: {why}', 'zh-Hans': '无法注册快捷键：{why}', vi: 'Không đăng ký được phím tắt: {why}' },
  '이름 없는 컴퓨터': { en: 'Unnamed computer', ja: '名前のないパソコン', 'zh-Hans': '未命名的电脑', vi: 'Máy tính chưa đặt tên' },
  ', 변환 실행': { en: ', translated', ja: '、変換して実行', 'zh-Hans': '，转译运行', vi: ', chạy qua bản dịch mã' },
  '백업 한 곳 더': { en: 'Second backup location', ja: 'もう1か所のバックアップ先', 'zh-Hans': '第二备份位置', vi: 'Nơi sao lưu thứ hai' },
  '직접 백업': { en: 'Manual backup', ja: '手動バックアップ', 'zh-Hans': '手动备份', vi: 'Sao lưu thủ công' },
  '{name}: 파일로 저장할 때': { en: '{name}: when saved as a file', ja: '{name}: ファイルに保存するとき', 'zh-Hans': '{name}：保存为文件时', vi: '{name}: khi lưu thành tệp' },
  '{name}: 미리 보기 파일': { en: '{name}: preview files', ja: '{name}: プレビューファイル', 'zh-Hans': '{name}：预览文件', vi: '{name}: tệp xem trước' },
  '로그인 항목을 바꾸지 못했습니다. 시스템 설정 > 일반 > 로그인 항목에서 바꾸세요.': {
    en: 'Couldn’t change the login item. Change it in System Settings > General > Login Items.',
    ja: 'ログイン項目を変更できませんでした。システム設定 > 一般 > ログイン項目で変更してください。',
    'zh-Hans': '无法更改登录项。请在“系统设置 > 通用 > 登录项”中更改。',
    vi: 'Không đổi được mục đăng nhập. Hãy đổi trong Cài đặt hệ thống > Cài đặt chung > Mục đăng nhập.'
  },
  '시작 프로그램을 바꾸지 못했습니다. 작업 관리자의 시작 앱에서 바꾸세요.': {
    en: 'Couldn’t change the startup app. Change it under Startup apps in Task Manager.',
    ja: 'スタートアップアプリを変更できませんでした。タスクマネージャーの「スタートアップ アプリ」で変更してください。',
    'zh-Hans': '无法更改启动应用。请在任务管理器的“启动应用”中更改。',
    vi: 'Không đổi được ứng dụng khởi động. Hãy đổi trong mục Ứng dụng khởi động của Trình quản lý tác vụ.'
  },
  'DotMemo 알림': { en: 'DotMemo reminder', ja: 'DotMemoのリマインダー', 'zh-Hans': 'DotMemo 提醒', vi: 'Lời nhắc của DotMemo' },
  '알림 {n}건이 있습니다. 잠금을 해제하면 내용을 볼 수 있습니다.': {
    en: 'You have {n, plural, one {# reminder} other {# reminders}}. Unlock the app to see the details.',
    ja: 'リマインダーが{n}件あります。ロックを解除すると内容を確認できます。',
    'zh-Hans': '有 {n} 条提醒。解锁后可查看内容。',
    vi: 'Có {n} lời nhắc. Mở khóa để xem nội dung.'
  },
  '곧 시작합니다': { en: 'Starting soon', ja: 'まもなく始まります', 'zh-Hans': '即将开始', vi: 'Sắp bắt đầu' },
  '지난 알림이 있습니다': { en: 'You have past reminders', ja: '過ぎたリマインダーがあります', 'zh-Hans': '有已过期的提醒', vi: 'Có lời nhắc đã qua' },
  '{n}분 뒤 다시': { en: 'Again in {n} min', ja: '{n}分後にもう一度', 'zh-Hans': '{n} 分钟后再提醒', vi: 'Nhắc lại sau {n} phút' },
  '데이터 폴더 처리 방법이 올바르지 않습니다.': { en: 'The way to handle the data folder isn’t valid.', ja: 'データフォルダーの処理方法が正しくありません。', 'zh-Hans': '数据文件夹的处理方式无效。', vi: 'Cách xử lý thư mục dữ liệu không hợp lệ.' },
  '데이터 폴더를 이미 옮기고 있습니다.': { en: 'The data folder is already being moved.', ja: 'データフォルダーはすでに移動中です。', 'zh-Hans': '数据文件夹已在移动中。', vi: 'Thư mục dữ liệu đang được chuyển rồi.' },
  '편집 중인 내용을 저장하지 못해 멈췄습니다.': {
    en: 'Stopped because your current edits couldn’t be saved.',
    ja: '編集中の内容を保存できなかったため中止しました。',
    'zh-Hans': '由于无法保存正在编辑的内容，已停止操作。',
    vi: 'Đã dừng vì không lưu được nội dung đang sửa.'
  },
  '데이터 폴더를 옮기지 않았습니다.': { en: 'The data folder wasn’t moved.', ja: 'データフォルダーは移動していません。', 'zh-Hans': '数据文件夹未移动。', vi: 'Thư mục dữ liệu chưa được chuyển.' },
  'DotMemo 알림 시험': { en: 'DotMemo notification test', ja: 'DotMemoの通知テスト', 'zh-Hans': 'DotMemo 通知测试', vi: 'Thử thông báo DotMemo' },
  '이 알림이 보이면 정한 시각에도 알림이 뜹니다.': {
    en: 'If you can see this notification, reminders will appear at the times you set.',
    ja: 'この通知が表示されていれば、設定した時刻にもリマインダーが表示されます。',
    'zh-Hans': '能看到此通知，就表示提醒会在设定的时间弹出。',
    vi: 'Nếu thấy thông báo này, lời nhắc cũng sẽ hiện vào giờ đã đặt.'
  },
  '로그 폴더를 열지 못했습니다.': { en: 'Couldn’t open the log folder.', ja: 'ログフォルダーを開けませんでした。', 'zh-Hans': '无法打开日志文件夹。', vi: 'Không mở được thư mục nhật ký hệ thống.' },
  '파일이나 폴더를 찾을 수 없습니다.': { en: 'Couldn’t find the file or folder.', ja: 'ファイルまたはフォルダーが見つかりません。', 'zh-Hans': '找不到文件或文件夹。', vi: 'Không tìm thấy tệp hoặc thư mục.' },
  '모르는 도구입니다.': { en: 'Unknown tool.', ja: '不明なツールです。', 'zh-Hans': '未知的工具。', vi: 'Công cụ không xác định.' },
  'DotMemo에 관하여': { en: 'About DotMemo', ja: 'DotMemoについて', 'zh-Hans': '关于 DotMemo', vi: 'Giới thiệu về DotMemo' },
  '설정…': { en: 'Settings…', ja: '設定…', 'zh-Hans': '设置…', vi: 'Cài đặt…' },
  'DotMemo 가리기': { en: 'Hide DotMemo', ja: 'DotMemoを非表示', 'zh-Hans': '隐藏 DotMemo', vi: 'Ẩn DotMemo' },
  '기타 가리기': { en: 'Hide others', ja: 'ほかを非表示', 'zh-Hans': '隐藏其他', vi: 'Ẩn các ứng dụng khác' },
  '문서 파일 열기…': { en: 'Open a document file…', ja: '文書ファイルを開く…', 'zh-Hans': '打开文档文件…', vi: 'Mở tệp tài liệu…' },
  '백업 및 복원…': { en: 'Backup and restore…', ja: 'バックアップと復元…', 'zh-Hans': '备份与恢复…', vi: 'Sao lưu và khôi phục…' },
  '인쇄…': { en: 'Print…', ja: '印刷…', 'zh-Hans': '打印…', vi: 'In…' },
  '서식 없이 붙여넣기': { en: 'Paste without formatting', ja: '書式なしで貼り付け', 'zh-Hans': '粘贴为纯文本', vi: 'Dán không kèm định dạng' },
  '찾기…': { en: 'Find…', ja: '検索…', 'zh-Hans': '查找…', vi: 'Tìm…' },
  '찾아 바꾸기…': { en: 'Find and replace…', ja: '検索と置換…', 'zh-Hans': '查找和替换…', vi: 'Tìm và thay thế…' },
  '전체 검색…': { en: 'Search everything…', ja: '全体を検索…', 'zh-Hans': '全局搜索…', vi: 'Tìm toàn bộ…' },
  '여러 기록에서 바꾸기…': { en: 'Replace in several notes…', ja: '複数のノートで置換…', 'zh-Hans': '在多条笔记中替换…', vi: 'Thay trong nhiều ghi chú…' },
  '전체 화면': { en: 'Full screen', ja: '全画面表示', 'zh-Hans': '全屏', vi: 'Toàn màn hình' },
  '빠른 전환…': { en: 'Quick switcher…', ja: 'クイック切り替え…', 'zh-Hans': '快速切换…', vi: 'Chuyển nhanh…' },
  '명령 팔레트…': { en: 'Command palette…', ja: 'コマンドパレット…', 'zh-Hans': '命令面板…', vi: 'Bảng lệnh…' },
  '템플릿…': { en: 'Templates…', ja: 'テンプレート…', 'zh-Hans': '模板…', vi: 'Mẫu…' },
  '알림…': { en: 'Reminders…', ja: 'リマインダー…', 'zh-Hans': '提醒…', vi: 'Lời nhắc…' },
  '반복 기록…': { en: 'Recurring notes…', ja: '繰り返しノート…', 'zh-Hans': '重复笔记…', vi: 'Ghi chú lặp lại…' },
  '버전 기록…': { en: 'Version history…', ja: '版の履歴…', 'zh-Hans': '版本历史…', vi: 'Lịch sử phiên bản…' },
  '윈도우': { en: 'Window', ja: 'ウィンドウ', 'zh-Hans': '窗口', vi: 'Cửa sổ' },
  '확대/축소': { en: 'Zoom', ja: '拡大/縮小', 'zh-Hans': '缩放', vi: 'Thu phóng' },
  '모두 앞으로 가져오기': { en: 'Bring all to front', ja: 'すべてを手前に移動', 'zh-Hans': '前置全部窗口', vi: 'Đưa tất cả ra phía trước' },
  '도움말': { en: 'Help', ja: 'ヘルプ', 'zh-Hans': '帮助', vi: 'Trợ giúp' },
  '오늘 일지 열기': { en: 'Open today’s journal', ja: '今日の日誌を開く', 'zh-Hans': '打开今日日志', vi: 'Mở nhật ký hôm nay' },
  'DotMemo 열기': { en: 'Open DotMemo', ja: 'DotMemoを開く', 'zh-Hans': '打开 DotMemo', vi: 'Mở DotMemo' },
  '움직이는 설명서를 열지 못했습니다. 앱을 다시 설치해 보세요.': {
    en: 'Couldn’t open the animated guide. Try reinstalling the app.',
    ja: '動くガイドを開けませんでした。アプリをインストールし直してみてください。',
    'zh-Hans': '无法打开动画指南。请尝试重新安装应用。',
    vi: 'Không mở được hướng dẫn động. Hãy thử cài đặt lại ứng dụng.'
  },
  '움직이는 설명서 저장': { en: 'Save animated guide', ja: '動くガイドを保存', 'zh-Hans': '保存动画指南', vi: 'Lưu hướng dẫn động' },
  'DotMemo 움직이는 설명서.html': { en: 'DotMemo animated guide.html', ja: 'DotMemoの動くガイド.html', 'zh-Hans': 'DotMemo 动画指南.html', vi: 'Hướng dẫn động DotMemo.html' },
  '무설치@@바로가기': { en: 'portable', ja: 'ポータブル版', 'zh-Hans': '便携版', vi: 'không cần cài' },
  '개발 실행에서는 로그인 항목을 바꿀 수 없습니다.': {
    en: 'The login item can’t be changed in development mode.',
    ja: '開発モードではログイン項目を変更できません。',
    'zh-Hans': '开发模式下无法更改登录项。',
    vi: 'Không thể thay đổi mục đăng nhập ở chế độ phát triển.'
  },
  '이 컴퓨터에서는 알림을 쓸 수 없습니다.': { en: 'Notifications aren’t available on this computer.', ja: 'このパソコンでは通知を使えません。', 'zh-Hans': '这台电脑无法使用通知。', vi: 'Không dùng được thông báo trên máy tính này.' },
  '알 수 없는 이유': { en: 'Unknown reason', ja: '原因不明', 'zh-Hans': '未知原因', vi: 'Không rõ lý do' },
  '이 컴퓨터에서는 바로가기를 만들 필요가 없습니다.': { en: 'This computer doesn’t need a shortcut.', ja: 'このパソコンではショートカットを作成する必要はありません。', 'zh-Hans': '这台电脑不需要创建快捷方式。', vi: 'Máy tính này không cần tạo lối tắt.' },
  '시작 메뉴에 바로가기를 만들지 못했습니다.': { en: 'Couldn’t add a shortcut to the Start menu.', ja: 'スタートメニューにショートカットを作成できませんでした。', 'zh-Hans': '无法在“开始”菜单中创建快捷方式。', vi: 'Không tạo được lối tắt trong menu Start.' },
  '인쇄하지 못했습니다: {reason}': { en: 'Couldn’t print: {reason}', ja: '印刷できませんでした: {reason}', 'zh-Hans': '无法打印：{reason}', vi: 'Không in được: {reason}' },
  '메뉴 막대의 ‘DotMemo 종료’로 끝내세요.': {
    en: 'To quit, choose “Quit DotMemo” in the menu bar.',
    ja: 'メニューバーの「DotMemoを終了」で終了してください。',
    'zh-Hans': '请用菜单栏中的“退出 DotMemo”退出。',
    vi: 'Để thoát, hãy chọn “Thoát DotMemo” trên thanh menu.'
  },
  '창을 닫아도 작업 표시줄 오른쪽에 아이콘이 남아 있을 수 있습니다. 아이콘을 오른쪽 단추로 눌러 ‘종료’를 고르세요.': {
    en: 'Even after you close the window, an icon may stay at the right end of the taskbar. Right-click the icon and choose “Quit”.',
    ja: 'ウィンドウを閉じても、タスクバーの右側にアイコンが残っていることがあります。アイコンを右クリックして「終了」を選んでください。',
    'zh-Hans': '即使关闭窗口，任务栏右侧也可能仍有图标。请右键点按该图标，然后选择“退出”。',
    vi: 'Dù đã đóng cửa sổ, biểu tượng có thể vẫn còn ở bên phải thanh tác vụ. Hãy nhấn chuột phải vào biểu tượng rồi chọn “Thoát”.'
  },
  '다른 버전의 DotMemo가 켜져 있습니다': { en: 'Another version of DotMemo is open', ja: '別のバージョンのDotMemoが起動しています', 'zh-Hans': '另一个版本的 DotMemo 正在运行', vi: 'Một phiên bản DotMemo khác đang mở' },
  '지금 켜져 있는 것은 {open} 버전입니다. 방금 켠 {started} 버전을 쓰려면 켜져 있는 것을 끝낸 뒤 다시 켜세요.': {
    en: 'Version {open} is running now. To use version {started}, which you just opened, quit the one that’s running and open it again.',
    ja: '現在起動しているのはバージョン{open}です。今開いたバージョン{started}を使うには、起動中のものを終了してから開き直してください。',
    'zh-Hans': '当前运行的是 {open} 版本。如需使用刚刚打开的 {started} 版本，请退出正在运行的版本后重新打开。',
    vi: 'Phiên bản đang chạy là {open}. Để dùng phiên bản {started} vừa mở, hãy thoát phiên bản đang chạy rồi mở lại.'
  },
  '지금 켜져 있는 것은 예전 버전입니다. 방금 켠 {started} 버전을 쓰려면 켜져 있는 것을 끝낸 뒤 다시 켜세요.': {
    en: 'An older version is running now. To use version {started}, which you just opened, quit the one that’s running and open it again.',
    ja: '現在起動しているのは以前のバージョンです。今開いたバージョン{started}を使うには、起動中のものを終了してから開き直してください。',
    'zh-Hans': '当前运行的是旧版本。如需使用刚刚打开的 {started} 版本，请退出正在运行的版本后重新打开。',
    vi: 'Phiên bản đang chạy là phiên bản cũ. Để dùng phiên bản {started} vừa mở, hãy thoát phiên bản đang chạy rồi mở lại.'
  },
  '미리 알림': { en: 'Advance reminders', ja: '事前のリマインダー', 'zh-Hans': '提前提醒', vi: 'Nhắc trước' },
  '휴지통 정리': { en: 'Trash cleanup', ja: 'ゴミ箱の整理', 'zh-Hans': '清理回收站', vi: 'Dọn Thùng rác' },
  '주소 형식이 올바르지 않습니다.': { en: 'The address isn’t valid.', ja: 'アドレスの形式が正しくありません。', 'zh-Hans': '地址格式不正确。', vi: 'Địa chỉ không hợp lệ.' },
  '웹 주소(http, https)와 메일 주소만 열 수 있습니다.': {
    en: 'Only web addresses (http, https) and email addresses can be opened.',
    ja: '開けるのはWebアドレス (http、https) とメールアドレスだけです。',
    'zh-Hans': '只能打开网址（http、https）和邮件地址。',
    vi: 'Chỉ mở được địa chỉ web (http, https) và địa chỉ email.'
  },
  '클라우드': { en: 'a cloud folder', ja: 'クラウドのフォルダー', 'zh-Hans': '云端文件夹', vi: 'thư mục đám mây' },
  '네트워크 폴더': { en: 'a network folder', ja: 'ネットワークのフォルダー', 'zh-Hans': '网络文件夹', vi: 'thư mục mạng' },
  '넘긴 그림 {left}장을 아직 열지 못했습니다.': {
    en: '{left, plural, one {# image you sent hasn’t} other {# images you sent haven’t}} been opened yet.',
    ja: '渡した画像{left}枚をまだ開いていません。',
    'zh-Hans': '传送的 {left} 张图片尚未打开。',
    vi: 'Còn {left} ảnh đã chuyển sang chưa mở được.'
  },
  '도구의 작업을 {n}초 안에 저장하지 못했습니다.': {
    en: 'Couldn’t save the tool’s work within {n, plural, one {# second} other {# seconds}}.',
    ja: 'ツールの作業を{n}秒以内に保存できませんでした。',
    'zh-Hans': '无法在 {n} 秒内保存工具中的工作。',
    vi: 'Không lưu được phần đang làm trong công cụ trong vòng {n} giây.'
  },
  'PNG 그림': { en: 'PNG image', ja: 'PNG画像', 'zh-Hans': 'PNG 图片', vi: 'Ảnh PNG' },
  'JPEG 그림': { en: 'JPEG image', ja: 'JPEG画像', 'zh-Hans': 'JPEG 图片', vi: 'Ảnh JPEG' },
  'WebP 그림': { en: 'WebP image', ja: 'WebP画像', 'zh-Hans': 'WebP 图片', vi: 'Ảnh WebP' },
  'GIF 그림': { en: 'GIF image', ja: 'GIF画像', 'zh-Hans': 'GIF 图片', vi: 'Ảnh GIF' },
  'MP4 영상': { en: 'MP4 video', ja: 'MP4動画', 'zh-Hans': 'MP4 视频', vi: 'Video MP4' },
  'M4A 소리': { en: 'M4A audio', ja: 'M4A音声', 'zh-Hans': 'M4A 音频', vi: 'Âm thanh M4A' },
  '\'{dir}\'에 저장하지 못했습니다. 폴더를 쓸 수 있는지 확인하거나 설정에서 다른 폴더를 고르세요. ({code})': {
    en: 'Couldn’t save to “{dir}”. Check that you can write to the folder, or choose another folder in Settings. ({code})',
    ja: '「{dir}」に保存できませんでした。フォルダーに書き込めるか確認するか、設定で別のフォルダーを選んでください。({code})',
    'zh-Hans': '无法保存到“{dir}”。请确认文件夹可写，或在设置中选择其他文件夹。({code})',
    vi: 'Không lưu được vào “{dir}”. Hãy kiểm tra quyền ghi của thư mục hoặc chọn thư mục khác trong Cài đặt. ({code})'
  },
  '{name} 저장': { en: 'Save {name}', ja: '{name}を保存', 'zh-Hans': '保存{name}', vi: 'Lưu {name}' },
  '이 버전에는 그림 편집이 없습니다.': { en: 'This version doesn’t include the image editor.', ja: 'このバージョンには画像編集がありません。', 'zh-Hans': '此版本没有图片编辑。', vi: 'Phiên bản này không có phần sửa ảnh.' },
  'DotMemo가 계속 실행 중입니다': { en: 'DotMemo is still running', ja: 'DotMemoは起動したままです', 'zh-Hans': 'DotMemo 仍在运行', vi: 'DotMemo vẫn đang chạy' },
  '작업 표시줄의 트레이 아이콘에서 다시 열 수 있습니다. 설정에서 닫으면 끝나게 바꿀 수 있습니다.': {
    en: 'You can open it again from the tray icon on the taskbar. In Settings, you can choose to quit the app when you close the window.',
    ja: 'タスクバーのトレイアイコンからもう一度開けます。閉じたときに終了するように、設定で変更できます。',
    'zh-Hans': '可从任务栏的托盘图标重新打开。也可以在设置中改为关闭时退出。',
    vi: 'Bạn có thể mở lại từ biểu tượng khay trên thanh tác vụ. Trong Cài đặt, bạn có thể đổi để ứng dụng thoát khi đóng cửa sổ.'
  },
  '저장이 5초 안에 끝나지 않았습니다.': { en: 'Saving didn’t finish within 5 seconds.', ja: '5秒以内に保存が終わりませんでした。', 'zh-Hans': '保存未能在 5 秒内完成。', vi: 'Việc lưu không xong trong vòng 5 giây.' },
  '저장하지 못한 내용이 있습니다': { en: 'Some changes couldn’t be saved', ja: '保存できていない内容があります', 'zh-Hans': '有内容未能保存', vi: 'Có nội dung chưa lưu được' },
  '{error}\n\n지금 닫으면 마지막으로 저장한 뒤의 변경이 사라질 수 있습니다.': {
    en: '{error}\n\nIf you close now, changes made since the last save may be lost.',
    ja: '{error}\n\n今閉じると、最後に保存した後の変更が失われることがあります。',
    'zh-Hans': '{error}\n\n如果现在关闭，上次保存之后的更改可能会丢失。',
    vi: '{error}\n\nNếu đóng bây giờ, những thay đổi sau lần lưu cuối có thể bị mất.'
  },
  '저장하지 않고 닫기': { en: 'Close without saving', ja: '保存せずに閉じる', 'zh-Hans': '不保存并关闭', vi: 'Đóng mà không lưu' },
  '기록에서 지웠거나 휴지통에 있는 그림입니다.': {
    en: 'This image was deleted from its note or is in Trash.',
    ja: 'ノートから削除されたか、ゴミ箱にある画像です。',
    'zh-Hans': '此图片已从笔记中删除，或在回收站中。',
    vi: 'Ảnh này đã bị xóa khỏi ghi chú hoặc đang ở trong Thùng rác.'
  },
  '최근 작업에 없습니다.': { en: 'This isn’t in your recent work.', ja: '最近の作業にありません。', 'zh-Hans': '最近的工作中没有此项。', vi: 'Không có trong việc gần đây.' },
  '파일을 열 수 없는 도구입니다.': { en: 'This tool can’t open files.', ja: 'ファイルを開けないツールです。', 'zh-Hans': '此工具无法打开文件。', vi: 'Công cụ này không mở được tệp.' },
  '파일로 저장하지 않는 도구입니다.': { en: 'This tool doesn’t save files.', ja: 'ファイルに保存しないツールです。', 'zh-Hans': '此工具不会保存为文件。', vi: 'Công cụ này không lưu thành tệp.' },
  '\'{dir}\' 폴더를 만들지 못했습니다. 설정에서 다른 폴더를 고르세요.': {
    en: 'Couldn’t create the “{dir}” folder. Choose a different folder in Settings.',
    ja: '「{dir}」フォルダーを作成できませんでした。設定で別のフォルダーを選んでください。',
    'zh-Hans': '无法创建“{dir}”文件夹。请在设置中选择其他文件夹。',
    vi: 'Không tạo được thư mục “{dir}”. Hãy chọn thư mục khác trong Cài đặt.'
  },
  '\'{dir}\' 폴더를 열지 못했습니다.': { en: 'Couldn’t open the “{dir}” folder.', ja: '「{dir}」フォルダーを開けませんでした。', 'zh-Hans': '无法打开“{dir}”文件夹。', vi: 'Không mở được thư mục “{dir}”.' },
  '첨부 폴더로 옮기지 못했습니다: {name}': {
    en: 'Couldn’t move to the attachments folder: {name}',
    ja: '添付ファイルのフォルダーに移動できませんでした: {name}',
    'zh-Hans': '无法移动到附件文件夹：{name}',
    vi: 'Không chuyển được vào thư mục tệp đính kèm: {name}'
  },
  '첨부가 있던 기록이 없어 되돌리지 못했습니다.': {
    en: 'Couldn’t undo because the note that had the attachment is gone.',
    ja: '添付ファイルのあったノートがないため、元に戻せませんでした。',
    'zh-Hans': '附件所在的笔记已不存在，无法撤销。',
    vi: 'Không hoàn tác được vì ghi chú chứa tệp đính kèm không còn.'
  },
  '첨부를 되돌릴 수 없는 위치입니다.': { en: 'The attachment can’t be restored to this location.', ja: '添付ファイルを元に戻せない場所です。', 'zh-Hans': '无法将附件恢复到此位置。', vi: 'Không thể khôi phục tệp đính kèm về vị trí này.' },
  '‘{name}’ 파일이 남아 있지 않아 되돌리지 못했습니다.': {
    en: 'Couldn’t undo because the file “{name}” is gone.',
    ja: 'ファイル「{name}」が残っていないため、元に戻せませんでした。',
    'zh-Hans': '文件“{name}”已不存在，无法撤销。',
    vi: 'Không hoàn tác được vì tệp “{name}” không còn.'
  },
  '휴지통에 있는 파일이 아닙니다.': { en: 'This file isn’t in the Trash.', ja: 'ゴミ箱にあるファイルではありません。', 'zh-Hans': '该文件不在回收站中。', vi: 'Tệp này không nằm trong Thùng rác.' },
  '‘{name}’ 파일이 휴지통에 남아 있지 않습니다.': {
    en: 'The file “{name}” is no longer in the Trash.',
    ja: 'ファイル「{name}」はゴミ箱に残っていません。',
    'zh-Hans': '文件“{name}”已不在回收站中。',
    vi: 'Tệp “{name}” không còn trong Thùng rác.'
  },
  '첨부가 있던 기록이 없어 복원하지 못했습니다.': {
    en: 'Couldn’t restore because the note that had the attachment is gone.',
    ja: '添付ファイルのあったノートがないため、復元できませんでした。',
    'zh-Hans': '附件所在的笔记已不存在，无法恢复。',
    vi: 'Không khôi phục được vì ghi chú chứa tệp đính kèm không còn.'
  },
  '기록이 잠겨 있습니다. 잠금을 해제한 뒤 다시 하세요.': {
    en: 'The note is locked. Unlock it and try again.',
    ja: 'ノートがロックされています。ロックを解除してからやり直してください。',
    'zh-Hans': '笔记已锁定。请解除锁定后重试。',
    vi: 'Ghi chú đang bị khóa. Hãy mở khóa rồi thử lại.'
  },
  '기록을 찾을 수 없습니다.': { en: 'The note wasn’t found.', ja: 'ノートが見つかりません。', 'zh-Hans': '找不到笔记。', vi: 'Không tìm thấy ghi chú.' },
  '자기 자신이나 하위 페이지 아래로 옮길 수 없습니다.': {
    en: 'A note can’t be moved under itself or one of the notes inside it.',
    ja: '自分自身やその下位ノートの下には移動できません。',
    'zh-Hans': '无法移到自身或其子笔记下。',
    vi: 'Không thể chuyển ghi chú vào dưới chính nó hoặc ghi chú con của nó.'
  },
  '날짜 형식이 올바르지 않습니다: {v}': { en: 'The date isn’t valid: {v}', ja: '日付の形式が正しくありません: {v}', 'zh-Hans': '日期格式不正确：{v}', vi: 'Ngày không đúng định dạng: {v}' },
  '시간 형식이 올바르지 않습니다: {t}': { en: 'The time isn’t valid: {t}', ja: '時刻の形式が正しくありません: {t}', 'zh-Hans': '时间格式不正确：{t}', vi: 'Giờ không đúng định dạng: {t}' },
  '시작 시간은 23:59까지 적을 수 있습니다.': { en: 'The start time can be no later than 23:59.', ja: '開始時刻は23:59まで入力できます。', 'zh-Hans': '开始时间最晚只能填写 23:59。', vi: 'Giờ bắt đầu muộn nhất là 23:59.' },
  '{title} (사본)': { en: '{title} (copy)', ja: '{title} (コピー)', 'zh-Hans': '{title} (副本)', vi: '{title} (bản sao)' },
  '‘|’가 든 제목은 링크로 적을 수 없습니다.': {
    en: 'A title that contains “|” can’t be written as a link.',
    ja: '「|」を含むタイトルはリンクとして書けません。',
    'zh-Hans': '包含“|”的标题无法写成链接。',
    vi: 'Tiêu đề có “|” không thể viết thành liên kết.'
  },
  '‘[[’가 든 제목은 링크로 적을 수 없습니다.': {
    en: 'A title that contains “[[” can’t be written as a link.',
    ja: '「[[」を含むタイトルはリンクとして書けません。',
    'zh-Hans': '包含“[[”的标题无法写成链接。',
    vi: 'Tiêu đề có “[[” không thể viết thành liên kết.'
  },
  '‘]’로 끝나는 제목은 링크로 적을 수 없습니다.': {
    en: 'A title that ends with “]” can’t be written as a link.',
    ja: '「]」で終わるタイトルはリンクとして書けません。',
    'zh-Hans': '以“]”结尾的标题无法写成链接。',
    vi: 'Tiêu đề kết thúc bằng “]” không thể viết thành liên kết.'
  },
  '‘]]’가 든 제목은 링크로 적을 수 없습니다.': {
    en: 'A title that contains “]]” can’t be written as a link.',
    ja: '「]]」を含むタイトルはリンクとして書けません。',
    'zh-Hans': '包含“]]”的标题无法写成链接。',
    vi: 'Tiêu đề có “]]” không thể viết thành liên kết.'
  },
  '‘#’이 든 제목은 ‘[[제목#절]]’처럼 절까지 적은 링크로 쓸 수 없습니다.': {
    en: 'A title that contains “#” can’t be used in a link to a section, such as “[[title#section]]”.',
    ja: '「#」を含むタイトルは、「[[タイトル#見出し]]」のように見出しまで指定するリンクには使えません。',
    'zh-Hans': '包含“#”的标题不能用于“[[标题#章节]]”这种指向章节的链接。',
    vi: 'Tiêu đề có “#” không dùng được trong liên kết trỏ đến từng mục như “[[tiêu đề#mục]]”.'
  },
  '합칠 기록을 두 개 이상 고르세요.': { en: 'Select two or more notes to merge.', ja: '結合するノートを2件以上選んでください。', 'zh-Hans': '请选择两条或更多要合并的笔记。', vi: 'Hãy chọn từ hai ghi chú trở lên để gộp.' },
  '휴지통에 있는 기록은 합칠 수 없습니다. 먼저 복원하세요.': {
    en: 'Notes in the Trash can’t be merged. Restore them first.',
    ja: 'ゴミ箱にあるノートは結合できません。先に復元してください。',
    'zh-Hans': '回收站中的笔记无法合并。请先恢复。',
    vi: 'Không thể gộp ghi chú trong Thùng rác. Hãy khôi phục trước.'
  },
  '‘{title}’ 기록이 잠겨 있습니다. 잠금을 해제한 뒤 다시 하세요.': {
    en: 'The note “{title}” is locked. Unlock it and try again.',
    ja: 'ノート「{title}」がロックされています。ロックを解除してからやり直してください。',
    'zh-Hans': '笔记“{title}”已锁定。请解除锁定后重试。',
    vi: 'Ghi chú “{title}” đang bị khóa. Hãy mở khóa rồi thử lại.'
  },
  '‘{title}’ 기록에 끝나지 않은 녹음이 있습니다. 녹음을 끝낸 뒤 다시 하세요.': {
    en: 'The note “{title}” has an unfinished recording. Finish the recording and try again.',
    ja: 'ノート「{title}」に終わっていない録音があります。録音を終了してからやり直してください。',
    'zh-Hans': '笔记“{title}”中有未结束的录音。请结束录音后重试。',
    vi: 'Ghi chú “{title}” có bản ghi âm chưa kết thúc. Hãy kết thúc ghi âm rồi thử lại.'
  },
  '합친 뒤에 본문을 고쳐 되돌리지 않았습니다. 합치기 전 기록은 휴지통에, 본문은 버전 기록에 있습니다.': {
    en: 'Not undone because the text was edited after merging. The original notes are in the Trash and the earlier text is in the version history.',
    ja: '結合した後に本文が編集されたため、元に戻しませんでした。結合前のノートはゴミ箱に、本文は版の履歴にあります。',
    'zh-Hans': '合并后正文已被修改，因此未撤销。合并前的笔记在回收站中，原正文在版本历史中。',
    vi: 'Chưa hoàn tác vì nội dung đã được sửa sau khi gộp. Các ghi chú trước khi gộp nằm trong Thùng rác, nội dung cũ nằm trong lịch sử phiên bản.'
  },
  '원래 기록이 영구 삭제되어 되돌릴 수 없습니다.': {
    en: 'Can’t undo because an original note was permanently deleted.',
    ja: '元のノートが完全に削除されたため、元に戻せません。',
    'zh-Hans': '原笔记已被永久删除，无法撤销。',
    vi: 'Không thể hoàn tác vì ghi chú gốc đã bị xóa vĩnh viễn.'
  },
  '디스크에 다 적지 못했습니다.': { en: 'Couldn’t finish writing to the disk.', ja: 'ディスクへの書き込みを完了できませんでした。', 'zh-Hans': '无法完整写入磁盘。', vi: 'Không ghi hết được vào ổ đĩa.' },
  '이어 하기 파일의 번호가 맞지 않습니다.': {
    en: 'The number of the file for continuing later doesn’t match.',
    ja: '続きから編集するためのファイルの番号が合いません。',
    'zh-Hans': '用于继续编辑的文件编号不一致。',
    vi: 'Số hiệu của tệp dùng để sửa tiếp không khớp.'
  },
  '이어 하기 파일이 열려 있지 않습니다.': { en: 'The file for continuing later isn’t open.', ja: '続きから編集するためのファイルが開かれていません。', 'zh-Hans': '用于继续编辑的文件没有打开。', vi: 'Tệp dùng để sửa tiếp chưa được mở.' },
  '디스크의 남은 공간이 모자랍니다.': { en: 'There isn’t enough free disk space.', ja: 'ディスクの空き容量が足りません。', 'zh-Hans': '磁盘剩余空间不足。', vi: 'Ổ đĩa không còn đủ dung lượng trống.' },
  '이어 하기 파일에서 그림의 조각을 읽지 못했습니다.': {
    en: 'Couldn’t read a piece of the image from the file for continuing later.',
    ja: '続きから編集するためのファイルから、画像の一部を読み取れませんでした。',
    'zh-Hans': '无法从用于继续编辑的文件中读取图片的一部分。',
    vi: 'Không đọc được một phần của ảnh từ tệp dùng để sửa tiếp.'
  },
  '이어 하기 파일이 깨졌습니다.': { en: 'The file for continuing later is damaged.', ja: '続きから編集するためのファイルが破損しています。', 'zh-Hans': '用于继续编辑的文件已损坏。', vi: 'Tệp dùng để sửa tiếp bị hỏng.' },
  '이미 이어서 하고 있는 그림입니다.': { en: 'You’re already continuing this image.', ja: 'すでに続きから編集している画像です。', 'zh-Hans': '此图片已在继续编辑。', vi: 'Ảnh này đang được sửa tiếp rồi.' },
  '이어서 할 그림을 찾지 못했습니다.': { en: 'The image to continue wasn’t found.', ja: '続きから編集する画像が見つかりません。', 'zh-Hans': '找不到要继续编辑的图片。', vi: 'Không tìm thấy ảnh cần sửa tiếp.' },
  '파일이 깨져 이어서 할 수 없습니다.': { en: 'The file is damaged, so you can’t continue.', ja: 'ファイルが破損しているため、続きから編集できません。', 'zh-Hans': '文件已损坏，无法继续编辑。', vi: 'Tệp bị hỏng nên không thể sửa tiếp.' },
  '프로젝트 이름을 입력하세요.': { en: 'Enter a project name.', ja: 'プロジェクト名を入力してください。', 'zh-Hans': '请输入项目名称。', vi: 'Hãy nhập tên dự án.' },
  '프로젝트를 찾을 수 없습니다.': { en: 'The project wasn’t found.', ja: 'プロジェクトが見つかりません。', 'zh-Hans': '找不到项目。', vi: 'Không tìm thấy dự án.' },
  '자기 자신이나 하위 프로젝트 아래로 옮길 수 없습니다.': {
    en: 'A project can’t be moved under itself or one of its subprojects.',
    ja: '自分自身やそのサブプロジェクトの下には移動できません。',
    'zh-Hans': '无法移到自身或其子项目下。',
    vi: 'Không thể chuyển dự án vào dưới chính nó hoặc dự án con của nó.'
  },
  '찾을 말은 {n}자까지 쓸 수 있습니다.': {
    en: 'The search text can be up to {n, plural, one {# character} other {# characters}} long.',
    ja: '検索する語は{n}文字までです。',
    'zh-Hans': '查找内容最多 {n} 个字符。',
    vi: 'Từ cần tìm dài tối đa {n} ký tự.'
  },
  '그사이 데이터를 새로 열었습니다.': { en: 'The data was reopened in the meantime.', ja: 'その間にデータが開き直されました。', 'zh-Hans': '其间数据已重新打开。', vi: 'Dữ liệu đã được mở lại trong lúc đó.' },
  '찾을 말을 입력하세요.': { en: 'Enter the text to find.', ja: '検索する語を入力してください。', 'zh-Hans': '请输入要查找的内容。', vi: 'Hãy nhập từ cần tìm.' },
  '고른 기록에서 바꿀 곳을 찾지 못했습니다. 창을 닫고 다시 찾아 주세요.': {
    en: 'Couldn’t find anything to replace in the selected notes. Close this window and search again.',
    ja: '選択したノートに置換する箇所が見つかりませんでした。ウィンドウを閉じて検索し直してください。',
    'zh-Hans': '在所选笔记中找不到要替换的位置。请关闭窗口后重新查找。',
    vi: 'Không tìm thấy chỗ cần thay thế trong các ghi chú đã chọn. Hãy đóng cửa sổ rồi tìm lại.'
  },
  '다른 바꾸기를 하는 중입니다. 끝난 뒤에 다시 하세요.': {
    en: 'Another replacement is running. Try again when it’s finished.',
    ja: '別の置換を実行中です。終わってからやり直してください。',
    'zh-Hans': '正在进行其他替换。请在完成后重试。',
    vi: 'Đang thay thế ở nơi khác. Hãy thử lại khi xong.'
  },
  '그사이 고친 기록은 바뀐 채로 두었습니다: {names}.': {
    en: 'Notes edited in the meantime were left as replaced: {names}.',
    ja: 'その間に編集されたノートは置換後のまま残しました: {names}。',
    'zh-Hans': '其间修改过的笔记保留了替换后的内容：{names}。',
    vi: 'Các ghi chú được sửa trong lúc đó vẫn giữ nội dung đã thay: {names}.'
  },
  '바꾸다가 문제가 생겨 바꾸기 전으로 되돌렸습니다.': {
    en: 'Something went wrong while replacing, so the changes were undone.',
    ja: '置換中に問題が発生したため、置換前に戻しました。',
    'zh-Hans': '替换时出现问题，已恢复到替换前。',
    vi: 'Đã xảy ra lỗi khi thay thế nên mọi thứ được đưa về như trước.'
  },
  '바꾸다가 문제가 생겼고, 이미 바꾼 기록을 모두 되돌리지 못했습니다. 앱을 다시 켜면 이어서 되돌립니다.': {
    en: 'Something went wrong while replacing, and not all changed notes could be undone. Restart the app to finish undoing.',
    ja: '置換中に問題が発生し、置換済みのノートをすべては元に戻せませんでした。アプリを再起動すると残りも元に戻します。',
    'zh-Hans': '替换时出现问题，且未能全部撤销已替换的笔记。重新启动应用后会继续撤销。',
    vi: 'Đã xảy ra lỗi khi thay thế và chưa hoàn tác được hết các ghi chú đã thay. Khởi động lại ứng dụng để hoàn tác tiếp.'
  },
  '되돌리다가 멈췄습니다. 앱을 다시 켜면 이어서 되돌립니다.': {
    en: 'Undoing was interrupted. Restart the app to finish it.',
    ja: '元に戻す処理が中断されました。アプリを再起動すると続きを行います。',
    'zh-Hans': '撤销过程中断。重新启动应用后会继续撤销。',
    vi: 'Việc hoàn tác bị gián đoạn. Khởi động lại ứng dụng để tiếp tục.'
  },
  '태그를 찾을 수 없습니다.': { en: 'The tag wasn’t found.', ja: 'タグが見つかりません。', 'zh-Hans': '找不到标签。', vi: 'Không tìm thấy thẻ.' },
  '태그 이름을 입력하세요.': { en: 'Enter a tag name.', ja: 'タグ名を入力してください。', 'zh-Hans': '请输入标签名称。', vi: 'Hãy nhập tên thẻ.' },
  '같은 이름의 태그가 있습니다. 병합을 사용하세요.': {
    en: 'A tag with this name already exists. Merge the tags instead.',
    ja: '同じ名前のタグがあります。結合を使ってください。',
    'zh-Hans': '已有同名标签。请使用合并。',
    vi: 'Đã có thẻ cùng tên. Hãy dùng chức năng gộp thẻ.'
  },
  '이름에 빈 단계가 있는 태그입니다. 이름을 먼저 바꾸세요.': {
    en: 'This tag’s name has an empty level. Rename it first.',
    ja: '名前に空の階層があるタグです。先に名前を変更してください。',
    'zh-Hans': '此标签的名称中有空的层级。请先重命名。',
    vi: 'Tên thẻ này có một cấp bị trống. Hãy đổi tên trước.'
  },
  '자기 자신이나 하위 태그 아래로는 옮길 수 없습니다.': {
    en: 'A tag can’t be moved under itself or one of its subtags.',
    ja: '自分自身やその下位タグの下には移動できません。',
    'zh-Hans': '无法移到自身或其子标签下。',
    vi: 'Không thể chuyển thẻ vào dưới chính nó hoặc thẻ con của nó.'
  },
  '‘{taken}’ 태그가 이미 있습니다. 하나로 만들려면 태그 메뉴에서 ‘다른 태그와 합치기’를 고르세요.': {
    en: 'The tag “{taken}” already exists. To combine them, choose “Merge with another tag” in the tag menu.',
    ja: '「{taken}」タグはすでにあります。1つにまとめるには、タグのメニューから「別のタグと結合」を選んでください。',
    'zh-Hans': '标签“{taken}”已存在。如需合为一个，请在标签菜单中选择“与其他标签合并”。',
    vi: 'Đã có thẻ “{taken}”. Để gộp thành một, hãy chọn “Gộp với thẻ khác” trong menu của thẻ.'
  },
  '가져오는 중 {n}/{n2}': { en: 'Importing {n}/{n2}', ja: 'インポート中 {n}/{n2}', 'zh-Hans': '正在导入 {n}/{n2}', vi: 'Đang nhập {n}/{n2}' },
  '20MB보다 큰 텍스트 파일은 가져올 수 없습니다.': {
    en: 'Text files larger than 20 MB can’t be imported.',
    ja: '20MBを超えるテキストファイルはインポートできません。',
    'zh-Hans': '无法导入超过 20MB 的文本文件。',
    vi: 'Không thể nhập tệp văn bản lớn hơn 20 MB.'
  },
  '지원하지 않는 형식입니다. MD, TXT, CSV만 가져올 수 있습니다.': {
    en: 'This format isn’t supported. Only MD, TXT and CSV can be imported.',
    ja: '対応していない形式です。インポートできるのはMD、TXT、CSVだけです。',
    'zh-Hans': '不支持此格式。只能导入 MD、TXT 和 CSV。',
    vi: 'Định dạng này không được hỗ trợ. Chỉ nhập được MD, TXT và CSV.'
  },
  '내용이 없습니다.': { en: 'The file is empty.', ja: '内容がありません。', 'zh-Hans': '没有内容。', vi: 'Tệp không có nội dung.' },
  '\n\n> 전체 {n}행 중 앞의 {MAX_ROWS}행입니다. 원본 파일은 첨부에 있습니다.': {
    en: '\n\n> These are the first {MAX_ROWS} of {n, plural, one {# row} other {# rows}}. The original file is in the attachments.',
    ja: '\n\n> 全{n}行のうち、最初の{MAX_ROWS}行です。元のファイルは添付ファイルにあります。',
    'zh-Hans': '\n\n> 共 {n} 行，这里是前 {MAX_ROWS} 行。原文件在附件中。',
    vi: '\n\n> Đây là {MAX_ROWS} hàng đầu trong tổng số {n} hàng. Tệp gốc nằm trong tệp đính kèm.'
  },
  '{basename}: {n}행 중 앞의 {MAX_ROWS}행만 표로 만들고 원본을 첨부했습니다.': {
    en: '{basename}: only the first {MAX_ROWS} of {n, plural, one {# row} other {# rows}} were made into a table, and the original file was attached.',
    ja: '{basename}: {n}行のうち最初の{MAX_ROWS}行だけを表にして、元のファイルを添付しました。',
    'zh-Hans': '{basename}：共 {n} 行，只将前 {MAX_ROWS} 行制成表格，并附加了原文件。',
    vi: '{basename}: chỉ tạo bảng từ {MAX_ROWS} hàng đầu trong {n} hàng và đã đính kèm tệp gốc.'
  },
  '이미 같은 기록이 있어 건너뛰었습니다.': { en: 'Skipped because the same note already exists.', ja: '同じノートがすでにあるため、スキップしました。', 'zh-Hans': '已有相同的笔记，因此已跳过。', vi: 'Đã bỏ qua vì đã có ghi chú giống hệt.' },
  '제목과 날짜가 같은 기록이 이미 있어 건너뛰었습니다. 내용은 다를 수 있습니다.': {
    en: 'Skipped because a note with the same title and date already exists. Its contents may differ.',
    ja: 'タイトルと日付が同じノートがすでにあるため、スキップしました。内容は異なることがあります。',
    'zh-Hans': '已有标题和日期相同的笔记，因此已跳过。内容可能不同。',
    vi: 'Đã bỏ qua vì đã có ghi chú cùng tiêu đề và ngày. Nội dung có thể khác nhau.'
  },
  '{basename}: 연결된 파일을 찾지 못했습니다. {dest}': {
    en: '{basename}: a linked file wasn’t found. {dest}',
    ja: '{basename}: リンクされたファイルが見つかりません。{dest}',
    'zh-Hans': '{basename}：找不到链接的文件。{dest}',
    vi: '{basename}: không tìm thấy tệp được liên kết. {dest}'
  },
  '{basename}: 100MB보다 큰 파일은 첨부하지 않았습니다. {basename2}': {
    en: '{basename}: a file larger than 100 MB wasn’t attached. {basename2}',
    ja: '{basename}: 100MBを超えるファイルは添付しませんでした。{basename2}',
    'zh-Hans': '{basename}：超过 100MB 的文件没有附加。{basename2}',
    vi: '{basename}: không đính kèm tệp lớn hơn 100 MB. {basename2}'
  },
  '백업 저장': { en: 'Save backup', ja: 'バックアップを保存', 'zh-Hans': '保存备份', vi: 'Lưu bản sao lưu' },
  'DotMemo 백업': { en: 'DotMemo backup', ja: 'DotMemoバックアップ', 'zh-Hans': 'DotMemo 备份', vi: 'Bản sao lưu DotMemo' },
  '암호를 건 DotMemo 백업': { en: 'Password-protected DotMemo backup', ja: 'パスワード付きDotMemoバックアップ', 'zh-Hans': '加密的 DotMemo 备份', vi: 'Bản sao lưu DotMemo có mật khẩu' },
  '편집 중인 내용을 저장하지 못해 점검을 멈췄습니다.': {
    en: 'The check was stopped because your current edits couldn’t be saved.',
    ja: '編集中の内容を保存できなかったため、確認を中止しました。',
    'zh-Hans': '由于无法保存正在编辑的内容，已停止检查。',
    vi: 'Đã dừng kiểm tra vì không lưu được nội dung đang sửa.'
  },
  '점검 준비 중': { en: 'Preparing check', ja: '確認を準備中', 'zh-Hans': '正在准备检查', vi: 'Đang chuẩn bị kiểm tra' },
  '잠금 파일(encryption.dat)이 손상되어 비밀번호를 확인할 수 없습니다. 백업에서 이 파일을 되돌리세요.': {
    en: 'The lock file (encryption.dat) is damaged, so the password can’t be checked. Restore this file from a backup.',
    ja: 'ロック用のファイル (encryption.dat) が破損しているため、パスワードを確認できません。バックアップからこのファイルを復元してください。',
    'zh-Hans': '锁定文件（encryption.dat）已损坏，无法验证密码。请从备份中恢复此文件。',
    vi: 'Tệp khóa (encryption.dat) bị hỏng nên không kiểm tra được mật khẩu. Hãy khôi phục tệp này từ bản sao lưu.'
  },
  '비밀번호를 여러 번 잘못 입력했습니다. {n}초 뒤에 다시 시도하세요.': {
    en: 'The password was wrong too many times. Try again in {n, plural, one {# second} other {# seconds}}.',
    ja: 'パスワードを何度も間違えました。{n}秒後にもう一度お試しください。',
    'zh-Hans': '密码多次输入错误。请在 {n} 秒后重试。',
    vi: 'Đã nhập sai mật khẩu nhiều lần. Hãy thử lại sau {n} giây.'
  },
  '이미 잠금 비밀번호가 설정되어 있습니다.': { en: 'A lock password is already set.', ja: 'ロック用のパスワードはすでに設定されています。', 'zh-Hans': '已设定锁定密码。', vi: 'Mật khẩu khóa đã được đặt rồi.' },
  '잠금 비밀번호가 설정되어 있지 않습니다.': { en: 'No lock password is set.', ja: 'ロック用のパスワードが設定されていません。', 'zh-Hans': '尚未设定锁定密码。', vi: 'Chưa đặt mật khẩu khóa.' },
  '비밀번호는 {MIN_PASSWORD}자 이상이어야 합니다.': {
    en: 'The password must have at least {MIN_PASSWORD, plural, one {# character} other {# characters}}.',
    ja: 'パスワードは{MIN_PASSWORD}文字以上にする必要があります。',
    'zh-Hans': '密码至少需要 {MIN_PASSWORD} 个字符。',
    vi: 'Mật khẩu phải có ít nhất {MIN_PASSWORD} ký tự.'
  },
  '목록을 처음부터 다시 읽어야 합니다.': { en: 'The list must be loaded again from the start.', ja: '一覧を最初から読み込み直す必要があります。', 'zh-Hans': '需要从头重新加载列表。', vi: 'Cần tải lại danh sách từ đầu.' },
  '작업이 중단되었습니다.': { en: 'The operation was interrupted.', ja: '作業が中断されました。', 'zh-Hans': '操作已中断。', vi: 'Thao tác đã bị gián đoạn.' },
  '(제목 없음)': { en: '(Untitled)', ja: '(無題)', 'zh-Hans': '(无标题)', vi: '(Không có tiêu đề)' },
  '보고서 날짜가 올바르지 않습니다.': { en: 'The report date isn’t valid.', ja: 'レポートの日付が正しくありません。', 'zh-Hans': '报告日期无效。', vi: 'Ngày của báo cáo không hợp lệ.' },
  '총 기록 수: **{n}**개': { en: 'Total notes: **{n}**', ja: 'ノートの総数: **{n}**件', 'zh-Hans': '笔记总数：**{n}**', vi: 'Tổng số ghi chú: **{n}**' },
  '총 단어 수: **{n}**': { en: 'Total words: **{n}**', ja: '単語の総数: **{n}**', 'zh-Hans': '总词数：**{n}**', vi: 'Tổng số từ: **{n}**' },
  '기록 수': { en: 'Notes', ja: 'ノート数', 'zh-Hans': '笔记数', vi: 'Số ghi chú' },
  '정한 것이 없습니다.': { en: 'No decisions.', ja: '決定事項はありません。', 'zh-Hans': '没有决定事项。', vi: 'Chưa có quyết định nào.' },
  '적어 둔 이슈가 없습니다.': { en: 'No issues noted.', ja: '記録した課題はありません。', 'zh-Hans': '没有记录的问题。', vi: 'Chưa ghi vấn đề nào.' },
  '{day} 기한 지남': { en: 'overdue since {day}', ja: '{day}期限切れ', 'zh-Hans': '{day} 已逾期', vi: 'quá hạn từ {day}' },
  '완료한 일이 없습니다.': { en: 'Nothing finished.', ja: '完了したタスクはありません。', 'zh-Hans': '没有已完成的事项。', vi: 'Chưa có việc nào hoàn thành.' },
  '진행 중인 일이 없습니다.': { en: 'Nothing in progress.', ja: '進行中のタスクはありません。', 'zh-Hans': '没有进行中的事项。', vi: 'Không có việc nào đang thực hiện.' },
  '예정된 일이 없습니다.': { en: 'Nothing planned.', ja: '予定されたタスクはありません。', 'zh-Hans': '没有计划中的事项。', vi: 'Không có việc nào dự kiến.' },
  '가장 활발한 날: **{day}** ({n}개)': {
    en: 'Busiest day: **{day}** ({n, plural, one {# note} other {# notes}})',
    ja: '最も活発だった日: **{day}** ({n}件)',
    'zh-Hans': '最活跃的一天：**{day}**（{n} 条）',
    vi: 'Ngày sôi nổi nhất: **{day}** ({n} ghi chú)'
  },
  '이번 주 기한인 할 일: 완료 **{done}**건 / 남음 **{left}**건': {
    en: 'Tasks due this week: **{done}** done / **{left}** left',
    ja: '今週が期限のタスク: 完了 **{done}**件 / 残り **{left}**件',
    'zh-Hans': '本周截止的待办：完成 **{done}** 项 / 剩余 **{left}** 项',
    vi: 'Việc đến hạn tuần này: xong **{done}** / còn **{left}**'
  },
  '요약@@보고서': { en: 'Summary', ja: '概要', 'zh-Hans': '摘要', vi: 'Tóm tắt' },
  '활동 일수: **{n}**일 / {days}일': { en: 'Active days: **{n}** of {days}', ja: '活動日数: **{n}**日 / {days}日', 'zh-Hans': '活跃天数：**{n}** 天 / {days} 天', vi: 'Số ngày hoạt động: **{n}** / {days}' },
  '일 평균 단어 수: **{n}**': { en: 'Average words per day: **{n}**', ja: '1日の平均単語数: **{n}**', 'zh-Hans': '日均词数：**{n}**', vi: 'Số từ trung bình mỗi ngày: **{n}**' },
  '주차별 통계': { en: 'Statistics by week', ja: '週ごとの統計', 'zh-Hans': '每周统计', vi: 'Thống kê theo tuần' },
  '주차': { en: 'Week', ja: '週', 'zh-Hans': '周次', vi: 'Tuần' },
  '{n}주차 ({from}~{to}일)': { en: 'Week {n} (days {from}–{to})', ja: '第{n}週 ({from}〜{to}日)', 'zh-Hans': '第{n}周（{from}–{to} 日）', vi: 'Tuần {n} (ngày {from}–{to})' },
  '프로젝트별': { en: 'By project', ja: 'プロジェクト別', 'zh-Hans': '按项目', vi: 'Theo dự án' },
  '이번 달 기한인 할 일: 완료 **{done}**건 / 남음 **{left}**건': {
    en: 'Tasks due this month: **{done}** done / **{left}** left',
    ja: '今月が期限のタスク: 完了 **{done}**件 / 残り **{left}**件',
    'zh-Hans': '本月截止的待办：完成 **{done}** 项 / 剩余 **{left}** 项',
    vi: 'Việc đến hạn tháng này: xong **{done}** / còn **{left}**'
  },
  '남음: {task}': { en: 'Left: {task}', ja: '残り: {task}', 'zh-Hans': '剩余：{task}', vi: 'Còn lại: {task}' },
  '기록 목록': { en: 'List of notes', ja: 'ノート一覧', 'zh-Hans': '笔记列表', vi: 'Danh sách ghi chú' },
  '이 기간에는 기록이 없습니다.': { en: 'There are no notes in this period.', ja: 'この期間のノートはありません。', 'zh-Hans': '此期间没有笔记。', vi: 'Không có ghi chú nào trong khoảng thời gian này.' },
  '정리할 기간이 올바르지 않습니다.': { en: 'The period to review isn’t valid.', ja: 'まとめる期間が正しくありません。', 'zh-Hans': '要总结的时间段无效。', vi: 'Khoảng thời gian cần tổng kết không hợp lệ.' },
  '이 버전에는 없는 도구입니다': { en: 'This version doesn’t have this tool', ja: 'このバージョンにはないツールです', 'zh-Hans': '此版本中没有这个工具', vi: 'Phiên bản này không có công cụ này' },
  '찍어서 이 자리에': { en: 'Capture and insert here', ja: '撮ってここに挿入', 'zh-Hans': '截取并插入此处', vi: 'Chụp và chèn vào đây' },
  '100MB를 초과하는 파일은 첨부할 수 없습니다': { en: 'Files larger than 100 MB can’t be attached', ja: '100MBを超えるファイルは添付できません', 'zh-Hans': '无法附加超过 100MB 的文件', vi: 'Không thể đính kèm tệp lớn hơn 100 MB' },
  'rrweb에 함께 든 것': { en: 'Bundled with rrweb', ja: 'rrwebに同梱のもの', 'zh-Hans': '随 rrweb 附带的内容', vi: 'Đi kèm rrweb' },
  'IBM Plex Sans KR (쓰인 글자만 담고 이름을 바꿈)': {
    en: 'IBM Plex Sans KR (only the characters used, renamed)',
    ja: 'IBM Plex Sans KR (使う文字だけを入れて名前を変更)',
    'zh-Hans': 'IBM Plex Sans KR（仅含用到的字符，已改名）',
    vi: 'IBM Plex Sans KR (chỉ gồm các ký tự được dùng, đã đổi tên)'
  },
  'KaTeX 글꼴': { en: 'KaTeX fonts', ja: 'KaTeXフォント', 'zh-Hans': 'KaTeX 字体', vi: 'Phông chữ KaTeX' },
  '주아 (Jua) 글꼴': { en: 'Jua font', ja: 'Juaフォント', 'zh-Hans': 'Jua 字体', vi: 'Phông chữ Jua' },
  '검은고딕 (Black Han Sans) 글꼴': { en: 'Black Han Sans font', ja: 'Black Han Sansフォント', 'zh-Hans': 'Black Han Sans 字体', vi: 'Phông chữ Black Han Sans' },
  '감자꽃 (Gamja Flower) 글꼴': { en: 'Gamja Flower font', ja: 'Gamja Flowerフォント', 'zh-Hans': 'Gamja Flower 字体', vi: 'Phông chữ Gamja Flower' },
  '고운바탕 (Gowun Batang) 글꼴': { en: 'Gowun Batang font', ja: 'Gowun Batangフォント', 'zh-Hans': 'Gowun Batang 字体', vi: 'Phông chữ Gowun Batang' },
  'DotMemo {version}에 든 오픈소스 ({n}개)': {
    en: 'Open source in DotMemo {version} ({n})',
    ja: 'DotMemo {version}に含まれるオープンソース ({n}件)',
    'zh-Hans': 'DotMemo {version} 包含的开源软件 ({n} 个)',
    vi: 'Mã nguồn mở trong DotMemo {version} ({n})'
  },
  '  {inside}에 들어 있음': { en: '  in {inside}', ja: '  {inside}に同梱', 'zh-Hans': '  包含在 {inside} 中', vi: '  nằm trong {inside}' },
  '진행': { en: 'Active', ja: '進行中', 'zh-Hans': '进行中', vi: 'Đang làm' },
  '대기': { en: 'Waiting', ja: '待機', 'zh-Hans': '等待', vi: 'Đang chờ' },
  '보류': { en: 'On hold', ja: '保留', 'zh-Hans': '搁置', vi: 'Tạm hoãn' },
  '낮음': { en: 'Low', ja: '低', 'zh-Hans': '低', vi: 'Thấp' },
  '높음': { en: 'High', ja: '高', 'zh-Hans': '高', vi: 'Cao' },
  '긴급': { en: 'Urgent', ja: '緊急', 'zh-Hans': '紧急', vi: 'Khẩn cấp' }
} as const satisfies TextTable
