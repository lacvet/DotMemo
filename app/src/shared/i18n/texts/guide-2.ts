import type { TextTable } from '.'

export default {
  '[[Space]]는 재생과 멈춤, [[←]]와 [[→]]는 한 장씩, [[Shift]]와 함께 누르면 1초씩, [[J]]는 2초 전으로, [[↑]]와 [[↓]]는 앞뒤의 자른 자리로 갑니다. [[Alt]]와 화살표는 고른 것을 한 장씩 옮깁니다. [[Ctrl+Z]]로 되돌리고 [[Ctrl+Y]]로 다시 합니다. [[Ctrl+=]]과 [[Ctrl+-]]로 시간 줄을 넓히고 줄입니다. 전문가 모드에서는 [[T]]가 전환 넣기, [[H]]가 고른 것이 있는 줄 숨기기와 보이기, [[N]]이 끝에 붙기, [[Ctrl+Alt+V]]가 복사한 것의 효과와 모양만 붙이기, [[Ctrl+F]]가 자막에서 찾아 바꾸기입니다. [[?]]를 누르면 모든 단축키의 표가 나옵니다. 이름이나 키로 찾고, 표의 ‘화면 안내’로 창의 어디에 무엇이 있는지 다시 봅니다. 같은 표를 설정의 ‘단축키 모음’에서도 봅니다.': {
    en: '[[Space]] plays and pauses, [[←]] and [[→]] move one frame, with [[Shift]] one second, [[J]] goes back 2 seconds, and [[↑]] and [[↓]] go to the previous and next cut. [[Alt]] with the arrow keys moves the selected item by one frame. Undo with [[Ctrl+Z]] and redo with [[Ctrl+Y]]. [[Ctrl+=]] and [[Ctrl+-]] widen and narrow the timeline. In Expert mode, [[T]] adds a transition, [[H]] hides or shows the track of the selected item, [[N]] turns snapping on or off, [[Ctrl+Alt+V]] pastes only the effects and style of what you copied, and [[Ctrl+F]] finds and replaces in captions. [[?]] shows the table of all shortcuts. Search by name or key, and see again what is where in the window with “Tour” in the table. The same table is under “Keyboard shortcuts” in Settings.',
    ja: '[[Space]]は再生と停止、[[←]]と[[→]]は1フレームずつ、[[Shift]]と一緒に押すと1秒ずつ、[[J]]は2秒前へ、[[↑]]と[[↓]]は前後の切れ目に移ります。[[Alt]]と矢印キーは選んだものを1フレームずつ動かします。[[Ctrl+Z]]で元に戻し、[[Ctrl+Y]]でやり直します。[[Ctrl+=]]と[[Ctrl+-]]でタイムラインを広げたり縮めたりします。エキスパートモードでは[[T]]がトランジションの追加、[[H]]が選んだもののあるトラックの表示・非表示、[[N]]が端への吸着、[[Ctrl+Alt+V]]がコピーしたものの効果とスタイルだけの貼り付け、[[Ctrl+F]]が字幕の検索と置換です。[[?]]を押すとすべてのショートカットの表が出ます。名前やキーで探し、表の「画面の案内」でウィンドウのどこに何があるかをもう一度見られます。同じ表を設定の「ショートカット一覧」でも見られます。',
    'zh-Hans': '[[Space]] 播放和暂停，[[←]] 和 [[→]] 每次一帧，同时按 [[Shift]] 每次 1 秒，[[J]] 后退 2 秒，[[↑]] 和 [[↓]] 移到前后的剪切处。[[Alt]] 加方向键将所选项移动一帧。按 [[Ctrl+Z]] 撤销，按 [[Ctrl+Y]] 重做。用 [[Ctrl+=]] 和 [[Ctrl+-]] 放宽和缩小时间轴。在专家模式中，[[T]] 添加转场，[[H]] 隐藏或显示所选项所在的轨道，[[N]] 为吸附边缘，[[Ctrl+Alt+V]] 只粘贴所复制内容的效果和样式，[[Ctrl+F]] 在字幕中查找替换。按 [[?]] 会显示所有快捷键的表。可按名称或按键查找，也可用表中的“界面导览”再次查看窗口中哪里有什么。在设置的“快捷键一览”中也可查看同一张表。',
    vi: '[[Space]] để phát và dừng, [[←]] và [[→]] đi từng khung hình, nhấn cùng [[Shift]] đi từng giây, [[J]] lùi 2 giây, [[↑]] và [[↓]] đến chỗ cắt trước và sau. [[Alt]] cùng phím mũi tên dời mục đã chọn từng khung hình. Hoàn tác bằng [[Ctrl+Z]], làm lại bằng [[Ctrl+Y]]. [[Ctrl+=]] và [[Ctrl+-]] để phóng và thu dòng thời gian. Ở chế độ Chuyên gia, [[T]] thêm chuyển cảnh, [[H]] ẩn hoặc hiện rãnh chứa mục đã chọn, [[N]] bật hoặc tắt bám vào mép, [[Ctrl+Alt+V]] chỉ dán hiệu ứng và kiểu của mục đã sao chép, [[Ctrl+F]] tìm và thay trong phụ đề. Nhấn [[?]] để xem bảng tất cả phím tắt. Tìm theo tên hoặc phím, và xem lại chỗ nào có gì trong cửa sổ bằng “Giới thiệu màn hình” trong bảng. Bảng này cũng có ở “Danh sách phím tắt” trong Cài đặt.'
  },
  '느리거나 소리가 없을 때': { en: 'If it’s slow or has no sound', ja: '遅いとき、音が出ないとき', 'zh-Hans': '卡顿或没有声音时', vi: 'Khi bị chậm hoặc không có tiếng' },
  '재생이 밀리거나 그래픽 장치를 쓰지 못하는 컴퓨터에서는 작은 미리 보기 파일을 뒤에서 만들어 두고 그것으로 보여 줍니다. ‘미리 보기 준비’가 보이는 동안에도 고칠 수 있습니다. 그래도 재생이 밀리면 화질을 낮추고 ‘가볍게 보는 중’이라고 알립니다. 영상은 늘 원본으로 만듭니다. 영상에 소리를 넣는 기능이 없는 컴퓨터에서는 만들기 전에 소리 없이 만들지 묻습니다.': {
    en: 'On computers where playback lags or the graphics device can’t be used, a small preview file is made in the background and shown instead. You can edit while “Preparing preview” is shown. If playback still lags, the quality is lowered and “Lighter preview” is shown. The video is always made from the original. On a computer that can’t put sound in a video, you’re asked before it’s made whether to make it without sound.',
    ja: '再生が遅れたりグラフィックス装置を使えなかったりするパソコンでは、小さなプレビューファイルを裏で作り、それを表示します。「プレビューを準備中」が表示されている間も編集できます。それでも遅れるときは画質を下げ、「軽い画質で表示中」と知らせます。動画はいつも元の動画から作ります。動画に音を入れる機能がないパソコンでは、作る前に音なしで作るか確認します。',
    'zh-Hans': '在播放卡顿或无法使用图形设备的电脑上，会在后台生成小的预览文件并用它显示。显示“正在准备预览”期间也可以编辑。如果仍然卡顿，会降低画质并提示“正在以低画质预览”。视频始终由原文件生成。在无法为视频添加声音的电脑上，生成前会询问是否生成无声视频。',
    vi: 'Trên máy tính phát bị giật hoặc không dùng được thiết bị đồ họa, một tệp xem trước nhỏ được tạo ở nền và dùng để hiện. Khi thấy “Đang chuẩn bị xem trước” vẫn sửa được. Nếu vẫn giật, chất lượng được giảm xuống và hiện “Đang xem bản nhẹ”. Video luôn được tạo từ bản gốc. Trên máy tính không thể đưa âm thanh vào video, ứng dụng hỏi trước có tạo video không tiếng hay không.'
  },
  '템플릿과 스니펫': { en: 'Templates and snippets', ja: 'テンプレートとスニペット', 'zh-Hans': '模板和片段', vi: 'Mẫu và đoạn mẫu' },
  '‘새 기록’ 옆 화살표나 명령 팔레트에서 ‘템플릿으로 새 기록’을 고르고 템플릿을 누르면 바로 기록이 열립니다. 내용은 ‘템플릿 관리’에서 고칩니다. 템플릿에 `{{날짜}}`, `{{프로젝트}}` 같은 변수를 넣으면 새 기록을 만들 때 실제 값으로 바뀝니다. 템플릿 파일(`.sntemplate`)로 내보내고 가져올 수 있습니다.': {
    en: 'Choose “New note from template” from the arrow next to “New note” or from the command palette and click a template: a note opens right away. Edit the contents in “Manage templates”. Put variables such as `{{date}}` and `{{project}}` in a template and they’re filled in when the note is created. Templates can be exported and imported as template files (`.sntemplate`).',
    ja: '「新しいノート」の横の矢印またはコマンドパレットで「テンプレートから新しいノート」を選び、テンプレートをクリックするとすぐにノートが開きます。内容は「テンプレートの管理」で直します。テンプレートに`{{date}}`、`{{project}}`のような変数を入れると、新しいノートを作るときに実際の値に変わります。テンプレートファイル(`.sntemplate`)としてエクスポートとインポートができます。',
    'zh-Hans': '在“新建笔记”旁的箭头或命令面板中选择“用模板新建笔记”，点按模板即可直接打开笔记。内容在“管理模板”中修改。在模板中写入`{{date}}`、`{{project}}`这样的变量，新建笔记时会换成实际的值。可以导出和导入模板文件（`.sntemplate`）。',
    vi: 'Chọn “Ghi chú mới từ mẫu” từ mũi tên cạnh “Ghi chú mới” hoặc từ bảng lệnh rồi nhấn vào mẫu, ghi chú sẽ mở ngay. Sửa nội dung trong “Quản lý mẫu”. Đặt các biến như `{{date}}`, `{{project}}` trong mẫu thì khi tạo ghi chú mới chúng được thay bằng giá trị thật. Có thể xuất và nhập tệp mẫu (`.sntemplate`).'
  },
  '설정의 ‘편집기’에서 ‘새 기록에 채울 템플릿’을 고르면 새 기록이 그 내용으로 시작합니다. 프로젝트에 정한 템플릿이 있으면 그것을 씁니다. 오늘 일지에는 넣지 않습니다.': {
    en: 'Choose “Template for new notes” under “Editor” in Settings and new notes start with its contents. If the project has its own template, that one is used. It isn’t added to today’s journal.',
    ja: '設定の「エディター」で「新しいノートに使うテンプレート」を選ぶと、新しいノートがその内容で始まります。プロジェクトに決めたテンプレートがあればそれを使います。今日の日誌には入れません。',
    'zh-Hans': '在设置的“编辑器”中选择“新笔记使用的模板”，新笔记就会以该内容开始。如果项目指定了模板，则使用该模板。不会放入今日日志。',
    vi: 'Chọn “Mẫu cho ghi chú mới” trong mục “Trình soạn thảo” của Cài đặt, ghi chú mới sẽ bắt đầu với nội dung đó. Nếu dự án có mẫu riêng thì dùng mẫu ấy. Không áp dụng cho nhật ký hôm nay.'
  },
  '줄임말을 입력하고 [[Tab]]을 누르면 정해 둔 내용으로 바뀝니다. 설정의 ‘편집기’에서 관리합니다.': {
    en: 'Type a shortcut word and press [[Tab]], and it’s replaced with the text you set. Manage your snippets under “Editor” in Settings.',
    ja: '短縮語を入力して[[Tab]]を押すと、決めておいた内容に変わります。設定の「エディター」で管理します。',
    'zh-Hans': '输入缩写并按 [[Tab]]，会替换为预先设定的内容。在设置的“编辑器”中管理。',
    vi: 'Gõ từ viết tắt rồi nhấn [[Tab]], nó được thay bằng nội dung đã đặt. Quản lý trong mục “Trình soạn thảo” của Cài đặt.'
  },
  '내보내기와 보고서': { en: 'Exports and reports', ja: 'エクスポートとレポート', 'zh-Hans': '导出和报告', vi: 'Xuất và báo cáo' },
  '{{export}}로 지금 기록, 프로젝트, 모든 기록을 Markdown, PDF, Word, HTML, PNG, 텍스트로 저장합니다. PDF, Word, HTML에서는 공유 폴더의 파일 링크를 눌러서 열 수 있습니다. 이 컴퓨터에만 있는 파일은 이름만 남깁니다.': {
    en: 'Use {{export}} to save the current note, a project or all notes as Markdown, PDF, Word, HTML, PNG or text. In PDF, Word and HTML, links to files in shared folders can be clicked open. For files that are only on this computer, just the name is left.',
    ja: '{{export}}で今のノート、プロジェクト、すべてのノートをMarkdown、PDF、Word、HTML、PNG、テキストとして保存します。PDF、Word、HTMLでは、共有フォルダーのファイルリンクをクリックして開けます。このパソコンにだけあるファイルは名前だけを残します。',
    'zh-Hans': '按 {{export}} 将当前笔记、项目或所有笔记保存为 Markdown、PDF、Word、HTML、PNG 或文本。在 PDF、Word、HTML 中可点按打开共享文件夹中的文件链接。只在此电脑上的文件仅保留名称。',
    vi: 'Dùng {{export}} để lưu ghi chú hiện tại, dự án hoặc mọi ghi chú thành Markdown, PDF, Word, HTML, PNG hay văn bản. Trong PDF, Word, HTML, có thể nhấn để mở liên kết tới tệp trong thư mục dùng chung. Tệp chỉ có trên máy tính này thì chỉ giữ lại tên.'
  },
  'Word와 PDF 같은 파일로 내보내기, 인쇄, 보고서 복사, 표의 CSV 저장을 할 때 주민등록번호, 외국인등록번호, 여권번호, 운전면허번호, 카드번호, 계좌번호로 보이는 것이 있으면 알립니다. 가려서 보낼 종류를 고르거나 그대로 보냅니다. 가리는 것은 나가는 글뿐이고 기록은 바뀌지 않습니다. 번호의 모양과 앞뒤 글, 표의 열 이름으로 찾으므로 놓치거나 잘못 찾을 수 있습니다. 첨부 파일과 그림 속, 백업, 본문에서 [[Ctrl+C]]로 복사한 글은 보지 않습니다. 휴대전화 번호만 있을 때는 알리지 않습니다. 알릴 번호는 설정의 ‘보안’에서 고르고, 끌 수도 있습니다.': {
    en: 'When you export to files such as Word and PDF, print, copy a report or save a table as CSV, you’re told if the text contains what looks like a Korean resident or foreigner registration number, a Korean passport or driver’s license number, a card number or a bank account number. Choose which kinds to redact, or send it as it is. Only the outgoing text is redacted; your notes don’t change. Numbers are found by their pattern, the words around them and table column names, so some may be missed or found by mistake. Attachments, text inside images, backups and text copied with [[Ctrl+C]] aren’t checked. You aren’t told when there are only mobile phone numbers. Choose which numbers to be told about, or turn it off, under “Security” in Settings.',
    ja: 'WordやPDFなどへのエクスポート、印刷、レポートのコピー、表のCSV保存をするときに、韓国の住民登録番号、外国人登録番号、パスポート番号、運転免許証番号、またはカード番号、口座番号に見えるものがあると知らせます。隠して送る種類を選ぶか、そのまま送ります。隠すのは外に出る文章だけで、ノートは変わりません。番号の形と前後の文、表の列名で探すため、見落としたり誤って見つけたりすることがあります。添付ファイルと画像の中、バックアップ、本文から[[Ctrl+C]]でコピーした文章は見ません。携帯電話番号だけのときは知らせません。知らせる番号は設定の「セキュリティ」で選び、オフにもできます。',
    'zh-Hans': '导出为 Word、PDF 等文件、打印、复制报告或将表格保存为 CSV 时，如果含有疑似韩国居民登记号码、外国人登录号、护照号码、驾驶证号码，或银行卡号、银行账号的内容，会提示。可选择要遮盖后发送的种类，或原样发送。遮盖的只是发出的文字，笔记不会改变。由于是根据号码形式、前后文字和表格列名查找，可能会遗漏或误判。不检查附件和图片中的内容、备份以及从正文中用 [[Ctrl+C]] 复制的文字。只有手机号码时不提示。要提示的号码可在设置的“安全”中选择，也可以关闭。',
    vi: 'Khi xuất sang Word, PDF và các tệp khác, in, sao chép báo cáo hoặc lưu bảng thành CSV, ứng dụng báo nếu có nội dung trông giống số đăng ký cư trú, số đăng ký người nước ngoài, số hộ chiếu, số giấy phép lái xe của Hàn Quốc, hoặc số thẻ, số tài khoản ngân hàng. Chọn loại cần che khi gửi hoặc gửi nguyên. Chỉ nội dung gửi đi bị che, ghi chú không thay đổi. Vì tìm theo dạng số, chữ trước sau và tên cột của bảng nên có thể bỏ sót hoặc nhận nhầm. Không kiểm tra tệp đính kèm, chữ trong ảnh, bản sao lưu và nội dung sao chép bằng [[Ctrl+C]]. Nếu chỉ có số điện thoại di động thì không báo. Chọn loại số cần báo, hoặc tắt, trong mục “Bảo mật” của Cài đặt.'
  },
  '{{print}}를 누르면 화면 테마와 관계없이 흰 종이에 맞춰 인쇄합니다.': {
    en: 'Press {{print}} to print for white paper, whatever the screen theme.',
    ja: '{{print}}を押すと、画面のテーマに関係なく白い紙に合わせて印刷します。',
    'zh-Hans': '按 {{print}}，无论界面主题如何，都会按白纸打印。',
    vi: 'Nhấn {{print}} để in theo giấy trắng, bất kể chủ đề màn hình.'
  },
  '사이드바의 ‘보고서’에서 주간·월간 보고서를 만듭니다. 주간 보고서는 프로젝트 현황, 금주 실적, 정한 것, 진행 중, 차주 계획, 이슈로 나뉜 초안입니다. 오른쪽에서 넣을 내용과 프로젝트를 고르고, 복사하거나 Word 파일이나 기록으로 남깁니다. ‘일지에 적은 글’을 켜면 주간 보고서의 금주 실적에 날짜별로 그날 일지에 적은 글을 넣습니다. ‘다른 기록에 적은 글’을 켜면 제목을 붙인 기록에 적은 글도 제목 아래에 넣습니다. 문단, 그림, 표, HTML은 적은 모양대로 들어갑니다. ‘결론이나 첫 문단만’을 켜면 기록마다 ‘결론’이나 ‘요약’ 제목 아래의 글만 넣고, 그런 제목이 없으면 첫 문단이나 첫 항목 셋을 넣습니다. 월간 보고서에서는 따로 고릅니다. 둘 다 처음에는 꺼져 있으니, 켠 다음에는 보내기 전에 한 번 읽어 보세요. 끝낸 날이 적힌 할 일은 끝낸 주의 실적에 들어가고, 끝낸 날이 없으면 기록 날짜와 기한으로 고릅니다. 이슈에는 ‘이슈’, ‘리스크’, ‘문제’ 제목 아래의 목록(목록이 없으면 문단)과 주의·경고 콜아웃이 들어갑니다. 글 옆의 출처 링크는 화면에서만 보입니다. ‘복사’한 글은 메일이나 문서에 제목, 목록, 표 모양 그대로 붙습니다. 그림은 이름만 붙으니, 그림까지 보내려면 Word로 저장하세요. 화면의 날짜는 ‘마감 12월 25일(금)’처럼 읽는 말로 붙고, 글자만 받는 곳에는 기호 없는 글로 붙습니다. 마크다운으로 쓰려면 ‘복사’ 옆의 메뉴에서 ‘Markdown으로 복사’를 고릅니다. 고른 내용은 두 컴퓨터 맞추기로 다른 컴퓨터에도 갑니다.': {
    en: 'Make weekly and monthly reports in “Report” in the sidebar. The weekly report is a draft divided into project status, done this week, decisions, in progress, plan for next week and issues. On the right, choose what to include and which projects, then copy it or keep it as a Word file or a note. Turn on “Text from journals” and the text you wrote in each day’s journal goes into done this week by date. Turn on “Text from other notes” to put the text of titled notes under their titles too. Paragraphs, pictures, tables and HTML go in as written. Turn on “Conclusion or first paragraph only” and each note adds only the text under a “Conclusion” or “Summary” heading, or its first paragraph or first three items if it has none. The monthly report has its own choices. Both are off at first, so once you turn one on, read the report through before you send it. Tasks with a finish date go into the week they were finished; without one, they’re picked by note date and due date. Issues come from lists under headings named “Issues” or “Risks” (paragraphs if there is no list) and from caution and warning callouts. The source links next to the text show only on the screen. Text copied with “Copy” keeps its headings, lists and tables in mail and documents. Pictures are pasted as names only, so save as Word to send the pictures too. Dates are pasted in words, as on the screen, and places that accept only plain text get text without marks. To use it as Markdown, choose “Copy as Markdown” in the menu next to “Copy”. Your choices also go to your other computer through sync.',
    ja: 'サイドバーの「レポート」で週間・月間レポートを作ります。週間レポートはプロジェクトの状況、今週の実績、決定事項、進行中、来週の予定、課題に分かれた下書きです。右で入れる内容とプロジェクトを選び、コピーするか、Wordファイルかノートとして残します。「日誌に書いた文章」をオンにすると、週間レポートの今週の実績に、その日の日誌に書いた文章が日付ごとに入ります。「ほかのノートに書いた文章」をオンにすると、タイトルのあるノートの文章もタイトルの下に入ります。段落、画像、表、HTMLは書いた形のまま入ります。「結論か最初の段落だけ」をオンにすると、ノートごとに「結論」や「要約」の見出しの下の文章だけが入り、なければ最初の段落か最初の3項目が入ります。月間レポートでは別に選びます。どちらも最初はオフなので、オンにした後は送る前に一度読んでください。終えた日が書かれたタスクは終えた週の実績に入り、なければノートの日付と期限で選びます。課題には「課題」「リスク」「問題」という見出しの下のリスト（リストがなければ段落）と、注意・警告のコールアウトが入ります。文章の横の出典リンクは画面でだけ見えます。「コピー」した文章は、メールや文書に見出し、リスト、表の形のまま貼り付けられます。画像は名前だけが貼り付けられるので、画像も送るにはWordとして保存してください。画面の日付は読みやすい表記で貼り付けられ、文字だけを受け取る場所には記号のない文章が入ります。Markdownとして使うには、「コピー」の横のメニューで「Markdownとしてコピー」を選びます。選んだ内容は2台のパソコンの同期でもう1台にも届きます。',
    'zh-Hans': '在侧边栏的“报告”中制作周报和月报。周报是分为项目概况、本周完成、决定事项、进行中、下周计划和问题的草稿。在右侧选择要包含的内容和项目，然后复制，或存为 Word 文件或笔记。开启“日志中写的内容”后，会将每天日志中写的内容按日期放入周报的本周完成。开启“其他笔记中写的内容”后，有标题的笔记内容也会放在标题下方。段落、图片、表格和 HTML 按原样放入。开启“仅结论或第一段”后，每篇笔记只放入“结论”或“总结”标题下的内容，没有这类标题时放入第一段或前三项。月报需另外选择。两者默认关闭，开启后请在发送前通读一遍。写有完成日期的待办计入完成的那一周，没有完成日期的按笔记日期和截止日期选取。问题中包含标题“问题”“风险”下的列表（没有列表时为段落）以及注意、警告标注。文字旁的来源链接只在屏幕上显示。用“复制”复制的内容粘贴到邮件或文档时，会保留标题、列表和表格的样式。图片只粘贴名称，如需发送图片，请保存为 Word。屏幕上的日期以易读的文字粘贴，只接受纯文本的地方会粘贴不带符号的文字。要作为 Markdown 使用，请在“复制”旁的菜单中选择“复制为 Markdown”。所选内容会通过同步两台电脑传到另一台电脑。',
    vi: 'Tạo báo cáo tuần và báo cáo tháng trong “Báo cáo” ở thanh bên. Báo cáo tuần là bản nháp chia thành tình hình dự án, kết quả tuần này, quyết định, đang thực hiện, kế hoạch tuần tới và vấn đề. Ở bên phải, chọn nội dung và dự án cần đưa vào, rồi sao chép hoặc lưu thành tệp Word hay ghi chú. Bật “Nội dung từ nhật ký” thì nội dung đã viết trong nhật ký mỗi ngày được đưa vào kết quả tuần này theo ngày. Bật “Nội dung từ ghi chú khác” thì nội dung của ghi chú có tiêu đề cũng được đặt dưới tiêu đề. Đoạn văn, hình, bảng và HTML được giữ như đã viết. Bật “Chỉ kết luận hoặc đoạn đầu” thì mỗi ghi chú chỉ đưa vào phần dưới tiêu đề “Kết luận” hoặc “Tóm tắt”, nếu không có thì lấy đoạn đầu hoặc ba mục đầu. Báo cáo tháng được chọn riêng. Lúc đầu cả hai đều tắt, nên sau khi bật hãy đọc qua một lần trước khi gửi. Việc có ngày hoàn thành được tính vào tuần đã xong, nếu không có thì chọn theo ngày của ghi chú và hạn. Vấn đề gồm các danh sách dưới tiêu đề “Vấn đề”, “Rủi ro” (nếu không có danh sách thì là các đoạn văn) và các khung nổi bật lưu ý, cảnh báo. Liên kết nguồn cạnh nội dung chỉ hiện trên màn hình. Nội dung đã “Sao chép” được dán vào thư hay tài liệu với nguyên tiêu đề, danh sách và bảng. Hình chỉ được dán tên, nên muốn gửi cả hình hãy lưu thành Word. Ngày được dán bằng chữ dễ đọc như trên màn hình, nơi chỉ nhận văn bản thường thì nhận chữ không có ký hiệu. Muốn dùng dạng Markdown, chọn “Sao chép dạng Markdown” trong menu cạnh “Sao chép”. Lựa chọn cũng sang máy tính kia qua đồng bộ.'
  },
  '보고서 위쪽에서 ‘분기’, ‘반기’, ‘연간’을 고르면 끝낸 일, 정한 것, 회의를 프로젝트마다 묶어 보여 줍니다. 되풀이한 일은 한 줄로 모으고 몇 번 했는지 적습니다. 처음에는 종류마다 5줄을 달마다 고르게 보이고, ‘더 보기’나 오른쪽의 ‘종류마다 보일 줄’로 늘립니다. 줄 앞의 마름모를 누르면 꼽은 것이 되어 맨 앞에 보입니다. 위쪽 막대에서 달을 누르면 그 달만 봅니다. 화면에 보이는 만큼만 복사하고 저장하며, 접은 프로젝트는 이름과 수만 들어갑니다. ‘복사’해서 Word에 붙이거나 ‘Word로 저장’하면 제목, 목록, 표로 들어갑니다. Excel에서 거르거나 더하려면 ‘복사’ 옆의 메뉴에서 ‘표로 복사’를 고르세요. 접은 것까지 한 줄에 하나씩, 프로젝트, 종류, 내용, 날짜, 횟수가 칸으로 나뉘어 들어갑니다. 성과는 ‘달라진 점을 적을 빈 줄’을 켜고 직접 적으세요. 끝낸 날이 없는 할 일은 기한과 기록 날짜로 고릅니다.': {
    en: 'Choose “Quarter”, “Half-year” or “Year” above the report to see finished tasks, decisions and meetings grouped by project. Repeated work is gathered in one line with how many times you did it. At first, 5 lines of each type are shown, spread evenly over the months; show more with “Show … more lines” or “Lines shown per type” on the right. Click the diamond in front of a line to make it a highlight, shown first. Click a month in the bar at the top to see only that month. Only what’s shown on the screen is copied and saved; collapsed projects appear as just a name and a count. With “Copy” and paste into Word, or “Save as Word”, it goes in as headings, lists and tables. To filter or add things up in Excel, choose “Copy as table” in the menu next to “Copy”. Everything, collapsed items included, goes in one per row, with project, type, content, date and count in separate cells. Write results yourself after turning on “Blank lines for what changed”. Tasks without a finish date are picked by due date and note date.',
    ja: 'レポートの上で「四半期」「半期」「年間」を選ぶと、完了したタスク、決定事項、会議をプロジェクトごとにまとめて表示します。繰り返したことは1行に集め、何回したかを書きます。最初は種類ごとに5行を月ごとに均等に表示し、「あとn行を表示」や右の「種類ごとに表示する行」で増やします。行の前のひし形をクリックすると注目に追加され、一番前に表示されます。上のバーで月をクリックするとその月だけを見られます。画面に見えている分だけをコピーして保存し、折りたたんだプロジェクトは名前と数だけが入ります。「コピー」してWordに貼り付けるか「Wordとして保存」すると、見出し、リスト、表として入ります。Excelで絞り込んだり合計したりするには、「コピー」の横のメニューで「表としてコピー」を選んでください。折りたたんだものも含めて1行に1つずつ、プロジェクト、種類、内容、日付、回数がセルに分かれて入ります。成果は「変わった点を書く空行」をオンにして自分で書いてください。終えた日のないタスクは期限とノートの日付で選びます。',
    'zh-Hans': '在报告上方选择“季度”“半年”或“全年”，会按项目汇总显示已完成的待办、决定事项和会议。重复做的事合为一行，并注明做了几次。最初每类显示 5 行，按月均匀分布，可用“再显示 n 行”或右侧的“每类显示的行数”增加。点按行前的菱形可标为重点，显示在最前面。点按上方条形图中的月份，只查看该月。只复制和保存屏幕上显示的内容，折叠的项目只包含名称和数量。“复制”后粘贴到 Word，或“保存为 Word”，会以标题、列表和表格的形式放入。要在 Excel 中筛选或求和，请在“复制”旁的菜单中选择“复制为表格”。包括折叠的内容在内，每行一项，项目、种类、内容、日期、次数分别放入单元格。成果请开启“用于写变化的空行”后自行填写。没有完成日期的待办按截止日期和笔记日期选取。',
    vi: 'Chọn “Quý”, “Nửa năm” hoặc “Năm” ở phía trên báo cáo để xem việc đã xong, quyết định và cuộc họp gom theo từng dự án. Việc lặp lại được gom vào một dòng kèm số lần. Lúc đầu mỗi loại hiện 5 dòng, chia đều theo tháng; tăng lên bằng “Hiện thêm … dòng” hoặc “Số dòng hiện cho mỗi loại” ở bên phải. Nhấn hình thoi trước dòng để đánh dấu là điểm nổi bật, hiện ở đầu tiên. Nhấn một tháng trên thanh phía trên để chỉ xem tháng đó. Chỉ những gì hiện trên màn hình được sao chép và lưu; dự án đã thu gọn chỉ có tên và số lượng. “Sao chép” rồi dán vào Word, hoặc “Lưu thành Word”, thì có đủ tiêu đề, danh sách và bảng. Muốn lọc hay cộng trong Excel, chọn “Sao chép dạng bảng” trong menu cạnh “Sao chép”. Mỗi mục một hàng, kể cả mục đã thu gọn, với dự án, loại, nội dung, ngày, số lần ở các ô riêng. Thành quả thì bật “Dòng trống để viết điểm thay đổi” rồi tự viết. Việc không có ngày hoàn thành được chọn theo hạn và ngày của ghi chú.'
  },
  '데이터 보관': { en: 'Keeping your data', ja: 'データの保管', 'zh-Hans': '数据保管', vi: 'Lưu giữ dữ liệu' },
  '기록을 고치면 이전 내용이 버전으로 남습니다. 지금 내용과 비교하고 되돌릴 수 있습니다.': {
    en: 'When you edit a note, the earlier contents are kept as a version. You can compare them with the current contents and go back.',
    ja: 'ノートを直すと、前の内容が版として残ります。今の内容と比べて、元に戻せます。',
    'zh-Hans': '修改笔记时，之前的内容会保留为版本。可以与当前内容对比并恢复。',
    vi: 'Khi sửa ghi chú, nội dung trước đó được giữ lại thành phiên bản. Có thể so sánh với nội dung hiện tại và quay về.'
  },
  '설정의 ‘백업’에서 직접 백업하거나 자동 백업을 켭니다. 켜지 않아도 기록과 동영상 프로젝트만 담은 안전 백업을 하루에 하나씩 만들어 최근 7일치와 그 전 4주치를 남깁니다. 첨부 파일까지 지키려면 자동 백업을 켜세요. 백업이 계속 실패하거나 읽지 못한 동영상 프로젝트가 사흘 넘게 빠지면 화면 위에 알립니다.': {
    en: 'Under “Backup” in Settings, back up by hand or turn on automatic backup. Even without it, a safety backup with only notes and video projects is made once a day, and those of the last 7 days and the 4 weeks before are kept. To protect attachments too, turn on automatic backup. If backups keep failing, or a video project that couldn’t be read is left out for more than three days, you’re told at the top of the screen.',
    ja: '設定の「バックアップ」で手動でバックアップするか、自動バックアップをオンにします。オンにしなくても、ノートと動画プロジェクトだけを入れた安全バックアップを1日に1つ作り、最近の7日分とその前の4週分を残します。添付ファイルまで守るには自動バックアップをオンにしてください。バックアップの失敗が続いたり、読み取れない動画プロジェクトが3日を超えて抜けたりすると、画面の上で知らせます。',
    'zh-Hans': '在设置的“备份”中手动备份或开启自动备份。即使不开启，每天也会创建一份只含笔记和视频项目的安全备份，保留最近 7 天和之前 4 周的备份。要连附件一起保护，请开启自动备份。如果备份持续失败，或无法读取的视频项目连续三天以上未能备份，会在屏幕上方提示。',
    vi: 'Trong mục “Sao lưu” của Cài đặt, tự sao lưu hoặc bật sao lưu tự động. Dù không bật, mỗi ngày vẫn tạo một bản sao lưu an toàn chỉ gồm ghi chú và dự án video, giữ 7 ngày gần nhất và 4 tuần trước đó. Muốn bảo vệ cả tệp đính kèm, hãy bật sao lưu tự động. Nếu sao lưu liên tục thất bại, hoặc dự án video không đọc được bị bỏ ra quá ba ngày, ứng dụng báo ở phía trên màn hình.'
  },
  '백업을 고르면 지금 기록 수와 백업의 기록 수를 비교해 보여 주고, 복원하기 전에 지금 상태를 안전 백업으로 남깁니다. 동영상 프로젝트는 지금 있는 것을 바꾸지 않고, 내용이 다르면 이름 뒤에 ‘(가져옴)’을 붙여 따로 더합니다. 기록 파일이 없거나 손상되어 앱을 열 수 없으면 시작할 때 쓸 수 있는 최근 백업을 찾아 기록과 동영상 프로젝트를 되살립니다. 암호를 건 백업만 있으면 ‘빈 수첩으로 시작하고 백업 고르기’를 누르고 암호를 넣습니다. 손상된 파일은 지우지 않고 옆으로 옮겨 둡니다.': {
    en: 'When you choose a backup, the number of notes now and in the backup are shown side by side, and before restoring, the current state is kept as a safety backup. Your video projects aren’t changed; if one differs, it’s added separately with “(imported)” after its name. If the app can’t open because the notes file is missing or damaged, it finds a recent usable backup at startup and restores notes and video projects. If there are only password-protected backups, click “Start empty and choose a backup” and enter the password. A damaged file isn’t deleted but moved aside.',
    ja: 'バックアップを選ぶと、今のノートの数とバックアップのノートの数を比べて表示し、復元の前に今の状態を安全バックアップとして残します。今ある動画プロジェクトは変えず、内容が違えば名前の後ろに「(インポート)」を付けて別に追加します。ノートのファイルがないか壊れていてアプリを開けないときは、起動時に使える最近のバックアップを探してノートと動画プロジェクトを復元します。パスワード付きのバックアップしかなければ、「白紙の手帳から始めてバックアップを選ぶ」をクリックしてパスワードを入れます。壊れたファイルは削除せず、横に移しておきます。',
    'zh-Hans': '选择备份后，会对比显示当前和备份中的笔记数量，并在恢复前将当前状态留作安全备份。现有的视频项目不会更改，内容不同时会在名称后加“（导入）”另行添加。如果因笔记文件缺失或损坏而无法打开应用，启动时会查找可用的最近备份，恢复笔记和视频项目。如果只有设置了密码的备份，请点按“从空白笔记本开始并选择备份”并输入密码。损坏的文件不会删除，而是移到一旁。',
    vi: 'Khi chọn bản sao lưu, số ghi chú hiện tại và trong bản sao lưu được hiện để so sánh, và trước khi khôi phục, trạng thái hiện tại được giữ thành bản sao lưu an toàn. Dự án video hiện có không bị thay đổi; nếu nội dung khác nhau thì được thêm riêng với “(đã nhập)” sau tên. Nếu không mở được ứng dụng vì tệp ghi chú bị thiếu hoặc hỏng, khi khởi động ứng dụng tìm bản sao lưu gần nhất dùng được để khôi phục ghi chú và dự án video. Nếu chỉ có bản sao lưu đặt mật khẩu, nhấn “Bắt đầu với sổ trống và chọn bản sao lưu” rồi nhập mật khẩu. Tệp hỏng không bị xóa mà được chuyển sang chỗ khác.'
  },
  '지운 기록 몇 개만 되찾으려면 ‘백업 및 복원’에서 백업 옆의 ‘더 보기’를 누르고 ‘기록 골라 되살리기’를 고릅니다. 지금 있는 기록은 바뀌지 않고, 내용이나 태그, 속성이 다른 기록은 ‘제목 (백업 날짜)’ 사본으로 만듭니다.': {
    en: 'To get back just a few deleted notes, click “More” next to a backup under “Backup and restore” and choose “Restore selected notes”. Your current notes don’t change; a note whose text, tags or properties differ is added as a copy named “title (backup date)”.',
    ja: '削除したノートをいくつかだけ取り戻すには、「バックアップと復元」でバックアップの横の「その他」をクリックし、「ノートを選んで復元」を選びます。今あるノートは変わらず、内容やタグ、プロパティが違うノートは「タイトル (バックアップの日付)」というコピーとして作ります。',
    'zh-Hans': '只想找回几条删除的笔记时，请在“备份与恢复”中点按备份旁的“更多”，选择“选择笔记恢复”。现有笔记不会改变，内容、标签或属性不同的笔记会创建为“标题（备份日期）”副本。',
    vi: 'Muốn lấy lại chỉ vài ghi chú đã xóa, trong “Sao lưu và khôi phục” nhấn “Thêm” cạnh bản sao lưu rồi chọn “Chọn ghi chú để khôi phục”. Ghi chú hiện có không thay đổi; ghi chú khác về nội dung, thẻ hay thuộc tính được tạo thành bản sao “tiêu đề (ngày sao lưu)”.'
  },
  '암호를 건 백업': { en: 'Password-protected backups', ja: 'パスワード付きのバックアップ', 'zh-Hans': '设置了密码的备份', vi: 'Bản sao lưu có mật khẩu' },
  '‘백업 및 복원’에서 ‘암호 걸고 백업’을 누르면 암호로 잠근 파일(`.snbackup`)을 만듭니다. 복원하거나 기록을 골라 되살릴 때 암호를 묻습니다. 암호는 어디에도 저장하지 않으므로 잃으면 그 백업을 열 수 없습니다. 자동 백업과 안전 백업에는 암호를 걸지 않습니다. 5.4 이하에서는 열리지 않습니다.': {
    en: 'Click “Back up with password” under “Backup and restore” to make a file locked with a password (`.snbackup`). The password is asked when you restore or pick notes from it. It isn’t stored anywhere, so if you lose it, that backup can’t be opened. Automatic and safety backups don’t have a password. Version 5.4 and earlier can’t open these files.',
    ja: '「バックアップと復元」で「パスワードを付けてバックアップ」をクリックすると、パスワードでロックしたファイル(`.snbackup`)を作ります。復元するときやノートを選んで復元するときにパスワードを確認します。パスワードはどこにも保存しないため、なくすとそのバックアップは開けません。自動バックアップと安全バックアップにはパスワードを付けません。5.4以前では開けません。',
    'zh-Hans': '在“备份与恢复”中点按“设置密码并备份”，会创建用密码锁定的文件（`.snbackup`）。恢复或选择笔记恢复时会询问密码。密码不会保存在任何地方，丢失后该备份将无法打开。自动备份和安全备份不设置密码。5.4 及更早版本无法打开。',
    vi: 'Nhấn “Sao lưu có mật khẩu” trong “Sao lưu và khôi phục” để tạo tệp khóa bằng mật khẩu (`.snbackup`). Mật khẩu được hỏi khi khôi phục hoặc chọn ghi chú để khôi phục. Mật khẩu không được lưu ở đâu cả, nên nếu mất thì không mở được bản sao lưu đó. Sao lưu tự động và sao lưu an toàn không đặt mật khẩu. Phiên bản 5.4 trở về trước không mở được.'
  },
  '‘백업 및 복원’에서 외장 디스크나 NAS의 폴더를 고르면 백업할 때마다 그곳에도 복사합니다. 연결이 끊겨 있었으면 다시 연결했을 때 최신 백업을 채웁니다. 두 곳에 저장된 백업은 목록에 한 줄로 보이고, 지우면 두 곳에서 모두 지워집니다.': {
    en: 'Choose a folder on an external disk or NAS under “Backup and restore” and every backup is copied there too. If the connection was lost, the latest backup is added when it’s back. A backup stored in both places is one line in the list, and deleting it removes both.',
    ja: '「バックアップと復元」で外付けディスクやNASのフォルダーを選ぶと、バックアップのたびにそこにもコピーします。接続が切れていたときは、つながったときに最新のバックアップを入れます。2か所に保存されたバックアップは一覧に1行で表示され、削除すると両方から消えます。',
    'zh-Hans': '在“备份与恢复”中选择外置硬盘或 NAS 的文件夹，每次备份时也会复制到那里。如果连接曾中断，重新连接后会补上最新的备份。保存在两处的备份在列表中显示为一行，删除时两处都会删除。',
    vi: 'Chọn thư mục trên ổ đĩa ngoài hoặc NAS trong “Sao lưu và khôi phục”, mỗi lần sao lưu sẽ chép thêm vào đó. Nếu bị mất kết nối, khi kết nối lại bản sao lưu mới nhất sẽ được bổ sung. Bản sao lưu ở cả hai nơi hiện thành một dòng trong danh sách, xóa đi thì mất ở cả hai nơi.'
  },
  '설정의 ‘데이터’에서 두 컴퓨터가 함께 보는 폴더(Synology Drive, NAS, USB 등)를 고릅니다. 다른 컴퓨터에서도 같은 폴더를 고르면 기록, 프로젝트, 태그, 첨부, 템플릿을 서로 맞춥니다. 같은 기록의 다른 줄을 고치면 하나로 합치고, 같은 줄을 다르게 고치면 ‘(충돌 사본)’ 기록을 따로 남깁니다. 폴더에 닿지 않아 맞추기가 오래 멈추면 화면 위에 알립니다. 첨부를 엑셀 등에서 고쳐 저장하면 고친 파일이 다른 컴퓨터에 가고, 그 컴퓨터에 있던 예전 파일은 30일 동안 휴지통의 ‘첨부 파일’에 남습니다. 같은 첨부를 다르게 고치면 더 여러 번 고친 쪽이 원래 이름을 쓰고, 다른 하나는 ‘이름 (충돌 사본)’으로 붙습니다. 다른 프로그램에서 열어 둔 첨부는 닫은 뒤에 맞추고, 나머지는 계속 맞춥니다. 손으로 바꾼 할 일 순서와 보고서에서 고른 내용도 맞추며, 두 컴퓨터에서 각각 바꾸면 나중에 바꾼 쪽을 씁니다. 테마 같은 설정과 버전 기록은 맞추지 않습니다. 맞추기를 꺼도 이 컴퓨터의 기록은 남고, 같은 폴더로 다시 켜면 끈 동안 고치거나 지운 것까지 이어서 맞춥니다. 폴더의 파일은 암호화하지 않습니다.': {
    en: 'Under “Data” in Settings, choose a folder both computers can see (Synology Drive, NAS, USB and so on). Choose the same folder on the other computer, and notes, projects, tags, attachments and templates are kept the same on both. If different lines of the same note are edited, they’re merged into one; if the same line is edited differently, a “(conflict copy)” note is kept separately. If the folder can’t be reached and sync stops for long, you’re told at the top of the screen. When you edit an attachment in Excel or another program and save it, the edited file goes to the other computer, and the file that was there stays under “Attachments” in the Trash for 30 days. If the same attachment is edited differently on both, the one edited more times keeps the name and the other is attached as “name (conflict copy)”. An attachment open in another program is synced after you close it, while everything else continues. The task order you changed by hand and your report choices are synced too; if changed on both, the later one is used. Settings such as the theme, and the version history, aren’t synced. If you turn sync off, the notes on this computer stay, and turning it on again with the same folder picks up everything edited or deleted meanwhile. Files in the folder aren’t encrypted.',
    ja: '設定の「データ」で、2台のパソコンが一緒に見られるフォルダー(Synology Drive、NAS、USBなど)を選びます。もう1台でも同じフォルダーを選ぶと、ノート、プロジェクト、タグ、添付ファイル、テンプレートを互いに同期します。同じノートの別の行を直すと1つに統合し、同じ行を違うように直すと「(競合コピー)」のノートを別に残します。フォルダーに届かず同期が長く止まると、画面の上で知らせます。添付ファイルをExcelなどで直して保存すると、直したファイルがもう1台に届き、そこにあった前のファイルは30日間ゴミ箱の「添付ファイル」に残ります。同じ添付ファイルを違うように直すと、多く直したほうが元の名前を使い、もう1つは「名前 (競合コピー)」として付きます。ほかのプログラムで開いている添付ファイルは閉じた後に同期し、残りはそのまま同期を続けます。手で変えたタスクの順番とレポートで選んだ内容も同期し、2台でそれぞれ変えたときは後から変えたほうを使います。テーマなどの設定と版の履歴は同期しません。同期をオフにしてもこのパソコンのノートは残り、同じフォルダーでもう一度オンにすると、オフの間に直したり削除したりしたものまで続けて同期します。フォルダーのファイルは暗号化しません。',
    'zh-Hans': '在设置的“数据”中选择两台电脑都能访问的文件夹（Synology Drive、NAS、USB 等）。在另一台电脑上选择同一文件夹后，笔记、项目、标签、附件和模板会相互同步。修改同一笔记的不同行时会合并为一条，同一行修改不同时会另外保留“（冲突副本）”笔记。如果无法访问文件夹导致同步长时间停止，会在屏幕上方提示。用 Excel 等修改并保存附件后，修改后的文件会传到另一台电脑，那台电脑上原来的文件会在回收站的“附件”中保留 30 天。同一附件修改不同时，修改次数较多的一方保留原名，另一个以“名称（冲突副本）”附加。在其他程序中打开的附件会在关闭后同步，其余内容继续同步。手动更改的待办顺序和报告中选择的内容也会同步，两台电脑分别更改时采用较晚更改的一方。主题等设置和版本历史不同步。关闭同步后，此电脑上的笔记仍会保留；用同一文件夹再次开启时，关闭期间修改或删除的内容也会接着同步。文件夹中的文件不加密。',
    vi: 'Trong mục “Dữ liệu” của Cài đặt, chọn thư mục mà cả hai máy tính cùng thấy (Synology Drive, NAS, USB, v.v.). Chọn cùng thư mục đó trên máy tính kia, ghi chú, dự án, thẻ, tệp đính kèm và mẫu sẽ được đồng bộ với nhau. Sửa các dòng khác nhau của cùng một ghi chú thì được gộp làm một; sửa cùng một dòng theo cách khác nhau thì giữ riêng ghi chú “(bản sao xung đột)”. Nếu không tới được thư mục và đồng bộ dừng lâu, ứng dụng báo ở phía trên màn hình. Khi sửa và lưu tệp đính kèm bằng Excel hay chương trình khác, tệp đã sửa sang máy tính kia, còn tệp cũ ở đó nằm trong “Tệp đính kèm” của Thùng rác 30 ngày. Nếu cùng một tệp đính kèm được sửa khác nhau, bên sửa nhiều lần hơn giữ tên gốc, tệp còn lại được đính kèm với tên “tên (bản sao xung đột)”. Tệp đang mở trong chương trình khác được đồng bộ sau khi đóng, các phần còn lại vẫn tiếp tục. Thứ tự việc tự đổi và nội dung chọn trong báo cáo cũng được đồng bộ; nếu đổi ở cả hai máy thì dùng bên đổi sau. Cài đặt như chủ đề và lịch sử phiên bản không được đồng bộ. Tắt đồng bộ thì ghi chú trên máy tính này vẫn còn; bật lại với cùng thư mục thì những gì đã sửa hay xóa trong lúc tắt cũng được đồng bộ tiếp. Tệp trong thư mục không được mã hóa.'
  },
  '맞추기 폴더의 크기': { en: 'Size of the sync folder', ja: '同期フォルダーの大きさ', 'zh-Hans': '同步文件夹的大小', vi: 'Kích thước thư mục đồng bộ' },
  '첨부를 고쳐 저장하면 함께 보는 폴더에 새 파일이 생깁니다. 어느 컴퓨터도 쓰지 않게 된 지 30일이 지난 파일은 하루에 한 번 지웁니다. 맞추는 컴퓨터가 모두 5.12.4 이상일 때 지웁니다.': {
    en: 'Each time you edit and save an attachment, a new file is added to the shared folder. Files that no computer has used for 30 days are deleted once a day. This happens only when every synced computer runs 5.12.4 or later.',
    ja: '添付ファイルを直して保存すると、共有しているフォルダーに新しいファイルができます。どのパソコンも使わなくなって30日が過ぎたファイルは、1日に一度削除します。同期するパソコンがすべて5.12.4以降のときに削除します。',
    'zh-Hans': '修改并保存附件时，共享的文件夹中会产生新文件。任何电脑都不再使用且超过 30 天的文件，每天清理一次。仅当所有同步的电脑都是 5.12.4 或更高版本时才会清理。',
    vi: 'Mỗi lần sửa và lưu tệp đính kèm, một tệp mới được thêm vào thư mục dùng chung. Tệp không còn máy tính nào dùng quá 30 ngày được xóa mỗi ngày một lần. Chỉ xóa khi mọi máy tính đồng bộ đều từ 5.12.4 trở lên.'
  },
  '쓰지 않는 컴퓨터 빼기': { en: 'Remove a computer you no longer use', ja: '使わないパソコンを外す', 'zh-Hans': '移除不再使用的电脑', vi: 'Gỡ máy tính không còn dùng' },
  '설정의 ‘데이터’에 있는 컴퓨터 목록에서 ‘빼기’를 누릅니다. 바꾼 컴퓨터나 업데이트하지 않는 컴퓨터가 남아 있으면 고친 첨부가 가지 않을 수 있습니다. 맞추기 시작하고 한 시간이 지나야 뺄 수 있습니다. 아직 뺄 수 없으면 까닭을 알립니다. 그 컴퓨터가 고장 나 끝내 오지 않는 첨부가 있으면 이름을 보여 줍니다. 취소하면 아무것도 바뀌지 않습니다. 한 번 더 확인하면 그것만 버리고, 폴더에 와 있는 것은 모두 넘겨받은 뒤 뺍니다. 그 컴퓨터 안의 기록은 지우지 않습니다. 잘못 뺐으면 그 컴퓨터를 업데이트한 뒤 다시 맞추면 됩니다. 버린 첨부도 돌아오고, 그동안 고친 것도 합칩니다.': {
    en: 'Click “Remove” in the list of computers under “Data” in Settings. If a computer you replaced or don’t update stays in the list, edited attachments may not go through. You can remove one an hour after sync starts. If it can’t be removed yet, you’re told why. If that computer broke and some attachments will never arrive, their names are shown. If you cancel, nothing changes. If you confirm once more, only those are given up; everything already in the folder is taken over before the computer is removed. Notes on that computer aren’t deleted. If you removed it by mistake, update that computer and sync it again: the attachments you gave up come back, and edits made meanwhile are merged.',
    ja: '設定の「データ」にあるパソコンの一覧で「外す」をクリックします。買い替えたパソコンや更新しないパソコンが残っていると、直した添付ファイルが届かないことがあります。同期を始めて1時間が過ぎると外せます。まだ外せないときは理由を知らせます。そのパソコンが故障して届かない添付ファイルがあれば、名前を表示します。キャンセルすると何も変わりません。もう一度確認すると、それだけを破棄し、フォルダーに届いているものはすべて引き継いでから外します。そのパソコンの中のノートは削除しません。間違って外したときは、そのパソコンを更新してからもう一度同期してください。破棄した添付ファイルも戻り、その間に直したものも統合します。',
    'zh-Hans': '在设置“数据”的电脑列表中点按“移除”。如果列表中仍有已更换或不再更新的电脑，修改后的附件可能无法传送。同步开始一小时后才能移除。暂时无法移除时会说明原因。如果那台电脑损坏，有附件始终无法送达，会显示其名称。取消则不会有任何改变。再次确认后只放弃这些附件，已在文件夹中的内容会全部接收后再移除。不会删除那台电脑中的笔记。如果误移除，请更新那台电脑后重新同步。放弃的附件会恢复，期间修改的内容也会合并。',
    vi: 'Nhấn “Gỡ bỏ” trong danh sách máy tính ở mục “Dữ liệu” của Cài đặt. Nếu còn máy đã thay hoặc máy không cập nhật, tệp đính kèm đã sửa có thể không được chuyển. Chỉ gỡ được sau khi đồng bộ bắt đầu một giờ. Nếu chưa gỡ được, ứng dụng cho biết lý do. Nếu máy đó hỏng và có tệp đính kèm sẽ không bao giờ tới, tên của chúng được hiện. Hủy thì không có gì thay đổi. Xác nhận thêm một lần thì chỉ bỏ những tệp đó, mọi thứ đã có trong thư mục được nhận đủ rồi mới gỡ. Ghi chú trong máy đó không bị xóa. Nếu gỡ nhầm, hãy cập nhật máy đó rồi đồng bộ lại. Tệp đã bỏ cũng quay về và những gì đã sửa trong thời gian đó được gộp vào.'
  },
  '맞출 때 첨부가 미뤄지는 경우': { en: 'When attachments are held back from sync', ja: '同期で添付ファイルが見送られる場合', 'zh-Hans': '同步时附件被推迟的情况', vi: 'Khi tệp đính kèm bị hoãn đồng bộ' },
  '보내지 않고 둔 첨부가 있으면 설정의 ‘데이터’에 까닭이 보입니다. 문서 보안 프로그램이나 백신이 파일을 바꾸어 확장자와 맞지 않으면 보내지 않습니다. 하루에 20번 넘게 바뀐 파일은 저장이 30분 멎거나 앱을 끝낼 때 보냅니다. 한 기록에 하루 동안 충돌 사본이 10개 생기면 더 만들지 않고 미룹니다. 첨부는 DotMemo에서 열어 고치세요. 열어 둔 사이 다른 컴퓨터의 파일이 와도, 저장할 때 그 파일을 충돌 사본으로 남깁니다. Finder나 탐색기에서 직접 연 파일은 언제 열었는지 알 수 없어, 저장하면 다른 컴퓨터에서 온 파일이 휴지통으로 갈 수 있습니다.': {
    en: 'If an attachment wasn’t sent, the reason is shown under “Data” in Settings. A file isn’t sent if a document security program or antivirus changed it so that it no longer matches its extension. A file changed more than 20 times a day is sent when saving has paused for 30 minutes or when you quit the app. When one note gets 10 conflict copies in a day, no more are made and the rest waits. Open attachments from DotMemo to edit them. Then, even if a file arrives from the other computer while it’s open, that file is kept as a conflict copy when you save. For files opened directly from Finder or File Explorer, the app can’t know when they were opened, so saving may send the file from the other computer to the Trash.',
    ja: '送らずに置いてある添付ファイルがあると、設定の「データ」に理由が表示されます。文書セキュリティプログラムやウイルス対策ソフトがファイルを変え、拡張子と合わなくなると送りません。1日に20回を超えて変わったファイルは、保存が30分止まるかアプリを終了するときに送ります。1つのノートに1日で競合コピーが10件できると、それ以上は作らずに見送ります。添付ファイルはDotMemoから開いて直してください。開いている間にもう1台のファイルが届いても、保存するときにそのファイルを競合コピーとして残します。Finderやエクスプローラーで直接開いたファイルはいつ開いたか分からないため、保存するともう1台から届いたファイルがゴミ箱に移ることがあります。',
    'zh-Hans': '如果有未发送的附件，设置的“数据”中会显示原因。文档安全程序或杀毒软件更改了文件，导致与扩展名不符时不会发送。一天内更改超过 20 次的文件，会在停止保存 30 分钟后或退出应用时发送。同一笔记一天内产生 10 个冲突副本后，不再创建，其余推迟。请从 DotMemo 中打开附件进行修改。这样即使打开期间收到另一台电脑的文件，保存时也会将该文件留作冲突副本。直接在访达或文件资源管理器中打开的文件，应用无法得知何时打开，保存时来自另一台电脑的文件可能会移到回收站。',
    vi: 'Nếu có tệp đính kèm chưa được gửi, lý do hiện trong mục “Dữ liệu” của Cài đặt. Tệp bị chương trình bảo mật tài liệu hay phần mềm diệt vi-rút thay đổi khiến không khớp với phần mở rộng thì không được gửi. Tệp thay đổi hơn 20 lần một ngày được gửi khi ngừng lưu 30 phút hoặc khi thoát ứng dụng. Khi một ghi chú có 10 bản sao xung đột trong một ngày, ứng dụng không tạo thêm mà hoãn lại. Hãy mở tệp đính kèm từ DotMemo để sửa. Khi đó, dù tệp từ máy tính kia đến trong lúc đang mở, lúc lưu tệp ấy vẫn được giữ thành bản sao xung đột. Với tệp mở trực tiếp từ Finder hay File Explorer, ứng dụng không biết được mở lúc nào, nên khi lưu, tệp từ máy tính kia có thể bị chuyển vào Thùng rác.'
  },
  '두 컴퓨터를 함께 업데이트하기': { en: 'Update both computers together', ja: '2台のパソコンを一緒に更新する', 'zh-Hans': '同时更新两台电脑', vi: 'Cập nhật hai máy tính cùng lúc' },
  '두 컴퓨터를 맞추어 쓴다면 DotMemo를 같은 날 함께 업데이트하세요. 5.6부터는 버전이 달라도 한쪽만 아는 값을 지우지 않습니다. 5.5 이하로 남은 컴퓨터와 맞추는 동안에는 회의 시간 같은 새 값이 지워질 수 있습니다. 5.12.0 이하로 남은 컴퓨터와 맞추면 두 곳에서 고친 기록의 본문에서 한쪽 글이 빠질 수 있습니다. 빠진 글은 버전 기록에 있습니다. 5.12.2 이하로 남은 컴퓨터가 하나라도 있으면 고쳐 저장한 첨부를 보내지 않고 기다립니다. 설정의 ‘데이터’에 어느 첨부인지 보입니다. 더는 쓰지 않는 컴퓨터면 거기에서 빼세요.': {
    en: 'If you sync two computers, update DotMemo on both on the same day. Since 5.6, values that only one side knows aren’t erased even when the versions differ. While syncing with a computer still on 5.5 or earlier, new values such as meeting times may be erased. With one on 5.12.0 or earlier, text from one side may be missing in notes edited in both places; the missing text is in the version history. If any computer is still on 5.12.2 or earlier, edited attachments wait and aren’t sent, and “Data” in Settings shows which ones. If you no longer use that computer, remove it there.',
    ja: '2台のパソコンを同期して使うなら、DotMemoを同じ日に一緒に更新してください。5.6からは、バージョンが違っても片方だけが知っている値を消しません。5.5以前のままのパソコンと同期している間は、会議の時刻のような新しい値が消えることがあります。5.12.0以前のままのパソコンと同期すると、両方で直したノートの本文から片方の文章が抜けることがあります。抜けた文章は版の履歴にあります。5.12.2以前のままのパソコンが1台でもあると、直した添付ファイルを送らずに待ちます。設定の「データ」にどの添付ファイルかが表示されます。もう使わないパソコンなら、そこで外してください。',
    'zh-Hans': '如果同步使用两台电脑，请在同一天一起更新 DotMemo。从 5.6 起，即使版本不同，也不会清除只有一方知道的值。与仍为 5.5 或更早版本的电脑同步期间，会议时间等新值可能会被清除。与仍为 5.12.0 或更早版本的电脑同步时，两处都修改过的笔记正文可能会缺少一方的内容，缺少的内容在版本历史中。只要有一台电脑仍为 5.12.2 或更早版本，修改并保存的附件就会等待而不发送，设置的“数据”中会显示是哪些附件。如果是不再使用的电脑，请在那里移除。',
    vi: 'Nếu dùng đồng bộ hai máy tính, hãy cập nhật DotMemo trên cả hai máy trong cùng một ngày. Từ 5.6, dù phiên bản khác nhau, các giá trị chỉ một bên biết cũng không bị xóa. Khi đồng bộ với máy còn dùng 5.5 trở về trước, các giá trị mới như giờ họp có thể bị xóa. Với máy còn dùng 5.12.0 trở về trước, ghi chú sửa ở cả hai nơi có thể thiếu nội dung của một bên; phần thiếu nằm trong lịch sử phiên bản. Chỉ cần một máy còn dùng 5.12.2 trở về trước, tệp đính kèm đã sửa sẽ chờ mà không được gửi, mục “Dữ liệu” của Cài đặt cho biết là tệp nào. Nếu là máy không còn dùng, hãy gỡ nó ở đó.'
  },
  '설정의 ‘정보’에서 버전, 알림, 백업, 맞추기가 잘 되고 있는지 한눈에 봅니다. 문제가 있으면 ‘결과 복사’를 눌러 알려 주세요. 기록의 제목과 내용, 폴더 이름은 넣지 않습니다.': {
    en: 'See at a glance under “About” in Settings whether the version, notifications, backup and sync are working. If there’s a problem, click “Copy results” and send them to us. Note titles, contents and folder names aren’t included.',
    ja: '設定の「情報」で、バージョン、通知、バックアップ、同期がうまくいっているかをひと目で見られます。問題があれば「結果をコピー」をクリックして知らせてください。ノートのタイトルと内容、フォルダー名は入りません。',
    'zh-Hans': '在设置的“关于”中，可一眼看出版本、通知、备份和同步是否正常。有问题时，请点按“复制结果”告诉我们。不包含笔记的标题和内容以及文件夹名称。',
    vi: 'Trong mục “Giới thiệu” của Cài đặt, xem nhanh phiên bản, thông báo, sao lưu và đồng bộ có hoạt động tốt không. Nếu có vấn đề, nhấn “Sao chép kết quả” và gửi cho chúng tôi. Tiêu đề, nội dung ghi chú và tên thư mục không được đưa vào.'
  },
  '기록은 이 컴퓨터의 데이터 폴더에 저장됩니다. 이 폴더를 동기화 폴더 안에 두면 기록이 사라질 수 있으니 ‘두 컴퓨터 맞추기’를 쓰세요. 폴더를 바꾸면 복사하고 확인한 뒤 새 폴더로 전환합니다. 원래 폴더의 파일은 지우지 않습니다.': {
    en: 'Notes are stored in the data folder on this computer. Notes can be lost if you put this folder inside a synced folder, so use “Sync two computers” instead. When you change the folder, everything is copied and checked before switching to the new one. The files in the old folder aren’t deleted.',
    ja: 'ノートはこのパソコンのデータフォルダーに保存されます。このフォルダーを同期フォルダーの中に置くとノートが消えることがあるため、「2台のパソコンを同期」を使ってください。フォルダーを変えると、コピーして確認してから新しいフォルダーに切り替えます。元のフォルダーのファイルは削除しません。',
    'zh-Hans': '笔记保存在此电脑的数据文件夹中。如果将该文件夹放在同步文件夹内，笔记可能会丢失，请使用“同步两台电脑”。更改文件夹时，会先复制并检查，再切换到新文件夹。原文件夹中的文件不会删除。',
    vi: 'Ghi chú được lưu trong thư mục dữ liệu trên máy tính này. Đặt thư mục này trong một thư mục đồng bộ có thể làm mất ghi chú, nên hãy dùng “Đồng bộ hai máy tính”. Khi đổi thư mục, ứng dụng sao chép và kiểm tra rồi mới chuyển sang thư mục mới. Tệp trong thư mục cũ không bị xóa.'
  },
  '설정의 ‘보안’에서 비밀번호를 정합니다. 화면을 가리는 기능이며 기록 파일을 암호화하지는 않습니다. 비밀번호를 잊으면 앱 안에서는 되찾을 수 없습니다.': {
    en: 'Set a password under “Security” in Settings. It hides the screen; it doesn’t encrypt the notes file. If you forget the password, it can’t be recovered inside the app.',
    ja: '設定の「セキュリティ」でパスワードを決めます。画面を隠す機能で、ノートのファイルを暗号化するものではありません。パスワードを忘れると、アプリの中では取り戻せません。',
    'zh-Hans': '在设置的“安全”中设定密码。此功能用于遮住界面，不会加密笔记文件。忘记密码后，无法在应用内找回。',
    vi: 'Đặt mật khẩu trong mục “Bảo mật” của Cài đặt. Đây là tính năng che màn hình, không mã hóa tệp ghi chú. Nếu quên mật khẩu, không thể lấy lại trong ứng dụng.'
  },
  '회사에서 쓰기': { en: 'Use at work', ja: '会社で使う', 'zh-Hans': '在公司使用', vi: 'Dùng ở công ty' },
  'DotMemo는 스스로 인터넷에 연결하지 않습니다. 앱 안에서 밖으로 나가는 연결은 늘 막고, 막은 것은 시각, 호스트, 포트만 적어 설정의 ‘사내 모드’에 보입니다. 앱을 끄면 지워집니다. ‘지금 점검’을 누르면 여섯 가지 길로 보내 보고 모두 막혔는지 알려 줍니다. 사용자가 이은 AI 서버와 구글 달력만, 쓰는 동안에만 엽니다. 사내 모드를 켜면 구글 달력도 막습니다. 앱이 스스로 막는 것이므로, 확실히 막으려면 회사의 방화벽을 함께 쓰세요.': {
    en: 'DotMemo doesn’t connect to the internet on its own. Connections from inside the app to the outside are always blocked, and only the time, host and port of what was blocked are shown under “Company mode” in Settings. They’re erased when you quit the app. “Check now” tries six ways out and tells you whether all of them were blocked. Only the AI server and Google Calendar you connect yourself are opened, and only while in use. Company mode blocks Google Calendar too. The app blocks itself, so to be certain, use your company’s firewall as well.',
    ja: 'DotMemoが自分からインターネットに接続することはありません。アプリの中から外への接続はいつもブロックし、ブロックしたものは時刻、ホスト、ポートだけを設定の「社内モード」に表示します。アプリを終了すると消えます。「今すぐ確認する」をクリックすると、6つの経路で送ってみて、すべてブロックされたかを知らせます。自分で接続したAIサーバーとGoogleカレンダーだけを、使っている間だけ開きます。社内モードをオンにするとGoogleカレンダーもブロックします。アプリが自分でブロックするものなので、確実にブロックするには会社のファイアウォールも一緒に使ってください。',
    'zh-Hans': 'DotMemo 不会自行连接互联网。从应用内向外的连接始终被阻止，被阻止的连接只记录时间、主机和端口，显示在设置的“公司模式”中，退出应用后清除。点按“立即检查”会尝试通过六种途径向外发送，并告知是否全部被阻止。只有您自己连接的 AI 服务器和 Google 日历会在使用期间开放。开启公司模式后，Google 日历也会被阻止。这是应用自身的阻止，要确保阻止，请同时使用公司的防火墙。',
    vi: 'DotMemo không tự kết nối internet. Kết nối từ trong ứng dụng ra ngoài luôn bị chặn, và chỉ thời điểm, máy chủ, cổng của những kết nối bị chặn được hiện trong “Chế độ công ty” của Cài đặt. Chúng bị xóa khi thoát ứng dụng. Nhấn “Kiểm tra ngay” để thử gửi ra bằng sáu cách và cho biết tất cả có bị chặn không. Chỉ máy chủ AI và Google Lịch do bạn tự kết nối được mở, và chỉ trong lúc dùng. Bật chế độ công ty thì Google Lịch cũng bị chặn. Đây là ứng dụng tự chặn, nên muốn chắc chắn hãy dùng thêm tường lửa của công ty.'
  },
  '설정의 ‘사내 모드’에서 켭니다. 켜면 기록 속의 바깥 주소를 눌러도 브라우저를 열지 않고, 주소를 보여 주고 복사하게 합니다. 사설 IP와 `http://groupware`처럼 점이 없는 이름은 사내 주소로 보고 그대로 엽니다. 회사 도메인을 더하면 그 아래 주소도 엽니다. 켜져 있는 동안 왼쪽 위에 ‘사내 모드’가 보입니다. 다른 컴퓨터와 맞추지 않으므로 컴퓨터마다 켭니다.': {
    en: 'Turn it on under “Company mode” in Settings. While it’s on, clicking an outside address in a note doesn’t open the browser; the address is shown for you to copy. Private IPs and names without a dot, such as `http://groupware`, count as internal and open as usual. Add your company’s domain to open addresses under it too. “Company mode” is shown at the top left while it’s on. It isn’t synced, so turn it on for each computer.',
    ja: '設定の「社内モード」でオンにします。オンにすると、ノートの中の外部アドレスをクリックしてもブラウザーを開かず、アドレスを表示してコピーできるようにします。プライベートIPと`http://groupware`のようにドットのない名前は社内アドレスとみなしてそのまま開きます。会社のドメインを加えると、その下のアドレスも開きます。オンの間は左上に「社内モード」と表示されます。ほかのパソコンとは同期しないため、パソコンごとにオンにします。',
    'zh-Hans': '在设置的“公司模式”中开启。开启后，点按笔记中的外部地址不会打开浏览器，而是显示地址供复制。私有 IP 和`http://groupware`这样不含点的名称视为内部地址，照常打开。添加公司域名后，其下的地址也会打开。开启期间左上角显示“公司模式”。不与其他电脑同步，因此需在每台电脑上分别开启。',
    vi: 'Bật trong “Chế độ công ty” của Cài đặt. Khi bật, nhấn vào địa chỉ bên ngoài trong ghi chú không mở trình duyệt mà hiện địa chỉ để sao chép. IP riêng và tên không có dấu chấm như `http://groupware` được coi là địa chỉ nội bộ và mở như thường. Thêm tên miền của công ty thì các địa chỉ thuộc tên miền đó cũng mở được. Khi đang bật, góc trên bên trái hiện “Chế độ công ty”. Cài đặt này không đồng bộ với máy khác, nên phải bật trên từng máy.'
  },
  '저장하는 곳, 쓰는 권한, 막은 연결, 실행 파일의 SHA-256, 오픈소스를 한 장에 모아 HTML로 저장합니다. 기록의 제목과 내용은 넣지 않지만 폴더 경로가 들어갑니다.': {
    en: 'Gathers where data is stored, the permissions used, blocked connections, the SHA-256 of the program file and the open source used on one page, saved as HTML. Note titles and contents aren’t included, but folder paths are.',
    ja: '保存する場所、使う権限、ブロックした接続、実行ファイルのSHA-256、オープンソースを1枚にまとめてHTMLとして保存します。ノートのタイトルと内容は入れませんが、フォルダーのパスは入ります。',
    'zh-Hans': '将保存位置、使用的权限、阻止的连接、可执行文件的 SHA-256 和开源软件汇总为一页，保存为 HTML。不包含笔记的标题和内容，但包含文件夹路径。',
    vi: 'Gom nơi lưu dữ liệu, các quyền sử dụng, kết nối bị chặn, SHA-256 của tệp chạy và các phần mềm mã nguồn mở vào một trang rồi lưu thành HTML. Không có tiêu đề và nội dung ghi chú, nhưng có đường dẫn thư mục.'
  },
  '관리자가 `C:\\Program Files\\DotMemo\\policy.json`이나 실행 파일 옆의 `snotion-policy.json`으로 사내 모드를 켜 둘 수 있습니다. 정책은 조이기만 하며, 정한 것은 설정에서 바꿀 수 없습니다. 파일을 읽지 못하면 사내 모드를 켭니다.': {
    en: 'An administrator can keep company mode on with `C:\\Program Files\\DotMemo\\policy.json` or `snotion-policy.json` next to the program file. A policy can only tighten, and what it sets can’t be changed in Settings. If the file can’t be read, company mode is turned on.',
    ja: '管理者は`C:\\Program Files\\DotMemo\\policy.json`または実行ファイルの横の`snotion-policy.json`で社内モードをオンにしておけます。ポリシーは厳しくすることだけができ、決めたことは設定では変えられません。ファイルを読み取れないときは社内モードをオンにします。',
    'zh-Hans': '管理员可以用`C:\\Program Files\\DotMemo\\policy.json`或可执行文件旁的`snotion-policy.json`保持公司模式开启。策略只能收紧，已规定的内容无法在设置中更改。无法读取文件时会开启公司模式。',
    vi: 'Quản trị viên có thể bật sẵn chế độ công ty bằng `C:\\Program Files\\DotMemo\\policy.json` hoặc `snotion-policy.json` cạnh tệp chạy. Chính sách chỉ có thể siết chặt, và những gì đã quy định thì không đổi được trong Cài đặt. Nếu không đọc được tệp, chế độ công ty được bật.'
  },
  '관리자가 `/Library/Application Support/SNotion/policy.json`이나 앱 옆의 `snotion-policy.json`으로 사내 모드를 켜 둘 수 있습니다. 정책은 조이기만 하며, 정한 것은 설정에서 바꿀 수 없습니다. 파일을 읽지 못하면 사내 모드를 켭니다.': {
    en: 'An administrator can keep company mode on with `/Library/Application Support/SNotion/policy.json` or `snotion-policy.json` next to the app. A policy can only tighten, and what it sets can’t be changed in Settings. If the file can’t be read, company mode is turned on.',
    ja: '管理者は`/Library/Application Support/SNotion/policy.json`またはアプリの横の`snotion-policy.json`で社内モードをオンにしておけます。ポリシーは厳しくすることだけができ、決めたことは設定では変えられません。ファイルを読み取れないときは社内モードをオンにします。',
    'zh-Hans': '管理员可以用`/Library/Application Support/SNotion/policy.json`或应用旁的`snotion-policy.json`保持公司模式开启。策略只能收紧，已规定的内容无法在设置中更改。无法读取文件时会开启公司模式。',
    vi: 'Quản trị viên có thể bật sẵn chế độ công ty bằng `/Library/Application Support/SNotion/policy.json` hoặc `snotion-policy.json` cạnh ứng dụng. Chính sách chỉ có thể siết chặt, và những gì đã quy định thì không đổi được trong Cài đặt. Nếu không đọc được tệp, chế độ công ty được bật.'
  },
  '정책으로 끄는 도구': { en: 'Tools turned off by policy', ja: 'ポリシーでオフにするツール', 'zh-Hans': '用策略关闭的工具', vi: 'Công cụ bị tắt bằng chính sách' },
  '정책 파일에 `capture`, `recording`, `microphone`, `video`, `voice`, `transcribe`, `clipboard`, `ai`, `google`을 `off`로 적으면 화면 캡처, 화면 녹화, 녹화의 마이크, 동영상 편집, 회의 녹음, 받아쓰기, 클립보드 모음, AI 서버 연결, 구글 달력을 쓸 수 없습니다. `capture`를 끄면 화면 녹화와 절차 기록도 꺼지고, `recording`이나 `microphone`을 끄면 회의 녹음도 꺼집니다. 이미 있는 녹음은 첨부 파일로 열립니다.': {
    en: 'Set `capture`, `recording`, `microphone`, `video`, `voice`, `transcribe`, `clipboard`, `ai` or `google` to `off` in the policy file to disable screen capture, screen recording, the microphone in recordings, the video editor, meeting recording, transcription, clipboard history, the AI server connection or Google Calendar. Turning off `capture` also turns off screen recording and step recording, and turning off `recording` or `microphone` also turns off meeting recording. Recordings you already have open as attachments.',
    ja: 'ポリシーファイルで`capture`、`recording`、`microphone`、`video`、`voice`、`transcribe`、`clipboard`、`ai`、`google`を`off`にすると、画面キャプチャ、画面録画、録画のマイク、動画編集、会議の録音、文字起こし、クリップボード履歴、AIサーバー接続、Googleカレンダーが使えなくなります。`capture`をオフにすると画面録画と手順の記録もオフになり、`recording`か`microphone`をオフにすると会議の録音もオフになります。すでにある録音は添付ファイルとして開きます。',
    'zh-Hans': '在策略文件中将`capture`、`recording`、`microphone`、`video`、`voice`、`transcribe`、`clipboard`、`ai`、`google`设为`off`，截图、录屏、录屏的麦克风、视频编辑、会议录音、语音转写、剪贴板历史、AI 服务器连接、Google 日历就无法使用。关闭`capture`时录屏和步骤记录也会关闭，关闭`recording`或`microphone`时会议录音也会关闭。已有的录音可作为附件打开。',
    vi: 'Đặt `capture`, `recording`, `microphone`, `video`, `voice`, `transcribe`, `clipboard`, `ai`, `google` thành `off` trong tệp chính sách thì không dùng được chụp màn hình, quay màn hình, micrô khi quay, dựng video, ghi âm cuộc họp, chép lời, lịch sử bảng nhớ tạm, kết nối máy chủ AI, Google Lịch. Tắt `capture` thì quay màn hình và ghi quy trình cũng tắt, tắt `recording` hoặc `microphone` thì ghi âm cuộc họp cũng tắt. Bản ghi âm đã có vẫn mở được như tệp đính kèm.'
  },
  '설정의 ‘정보’에서 DotMemo에 든 오픈소스의 이름, 버전, 라이선스 전문을 보고 글 파일로 저장합니다.': {
    en: 'Under “About” in Settings, see the names, versions and full licenses of the open source in DotMemo and save them as a text file.',
    ja: '設定の「情報」で、DotMemoに入っているオープンソースの名前、バージョン、ライセンスの全文を見て、テキストファイルとして保存します。',
    'zh-Hans': '在设置的“关于”中，可查看 DotMemo 所含开源软件的名称、版本和许可证全文，并保存为文本文件。',
    vi: 'Trong mục “Giới thiệu” của Cài đặt, xem tên, phiên bản và toàn văn giấy phép của các phần mềm mã nguồn mở trong DotMemo và lưu thành tệp văn bản.'
  },
  '창과 실행': { en: 'Windows and running', ja: 'ウィンドウと実行', 'zh-Hans': '窗口和运行', vi: 'Cửa sổ và hoạt động' },
  '창을 닫아도 앱은 Dock에서 계속 실행되어 알림을 울립니다. 완전히 끝내려면 [[Ctrl+Q]]를 누르세요.': {
    en: 'Closing the window leaves the app running in the Dock so reminders still work. To quit completely, press [[Ctrl+Q]].',
    ja: 'ウィンドウを閉じても、アプリはDockで実行を続けて通知します。完全に終了するには[[Ctrl+Q]]を押してください。',
    'zh-Hans': '关闭窗口后，应用仍在程序坞中运行并继续提醒。要完全退出，请按 [[Ctrl+Q]]。',
    vi: 'Đóng cửa sổ thì ứng dụng vẫn chạy trong Dock để nhắc việc. Muốn thoát hẳn, nhấn [[Ctrl+Q]].'
  },
  '창을 닫아도 작업 표시줄의 트레이에서 계속 실행되어 알림을 울립니다. 완전히 끝내려면 트레이 아이콘의 메뉴에서 ‘종료’를 고르세요. 새 버전의 무설치 파일을 켤 때도 전에 켜 둔 것을 먼저 종료해야 합니다.': {
    en: 'Closing the window leaves the app running in the taskbar’s notification area so reminders still work. To quit completely, choose “Quit” in the menu of that icon. Before you start a newer portable file, quit the one already running.',
    ja: 'ウィンドウを閉じても、タスクバーの通知領域で実行を続けて通知します。完全に終了するには、そのアイコンのメニューで「終了」を選んでください。新しいバージョンのインストール不要のファイルを起動するときも、前に起動したものを先に終了してください。',
    'zh-Hans': '关闭窗口后，应用仍在任务栏的通知区域运行并继续提醒。要完全退出，请在该图标的菜单中选择“退出”。启动新版本的便携文件时，也需要先退出之前运行的程序。',
    vi: 'Đóng cửa sổ thì ứng dụng vẫn chạy ở vùng thông báo của thanh tác vụ để nhắc việc. Muốn thoát hẳn, chọn “Thoát” trong menu của biểu tượng đó. Khi mở tệp không cần cài đặt của phiên bản mới, cũng phải thoát bản đang chạy trước.'
  },
  '설정의 ‘일반’에 있는 ‘언어’에서 고르면 앱을 다시 켜지 않아도 바로 바뀝니다. ‘시스템 언어’를 고르면 컴퓨터의 언어를 따릅니다. 기록, 태그, 프로젝트 이름은 바뀌지 않습니다. 말로 적는 날짜와 반복은 고른 언어와 한국어로 적은 것을 알아듣습니다.': {
    en: 'Choose it in “Language” under “General” in Settings and it changes right away without restarting the app. “System language” follows your computer’s language. Your notes, tags and project names don’t change. Dates and repeats written in words are understood in the language you choose, and in Korean.',
    ja: '設定の「一般」の「言語」で選ぶと、アプリを起動し直さなくてもすぐに変わります。「システムの言語」を選ぶとパソコンの言語に合わせます。ノート、タグ、プロジェクトの名前は変わりません。言葉で書く日付と繰り返しは、選んだ言語と韓国語で書いたものを読み取ります。',
    'zh-Hans': '在设置“常规”的“语言”中选择后，无需重新启动应用即可立即改变。选择“系统语言”则跟随电脑的语言。笔记、标签和项目名称不会改变。用文字书写的日期和重复可识别所选语言和韩语。',
    vi: 'Chọn ở “Ngôn ngữ” trong mục “Chung” của Cài đặt, ngôn ngữ đổi ngay mà không cần khởi động lại ứng dụng. “Ngôn ngữ hệ thống” sẽ theo ngôn ngữ của máy tính. Ghi chú, thẻ và tên dự án không thay đổi. Ngày và cách lặp viết bằng chữ được hiểu theo ngôn ngữ bạn chọn và tiếng Hàn.'
  },
  '화면을 옮기거나 줄이 자리를 바꿀 때의 움직임은 설정의 ‘모양’에 있는 ‘움직임’에서 줄이거나 끕니다. 운영체제에서 ‘동작 줄이기’를 켜면 저절로 줄어듭니다. 키보드로 한 일은 움직임 없이 바로 바뀝니다.': {
    en: 'Reduce or turn off the motion when pages change or lines move under “Motion” in “Appearance” in Settings. If your system is set to reduce motion, it’s reduced by itself. Things done with the keyboard change at once, without motion.',
    ja: '画面を移るときや行が入れ替わるときの動きは、設定の「外観」の「動き」で減らすかオフにします。システムで「視差効果を減らす」などをオンにすると自動で減ります。キーボードで行ったことは、動きなしですぐに変わります。',
    'zh-Hans': '切换页面或行移动位置时的动态效果，可在设置“外观”的“动态效果”中减弱或关闭。如果系统设置了减弱动态效果，会自动减弱。用键盘进行的操作没有动态效果，会立即改变。',
    vi: 'Chuyển động khi đổi trang hoặc khi các dòng đổi chỗ được giảm hoặc tắt ở “Chuyển động” trong mục “Giao diện” của Cài đặt. Nếu hệ điều hành đang bật giảm chuyển động thì tự giảm theo. Thao tác bằng bàn phím đổi ngay, không có chuyển động.'
  },
  '새 창과 분할 보기': { en: 'New windows and split view', ja: '新しいウィンドウと分割表示', 'zh-Hans': '新窗口和分屏', vi: 'Cửa sổ mới và chia đôi màn hình' },
  '{{split_view}}로 두 기록을 나란히 놓고, 기록 메뉴의 ‘새 창에서 열기’로 따로 띄웁니다.': {
    en: 'Put two notes side by side with {{split_view}}, or open one separately with “Open in new window” in the note menu.',
    ja: '{{split_view}}で2つのノートを並べ、ノートのメニューの「新しいウィンドウで開く」で別に開きます。',
    'zh-Hans': '用 {{split_view}} 并排显示两条笔记，用笔记菜单的“在新窗口中打开”单独打开。',
    vi: 'Dùng {{split_view}} để đặt hai ghi chú cạnh nhau, và “Mở trong cửa sổ mới” trong menu của ghi chú để mở riêng.'
  },
  '버전 이력': { en: 'Release history', ja: '更新履歴', 'zh-Hans': '版本记录', vi: 'Lịch sử cập nhật' },
  '절차 기록이란': {
    en: 'About recording steps',
    ja: '手順の記録とは',
    'zh-Hans': '什么是步骤记录',
    vi: 'Ghi quy trình là gì'
  },
  '업무 순서를 화면과 함께 남깁니다. 단계마다 키를 눌러 화면을 한 장 찍고, 끝내면 번호와 그림이 든 보통 기록이 됩니다. 다듬는 동안에는 마우스가 있던 자리가 점선 원으로 보입니다. 키보드로 친 글자와 창 속의 단추 이름은 읽지 않습니다.': {
    en: 'Keep the order of a job together with its screens. Press a key at each step to capture one screen; when you finish, it becomes a normal note with numbers and pictures. While you edit, a dashed circle shows where the cursor was. What you type and the names of buttons in other windows are not read.',
    ja: '仕事の手順を画面と一緒に残します。手順ごとにキーを押して画面を1枚撮り、終えると番号と画像が入った普通のノートになります。編集中は、カーソルのあった場所が点線の円で表示されます。キーボードで打った文字や、ウィンドウ内のボタン名は読み取りません。',
    'zh-Hans': '把工作步骤连同画面一起保存。每一步按键截一张屏，结束后生成带编号和图片的普通笔记。编辑时，光标所在的位置会显示为虚线圆圈。不读取键盘输入的文字，也不读取窗口中按钮的名称。',
    vi: 'Lưu lại trình tự công việc kèm màn hình. Mỗi bước nhấn phím để chụp một ảnh; khi xong sẽ thành một ghi chú thường có số thứ tự và hình. Khi chỉnh sửa, vị trí con trỏ hiện bằng vòng tròn nét đứt. Chữ bạn gõ và tên nút trong cửa sổ không bị đọc.'
  },
  '절차 기록 시작하기': {
    en: 'Start recording steps',
    ja: '手順の記録を始める',
    'zh-Hans': '开始记录步骤',
    vi: 'Bắt đầu ghi quy trình'
  },
  '도구 화면의 ‘절차 기록’에서 ‘기록 시작’을 누릅니다. {{command_palette}}에서 ‘절차 기록’을 찾거나 본문에서 `/단계`를 쳐도 됩니다. 본문에서 시작하면 끝낼 때 그 기록의 끝에 붙이는 것이 처음 고른 자리입니다. 다른 앱을 쓰는 중에 켜는 단축키는 설정의 ‘도구’에서 정합니다.': {
    en: 'On the Tools page, press ‘Start recording’ on the ‘Record steps’ card. You can also find ‘Record steps’ with {{command_palette}}, or type `/steps` in a note. Started from a note, adding to the end of that note is chosen for you when you finish. Set a shortcut that works from other apps in Settings under ‘Tools’.',
    ja: 'ツール画面の「手順を記録」で「記録を開始」を押します。{{command_palette}}で「手順を記録」を探すか、本文で`/手順`と入力してもかまいません。本文から始めると、終えるときにそのノートの末尾への追加が最初に選ばれています。他のアプリの使用中に起動するショートカットは、設定の「ツール」で決めます。',
    'zh-Hans': '在工具页面的“步骤记录”卡片上点“开始记录”。也可以用 {{command_palette}} 查找“步骤记录”，或在正文中输入`/步骤`。从正文开始时，结束后默认选中添加到该笔记末尾。在其他应用中启动的快捷键，可在设置的“工具”中指定。',
    vi: 'Ở trang Công cụ, nhấn ‘Bắt đầu ghi’ trên thẻ ‘Ghi quy trình’. Cũng có thể tìm ‘Ghi quy trình’ bằng {{command_palette}}, hoặc gõ `/bước` trong ghi chú. Nếu bắt đầu từ ghi chú, khi xong thì mục thêm vào cuối ghi chú đó được chọn sẵn. Đặt phím tắt dùng được từ ứng dụng khác trong Cài đặt, mục ‘Công cụ’.'
  },
  '한 장씩 찍기': {
    en: 'Capture one screen at a time',
    ja: '1枚ずつ撮る',
    'zh-Hans': '逐张截取',
    vi: 'Chụp từng ảnh'
  },
  '시작하면 작은 막대가 뜹니다. 누를 곳에 커서를 두고 {{v5_tool_steps_shot}}를 누르면 그 순간의 화면이 찍힙니다. 커서 자리에 고리가 번쩍인 다음에 누르세요. 너무 빨리 눌러 놓치면 주황 고리와 함께 몇 장을 놓쳤는지 알립니다. 단계는 200개까지입니다.': {
    en: 'A small bar appears when you start. Put the cursor where you are going to click and press {{v5_tool_steps_shot}} to capture the screen at that moment. Click after the ring flashes at the cursor. If you press too fast and a capture is missed, an orange ring appears and the bar says how many were missed. Up to 200 steps.',
    ja: '始めると小さなバーが出ます。クリックする場所にカーソルを置いて{{v5_tool_steps_shot}}を押すと、その瞬間の画面を撮ります。カーソルの位置で丸印が光ってからクリックしてください。速く押しすぎて撮り逃すと、オレンジの丸印が出て何枚逃したかを知らせます。手順は200件までです。',
    'zh-Hans': '开始后会出现一个小工具条。把光标放在要点击的位置，按 {{v5_tool_steps_shot}} 截取此刻的画面。光标处圆圈闪过后再点击。按得太快而漏截时，会出现橙色圆圈并提示漏了几张。最多 200 步。',
    vi: 'Khi bắt đầu, một thanh nhỏ hiện ra. Đặt con trỏ vào chỗ sắp bấm rồi nhấn {{v5_tool_steps_shot}} để chụp màn hình lúc đó. Bấm sau khi vòng tròn nháy tại con trỏ. Nếu nhấn quá nhanh và bị sót, vòng màu cam hiện ra và thanh báo đã sót bao nhiêu ảnh. Tối đa 200 bước.'
  },
  '찍는 키를 잡고 있는 동안': {
    en: 'While the capture key is held',
    ja: '撮影キーを押さえている間',
    'zh-Hans': '截图键被占用期间',
    vi: 'Khi phím chụp đang được giữ'
  },
  '찍는 중에는 DotMemo가 이 키를 잡고 있어 다른 프로그램은 받지 못합니다. ‘멈춤’을 누르거나 끝내면 바로 놓습니다. 겹치는 프로그램이 있으면 설정의 ‘도구’에서 다른 조합으로 바꾸세요. 다른 프로그램이 이미 잡고 있으면 막대가 알리고, 바꿀 때까지는 ‘3초 뒤’로 찍습니다.': {
    en: 'While recording, DotMemo holds this key, so other programs do not receive it. It is released as soon as you press ‘Pause’ or finish. If it clashes with another program, choose another combination in Settings under ‘Tools’. If another program already holds it, the bar says so; until you change it, capture with ‘In 3 sec’.',
    ja: '記録中はDotMemoがこのキーを押さえるため、他のプログラムには届きません。「一時停止」を押すか終了するとすぐに放します。他のプログラムと重なる場合は、設定の「ツール」で別の組み合わせに変えてください。他のプログラムがすでに使っているときはバーが知らせます。変えるまでは「3秒後」で撮ります。',
    'zh-Hans': '记录期间 DotMemo 占用此键，其他程序收不到。按“暂停”或结束后立即释放。若与其他程序冲突，请在设置的“工具”中换用别的组合。如果别的程序已占用此键，工具条会提示；更换之前请用“3 秒后”截取。',
    vi: 'Trong khi ghi, DotMemo giữ phím này nên chương trình khác không nhận được. Phím được trả lại ngay khi bạn nhấn ‘Tạm dừng’ hoặc kết thúc. Nếu trùng với chương trình khác, hãy chọn tổ hợp khác trong Cài đặt, mục ‘Công cụ’. Nếu chương trình khác đã giữ phím này, thanh sẽ báo; trước khi đổi, hãy chụp bằng ‘Sau 3 giây’.'
  },
  '기록하는 막대': {
    en: 'The recording bar',
    ja: '記録中のバー',
    'zh-Hans': '记录工具条',
    vi: 'Thanh ghi'
  },
  '‘3초 뒤’는 메뉴를 펼치거나 커서를 올려야 보이는 것을 찍을 때 씁니다. ‘방금 것 빼기’는 마지막 한 장을 버립니다. ‘멈춤’은 찍지 않고 다른 일을 할 때 씁니다. 막대를 한 번 누른 뒤에는 [[D]], [[Backspace]], [[P]], [[F]]로도 됩니다.': {
    en: 'Use ‘In 3 sec’ for things that only show with a menu open or the cursor over them. ‘Remove last’ throws away the last capture. Use ‘Pause’ to do something else without capturing. After clicking the bar once, [[D]], [[Backspace]], [[P]] and [[F]] work too.',
    ja: '「3秒後」は、メニューを開いたりカーソルを乗せたりしないと見えないものを撮るときに使います。「直前を外す」は最後の1枚を捨てます。「一時停止」は撮らずに別のことをするときに使います。バーを一度クリックすると、[[D]]、[[Backspace]]、[[P]]、[[F]]でも操作できます。',
    'zh-Hans': '“3 秒后”用于截取需要展开菜单或把光标停上去才看得到的内容。“删除上一张”丢弃最后一张。“暂停”用于暂时做别的事而不截取。点击一次工具条后，也可以用 [[D]]、[[Backspace]]、[[P]]、[[F]]。',
    vi: '‘Sau 3 giây’ dùng để chụp thứ chỉ hiện khi mở menu hoặc đưa con trỏ lên. ‘Bỏ ảnh vừa chụp’ bỏ ảnh cuối. ‘Tạm dừng’ để làm việc khác mà không chụp. Sau khi bấm vào thanh một lần, có thể dùng [[D]], [[Backspace]], [[P]], [[F]].'
  },
  '단계 다듬기': {
    en: 'Tidy up the steps',
    ja: '手順を整える',
    'zh-Hans': '整理步骤',
    vi: 'Chỉnh sửa các bước'
  },
  '‘끝내기’를 누르면 다듬기 창이 열립니다. 단계마다 할 일을 적고, 줄을 끌거나 [[Alt+↑]]와 [[Alt+↓]]로 차례를 바꿉니다. [[Ctrl+M]]은 앞 단계와 합치고 남길 그림을 고릅니다. [[Delete]]로 지우고 [[Ctrl+Z]]로 되돌립니다. 글만 있는 단계를 더하거나, 화면을 더 찍거나, 한 단계의 화면만 다시 찍을 수 있습니다. 그림에는 화살표와 상자 같은 주석을 답니다.': {
    en: 'Press ‘Finish’ to open the editing window. Write what to do in each step, and drag rows or press [[Alt+↑]] and [[Alt+↓]] to reorder. [[Ctrl+M]] merges with the previous step and asks which picture to keep. [[Delete]] removes and [[Ctrl+Z]] undoes. You can add a text-only step, capture more screens, or retake the screen of one step. Add arrows, boxes and other marks to the pictures.',
    ja: '「終了」を押すと編集ウィンドウが開きます。手順ごとにやることを書き、行をドラッグするか[[Alt+↑]]と[[Alt+↓]]で順番を変えます。[[Ctrl+M]]は前の手順とまとめ、残す画像を選びます。[[Delete]]で削除し、[[Ctrl+Z]]で元に戻します。文章だけの手順の追加、画面の追加撮影、ある手順の画面の撮り直しもできます。画像には矢印や四角などの注釈を付けられます。',
    'zh-Hans': '点“结束”打开整理窗口。为每一步写下要做的事，拖动行或按 [[Alt+↑]]、[[Alt+↓]] 调整顺序。[[Ctrl+M]] 与上一步合并并选择保留哪张图。[[Delete]] 删除，[[Ctrl+Z]] 撤销。还可以添加纯文字步骤、继续截屏，或只重新截取某一步的画面。图片上可以添加箭头、方框等批注。',
    vi: 'Nhấn ‘Kết thúc’ để mở cửa sổ chỉnh sửa. Viết việc cần làm cho từng bước, kéo dòng hoặc nhấn [[Alt+↑]] và [[Alt+↓]] để đổi thứ tự. [[Ctrl+M]] gộp với bước trước và hỏi giữ ảnh nào. [[Delete]] để xóa, [[Ctrl+Z]] để hoàn tác. Có thể thêm bước chỉ có chữ, chụp thêm màn hình, hoặc chụp lại màn hình của một bước. Thêm mũi tên, khung và chú thích khác lên ảnh.'
  },
  '보이는 곳 고르기': {
    en: 'Choose what is shown',
    ja: '見える範囲を選ぶ',
    'zh-Hans': '选择显示范围',
    vi: 'Chọn vùng hiển thị'
  },
  '화면 전체를 넣으면 기록에서 글자가 작아 보입니다. ‘전체’, ‘넓게’, ‘가깝게’로 누른 자리 둘레만 남기거나 ‘직접’으로 끌어 고릅니다. ‘모든 단계에’를 누르면 다른 단계에도 같은 방식을 씁니다.': {
    en: 'With the whole screen, text looks small in the note. Use ‘Full screen’, ‘Wide’ or ‘Close’ to keep only the area around the click, or ‘Manual’ to drag your own. ‘Apply to all’ uses the same choice on the other steps.',
    ja: '画面全体を入れると、ノートでは文字が小さく見えます。「全画面」「広く」「近く」でクリックした周りだけを残すか、「手動」でドラッグして選びます。「全手順に適用」を押すと他の手順にも同じ方法を使います。',
    'zh-Hans': '整屏放入笔记时文字会显得很小。可用“全屏”“宽”“近景”只保留点击处周围，或用“手动”拖选。点“应用到全部”后其他步骤也用同样方式。',
    vi: 'Đưa cả màn hình vào thì chữ trong ghi chú trông nhỏ. Dùng ‘Toàn màn hình’, ‘Rộng’ hoặc ‘Gần’ để chỉ giữ vùng quanh chỗ bấm, hoặc ‘Thủ công’ để tự kéo chọn. ‘Áp dụng cho tất cả’ dùng cùng cách cho các bước khác.'
  },
  '모든 단계에 같은 곳 가리기': {
    en: 'Cover the same spot on every step',
    ja: '全手順の同じ場所を隠す',
    'zh-Hans': '在所有步骤遮挡同一处',
    vi: 'Che cùng một chỗ ở mọi bước'
  },
  '화면 위의 이름이나 사번은 장마다 같은 자리에 있습니다. ‘모든 단계 가리기’를 누르고 한 번 덮으면 크기가 같은 그림 모두에 가려집니다. 자리가 움직인 화면이 있을 수 있으니 만들기 전에 한 장씩 확인하세요.': {
    en: 'A name or employee number on the screen sits in the same place on every capture. Press ‘Cover on all steps’ and cover it once: every picture of the same size is covered. Some screens may have moved, so check each one before making the note.',
    ja: '画面上の名前や社員番号は、どの画像でも同じ場所にあります。「全手順を隠す」を押して一度覆うと、同じ大きさの画像すべてで隠れます。位置がずれた画面があるかもしれないので、作る前に1枚ずつ確認してください。',
    'zh-Hans': '画面上的姓名或工号在每张图上位置相同。点“遮挡所有步骤”后覆盖一次，尺寸相同的图片都会被遮挡。有些画面位置可能变动，生成前请逐张检查。',
    vi: 'Tên hay mã nhân viên trên màn hình nằm cùng một chỗ ở mọi ảnh. Nhấn ‘Che mọi bước’ rồi che một lần: mọi ảnh cùng kích thước đều được che. Có thể có màn hình bị xê dịch, hãy kiểm tra từng ảnh trước khi tạo.'
  },
  '절차를 기록으로 만들기': {
    en: 'Make the note from the steps',
    ja: '手順をノートにする',
    'zh-Hans': '把步骤生成笔记',
    vi: 'Tạo ghi chú từ các bước'
  },
  '‘기록 만들기’를 누르면 새 기록, 시작한 기록의 끝, 다른 기록의 끝 가운데 고릅니다. 단계는 번호 목록이 되고 그림이 그 아래에 붙습니다. 글이 없는 단계는 그림만 들어갑니다. 가린 곳은 그림 자체를 덮고 보이는 곳 밖은 버려서 기록에는 가리기 전의 것이 남지 않습니다. 폭이 1920점보다 넓은 그림은 줄여 넣습니다. 만든 뒤에는 기록의 편집기와 주석에서 고치며, 단계 화면으로 다시 열 수는 없습니다.': {
    en: 'Press ‘Create note’ and choose a new note, the end of the note you started from, or the end of another note. The steps become a numbered list with the pictures under them. A step without text gets only its picture. Covered spots are painted into the picture and everything outside the shown area is thrown away, so nothing from before stays in the note. Pictures wider than 1920 pixels are shrunk. After that, edit in the note editor and with picture marks; it cannot be reopened as steps.',
    ja: '「ノートを作る」を押し、新しいノート、始めたノートの末尾、別のノートの末尾から選びます。手順は番号付きの一覧になり、画像はその下に付きます。文章のない手順は画像だけが入ります。隠した場所は画像そのものを塗りつぶし、見える範囲の外は捨てるため、隠す前のものはノートに残りません。幅が1920ピクセルを超える画像は縮小します。作った後はノートのエディターと注釈で直します。手順の画面として開き直すことはできません。',
    'zh-Hans': '点“生成笔记”，选择新笔记、开始时所在笔记的末尾或其他笔记的末尾。步骤会变成编号列表，图片放在各步下面。没有文字的步骤只放图片。遮挡处直接涂在图片上，显示范围之外的部分丢弃，因此笔记中不会留下遮挡前的内容。宽度超过 1920 像素的图片会缩小。生成后在笔记编辑器和图片批注中修改，不能再作为步骤打开。',
    vi: 'Nhấn ‘Tạo ghi chú’ rồi chọn ghi chú mới, cuối ghi chú bạn bắt đầu, hoặc cuối ghi chú khác. Các bước thành danh sách đánh số, ảnh nằm bên dưới. Bước không có chữ chỉ có ảnh. Chỗ che được tô thẳng lên ảnh và phần ngoài vùng hiển thị bị bỏ, nên ghi chú không còn gì của trước khi che. Ảnh rộng hơn 1920 điểm được thu nhỏ. Sau đó sửa trong trình soạn ghi chú và chú thích ảnh; không mở lại thành các bước được.'
  },
  '가리기 전 화면이 남는 곳': {
    en: 'Where the uncovered screens stay',
    ja: '隠す前の画面が残る場所',
    'zh-Hans': '未遮挡画面保存在哪里',
    vi: 'Ảnh chưa che nằm ở đâu'
  },
  '기록을 만들기 전까지 찍은 화면은 가리기 전 그대로 이 컴퓨터의 `%APPDATA%\\SNotion\\StepDrafts`에 남습니다. 데이터 폴더를 옮겼어도 이 자리이고, 암호로 감추지 않습니다. 기록을 만들거나 ‘버리기’를 누르면 지웁니다. 저절로 지우지 않고, 백업과 두 컴퓨터 맞추기에는 넣지 않습니다.': {
    en: 'Until you make the note, captured screens stay uncovered on this computer in `%APPDATA%\\SNotion\\StepDrafts`. They stay there even if you moved the data folder, and they are not encrypted. They are deleted when you make the note or press ‘Discard’. Nothing deletes them automatically, and backup and two-computer sync do not include them.',
    ja: 'ノートを作るまで、撮った画面は隠す前のままこのパソコンの`%APPDATA%\\SNotion\\StepDrafts`に残ります。データフォルダーを移していてもこの場所で、暗号化はしません。ノートを作るか「破棄」を押すと削除します。自動では削除せず、バックアップと2台のパソコンの同期には含めません。',
    'zh-Hans': '生成笔记之前，截取的画面以未遮挡的原样保存在本机的`%APPDATA%\\SNotion\\StepDrafts`。即使移动过数据文件夹也仍在此处，且不加密。生成笔记或点“放弃”后删除。不会自动删除，备份和两台电脑同步也不包含它们。',
    vi: 'Cho đến khi tạo ghi chú, ảnh đã chụp vẫn ở dạng chưa che trên máy này tại `%APPDATA%\\SNotion\\StepDrafts`. Vẫn ở đó dù bạn đã chuyển thư mục dữ liệu, và không được mã hóa. Ảnh bị xóa khi bạn tạo ghi chú hoặc nhấn ‘Bỏ’. Không tự xóa, sao lưu và đồng bộ hai máy tính không gồm chúng.'
  },
  '기록을 만들기 전까지 찍은 화면은 가리기 전 그대로 이 컴퓨터의 `~/Library/Application Support/SNotion/StepDrafts`에 남습니다. 데이터 폴더를 옮겼어도 이 자리이고, 암호로 감추지 않습니다. 기록을 만들거나 ‘버리기’를 누르면 지웁니다. 저절로 지우지 않고, 백업과 두 컴퓨터 맞추기에는 넣지 않습니다.': {
    en: 'Until you make the note, captured screens stay uncovered on this computer in `~/Library/Application Support/SNotion/StepDrafts`. They stay there even if you moved the data folder, and they are not encrypted. They are deleted when you make the note or press ‘Discard’. Nothing deletes them automatically, and backup and two-computer sync do not include them.',
    ja: 'ノートを作るまで、撮った画面は隠す前のままこのパソコンの`~/Library/Application Support/SNotion/StepDrafts`に残ります。データフォルダーを移していてもこの場所で、暗号化はしません。ノートを作るか「破棄」を押すと削除します。自動では削除せず、バックアップと2台のパソコンの同期には含めません。',
    'zh-Hans': '生成笔记之前，截取的画面以未遮挡的原样保存在本机的`~/Library/Application Support/SNotion/StepDrafts`。即使移动过数据文件夹也仍在此处，且不加密。生成笔记或点“放弃”后删除。不会自动删除，备份和两台电脑同步也不包含它们。',
    vi: 'Cho đến khi tạo ghi chú, ảnh đã chụp vẫn ở dạng chưa che trên máy này tại `~/Library/Application Support/SNotion/StepDrafts`. Vẫn ở đó dù bạn đã chuyển thư mục dữ liệu, và không được mã hóa. Ảnh bị xóa khi bạn tạo ghi chú hoặc nhấn ‘Bỏ’. Không tự xóa, sao lưu và đồng bộ hai máy tính không gồm chúng.'
  },
  '창을 닫거나 앱이 꺼져도 찍은 것은 남습니다. 도구 화면의 ‘끝내지 않은 것’을 누르면 목록이 열리고 ‘이어서 하기’나 ‘버리기’를 고릅니다. 앱이 꺼졌으면 다음에 켤 때 막대가 이어서 할지 묻습니다. 앱을 잠그면 찍기를 멈추고 창을 숨깁니다.': {
    en: 'What you captured stays even if the window is closed or the app stops. ‘Unfinished’ on the Tools page opens the list, where you choose ‘Continue’ or ‘Discard’. If the app stopped, the bar asks whether to continue the next time you open it. Locking the app pauses capturing and hides the window.',
    ja: 'ウィンドウを閉じたりアプリが終了したりしても、撮ったものは残ります。ツール画面の「未完了」を押すと一覧が開き、「続きから」か「破棄」を選びます。アプリが終了した場合は、次に起動したときにバーが続けるかどうかを尋ねます。アプリをロックすると撮影を一時停止してウィンドウを隠します。',
    'zh-Hans': '即使关闭窗口或应用退出，已截取的内容仍会保留。点工具页面上的“未完成”打开列表，选择“继续”或“放弃”。如果应用异常退出，下次启动时工具条会询问是否继续。锁定应用会暂停截取并隐藏窗口。',
    vi: 'Những gì đã chụp vẫn còn dù đóng cửa sổ hay ứng dụng tắt. Nhấn ‘Chưa xong’ ở trang Công cụ để mở danh sách, chọn ‘Làm tiếp’ hoặc ‘Bỏ’. Nếu ứng dụng bị tắt, lần mở sau thanh sẽ hỏi có làm tiếp không. Khóa ứng dụng thì việc chụp tạm dừng và cửa sổ bị ẩn.'
  },
  '절차 기록만 켜기': {
    en: 'Open step recording only',
    ja: '手順の記録だけを起動',
    'zh-Hans': '仅启动步骤记录',
    vi: 'Chỉ mở ghi quy trình'
  },
  '시작 메뉴의 ‘DotMemo 절차 기록’을 누르면 기록 창을 열지 않고 절차 기록만 켭니다. 작업 표시줄에 고정해도 되고, 알림 영역의 아이콘에서도 켭니다.': {
    en: '‘DotMemo Record steps’ in the Start menu opens only step recording, without the notes window. You can pin it to the taskbar, or open it from the icon in the notification area.',
    ja: 'スタートメニューの「DotMemo 手順を記録」を押すと、ノートのウィンドウを開かずに手順の記録だけを起動します。タスクバーにピン留めでき、通知領域のアイコンからも起動できます。',
    'zh-Hans': '点开始菜单中的“DotMemo 步骤记录”，只启动步骤记录而不打开笔记窗口。可以固定到任务栏，也可以从通知区域图标启动。',
    vi: '‘DotMemo Ghi quy trình’ trong menu Start chỉ mở ghi quy trình, không mở cửa sổ ghi chú. Có thể ghim vào thanh tác vụ, hoặc mở từ biểu tượng ở khay thông báo.'
  },
  '메뉴 막대의 DotMemo 아이콘이나 Dock 아이콘의 메뉴에서 ‘절차 기록’을 누르면 기록 창을 열지 않고 절차 기록만 켭니다.': {
    en: '‘Record steps’ in the menu of the DotMemo menu bar icon or Dock icon opens only step recording, without the notes window.',
    ja: 'メニューバーのDotMemoアイコンやDockアイコンのメニューで「手順を記録」を押すと、ノートのウィンドウを開かずに手順の記録だけを起動します。',
    'zh-Hans': '在菜单栏的 DotMemo 图标或 Dock 图标菜单中点“步骤记录”，只启动步骤记录而不打开笔记窗口。',
    vi: '‘Ghi quy trình’ trong menu của biểu tượng DotMemo trên thanh menu hoặc Dock chỉ mở ghi quy trình, không mở cửa sổ ghi chú.'
  },
  '절차를 찍을 수 없을 때': {
    en: 'When steps cannot be captured',
    ja: '手順を撮れないとき',
    'zh-Hans': '无法截取步骤时',
    vi: 'Khi không chụp được'
  },
  '회사의 문서 보안 프로그램이 캡처를 막은 화면은 검게 찍힙니다. DotMemo는 막은 것을 피하지 않고 막대에서 알립니다. 관리자가 정책 파일의 `capture`를 `off`로 두면 절차 기록을 쓸 수 없습니다.': {
    en: 'A screen that a company document security program protects comes out black. DotMemo does not get around it; the bar tells you. If your administrator sets `capture` to `off` in the policy file, step recording cannot be used.',
    ja: '会社の文書セキュリティソフトがキャプチャを防いでいる画面は、真っ黒に写ります。DotMemoは回避せず、バーで知らせます。管理者がポリシーファイルの`capture`を`off`にすると、手順の記録は使えません。',
    'zh-Hans': '被公司文档安全程序禁止截取的画面会变成黑色。DotMemo 不会绕过限制，而是在工具条上提示。管理员在策略文件中把`capture`设为`off`后，无法使用步骤记录。',
    vi: 'Màn hình bị phần mềm bảo mật tài liệu của công ty chặn sẽ bị chụp thành đen. DotMemo không lách qua mà báo trên thanh. Nếu quản trị viên đặt `capture` là `off` trong tệp chính sách thì không dùng được ghi quy trình.'
  },
  '절차 기록의 화면 권한': {
    en: 'Screen permission for step recording',
    ja: '手順の記録の画面権限',
    'zh-Hans': '步骤记录的屏幕权限',
    vi: 'Quyền màn hình cho ghi quy trình'
  },
  '처음 쓸 때 macOS의 화면을 읽는 권한이 필요합니다. 막대의 안내를 따라 시스템 설정에서 DotMemo를 켜고 앱을 다시 켭니다. 앱은 찍는 키나 ‘3초 뒤’를 누른 때에만 화면을 읽습니다.': {
    en: 'The first time, macOS asks for permission to read the screen. Follow the bar, turn on DotMemo in System Settings, and open the app again. The app reads the screen only when you press the capture key or ‘In 3 sec’.',
    ja: '初めて使うときは、macOSの画面収録の権限が必要です。バーの案内に従ってシステム設定でDotMemoをオンにし、アプリを起動し直します。アプリが画面を読むのは、撮影キーか「3秒後」を押したときだけです。',
    'zh-Hans': '首次使用时需要 macOS 的屏幕读取权限。按工具条提示在系统设置中打开 DotMemo，然后重新启动应用。应用只在按下截图键或“3 秒后”时读取屏幕。',
    vi: 'Lần đầu dùng cần quyền đọc màn hình của macOS. Làm theo thanh, bật DotMemo trong Cài đặt hệ thống rồi mở lại ứng dụng. Ứng dụng chỉ đọc màn hình khi bạn nhấn phím chụp hoặc ‘Sau 3 giây’.'
  },
  '첨부 속까지 찾기': {
    en: 'Searching inside attachments',
    ja: '添付ファイルの中も探す',
    'zh-Hans': '连附件内容一起查找',
    vi: 'Tìm cả bên trong tệp đính kèm'
  },
  '기록에 붙인 문서와 그림 속 글자도 함께 찾습니다. {{quick_switcher}}나 {{global_search}}에 낱말을 적으면 기록 아래의 ‘첨부 파일’에 나옵니다. 파일을 고르면 맞은 쪽, 시트의 행, 슬라이드, 그림의 줄을 바로 보고, ‘기록으로 이동’으로 그 기록에 갑니다. 전체 검색의 `project:`, `tag:`, `after:` 같은 조건도 함께 씁니다.': {
    en: 'The text inside documents and images attached to notes is searched too. Type a word in {{quick_switcher}} or {{global_search}} and matches appear under “Attachments”, below the notes. Choose a file to see the matching page, sheet row, slide or line in the image, and use “Go to note” to open its note. Conditions such as `project:`, `tag:` and `after:` in full search apply as well.',
    ja: 'ノートに添付した文書と画像の中の文字も一緒に探します。{{quick_switcher}}か{{global_search}}に言葉を入力すると、ノートの下の「添付ファイル」に出ます。ファイルを選ぶと一致したページ、シートの行、スライド、画像の行をすぐに確認でき、「ノートに移動」でそのノートを開きます。全文検索の`project:`、`tag:`、`after:`などの条件も一緒に使えます。',
    'zh-Hans': '笔记所附文档和图片中的文字也会一起查找。在 {{quick_switcher}} 或 {{global_search}} 中输入词语，匹配项会出现在笔记下方的“附件”中。选择文件即可直接查看匹配的页、工作表的行、幻灯片或图片中的行，点“前往笔记”打开所在笔记。全文搜索的 `project:`、`tag:`、`after:` 等条件同样适用。',
    vi: 'Chữ bên trong tài liệu và ảnh đính kèm ghi chú cũng được tìm cùng. Gõ từ vào {{quick_switcher}} hoặc {{global_search}}, kết quả hiện ở mục “Tệp đính kèm” dưới các ghi chú. Chọn tệp để xem ngay trang, hàng trong trang tính, trang chiếu hoặc dòng trong ảnh khớp, và bấm “Đi tới ghi chú” để mở ghi chú đó. Các điều kiện `project:`, `tag:`, `after:` của tìm toàn bộ cũng dùng được.'
  },
  '읽는 파일': {
    en: 'Files that are read',
    ja: '読み取るファイル',
    'zh-Hans': '可读取的文件',
    vi: 'Những tệp được đọc'
  },
  'PDF, Word(docx, docm), Excel(xlsx, xlsm), PowerPoint(pptx, pptm), 글 파일(txt, md, csv, log), 그림(png, jpg, jpeg, webp, bmp)을 읽습니다. 예전 형식인 doc, xls, xlsb, ppt는 새 형식으로 저장하면 읽습니다. 암호가 걸린 파일, 글 복사를 막아 둔 PDF, 회사 보안 프로그램이 잠근 파일은 읽지 않고 보안을 피하지 않습니다. 50MB가 넘는 PDF처럼 너무 큰 파일은 읽지 않거나 앞부분만 읽습니다. 읽지 못한 파일은 설정의 ‘데이터’에 까닭과 함께 모입니다.': {
    en: 'PDF, Word (docx, docm), Excel (xlsx, xlsm), PowerPoint (pptx, pptm), text files (txt, md, csv, log) and images (png, jpg, jpeg, webp, bmp) are read. The older formats doc, xls, xlsb and ppt are read once saved in the new format. Password-protected files, PDFs that block copying and files locked by company security software are not read, and the protection is not bypassed. Very large files, such as a PDF over 50 MB, are skipped or read only in part. Files that could not be read are listed with the reason under “Data” in Settings.',
    ja: 'PDF、Word（docx、docm）、Excel（xlsx、xlsm）、PowerPoint（pptx、pptm）、テキストファイル（txt、md、csv、log）、画像（png、jpg、jpeg、webp、bmp）を読み取ります。古い形式のdoc、xls、xlsb、pptは新しい形式で保存すれば読み取ります。パスワードのかかったファイル、文字のコピーを禁止したPDF、会社のセキュリティソフトがロックしたファイルは読み取らず、保護を回避することもしません。50MBを超えるPDFのような大きすぎるファイルは読み取らないか、先頭だけを読み取ります。読み取れなかったファイルは、設定の「データ」に理由と一緒にまとまります。',
    'zh-Hans': '可读取 PDF、Word（docx、docm）、Excel（xlsx、xlsm）、PowerPoint（pptx、pptm）、文本文件（txt、md、csv、log）和图片（png、jpg、jpeg、webp、bmp）。旧格式 doc、xls、xlsb、ppt 另存为新格式后即可读取。带密码的文件、禁止复制文字的 PDF、被公司安全软件锁定的文件不会读取，也不会绕过保护。超过 50MB 的 PDF 等过大的文件会跳过或只读取开头部分。未能读取的文件连同原因列在设置的“数据”中。',
    vi: 'Đọc được PDF, Word (docx, docm), Excel (xlsx, xlsm), PowerPoint (pptx, pptm), tệp văn bản (txt, md, csv, log) và ảnh (png, jpg, jpeg, webp, bmp). Định dạng cũ doc, xls, xlsb, ppt sẽ đọc được khi lưu lại theo định dạng mới. Tệp có mật khẩu, PDF chặn sao chép chữ và tệp bị phần mềm bảo mật của công ty khóa thì không đọc, ứng dụng cũng không tìm cách vượt qua. Tệp quá lớn, như PDF trên 50 MB, sẽ bị bỏ qua hoặc chỉ đọc phần đầu. Các tệp không đọc được liệt kê kèm lý do trong mục “Dữ liệu” của Cài đặt.'
  },
  '그림에서 읽는 글자': {
    en: 'What is read from images',
    ja: '画像から読み取る文字',
    'zh-Hans': '从图片中读取的文字',
    vi: 'Chữ đọc được từ ảnh'
  },
  '그림에서는 한국어, 영어, 일본어, 중국어와 숫자를 읽습니다. 베트남어는 성조를 자주 틀려 찾아지지 않을 수 있습니다. 손글씨는 잘 읽지 못합니다. 작거나 흐리거나 기운 글자, `0`과 `O`처럼 닮은 글자는 틀릴 수 있습니다. 글자가 아주 많은 그림은 위쪽만 읽을 수 있고, 2,400만 화소가 넘는 그림은 읽지 않습니다.': {
    en: 'From images, Korean, English, Japanese, Chinese and numbers are read. Vietnamese tone marks are often wrong, so Vietnamese words may not be found. Handwriting is read poorly. Small, blurry or slanted text and look-alike characters such as `0` and `O` can be wrong. An image with a great deal of text may be read only in its upper part, and images over 24 megapixels are not read.',
    ja: '画像からは韓国語、英語、日本語、中国語、数字を読み取ります。ベトナム語は声調記号の間違いが多く、検索で見つからないことがあります。手書き文字はうまく読み取れません。小さい文字、ぼやけた文字、傾いた文字、`0`と`O`のように似た文字は間違えることがあります。文字がとても多い画像は上のほうだけを読み取る場合があり、2,400万画素を超える画像は読み取りません。',
    'zh-Hans': '图片中可读取韩语、英语、日语、中文和数字。越南语的声调经常读错，可能查不到。手写字识别效果差。较小、模糊或倾斜的文字，以及 `0` 和 `O` 这类相似字符可能读错。文字非常多的图片可能只读取上部，超过 2400 万像素的图片不读取。',
    vi: 'Từ ảnh, đọc được tiếng Hàn, tiếng Anh, tiếng Nhật, tiếng Trung và chữ số. Dấu thanh tiếng Việt thường bị sai nên có thể không tìm thấy. Chữ viết tay đọc kém. Chữ nhỏ, mờ, nghiêng và các ký tự giống nhau như `0` và `O` có thể bị sai. Ảnh có rất nhiều chữ có thể chỉ đọc được phần trên, và ảnh trên 24 triệu điểm ảnh thì không đọc.'
  },
  '스캔한 문서와 문서 속 그림': {
    en: 'Scanned documents and pictures inside documents',
    ja: 'スキャンした文書と文書内の画像',
    'zh-Hans': '扫描文档和文档内的图片',
    vi: 'Tài liệu quét và ảnh trong tài liệu'
  },
  '스캔한 PDF처럼 글자 정보가 없는 문서는 아직 읽지 않고, Word나 PowerPoint 안에 넣은 그림 속 글자도 읽지 않습니다. 필요한 화면은 캡처해 그림으로 붙이면 읽습니다.': {
    en: 'Documents with no text data, such as scanned PDFs, are not read yet, and neither is text in pictures placed inside Word or PowerPoint files. Capture the part you need and attach it as an image to have it read.',
    ja: 'スキャンしたPDFのように文字情報のない文書はまだ読み取りません。WordやPowerPointに挿入した画像内の文字も読み取りません。必要な部分はキャプチャして画像として添付すると読み取ります。',
    'zh-Hans': '扫描版 PDF 这类没有文字信息的文档暂不读取，Word 或 PowerPoint 里插入图片中的文字也不读取。把需要的部分截图作为图片附上即可读取。',
    vi: 'Tài liệu không có dữ liệu chữ, như PDF quét, hiện chưa đọc được; chữ trong ảnh chèn vào Word hoặc PowerPoint cũng không đọc. Chụp màn hình phần cần thiết và đính kèm dưới dạng ảnh thì sẽ đọc được.'
  },
  '언제 읽나': {
    en: 'When files are read',
    ja: '読み取るタイミング',
    'zh-Hans': '何时读取',
    vi: 'Khi nào đọc'
  },
  '문서는 앱을 켜 둔 동안 뒤에서 읽습니다. 배터리로 쓰면 천천히 읽고, 캡처나 동영상 편집 같은 도구 창이 떠 있으면 쉽니다. 그림은 컴퓨터를 1분 넘게 쓰지 않은 동안에 읽고, 배터리로 쓰는 동안과 메모리가 모자랄 때는 읽지 않습니다. 바로 읽으려면 설정의 ‘데이터’에서 ‘지금 읽기’를 누릅니다.': {
    en: 'Documents are read in the background while the app is open. On battery they are read slowly, and reading pauses while a tool window such as capture or the video editor is open. Images are read while the computer has been idle for more than a minute, and not while on battery or short of memory. To read right away, press “Read now” under “Data” in Settings.',
    ja: '文書はアプリを起動している間に裏で読み取ります。バッテリー駆動中はゆっくり読み取り、キャプチャや動画編集などのツールウィンドウが開いている間は休みます。画像はパソコンを1分以上使っていない間に読み取り、バッテリー駆動中とメモリが足りないときは読み取りません。すぐに読み取るには、設定の「データ」で「今すぐ読み取る」を押します。',
    'zh-Hans': '文档在应用运行期间于后台读取。使用电池时放慢读取，截图或视频编辑等工具窗口打开时暂停。图片在电脑超过 1 分钟无人操作时读取，使用电池或内存不足时不读取。想立即读取，可在设置的“数据”中点“立即读取”。',
    vi: 'Tài liệu được đọc ngầm khi ứng dụng đang mở. Khi dùng pin thì đọc chậm lại, và tạm dừng khi cửa sổ công cụ như chụp màn hình hay dựng video đang mở. Ảnh được đọc khi máy không được dùng quá 1 phút, không đọc khi dùng pin hoặc thiếu bộ nhớ. Muốn đọc ngay, bấm “Đọc ngay” trong mục “Dữ liệu” của Cài đặt.'
  },
  '켜고 끄기': {
    en: 'Turning it on and off',
    ja: 'オンとオフ',
    'zh-Hans': '开启与关闭',
    vi: 'Bật và tắt'
  },
  '처음에는 ‘문서와 그림’입니다. 설정의 ‘데이터’에 있는 ‘첨부 파일 속 글자 찾기’에서 ‘문서만’이나 ‘끄기’로 바꿉니다. ‘문서만’은 그림을 결과에서 뺍니다. ‘끄기’를 고르면 뽑은 글을 지웁니다. 첨부 파일은 그대로이고 다시 켜면 새로 읽습니다. 이 설정은 컴퓨터마다 따로 둡니다.': {
    en: 'It starts set to “Documents and images”. Under “Data” in Settings, change “Search inside attachments” to “Documents only” or “Off”. “Documents only” leaves images out of the results. “Off” deletes the text that was read; your attachments stay, and turning it on reads them again. This setting is kept separately on each computer.',
    ja: '最初は「文書と画像」です。設定の「データ」にある「添付ファイル内の文字を検索」で、「文書だけ」か「オフ」に変えます。「文書だけ」にすると画像は結果に出ません。「オフ」を選ぶと読み取った文字を削除します。添付ファイルはそのまま残り、もう一度オンにすると読み直します。この設定はパソコンごとに別です。',
    'zh-Hans': '初始为“文档和图片”。在设置“数据”的“搜索附件中的文字”里可改为“仅文档”或“关闭”。“仅文档”会把图片排除在结果之外。选择“关闭”会删除已读取的文字；附件保持不变，重新开启后会再次读取。该设置在每台电脑上单独保存。',
    vi: 'Ban đầu là “Tài liệu và ảnh”. Trong mục “Dữ liệu” của Cài đặt, đổi “Tìm chữ trong tệp đính kèm” sang “Chỉ tài liệu” hoặc “Tắt”. “Chỉ tài liệu” loại ảnh khỏi kết quả. “Tắt” sẽ xóa chữ đã đọc; tệp đính kèm vẫn còn và khi bật lại sẽ đọc lại. Thiết lập này lưu riêng trên từng máy.'
  },
  '뽑은 글이 있는 곳': {
    en: 'Where the extracted text is kept',
    ja: '読み取った文字の保存場所',
    'zh-Hans': '提取文字的存放位置',
    vi: 'Nơi lưu chữ đã đọc'
  },
  '뽑은 글은 이 컴퓨터의 `%APPDATA%\\SNotion\\SearchText`에만 둡니다. 데이터 폴더를 옮겼어도 이 자리이고, 백업과 두 컴퓨터 맞추기에 넣지 않습니다. 암호화하지 않으므로 앱의 화면 잠금으로는 지켜지지 않습니다.': {
    en: 'The extracted text is kept only on this computer, in `%APPDATA%\\SNotion\\SearchText`. It stays there even if you moved the data folder, and it is not included in backups or in sync. It is not encrypted, so the app’s screen lock does not protect it.',
    ja: '読み取った文字は、このパソコンの`%APPDATA%\\SNotion\\SearchText`だけに置きます。データフォルダーを移してもこの場所のままで、バックアップと2台のパソコンの同期には含めません。暗号化しないため、アプリの画面ロックでは守られません。',
    'zh-Hans': '提取的文字只保存在本机的 `%APPDATA%\\SNotion\\SearchText`。即使移动了数据文件夹，位置也不变，且不会纳入备份和两台电脑的同步。它未经加密，应用的屏幕锁定无法保护它。',
    vi: 'Chữ đã đọc chỉ nằm trên máy này, tại `%APPDATA%\\SNotion\\SearchText`. Dù bạn đã chuyển thư mục dữ liệu thì vị trí này không đổi, và không được đưa vào sao lưu hay đồng bộ hai máy. Chữ này không được mã hóa nên khóa màn hình của ứng dụng không bảo vệ được.'
  },
  '뽑은 글은 이 컴퓨터의 `~/Library/Application Support/SNotion/SearchText`에만 둡니다. 데이터 폴더를 옮겼어도 이 자리이고, 백업과 두 컴퓨터 맞추기에 넣지 않습니다. 암호화하지 않으므로 앱의 화면 잠금으로는 지켜지지 않습니다.': {
    en: 'The extracted text is kept only on this computer, in `~/Library/Application Support/SNotion/SearchText`. It stays there even if you moved the data folder, and it is not included in backups or in sync. It is not encrypted, so the app’s screen lock does not protect it.',
    ja: '読み取った文字は、このパソコンの`~/Library/Application Support/SNotion/SearchText`だけに置きます。データフォルダーを移してもこの場所のままで、バックアップと2台のパソコンの同期には含めません。暗号化しないため、アプリの画面ロックでは守られません。',
    'zh-Hans': '提取的文字只保存在本机的 `~/Library/Application Support/SNotion/SearchText`。即使移动了数据文件夹，位置也不变，且不会纳入备份和两台电脑的同步。它未经加密，应用的屏幕锁定无法保护它。',
    vi: 'Chữ đã đọc chỉ nằm trên máy này, tại `~/Library/Application Support/SNotion/SearchText`. Dù bạn đã chuyển thư mục dữ liệu thì vị trí này không đổi, và không được đưa vào sao lưu hay đồng bộ hai máy. Chữ này không được mã hóa nên khóa màn hình của ứng dụng không bảo vệ được.'
  },
  '예전 버전으로 돌아가기 전에': {
    en: 'Before going back to an earlier version',
    ja: '以前のバージョンに戻す前に',
    'zh-Hans': '退回旧版本之前',
    vi: 'Trước khi quay về phiên bản cũ'
  },
  '5.23.0까지의 버전은 뽑은 글을 모릅니다. 돌아가기 전에 설정에서 ‘끄기’를 골라 뽑은 글을 지우세요. 지우지 않으면 `SearchText` 폴더가 남고, 그동안 지운 첨부의 글도 새 버전을 다시 켤 때까지 남습니다.': {
    en: 'Versions up to 5.23.0 know nothing about the extracted text. Before going back, choose “Off” in Settings to delete it. Otherwise the `SearchText` folder remains, including text from attachments you delete in the meantime, until you run a newer version again.',
    ja: '5.23.0までのバージョンは読み取った文字を扱いません。戻す前に設定で「オフ」を選んで削除してください。削除しないと`SearchText`フォルダーが残り、その間に削除した添付ファイルの文字も、新しいバージョンをもう一度起動するまで残ります。',
    'zh-Hans': '5.23.0 及更早版本不识别提取的文字。退回之前请在设置中选择“关闭”将其删除。否则 `SearchText` 文件夹会保留下来，期间删除的附件文字也会一直留到再次运行新版本为止。',
    vi: 'Các phiên bản đến 5.23.0 không biết đến chữ đã đọc. Trước khi quay về, hãy chọn “Tắt” trong Cài đặt để xóa. Nếu không, thư mục `SearchText` vẫn còn, kể cả chữ của tệp đính kèm bạn xóa trong thời gian đó, cho đến khi chạy lại phiên bản mới.'
  },
  'Word 양식과 Excel': {
    en: 'Word forms and Excel',
    ja: 'Wordの様式とExcel',
    'zh-Hans': 'Word 范本与 Excel',
    vi: 'Biểu mẫu Word và Excel'
  },
  'Excel 파일로 저장': {
    en: 'Save as an Excel file',
    ja: 'Excelファイルに保存',
    'zh-Hans': '保存为 Excel 文件',
    vi: 'Lưu thành tệp Excel'
  },
  '표 보기 탭의 메뉴에서 ‘Excel로 내보내기’, 보고서의 ‘다른 형식으로 저장하거나 복사’와 분기·반기·연간 정리의 ‘Excel로 저장’, 본문 표의 메뉴에서 .xlsx 파일을 만듭니다. 날짜와 숫자는 Excel에서도 날짜와 숫자입니다.': {
    en: 'Make an .xlsx file with ‘Export as Excel’ in the menu of a table view tab, ‘Save as Excel’ under a report’s other save and copy options or in quarterly, half-year and yearly summaries, or the menu of a table in a note. Dates and numbers stay dates and numbers in Excel.',
    ja: '表ビューのタブのメニューの「Excelにエクスポート」、レポートの別の形式で保存またはコピーと四半期・半期・年間まとめの「Excelとして保存」、本文の表のメニューから.xlsxファイルを作ります。日付と数値はExcelでも日付と数値です。',
    'zh-Hans': '在表格视图标签的菜单选“导出为 Excel”，在报告的其他保存与复制选项或季度、半年、年度汇总选“保存为 Excel”，或用正文表格的菜单生成 .xlsx 文件。日期和数字在 Excel 中仍是日期和数字。',
    vi: 'Tạo tệp .xlsx bằng ‘Xuất thành Excel’ trong menu của thẻ dạng bảng, ‘Lưu thành Excel’ trong các cách lưu và sao chép khác của báo cáo hoặc trong tổng kết quý, nửa năm, cả năm, hoặc menu của bảng trong ghi chú. Ngày và số vẫn là ngày và số trong Excel.'
  },
  '보고서의 ‘다른 형식으로 저장하거나 복사’나 기록의 메뉴에서 ‘회사 양식에 채우기…’를 고르고 .docx 양식을 고릅니다. 빈칸마다 넣을 글을 확인하고 ‘Word로 저장…’을 누릅니다. 원본 양식은 바꾸지 않고, 칸에 정한 것은 양식마다 기억합니다.': {
    en: 'Choose ‘Fill in a company form…’ under a report’s other save and copy options or in the menu of a note, then pick a .docx form. Check the text for each blank and press ‘Save as Word…’. The form is not changed, and your choices are remembered for each form.',
    ja: 'レポートの別の形式で保存またはコピーか、ノートのメニューで「会社の様式に記入…」を選び、.docxの様式を選びます。空欄ごとの文を確認して「Wordとして保存…」を押します。元の様式は変わらず、欄の指定は様式ごとに覚えます。',
    'zh-Hans': '在报告的其他保存与复制选项或笔记的菜单中选“填写公司范本…”，再选 .docx 范本。确认每个空白处的文字后按“保存为 Word…”。原范本不会改动，各范本的设置会分别记住。',
    vi: 'Chọn ‘Điền vào biểu mẫu công ty…’ trong các cách lưu và sao chép khác của báo cáo hoặc trong menu của ghi chú, rồi chọn biểu mẫu .docx. Xem lại chữ cho từng chỗ trống và bấm ‘Lưu thành Word…’. Biểu mẫu gốc không đổi, lựa chọn được nhớ riêng cho từng biểu mẫu.'
  },
  '양식에 빈칸 적기': {
    en: 'Writing blanks in a form',
    ja: '様式に空欄を書く',
    'zh-Hans': '在范本中写空白处',
    vi: 'Ghi chỗ trống trong biểu mẫu'
  },
  'Word에서 채울 자리에 이름을 중괄호 두 개로 감싸 적고 저장합니다. 화면의 이름 목록에서 이름을 누르면 복사됩니다. 속성 이름과 본문의 머리글도 이름으로 쓸 수 있습니다.': {
    en: 'In Word, write a name inside two curly braces where the form should be filled, then save. Press a name in the list on screen to copy it. Property names and headings in a note also work as names.',
    ja: 'Wordで記入する場所に名前を二重の波かっこで囲んで書き、保存します。画面の名前一覧を押すとコピーできます。プロパティ名と本文の見出しも名前として使えます。',
    'zh-Hans': '在 Word 中需要填写的位置用两层花括号括起名称并保存。在界面的名称列表中点名称即可复制。属性名和正文标题也可以作名称。',
    vi: 'Trong Word, ghi tên giữa hai cặp ngoặc nhọn ở chỗ cần điền rồi lưu. Bấm một tên trong danh sách trên màn hình để sao chép. Tên thuộc tính và tiêu đề trong ghi chú cũng dùng làm tên được.'
  },
  '`제목`, `날짜`, `날짜_한글`, `요일`, `연도`, `월`, `일`, `시간`, `시작`, `끝`, `기간`, `프로젝트`, `태그`, `상태`, `작성자`, `오늘`, `주차`, `월주차`, `이번주`, `본문`. 다른 언어의 이름도 알아듣습니다.': {
    en: '`Title`, `Date`, `Long_date`, `Weekday`, `Year`, `Month`, `Day`, `Time`, `Start`, `End`, `Period`, `Project`, `Tags`, `Status`, `Author`, `Today`, `Week`, `Month_week`, `This_week`, `Body`. Names in the other languages of the app work too.',
    ja: '`タイトル`、`日付`、`日付_長`、`曜日`、`年`、`月`、`日`、`時刻`、`開始`、`終了`、`期間`、`プロジェクト`、`タグ`、`状態`、`作成者`、`今日`、`週`、`月の週`、`今週`、`本文`。他の言語の名前も使えます。',
    'zh-Hans': '`标题`、`日期`、`长日期`、`星期`、`年份`、`月份`、`日`、`时间`、`开始`、`结束`、`期间`、`项目`、`标签`、`状态`、`作者`、`今天`、`周次`、`月周次`、`本周`、`正文`。应用其他语言的名称也能识别。',
    vi: '`Tiêu đề`, `Ngày`, `Ngày_đầy_đủ`, `Thứ`, `Năm`, `Tháng`, `Ngày_trong_tháng`, `Thời gian`, `Bắt đầu`, `Kết thúc`, `Kỳ`, `Dự án`, `Thẻ`, `Trạng thái`, `Người viết`, `Hôm nay`, `Tuần`, `Tuần_trong_tháng`, `Tuần này`, `Nội dung`. Tên bằng các ngôn ngữ khác của ứng dụng cũng được.'
  },
  '할 일만큼 표의 줄 늘리기': {
    en: 'Grow a table with your tasks',
    ja: 'タスクの数だけ表の行を増やす',
    'zh-Hans': '按任务数增加表格行',
    vi: 'Thêm hàng theo số việc'
  },
  'Word 표의 한 줄에 `할 일.번호`, `할 일.내용`, `할 일.담당`, `할 일.기한`처럼 ‘머리글.칸 이름’을 중괄호 두 개로 감싸 나란히 적으면, 그 머리글 아래의 할 일 수만큼 줄이 늘어납니다.': {
    en: 'In one row of a Word table, write ‘heading.field’ inside two curly braces, such as `To do.No`, `To do.Text`, `To do.Assignee` and `To do.Due`. The row is repeated for each task under that heading.',
    ja: 'Wordの表の1行に `やること.番号`、`やること.内容`、`やること.担当者`、`やること.期限` のように「見出し.欄の名前」を二重の波かっこで並べて書くと、その見出しのタスクの数だけ行が増えます。',
    'zh-Hans': '在 Word 表格的一行里，用两层花括号并排写“标题.栏名”，如 `待办.编号`、`待办.内容`、`待办.负责人`、`待办.截止日期`，该标题下有几项任务就增加几行。',
    vi: 'Trong một hàng của bảng Word, ghi ‘tiêu đề.tên ô’ giữa hai cặp ngoặc nhọn, ví dụ `Việc cần làm.Số thứ tự`, `Việc cần làm.Nội dung`, `Việc cần làm.Phụ trách`, `Việc cần làm.Hạn`. Hàng được lặp lại cho mỗi việc dưới tiêu đề đó.'
  },
  '본보기 양식': {
    en: 'Sample forms',
    ja: '見本の様式',
    'zh-Hans': '示例范本',
    vi: 'Biểu mẫu ví dụ'
  },
  '‘본보기로 먼저 해 보기’는 회의록이나 주간 보고 본보기를 저장하고 바로 채워 봅니다. Word에서 열어 우리 회사 양식처럼 고쳐 쓰세요.': {
    en: '‘Try a sample first’ saves a sample meeting record or weekly report and fills it right away. Open it in Word and change it into your company’s form.',
    ja: '「見本で試す」は議事録か週報の見本を保存してすぐ記入します。Wordで開いて自社の様式に直して使ってください。',
    'zh-Hans': '“先用示例试试”会保存会议记录或周报的示例并立即填写。可在 Word 中打开，改成公司的范本。',
    vi: '‘Thử với ví dụ trước’ lưu một biểu mẫu biên bản họp hoặc báo cáo tuần rồi điền ngay. Mở trong Word và sửa thành biểu mẫu của công ty bạn.'
  },
  '쓰지 않는 양식': {
    en: 'Forms that are not used',
    ja: '使わない様式',
    'zh-Hans': '不使用的范本',
    vi: 'Biểu mẫu không dùng'
  },
  '.doc, 암호가 걸린 파일, 매크로나 전자 서명이 든 양식, 20MB나 빈칸 2,000개가 넘는 양식은 쓰지 않습니다. 회사 문서 보안 프로그램이 잠근 파일은 읽지 않고 보안을 피하지 않습니다.': {
    en: '.doc files, password-protected files, forms with macros or a digital signature, and forms over 20MB or 2,000 blanks are not used. Files locked by your company’s document security are not read, and the security is not bypassed.',
    ja: '.doc、パスワードのかかったファイル、マクロや電子署名が入った様式、20MBまたは空欄2,000か所を超える様式は使いません。会社の文書セキュリティがロックしたファイルは読まず、セキュリティを回避しません。',
    'zh-Hans': '.doc、带密码的文件、含宏或数字签名的范本，以及超过 20MB 或 2,000 处空白的范本不会使用。被公司文档安全软件锁住的文件不读取，也不绕过安全措施。',
    vi: 'Không dùng tệp .doc, tệp có mật khẩu, biểu mẫu có macro hoặc chữ ký số, biểu mẫu quá 20MB hoặc quá 2.000 chỗ trống. Tệp bị phần mềm bảo mật tài liệu của công ty khóa sẽ không được đọc và không vượt qua bảo mật.'
  },
  'Excel(xlsx, xlsm)이나 CSV, TSV 파일 하나를 창에 놓거나 {{import_md}}로 고릅니다. 시트, 열 이름 줄, 열마다 넣을 곳을 확인하고 ‘기록 N개 만들기’를 누릅니다. 새 프로젝트를 만들거나 있는 프로젝트에 넣습니다. 한 번에 2,000줄, 100열까지입니다.': {
    en: 'Drop one Excel (xlsx, xlsm), CSV or TSV file on the window, or pick it with {{import_md}}. Check the sheet, the header row and where each column goes, then make the notes. They go to a new or existing project. Up to 2,000 rows and 100 columns at a time.',
    ja: 'Excel（xlsx、xlsm）かCSV、TSVのファイル1つをウィンドウにドロップするか{{import_md}}で選びます。シート、列名の行、各列の入れ先を確認してノートを作ります。新しいプロジェクトか既存のプロジェクトに入ります。一度に2,000行、100列までです。',
    'zh-Hans': '把一个 Excel（xlsx、xlsm）、CSV 或 TSV 文件拖到窗口上，或用 {{import_md}} 选择。确认工作表、列名行和各列的去处后创建笔记，放入新项目或现有项目。一次最多 2,000 行、100 列。',
    vi: 'Thả một tệp Excel (xlsx, xlsm), CSV hoặc TSV vào cửa sổ, hoặc chọn bằng {{import_md}}. Xem trang tính, hàng tên cột và nơi đặt từng cột rồi tạo ghi chú, vào dự án mới hoặc dự án có sẵn. Mỗi lần tối đa 2.000 hàng, 100 cột.'
  },
  '표 하나로 넣기': {
    en: 'As one table',
    ja: '表1つとして入れる',
    'zh-Hans': '作为一个表格导入',
    vi: 'Đưa vào thành một bảng'
  },
  '‘넣는 방법’에서 ‘표 하나로’를 고르면 기록 하나에 표를 넣습니다. 1,000줄을 넘으면 앞의 1,000줄만 넣고 원본 파일을 첨부합니다.': {
    en: 'Choose ‘One table’ to put the whole table into a single note. Above 1,000 rows, only the first 1,000 go in and the original file is attached.',
    ja: '「表1つとして」を選ぶとノート1件に表を入れます。1,000行を超えると先頭の1,000行だけを入れ、元のファイルを添付します。',
    'zh-Hans': '选“作为一个表格”会把表格放进一条笔记。超过 1,000 行时只放前 1,000 行，并附上原文件。',
    vi: 'Chọn ‘Một bảng’ để đưa cả bảng vào một ghi chú. Trên 1.000 hàng thì chỉ đưa 1.000 hàng đầu và đính kèm tệp gốc.'
  },
  '만든 뒤의 ‘되돌리기’나 가져오기 창의 ‘마지막으로 가져온 표’에서 되돌립니다. 만든 기록은 휴지통으로 가고, 새로 만든 프로젝트와 속성은 지웁니다. 그 뒤에 고친 것은 남깁니다. 앱을 끈 뒤에는 되돌릴 수 없으니 기록을 골라 휴지통으로 옮기세요.': {
    en: 'Use ‘Undo’ right after making the notes, or next to the last imported table in the import window. The new notes go to the trash and the new project and properties are removed. What you edited since is kept. After you quit the app, undo is gone, so select the notes and move them to the trash.',
    ja: '作成直後の「元に戻す」か、取り込みウィンドウの前回取り込んだ表のところで元に戻します。作ったノートはごみ箱に移り、新しいプロジェクトとプロパティは削除します。後で編集したものは残します。アプリを終了すると元に戻せないので、ノートを選んでごみ箱に移してください。',
    'zh-Hans': '创建后按“撤销”，或在导入窗口里上次导入的表格处撤销。新建的笔记移到废纸篓，新建的项目和属性会删除，之后修改过的内容会保留。退出应用后无法撤销，请选中笔记移到废纸篓。',
    vi: 'Bấm ‘Hoàn tác’ ngay sau khi tạo, hoặc ở mục bảng nhập lần cuối trong cửa sổ nhập. Ghi chú mới vào thùng rác, dự án và thuộc tính mới bị xóa. Những gì bạn sửa sau đó được giữ lại. Sau khi thoát ứng dụng thì không hoàn tác được, hãy chọn ghi chú rồi chuyển vào thùng rác.'
  }
} as const satisfies TextTable
