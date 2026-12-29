import type { TextTable } from '.'

export default {
  '클립보드 모음이란': {
    en: 'What clipboard history is',
    ja: 'クリップボード履歴とは',
    'zh-Hans': '什么是剪贴板历史',
    vi: 'Lịch sử bảng nhớ tạm là gì'
  },
  '다른 앱에서 복사한 글, 표, 그림을 모아 두었다가 다시 찾아 씁니다. 처음에는 꺼져 있습니다. 도구 화면의 ‘클립보드 모음’에서 ‘켜기…’를 누르면 무엇이 남는지 먼저 보이고, 두는 기간(앱을 끌 때까지, 1일, 7일, 30일)을 골라 켭니다.': {
    en: 'It keeps text, tables and pictures you copy in other apps so you can find and use them again. It is off at first. Press “Turn on…” under “Clipboard history” on the Tools screen: you first see what will be kept, then choose how long (until you quit, 1, 7 or 30 days) and turn it on.',
    ja: 'ほかのアプリでコピーしたテキスト、表、画像を集めておき、後で探して使います。最初はオフです。ツール画面の「クリップボード履歴」で「オンにする…」を押すと、まず何が残るかが表示され、保存する期間（アプリを終了するまで、1日、7日、30日）を選んでオンにします。',
    'zh-Hans': '收集在其他应用中复制的文本、表格和图片，以便以后查找使用。默认关闭。在工具界面的“剪贴板历史”中按“开启…”，会先显示将保留什么，然后选择保留期限（直到退出应用、1天、7天、30天）再开启。',
    vi: 'Lưu văn bản, bảng và hình ảnh bạn sao chép ở ứng dụng khác để tìm và dùng lại. Ban đầu đang tắt. Ở màn hình Công cụ, mục “Lịch sử bảng nhớ tạm”, nhấn “Bật…”: trước hết bạn thấy những gì sẽ được giữ, rồi chọn thời hạn (đến khi thoát, 1, 7 hoặc 30 ngày) và bật.'
  },
  '회사 컴퓨터라면 먼저 물어보기': {
    en: 'On a company computer, ask first',
    ja: '会社のパソコンでは先に確認',
    'zh-Hans': '公司电脑上请先询问',
    vi: 'Máy công ty thì hãy hỏi trước'
  },
  '복사한 것을 모으는 일은 회사의 보안 규칙에 걸릴 수 있습니다. 회사 컴퓨터에서 켜기 전에 보안 담당자에게 물어보세요. 윈도우의 그룹 정책이 클립보드 기록을 꺼 두었으면 켜지지 않습니다. 관리자가 정책 파일의 `clipboard`를 `off`로 두면 모은 것을 지우고 쓰지 않습니다.': {
    en: 'Collecting what you copy may fall under your company’s security rules. Ask your security contact before turning it on at work. It doesn’t turn on if Windows Group Policy has clipboard history turned off. If an administrator sets `clipboard` to `off` in the policy file, what was collected is deleted and the tool isn’t used.',
    ja: 'コピーしたものを集めることは、会社のセキュリティ規則に触れる場合があります。会社のパソコンでオンにする前にセキュリティ担当者に確認してください。Windows のグループポリシーがクリップボードの履歴を無効にしている場合はオンになりません。管理者がポリシーファイルの`clipboard`を`off`にすると、集めたものを削除して使いません。',
    'zh-Hans': '收集复制内容可能涉及公司的安全规定。在公司电脑上开启前请先询问安全负责人。如果 Windows 组策略已禁用剪贴板历史记录，则无法开启。管理员在策略文件中将`clipboard`设为`off`时，会删除已收集的内容并停用。',
    vi: 'Việc thu thập nội dung sao chép có thể liên quan đến quy định bảo mật của công ty. Hãy hỏi người phụ trách bảo mật trước khi bật trên máy công ty. Không bật được nếu chính sách nhóm của Windows đã tắt lịch sử bảng nhớ tạm. Nếu quản trị viên đặt `clipboard` là `off` trong tệp chính sách thì nội dung đã thu thập bị xóa và công cụ không được dùng.'
  },
  '비밀번호 앱이 표시한 것은 읽지 않습니다. 비밀번호처럼 보이는 것은 파일에 적지 않고 10분 동안 가려 두었다가 지웁니다. 주민등록번호 같은 번호는 가려서 남깁니다. 그래도 `spring2026`처럼 낱말 같은 비밀번호와 그림 속의 글은 그대로 남습니다. 남으면 안 되는 것을 복사하기 전에는 ‘다음 한 번만 빼기’나 ‘멈추기’를 누르세요.': {
    en: 'Content marked by a password app is not read. Content that looks like a password isn’t written to a file; it is hidden for 10 minutes and then deleted. Numbers such as resident registration numbers are kept redacted. Still, word-like passwords such as `spring2026` and text inside pictures are kept as they are. Before copying something that must not be kept, use “Skip the next copy” or “Pause”.',
    ja: 'パスワード管理アプリが印を付けた内容は読み取りません。パスワードに見える内容はファイルに書かず、10分間隠してから削除します。住民登録番号のような番号は伏せて残します。それでも`spring2026`のような単語風のパスワードや画像内の文字はそのまま残ります。残ってはいけないものをコピーする前に、「次の1回だけ除外」か「一時停止」を押してください。',
    'zh-Hans': '密码管理应用标记过的内容不会读取。看起来像密码的内容不会写入文件，会隐藏10分钟后删除。身份证号之类的号码会打码保留。即便如此，像`spring2026`这样类似单词的密码和图片中的文字仍会原样保留。复制不能保留的内容前，请按“仅跳过下一次”或“暂停”。',
    vi: 'Nội dung được ứng dụng quản lý mật khẩu đánh dấu sẽ không được đọc. Nội dung giống mật khẩu không ghi vào tệp mà bị ẩn 10 phút rồi xóa. Các số như số đăng ký cư trú được che rồi giữ lại. Dù vậy, mật khẩu giống từ thường như `spring2026` và chữ trong hình vẫn được giữ nguyên. Trước khi sao chép thứ không được giữ lại, hãy nhấn “Bỏ qua lần kế tiếp” hoặc “Tạm dừng”.'
  },
  '꺼내 쓰기': {
    en: 'Using what you collected',
    ja: '取り出して使う',
    'zh-Hans': '取出使用',
    vi: 'Lấy ra dùng'
  },
  '{{v5_tool_clips_key}}를 누르거나 도구 화면에서 엽니다. 글, 이름, ‘어제’로 찾고 [[Enter]]를 누르면 클립보드에 넣고 창을 닫습니다. 붙일 곳에서 붙여 넣으세요. [[Ctrl+Enter]]는 서식을 빼고 글만 넣습니다. 자주 쓰는 것은 고정하면 기간이 지나도 남습니다.': {
    en: 'Press {{v5_tool_clips_key}} or open it from the Tools screen. Search by text, name or “yesterday”; [[Enter]] puts the item on the clipboard and closes the window. Then paste where you need it. [[Ctrl+Enter]] puts plain text without formatting. Pin what you use often and it stays after the period ends.',
    ja: '{{v5_tool_clips_key}}を押すか、ツール画面から開きます。テキスト、名前、「昨日」で探し、[[Enter]]を押すとクリップボードに入れてウィンドウを閉じます。貼り付けたい場所で貼り付けてください。[[Ctrl+Enter]]は書式を除いたテキストだけを入れます。よく使うものは固定すると期間が過ぎても残ります。',
    'zh-Hans': '按 {{v5_tool_clips_key}} 或从工具界面打开。可按文本、名称或“昨天”查找，按 [[Enter]] 放入剪贴板并关闭窗口，然后在需要的地方粘贴。[[Ctrl+Enter]] 只放入不带格式的文本。常用内容固定后，超过期限也会保留。',
    vi: 'Nhấn {{v5_tool_clips_key}} hoặc mở từ màn hình Công cụ. Tìm theo văn bản, tên hoặc “hôm qua”, nhấn [[Enter]] để đưa vào bảng nhớ tạm và đóng cửa sổ, rồi dán vào nơi cần. [[Ctrl+Enter]] chỉ đưa văn bản không định dạng. Ghim thứ hay dùng thì hết hạn vẫn còn.'
  },
  '기록과 할 일로 보내기': {
    en: 'Sending to entries and tasks',
    ja: '記録やタスクに送る',
    'zh-Hans': '发送到记录和待办',
    vi: 'Gửi vào bản ghi và việc cần làm'
  },
  '창에서 [[Ctrl+N]]으로 오늘 일지나 다른 기록에 붙이고, [[Ctrl+T]]로 할 일을 만듭니다. 글은 스니펫으로 저장할 수도 있습니다. 보낸 것은 보통 기록이라 백업과 맞추기에 들어가며, 클립보드 모음을 꺼도 남습니다. 방금 보낸 것은 5분 안에 창에서 실행 취소합니다.': {
    en: 'In the window, [[Ctrl+N]] adds to today’s journal or another entry and [[Ctrl+T]] makes a task. Text can also be saved as a snippet. What you send is a normal entry, so it is in backups and sync and stays even if you turn clipboard history off. You can undo the last send from the window within 5 minutes.',
    ja: 'ウィンドウで[[Ctrl+N]]は今日の日誌やほかの記録に追加し、[[Ctrl+T]]はタスクを作ります。テキストはスニペットとしても保存できます。送ったものは通常の記録なので、バックアップと同期に含まれ、クリップボード履歴をオフにしても残ります。直前に送ったものは5分以内ならウィンドウで元に戻せます。',
    'zh-Hans': '在窗口中按 [[Ctrl+N]] 添加到今天的日志或其他记录，按 [[Ctrl+T]] 创建待办。文本也可保存为代码片段。发送的内容是普通记录，包含在备份和同步中，关闭剪贴板历史后仍保留。刚发送的内容可在 5 分钟内在窗口中撤销。',
    vi: 'Trong cửa sổ, [[Ctrl+N]] thêm vào nhật ký hôm nay hoặc bản ghi khác, [[Ctrl+T]] tạo việc cần làm. Văn bản cũng lưu được thành đoạn mẫu. Nội dung đã gửi là bản ghi thông thường nên có trong sao lưu và đồng bộ, và vẫn còn khi tắt lịch sử bảng nhớ tạm. Có thể hoàn tác lần gửi vừa rồi trong cửa sổ trong vòng 5 phút.'
  },
  '멈추기와 설정': {
    en: 'Pausing and settings',
    ja: '一時停止と設定',
    'zh-Hans': '暂停与设置',
    vi: 'Tạm dừng và cài đặt'
  },
  '창의 멈추기 단추에서 10분, 1시간, 앱을 다시 켤 때까지 멈추거나 다음에 복사한 것 하나만 뺍니다. 윈도우의 알림 영역 아이콘과 맥의 메뉴 막대 아이콘에서도 됩니다. 앱을 잠근 동안에는 모으지 않습니다. 끄기, 두는 기간, 그림도 모으기, 휴대전화 번호 가리기, 단축키는 설정의 ‘도구’에 있습니다.': {
    en: 'From the pause button in the window, pause for 10 minutes, 1 hour or until the app restarts, or skip just the next copy. The notification area icon on Windows and the menu bar icon on macOS do this too. Nothing is collected while the app is locked. Turning it off, the period, collecting pictures, masking mobile numbers and the shortcut are under “Tools” in Settings.',
    ja: 'ウィンドウの一時停止ボタンから、10分、1時間、アプリの再起動まで停止するか、次の1回だけ除外できます。Windows の通知領域アイコンや macOS のメニューバーアイコンからもできます。アプリをロックしている間は収集しません。オフにする、保存期間、画像の収集、携帯電話番号を伏せる、ショートカットは設定の「ツール」にあります。',
    'zh-Hans': '可在窗口的暂停按钮中暂停 10 分钟、1 小时或直到应用重启，或只跳过下一次复制。Windows 通知区域图标和 macOS 菜单栏图标也可以。应用锁定期间不收集。关闭、保留期限、是否收集图片、手机号打码和快捷键在设置的“工具”中。',
    vi: 'Từ nút tạm dừng trong cửa sổ, tạm dừng 10 phút, 1 giờ hoặc đến khi ứng dụng khởi động lại, hoặc chỉ bỏ qua lần sao chép kế tiếp. Biểu tượng ở vùng thông báo trên Windows và thanh menu trên macOS cũng làm được. Không thu thập khi ứng dụng đang khóa. Tắt, thời hạn, thu thập hình ảnh, che số di động và phím tắt nằm ở mục “Công cụ” trong Cài đặt.'
  },
  '남는 곳과 지우기': {
    en: 'Where it is kept and deleting',
    ja: '保存場所と削除',
    'zh-Hans': '保存位置与删除',
    vi: 'Nơi lưu và xóa'
  },
  '이 컴퓨터의 `%LOCALAPPDATA%\\SNotion-Desktop\\Clips`에 암호로 바꿔 둡니다. 백업, 맞추기, 데이터 폴더 옮기기에 넣지 않습니다. 다른 컴퓨터로 옮긴 파일은 읽을 수 없지만, 같은 사용자로 도는 다른 프로그램은 막지 못합니다. 기간이 지난 것은 앱이 켜져 있을 때 지우므로 앱을 켜지 않으면 남아 있습니다. 끄거나 앱을 지우면 함께 지웁니다.': {
    en: 'Kept encrypted in `%LOCALAPPDATA%\\SNotion-Desktop\\Clips` on this computer. It isn’t included in backups, sync or moving the data folder. Files copied to another computer can’t be read, but other programs running as the same user can’t be stopped. Expired items are deleted while the app is running, so they remain if you don’t start it. Turning it off or uninstalling the app deletes them.',
    ja: 'このパソコンの`%LOCALAPPDATA%\\SNotion-Desktop\\Clips`に暗号化して保存します。バックアップ、同期、データフォルダーの移動には含めません。ほかのパソコンに移したファイルは読めませんが、同じユーザーで動くほかのプログラムは防げません。期間が過ぎたものはアプリの起動中に削除するため、起動しないと残ります。オフにするかアプリを削除すると一緒に削除します。',
    'zh-Hans': '加密保存在本机的`%LOCALAPPDATA%\\SNotion-Desktop\\Clips`中。不包含在备份、同步和数据文件夹迁移中。移到其他电脑的文件无法读取，但无法阻止以同一用户运行的其他程序。过期内容在应用运行时删除，所以不启动应用就会一直保留。关闭或卸载应用时会一并删除。',
    vi: 'Được mã hóa và lưu trong `%LOCALAPPDATA%\\SNotion-Desktop\\Clips` trên máy này. Không đưa vào sao lưu, đồng bộ hay di chuyển thư mục dữ liệu. Tệp chép sang máy khác không đọc được, nhưng không ngăn được chương trình khác chạy bằng cùng người dùng. Mục hết hạn bị xóa khi ứng dụng đang chạy, nên nếu không mở ứng dụng thì vẫn còn. Tắt công cụ hoặc gỡ ứng dụng sẽ xóa chúng.'
  },
  '이 컴퓨터의 `~/Library/Application Support/SNotion/Clips`에 암호로 바꿔 둡니다. 백업, 맞추기, 데이터 폴더 옮기기에 넣지 않습니다. 다른 컴퓨터로 옮긴 파일은 읽을 수 없지만, 같은 사용자로 도는 다른 프로그램은 막지 못합니다. 기간이 지난 것은 앱이 켜져 있을 때 지우므로 앱을 켜지 않으면 남아 있습니다. 앱을 휴지통에 버려도 남으므로 먼저 끄세요.': {
    en: 'Kept encrypted in `~/Library/Application Support/SNotion/Clips` on this computer. It isn’t included in backups, sync or moving the data folder. Files copied to another computer can’t be read, but other programs running as the same user can’t be stopped. Expired items are deleted while the app is running, so they remain if you don’t start it. Moving the app to the Trash leaves them, so turn it off first.',
    ja: 'このコンピュータの`~/Library/Application Support/SNotion/Clips`に暗号化して保存します。バックアップ、同期、データフォルダーの移動には含めません。ほかのコンピュータに移したファイルは読めませんが、同じユーザーで動くほかのプログラムは防げません。期間が過ぎたものはアプリの起動中に削除するため、起動しないと残ります。アプリをゴミ箱に入れても残るので、先にオフにしてください。',
    'zh-Hans': '加密保存在本机的`~/Library/Application Support/SNotion/Clips`中。不包含在备份、同步和数据文件夹迁移中。移到其他电脑的文件无法读取，但无法阻止以同一用户运行的其他程序。过期内容在应用运行时删除，所以不启动应用就会一直保留。把应用移到废纸篓后内容仍保留，请先关闭。',
    vi: 'Được mã hóa và lưu trong `~/Library/Application Support/SNotion/Clips` trên máy này. Không đưa vào sao lưu, đồng bộ hay di chuyển thư mục dữ liệu. Tệp chép sang máy khác không đọc được, nhưng không ngăn được chương trình khác chạy bằng cùng người dùng. Mục hết hạn bị xóa khi ứng dụng đang chạy, nên nếu không mở ứng dụng thì vẫn còn. Bỏ ứng dụng vào Thùng rác thì chúng vẫn còn, hãy tắt trước.'
  },
  '화면을 함께 볼 때': {
    en: 'While sharing your screen',
    ja: '画面を共有しているとき',
    'zh-Hans': '共享屏幕时',
    vi: 'Khi đang chia sẻ màn hình'
  },
  '화면을 공유하거나 원격 지원을 받는 동안에는 이 창을 열지 마세요. 모은 것이 상대에게 그대로 보입니다.': {
    en: 'Don’t open this window while sharing your screen or getting remote support. What you collected would be visible to others.',
    ja: '画面共有やリモートサポートの間は、このウィンドウを開かないでください。集めたものが相手にそのまま見えます。',
    'zh-Hans': '共享屏幕或接受远程协助时请不要打开此窗口。收集的内容会被对方直接看到。',
    vi: 'Đừng mở cửa sổ này khi đang chia sẻ màn hình hoặc nhận hỗ trợ từ xa. Người khác sẽ thấy nội dung đã thu thập.'
  },
  '앞 버전으로 내릴 때': {
    en: 'Before going back to an older version',
    ja: '前のバージョンに戻すとき',
    'zh-Hans': '降回旧版本前',
    vi: 'Trước khi hạ về phiên bản cũ'
  },
  '5.25.0 이하로 내리기 전에 클립보드 모음을 끄세요. 앞 버전은 모아 둔 것을 지우지도, 기간이 지난 것을 치우지도 못합니다.': {
    en: 'Turn clipboard history off before going back to 5.25.0 or earlier. Older versions can neither delete what was collected nor clear expired items.',
    ja: '5.25.0以前に戻す前に、クリップボード履歴をオフにしてください。前のバージョンは、集めたものを削除することも、期限切れを片付けることもできません。',
    'zh-Hans': '降回 5.25.0 或更早版本前，请先关闭剪贴板历史。旧版本既无法删除已收集的内容，也无法清理过期内容。',
    vi: 'Hãy tắt lịch sử bảng nhớ tạm trước khi hạ về 5.25.0 trở xuống. Phiên bản cũ không xóa được nội dung đã thu thập, cũng không dọn được mục hết hạn.'
  },
  '받아쓰고 찾기': {
    en: 'Transcribe and find',
    ja: '文字起こしして探す',
    'zh-Hans': '转写后查找',
    vi: 'Chép lời rồi tìm'
  },
  '녹음 띠에서 ‘받아쓰기’를 누르면 이 컴퓨터가 녹음의 말을 글로 옮깁니다. 저절로 시작하지는 않습니다. 끝나면 ‘말 찾기’에 낱말을 적고, 찾은 줄을 눌러 그때부터 듣습니다. 회의록을 써 주는 기능이 아닙니다. 적어 두지 않은 말이 언제 나왔는지 찾는 데 씁니다.': {
    en: 'Press “Transcribe” on the recording bar and this computer turns the speech in the recording into text. It never starts by itself. When it’s done, type a word in “Find words” and click a line that matches to listen from there. It doesn’t write minutes for you. Use it to find when something you didn’t write down was said.',
    ja: '録音バーの「文字起こし」を押すと、このコンピューターが録音の言葉を文章にします。自動では始まりません。終わったら「言葉を探す」に単語を入力し、見つかった行を押すとそこから聞けます。議事録を書く機能ではありません。書き留めていない言葉がいつ出たかを探すために使います。',
    'zh-Hans': '在录音栏上点“转写”，这台电脑会把录音中的话转成文字。它不会自行开始。完成后在“查找词语”中输入词语，点找到的行即可从那里收听。这不是代写会议纪要的功能，用于查找没有记下的话是什么时候说的。',
    vi: 'Bấm “Chép lời” trên thanh ghi âm, máy tính này sẽ chép lời trong bản ghi thành chữ. Việc này không tự bắt đầu. Khi xong, nhập một từ vào “Tìm lời nói” rồi bấm vào dòng tìm thấy để nghe từ đó. Đây không phải tính năng viết biên bản họp. Dùng để tìm xem điều bạn chưa ghi lại được nói lúc nào.'
  },
  '받아쓰기 파일 가져오기': {
    en: 'Bring the transcription file',
    ja: '文字起こしファイルを持ってくる',
    'zh-Hans': '取得语音转写文件',
    vi: 'Mang tệp chép lời vào'
  },
  '앱은 받아쓰기 파일(모델)을 내려받지 않습니다. 인터넷이 되는 컴퓨터에서 `https://huggingface.co/cstr/cohere-transcribe-2.0-nano-GGUF`의 `cohere-transcribe-2-nano-q8_0.gguf`를 받아 옮겨 온 뒤, 설정의 ‘도구’에 있는 ‘녹음에서 말 찾기’에서 ‘파일 고르기…’로 고릅니다. 크기는 504,498,240바이트(앱에는 481 MB로 보입니다), SHA-256은 `190d17c4cc5eb57cea55d4b8dae41ec1c033c6f7e8a7bd1efcd526d0cc4e9037`입니다. 하나라도 다르면 쓰지 않습니다. 라이선스는 Apache-2.0입니다.': {
    en: 'The app doesn’t download the transcription file (the model). On a computer with internet, get `cohere-transcribe-2-nano-q8_0.gguf` from `https://huggingface.co/cstr/cohere-transcribe-2.0-nano-GGUF`, move it over, then choose it with “Choose file…” under “Find words in recordings” in “Tools” in Settings. It is 504,498,240 bytes (the app shows 481 MB) and its SHA-256 is `190d17c4cc5eb57cea55d4b8dae41ec1c033c6f7e8a7bd1efcd526d0cc4e9037`. If either differs, the file isn’t used. The license is Apache-2.0.',
    ja: 'アプリは文字起こしファイル（モデル）をダウンロードしません。インターネットにつながるコンピューターで`https://huggingface.co/cstr/cohere-transcribe-2.0-nano-GGUF`の`cohere-transcribe-2-nano-q8_0.gguf`を入手して移し、設定の「ツール」にある「録音の言葉を探す」で「ファイルを選択…」を押して選びます。サイズは504,498,240バイト（アプリでは481 MBと表示されます）、SHA-256は`190d17c4cc5eb57cea55d4b8dae41ec1c033c6f7e8a7bd1efcd526d0cc4e9037`です。どちらかが違うと使いません。ライセンスはApache-2.0です。',
    'zh-Hans': '应用不会下载语音转写文件（模型）。请在能上网的电脑上从 `https://huggingface.co/cstr/cohere-transcribe-2.0-nano-GGUF` 下载 `cohere-transcribe-2-nano-q8_0.gguf`，拷贝过来后，在设置“工具”中的“在录音中查找词语”里点“选择文件…”选中它。大小为 504,498,240 字节（应用中显示为 481 MB），SHA-256 为 `190d17c4cc5eb57cea55d4b8dae41ec1c033c6f7e8a7bd1efcd526d0cc4e9037`。任一不符就不会使用。许可证为 Apache-2.0。',
    vi: 'Ứng dụng không tải tệp chép lời (mô hình). Trên máy có internet, tải `cohere-transcribe-2-nano-q8_0.gguf` từ `https://huggingface.co/cstr/cohere-transcribe-2.0-nano-GGUF`, chép sang máy này rồi chọn bằng “Chọn tệp…” ở mục “Tìm lời nói trong bản ghi âm” trong “Công cụ” của Cài đặt. Tệp dài 504.498.240 byte (ứng dụng hiện 481 MB), SHA-256 là `190d17c4cc5eb57cea55d4b8dae41ec1c033c6f7e8a7bd1efcd526d0cc4e9037`. Nếu một trong hai không khớp thì tệp không được dùng. Giấy phép là Apache-2.0.'
  },
  '걸리는 시간과 기다림': {
    en: 'How long it takes and when it waits',
    ja: 'かかる時間と待つとき',
    'zh-Hans': '所需时间与等待',
    vi: 'Mất bao lâu và khi nào chờ'
  },
  '컴퓨터에 따라 녹음 길이의 1~4배가 걸립니다. 그동안 다른 일을 하거나 앱을 꺼도 되고, 다시 켜면 이어서 합니다. 메모리가 2GB 남아 있어야 시작합니다. 배터리로 쓰는 동안과 녹음, 화면 녹화, 영상을 만드는 동안에는 기다렸다가 저절로 이어서 합니다. 배터리로도 바로 하려면 ‘지금 빨리’를 누릅니다.': {
    en: 'Depending on the computer, it takes 1 to 4 times the length of the recording. You can do other things or quit the app meanwhile; it carries on when you open it again. It needs 2 GB of free memory to start. It waits while you’re on battery, recording audio or the screen, or making a video, then carries on by itself. To run it on battery right away, press “Speed up now”.',
    ja: 'コンピューターによって、録音の長さの1～4倍かかります。その間はほかの作業をしたりアプリを終了したりしてもかまいません。次に起動すると続きから行います。開始するには空きメモリが2GB必要です。バッテリーで使っているとき、録音、画面録画、動画の作成中は待ってから自動で続けます。バッテリーでもすぐに行うには「今すぐ速く」を押します。',
    'zh-Hans': '视电脑而定，需要录音时长 1～4 倍的时间。期间可以做别的事或退出应用，下次打开会接着做。开始前需要有 2GB 可用内存。使用电池时，以及录音、录屏、制作视频期间会先等待，之后自动继续。若使用电池也想马上进行，请点“立即加快”。',
    vi: 'Tùy máy, việc này mất từ 1 đến 4 lần độ dài bản ghi. Trong lúc đó bạn có thể làm việc khác hoặc tắt ứng dụng; lần mở sau sẽ làm tiếp. Cần còn trống 2 GB bộ nhớ mới bắt đầu. Khi đang dùng pin, ghi âm, quay màn hình hoặc tạo video, ứng dụng sẽ chờ rồi tự làm tiếp. Muốn làm ngay khi dùng pin thì bấm “Chép nhanh ngay”.'
  },
  '찾을 때': {
    en: 'When you search',
    ja: '探すとき',
    'zh-Hans': '查找时',
    vi: 'Khi tìm'
  },
  '두 글자까지는 적은 그대로만 찾고, 세 글자부터는 비슷하게 받아쓴 말도 찾습니다. 찾지 못했다고 해서 말하지 않은 것은 아니니 다른 낱말로도 찾아보세요. 여러 녹음을 한꺼번에 찾으려면 전체 찾기를 씁니다. 받아쓴 글도 첨부처럼 나오고, ‘녹음에서 비슷한 말 찾기’를 누르면 모든 녹음에서 비슷한 말을 찾습니다.': {
    en: 'Words of up to two characters are found only as typed; from three characters, similar transcriptions are found too. Not finding something doesn’t mean it wasn’t said, so try other words. To search many recordings at once, use global search. Transcripts show up there like other attachments, and “Find similar words in recordings” looks for similar words in every recording.',
    ja: '2文字までは入力したとおりにだけ探し、3文字からは似た形で書き起こされた言葉も探します。見つからなくても言わなかったとは限らないので、ほかの単語でも探してください。複数の録音をまとめて探すには全体検索を使います。文字起こしも添付ファイルのように表示され、「録音から似た言葉を探す」を押すとすべての録音で似た言葉を探します。',
    'zh-Hans': '两个字以内只按输入的原样查找，从三个字起也会找出转写得相近的词语。没找到不代表没说过，请换别的词再找。要一次查找多段录音，请用全局搜索。转写文字会像附件一样出现，点“在录音中查找相似的词语”会在所有录音中查找相似的词语。',
    vi: 'Từ có đến hai ký tự chỉ được tìm đúng như đã nhập; từ ba ký tự trở lên còn tìm cả những chỗ chép gần giống. Không tìm thấy không có nghĩa là không ai nói, hãy thử từ khác. Muốn tìm trong nhiều bản ghi cùng lúc, dùng tìm kiếm toàn bộ. Bản chép lời cũng hiện như tệp đính kèm, và “Tìm từ gần giống trong bản ghi âm” sẽ tìm từ gần giống trong mọi bản ghi.'
  },
  '틀린 곳': {
    en: 'Mistakes',
    ja: '間違い',
    'zh-Hans': '错误之处',
    vi: 'Chỗ sai'
  },
  '받아쓴 글에는 틀린 곳이 있고, 틀린 글도 멀쩡하게 읽힙니다. 숫자, 날짜, 이름은 줄을 눌러 다시 들어 확인하세요. 마이크를 말하는 사람 가까이 두면 덜 틀립니다. 컴퓨터 목소리 네 개로 만든 회의를 재면 글자 오류율이 깨끗한 소리에서 5.1%, 회의실 소리에서 17.3%였습니다. 사람 목소리로는 재지 않았습니다. 헤드셋을 쓴 화상 회의는 상대의 말이 녹음에 담기지 않아 받아쓸 수 없습니다.': {
    en: 'Transcripts contain mistakes, and wrong text can read perfectly well. Check numbers, dates and names by clicking the line and listening again. Keeping the microphone close to the speaker means fewer mistakes. Measured on a meeting made with four computer voices, the character error rate was 5.1% for clean sound and 17.3% for meeting-room sound. It hasn’t been measured with human voices. In a video call on a headset, the other side isn’t recorded, so it can’t be transcribed.',
    ja: '文字起こしには間違いがあり、間違った文章ももっともらしく読めます。数字、日付、名前は行を押して聞き直して確かめてください。マイクを話す人の近くに置くと間違いが減ります。コンピューターの声4つで作った会議で測ると、文字の誤り率はきれいな音で5.1%、会議室の音で17.3%でした。人の声では測っていません。ヘッドセットを使ったビデオ会議は相手の声が録音に入らないため、文字起こしできません。',
    'zh-Hans': '转写文字会有错误，错的文字读起来也可能很通顺。数字、日期、人名请点那一行重听确认。把麦克风放在说话人附近，错误会更少。用四种电脑合成声音制作的会议测量，字错误率在干净声音中为 5.1%，在会议室声音中为 17.3%。未用真人声音测量。戴耳机开视频会议时，对方的话不会录进来，因此无法转写。',
    vi: 'Bản chép lời có chỗ sai, và chữ sai vẫn có thể đọc rất trôi chảy. Hãy kiểm tra số, ngày tháng và tên bằng cách bấm vào dòng để nghe lại. Đặt micrô gần người nói thì ít sai hơn. Đo trên một cuộc họp tạo bằng bốn giọng máy, tỉ lệ sai ký tự là 5,1% với âm thanh sạch và 17,3% với âm thanh phòng họp. Chưa đo bằng giọng người. Khi họp video bằng tai nghe, lời phía bên kia không được ghi nên không chép được.'
  },
  '남는 것과 지우기': {
    en: 'What’s kept and how to delete it',
    ja: '残るものと削除',
    'zh-Hans': '保留的内容与删除',
    vi: 'Những gì còn lại và cách xóa'
  },
  '받아쓴 글은 그 기록의 첨부 파일이라 백업과 두 컴퓨터 맞추기에 들어갑니다. 받아쓴 녹음의 메뉴에는 ‘소리만 지우기…’와 ‘소리와 글 지우기’가 있고, 내보낼 때는 ‘회의 녹음과 받아쓴 글 넣기’를 켜야 함께 갑니다. 받아쓰기 파일은 이 컴퓨터의 앱 폴더에만 두고 백업과 맞추기에 넣지 않습니다. 설정에서 지울 수 있고, 앱을 지워도 남습니다. 관리자가 정책 파일에 `transcribe`를 `off`로 적으면 새로 받아쓸 수 없고, 이미 받아쓴 글은 볼 수 있습니다.': {
    en: 'A transcript is an attachment of the note, so it’s included in backups and in syncing between two computers. The menu of a transcribed recording has “Delete audio only…” and “Delete audio and transcript”, and when you export, turn on “Include meeting recordings and transcripts” to send them along. The transcription file stays only in the app folder on this computer and isn’t backed up or synced. You can delete it in Settings; it remains if you uninstall the app. If an administrator sets `transcribe` to `off` in the policy file, nothing new can be transcribed, though existing transcripts can still be read.',
    ja: '文字起こしはノートの添付ファイルなので、バックアップと2台のコンピューターの同期に含まれます。文字起こしした録音のメニューには「音声だけを削除…」と「音声と文字起こしを削除」があり、エクスポートするときは「会議の録音と文字起こしを含める」をオンにすると一緒に送れます。文字起こしファイルはこのコンピューターのアプリフォルダーだけに置き、バックアップや同期には含めません。設定で削除でき、アプリをアンインストールしても残ります。管理者がポリシーファイルで`transcribe`を`off`にすると新しく文字起こしできなくなり、すでにある文字起こしは読めます。',
    'zh-Hans': '转写文字是该记录的附件，因此会进入备份和两台电脑之间的同步。已转写录音的菜单中有“仅删除声音…”和“删除声音和转写文字”，导出时开启“包含会议录音和转写文字”才会一起带走。语音转写文件只放在这台电脑的应用文件夹中，不进入备份和同步。可在设置中删除，卸载应用后仍会保留。管理员在策略文件中把 `transcribe` 设为 `off` 后，无法再转写，但已有的转写文字仍可查看。',
    vi: 'Bản chép lời là tệp đính kèm của ghi chép nên được đưa vào sao lưu và đồng bộ giữa hai máy. Menu của bản ghi đã chép có “Chỉ xóa âm thanh…” và “Xóa âm thanh và bản chép lời”; khi xuất, bật “Kèm bản ghi âm cuộc họp và bản chép lời” thì chúng mới đi kèm. Tệp chép lời chỉ nằm trong thư mục ứng dụng trên máy này, không đưa vào sao lưu hay đồng bộ. Có thể xóa trong Cài đặt; gỡ ứng dụng thì tệp vẫn còn. Nếu quản trị viên đặt `transcribe` thành `off` trong tệp chính sách thì không chép lời mới được, còn bản chép đã có vẫn xem được.'
  },
  '이미 열린 기록': {
    en: 'Records already open',
    ja: '開いている記録',
    'zh-Hans': '已打开的记录',
    vi: 'Ghi chép đang mở'
  },
  '목록, 찾기, 링크, 알림에서 이미 열린 기록을 누르면 지금 탭을 바꾸지 않고 그 탭으로 갑니다. 아직 열지 않은 기록은 [[Ctrl]]을 누른 채 누르면 전처럼 뒤에 새 탭으로 엽니다.': {
    en: 'Clicking an already open record in a list, search, link or notification goes to its tab and leaves the current one alone. A record that is not open yet still opens in a new background tab when you click it with [[Ctrl]] held.',
    ja: '一覧、検索、リンク、通知で開いている記録を押すと、今のタブは変えずにそのタブへ移ります。まだ開いていない記録は、[[Ctrl]]を押しながら押すと、これまでどおり後ろの新しいタブに開きます。',
    'zh-Hans': '在列表、搜索、链接或通知中点击已打开的记录，会转到它的标签页而不改变当前标签页。尚未打开的记录，按住[[Ctrl]]点击仍像以前一样在后台的新标签页中打开。',
    vi: 'Bấm vào ghi chép đang mở trong danh sách, tìm kiếm, liên kết hay thông báo sẽ chuyển sang thẻ của nó, không thay thẻ hiện tại. Với ghi chép chưa mở, giữ [[Ctrl]] khi bấm vẫn mở trong thẻ mới ở phía sau như trước.'
  },
  '지우는 확인 창': {
    en: 'Delete confirmations',
    ja: '削除の確認',
    'zh-Hans': '删除确认',
    vi: 'Xác nhận xóa'
  },
  '지우는 것을 묻는 창은 ‘취소’에 초점이 있습니다. [[Enter]]를 누르면 취소되고, 지우려면 [[Tab]]으로 옮기거나 그 단추를 누릅니다.': {
    en: 'Dialogs that ask before deleting start on “Cancel”. [[Enter]] cancels; to delete, move with [[Tab]] or click the button.',
    ja: '削除を確認する画面は「キャンセル」に焦点があります。[[Enter]]でキャンセルし、削除するには[[Tab]]で移るか、そのボタンを押します。',
    'zh-Hans': '询问是否删除的窗口焦点在“取消”上。按[[Enter]]取消；要删除请用[[Tab]]移过去或点击该按钮。',
    vi: 'Hộp hỏi trước khi xóa đặt tiêu điểm ở “Hủy”. [[Enter]] là hủy; muốn xóa, chuyển bằng [[Tab]] hoặc bấm nút đó.'
  },
  '줄에 프로젝트 적기': {
    en: 'A project on a line',
    ja: '行にプロジェクトを書く',
    'zh-Hans': '在行中写项目',
    vi: 'Ghi dự án trên dòng'
  },
  '할 일이나 글의 줄에 `#프레스_교체`처럼 프로젝트 이름을 적으면 그 줄은 그 프로젝트의 것이 됩니다. 이름의 띄어쓰기는 `_`로 적습니다. 할 일의 날짜(`>`)는 줄 끝에 있어야 읽으니 `#`은 날짜 앞에 적습니다. 날짜 뒤에서 목록으로 고르면 앞으로 옮겨 줍니다. 들여 쓴 아랫줄이 따라가고, 제목에 적으면 그 제목 아래의 줄이 따라갑니다. 할 일 추가 칸과 편집기에서는 `#` 뒤에 글자를 치면 목록에서 고를 수 있고, 할 일의 메뉴와 고르기 막대에서도 바꿉니다. 이름이 같은 프로젝트가 있으면 `#4라인/점검`처럼 상위를 함께 적습니다. 최상위에 하나만 있으면 이름만 적은 것은 최상위의 것입니다.': {
    en: 'Write a project name on a task or text line, like `#Press_swap`, and the line belongs to that project. Write spaces in the name as `_`. A task’s date (`>`) is read only at the end of the line, so write `#` before the date. If you pick from the list after the date, it is moved in front. Indented lines below follow it, and on a heading it covers the lines under that heading. In the add-task box and the editor, type letters after `#` to pick from a list; you can also change it from a task’s menu and the selection bar. If projects share a name, write the parent too, like `#Line4/Check`. If only one of them is at the top level, the bare name means that one.',
    ja: 'タスクや本文の行に `#プレス_交換` のようにプロジェクト名を書くと、その行はそのプロジェクトのものになります。名前の空白は `_` で書きます。タスクの日付（`>`）は行末にあるときだけ読むため、`#` は日付の前に書きます。日付の後で一覧から選ぶと前に移します。字下げした下の行も従い、見出しに書くとその見出しの下の行が従います。タスク追加欄とエディターでは `#` の後に文字を打つと一覧から選べ、タスクのメニューと選択バーでも変更できます。同じ名前のプロジェクトがある場合は `#4ライン/点検` のように親も書きます。最上位に一つだけあるときは、名前だけ書いたものは最上位のものです。',
    'zh-Hans': '在待办或正文行中像 `#冲压机_更换` 那样写项目名称，该行即归入该项目。名称中的空格写作 `_`。待办的日期（`>`）只有在行末才会读取，因此 `#` 要写在日期之前。在日期之后从列表中选择时，会移到前面。缩进的下级行会跟随，写在标题上则涵盖该标题下的行。在添加待办框和编辑器中，在 `#` 后输入文字可从列表中选择，也可在待办菜单和选择栏中更改。若有同名项目，请连同上级一起写，如 `#4线/点检`。若只有一个位于顶层，只写名称即指顶层那个。',
    vi: 'Ghi tên dự án trên dòng việc hoặc văn bản, như `#Thay_máy_ép`, là dòng đó thuộc dự án ấy. Dấu cách trong tên ghi thành `_`. Ngày của việc (`>`) chỉ được đọc khi ở cuối dòng, nên ghi `#` trước ngày. Nếu chọn từ danh sách ở sau ngày, dấu được chuyển lên trước. Các dòng thụt vào bên dưới đi theo, ghi trên tiêu đề thì các dòng dưới tiêu đề đi theo. Ở ô thêm việc và trình soạn thảo, gõ chữ sau `#` để chọn từ danh sách; cũng đổi được từ menu của việc và thanh chọn. Nếu có dự án trùng tên, ghi kèm dự án cha như `#Chuyền4/Kiểm_tra`. Nếu chỉ có một dự án ở cấp cao nhất, ghi mỗi tên nghĩa là dự án đó.'
  },
  '프로젝트 화면의 다른 기록': {
    en: 'Other records on the project screen',
    ja: 'プロジェクト画面のほかの記録',
    'zh-Hans': '项目界面中的其他记录',
    vi: 'Bản ghi khác trên màn hình dự án'
  },
  '프로젝트 화면의 ‘다른 기록에 적은 것’에는 일지나 회의처럼 다른 기록의 줄에 그 프로젝트를 적은 것이 모입니다. 거기서 할 일을 끝내고, 글을 누르면 그 기록의 그 줄로 갑니다. 보고서, 정한 것, 못 끝낸 할 일 가져오기, 다음 회의도 줄의 프로젝트를 따릅니다.': {
    en: '“Written in other records” on the project screen gathers lines in journals, meetings and other records that name the project. Finish tasks there, or press the text to go to that line. Reports, decisions, carrying over unfinished tasks and next meetings also follow each line’s project.',
    ja: 'プロジェクト画面の「ほかの記録に書いたもの」には、日誌や会議などほかの記録の行でそのプロジェクトを書いたものが集まります。そこでタスクを完了でき、本文を押すとその記録のその行へ移動します。レポート、決めたこと、未完了タスクの取り込み、次の会議も行のプロジェクトに従います。',
    'zh-Hans': '项目界面的“写在其他记录中的内容”汇集日志、会议等其他记录中写了该项目的行。可在那里完成待办，点按文字可跳到该记录的那一行。报告、决定事项、带入未完成待办和下次会议也按行的项目归类。',
    vi: 'Mục “Ghi ở bản ghi khác” trên màn hình dự án gom các dòng trong nhật ký, cuộc họp và bản ghi khác có ghi dự án đó. Hoàn thành việc tại đó, hoặc bấm vào chữ để đến đúng dòng. Báo cáo, quyết định, chuyển việc chưa xong và cuộc họp tiếp theo cũng theo dự án của từng dòng.'
  },
  '이름을 바꾸거나 옮기면': {
    en: 'When you rename or move',
    ja: '名前の変更や移動をすると',
    'zh-Hans': '改名或移动时',
    vi: 'Khi đổi tên hoặc chuyển'
  },
  '프로젝트의 이름이나 상위를 바꾸면 본문의 `#이름`도 새 이름으로 바꿉니다. 알림의 ‘실행 취소’로 되돌립니다. 알림이 사라졌거나 앱을 끈 뒤에는 그 기록의 버전 기록에서 전의 글을 되살립니다. 휴지통의 기록, 템플릿, 반복 일정의 글은 바꾸지 않습니다. 두 컴퓨터에서 상대의 변경을 받기 전에 옛 이름으로 적은 줄은 옛 이름 그대로입니다. 프로젝트를 지우면 적어 둔 표시는 글자로 남고, 같은 이름의 하위 프로젝트가 하나만 있으면 그쪽으로 이어집니다.': {
    en: 'When you change a project’s name or parent, the `#name` in your text changes too. Restore it with “Undo” on the notice. If the notice is gone or the app was closed, restore the earlier text from the record’s version history. Records in the trash, templates and repeating-task text are not changed. Lines written with the old name on another computer before it received the change keep the old name. If you delete a project, its marks stay as text, and if exactly one sub-project has the same name they link to it.',
    ja: 'プロジェクトの名前や親を変えると、本文の `#名前` も新しい名前に変わります。通知の「元に戻す」で戻せます。通知が消えた後やアプリを終了した後は、その記録のバージョン履歴から以前の本文を復元します。ごみ箱の記録、テンプレート、繰り返しタスクの文は変更しません。別のパソコンで変更を受け取る前に古い名前で書いた行は古い名前のままです。プロジェクトを削除すると印は文字として残り、同じ名前の下位プロジェクトが一つだけあればそちらにつながります。',
    'zh-Hans': '更改项目名称或上级时，正文中的 `#名称` 也会改为新名称。可用通知中的“撤销”还原。若通知已消失或应用已关闭，请从该记录的版本历史中恢复之前的文字。回收站中的记录、模板和重复任务的文字不会更改。另一台电脑在收到更改前用旧名称写的行保持旧名称。删除项目后，已写的标记保留为文字；若恰有一个同名子项目，则关联到它。',
    vi: 'Khi đổi tên hoặc dự án cha, `#tên` trong nội dung cũng đổi sang tên mới. Hoàn tác bằng “Hoàn tác” trên thông báo. Nếu thông báo đã mất hoặc đã tắt ứng dụng, hãy khôi phục văn bản cũ từ lịch sử phiên bản của bản ghi. Bản ghi trong thùng rác, mẫu và nội dung việc lặp lại không bị đổi. Dòng ghi bằng tên cũ trên máy khác trước khi nhận thay đổi vẫn giữ tên cũ. Xoá dự án thì dấu đã ghi còn lại dạng chữ; nếu chỉ có một dự án con trùng tên thì liên kết sang đó.'
  }
} as const satisfies TextTable
