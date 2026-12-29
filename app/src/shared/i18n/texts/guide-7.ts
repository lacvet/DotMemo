import type { TextTable } from '.'

/** 5.33.0의 가이드와 새로운 기능 */
export default {
  '다른 앱의 기록 가져오기': { en: 'Notes from other apps', ja: 'ほかのアプリのノートを取り込む', 'zh-Hans': '导入其他应用的笔记', vi: 'Nhập ghi chú từ ứng dụng khác' },
  '설정의 ‘데이터’에서 ‘가져오기’를 열고 ‘다른 앱’을 고르세요. Obsidian, Notion, Logseq, Joplin, Evernote의 자료와 Markdown 폴더를 읽어 링크, 그림과 첨부, 태그, 할 일의 기한까지 옮깁니다. 가져온 뒤에 한 번에 휴지통으로 보낼 수도 있습니다.': {
    en: 'Open “Import” under “Data” in Settings and choose “Other app”. Notes from Obsidian, Notion, Logseq, Joplin, Evernote and Markdown folders come in with their links, images and attachments, tags and task due dates. You can also move everything you imported to Trash at once.',
    ja: '設定の「データ」で取り込みを開き、「ほかのアプリ」を選びます。Obsidian、Notion、Logseq、Joplin、EvernoteのノートとMarkdownフォルダーを、リンク、画像と添付、タグ、タスクの期限ごと移します。取り込んだものをまとめてゴミ箱に入れることもできます。',
    'zh-Hans': '在设置的“数据”中打开导入，选择“其他应用”。可读取 Obsidian、Notion、Logseq、Joplin、Evernote 的笔记和 Markdown 文件夹，并保留链接、图片和附件、标签及待办截止日期。导入后也可以一次全部移到回收站。',
    vi: 'Mở phần nhập trong “Dữ liệu” của Cài đặt rồi chọn “Ứng dụng khác”. Ghi chú từ Obsidian, Notion, Logseq, Joplin, Evernote và thư mục Markdown được chuyển sang kèm liên kết, ảnh và tệp đính kèm, thẻ, hạn của việc cần làm. Cũng có thể đưa toàn bộ phần vừa nhập vào thùng rác một lần.'
  },
  '다른 앱으로 내보내기': { en: 'Export to other apps', ja: 'ほかのアプリに書き出す', 'zh-Hans': '导出到其他应用', vi: 'Xuất sang ứng dụng khác' },
  '내보내기에서 형식을 ‘다른 앱’으로 고르면 Obsidian, Notion, Logseq, Joplin, Evernote가 읽는 모양으로 저장하고, 그 앱에서 여는 방법을 알려 줍니다.': {
    en: 'Choose “Other app” as the format when you export to save notes the way Obsidian, Notion, Logseq, Joplin or Evernote reads them. The window also tells you how to open them there.',
    ja: '書き出しで形式を「ほかのアプリ」にすると、Obsidian、Notion、Logseq、Joplin、Evernoteが読める形で保存し、そのアプリでの開き方も案内します。',
    'zh-Hans': '导出时将格式选为“其他应用”，即可保存为 Obsidian、Notion、Logseq、Joplin、Evernote 可读取的形式，并说明如何在该应用中打开。',
    vi: 'Khi xuất, chọn định dạng “Ứng dụng khác” để lưu theo dạng mà Obsidian, Notion, Logseq, Joplin hoặc Evernote đọc được, kèm cách mở trong ứng dụng đó.'
  },
  '회사의 AI 서버로 정리하기': {
    en: 'Tidy notes with your company’s AI server',
    ja: '社内のAIサーバーで整理',
    'zh-Hans': '用公司的 AI 服务器整理',
    vi: 'Sắp xếp ghi chú bằng máy chủ AI của công ty'
  },
  '설정의 ‘AI’에서 회사에 있는 vLLM 서버를 이으면 요약, 할 일 뽑기, 글 다듬기, 표로 정리, 번역을 시킬 수 있습니다. ‘기록에 묻기’는 물음에 맞는 기록을 찾아 답하고 근거를 보여 줍니다. 시킬 때만 고른 글을 그 서버로 보내고, 결과를 보고 넣기 전에는 기록이 바뀌지 않습니다.': {
    en: 'Connect your company’s vLLM server under “AI” in Settings to summarize, find tasks, polish writing, make tables and translate. “Ask your notes” finds matching notes, answers, and shows its sources. The text you pick is sent only when you ask, and your notes don’t change until you look at the result and insert it.',
    ja: '設定の「AI」で社内のvLLMサーバーに接続すると、要約、タスクの抜き出し、文章の手直し、表へのまとめ、翻訳を頼めます。「ノートに質問」は合うノートを探して答え、根拠も見せます。頼んだときだけ選んだ文章を送り、結果を見て入れるまでノートは変わりません。',
    'zh-Hans': '在设置的“AI”中连接公司的 vLLM 服务器后，可以摘要、提取待办、润色文字、整理成表格和翻译。“向笔记提问”会查找相符的笔记作答并显示依据。仅在您执行时发送所选文字，查看结果并插入之前笔记不会改变。',
    vi: 'Kết nối máy chủ vLLM của công ty trong “AI” của Cài đặt để tóm tắt, tìm việc cần làm, trau chuốt câu chữ, sắp thành bảng và dịch. “Hỏi ghi chú” tìm ghi chú phù hợp để trả lời và cho xem căn cứ. Phần bạn chọn chỉ được gửi khi bạn yêu cầu, và ghi chú không đổi cho tới khi bạn xem kết quả rồi chèn.'
  },
  'Claude Code와 Codex에서 바로 기록하기': {
    en: 'Write notes from Claude Code and Codex',
    ja: 'Claude CodeとCodexからそのまま記録',
    'zh-Hans': '在 Claude Code 和 Codex 中直接记录',
    vi: 'Ghi chú ngay từ Claude Code và Codex'
  },
  '설정의 ‘AI’에서 ‘안내 넣기’를 누르면, 이 컴퓨터의 Claude Code나 Codex에 “DotMemo에 오늘 작업 정리해 줘”라고 해서 기록과 일정, 할 일을 만들 수 있습니다.': {
    en: 'Click “Add guide” under “AI” in Settings, and you can tell Claude Code or Codex on this computer “Write up today’s work in DotMemo” to create notes, events and tasks.',
    ja: '設定の「AI」で「案内を入れる」を押すと、このコンピューターのClaude CodeやCodexに「DotMemoに今日の作業をまとめて」と頼んで、ノートや予定、タスクを作れます。',
    'zh-Hans': '在设置的“AI”中点击“添加说明”后，就可以对此电脑上的 Claude Code 或 Codex 说“把今天的工作整理到 DotMemo”，创建笔记、日程和待办。',
    vi: 'Bấm “Thêm hướng dẫn” trong “AI” của Cài đặt, rồi bạn có thể bảo Claude Code hoặc Codex trên máy này “Ghi lại việc hôm nay vào DotMemo” để tạo ghi chú, lịch và việc cần làm.'
  },
  'AI로 정리하기': { en: 'Tidying with AI', ja: 'AIで整理する', 'zh-Hans': '用 AI 整理', vi: 'Sắp xếp bằng AI' },
  '설정의 ‘AI’에서 회사에 있는 vLLM 서버의 주소를 적고 ‘연결 확인’을 누른 뒤 모델을 고릅니다. 이은 뒤 ‘점검’을 누르면 얼마나 빨리 답하는지와 쓸 수 있는 일을 보입니다. 주소는 `http://10.0.0.5:8000`처럼 적습니다. 앱에는 AI 모델이 들어 있지 않으므로 서버가 있어야 합니다. 회사 밖일 수 있는 주소는 한 번 더 묻습니다. 주소와 키는 이 컴퓨터에만 두고, 키는 암호로 보관합니다. 백업과 맞추기에는 들어가지 않습니다.': {
    en: 'Under “AI” in Settings, enter the address of your company’s vLLM server, click “Check connection”, then pick a model. Once connected, press “Check” to see how fast it answers and what will work. Write the address like `http://10.0.0.5:8000`. The app doesn’t include an AI model, so you need a server. If an address may be outside your company, the app asks once more. The address and key stay on this computer, and the key is stored encrypted. Neither goes into backups or sync.',
    ja: '設定の「AI」で社内のvLLMサーバーのアドレスを書き、「接続を確認」を押してからモデルを選びます。接続した後に「確認」を押すと、どのくらい速く答えるかと使えることを表示します。アドレスは`http://10.0.0.5:8000`のように書きます。アプリにAIモデルは入っていないため、サーバーが必要です。社外の可能性があるアドレスはもう一度確認します。アドレスとキーはこのコンピューターだけに置き、キーは暗号化して保存します。バックアップや同期には入りません。',
    'zh-Hans': '在设置的“AI”中填写公司 vLLM 服务器的地址，点击“检查连接”后选择模型。连接后点击“检查”，可查看回答速度和可用的功能。地址按 `http://10.0.0.5:8000` 的格式填写。应用不包含 AI 模型，因此需要服务器。可能在公司外部的地址会再确认一次。地址和密钥只保存在此电脑上，密钥加密保存，不会进入备份和同步。',
    vi: 'Trong “AI” của Cài đặt, nhập địa chỉ máy chủ vLLM của công ty, bấm “Kiểm tra kết nối” rồi chọn mô hình. Sau khi kết nối, bấm “Kiểm tra” để xem máy chủ trả lời nhanh thế nào và dùng được gì. Viết địa chỉ như `http://10.0.0.5:8000`. Ứng dụng không kèm mô hình AI nên cần có máy chủ. Địa chỉ có thể ở ngoài công ty sẽ được hỏi lại một lần. Địa chỉ và khóa chỉ nằm trên máy này, khóa được mã hóa. Cả hai không đi vào sao lưu hay đồng bộ.'
  },
  '기록의 ‘⋯’ 메뉴, 글을 고르면 나오는 서식 막대, 명령 팔레트에서 ‘AI로 정리’를 누릅니다. 요약, 할 일 뽑기, 글 다듬기, 표로 정리, 제목과 태그 짓기, 번역을 고르거나 시킬 말을 직접 적습니다. 글을 골랐으면 고른 글만 보냅니다. 다듬은 글은 바뀐 곳을 색으로 보여 줍니다. 넣을 곳을 누르기 전에는 기록이 바뀌지 않고, 넣은 뒤에는 [[Ctrl+Z]]로 되돌립니다. AI가 쓴 글은 틀릴 수 있으니 읽어 보고 넣으세요.': {
    en: 'Choose “Tidy with AI” from a note’s “⋯” menu, the formatting bar that appears when you select text, or the command palette. Pick a summary, tasks, polishing, a table, a title and tags, or a translation, or write your own instruction. If text is selected, only that text is sent. Polished text shows what changed in color. The note doesn’t change until you choose where to insert, and [[Ctrl+Z]] takes it back. AI can be wrong, so read before you insert.',
    ja: 'ノートの「⋯」メニュー、文章を選ぶと出る書式バー、コマンドパレットから「AIで整理」を選びます。要約、タスクの抜き出し、文章の手直し、表へのまとめ、タイトルとタグ、翻訳を選ぶか、頼むことを自分で書きます。文章を選んでいれば、その部分だけを送ります。整えた文章は変わったところを色で見せます。入れる場所を押すまでノートは変わらず、入れたあとは[[Ctrl+Z]]で戻せます。AIの文章は間違うことがあるので、読んでから入れてください。',
    'zh-Hans': '在笔记的“⋯”菜单、选中文字后出现的格式栏或命令面板中选择“用 AI 整理”。可选择摘要、提取待办、润色、整理成表格、拟定标题和标签、翻译，或自己写指令。选中了文字时只发送所选部分。润色结果会用颜色标出改动。在点击插入位置之前笔记不会改变，插入后可用 [[Ctrl+Z]] 撤销。AI 写的内容可能有误，请阅读后再插入。',
    vi: 'Chọn “Sắp xếp bằng AI” từ menu “⋯” của ghi chú, thanh định dạng hiện ra khi chọn chữ, hoặc bảng lệnh. Chọn tóm tắt, tìm việc cần làm, trau chuốt, sắp thành bảng, đặt tiêu đề và thẻ, dịch, hoặc tự viết chỉ dẫn. Nếu đã chọn chữ thì chỉ phần đó được gửi. Bản trau chuốt tô màu chỗ thay đổi. Ghi chú không đổi cho tới khi bạn bấm nơi chèn, và [[Ctrl+Z]] sẽ hoàn tác. AI có thể sai nên hãy đọc trước khi chèn.'
  },
  '자주 시키는 말': { en: 'Instructions you use often', ja: 'よく頼むこと', 'zh-Hans': '常用指令', vi: 'Chỉ dẫn hay dùng' },
  '‘AI로 정리’에서 시킬 말을 적고 ‘지시 저장’을 누르면 다음부터 눌러서 시킵니다. 저장한 지시는 설정의 ‘AI’에서 지웁니다. 보고서의 ‘⋯’ 메뉴에서도 화면에 보이는 보고서를 요약하거나 프로젝트별로 정리할 수 있습니다.': {
    en: 'In “Tidy with AI”, write an instruction and click “Save instruction” to run it with a click next time. Remove saved instructions under “AI” in Settings. The “⋯” menu of a report can also summarize the report on screen or group it by project.',
    ja: '「AIで整理」で頼むことを書き、「指示を保存」を押すと、次からは押すだけで頼めます。保存した指示は設定の「AI」で消します。レポートの「⋯」メニューからも、画面のレポートを要約したりプロジェクトごとにまとめたりできます。',
    'zh-Hans': '在“用 AI 整理”中写下指令并点击“保存指令”，下次点一下即可执行。已保存的指令可在设置的“AI”中删除。在报告的“⋯”菜单中，也可以摘要屏幕上的报告或按项目归纳。',
    vi: 'Trong “Sắp xếp bằng AI”, viết chỉ dẫn rồi bấm “Lưu chỉ dẫn” để lần sau chỉ cần bấm. Xóa chỉ dẫn đã lưu trong “AI” của Cài đặt. Menu “⋯” của báo cáo cũng tóm tắt được báo cáo đang xem hoặc gom theo dự án.'
  },
  '명령 팔레트에서 ‘기록에 묻기’를 고르고 “압력 게이지는 언제 바꿨지?”처럼 묻습니다. 맞는 기록은 이 컴퓨터에서 찾고, 많아야 8개의 맞는 부분만 물음과 함께 보냅니다. 답의 번호는 근거로 보낸 기록이며 누르면 열립니다. 이어서 물을 수 있고, “내일 할 일로 넣어 줘”처럼 말하면 확인 카드가 나옵니다. 근거 기록을 열어 볼 때는 대화가 남고, 창을 닫으면 사라집니다. 남길 것은 새 기록으로 만드세요.': {
    en: 'Choose “Ask your notes” from the command palette and ask something like “When did we replace the pressure gauge?” Matching notes are found on this computer, and only the matching parts of up to 8 notes are sent with your question. The numbers in the answer are the notes that were sent. Click one to open it. You can ask follow-up questions, and saying “add it to tomorrow’s tasks” brings up a card to check. The conversation stays while you look at a note it used, and is gone once you close the window. Make a new note of anything you want to keep.',
    ja: 'コマンドパレットで「ノートに質問」を選び、「圧力計はいつ交換した？」のように質問します。合うノートはこのコンピューターで探し、多くても8件の合う部分だけを質問と一緒に送ります。回答の番号は根拠として送ったノートで、押すと開きます。続けて質問でき、「明日のタスクに入れて」と言うと確認カードが出ます。根拠のノートを開いて見る間は会話が残り、ウィンドウを閉じると消えます。残したいものは新しいノートにしてください。',
    'zh-Hans': '在命令面板中选择“向笔记提问”，像“压力表是什么时候换的？”这样提问。相符的笔记在此电脑上查找，最多只将 8 篇中的相关部分与问题一起发送。回答中的编号是作为依据发送的笔记，点击即可打开。可以继续提问，说“加到明天的待办”会出现确认卡片。打开作为依据的笔记查看时对话会保留，关闭窗口后会消失。需要保留的内容请存为新笔记。',
    vi: 'Chọn “Hỏi ghi chú” trong bảng lệnh rồi hỏi như “Thay đồng hồ áp suất khi nào?”. Ghi chú phù hợp được tìm ngay trên máy này và chỉ phần phù hợp của tối đa 8 ghi chú được gửi cùng câu hỏi. Số trong câu trả lời là ghi chú đã gửi làm căn cứ, bấm để mở. Bạn có thể hỏi tiếp, và khi nói “thêm vào việc ngày mai” thì thẻ xác nhận sẽ hiện ra. Cuộc trò chuyện vẫn còn khi bạn mở xem ghi chú làm căn cứ và mất khi đóng cửa sổ. Hãy lưu phần cần giữ thành ghi chú mới.'
  },
  '보내는 것과 보내지 않는 것': { en: 'What is sent and what isn’t', ja: '送るものと送らないもの', 'zh-Hans': '发送与不发送的内容', vi: 'Gửi gì và không gửi gì' },
  '시킬 때만, 이어 둔 서버 한 곳으로만 글을 보냅니다. 그림, 첨부 파일, 녹음은 보내지 않습니다. 그림에서 읽은 글과 받아쓴 글은 일정이나 회의록을 만들어 달라고 할 때만 보냅니다. 제목이나 본문에 주민등록번호처럼 보이는 번호가 있으면 먼저 알리고 가려서 보낼 수 있습니다. 설정의 ‘보내지 않을 태그’에 적은 태그가 붙은 기록은 보내지 않고 ‘기록에 묻기’에서도 뺍니다. 서버가 받은 글을 얼마나 보관하는지는 서버를 관리하는 사람에게 확인하세요.': {
    en: 'Text is sent only when you ask, and only to the one server you connected. Images, attachments and recordings aren’t sent. Text read from a picture and transcripts are sent only when you ask for events or minutes. If something in a title or note looks like a resident registration number, the app tells you first and can hide it before sending. Notes with a tag listed under “Tags never sent” in Settings aren’t sent and are left out of “Ask your notes”. Ask whoever runs the server how long it keeps what it receives.',
    ja: '頼んだときだけ、接続したサーバー1か所だけに文章を送ります。画像、添付ファイル、録音は送りません。画像から読み取った文字と文字起こしは、予定や議事録を頼んだときだけ送ります。タイトルや本文に住民登録番号のように見える番号があれば先に知らせ、隠して送れます。設定の「送らないタグ」に書いたタグが付いたノートは送らず、「ノートに質問」でも外します。サーバーが受け取った文章をどれだけ保存するかは、サーバーの管理者に確認してください。',
    'zh-Hans': '仅在您执行时，把文字发送到已连接的那一台服务器。图片、附件和录音不会发送。从图片识别的文字和转写文字，仅在您要求创建日程或会议纪要时发送。标题或正文中若有类似居民登记号码的内容，会先提醒，并可隐藏后发送。带有设置中“不发送的标签”的笔记不会发送，也不参与“向笔记提问”。服务器会将收到的文字保留多久，请向服务器管理员确认。',
    vi: 'Chỉ gửi chữ khi bạn yêu cầu và chỉ tới một máy chủ đã kết nối. Ảnh, tệp đính kèm và bản ghi âm không được gửi. Chữ đọc từ ảnh và bản chép lời chỉ được gửi khi bạn nhờ tạo lịch hoặc biên bản. Nếu trong tiêu đề hay nội dung có số trông như số đăng ký cư trú, ứng dụng báo trước và có thể che đi rồi gửi. Ghi chú có thẻ trong “Thẻ không gửi” của Cài đặt sẽ không được gửi và cũng bị bỏ khỏi “Hỏi ghi chú”. Hãy hỏi người quản lý máy chủ xem nội dung nhận được lưu trong bao lâu.'
  },
  'Claude Code와 Codex에 안내 넣기': {
    en: 'Add a guide to Claude Code and Codex',
    ja: 'Claude CodeとCodexに案内を入れる',
    'zh-Hans': '为 Claude Code 和 Codex 添加说明',
    vi: 'Thêm hướng dẫn cho Claude Code và Codex'
  },
  '설정의 ‘AI’ 아래쪽에서 ‘안내 넣기’를 누릅니다. 그 뒤 새 대화에서 “DotMemo에 오늘 작업 정리해 줘”, “내일 2시 회의 넣어 줘”라고 하면 AI가 글 파일을 만들어 앱으로 열고, 앱이 새 기록으로 가져옵니다. Claude Code는 `~/.claude/skills`에, Codex는 `~/.agents/skills`와 `~/.codex/AGENTS.md`에 넣습니다. 적혀 있던 지시는 그대로 두고, ‘빼기’를 누르면 앱이 넣은 것만 지웁니다. 앱을 다른 폴더로 옮겼으면 다시 넣으세요.': {
    en: 'Click “Add guide” at the bottom of “AI” in Settings. In a new chat, say “Write up today’s work in DotMemo” or “Add a meeting tomorrow at 2”. The AI writes a text file and opens it with the app, which brings it in as a new note. For Claude Code it goes in `~/.claude/skills`, and for Codex in `~/.agents/skills` and `~/.codex/AGENTS.md`. Instructions that were there stay, and “Remove” deletes only what the app added. If you move the app to another folder, add the guide again.',
    ja: '設定の「AI」の下のほうで「案内を入れる」を押します。そのあと新しい会話で「DotMemoに今日の作業をまとめて」「明日2時の会議を入れて」と頼むと、AIがテキストファイルを作ってアプリで開き、アプリが新しいノートとして取り込みます。Claude Codeは`~/.claude/skills`に、Codexは`~/.agents/skills`と`~/.codex/AGENTS.md`に入れます。書いてあった指示はそのまま残し、「外す」を押すとアプリが入れたものだけを消します。アプリを別のフォルダーに移したら入れ直してください。',
    'zh-Hans': '在设置的“AI”下方点击“添加说明”。之后在新对话中说“把今天的工作整理到 DotMemo”或“添加明天 2 点的会议”，AI 会写一个文本文件并用本应用打开，应用将其导入为新笔记。Claude Code 的说明放在 `~/.claude/skills`，Codex 的放在 `~/.agents/skills` 和 `~/.codex/AGENTS.md`。原有指令保持不变，点击“移除”只会删除本应用添加的内容。如果把应用移到了其他文件夹，请重新添加。',
    vi: 'Bấm “Thêm hướng dẫn” ở phần dưới của “AI” trong Cài đặt. Sau đó, trong cuộc trò chuyện mới, hãy nói “Ghi lại việc hôm nay vào DotMemo” hoặc “Thêm cuộc họp 2 giờ ngày mai”. AI viết một tệp văn bản rồi mở bằng ứng dụng, và ứng dụng nhập thành ghi chú mới. Claude Code dùng `~/.claude/skills`, Codex dùng `~/.agents/skills` và `~/.codex/AGENTS.md`. Chỉ dẫn có sẵn được giữ nguyên, và “Gỡ” chỉ xóa phần ứng dụng đã thêm. Nếu chuyển ứng dụng sang thư mục khác, hãy thêm lại.'
  },
  '다른 앱에서 가져오기': { en: 'Import from other apps', ja: 'ほかのアプリから取り込む', 'zh-Hans': '从其他应用导入', vi: 'Nhập từ ứng dụng khác' },
  '설정의 ‘데이터’에서 ‘가져오기’를 열고 ‘다른 앱’을 고른 뒤 폴더나 파일을 고르거나 끌어 놓습니다. Obsidian과 Logseq는 쓰던 폴더를 그대로, Notion은 ‘Markdown 및 CSV’로 받은 ZIP을, Joplin은 JEX를, Evernote는 ENEX를 고릅니다. 링크, 그림과 첨부, 태그, 할 일의 기한이 함께 옵니다. 폴더의 이름대로 프로젝트를 나누거나 한 프로젝트에 모읍니다. 제목과 날짜가 같은 기록이 있으면 건너뛰고, 원본은 바꾸지 않습니다. 가져온 뒤 ‘가져온 기록 모두 휴지통으로’를 누르면 되돌립니다.': {
    en: 'Open “Import” under “Data” in Settings, choose “Other app”, then pick or drop a folder or file. For Obsidian and Logseq pick the folder you use, for Notion the ZIP exported as “Markdown & CSV”, for Joplin a JEX file and for Evernote an ENEX file. Links, images and attachments, tags and task due dates come along. Sort notes into projects by folder name or put them all in one project. Notes with the same title and date are skipped, and the originals aren’t changed. To undo it, click “Move all imported notes to Trash” afterward.',
    ja: '設定の「データ」で取り込みを開き、「ほかのアプリ」を選んでから、フォルダーやファイルを選ぶかドロップします。ObsidianとLogseqは使っているフォルダーをそのまま、Notionは「Markdown & CSV」で書き出したZIPを、JoplinはJEXを、EvernoteはENEXを選びます。リンク、画像と添付、タグ、タスクの期限も一緒に入ります。フォルダー名でプロジェクトに分けるか、ひとつのプロジェクトにまとめます。タイトルと日付が同じノートがあれば飛ばし、元のファイルは変えません。取り込んだあと、まとめてゴミ箱に入れるボタンで元に戻せます。',
    'zh-Hans': '在设置的“数据”中打开导入，选择“其他应用”，然后选择或拖入文件夹或文件。Obsidian 和 Logseq 直接选择正在使用的文件夹，Notion 选择以“Markdown 和 CSV”导出的 ZIP，Joplin 选择 JEX，Evernote 选择 ENEX。链接、图片和附件、标签、待办截止日期会一并导入。可按文件夹名称分到各项目，或放入同一项目。标题和日期相同的笔记会跳过，原文件不会改变。导入后可用把导入的笔记全部移到回收站的按钮撤回。',
    vi: 'Mở phần nhập trong “Dữ liệu” của Cài đặt, chọn “Ứng dụng khác” rồi chọn hoặc thả thư mục hay tệp. Với Obsidian và Logseq, chọn thư mục đang dùng; với Notion, chọn ZIP xuất dạng “Markdown & CSV”; với Joplin, chọn JEX; với Evernote, chọn ENEX. Liên kết, ảnh và tệp đính kèm, thẻ, hạn của việc cần làm được chuyển theo. Có thể chia vào dự án theo tên thư mục hoặc gom vào một dự án. Ghi chú trùng tiêu đề và ngày sẽ bị bỏ qua, tệp gốc không đổi. Sau khi nhập, có nút đưa tất cả ghi chú vừa nhập vào thùng rác để hoàn tác.'
  },
  '{{export}}를 누르고 형식에서 ‘다른 앱’을 고른 뒤 열 앱을 고릅니다. 링크, 첨부, 할 일의 기한, 콜아웃을 그 앱이 읽는 모양으로 바꾸고, 저장한 파일을 그 앱에서 여는 방법을 보여 줍니다. 이 앱의 기록은 바뀌지 않습니다.': {
    en: 'Press {{export}}, choose “Other app” as the format, then pick the app. Links, attachments, task due dates and callouts are changed to what that app reads, and the window shows how to open the saved files there. Your notes in this app don’t change.',
    ja: '{{export}}を押して形式で「ほかのアプリ」を選び、開くアプリを選びます。リンク、添付、タスクの期限、コールアウトをそのアプリが読める形に変え、保存したファイルをそのアプリで開く方法を見せます。このアプリのノートは変わりません。',
    'zh-Hans': '按 {{export}}，在格式中选择“其他应用”，再选择要打开的应用。链接、附件、待办截止日期和标注会转换成该应用可读取的形式，并显示如何在该应用中打开保存的文件。本应用中的笔记不会改变。',
    vi: 'Nhấn {{export}}, chọn định dạng “Ứng dụng khác” rồi chọn ứng dụng sẽ mở. Liên kết, tệp đính kèm, hạn của việc cần làm và callout được đổi sang dạng ứng dụng đó đọc được, kèm cách mở tệp đã lưu trong ứng dụng đó. Ghi chú trong ứng dụng này không đổi.'
  },
  '캡처와 절차 기록이 더 빠르게': {
    en: 'Faster captures and step recordings', ja: 'キャプチャと手順の記録がより速く',
    'zh-Hans': '截图和步骤记录更快', vi: 'Chụp màn hình và ghi các bước nhanh hơn'
  },
  '단축키로 캡처하면 기다리지 않고 바로 화면을 읽습니다. 절차 기록은 Windows에서 누르자마자 누른 자리에 원을 보여 줍니다.': {
    en: 'Captures started with a shortcut now read the screen right away. On Windows, step recording shows the circle where you clicked as soon as you press the key.', ja: 'ショートカットで始めたキャプチャは、待たずにすぐ画面を読み取ります。Windowsの手順の記録では、押すとすぐにその場所へ円が表示されます。',
    'zh-Hans': '用快捷键截图时会立即读取屏幕。在 Windows 上记录步骤时，按下后会立即在相应位置显示圆圈。', vi: 'Khi chụp bằng phím tắt, ứng dụng đọc màn hình ngay lập tức. Trên Windows, vòng tròn hiện ngay tại vị trí con trỏ khi bạn nhấn phím ghi bước.'
  }
} satisfies TextTable
