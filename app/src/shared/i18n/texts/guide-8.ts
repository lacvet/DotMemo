import type { TextTable } from '.'

/** 5.34.0부터 1.0.0까지의 가이드와 새로운 기능 */
export default {
  'AI에게 말로 넣는 것이 늘었습니다': {
    en: 'Ask an AI tool to add more',
    ja: 'AIに頼んで入れられるものが増えました',
    'zh-Hans': '可以让 AI 工具添加更多内容',
    vi: 'Nhờ công cụ AI thêm được nhiều hơn'
  },
  'Claude Code와 Codex에 “내일 2시 회의 넣어 줘”, “다음 주 월요일 연차 넣어 줘”, “오늘 일지에 점검 결과 적어 줘”라고 하면 일정, 할 일, 일지, 연차, 알림까지 넣습니다. 앱에 뜨는 알림에서 바로 되돌립니다. 할 수 있는 말은 설정의 ‘AI’에 있습니다.': {
    en: 'Tell Claude Code or Codex “Add a meeting tomorrow at 2”, “Add a day off next Monday” or “Put the inspection result in today’s journal”, and it adds events, tasks, journal lines, days off and reminders. Undo it right from the message in the app. “AI” in Settings lists what you can say.',
    ja: 'Claude CodeやCodexに「明日2時の会議を入れて」「来週の月曜に休暇を入れて」「今日の日誌に点検結果を書いて」と頼むと、予定、タスク、日誌、休暇、通知まで入れます。アプリの通知からすぐ元に戻せます。頼める言葉は設定の「AI」にあります。',
    'zh-Hans': '对 Claude Code 或 Codex 说“添加明天 2 点的会议”“下周一添加年假”“把检查结果写进今天的日志”，即可添加日程、待办、日志、年假和提醒。可在应用的提示中立即撤销。能说什么请看设置的“AI”。',
    vi: 'Nói với Claude Code hoặc Codex “Thêm cuộc họp 2 giờ ngày mai”, “Thêm ngày phép thứ Hai tuần sau” hay “Ghi kết quả kiểm tra vào nhật ký hôm nay” để thêm lịch, việc, nhật ký, ngày phép và nhắc nhở. Hoàn tác ngay trong thông báo của ứng dụng. Xem những câu có thể nói trong “AI” của Cài đặt.'
  },
  '구성도가 든 보고서': {
    en: 'Reports with diagrams',
    ja: '構成図入りの報告書',
    'zh-Hans': '带结构图的报告',
    vi: 'Báo cáo có sơ đồ'
  },
  '“구성도를 그려서 보고서로 정리해 줘”라고 하면 AI가 결론부터 읽기 좋게 쓰고, 구성도와 흐름도를 본문에 그림으로 넣습니다. 그림은 앱이 인터넷 없이 그리고, 나중에 고칠 수 있습니다.': {
    en: 'Say “Write a report with a system diagram” and the AI puts the conclusion first, keeps it easy to read, and adds diagrams and flowcharts to the note. The app draws them without the internet, and you can edit them later.',
    ja: '「構成図を描いて報告書にまとめて」と頼むと、AIが結論から読みやすく書き、構成図やフロー図を本文に図として入れます。図はアプリがインターネットなしで描き、あとから直せます。',
    'zh-Hans': '说“画出结构图并整理成报告”，AI 会先写结论，行文清晰，并把结构图和流程图放入正文。图由应用离线绘制，之后也可以修改。',
    vi: 'Nói “Vẽ sơ đồ hệ thống và viết thành báo cáo”, AI sẽ nêu kết luận trước, viết dễ đọc và đưa sơ đồ, lưu đồ vào ghi chú. Ứng dụng tự vẽ không cần mạng và bạn có thể sửa sau.'
  },
  '새 스킬 이름 dotmemo': {
    en: 'The skill is now called dotmemo',
    ja: 'スキルの名前がdotmemoになりました',
    'zh-Hans': '技能名称改为 dotmemo',
    vi: 'Skill nay có tên dotmemo'
  },
  '예전에 넣은 안내(snotion-record)가 있으면 이 버전을 처음 켤 때 dotmemo로 바꾸고 알려 줍니다. 직접 고쳐 쓴 안내는 그대로 두며, 설정의 ‘AI’에서 ‘다시 넣기’를 누르면 바꿉니다.': {
    en: 'If you added the guide before (snotion-record), it is changed to dotmemo the first time you open this version, and the app tells you. A guide you edited yourself is left alone. Click “Add again” under “AI” in Settings to change it.',
    ja: '以前入れた案内（snotion-record）があれば、このバージョンを初めて開いたときにdotmemoへ変えてお知らせします。自分で書き直した案内はそのまま残し、設定の「AI」で「入れ直す」を押すと変わります。',
    'zh-Hans': '如果以前添加过说明（snotion-record），首次打开此版本时会改为 dotmemo 并提示您。您自己修改过的说明保持不变，在设置的“AI”中点击“重新添加”即可更换。',
    vi: 'Nếu trước đây bạn đã thêm hướng dẫn (snotion-record), nó sẽ được đổi thành dotmemo khi mở phiên bản này lần đầu và ứng dụng báo cho bạn. Hướng dẫn bạn đã tự sửa được giữ nguyên. Bấm “Thêm lại” trong “AI” của Cài đặt để đổi.'
  },
  '구글 달력을 함께 보기': {
    en: 'See Google Calendar too',
    ja: 'Googleカレンダーも一緒に表示',
    'zh-Hans': '一并查看 Google 日历',
    vi: 'Xem cùng Google Lịch'
  },
  '구글 달력의 일정이 달력, 주간 시간표, 오늘 화면에 함께 보입니다. 설정의 ‘사내 모드’에서 구글 계정을 이으세요. 읽기만 하고 구글의 일정은 바꾸지 않으며, 사내 모드를 켜면 연결하지 않습니다.': {
    en: 'Google Calendar events now appear in the calendar, the weekly timetable and Today. Connect your Google account under “Company mode” in Settings. DotMemo only reads the events and never changes them, and it doesn’t connect while company mode is on.',
    ja: 'Googleカレンダーの予定が、カレンダー、週間の時間割、今日の画面に一緒に表示されます。設定の「社内モード」でGoogleアカウントに接続してください。読み取るだけでGoogleの予定は変更せず、社内モードをオンにすると接続しません。',
    'zh-Hans': 'Google 日历的日程会一并显示在日历、周时间表和今天页面中。请在设置的“公司模式”中连接 Google 账号。只读取日程，不会更改；开启公司模式后不会连接。',
    vi: 'Lịch Google nay hiện cùng trong lịch, thời gian biểu tuần và trang Hôm nay. Hãy kết nối tài khoản Google trong “Chế độ công ty” của Cài đặt. Ứng dụng chỉ đọc, không thay đổi lịch trên Google, và không kết nối khi bật chế độ công ty.'
  },
  '그림과 임베딩까지 보는 점검': {
    en: 'The AI check covers images and embeddings',
    ja: '画像と埋め込みも調べる確認',
    'zh-Hans': '检查也涵盖图片和嵌入',
    vi: 'Kiểm tra AI xem cả ảnh và embedding'
  },
  '설정의 ‘AI’에서 ‘점검’을 누르면 이은 서버의 모델이 그림을 읽는지, 임베딩이 되는지도 알려 줍니다. 숫자를 그린 작은 그림과 짧은 글만 보내고 기록은 보내지 않습니다.': {
    en: '“Check” under “AI” in Settings now also tells you whether the connected server’s model reads images and whether embeddings work. It sends only a small picture of a number and a few words, never your notes.',
    ja: '設定の「AI」で「確認」を押すと、接続したサーバーのモデルが画像を読めるか、埋め込みが使えるかもわかります。数字を描いた小さな画像と短い文章だけを送り、ノートは送りません。',
    'zh-Hans': '在设置的“AI”中点击“检查”，还会告知所连服务器的模型能否读取图片、能否使用嵌入。只发送一张画有数字的小图片和简短文字，不会发送笔记。',
    vi: 'Bấm “Kiểm tra” trong “AI” của Cài đặt sẽ cho biết thêm mô hình trên máy chủ có đọc được ảnh không và embedding có dùng được không. Chỉ gửi một ảnh nhỏ vẽ con số và vài từ ngắn, không gửi ghi chú.'
  },
  '그림 속 일본어와 중국어 읽기': {
    en: 'Japanese and Chinese text in images',
    ja: '画像内の日本語と中国語を読み取り',
    'zh-Hans': '识别图片中的日语和中文',
    vi: 'Đọc chữ Nhật và chữ Trung trong ảnh'
  },
  '기록에 붙인 그림에서 일본어와 중국어 글자도 읽어 찾기에 나옵니다. 한 그림에 여러 언어가 섞여 있어도 됩니다. 이미 붙여 둔 그림은 뒤에서 한 번 다시 읽습니다.': {
    en: 'Text in the images you attach is now read in Japanese and Chinese too, so you can find it by searching. One image can mix languages. Images you already attached are read once more in the background.',
    ja: 'ノートに添付した画像の日本語と中国語も読み取り、検索で見つかるようになりました。1枚の画像に複数の言語が混ざっていても読み取ります。添付済みの画像は、裏側で一度だけ読み直します。',
    'zh-Hans': '现在也能读取笔记所附图片中的日语和中文，并可通过搜索找到。一张图片中混有多种语言也可以。已附加的图片会在后台重新读取一次。',
    vi: 'Chữ Nhật và chữ Trung trong ảnh đính kèm nay cũng được đọc và tìm thấy khi tìm kiếm. Một ảnh có thể lẫn nhiều ngôn ngữ. Ảnh đã đính kèm trước đây sẽ được đọc lại một lần ở chế độ nền.'
  },
  '빈 첫 줄로 올라가기': {
    en: 'Moving up to an empty first line', ja: '空の最初の行へ移動', 'zh-Hans': '移到空的首行', vi: 'Di chuyển lên dòng đầu trống'
  },
  '맨 위에 빈 줄을 넣고 ↑를 눌러도 올라가지 않아 글이 아랫줄에 적히던 것을 고쳤습니다.': {
    en: 'After adding an empty line at the top, the up arrow did not move to it and your text went into the line below. That is fixed.',
    ja: '一番上に空の行を入れて↑を押しても移動せず、文字が下の行に入っていた問題を直しました。',
    'zh-Hans': '修复了在最上方插入空行后按 ↑ 无法移到该行、文字被写入下一行的问题。',
    vi: 'Đã sửa lỗi sau khi thêm dòng trống ở trên cùng, phím ↑ không chuyển lên dòng đó và chữ bị ghi vào dòng bên dưới.'
  },
  '영어, 일본어, 중국어, 베트남어 받아쓰기': {
    en: 'Transcription in five languages',
    ja: '英語、日本語、中国語、ベトナム語の文字起こし',
    'zh-Hans': '支持英语、日语、中文和越南语转写',
    vi: 'Chép lời bằng năm ngôn ngữ'
  },
  '한국어로만 되던 녹음 받아쓰기가 다섯 언어로 됩니다. 말은 알아서 알아보니 고를 것이 없고, 쓰던 받아쓰기 파일을 그대로 씁니다. 이미 받아쓴 녹음은 ‘다시 받아쓰기’를 누르면 바뀝니다.': {
    en: 'Transcribing recordings used to work only in Korean. It now works in English, Japanese, Chinese and Vietnamese too. The language is recognized for you, and the same model file is used. For a recording that was already transcribed, transcribe it again.',
    ja: '韓国語だけだった録音の文字起こしが5つの言語でできます。言語は自動で見分けるので選ぶ必要はなく、今のモデルファイルをそのまま使います。文字起こし済みの録音は、もう一度文字起こしすると新しくなります。',
    'zh-Hans': '录音转写原来只支持韩语，现在支持五种语言。应用会自动识别语言，无需选择，并继续使用原有的模型文件。已转写的录音重新转写后即可更新。',
    vi: 'Trước đây chỉ chép lời được tiếng Hàn. Nay có thêm tiếng Anh, tiếng Nhật, tiếng Trung và tiếng Việt. Ứng dụng tự nhận ra ngôn ngữ và vẫn dùng tệp mô hình cũ. Với bản ghi đã chép lời, hãy chép lời lại.'
  },
  '화면의 언어로 적는 날짜': {
    en: 'Dates written in your language',
    ja: '画面の言語で書く日付',
    'zh-Hans': '用界面语言书写日期',
    vi: 'Ngày viết bằng ngôn ngữ của bạn'
  },
  '“Quote by Friday”나 “明日14時 取引先に電話”처럼 고른 언어로 날짜, 시각, 반복을 적으면 할 일의 기한이 됩니다. 한국어는 어느 언어에서나 알아듣습니다.': {
    en: 'Write dates, times and repeats in the language of the app, as in “Quote by Friday” or “Every Monday team report”, and they become the due date of the task. Korean is understood too.',
    ja: '「明日14時 取引先に電話」や「毎週月曜日 週報」のように、選んだ言語で日付、時刻、繰り返しを書くとタスクの期限になります。韓国語も読み取ります。',
    'zh-Hans': '用所选语言写下日期、时间和重复，如“明天14点 给供应商打电话”或“每周一 周报”，即可成为待办的期限。韩语也能识别。',
    vi: 'Viết ngày, giờ và cách lặp bằng ngôn ngữ của ứng dụng, như “Ngày mai 14h gọi nhà cung cấp” hay “Mỗi thứ hai báo cáo tuần”, và chúng thành hạn của việc. Tiếng Hàn cũng được hiểu.'
  },
  '공휴일의 나라 고르기': {
    en: 'Public holidays of your country',
    ja: '祝日の国を選ぶ',
    'zh-Hans': '选择公共假日所属国家',
    vi: 'Chọn nước cho ngày lễ'
  },
  '설정 ‘일반’의 ‘공휴일의 나라’에서 대한민국, 일본, 중국, 베트남, 미국 가운데 고르거나 끕니다. 달력과 영업일 계산이 함께 바뀝니다. 쓰던 대로면 대한민국입니다.': {
    en: 'Under “General” in Settings, choose South Korea, Japan, China, Vietnam or the United States in “Public holidays of”, or turn them off. The calendar and working days follow. It stays South Korea unless you change it.',
    ja: '設定の「一般」にある「祝日の国」で、韓国、日本、中国、ベトナム、アメリカから選ぶか、オフにできます。カレンダーと営業日の計算が合わせて変わります。変えなければ韓国のままです。',
    'zh-Hans': '在设置“常规”的“公共假日所属国家”中选择韩国、日本、中国、越南或美国，也可以关闭。日历和工作日计算会随之改变。不更改则仍为韩国。',
    vi: 'Trong mục “Chung” của Cài đặt, ở “Ngày lễ của nước”, chọn Hàn Quốc, Nhật Bản, Trung Quốc, Việt Nam hoặc Hoa Kỳ, hay tắt đi. Lịch và ngày làm việc thay đổi theo. Nếu không đổi thì vẫn là Hàn Quốc.'
  },
  '말이나 그림으로 일정 등록': {
    en: 'Events from a sentence or a picture',
    ja: '文章や画像から予定を登録',
    'zh-Hans': '用一句话或图片创建日程',
    vi: 'Tạo lịch từ câu chữ hoặc ảnh'
  },
  '회의록과 하루·한 주 초안': {
    en: 'Minutes and daily or weekly drafts',
    ja: '議事録と1日・1週間の下書き',
    'zh-Hans': '会议纪要与当日、本周草稿',
    vi: 'Biên bản họp và bản nháp ngày, tuần'
  },
  '할 일 칸이나 시간표의 빈 칸에 여러 일정을 말하듯 적고 ‘AI로 일정 만들기’를 누릅니다. 달력의 날짜를 우클릭하거나 명령 팔레트에서도 엽니다. 캡처의 글자 읽기에서 ‘일정으로’를 누르거나, 기록 속 그림을 우클릭하거나, 확인 창에 그림을 붙여 넣어도 됩니다. 그림의 글자는 이 컴퓨터에서 읽고 글만 보내며, 보내기 전에 고칠 수 있습니다. AI가 찾은 것은 카드로 보이고, 날짜와 시각을 확인하고 눌러야만 만듭니다. 만든 것은 알림의 ‘실행 취소’로 되돌립니다. 날짜는 틀릴 수 있으니 꼭 확인하세요.': {
    en: 'Write several plans as you would say them in the task box or an empty slot of the timetable, then press “Create events with AI”. You can also right-click a date in the calendar or use the command palette. With a picture, press “To calendar” after reading text from a capture, right-click an image in a note, or paste an image into the window. Text in the picture is read on this computer. Only the text is sent, and you can edit it first. What AI finds appears as cards, and nothing is created until you check the date and time and press. Undo from the notification. Dates can be wrong, so always check them.',
    ja: 'タスク欄や時間割の空き枠に、いくつかの予定を話すように書いて「AIで予定を作成」を押します。カレンダーの日付の右クリックやコマンドパレットからも開けます。キャプチャの文字読み取りで「予定にする」を押す、ノート内の画像を右クリックする、確認ウィンドウに画像を貼り付けることもできます。画像の文字はこのコンピューターで読み、文字だけを送ります。送る前に直せます。AIが見つけたものはカードで表示され、日付と時刻を確認して押すまで作成しません。作成したものは通知の「元に戻す」で戻せます。日付は間違うことがあるので、必ず確認してください。',
    'zh-Hans': '在待办栏或时间表的空白处像说话一样写下多个安排，然后点击“用 AI 创建日程”。也可以右键点击日历日期或使用命令面板打开。使用图片时，可在截图文字识别中点击“转为日程”，右键点击笔记中的图片，或把图片粘贴到确认窗口。图片中的文字在此电脑上识别，只发送文字，发送前可以修改。AI 找到的内容以卡片显示，确认日期和时间并点击后才会创建。可通过通知中的“撤销”还原。日期可能有误，请务必确认。',
    vi: 'Viết nhiều kế hoạch như đang nói vào ô việc cần làm hoặc ô trống trong thời gian biểu rồi bấm “Tạo lịch bằng AI”. Cũng có thể bấm chuột phải vào ngày trên lịch hoặc dùng bảng lệnh. Với ảnh, bấm “Thành lịch” sau khi đọc chữ từ ảnh chụp, bấm chuột phải vào ảnh trong ghi chú, hoặc dán ảnh vào cửa sổ xác nhận. Chữ trong ảnh được đọc ngay trên máy này, chỉ gửi chữ và bạn có thể sửa trước khi gửi. Những gì AI tìm thấy hiện thành thẻ và chỉ được tạo khi bạn kiểm tra ngày giờ rồi bấm. Hoàn tác từ thông báo. Ngày có thể sai nên hãy luôn kiểm tra.'
  },
  '받아쓴 녹음이 있는 기록에서 ‘AI로 정리’를 열면 ‘회의록 쓰기’가 나옵니다. 받아쓴 글과 내가 적은 글을 함께 보내 논의, 결정 사항, 할 일을 쓰고, 근거가 된 녹음의 시각을 붙입니다. 녹음에서 찾지 못한 시각은 표시해 알립니다. 회의록은 기록 아래에 더하기만 하고 적어 둔 글은 바꾸지 않습니다. ‘하루 초안’과 ‘한 주 초안’은 그 기록의 날짜를 기준으로 끝낸 일, 정한 것, 남은 일, 일정을 앱이 모으고 AI는 문장만 다듬습니다. 기록의 본문 전체는 보내지 않습니다.': {
    en: 'Open “Tidy with AI” in a note that has a transcribed recording and “Write minutes” appears. The transcript and your own note are sent together to write the discussion, decisions and tasks, with the time in the recording each line came from. Times that aren’t in the recording are marked. Minutes are only added below the note, and what you wrote stays as it is. “Draft of the day” and “Draft of the week” use the note’s date: the app gathers finished tasks, decisions, open tasks and the schedule, and AI only words the lines. Whole note bodies aren’t sent.',
    ja: '文字起こしした録音があるノートで「AIで整理」を開くと「議事録を書く」が出ます。文字起こしと自分のメモを一緒に送り、議論、決定事項、タスクを書いて、もとになった録音の時刻を付けます。録音に見つからない時刻には印を付けます。議事録はノートの下に加えるだけで、書いた文章は変えません。「1日の下書き」と「1週間の下書き」は、そのノートの日付を基準に、終えたタスク、決定事項、残りのタスク、予定をアプリが集め、AIは文章だけを整えます。ノートの本文全体は送りません。',
    'zh-Hans': '在有转写录音的笔记中打开“用 AI 整理”，会出现“撰写会议纪要”。转写文字和您的笔记会一起发送，写出讨论、决定事项和待办，并附上依据的录音时刻。录音中找不到的时刻会做标记。纪要只添加在笔记下方，不会更改您写的内容。“当日草稿”和“本周草稿”以该笔记的日期为准，由应用汇总已完成事项、决定、剩余待办和日程，AI 只润色语句。不会发送笔记全文。',
    vi: 'Mở “Sắp xếp bằng AI” trong ghi chú có bản ghi âm đã chép lời thì mục “Viết biên bản họp” sẽ hiện ra. Bản chép lời và ghi chú của bạn được gửi cùng nhau để viết phần thảo luận, quyết định và việc cần làm, kèm thời điểm trong bản ghi âm. Thời điểm không tìm thấy trong bản ghi âm sẽ được đánh dấu. Biên bản chỉ được thêm bên dưới ghi chú, nội dung bạn viết không đổi. “Bản nháp trong ngày” và “Bản nháp trong tuần” lấy ngày của ghi chú: ứng dụng gom việc đã xong, quyết định, việc còn lại và lịch, AI chỉ chỉnh câu chữ. Toàn bộ nội dung ghi chú không được gửi.'
  },
  '버전을 1.0.0부터 새로 셉니다': {
    en: 'Version numbers start again at 1.0.0',
    ja: 'バージョンを 1.0.0 から数え直します',
    'zh-Hans': '版本号从 1.0.0 重新开始',
    vi: 'Đánh số phiên bản lại từ 1.0.0'
  },
  'DotMemo 5.34.1의 다음 버전입니다. 숫자는 작아졌지만 더 새것이고, 기록과 설정은 그대로 이어집니다. Mac에서는 화면 기록과 마이크 권한을 한 번 다시 물을 수 있습니다.': {
    en: 'This is the version after DotMemo 5.34.1. The number is smaller but the app is newer, and your notes and settings carry over. On a Mac you may be asked once more for screen recording and microphone access.',
    ja: 'DotMemo 5.34.1 の次のバージョンです。数字は小さくなりましたが、こちらが新しく、ノートと設定はそのまま引き継がれます。Mac では画面収録とマイクの許可をもう一度求められることがあります。',
    'zh-Hans': '这是 DotMemo 5.34.1 的下一个版本。数字变小了，但版本更新，笔记和设置会原样保留。在 Mac 上可能会再次请求屏幕录制和麦克风权限。',
    vi: 'Đây là bản tiếp theo của DotMemo 5.34.1. Số nhỏ hơn nhưng là bản mới hơn, ghi chú và cài đặt vẫn được giữ nguyên. Trên Mac có thể bạn sẽ được hỏi lại một lần quyền ghi màn hình và micrô.'
  },
  '하위 프로젝트가 한눈에': {
    en: 'Sub-projects at a glance',
    ja: '下位プロジェクトがひと目で',
    'zh-Hans': '子项目一目了然',
    vi: 'Thấy ngay dự án con'
  },
  '프로젝트를 고르는 목록에서 하위 프로젝트가 아이콘까지 들어가고, 선으로 상위와 이어집니다. 지금 고른 프로젝트는 색으로 보입니다.': {
    en: 'In project lists, a sub-project’s icon now moves in with its name and a line joins it to its parent. The project in use is highlighted.',
    ja: 'プロジェクトを選ぶ一覧で、下位プロジェクトがアイコンごと字下げされ、線で上位とつながります。今選んでいるプロジェクトには色が付きます。',
    'zh-Hans': '在选择项目的列表中，子项目的图标会随名称一起缩进，并用线与上级相连。当前选中的项目会以颜色显示。',
    vi: 'Trong danh sách chọn dự án, biểu tượng của dự án con lùi vào cùng với tên và có đường nối với dự án cha. Dự án đang chọn được tô màu.'
  },
  '한 번에 다 보이는 메뉴': {
    en: 'Menus that show everything at once',
    ja: '一度に全部見えるメニュー',
    'zh-Hans': '一次显示全部的菜单',
    vi: 'Menu hiện hết trong một lần'
  },
  '기록 오른쪽 위의 ‘…’처럼 긴 메뉴가 창 높이만큼 펼쳐집니다. 창이 넉넉하면 굴리지 않아도 ‘휴지통으로 이동’까지 보입니다.': {
    en: 'Long menus, such as “…” at the top right of a note, now open to the height of the window. With enough room you see everything down to “Move to Trash” without scrolling.',
    ja: 'ノート右上の「…」のような長いメニューが、ウィンドウの高さまで開きます。高さに余裕があれば、スクロールせずに「ゴミ箱に移動」まで見えます。',
    'zh-Hans': '笔记右上角“…”这样的长菜单，会按窗口高度展开。窗口足够高时，不用滚动就能看到“移到回收站”。',
    vi: 'Các menu dài như “…” ở góc trên bên phải ghi chú sẽ mở theo chiều cao cửa sổ. Nếu đủ chỗ, bạn thấy hết đến “Chuyển vào Thùng rác” mà không cần cuộn.'
  }
} satisfies TextTable
