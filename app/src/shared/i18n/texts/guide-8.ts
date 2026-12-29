import type { TextTable } from '.'

/** 5.34.0부터 1.0.0까지의 가이드와 새로운 기능 */
export default {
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
  '근거 기록을 열어도 남는 대화': {
    en: 'Conversations stay when you open a source',
    ja: '根拠のノートを開いても残る会話',
    'zh-Hans': '打开依据笔记后对话仍保留',
    vi: 'Mở ghi chú căn cứ mà không mất trò chuyện'
  },
  '‘기록에 묻기’에서 답의 근거가 된 기록을 열어도 묻던 대화가 남습니다. 알림의 ‘대화로 돌아가기’를 누르거나 ‘기록에 묻기’를 다시 열면 이어집니다. 창을 닫거나 앱을 잠그면 사라집니다.': {
    en: 'In “Ask your notes”, opening a note that an answer is based on no longer loses the conversation. Click “Back to conversation” in the notice or open “Ask your notes” again to go on. It is gone once you close the window or lock the app.',
    ja: '「ノートに質問」で回答の根拠になったノートを開いても、質問中の会話が残ります。通知の「会話に戻る」を押すか、「ノートに質問」をもう一度開くと続けられます。ウィンドウを閉じるかアプリをロックすると消えます。',
    'zh-Hans': '在“向笔记提问”中打开回答所依据的笔记后，对话仍会保留。点击通知中的“返回对话”或再次打开“向笔记提问”即可继续。关闭窗口或锁定应用后会消失。',
    vi: 'Trong “Hỏi ghi chú”, mở ghi chú làm căn cứ cho câu trả lời không còn làm mất cuộc trò chuyện. Bấm “Quay lại trò chuyện” trong thông báo hoặc mở lại “Hỏi ghi chú” để tiếp tục. Cuộc trò chuyện mất khi bạn đóng cửa sổ hoặc khóa ứng dụng.'
  },
  'AI 서버 점검': {
    en: 'AI server check',
    ja: 'AIサーバーの確認',
    'zh-Hans': 'AI 服务器检查',
    vi: 'Kiểm tra máy chủ AI'
  },
  '설정의 ‘AI’에서 ‘점검’을 누르면 이은 서버가 답하는지, 얼마나 빠른지, 할 일 뽑기와 일정 만들기를 쓸 수 있는지 보입니다. 지어낸 글만 보내고 기록은 보내지 않습니다.': {
    en: 'Press “Check” under “AI” in settings to see whether the connected server answers, how fast it is, and whether finding tasks and creating events will work. Only made-up text is sent, never your notes.',
    ja: '設定の「AI」で「確認」を押すと、接続したサーバーが答えるか、どのくらい速いか、タスクの抽出と予定の作成が使えるかを表示します。送るのは作り物の文章だけで、ノートは送りません。',
    'zh-Hans': '在设置的“AI”中点击“检查”，即可查看已连接的服务器能否回答、速度如何，以及能否提取待办和创建日程。只发送虚构的文字，不发送笔记。',
    vi: 'Bấm “Kiểm tra” trong mục “AI” của phần cài đặt để xem máy chủ đã kết nối có trả lời không, nhanh thế nào và có rút việc, tạo lịch được không. Chỉ gửi văn bản bịa ra, không gửi ghi chú.'
  },
  '새 이름 DotMemo': {
    en: 'A new name, DotMemo',
    ja: '新しい名前はDotMemo',
    'zh-Hans': '新名称 DotMemo',
    vi: 'Tên mới: DotMemo'
  },
  '예전 이름은 S-Notion입니다. 기록과 설정은 그대로 이어집니다. Windows에서는 작업 표시줄에 고정한 아이콘을 한 번 다시 고정해야 할 수 있습니다.': {
    en: 'S-Notion is the old name. Your notes and settings carry over as they are. On Windows you may need to pin the taskbar icon again once.',
    ja: 'S-Notionは以前の名前です。ノートと設定はそのまま引き継がれます。Windowsでは、タスクバーにピン留めしたアイコンを一度ピン留めし直す必要がある場合があります。',
    'zh-Hans': 'S-Notion 是旧名称。您的笔记和设置会原样保留。在 Windows 上，可能需要重新固定一次任务栏图标。',
    vi: 'S-Notion là tên cũ. Ghi chú và cài đặt được giữ nguyên. Trên Windows, có thể bạn cần ghim lại biểu tượng trên thanh tác vụ một lần.'
  },
  '말이나 그림으로 일정 등록': {
    en: 'Events from a sentence or a picture',
    ja: '文章や画像から予定を登録',
    'zh-Hans': '用一句话或图片创建日程',
    vi: 'Tạo lịch từ câu chữ hoặc ảnh'
  },
  '할 일 칸에 “화요일 3시 회의, 목요일부터 사흘 출장”처럼 적고 옆의 단추를 누르거나, 캡처에서 읽은 글의 ‘일정으로’를 누르세요. 확인 카드에서 고친 뒤 눌러야만 만듭니다. 설정의 ‘AI’에서 회사의 서버를 이어야 보입니다.': {
    en: 'Type something like “Meeting Tuesday at 3, business trip for three days from Thursday” in the task box and press the button beside it, or press “To calendar” on text read from a capture. Nothing is created until you check a card and press it. It appears once you connect your company’s server under “AI” in Settings.',
    ja: 'タスク欄に「火曜3時に会議、木曜から3日間出張」のように書いて横のボタンを押すか、キャプチャから読み取った文字の「予定にする」を押します。確認カードを直して押すまで作成しません。設定の「AI」で社内のサーバーに接続すると表示されます。',
    'zh-Hans': '在待办栏输入“周二 3 点开会，周四起出差三天”并点击旁边的按钮，或在截图识别的文字上点击“转为日程”。只有在确认卡片上修改并点击后才会创建。在设置的“AI”中连接公司的服务器后显示。',
    vi: 'Gõ như “Họp thứ Ba lúc 3 giờ, công tác ba ngày từ thứ Năm” vào ô việc cần làm rồi bấm nút bên cạnh, hoặc bấm “Thành lịch” trên chữ đọc từ ảnh chụp. Chỉ tạo khi bạn xem thẻ xác nhận và bấm. Mục này hiện sau khi kết nối máy chủ của công ty trong “AI” của Cài đặt.'
  },
  '회의록과 하루·한 주 초안': {
    en: 'Minutes and daily or weekly drafts',
    ja: '議事録と1日・1週間の下書き',
    'zh-Hans': '会议纪要与当日、本周草稿',
    vi: 'Biên bản họp và bản nháp ngày, tuần'
  },
  '‘AI로 정리’에서 받아쓴 녹음과 내가 적은 글로 회의록을 쓰고, 끝낸 일과 정한 것, 남은 일을 모아 하루나 한 주의 초안을 씁니다. 회의록의 줄에는 녹음의 어느 때에서 나왔는지 시각이 붙습니다.': {
    en: '“Tidy with AI” can write minutes from a transcribed recording and your own note, or gather finished tasks, decisions and open tasks into a draft of the day or week. Lines in the minutes show the time in the recording they came from.',
    ja: '「AIで整理」で、文字起こしした録音と自分のメモから議事録を書いたり、終えたタスク、決定事項、残りのタスクを集めて1日や1週間の下書きを書いたりします。議事録の行には、録音のどの時刻の話かが付きます。',
    'zh-Hans': '“用 AI 整理”可根据转写的录音和您的笔记撰写会议纪要，也可汇总已完成事项、决定和剩余待办，写成当日或本周草稿。纪要的各行会标明来自录音的哪个时刻。',
    vi: '“Sắp xếp bằng AI” có thể viết biên bản từ bản ghi âm đã chép lời và ghi chú của bạn, hoặc gom việc đã xong, quyết định và việc còn lại thành bản nháp ngày hay tuần. Các dòng trong biên bản có kèm thời điểm trong bản ghi âm.'
  },
  '기록에 이어서 묻기': {
    en: 'Follow-up questions about your notes',
    ja: 'ノートに続けて質問',
    'zh-Hans': '向笔记连续提问',
    vi: 'Hỏi tiếp về ghi chú'
  },
  '‘기록에 묻기’에서 답을 본 뒤 이어서 물을 수 있습니다. 답에서 할 일이나 일정을 만들어 달라고 하면 확인 카드가 나옵니다.': {
    en: 'In “Ask your notes” you can keep asking after an answer. Ask it to make a task or an event and a card to check appears.',
    ja: '「ノートに質問」で、回答を見たあとに続けて質問できます。タスクや予定を作るように頼むと、確認カードが出ます。',
    'zh-Hans': '在“向笔记提问”中，看到回答后可以继续提问。请它创建待办或日程时，会出现确认卡片。',
    vi: 'Trong “Hỏi ghi chú”, bạn có thể hỏi tiếp sau khi xem câu trả lời. Khi nhờ tạo việc hoặc lịch, thẻ xác nhận sẽ hiện ra.'
  },
  '이어서 찍을 때 바로 뜨는 캡처': {
    en: 'Captures that open at once when you take several',
    ja: '続けて撮るときにすぐ開くキャプチャ',
    'zh-Hans': '连续截图时立即打开',
    vi: 'Chụp liên tiếp mở ngay'
  },
  '한 번 캡처하면 10분 동안 다음 캡처를 미리 준비해 둡니다. 느리게 느껴지면 설정의 ‘캡처 속도 재기’로 재어 숫자를 복사할 수 있습니다.': {
    en: 'After a capture, the next one is kept ready for 10 minutes. If it feels slow, “Measure capture speed” in Settings gives you numbers to copy.',
    ja: '一度キャプチャすると、10分間は次のキャプチャを準備しておきます。遅く感じたら、設定の「キャプチャの速度を測る」で測った数値をコピーできます。',
    'zh-Hans': '截图一次后，会在 10 分钟内预先准备好下一次截图。如果感觉慢，可用设置中的“测量截图速度”测量并复制数值。',
    vi: 'Sau một lần chụp, lần chụp tiếp theo được chuẩn bị sẵn trong 10 phút. Nếu thấy chậm, “Đo tốc độ chụp màn hình” trong Cài đặt cho bạn các con số để sao chép.'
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
