import type { TextTable } from '.'

export default {
  '하루 써 보기 1: 적기': { en: 'Try it for a day 1: Write', ja: '1日使ってみる 1: 書く', 'zh-Hans': '试用一天 1：记录', vi: 'Dùng thử một ngày 1: Viết' },
  '아침에 {{today}}를 눌러 오늘 일지를 엽니다. 하는 일을 그때그때 적습니다.': {
    en: 'In the morning, press {{today}} to open today’s journal. Write down what you do as you go.',
    ja: '朝、{{today}}を押して今日の日誌を開きます。やったことをその都度書きます。',
    'zh-Hans': '早上按 {{today}} 打开今日日志，随时写下正在做的事。',
    vi: 'Buổi sáng, nhấn {{today}} để mở nhật ký hôm nay. Làm gì thì ghi lại ngay.'
  },
  '하루 써 보기 2: 할 일': { en: 'Try it for a day 2: Tasks', ja: '1日使ってみる 2: タスク', 'zh-Hans': '试用一天 2：待办', vi: 'Dùng thử một ngày 2: Việc cần làm' },
  '일지에 `[] 내일 14시 업체 전화`라고 적고 끝에서 ` >`와 [[Enter]]를 차례로 누릅니다. 할 일 화면, 달력, 계획표에 저절로 모입니다.': {
    en: 'Write `[] Tomorrow 2pm call the supplier` in the journal, then type ` >` at the end and press [[Enter]]. It appears on the Tasks page, the calendar and the schedule by itself.',
    ja: '日誌に`[] 明日14時 取引先に電話`と書き、最後に` >`と[[Enter]]を順に押します。タスク画面、カレンダー、予定表に自動で集まります。',
    'zh-Hans': '在日志中写下`[] 明天14点 给供应商打电话`，然后在末尾依次输入` >`和 [[Enter]]。它会自动汇总到待办页面、日历和日程表。',
    vi: 'Viết `[] Ngày mai 14h gọi nhà cung cấp` trong nhật ký, rồi gõ ` >` ở cuối và nhấn [[Enter]]. Việc đó tự có trong trang Việc cần làm, lịch và lịch trình.'
  },
  '하루 써 보기 3: 회의': { en: 'Try it for a day 3: Meetings', ja: '1日使ってみる 3: 会議', 'zh-Hans': '试用一天 3：会议', vi: 'Dùng thử một ngày 3: Cuộc họp' },
  '회의가 시작되면 ‘새 회의’를 고르고 제목을 적습니다. ‘결정 사항’과 ‘할 일’에 적은 것도 화면마다 모입니다.': {
    en: 'When a meeting starts, choose “New meeting” and type a title. What you write under “Decisions” and “Tasks” is also collected on the matching pages.',
    ja: '会議が始まったら「新しい会議」を選び、タイトルを書きます。「決定事項」と「タスク」に書いたことも、それぞれの画面に集まります。',
    'zh-Hans': '会议开始时选择“新建会议”并填写标题。写在“决定事项”和“待办”下的内容也会汇总到相应页面。',
    vi: 'Khi cuộc họp bắt đầu, chọn “Cuộc họp mới” rồi nhập tiêu đề. Những gì viết dưới “Quyết định” và “Việc cần làm” cũng được gom vào từng trang tương ứng.'
  },
  '하루 써 보기 4: 보고서': { en: 'Try it for a day 4: Report', ja: '1日使ってみる 4: レポート', 'zh-Hans': '试用一天 4：报告', vi: 'Dùng thử một ngày 4: Báo cáo' },
  '한 주가 끝나면 사이드바의 ‘보고서’를 엽니다. 끝낸 일과 정한 것으로 만든 초안이 있습니다. 그대로 복사하거나, 기록으로 남겨 고친 뒤 복사합니다.': {
    en: 'At the end of the week, open “Report” in the sidebar. A draft made from your finished tasks and decisions is ready. Copy it as it is, or save it as a note, edit it, and then copy it.',
    ja: '1週間が終わったら、サイドバーの「レポート」を開きます。完了したタスクと決定事項から作った下書きがあります。そのままコピーするか、ノートとして残して直してからコピーします。',
    'zh-Hans': '一周结束时，打开侧边栏的“报告”。那里有根据已完成的待办和决定事项生成的草稿。可以直接复制，也可以存为笔记，修改后再复制。',
    vi: 'Cuối tuần, mở “Báo cáo” ở thanh bên. Bản nháp tạo từ việc đã xong và các quyết định đã sẵn sàng. Sao chép luôn, hoặc lưu thành ghi chú, sửa rồi sao chép.'
  },
  '{{new_entry}}를 누르면 새 기록이 열립니다. 입력한 내용은 자동으로 저장됩니다.': {
    en: 'Press {{new_entry}} to open a new note. What you type is saved automatically.',
    ja: '{{new_entry}}を押すと新しいノートが開きます。入力した内容は自動で保存されます。',
    'zh-Hans': '按 {{new_entry}} 打开新笔记。输入的内容会自动保存。',
    vi: 'Nhấn {{new_entry}} để mở ghi chú mới. Nội dung nhập vào được lưu tự động.'
  },
  '사이드바 맨 위의 ‘오늘’에서 하루를 시작합니다. 위쪽의 날짜를 누르면 그날의 일지와 할 일을 봅니다. ‘일지’는 오늘 일지를 바로 쓰는 배치이고, ‘계획표’는 할 일을 시간표에 놓는 배치입니다. 오른쪽 위나 설정의 ‘일반’에서 바꿉니다.': {
    en: 'Start your day in “Today” at the top of the sidebar. Click the date at the top to see that day’s journal and tasks. “Journal” is a layout for writing in today’s journal right away, and “Schedule” is a layout for placing tasks on a timetable. Switch at the top right or under “General” in Settings.',
    ja: 'サイドバーの一番上の「今日」で1日を始めます。上の日付をクリックすると、その日の日誌とタスクが見られます。「日誌」は今日の日誌をすぐ書く配置、「予定表」はタスクをタイムテーブルに置く配置です。右上か、設定の「一般」で切り替えます。',
    'zh-Hans': '从侧边栏最上方的“今天”开始一天。点按上方的日期可查看当天的日志和待办。“日志”布局便于直接写今日日志，“日程表”布局用于把待办放到时间表上。可在右上角或设置的“常规”中切换。',
    vi: 'Bắt đầu ngày ở “Hôm nay” trên cùng thanh bên. Nhấn vào ngày ở phía trên để xem nhật ký và việc cần làm của ngày đó. “Nhật ký” là bố cục để viết ngay nhật ký hôm nay, “Lịch trình” là bố cục để xếp việc vào thời gian biểu. Đổi ở góc trên bên phải hoặc trong mục “Chung” của Cài đặt.'
  },
  '하루의 진행': { en: 'Progress of the day', ja: '1日の進み具合', 'zh-Hans': '一天的进度', vi: 'Tiến độ trong ngày' },
  '날짜 옆의 고리는 그날 할 일을 얼마나 끝냈는지 보여 줍니다. 남에게 맡긴 일은 세지 않습니다. 시간을 정한 회의와 알림은 ‘오늘 일정’에 시간순으로 보이고, 끝낸 할 일은 목록 아래의 ‘끝낸 일’로 내려갑니다. 거기서 다시 누르면 되돌립니다.': {
    en: 'The ring next to the date shows how much of that day’s tasks are done. Tasks assigned to others aren’t counted. Meetings and reminders with a time appear in order under “Today’s schedule”, and finished tasks move down to “Finished tasks” below the list. Click them there to undo.',
    ja: '日付の横の輪は、その日のタスクをどれだけ終えたかを示します。ほかの人に任せたタスクは数えません。時刻を決めた会議とリマインダーは「今日の予定」に時刻順で表示され、終えたタスクは一覧の下の「完了したタスク」に移ります。そこでもう一度クリックすると元に戻ります。',
    'zh-Hans': '日期旁的圆环显示当天待办完成了多少，交给他人的待办不计入。设定了时间的会议和提醒会按时间顺序显示在“今日日程”中，完成的待办会移到列表下方的“已完成的待办”。在那里再点按一次即可恢复。',
    vi: 'Vòng tròn cạnh ngày cho biết đã làm xong bao nhiêu việc của ngày đó. Việc giao cho người khác không được tính. Cuộc họp và lời nhắc có giờ hiện theo thứ tự trong “Lịch hôm nay”, việc đã xong chuyển xuống “Việc đã xong” dưới danh sách. Nhấn lại ở đó để hoàn tác.'
  },
  '오늘 화면의 도구': { en: 'Tools on the Today page', ja: '今日の画面のツール', 'zh-Hans': '今日页面的工具', vi: 'Công cụ trên trang Hôm nay' },
  '날짜 아래의 띠에서 화면 캡처, 그림 편집, 화면 녹화, 동영상 편집을 켭니다. 오른쪽의 ‘이어서 고치기’는 방금 만든 것을 다시 엽니다. 다른 화면에서는 사이드바의 ‘도구’ 옆에 있는 화살표로 켭니다. 띠를 쓰지 않으면 띠의 ‘더 보기’에서 숨기고, 설정의 ‘도구’에서 다시 켭니다.': {
    en: 'Start screen capture, the image editor, screen recording and the video editor from the strip below the date. “Continue editing” on the right reopens what you just made. On other pages, use the arrow next to “Tools” in the sidebar. If you don’t use the strip, hide it from “More tool options” on the strip and turn it back on under “Tools” in Settings.',
    ja: '日付の下の帯から、画面キャプチャ、画像編集、画面録画、動画編集を起動します。右の「続きから編集」は直前に作ったものを開き直します。ほかの画面では、サイドバーの「ツール」の横の矢印から起動します。帯を使わないときは帯の「その他」で隠し、設定の「ツール」で再び表示します。',
    'zh-Hans': '在日期下方的工具条中可启动截图、图片编辑、录屏和视频编辑。右侧的“继续编辑”会重新打开刚才的作品。在其他页面，可通过侧边栏“工具”旁的箭头启动。不用工具条时，可在其“更多”中隐藏，并在设置的“工具”中重新开启。',
    vi: 'Mở chụp màn hình, sửa ảnh, quay màn hình và dựng video từ dải bên dưới ngày. “Sửa tiếp” ở bên phải mở lại thứ vừa làm. Ở các trang khác, dùng mũi tên cạnh “Công cụ” trên thanh bên. Nếu không dùng dải này, ẩn nó trong “Tùy chọn khác của công cụ” trên dải và bật lại trong mục “Công cụ” của Cài đặt.'
  },
  '{{today}}를 누르면 오늘 화면을 열고 일지에 바로 씁니다. 일지가 없으면 새로 만듭니다. 넓게 쓰려면 ‘크게 열기’를 누르세요.': {
    en: 'Press {{today}} to open the Today page and write in the journal right away. If there’s no journal yet, one is created. For more room, click “Open larger”.',
    ja: '{{today}}を押すと今日の画面が開き、すぐに日誌を書けます。日誌がなければ新しく作ります。広く使うには「大きく開く」をクリックしてください。',
    'zh-Hans': '按 {{today}} 打开今日页面并直接写日志。没有日志时会新建。想要更大的空间，请点按“放大打开”。',
    vi: 'Nhấn {{today}} để mở trang Hôm nay và viết ngay vào nhật ký. Nếu chưa có nhật ký thì tạo mới. Muốn rộng hơn, hãy nhấn “Mở lớn hơn”.'
  },
  '바로 할 일 추가': { en: 'Add tasks quickly', ja: 'タスクをすぐに追加', 'zh-Hans': '快速添加待办', vi: 'Thêm việc nhanh' },
  '오늘 화면이나 할 일 화면의 ‘할 일 추가’에 `금요일까지 견적서`나 `내일 14시 업체 전화`처럼 적고 [[Enter]]를 누르면 날짜와 시간을 알아듣고 오늘 일지에 넣습니다. 날짜를 적지 않으면 오늘 할 일이 됩니다.': {
    en: 'Type something like `Quote by Friday` or `Tomorrow 2pm call the supplier` in “Add task” on the Today or Tasks page and press [[Enter]]. The date and time are recognized and the task goes into today’s journal. Without a date, it becomes a task for today. Dates in words are understood in the language of the app, and in Korean.',
    ja: '今日の画面やタスク画面の「タスクを追加」に`金曜日までに見積書`や`明日14時 取引先に電話`のように書いて[[Enter]]を押すと、日付と時刻を読み取って今日の日誌に入れます。日付を書かなければ今日のタスクになります。言葉で書いた日付は、アプリの言語と韓国語で読み取ります。',
    'zh-Hans': '在今日页面或待办页面的“添加待办”中输入`周五之前 报价单`或`明天14点 给供应商打电话`并按 [[Enter]]，即可识别日期和时间并放入今日日志。不写日期则为今天的待办。用文字写的日期可识别应用所选的语言和韩语。',
    vi: 'Trong ô “Thêm việc cần làm” ở trang Hôm nay hoặc Việc cần làm, viết như `Báo giá trước thứ sáu` hay `Ngày mai 14h gọi nhà cung cấp` rồi nhấn [[Enter]]. Ngày và giờ được nhận ra và việc được đưa vào nhật ký hôm nay. Không ghi ngày thì là việc của hôm nay. Ngày viết bằng chữ được hiểu theo ngôn ngữ của ứng dụng và tiếng Hàn.'
  },
  '찾기와 명령 팔레트': { en: 'Search and the command palette', ja: '検索とコマンドパレット', 'zh-Hans': '查找和命令面板', vi: 'Tìm kiếm và bảng lệnh' },
  '{{quick_switcher}}를 누르고 낱말을 적으면 제목이 맞는 기록이 먼저 나오고, 아래에 본문에 그 말이 있는 기록이 나옵니다. 본문에서 찾은 기록을 고르면 그 자리로 갑니다. 띄어쓰기만 다른 기록은 그 아래에 따로 나옵니다. `달력`이나 `통계`처럼 화면 이름을 적거나 프로젝트 이름을 적고 [[Enter]]를 누르면 그곳으로 갑니다. [[Shift+Enter]]를 누르면 적은 글을 제목으로 새 기록을 만듭니다. {{command_palette}}로는 모든 기능을 이름으로 찾아 실행합니다. 자주 쓰는 명령은 줄 끝의 핀을 누르거나 [[Ctrl+Enter]]를 눌러 맨 위에 고정합니다.': {
    en: 'Press {{quick_switcher}} and type a word. Notes whose title matches come first, followed by notes with the word in their text. Choosing a note found by its text takes you to that spot. Notes that differ only in spacing are listed separately below. Type a page name such as `calendar` or `statistics`, or a project name, and press [[Enter]] to go there. [[Shift+Enter]] creates a new note with what you typed as its title. {{command_palette}} finds and runs any command by name. To keep a command at the top, click the pin at the end of its line or press [[Ctrl+Enter]].',
    ja: '{{quick_switcher}}を押して単語を入力すると、タイトルが一致するノートが先に、本文にその語があるノートがその下に出ます。本文で見つかったノートを選ぶと、その場所に移動します。空白だけが違うノートは、さらに下に分けて表示します。`カレンダー`や`統計`のような画面の名前、またはプロジェクトの名前を入力して[[Enter]]を押すと、そこに移動します。[[Shift+Enter]]を押すと、入力した文字をタイトルにして新しいノートを作ります。{{command_palette}}ではすべての機能を名前で探して実行できます。よく使うコマンドは、行の右端のピンをクリックするか[[Ctrl+Enter]]を押して一番上に固定します。',
    'zh-Hans': '按 {{quick_switcher}} 并输入词语，标题匹配的笔记排在前面，正文中含有该词的笔记列在下方。选择在正文中找到的笔记会跳到该处。仅空格不同的笔记另列在更下方。输入`日历`或`统计`等页面名称或项目名称后按 [[Enter]]，即可前往。按 [[Shift+Enter]] 会以输入的文字为标题新建笔记。{{command_palette}} 可按名称查找并执行所有功能。点按行尾的图钉或按 [[Ctrl+Enter]]，可将常用命令固定在最上方。',
    vi: 'Nhấn {{quick_switcher}} rồi gõ một từ. Ghi chú có tiêu đề khớp hiện trước, ghi chú có từ đó trong nội dung hiện bên dưới. Chọn ghi chú tìm thấy trong nội dung thì đến đúng chỗ đó. Ghi chú chỉ khác khoảng trắng được liệt kê riêng ở dưới. Gõ tên trang như `lịch` hay `thống kê`, hoặc tên dự án, rồi nhấn [[Enter]] để đến đó. [[Shift+Enter]] tạo ghi chú mới lấy nội dung đã gõ làm tiêu đề. {{command_palette}} tìm và chạy mọi chức năng theo tên. Để giữ lệnh hay dùng ở trên cùng, nhấn ghim ở cuối dòng hoặc nhấn [[Ctrl+Enter]].'
  },
  'Finder에서 `.md` 파일을 오른쪽 단추로 누르고 ‘다음으로 열기’에서 DotMemo를 고르거나, 명령 팔레트에서 ‘문서 파일 열기’를 실행합니다. 내용을 기록으로 가져와 새 탭에 엽니다. 원본 파일은 바뀌지 않고, 같은 파일을 다시 열면 가져온 기록이 열립니다.': {
    en: 'In Finder, right-click a `.md` file and choose DotMemo under “Open With”, or run “Open a document file” from the command palette. The contents are imported as a note and opened in a new tab. The original file isn’t changed, and opening the same file again opens the imported note.',
    ja: 'Finderで`.md`ファイルを右クリックし、「このアプリケーションで開く」からDotMemoを選ぶか、コマンドパレットで「文書ファイルを開く」を実行します。内容をノートとして取り込み、新しいタブで開きます。元のファイルは変わらず、同じファイルをもう一度開くと取り込んだノートが開きます。',
    'zh-Hans': '在访达中右键点按`.md`文件，在“打开方式”中选择 DotMemo，或在命令面板中执行“打开文档文件”。内容会导入为笔记并在新标签页中打开。原文件不会改变，再次打开同一文件时会打开已导入的笔记。',
    vi: 'Trong Finder, nhấn chuột phải vào tệp `.md` rồi chọn DotMemo trong “Mở bằng”, hoặc chạy “Mở tệp tài liệu” từ bảng lệnh. Nội dung được nhập thành ghi chú và mở trong tab mới. Tệp gốc không thay đổi, mở lại cùng tệp thì ghi chú đã nhập sẽ mở ra.'
  },
  '탐색기에서 `.md` 파일을 오른쪽 단추로 누르고 ‘연결 프로그램’에서 DotMemo를 고르거나, 명령 팔레트에서 ‘문서 파일 열기’를 실행합니다. 내용을 기록으로 가져와 새 탭에 엽니다. 원본 파일은 바뀌지 않고, 같은 파일을 다시 열면 가져온 기록이 열립니다. 설치하지 않고 쓰는 파일로 실행하면 ‘연결 프로그램’에는 나오지 않습니다.': {
    en: 'In File Explorer, right-click a `.md` file and choose DotMemo under “Open with”, or run “Open a document file” from the command palette. The contents are imported as a note and opened in a new tab. The original file isn’t changed, and opening the same file again opens the imported note. DotMemo doesn’t appear under “Open with” if you run the portable file without installing.',
    ja: 'エクスプローラーで`.md`ファイルを右クリックし、「プログラムから開く」からDotMemoを選ぶか、コマンドパレットで「文書ファイルを開く」を実行します。内容をノートとして取り込み、新しいタブで開きます。元のファイルは変わらず、同じファイルをもう一度開くと取り込んだノートが開きます。インストールせずに使うファイルで実行した場合、「プログラムから開く」には出ません。',
    'zh-Hans': '在文件资源管理器中右键点按`.md`文件，在“打开方式”中选择 DotMemo，或在命令面板中执行“打开文档文件”。内容会导入为笔记并在新标签页中打开。原文件不会改变，再次打开同一文件时会打开已导入的笔记。使用便携文件运行时，不会出现在“打开方式”中。',
    vi: 'Trong File Explorer, nhấn chuột phải vào tệp `.md` rồi chọn DotMemo trong “Mở bằng”, hoặc chạy “Mở tệp tài liệu” từ bảng lệnh. Nội dung được nhập thành ghi chú và mở trong tab mới. Tệp gốc không thay đổi, mở lại cùng tệp thì ghi chú đã nhập sẽ mở ra. Nếu chạy bằng tệp không cần cài đặt, DotMemo không có trong “Mở bằng”.'
  },
  '설정의 ‘데이터’에서 S-Notion(예전 이름)의 데이터 폴더나 백업 ZIP을 고르면 기록 수를 먼저 보여 줍니다. 지금 기록에 합치거나 모두 바꿀 수 있고, 원본 파일은 바뀌지 않습니다. 가져오기 창에 폴더나 ZIP, Markdown 파일을 끌어 놓아도 됩니다.': {
    en: 'Under “Data” in Settings, choose the data folder or a backup ZIP of S-Notion (the old name). The number of notes is shown first. You can merge them into your current notes or replace everything, and the source files aren’t changed. You can also drop a folder, ZIP or Markdown files on the import window.',
    ja: '設定の「データ」でS-Notion（以前の名前）のデータフォルダーかバックアップのZIPを選ぶと、まずノートの数を表示します。今のノートに統合することも、すべて置き換えることもでき、元のファイルは変わりません。インポートのウィンドウにフォルダー、ZIP、Markdownファイルをドロップすることもできます。',
    'zh-Hans': '在设置的“数据”中选择 S-Notion（旧名称）的数据文件夹或备份 ZIP，会先显示笔记数量。可以合并到当前笔记，也可以全部替换，原文件不会改变。也可以将文件夹、ZIP 或 Markdown 文件拖到导入窗口。',
    vi: 'Trong mục “Dữ liệu” của Cài đặt, chọn thư mục dữ liệu hoặc tệp sao lưu ZIP của S-Notion (tên cũ). Số ghi chú được hiện trước. Có thể gộp vào ghi chú hiện tại hoặc thay toàn bộ, tệp gốc không thay đổi. Cũng có thể kéo thả thư mục, ZIP hay tệp Markdown vào cửa sổ nhập.'
  },
  '글쓰기': { en: 'Writing', ja: '書く', 'zh-Hans': '写作', vi: 'Viết' },
  '빈 줄에서 `/`를 누르면 제목, 체크리스트, 표, 이미지, 코드, 수식, 콜아웃을 고르는 메뉴가 열립니다. `/표`처럼 이어 쓰면 바로 찾습니다. 줄 끝에 보이는 글은 메뉴 없이 치는 방법입니다. 예를 들어 `##`과 [[Space]]를 치면 제목 2가 됩니다.': {
    en: 'Type `/` on an empty line to open a menu of headings, checklists, tables, images, code, equations and callouts. Keep typing, as in `/table`, to search right away. The text at the end of each line shows how to type it without the menu. For example, type `##` and [[Space]] for Heading 2.',
    ja: '空の行で`/`を入力すると、見出し、チェックリスト、表、画像、コード、数式、コールアウトを選ぶメニューが開きます。`/表`のように続けて入力するとすぐに検索します。行の右端の文字は、メニューを使わずに入力する方法です。たとえば`##`と[[Space]]を入力すると見出し2になります。',
    'zh-Hans': '在空行输入`/`会打开菜单，可选择标题、检查清单、表格、图片、代码、公式和标注。像`/表格`这样接着输入即可直接查找。行尾的文字是不用菜单的输入方法。例如输入`##`和 [[Space]] 会变成标题 2。',
    vi: 'Gõ `/` ở dòng trống để mở menu chọn tiêu đề, danh sách kiểm tra, bảng, ảnh, mã, công thức và khung nổi bật. Gõ tiếp như `/bảng` để tìm ngay. Chữ ở cuối dòng là cách gõ không cần menu. Ví dụ, gõ `##` và [[Space]] để có Tiêu đề 2.'
  },
  '키보드로 글에서 나가기': { en: 'Leaving the text with the keyboard', ja: 'キーボードで本文から出る', 'zh-Hans': '用键盘离开正文', vi: 'Rời nội dung bằng bàn phím' },
  '글 안에서 [[Tab]]은 들여쓰기입니다. [[Esc]]를 누른 다음 [[Tab]]을 누르면 글에서 나가 다음 단추로 갑니다. [[Shift]]와 함께 누르면 앞 단추로 갑니다.': {
    en: 'Inside the text, [[Tab]] indents. Press [[Esc]] and then [[Tab]] to leave the text and move to the next button. Add [[Shift]] to move to the previous button.',
    ja: '本文の中では[[Tab]]は字下げです。[[Esc]]を押してから[[Tab]]を押すと、本文から出て次のボタンに移ります。[[Shift]]と一緒に押すと前のボタンに移ります。',
    'zh-Hans': '在正文中，[[Tab]] 用于缩进。先按 [[Esc]] 再按 [[Tab]]，会离开正文并移到下一个按钮。同时按 [[Shift]] 则移到上一个按钮。',
    vi: 'Trong nội dung, [[Tab]] dùng để thụt lề. Nhấn [[Esc]] rồi [[Tab]] để rời nội dung và sang nút tiếp theo. Nhấn cùng [[Shift]] để về nút trước.'
  },
  '다른 기록 잇기': { en: 'Link to other notes', ja: '別のノートにつなぐ', 'zh-Hans': '链接其他笔记', vi: 'Liên kết với ghi chú khác' },
  '`[[`를 누르고 제목을 고릅니다. 링크에 마우스를 잠깐 올리면 옮겨 가지 않고 그 기록을 미리 봅니다. 연결된 기록은 오른쪽 패널의 ‘링크’에 모입니다.': {
    en: 'Type `[[` and choose a title. Rest the mouse on a link for a moment to preview the note without going there. Linked notes are listed under “Links” in the right panel.',
    ja: '`[[`を入力してタイトルを選びます。リンクにマウスを少し置くと、移動せずにそのノートをプレビューできます。つながっているノートは右のパネルの「リンク」に集まります。',
    'zh-Hans': '输入`[[`并选择标题。鼠标在链接上稍作停留，无需跳转即可预览该笔记。有关联的笔记汇总在右侧面板的“链接”中。',
    vi: 'Gõ `[[` rồi chọn tiêu đề. Đặt chuột lên liên kết một lúc để xem trước ghi chú đó mà không cần chuyển trang. Các ghi chú được liên kết nằm trong “Liên kết” ở bảng bên phải.'
  },
  '원본이 컴퓨터나 공유 폴더에 있으면 첨부하지 않고 위치만 적을 수 있습니다. Finder에서 파일을 고르고 [[Ctrl+Alt+C]]를 눌러 복사한 경로를 붙여 넣거나, `/`를 누르고 ‘파일 링크’에서 고릅니다. [[⌘]]를 누른 채 누르면 열리고, 링크에 커서를 두면 나오는 막대에서 ‘폴더에서 보기’도 고릅니다. 실행될 수 있는 파일은 열지 않고 폴더에서 보여 줍니다. 백업과 맞추기에는 링크만 들어가고 원본은 들어가지 않습니다.': {
    en: 'If the original is on your computer or in a shared folder, you can note its location instead of attaching it. In Finder, select the file, press [[Ctrl+Alt+C]] to copy its path and paste it, or type `/` and choose “File link”. Hold [[⌘]] and click to open it, or choose “Show in folder” in the bar that appears when the cursor is on the link. Files that can run aren’t opened but shown in their folder. Backups and sync include only the link, not the original.',
    ja: '元のファイルがパソコンや共有フォルダーにあるときは、添付せずに場所だけを書けます。Finderでファイルを選び、[[Ctrl+Alt+C]]を押してコピーしたパスを貼り付けるか、`/`を入力して「ファイルリンク」を選びます。[[⌘]]を押しながらクリックすると開き、リンクにカーソルを置くと出るバーで「フォルダーで表示」も選べます。実行される可能性のあるファイルは開かず、フォルダーで表示します。バックアップと同期に入るのはリンクだけで、元のファイルは入りません。',
    'zh-Hans': '原文件在电脑或共享文件夹中时，可以不添加附件，只记下位置。在访达中选择文件，按 [[Ctrl+Alt+C]] 复制路径后粘贴，或输入`/`选择“文件链接”。按住 [[⌘]] 点按即可打开；将光标放在链接上，也可在出现的工具条中选择“在文件夹中显示”。可执行的文件不会打开，只在文件夹中显示。备份和同步只包含链接，不包含原文件。',
    vi: 'Nếu tệp gốc nằm trên máy tính hoặc thư mục dùng chung, có thể chỉ ghi vị trí mà không cần đính kèm. Trong Finder, chọn tệp, nhấn [[Ctrl+Alt+C]] để sao chép đường dẫn rồi dán vào, hoặc gõ `/` và chọn “Liên kết tệp”. Giữ [[⌘]] và nhấn để mở; khi con trỏ ở trên liên kết, thanh hiện ra cũng có “Hiện trong thư mục”. Tệp có thể chạy sẽ không được mở mà chỉ hiện trong thư mục. Sao lưu và đồng bộ chỉ chứa liên kết, không chứa tệp gốc.'
  },
  '원본이 컴퓨터나 공유 폴더에 있으면 첨부하지 않고 위치만 적을 수 있습니다. 탐색기에서 ‘경로로 복사’한 경로를 붙여 넣거나, `/`를 누르고 ‘파일 링크’에서 고릅니다. [[Ctrl]]을 누른 채 누르면 열리고, 링크에 커서를 두면 나오는 막대에서 ‘폴더에서 보기’도 고릅니다. 실행될 수 있는 파일은 열지 않고 폴더에서 보여 줍니다. 백업과 맞추기에는 링크만 들어가고 원본은 들어가지 않습니다.': {
    en: 'If the original is on your computer or in a shared folder, you can note its location instead of attaching it. Paste a path copied with “Copy as path” in File Explorer, or type `/` and choose “File link”. Hold [[Ctrl]] and click to open it, or choose “Show in folder” in the bar that appears when the cursor is on the link. Files that can run aren’t opened but shown in their folder. Backups and sync include only the link, not the original.',
    ja: '元のファイルがパソコンや共有フォルダーにあるときは、添付せずに場所だけを書けます。エクスプローラーの「パスのコピー」でコピーしたパスを貼り付けるか、`/`を入力して「ファイルリンク」を選びます。[[Ctrl]]を押しながらクリックすると開き、リンクにカーソルを置くと出るバーで「フォルダーで表示」も選べます。実行される可能性のあるファイルは開かず、フォルダーで表示します。バックアップと同期に入るのはリンクだけで、元のファイルは入りません。',
    'zh-Hans': '原文件在电脑或共享文件夹中时，可以不添加附件，只记下位置。粘贴在文件资源管理器中用“复制文件地址”复制的路径，或输入`/`选择“文件链接”。按住 [[Ctrl]] 点按即可打开；将光标放在链接上，也可在出现的工具条中选择“在文件夹中显示”。可执行的文件不会打开，只在文件夹中显示。备份和同步只包含链接，不包含原文件。',
    vi: 'Nếu tệp gốc nằm trên máy tính hoặc thư mục dùng chung, có thể chỉ ghi vị trí mà không cần đính kèm. Dán đường dẫn đã sao chép bằng “Sao chép dưới dạng đường dẫn” trong File Explorer, hoặc gõ `/` và chọn “Liên kết tệp”. Giữ [[Ctrl]] và nhấn để mở; khi con trỏ ở trên liên kết, thanh hiện ra cũng có “Hiện trong thư mục”. Tệp có thể chạy sẽ không được mở mà chỉ hiện trong thư mục. Sao lưu và đồng bộ chỉ chứa liên kết, không chứa tệp gốc.'
  },
  '공유 폴더의 파일': { en: 'Files in shared folders', ja: '共有フォルダーのファイル', 'zh-Hans': '共享文件夹中的文件', vi: 'Tệp trong thư mục dùng chung' },
  '처음 여는 서버는 이름을 보이고 연결할지 묻습니다. 기록을 여는 것만으로는 서버에 접속하지 않고, 링크를 눌렀을 때 윈도우가 파일을 엽니다. 앱은 스스로 네트워크를 쓰지 않습니다. 허용한 서버는 설정의 ‘보안’에서 보고 취소합니다.': {
    en: 'The first time you open a server, the app shows its name and asks whether to connect. Opening a note alone never contacts a server; Windows opens the file when you click the link. The app doesn’t use the network by itself. See and revoke allowed servers under “Security” in Settings.',
    ja: '初めて開くサーバーは、名前を表示して接続するか確認します。ノートを開くだけではサーバーに接続せず、リンクをクリックしたときにWindowsがファイルを開きます。アプリ自身はネットワークを使いません。許可したサーバーは設定の「セキュリティ」で確認し、取り消せます。',
    'zh-Hans': '首次打开的服务器会显示名称并询问是否连接。仅打开笔记不会连接服务器，点按链接时由 Windows 打开文件。应用自身不使用网络。可在设置的“安全”中查看和取消已允许的服务器。',
    vi: 'Khi mở một máy chủ lần đầu, ứng dụng hiện tên và hỏi có kết nối không. Chỉ mở ghi chú thì không kết nối tới máy chủ; khi nhấn liên kết, Windows mở tệp. Ứng dụng không tự dùng mạng. Xem và hủy các máy chủ đã cho phép trong mục “Bảo mật” của Cài đặt.'
  },
  '기한이 있는 할 일': { en: 'Tasks with a due date', ja: '期限のあるタスク', 'zh-Hans': '有截止日期的待办', vi: 'Việc có hạn' },
  '체크리스트 끝에 `>2026-01-31`처럼 날짜를 쓰면 할 일 화면과 달력에 나타납니다. `1. [ ]`처럼 번호를 붙인 목록도 됩니다. `내일 14시 업체 전화`처럼 적어 두고 끝에서 ` >`를 누르면 알아들은 날짜와 시간이 맨 위에 나옵니다. [[Enter]]를 누르면 `업체 전화 14:00 >날짜`로 정리하고, 고르지 않으면 적은 글을 그대로 둡니다. 다른 줄을 쓰고 있을 때는 날짜가 ‘모레 (토)’처럼 보이고, 저장한 글자는 그대로입니다. 다른 앱이 적은 `📅 2026-01-31`도 읽기 쉽게 보이지만 할 일 화면에는 모이지 않습니다. 날짜가 없는 할 일은 할 일 화면의 ‘날짜 없음’에 모입니다. [[Ctrl+L]]로 체크합니다.': {
    en: 'Write a date such as `>2026-01-31` at the end of a checklist item and it appears on the Tasks page and in the calendar. Numbered lists such as `1. [ ]` work too. Write something like `Tomorrow 2pm call the supplier` and type ` >` at the end, and the recognized date and time are offered at the top. Press [[Enter]] to tidy it up as `Call the supplier 14:00 >date`; if you don’t choose it, your text stays as it is. While you’re on another line, the date is shown in words, but the saved text doesn’t change. Dates written by other apps, such as `📅 2026-01-31`, are also shown in words but aren’t collected on the Tasks page. Tasks without a date are listed under “No date” on the Tasks page. Press [[Ctrl+L]] to check a task.',
    ja: 'チェックリストの末尾に`>2026-01-31`のように日付を書くと、タスク画面とカレンダーに表示されます。`1. [ ]`のような番号付きリストでもできます。`明日14時 取引先に電話`のように書いて末尾で` >`を入力すると、読み取った日付と時刻が一番上に出ます。[[Enter]]を押すと`取引先に電話 14:00 >日付`に整え、選ばなければ書いた文字をそのまま残します。別の行を書いている間は日付が読みやすい言葉で表示されますが、保存した文字は変わりません。ほかのアプリが書いた`📅 2026-01-31`も読みやすく表示しますが、タスク画面には集まりません。日付のないタスクはタスク画面の「日付なし」に集まります。[[Ctrl+L]]でチェックを付けます。',
    'zh-Hans': '在检查清单末尾写上`>2026-01-31`这样的日期，就会出现在待办页面和日历中。`1. [ ]`这样的编号列表也可以。写下`明天14点 给供应商打电话`并在末尾输入` >`，识别到的日期和时间会显示在最上方。按 [[Enter]] 会整理成`给供应商打电话 14:00 >日期`，不选择则保留原文。编辑其他行时，日期以易读的文字显示，但保存的内容不变。其他应用写下的`📅 2026-01-31`也会以易读方式显示，但不会汇总到待办页面。没有日期的待办汇总在待办页面的“无日期”中。按 [[Ctrl+L]] 勾选。',
    vi: 'Viết ngày như `>2026-01-31` ở cuối mục danh sách kiểm tra thì việc đó hiện trong trang Việc cần làm và lịch. Danh sách đánh số như `1. [ ]` cũng được. Viết như `Ngày mai 14h gọi nhà cung cấp` rồi gõ ` >` ở cuối, ngày và giờ nhận ra được sẽ hiện ở trên cùng. Nhấn [[Enter]] để sắp lại thành `Gọi nhà cung cấp 14:00 >ngày`; nếu không chọn thì giữ nguyên chữ đã viết. Khi đang ở dòng khác, ngày hiện bằng chữ dễ đọc nhưng nội dung đã lưu không đổi. Ngày do ứng dụng khác ghi như `📅 2026-01-31` cũng hiện dễ đọc nhưng không được gom vào trang Việc cần làm. Việc không có ngày nằm trong “Không có ngày” của trang Việc cần làm. Nhấn [[Ctrl+L]] để đánh dấu.'
  },
  '시간이 있는 할 일': { en: 'Tasks with a time', ja: '時刻のあるタスク', 'zh-Hans': '设定了时间的待办', vi: 'Việc có giờ' },
  '할 일 끝, 날짜 앞에 `14:00`이나 `14:00-15:30`을 적으면 계획표에 그 시간으로 놓입니다. 계획표에서는 할 일을 끌어 놓거나 빈 칸을 눌러 시간을 정합니다. 할 일의 날짜를 누르고 ‘시간 정하기’를 골라도 됩니다. 놓인 일은 [[Alt+↑]]와 [[Alt+↓]]로 30분씩 옮깁니다.': {
    en: 'Write `14:00` or `14:00-15:30` at the end of a task, before the date, and it’s placed at that time in the schedule. In the schedule, drag a task or click an empty slot to set a time. You can also click a task’s date and choose “Set time”. Move a placed task by 30 minutes with [[Alt+↑]] and [[Alt+↓]].',
    ja: 'タスクの末尾、日付の前に`14:00`や`14:00-15:30`を書くと、予定表のその時刻に置かれます。予定表ではタスクをドラッグするか、空いている枠をクリックして時刻を決めます。タスクの日付をクリックして「時刻を設定」を選ぶこともできます。置いたタスクは[[Alt+↑]]と[[Alt+↓]]で30分ずつ動かします。',
    'zh-Hans': '在待办末尾、日期之前写上`14:00`或`14:00-15:30`，就会放到日程表的相应时间。在日程表中可拖动待办或点按空白处设定时间，也可以点按待办的日期选择“设定时间”。用 [[Alt+↑]] 和 [[Alt+↓]] 每次移动 30 分钟。',
    vi: 'Viết `14:00` hoặc `14:00-15:30` ở cuối việc, trước ngày, thì việc được xếp vào giờ đó trong lịch trình. Trong lịch trình, kéo việc hoặc nhấn vào ô trống để đặt giờ. Cũng có thể nhấn vào ngày của việc rồi chọn “Đặt thời gian”. Dùng [[Alt+↑]] và [[Alt+↓]] để dời việc đã xếp mỗi lần 30 phút.'
  },
  '할 일 끝, 시간과 날짜 앞에 `@정서연`처럼 이름을 적으면 맡긴 일이 됩니다. 한 번 적은 이름은 `@`를 누르면 고를 수 있습니다. 맡긴 일은 할 일 화면의 ‘기다리는 일’에 사람별로 모입니다. 띄어 쓰는 이름은 `@김_대리`로 적으면 ‘김 대리’로 보입니다. 맡긴 사람 창에는 ‘김 대리’라고 적어도 됩니다.': {
    en: 'Write a name such as `@Emma` at the end of a task, before the time and date, to assign it. Names you’ve used can be chosen by typing `@`. Assigned tasks are grouped by person under “Waiting” on the Tasks page. For a name with a space, write `@Emma_Brown` and it’s shown as “Emma Brown”. In the assignee window you can type “Emma Brown” directly.',
    ja: 'タスクの末尾、時刻と日付の前に`@田中`のように名前を書くと、任せたタスクになります。一度書いた名前は`@`を入力すると選べます。任せたタスクはタスク画面の「待機中」に人ごとに集まります。空白のある名前は`@田中_太郎`と書くと「田中 太郎」と表示されます。担当者のウィンドウには「田中 太郎」と書いてもかまいません。',
    'zh-Hans': '在待办末尾、时间和日期之前写上`@王芳`这样的姓名，即为交给他人的待办。写过的姓名输入`@`后可以选择。交出的待办按人汇总在待办页面的“等待中”。带空格的姓名写成`@Emma_Brown`，会显示为“Emma Brown”。在负责人窗口中可直接输入“Emma Brown”。',
    vi: 'Viết tên như `@Lan` ở cuối việc, trước giờ và ngày, để giao việc. Tên đã viết một lần có thể chọn bằng cách gõ `@`. Việc đã giao được gom theo người trong “Đang chờ” của trang Việc cần làm. Với tên có khoảng trắng, viết `@Nguyễn_Lan` thì hiện là “Nguyễn Lan”. Trong cửa sổ người phụ trách có thể viết “Nguyễn Lan”.'
  },
  '회의에서 정한 것은 `/결정`으로 적습니다. 첫 줄에 정한 것을, 다음 줄에 이유를 씁니다. ‘결정 사항’이나 ‘정한 것’ 제목 아래의 목록도 함께 읽습니다. 사이드바 아래 메뉴의 ‘정한 것’, 프로젝트 화면, 보고서에 모입니다.': {
    en: 'Write down what a meeting decided with `/decision`. Put the decision on the first line and the reason on the next. Lists under a heading named “Decisions” are read too. They’re collected in “Decisions” in the menu at the bottom of the sidebar, on the project page and in reports.',
    ja: '会議で決めたことは`/決定`で書きます。1行目に決めたこと、次の行に理由を書きます。「決定事項」という見出しの下のリストも一緒に読み取ります。サイドバーの下のメニューの「決定事項」、プロジェクト画面、レポートに集まります。',
    'zh-Hans': '会议的决定用`/决定`记录。第一行写决定，下一行写理由。标题“决定事项”下的列表也会读取。它们汇总在侧边栏下方菜单的“决定事项”、项目页面和报告中。',
    vi: 'Ghi điều đã quyết trong cuộc họp bằng `/quyết`. Dòng đầu ghi quyết định, dòng sau ghi lý do. Danh sách dưới tiêu đề “Quyết định” cũng được đọc. Chúng được gom vào “Quyết định” trong menu dưới thanh bên, trang dự án và báo cáo.'
  },
  '오늘이나 달력 화면의 ‘새 기록’ 옆 화살표나 명령 팔레트에서 ‘새 회의’를 고릅니다. 보고 있던 프로젝트를 이어받고, 가까운 30분에 시작하는 한 시간짜리 회의 기록을 엽니다. 본문에는 논의, 결정 사항, 할 일 칸이 있습니다. 제목을 적고 [[Enter]]를 누르면 ‘참석자:’ 뒤에서 이어 적습니다. 쓰던 템플릿으로 바꾸려면 설정의 ‘편집기’에서 ‘새 회의에 채울 템플릿’을 고릅니다.': {
    en: 'Choose “New meeting” from the arrow next to “New note” on the Today or calendar page, or from the command palette. It keeps the project you were viewing and opens a one-hour meeting note starting at the nearest half hour, with places for discussion, decisions and tasks. Type the title and press [[Enter]] to continue after “Attendees:”. To use your own template, choose “Template for new meetings” under “Editor” in Settings.',
    ja: '今日の画面やカレンダー画面の「新しいノート」の横の矢印、またはコマンドパレットで「新しい会議」を選びます。見ていたプロジェクトを引き継ぎ、直近の30分区切りの時刻から始まる1時間の会議ノートを開きます。本文には議論、決定事項、タスクの欄があります。タイトルを書いて[[Enter]]を押すと「出席者:」の後ろから続けて書けます。自分のテンプレートに変えるには、設定の「エディター」で「新しい会議に使うテンプレート」を選びます。',
    'zh-Hans': '在今日页面或日历页面“新建笔记”旁的箭头中，或在命令面板中选择“新建会议”。会沿用当前项目，打开一条从最近的整点或半点开始、时长一小时的会议笔记，正文中有讨论、决定事项和待办栏。写好标题后按 [[Enter]]，可在“参会人:”后继续填写。要改用自己的模板，请在设置的“编辑器”中选择“新会议使用的模板”。',
    vi: 'Chọn “Cuộc họp mới” từ mũi tên cạnh “Ghi chú mới” ở trang Hôm nay hoặc trang lịch, hoặc từ bảng lệnh. Dự án đang xem được giữ lại và ghi chú họp dài một giờ, bắt đầu từ nửa giờ gần nhất, sẽ mở ra. Nội dung có sẵn phần thảo luận, quyết định và việc cần làm. Nhập tiêu đề rồi nhấn [[Enter]] để viết tiếp sau “Người tham dự:”. Muốn dùng mẫu của mình, chọn “Mẫu cho cuộc họp mới” trong mục “Trình soạn thảo” của Cài đặt.'
  },
  '시간을 정한 기록의 메뉴에서 고릅니다. 같은 프로젝트와 태그로 오늘 회의를 만들고, 제목 끝의 날짜를 오늘로 바꾸고, 첫 줄에 지난 회의의 링크를 둡니다. 지난 회의에서 못 끝낸 할 일은 고른 것만 옮깁니다. 바로 실행 취소할 수 있습니다.': {
    en: 'Choose it from the menu of a note with a time. It creates today’s meeting with the same project and tags, changes the date at the end of the title to today, and puts a link to the last meeting on the first line. Only the unfinished tasks you choose are moved. You can undo it right away.',
    ja: '時刻を決めたノートのメニューから選びます。同じプロジェクトとタグで今日の会議を作り、タイトルの末尾の日付を今日に変え、1行目に前回の会議へのリンクを置きます。前回終わらなかったタスクは、選んだものだけ移します。すぐに元に戻せます。',
    'zh-Hans': '从设定了时间的笔记菜单中选择。会用相同的项目和标签创建今天的会议，将标题末尾的日期改为今天，并在第一行放上次会议的链接。上次未完成的待办只移动所选项。可以立即撤销。',
    vi: 'Chọn từ menu của ghi chú có đặt giờ. Ứng dụng tạo cuộc họp hôm nay với cùng dự án và thẻ, đổi ngày ở cuối tiêu đề thành hôm nay và đặt liên kết tới cuộc họp trước ở dòng đầu. Chỉ những việc chưa xong mà bạn chọn được chuyển sang. Có thể hoàn tác ngay.'
  },
  '회의 시간': { en: 'Meeting time', ja: '会議の時刻', 'zh-Hans': '会议时间', vi: 'Giờ họp' },
  '기록 제목 아래의 ‘시간’을 눌러 시작과 끝을 정하면 계획표와 달력의 주간 시간표에 할 일과 함께 보입니다. 시간표의 빈 칸을 누르고 제목을 적은 뒤 ‘회의 기록 만들기’를 눌러도 됩니다.': {
    en: 'Click “Time” below a note’s title to set the start and end, and the note appears with your tasks in the schedule and in the calendar’s weekly timetable. You can also click an empty slot in the timetable, type a title and click “Create meeting note”.',
    ja: 'ノートのタイトルの下の「時刻」をクリックして開始と終了を決めると、予定表とカレンダーの週間タイムテーブルにタスクと一緒に表示されます。タイムテーブルの空いている枠をクリックし、タイトルを書いて「会議ノートを作成」をクリックしてもかまいません。',
    'zh-Hans': '点按笔记标题下的“时间”设定开始和结束，就会与待办一起显示在日程表和日历的周时间表中。也可以点按时间表的空白处，写好标题后点按“创建会议笔记”。',
    vi: 'Nhấn “Thời gian” dưới tiêu đề ghi chú để đặt giờ bắt đầu và kết thúc, ghi chú sẽ hiện cùng việc cần làm trong lịch trình và thời gian biểu tuần của lịch. Cũng có thể nhấn ô trống trong thời gian biểu, nhập tiêu đề rồi nhấn “Tạo ghi chú cuộc họp”.'
  },
  '할 일을 끝낸 날': { en: 'The day a task was finished', ja: 'タスクを終えた日', 'zh-Hans': '待办的完成日期', vi: 'Ngày hoàn thành việc' },
  '할 일에 체크하면 그 줄에 `✅ 2026-12-23`처럼 끝낸 날을 적고, 체크를 풀면 지웁니다. 다른 줄을 쓰고 있을 때는 ‘오늘 끝냄’처럼 흐리게 보입니다. 할 일 화면의 ‘끝낸 일’에 끝낸 날별로 모이고, 하루 늦게 체크했으면 줄 끝의 메뉴에서 끝낸 날을 바꿉니다. 5.9까지 끝낸 일에는 끝낸 날이 없습니다. 그중 기한이 있던 일은 ‘끝낸 날 없음’에 모입니다. 적지 않으려면 설정의 ‘일반’에서 ‘할 일을 끝낸 날 적기’를 끕니다.': {
    en: 'When you check a task, the finish date is written on that line, as in `✅ 2026-12-23`, and removed when you uncheck it. While you’re on another line it’s shown dimmed, in words. On the Tasks page, “Finished tasks” groups them by finish date, and if you checked one a day late you can change its date from the menu at the end of the line. Tasks finished in 5.9 or earlier have no finish date; those with a due date are listed under “No finish date”. To stop writing it, turn off “Write the date a task was done” under “General” in Settings.',
    ja: 'タスクにチェックを付けると、その行に`✅ 2026-12-23`のように終えた日を書き、チェックを外すと消します。別の行を書いている間は、薄い文字で読みやすく表示します。タスク画面の「完了したタスク」に終えた日ごとに集まり、1日遅れてチェックしたときは行の右端のメニューで終えた日を変えられます。5.9までに終えたタスクには終えた日がありません。そのうち期限のあったものは「完了日なし」に集まります。書かないようにするには、設定の「一般」で「タスクの完了日を書く」をオフにします。',
    'zh-Hans': '勾选待办时会在该行写上完成日期，如`✅ 2026-12-23`，取消勾选则删除。编辑其他行时以浅色的易读文字显示。待办页面的“已完成的待办”按完成日期汇总，晚一天勾选时可在行尾菜单中更改完成日期。5.9 及之前完成的待办没有完成日期，其中有截止日期的汇总在“无完成日期”中。不想写入日期时，请在设置的“常规”中关闭“记录待办的完成日期”。',
    vi: 'Khi đánh dấu một việc, ngày hoàn thành được ghi vào dòng đó như `✅ 2026-12-23`, bỏ đánh dấu thì xóa. Khi đang ở dòng khác, ngày hiện mờ bằng chữ dễ đọc. “Việc đã xong” trong trang Việc cần làm gom theo ngày hoàn thành; nếu đánh dấu muộn một ngày, đổi ngày hoàn thành trong menu ở cuối dòng. Việc xong từ 5.9 trở về trước không có ngày hoàn thành; những việc trong số đó từng có hạn nằm trong “Không có ngày hoàn thành”. Nếu không muốn ghi, tắt “Ghi ngày hoàn thành việc” trong mục “Chung” của Cài đặt.'
  },
  '반복 할 일': { en: 'Repeating tasks', ja: '繰り返しのタスク', 'zh-Hans': '重复待办', vi: 'Việc lặp lại' },
  '할 일 끝에서 `>`를 누르고 ‘매주 금요일’, ‘매달 말일’ 같은 반복을 고릅니다. 끝내면 다음 날짜의 할 일이 바로 위에 생깁니다. 직접 쓸 때는 `(매주 금) >2026-12-25`처럼 날짜 앞에 괄호로 적습니다. `매일`, `평일마다`, `매주 월·수`, `2주마다`, `3개월마다`, `매달 25일`, `매년`을 쓸 수 있습니다.': {
    en: 'Type `>` at the end of a task and choose a repeat such as every Friday or the last day of every month. When you finish it, the task for the next date appears right above. In the text, a repeat is stored as Korean words in parentheses before the date, as in `(매주 금) >2026-12-25` for every Friday, and shown in your language. Choose repeats from the list, or start a task with words like `Every Friday`.',
    ja: 'タスクの末尾で`>`を入力し、毎週金曜日や毎月末日などの繰り返しを選びます。終えると、次の日付のタスクがすぐ上にできます。本文では、`(매주 금) >2026-12-25`(毎週金曜日)のように日付の前のかっこに韓国語で保存し、画面では選んだ言語で表示します。繰り返しは一覧から選ぶか、`毎週金曜日`のようにタスクの先頭に書きます。',
    'zh-Hans': '在待办末尾输入`>`，选择每周五、每月最后一天等重复方式。完成后，下一个日期的待办会出现在正上方。正文中以韩语保存在日期前的括号里，如`(매주 금) >2026-12-25`（每周五），界面上则以所选语言显示。请从列表中选择重复方式，或在待办开头写上`每周五`等。',
    vi: 'Gõ `>` ở cuối việc rồi chọn cách lặp như thứ Sáu hằng tuần hay ngày cuối hằng tháng. Khi hoàn thành, việc của ngày tiếp theo hiện ngay phía trên. Trong nội dung, cách lặp được lưu bằng tiếng Hàn trong ngoặc trước ngày, như `(매주 금) >2026-12-25` (thứ Sáu hằng tuần), và hiện bằng ngôn ngữ bạn chọn. Hãy chọn cách lặp từ danh sách, hoặc viết ở đầu việc như `Mỗi thứ sáu`.'
  },
  '영업일마다 되풀이하기': { en: 'Repeating on working days', ja: '営業日ごとに繰り返す', 'zh-Hans': '按工作日重复', vi: 'Lặp lại theo ngày làm việc' },
  '할 일 끝에서 `>`를 누르고 ‘영업일마다’, ‘매달 첫 영업일’, ‘매달 마지막 영업일’을 고릅니다. 토요일과 일요일, 공휴일, 회사 쉬는 날을 건너뜁니다. ‘할 일 추가’에는 `매달 마지막 영업일 월 마감 보고`나 `매달 25일, 쉬는 날이면 이전 영업일 이체`처럼 적습니다. 본문에는 `(쉬는 날이면 이전 영업일)`처럼 읽는 말로 남습니다. ‘평일마다’는 전처럼 공휴일을 보지 않습니다. ‘2주마다’나 ‘매년’처럼 끝낸 날에서 세는 반복에는 쓸 수 없습니다.': {
    en: 'Type `>` at the end of a task and choose “Every working day”, “First working day of each month” or “Last working day of each month”. Saturdays, Sundays, public holidays and company days off are skipped. In the text it’s stored as readable Korean words, such as `(쉬는 날이면 이전 영업일)` for “previous working day if off”. “Every weekday” doesn’t look at public holidays, as before. This can’t be used with repeats counted from the finish date, such as every 2 weeks or “Every year”.',
    ja: 'タスクの末尾で`>`を入力し、「営業日ごと」「毎月最初の営業日」「毎月最後の営業日」を選びます。土曜日と日曜日、祝日、会社の休日を飛ばします。本文には`(쉬는 날이면 이전 영업일)`(休日なら前営業日)のように韓国語の言葉で残ります。「平日毎日」はこれまでどおり祝日を考慮しません。2週間ごとや「毎年」のように、終えた日から数える繰り返しには使えません。',
    'zh-Hans': '在待办末尾输入`>`，选择“每个工作日”“每月第一个工作日”或“每月最后一个工作日”。会跳过周六、周日、公共假日和公司休息日。正文中以韩语文字保存，如`(쉬는 날이면 이전 영업일)`（遇休息日提前到上一工作日）。“周一至周五”和以前一样不考虑公共假日。每 2 周、“每年”等从完成日起算的重复不能使用。',
    vi: 'Gõ `>` ở cuối việc rồi chọn “Mỗi ngày làm việc”, “Ngày làm việc đầu tiên mỗi tháng” hoặc “Ngày làm việc cuối cùng mỗi tháng”. Thứ Bảy, Chủ nhật, ngày lễ và ngày nghỉ của công ty được bỏ qua. Trong nội dung, cách lặp được lưu bằng tiếng Hàn dễ đọc như `(쉬는 날이면 이전 영업일)` (nếu nghỉ thì ngày làm việc trước). “Thứ Hai đến thứ Sáu” vẫn không xét ngày lễ như trước. Không dùng được với cách lặp tính từ ngày hoàn thành như 2 tuần một lần hay “Hằng năm”.'
  },
  '지난 2주 기록에 못 끝낸 할 일이 있으면 오늘 일지 위에 개수가 나옵니다. ‘골라서 가져오기’를 눌러 오늘로 옮깁니다. 날짜가 없거나 지난 할 일에는 오늘 날짜를 적어 오늘 할 일에 바로 나옵니다. 앞으로의 날짜를 적어 둔 할 일은 그 날짜를 그대로 둡니다. 명령 팔레트에서도 실행할 수 있고, 원래 줄에 링크를 남길지 지울지는 설정의 ‘일반’에서 정합니다.': {
    en: 'If notes from the past 2 weeks have unfinished tasks, their number is shown above today’s journal. Click “Choose and bring in” to move them to today. Tasks with no date or a past date get today’s date, so they appear right away in today’s tasks. Tasks with a future date keep it. You can also run this from the command palette. Whether to leave a link on the original line or remove it is set under “General” in Settings.',
    ja: '過去2週間のノートに終わっていないタスクがあると、今日の日誌の上に件数が出ます。「選んで取り込む」をクリックして今日に移します。日付がないタスクや過ぎたタスクには今日の日付を書くので、今日のタスクにすぐ出ます。先の日付があるタスクはその日付をそのまま残します。コマンドパレットからも実行できます。元の行にリンクを残すか消すかは、設定の「一般」で決めます。',
    'zh-Hans': '过去 2 周的笔记中有未完成的待办时，今日日志上方会显示数量。点按“选择并带入”移到今天。没有日期或已过期的待办会写上今天的日期，直接出现在今天的待办中。日期在将来的待办保留原日期。也可以在命令面板中执行。原来的行是保留链接还是删除，可在设置的“常规”中决定。',
    vi: 'Nếu ghi chú trong 2 tuần qua có việc chưa xong, số việc hiện phía trên nhật ký hôm nay. Nhấn “Chọn để đưa sang” để chuyển sang hôm nay. Việc không có ngày hoặc đã qua ngày được ghi ngày hôm nay nên hiện ngay trong việc hôm nay. Việc có ngày trong tương lai giữ nguyên ngày. Cũng có thể chạy từ bảng lệnh. Để lại liên kết ở dòng gốc hay xóa đi thì đặt trong mục “Chung” của Cài đặt.'
  },
  '어두운 화면의 그림': { en: 'Images in dark themes', ja: '暗いテーマでの画像', 'zh-Hans': '深色界面中的图片', vi: 'Ảnh khi dùng chủ đề tối' },
  '흰 바탕의 도면이나 표 그림이 어두운 화면에서 눈부시면, 그림을 누르고 위에 나오는 막대에서 ‘어두운 화면에서 색 뒤집기’를 켭니다. 밝은 화면, 인쇄, 내보내기에서는 원래 색으로 나옵니다.': {
    en: 'If a drawing or table image with a white background is too bright on a dark screen, click the image and turn on “Invert colors in dark themes” in the bar above it. Light themes, printing and exports use the original colors.',
    ja: '白い背景の図面や表の画像が暗いテーマでまぶしいときは、画像をクリックし、上に出るバーで「暗いテーマで色を反転」をオンにします。明るいテーマ、印刷、エクスポートでは元の色で出ます。',
    'zh-Hans': '白底的图纸或表格图片在深色界面中刺眼时，点按图片，在上方出现的工具条中开启“深色主题下反转颜色”。在浅色界面、打印和导出时仍为原来的颜色。',
    vi: 'Nếu ảnh bản vẽ hay bảng nền trắng quá chói trên màn hình tối, nhấn vào ảnh rồi bật “Đảo màu khi dùng chủ đề tối” trên thanh hiện phía trên. Ở chủ đề sáng, khi in và khi xuất, ảnh giữ màu gốc.'
  },
  '마크다운 원문': { en: 'Markdown source', ja: 'Markdownソース', 'zh-Hans': 'Markdown 源代码', vi: 'Mã nguồn Markdown' },
  '{{source_mode}}로 원문을 직접 고칩니다. 다시 누르면 돌아옵니다.': {
    en: 'Press {{source_mode}} to edit the source directly. Press it again to go back.',
    ja: '{{source_mode}}でソースを直接編集します。もう一度押すと戻ります。',
    'zh-Hans': '按 {{source_mode}} 直接编辑源代码。再按一次返回。',
    vi: 'Nhấn {{source_mode}} để sửa trực tiếp mã nguồn. Nhấn lại để quay về.'
  },
  '정리하고 찾기': { en: 'Organize and find', ja: '整理と検索', 'zh-Hans': '整理和查找', vi: 'Sắp xếp và tìm kiếm' },
  '사이드바에서 프로젝트를 만들고 기록을 끌어 놓습니다. 태그는 `업무/개발`처럼 빗금으로 계층을 나눕니다.': {
    en: 'Create projects in the sidebar and drag notes into them. Use a slash to nest tags, as in `work/development`.',
    ja: 'サイドバーでプロジェクトを作り、ノートをドラッグして入れます。タグは`業務/開発`のようにスラッシュで階層を分けます。',
    'zh-Hans': '在侧边栏创建项目，并将笔记拖入其中。标签用斜杠分层，如`工作/开发`。',
    vi: 'Tạo dự án ở thanh bên rồi kéo ghi chú vào. Thẻ phân cấp bằng dấu gạch chéo, như `công việc/phát triển`.'
  },
  '태그 묶기': { en: 'Group tags', ja: 'タグをまとめる', 'zh-Hans': '归组标签', vi: 'Gom thẻ' },
  '사이드바에서 태그를 끌어 다른 태그 위에 놓으면 그 아래로 들어갑니다. 태그 메뉴의 ‘다른 태그 아래로 묶기’에서도 고를 수 있고, ‘맨 위로 꺼내기’로 다시 꺼냅니다. 하위 태그도 함께 옮기고, 그 태그로 거르던 스마트 폴더와 보기도 따라갑니다.': {
    en: 'Drag a tag onto another tag in the sidebar to put it underneath. You can also use “Group under another tag” in the tag menu, and “Move to top level” to take it out again. Nested tags move along, and smart folders and views that filter by the tag follow.',
    ja: 'サイドバーでタグを別のタグの上にドロップすると、その下に入ります。タグのメニューの「別のタグの下にまとめる」でも選べ、「最上位に移動」で取り出します。下位のタグも一緒に移り、そのタグで絞り込んでいたスマートフォルダーとビューも追従します。',
    'zh-Hans': '在侧边栏将标签拖到另一个标签上，就会归到其下。也可以在标签菜单中选择“归到其他标签下”，并用“移到顶层”再取出。子标签会一起移动，按该标签筛选的智能文件夹和视图也会随之更新。',
    vi: 'Kéo một thẻ thả lên thẻ khác ở thanh bên để đưa nó xuống dưới. Cũng có thể chọn “Gom vào dưới thẻ khác” trong menu của thẻ, và “Chuyển lên cấp cao nhất” để đưa ra lại. Thẻ con chuyển theo, thư mục thông minh và chế độ xem lọc theo thẻ đó cũng được cập nhật.'
  },
  '기록 메뉴에서 ‘다른 기록과 합치기’를 누르거나, 목록에서 여러 개를 고르고 ‘합치기’를 누릅니다. 맨 위에 놓은 기록이 남고, 나머지는 그 끝에 차례로 붙은 뒤 휴지통으로 갑니다. 태그, 첨부, 알림, 하위 기록도 옮기고, 합친 기록을 가리키던 링크는 남은 기록으로 바꿉니다. 바로 실행 취소할 수 있습니다.': {
    en: 'Click “Merge with another note” in a note’s menu, or select several notes in a list and click “Merge”. The note at the top stays, and the others are added to its end in order and moved to the Trash. Tags, attachments, reminders and notes inside move too, and links to the merged notes point to the remaining note. You can undo it right away.',
    ja: 'ノートのメニューで「別のノートと結合」をクリックするか、一覧で複数選んで「結合」をクリックします。一番上に置いたノートが残り、ほかはその末尾に順に付いてからゴミ箱に移ります。タグ、添付ファイル、リマインダー、下位のノートも移し、結合したノートへのリンクは残ったノートに変えます。すぐに元に戻せます。',
    'zh-Hans': '在笔记菜单中点按“与其他笔记合并”，或在列表中选择多条后点按“合并”。排在最上面的笔记保留，其余依次接在其后并移到回收站。标签、附件、提醒和子笔记也会移动，指向被合并笔记的链接会改为指向保留的笔记。可以立即撤销。',
    vi: 'Nhấn “Gộp với ghi chú khác” trong menu của ghi chú, hoặc chọn nhiều ghi chú trong danh sách rồi nhấn “Gộp”. Ghi chú đặt trên cùng được giữ lại, các ghi chú khác lần lượt nối vào cuối rồi vào Thùng rác. Thẻ, tệp đính kèm, lời nhắc và ghi chú con cũng được chuyển, liên kết tới các ghi chú đã gộp đổi sang ghi chú còn lại. Có thể hoàn tác ngay.'
  },
  '{{global_search}}로 제목과 본문을 함께 찾습니다. `project:이름`, `tag:이름`, `after:2026-01-01`, `before:2026-02-01`을 섞어 쓸 수 있습니다. `프로젝트:`, `태그:`, `부터:`, `까지:`처럼 한글로 적어도 됩니다. 빼고 싶은 낱말은 `-초안`처럼 앞에 빼기를 붙입니다. 프로젝트로 좁히면 하위 프로젝트도 함께 찾습니다. 세 글자 이상인 한글 낱말은 띄어쓰기가 달라도 찾습니다. `견적서검토`로 ‘견적서 검토’가 나옵니다. 적은 그대로만 찾으려면 `"견적서검토"`처럼 따옴표로 묶습니다.': {
    en: 'Press {{global_search}} to search titles and text together. You can combine `project:name`, `tag:name`, `after:2026-01-01` and `before:2026-02-01`. Put a minus before a word to leave it out, as in `-draft`. Limiting to a project includes its subprojects. Korean words of three or more letters are found even when the spacing differs. To find exactly what you typed, put it in quotation marks, as in `"quote review"`.',
    ja: '{{global_search}}でタイトルと本文を一緒に検索します。`project:名前`、`tag:名前`、`after:2026-01-01`、`before:2026-02-01`を組み合わせられます。除きたい単語は`-下書き`のように前にマイナスを付けます。プロジェクトで絞り込むと、サブプロジェクトも一緒に検索します。3文字以上のハングルの単語は、空白の位置が違っても見つかります。書いたとおりにだけ探すには、`"見積書 確認"`のように引用符で囲みます。',
    'zh-Hans': '按 {{global_search}} 同时搜索标题和正文。可以组合使用`project:名称`、`tag:名称`、`after:2026-01-01`、`before:2026-02-01`。要排除的词前加减号，如`-草稿`。限定项目时也会搜索子项目。三个字以上的韩文词语即使空格不同也能找到。要只按原样查找，请用引号括起来，如`"报价单 审核"`。',
    vi: 'Nhấn {{global_search}} để tìm cả tiêu đề và nội dung. Có thể kết hợp `project:tên`, `tag:tên`, `after:2026-01-01`, `before:2026-02-01`. Từ muốn loại trừ thì thêm dấu trừ phía trước, như `-nháp`. Khi giới hạn theo dự án, dự án con cũng được tìm. Từ tiếng Hàn từ ba chữ trở lên vẫn tìm được dù cách viết khoảng trắng khác nhau. Muốn tìm đúng như đã viết, đặt trong dấu ngoặc kép, như `"duyệt báo giá"`.'
  },
  '찾은 자리로 가기': { en: 'Jump to the match', ja: '見つけた場所へ移動', 'zh-Hans': '跳到找到的位置', vi: 'Đến chỗ tìm thấy' },
  '검색 결과를 열면 찾은 낱말이 있는 곳으로 바로 갑니다. [[Enter]]를 누르면 다음 자리로, [[Esc]]를 누르면 찾기를 닫습니다. 할 일, 정한 것, 오른쪽 패널의 링크를 눌러도 그 줄로 가고, 잠깐 색으로 표시합니다.': {
    en: 'Opening a search result takes you straight to the word. Press [[Enter]] for the next match and [[Esc]] to close the search. Clicking a task, a decision or a link in the right panel also takes you to its line, which is highlighted for a moment.',
    ja: '検索結果を開くと、見つかった単語の場所に直接移動します。[[Enter]]を押すと次の場所へ移り、[[Esc]]を押すと検索を閉じます。タスク、決定事項、右のパネルのリンクをクリックしてもその行に移動し、少しの間色で示します。',
    'zh-Hans': '打开搜索结果会直接跳到找到的词。按 [[Enter]] 到下一处，按 [[Esc]] 关闭查找。点按待办、决定事项或右侧面板中的链接，也会跳到相应的行，并短暂以颜色标示。',
    vi: 'Mở kết quả tìm kiếm là đến thẳng chỗ có từ đó. Nhấn [[Enter]] để đến chỗ tiếp theo, [[Esc]] để đóng tìm kiếm. Nhấn vào việc cần làm, quyết định hay liên kết ở bảng bên phải cũng đến đúng dòng, và dòng đó được tô màu trong giây lát.'
  },
  '보던 자리에서 다시 열기': { en: 'Reopen where you left off', ja: '見ていた場所から開き直す', 'zh-Hans': '从上次的位置重新打开', vi: 'Mở lại chỗ đang xem' },
  '긴 기록을 보다가 탭을 닫거나 앱을 꺼도, 다시 열면 보던 줄이 맨 위에 나옵니다. 30일 동안 본 기록 200개까지 기억합니다. 오늘 일지는 늘 처음부터 열립니다. 보던 자리는 이 컴퓨터에만 남습니다.': {
    en: 'If you close a tab or the app while reading a long note, the line you were on is at the top when you open it again. Up to 200 notes viewed in the past 30 days are remembered. Today’s journal always opens from the beginning. The position is kept only on this computer.',
    ja: '長いノートを見ている途中でタブやアプリを閉じても、開き直すと見ていた行が一番上に出ます。30日間に見たノートを200件まで覚えます。今日の日誌はいつも最初から開きます。見ていた場所はこのパソコンにだけ残ります。',
    'zh-Hans': '阅读长笔记时即使关闭标签页或应用，再次打开时也会从上次看到的行开始。最多记住 30 天内看过的 200 条笔记。今日日志始终从头打开。位置只保存在此电脑上。',
    vi: 'Dù đóng tab hay ứng dụng khi đang xem ghi chú dài, lần mở sau dòng đang xem sẽ nằm trên cùng. Ứng dụng nhớ tối đa 200 ghi chú đã xem trong 30 ngày. Nhật ký hôm nay luôn mở từ đầu. Vị trí chỉ được lưu trên máy tính này.'
  },
  '명령 팔레트에서 ‘여러 기록에서 바꾸기’를 실행합니다. 바뀔 곳을 먼저 보고 뺄 기록을 고릅니다. 링크와 첨부의 주소, 잠근 기록, 휴지통은 바꾸지 않습니다. 바뀐 문단을 가리키는 문단 링크는 함께 고칩니다. 바꾸기 전 본문은 버전 기록에 남고, 바로 실행 취소할 수 있습니다.': {
    en: 'Run “Replace in several notes” from the command palette. See what will change first and leave out notes you don’t want. Link and attachment addresses, locked notes and the Trash aren’t changed. Links to changed paragraphs are updated. The earlier text stays in the version history, and you can undo it right away.',
    ja: 'コマンドパレットで「複数のノートで置換」を実行します。変わる場所を先に見て、除くノートを選びます。リンクと添付ファイルのアドレス、ロックしたノート、ゴミ箱は変えません。変わった段落へのリンクは一緒に直します。置換前の本文は版の履歴に残り、すぐに元に戻せます。',
    'zh-Hans': '在命令面板中执行“在多条笔记中替换”。先查看将要替换的位置，并选择要排除的笔记。链接和附件的地址、锁定的笔记和回收站不会改变。指向被改段落的链接会一并更新。替换前的正文保留在版本历史中，可以立即撤销。',
    vi: 'Chạy “Thay trong nhiều ghi chú” từ bảng lệnh. Xem trước những chỗ sẽ thay rồi bỏ ra các ghi chú không muốn. Địa chỉ liên kết và tệp đính kèm, ghi chú đã khóa và Thùng rác không bị thay. Liên kết trỏ tới đoạn văn đã đổi được sửa theo. Nội dung trước khi thay nằm trong lịch sử phiên bản, và có thể hoàn tác ngay.'
  },
  '할 일 여러 개 바꾸기': { en: 'Change several tasks at once', ja: '複数のタスクを変更', 'zh-Hans': '批量更改待办', vi: 'Đổi nhiều việc cùng lúc' },
  '할 일 왼쪽의 손잡이를 누르면 고릅니다. 하나를 고른 뒤 [[Shift]]를 누른 채 다른 할 일을 누르면 그 사이를 모두 고릅니다. 아래에 나오는 막대에서 날짜, 시간, 맡긴 사람을 한 번에 바꾸거나 끝냅니다. 손잡이를 끌거나 [[Alt+↑]]와 [[Alt+↓]]로 순서를 바꿉니다.': {
    en: 'Click the handle to the left of a task to select it. Then hold [[Shift]] and click another task to select everything in between. In the bar at the bottom, change the date, time or assignee of all of them at once, or finish them. Drag the handle or press [[Alt+↑]] and [[Alt+↓]] to change the order.',
    ja: 'タスクの左のハンドルをクリックすると選択します。1つ選んでから[[Shift]]を押しながら別のタスクをクリックすると、その間をすべて選択します。下に出るバーで日付、時刻、担当者をまとめて変えるか、完了にします。ハンドルをドラッグするか、[[Alt+↑]]と[[Alt+↓]]で順番を変えます。',
    'zh-Hans': '点按待办左侧的手柄即可选择。选择一项后按住 [[Shift]] 点按另一项，可选中其间的所有待办。在下方出现的工具条中可一次更改日期、时间、负责人或全部完成。拖动手柄或按 [[Alt+↑]] 和 [[Alt+↓]] 可更改顺序。',
    vi: 'Nhấn tay nắm bên trái việc để chọn. Chọn một việc rồi giữ [[Shift]] và nhấn việc khác để chọn tất cả ở giữa. Trên thanh hiện bên dưới, đổi ngày, giờ, người phụ trách cùng lúc hoặc đánh dấu xong. Kéo tay nắm hoặc nhấn [[Alt+↑]] và [[Alt+↓]] để đổi thứ tự.'
  },
  '프로젝트 요약': { en: 'Project summary', ja: 'プロジェクトの概要', 'zh-Hans': '项目摘要', vi: 'Tóm tắt dự án' },
  '프로젝트 화면 위에 할 일을 얼마나 끝냈는지와 남은 일, 다음 마감, 최근에 정한 것이 보입니다. 다음 마감에는 지난 일이 먼저 나오고, 거기서 바로 끝낼 수 있습니다. ‘진행 상황 보고서’를 누르면 그 프로젝트만 담은 보고서를 엽니다.': {
    en: 'The top of a project page shows how much is done, what’s left, the next due dates and recent decisions. Overdue tasks come first among the next due dates, and you can finish them right there. Click “Progress report” to open a report for that project only.',
    ja: 'プロジェクト画面の上に、タスクの進み具合、残り、次の期限、最近の決定事項が表示されます。次の期限には過ぎたタスクが先に出て、そこですぐに完了にできます。「進捗レポート」をクリックすると、そのプロジェクトだけのレポートを開きます。',
    'zh-Hans': '项目页面上方显示待办的完成程度、剩余事项、下一个截止日期和最近的决定。截止日期中先列出逾期的待办，可直接在那里完成。点按“进度报告”可打开只含该项目的报告。',
    vi: 'Phía trên trang dự án hiện đã xong bao nhiêu việc, việc còn lại, hạn sắp tới và các quyết định gần đây. Trong hạn sắp tới, việc quá hạn hiện trước và có thể đánh dấu xong ngay tại đó. Nhấn “Báo cáo tiến độ” để mở báo cáo chỉ gồm dự án đó.'
  },
  '주간 시간표': { en: 'Weekly timetable', ja: '週間タイムテーブル', 'zh-Hans': '周时间表', vi: 'Thời gian biểu tuần' },
  '달력 위쪽에서 ‘월’, ‘주’, ‘일’을 고릅니다. 주와 일에서는 회의와 할 일을 끌어 요일과 시간을 옮깁니다. 키보드로는 [[Alt+↑]]와 [[Alt+↓]]로 30분씩, [[Alt+←]]와 [[Alt+→]]로 하루씩 옮깁니다.': {
    en: 'Choose “Month”, “Week” or “Day” above the calendar. In Week and Day, drag meetings and tasks to change their day and time. With the keyboard, [[Alt+↑]] and [[Alt+↓]] move them by 30 minutes, and [[Alt+←]] and [[Alt+→]] by a day.',
    ja: 'カレンダーの上で「月」「週」「日」を選びます。週と日では、会議とタスクをドラッグして曜日と時刻を変えます。キーボードでは[[Alt+↑]]と[[Alt+↓]]で30分ずつ、[[Alt+←]]と[[Alt+→]]で1日ずつ動かします。',
    'zh-Hans': '在日历上方选择“月”“周”或“日”。在周和日视图中，可拖动会议和待办更改日期和时间。用键盘时，[[Alt+↑]] 和 [[Alt+↓]] 每次移动 30 分钟，[[Alt+←]] 和 [[Alt+→]] 每次移动一天。',
    vi: 'Chọn “Tháng”, “Tuần” hoặc “Ngày” phía trên lịch. Ở Tuần và Ngày, kéo cuộc họp và việc cần làm để đổi ngày và giờ. Bằng bàn phím, [[Alt+↑]] và [[Alt+↓]] dời mỗi lần 30 phút, [[Alt+←]] và [[Alt+→]] dời mỗi lần một ngày.'
  },
  '달력의 주차': { en: 'Week numbers in the calendar', ja: 'カレンダーの週番号', 'zh-Hans': '日历中的周数', vi: 'Số tuần trong lịch' },
  '달력 위쪽의 ‘달력에 보일 것’에서 ‘주차 보이기’를 고르면 줄마다 몇 주차인지 나옵니다. 숫자를 누르면 그 주를 봅니다. 오늘 화면, 타임라인, 주간 보고서에도 보입니다.': {
    en: 'Choose “Show week numbers” under “Show on calendar” above the calendar, and each row shows its week number. Click a number to see that week. It’s also shown on the Today page, the timeline and the weekly report.',
    ja: 'カレンダーの上の「カレンダーに表示するもの」で「週番号を表示」を選ぶと、行ごとに第何週かが表示されます。番号をクリックするとその週を見られます。今日の画面、タイムライン、週間レポートにも表示されます。',
    'zh-Hans': '在日历上方的“日历中显示的内容”中选择“显示周数”，每一行会显示是第几周。点按数字可查看那一周。今日页面、时间轴和周报中也会显示。',
    vi: 'Chọn “Hiện số tuần” trong “Hiện trên lịch” phía trên lịch, mỗi hàng sẽ hiện số tuần. Nhấn vào số để xem tuần đó. Số tuần cũng hiện ở trang Hôm nay, dòng thời gian và báo cáo tuần.'
  },
  '설정의 ‘일반’에 있는 ‘1주차 기준’에서 이번 주 숫자가 회사와 같은 줄을 고릅니다. 같은 것이 없으면 ‘회사 기준에 맞추기’를 고르고 이번 주가 몇 주차인지 적습니다. 해가 바뀌면 앞 해와 같은 때로 짐작하고 밑줄로 알립니다. 달력에서 그 숫자 옆의 ‘짐작’을 누르면 바로 고칩니다. 템플릿의 `{{주차}}`도 이 기준을 따르고, 이미 적은 글은 바뀌지 않습니다.': {
    en: 'Under “Week 1 rule” in “General” in Settings, choose the line whose number for this week matches your company. If none matches, choose “Match your company’s week numbers” and enter which week this is. When the year changes, the app estimates the start from the year before and underlines the number. Click “Estimated” next to that number in the calendar to correct it right away. `{{week}}` in templates follows this rule too, and text already written doesn’t change.',
    ja: '設定の「一般」の「第1週の基準」で、今週の番号が会社と同じ行を選びます。同じものがなければ「会社の基準に合わせる」を選び、今週が第何週かを入力します。年が変わると前の年と同じ時期と推定し、下線で知らせます。カレンダーでその番号の横の「推定」をクリックするとすぐに直せます。テンプレートの`{{week}}`もこの基準に従い、書いてある文章は変わりません。',
    'zh-Hans': '在设置“常规”的“第1周的标准”中，选择本周周数与公司一致的一行。如果都不一致，请选择“与公司标准保持一致”并填写本周是第几周。跨年后会按上一年的时间推测，并以下划线提示。在日历中点按该数字旁的“推测”即可立即更正。模板中的`{{week}}`也遵循此标准，已写下的内容不会改变。',
    vi: 'Trong “Cách tính tuần 1” ở mục “Chung” của Cài đặt, chọn dòng có số của tuần này giống với công ty. Nếu không có dòng nào giống, chọn “Theo cách tính của công ty” rồi nhập tuần này là tuần mấy. Khi sang năm mới, ứng dụng ước tính theo thời điểm của năm trước và gạch chân số đó. Nhấn “Ước tính” cạnh số trong lịch để sửa ngay. `{{week}}` trong mẫu cũng theo cách tính này, nội dung đã viết không thay đổi.'
  },
  '달력의 공휴일': { en: 'Holidays in the calendar', ja: 'カレンダーの祝日', 'zh-Hans': '日历中的公共假日', vi: 'Ngày lễ trong lịch' },
  '달력에 공휴일과 대체공휴일, 회사 쉬는 날을 표시합니다. 선거일과 임시공휴일은 해마다 달라 나오지 않으니 회사 쉬는 날로 더하세요. 달력 위쪽의 ‘달력에 보일 것’에서 끌 수 있고, 꺼도 영업일은 똑같이 셉니다. 어느 나라의 공휴일인지는 설정 ‘일반’의 ‘공휴일의 나라’에서 고릅니다.': {
    en: 'The calendar shows public holidays, substitute holidays and company days off. Election days and temporary holidays differ each year and aren’t included, so add them as company days off. You can turn them off under “Show on calendar” above the calendar; working days are counted the same either way. Choose the country in “Public holidays of” under “General” in Settings.',
    ja: 'カレンダーに祝日と振替休日、会社の休日を表示します。選挙日と臨時の祝日は年ごとに違うため表示されません。会社の休日として追加してください。カレンダーの上の「カレンダーに表示するもの」でオフにできます。オフにしても営業日は同じように数えます。どの国の祝日かは、設定の「一般」の「祝日の国」で選びます。',
    'zh-Hans': '日历中显示公共假日、补休日和公司休息日。选举日和临时公共假日每年不同，不会显示，请作为公司休息日添加。可在日历上方的“日历中显示的内容”中关闭，关闭后工作日的计算不变。使用哪个国家的假日，可在设置“常规”的“公共假日所属国家”中选择。',
    vi: 'Lịch hiện ngày lễ, ngày nghỉ bù và ngày nghỉ của công ty. Ngày bầu cử và ngày nghỉ lễ đột xuất thay đổi hằng năm nên không có sẵn; hãy thêm chúng làm ngày nghỉ của công ty. Có thể tắt trong “Hiện trên lịch” phía trên lịch; dù tắt, ngày làm việc vẫn được tính như cũ. Chọn nước ở “Ngày lễ của nước” trong mục “Chung” của Cài đặt.'
  },
  '설정의 ‘일반’에 있는 ‘회사 쉬는 날’에서 한 해 달력의 날을 누르거나 끌어서 정합니다. 이름을 적고, 창립기념일처럼 해마다 쉬는 날이면 ‘해마다’를 켭니다. 공휴일에 일하는 회사라면 그 공휴일을 누르고 ‘일합니다’를 고릅니다. 달력에서도 날을 고르고 날짜 옆의 단추로 바로 정합니다. 달마다 영업일이 며칠인지 함께 보입니다. 정한 것은 두 컴퓨터 맞추기로 다른 컴퓨터에도 갑니다.': {
    en: 'Under “Company days off” in “General” in Settings, click or drag days in the year calendar. Enter a name, and turn on “Every year” for days that repeat, such as the company anniversary. If your company works on a public holiday, click it and choose “Working day”. You can also select a day in the calendar and set it with the button next to the date. The number of working days in each month is shown alongside. What you set also goes to your other computer through sync.',
    ja: '設定の「一般」の「会社の休日」で、1年のカレンダーの日をクリックするかドラッグして決めます。名前を書き、創立記念日のように毎年休む日なら「毎年」をオンにします。祝日に働く会社なら、その祝日をクリックして「出勤」を選びます。カレンダーでも日を選び、日付の横のボタンですぐに決められます。月ごとの営業日数も一緒に表示します。決めた内容は2台のパソコンの同期でもう1台にも届きます。',
    'zh-Hans': '在设置“常规”的“公司休息日”中，点按或拖动全年日历中的日期来设定。填写名称，若像公司成立纪念日那样每年都休息，请开启“每年”。公司在公共假日上班时，点按该假日并选择“上班”。也可以在日历中选择日期，用日期旁的按钮直接设定。同时显示每月有多少个工作日。设定的内容会通过同步两台电脑传到另一台电脑。',
    vi: 'Trong “Ngày nghỉ của công ty” ở mục “Chung” của Cài đặt, nhấn hoặc kéo qua các ngày trên lịch cả năm để đặt. Nhập tên, nếu năm nào cũng nghỉ như ngày thành lập công ty thì bật “Hằng năm”. Nếu công ty làm việc vào ngày lễ, nhấn ngày lễ đó rồi chọn “Làm việc”. Trong lịch cũng có thể chọn ngày và đặt ngay bằng nút cạnh ngày. Số ngày làm việc của mỗi tháng cũng được hiện. Nội dung đã đặt cũng sang máy tính kia qua đồng bộ.'
  },
  '첨부 파일 모아 보기': { en: 'See all attachments', ja: '添付ファイルをまとめて見る', 'zh-Hans': '集中查看附件', vi: 'Xem tất cả tệp đính kèm' },
  '사이드바 아래의 ‘정한 것, 파일, 통계’에서 ‘파일’을 고릅니다. 그림, PDF, 글 파일, 영상과 소리를 앱 안에서 보고, 연 채로 [[←]]와 [[→]]를 누르면 앞뒤 파일로 넘어갑니다.': {
    en: 'Choose “Files” under “Decisions, files, stats” at the bottom of the sidebar. View images, PDFs, text files, videos and audio inside the app; while one is open, [[←]] and [[→]] move to the previous and next file.',
    ja: 'サイドバーの下の「決定、ファイル、統計」で「ファイル」を選びます。画像、PDF、テキストファイル、動画と音声をアプリの中で見られ、開いたまま[[←]]と[[→]]を押すと前後のファイルに移ります。',
    'zh-Hans': '在侧边栏下方的“决定事项、文件、统计”中选择“文件”。可在应用内查看图片、PDF、文本文件、视频和音频；打开后按 [[←]] 和 [[→]] 可切换到前后的文件。',
    vi: 'Chọn “Tệp” trong “Quyết định, tệp, v.v.” ở dưới thanh bên. Xem ảnh, PDF, tệp văn bản, video và âm thanh ngay trong ứng dụng; khi đang mở, nhấn [[←]] và [[→]] để sang tệp trước và sau.'
  },
  '지운 기록은 휴지통에 남습니다. 제목 아래에 첫 글이 보이고, 위쪽의 찾기로 제목과 앞부분에서 찾습니다. 비우는 기간은 설정의 ‘데이터’에서 정합니다. 지운 첨부 파일은 30일 동안 휴지통의 ‘첨부 파일’에 남고, ‘복원’을 누르면 있던 기록에 다시 붙습니다.': {
    en: 'Deleted notes stay in the Trash. The first words are shown below the title, and the search at the top looks in titles and beginnings. Set how long to keep them under “Data” in Settings. Deleted attachments stay under “Attachments” in the Trash for 30 days, and “Restore” puts them back in the note they came from.',
    ja: '削除したノートはゴミ箱に残ります。タイトルの下に最初の文が表示され、上の検索でタイトルと最初の部分から探せます。空にするまでの期間は設定の「データ」で決めます。削除した添付ファイルは30日間、ゴミ箱の「添付ファイル」に残り、「復元」をクリックすると元のノートに戻ります。',
    'zh-Hans': '删除的笔记会留在回收站。标题下方显示开头的文字，上方的查找可在标题和开头部分中查找。清空周期在设置的“数据”中设定。删除的附件会在回收站的“附件”中保留 30 天，点按“恢复”即可重新附加到原来的笔记。',
    vi: 'Ghi chú đã xóa nằm lại trong Thùng rác. Những chữ đầu hiện dưới tiêu đề, và ô tìm ở phía trên tìm trong tiêu đề và phần đầu. Thời gian dọn sạch đặt trong mục “Dữ liệu” của Cài đặt. Tệp đính kèm đã xóa nằm trong “Tệp đính kèm” của Thùng rác 30 ngày, nhấn “Khôi phục” để đính lại vào ghi chú cũ.'
  },
  '지운 것 되돌리기': { en: 'Undo a deletion', ja: '削除を元に戻す', 'zh-Hans': '撤销删除', vi: 'Hoàn tác khi xóa' },
  '첨부 파일, 프로젝트, 속성을 지우면 화면 아래 알림에서 ‘실행 취소’로 되돌립니다. 프로젝트를 지우면 그 프로젝트에만 있는 속성 값도 함께 지워지므로 지우기 전에 알려 줍니다. 다른 기록도 쓰는 첨부 파일은 지우지 않고 목록에서만 뺍니다.': {
    en: 'When you delete an attachment, a project or a property, use “Undo” in the message at the bottom of the screen to bring it back. Deleting a project also deletes property values that exist only in it, so you’re told before you delete. An attachment that other notes also use is only taken off the list, not deleted.',
    ja: '添付ファイル、プロジェクト、プロパティを削除したときは、画面の下の通知の「元に戻す」で戻します。プロジェクトを削除すると、そのプロジェクトだけにあるプロパティの値も消えるため、削除の前に知らせます。ほかのノートも使っている添付ファイルは削除せず、一覧から外すだけです。',
    'zh-Hans': '删除附件、项目或属性后，可在屏幕下方的提示中用“撤销”恢复。删除项目时，只存在于该项目中的属性值也会一并删除，因此删除前会提示。其他笔记也在使用的附件不会删除，只从列表中移除。',
    vi: 'Khi xóa tệp đính kèm, dự án hay thuộc tính, dùng “Hoàn tác” trong thông báo ở cuối màn hình để lấy lại. Xóa dự án cũng xóa các giá trị thuộc tính chỉ có trong dự án đó, nên ứng dụng báo trước khi xóa. Tệp đính kèm mà ghi chú khác cũng dùng thì không bị xóa, chỉ bỏ khỏi danh sách.'
  },
  '같은 이름의 프로젝트': { en: 'Projects with the same name', ja: '同じ名前のプロジェクト', 'zh-Hans': '同名的项目', vi: 'Dự án trùng tên' },
  '두 컴퓨터를 처음 맞추면 이름이 같은 프로젝트가 둘 생길 수 있습니다. 한쪽 프로젝트의 기록을 목록에서 모두 고르고 아래에 나오는 막대의 ‘프로젝트’에서 다른 쪽을 고릅니다. 그런 다음 빈 프로젝트를 지우세요.': {
    en: 'When you sync two computers for the first time, you may get two projects with the same name. In the list, select all the notes of one project and choose the other one under “Project” in the bar at the bottom. Then delete the empty project.',
    ja: '2台のパソコンを初めて同期すると、同じ名前のプロジェクトが2つできることがあります。片方のプロジェクトのノートを一覧ですべて選び、下に出るバーの「プロジェクト」でもう片方を選びます。そのあと空のプロジェクトを削除してください。',
    'zh-Hans': '首次同步两台电脑时，可能会出现两个同名的项目。在列表中选中其中一个项目的全部笔记，在下方工具条的“项目”中选择另一个，然后删除空项目。',
    vi: 'Khi đồng bộ hai máy tính lần đầu, có thể có hai dự án trùng tên. Trong danh sách, chọn tất cả ghi chú của một dự án rồi chọn dự án kia trong “Dự án” trên thanh bên dưới. Sau đó xóa dự án trống.'
  },
  '빠른 메모와 알림': { en: 'Quick note and reminders', ja: 'クイックメモとリマインダー', 'zh-Hans': '快速笔记和提醒', vi: 'Ghi chú nhanh và lời nhắc' },
  '다른 앱을 쓰는 중에도 {{v5_global_capture_shortcut}}을 누르면 작은 창이 열립니다. 오늘 일지에 덧붙이거나, 한 줄에 하나씩 할 일로 넣거나, 새 기록으로 저장합니다. [[Ctrl+Enter]]로 저장하고, 오늘 일지에 넣도록 골라 두었어도 [[Ctrl+Shift+Enter]]를 누르면 새 기록으로 저장합니다. [[Esc]]로 닫아도 쓰던 내용은 남습니다.': {
    en: 'Press {{v5_global_capture_shortcut}} while using another app to open a small window. Add to today’s journal, add tasks one per line, or save as a new note. Save with [[Ctrl+Enter]]; even when today’s journal is selected, [[Ctrl+Shift+Enter]] saves as a new note. If you close it with [[Esc]], what you were writing is kept.',
    ja: 'ほかのアプリを使っているときでも{{v5_global_capture_shortcut}}を押すと小さなウィンドウが開きます。今日の日誌に追加するか、1行に1つずつタスクとして入れるか、新しいノートとして保存します。[[Ctrl+Enter]]で保存し、今日の日誌に入れるように選んであっても[[Ctrl+Shift+Enter]]を押すと新しいノートとして保存します。[[Esc]]で閉じても、書いていた内容は残ります。',
    'zh-Hans': '使用其他应用时，按 {{v5_global_capture_shortcut}} 也会打开一个小窗口。可以追加到今日日志、每行作为一项待办添加，或存为新笔记。按 [[Ctrl+Enter]] 保存；即使选择了放入今日日志，按 [[Ctrl+Shift+Enter]] 也会存为新笔记。按 [[Esc]] 关闭后，写到一半的内容仍会保留。',
    vi: 'Khi đang dùng ứng dụng khác, nhấn {{v5_global_capture_shortcut}} để mở một cửa sổ nhỏ. Thêm vào nhật ký hôm nay, thêm thành việc cần làm mỗi dòng một việc, hoặc lưu thành ghi chú mới. Lưu bằng [[Ctrl+Enter]]; dù đã chọn đưa vào nhật ký hôm nay, [[Ctrl+Shift+Enter]] vẫn lưu thành ghi chú mới. Đóng bằng [[Esc]] thì nội dung đang viết vẫn còn.'
  },
  '정한 시각에 운영체제 알림을 띄웁니다. 앱이 실행 중일 때 울리며, 꺼져 있던 동안 지난 알림은 다음에 앱을 켤 때 한 번 알려 줍니다. 앱이 잠겨 있으면 알림에 내용을 표시하지 않습니다.': {
    en: 'Shows a system notification at the time you set. It works while the app is running; reminders missed while it was closed are shown once the next time you start it. When the app is locked, notifications don’t show the contents.',
    ja: '決めた時刻にシステムの通知を表示します。アプリの実行中に鳴り、終了していた間に過ぎたリマインダーは次にアプリを起動したときに一度知らせます。アプリがロックされているときは、通知に内容を表示しません。',
    'zh-Hans': '在设定的时间显示系统通知。应用运行时才会提醒，关闭期间错过的提醒会在下次启动应用时提示一次。应用锁定时，通知中不显示内容。',
    vi: 'Hiện thông báo của hệ điều hành vào giờ đã đặt. Chỉ hoạt động khi ứng dụng đang chạy; lời nhắc bị lỡ khi ứng dụng tắt sẽ được báo một lần vào lần mở sau. Khi ứng dụng bị khóa, thông báo không hiện nội dung.'
  },
  '오늘과 내일의 회의와 시간을 정한 할 일은 따로 만들지 않아도 10분 전에 알립니다. 몇 분 전에 알릴지는 설정의 ‘알림·반복’에서 바꾸거나 끕니다. 끝낸 일과 맡긴 일, 알릴 때가 지난 뒤에 적은 일은 알리지 않습니다.': {
    en: 'For meetings and timed tasks today and tomorrow, you’re notified 10 minutes before without creating a reminder. Change how many minutes before, or turn it off, under “Reminders and repeats” in Settings. Finished tasks, tasks assigned to others, and tasks written after the notice time are skipped.',
    ja: '今日と明日の会議と時刻を決めたタスクは、別に作らなくても10分前に知らせます。何分前に知らせるかは設定の「通知と繰り返し」で変えるか、オフにします。完了したタスク、任せたタスク、知らせる時刻を過ぎてから書いたタスクは知らせません。',
    'zh-Hans': '今天和明天的会议以及设定了时间的待办，无需另行创建，会提前 10 分钟提醒。提前几分钟可在设置的“提醒与重复”中更改或关闭。已完成的待办、交给他人的待办，以及在提醒时间过后才写下的待办不会提醒。',
    vi: 'Cuộc họp và việc có giờ của hôm nay và ngày mai được báo trước 10 phút mà không cần tạo lời nhắc. Đổi số phút báo trước hoặc tắt trong mục “Nhắc và lặp lại” của Cài đặt. Việc đã xong, việc đã giao và việc ghi sau giờ báo thì không được báo.'
  },
  '알림이 뜨지 않을 때': { en: 'If notifications don’t appear', ja: '通知が出ないとき', 'zh-Hans': '通知不显示时', vi: 'Khi thông báo không hiện' },
  '설정의 ‘정보’에 있는 ‘상태 확인’에서 ‘알림 시험’을 누릅니다. 설치하지 않고 쓰는 파일은 시작 메뉴에 바로가기가 있어야 알림이 뜰 수 있습니다. ‘시작 메뉴에 바로가기 만들기’를 누르고 앱을 다시 켜세요. 그래도 뜨지 않으면 윈도우 설정의 ‘알림’에서 DotMemo가 켜져 있는지 봅니다.': {
    en: 'Click “Test notification” in “Check status” under “About” in Settings. The portable file needs a shortcut in the Start menu before notifications can appear. Click “Add shortcut to Start menu” and restart the app. If they still don’t appear, check that DotMemo is turned on under “Notifications” in Windows Settings.',
    ja: '設定の「情報」の「状態の確認」で「通知をテスト」をクリックします。インストールせずに使うファイルは、スタートメニューにショートカットがないと通知を出せません。「スタートメニューにショートカットを作成」をクリックし、アプリを起動し直してください。それでも出ないときは、Windowsの設定の「通知」でDotMemoがオンになっているかを確認します。',
    'zh-Hans': '在设置“关于”的“检查状态”中点按“测试通知”。便携文件需要在“开始”菜单中有快捷方式才能显示通知。点按“在‘开始’菜单中创建快捷方式”，然后重新启动应用。如果仍不显示，请在 Windows 设置的“通知”中检查 DotMemo 是否已开启。',
    vi: 'Nhấn “Thử thông báo” ở “Kiểm tra trạng thái” trong mục “Giới thiệu” của Cài đặt. Tệp không cần cài đặt phải có lối tắt trong menu Start thì thông báo mới hiện được. Nhấn “Tạo lối tắt trong menu Start” rồi khởi động lại ứng dụng. Nếu vẫn không hiện, xem DotMemo đã bật trong “Thông báo” của Cài đặt Windows chưa.'
  },
  '템플릿과 주기를 정하면 그날 한 번 기록을 만듭니다. 컴퓨터가 꺼져 있던 날의 기록은 만들지 않습니다.': {
    en: 'Set a template and an interval, and a note is created once on that day. Notes aren’t created for days when the computer was off.',
    ja: 'テンプレートと周期を決めると、その日に一度ノートを作ります。パソコンの電源が切れていた日のノートは作りません。',
    'zh-Hans': '设定模板和周期后，会在当天创建一次笔记。电脑关机的日子不会创建。',
    vi: 'Đặt mẫu và chu kỳ, ghi chú sẽ được tạo một lần vào ngày đó. Những ngày máy tính tắt thì không tạo.'
  },
  '명령 팔레트에서 ‘집중 타이머’를 실행합니다. 25분 집중과 5분 휴식을 번갈아 재고, 네 번마다 15분 쉽니다.': {
    en: 'Run “Focus timer” from the command palette. It alternates 25 minutes of focus and 5 minutes of rest, with a 15-minute break after every fourth round.',
    ja: 'コマンドパレットで「集中タイマー」を実行します。25分の集中と5分の休憩を交互に計り、4回ごとに15分休みます。',
    'zh-Hans': '在命令面板中执行“专注计时器”。25 分钟专注和 5 分钟休息交替进行，每四轮休息 15 分钟。',
    vi: 'Chạy “Hẹn giờ tập trung” từ bảng lệnh. Xen kẽ 25 phút tập trung và 5 phút nghỉ, cứ bốn lượt thì nghỉ 15 phút.'
  },
  '화면 캡처와 주석': { en: 'Screen capture and annotations', ja: '画面キャプチャと注釈', 'zh-Hans': '截图和批注', vi: 'Chụp màn hình và chú thích' },
  '도구 화면': { en: 'Tools page', ja: 'ツール画面', 'zh-Hans': '工具页面', vi: 'Trang công cụ' },
  '사이드바의 ‘도구’를 누르면 그림과 영상을 찍고, 고치고, 남기는 차례로 보여 줍니다. ‘배경 지우기’나 ‘이름 가리고 캡처’처럼 할 일이 정해졌으면 아래의 ‘바로 하기’를 누르세요. ‘녹화에 자막 넣기’처럼 영상에 하는 일은 녹화를 고르면 편집 창이 열리면서 그 일이 바로 시작됩니다. 도구 이름 옆의 단추에서 다른 앱을 쓰는 중에도 켜는 단축키를 바로 정합니다. ‘최근 작업’에는 파일로 저장한 것과 기록에 붙인 캡처가 함께 모입니다.': {
    en: 'Click “Tools” in the sidebar to see how to take, edit and keep images and videos, in that order. When you know what you want to do, such as “Remove background” or “Capture with names redacted”, use “Quick actions” at the bottom. For things done to a video, such as “Add captions to a recording”, choose a recording and the editor opens with that job already started. The button next to each tool’s name sets the shortcut that starts it even while you’re using another app. “Recent work” gathers what you saved as files and captures attached to notes.',
    ja: 'サイドバーの「ツール」をクリックすると、画像と動画を撮り、直し、残す順に表示します。「背景を消す」や「名前を隠してキャプチャ」のようにすることが決まっていれば、下の「すぐに使う」をクリックしてください。「録画に字幕を入れる」のように動画に行う作業は、録画を選ぶと編集ウィンドウが開き、その作業がすぐ始まります。ツール名の横のボタンで、ほかのアプリを使っているときにも起動できるショートカットを直接決めます。「最近の作業」には、ファイルとして保存したものとノートに添付したキャプチャが一緒に集まります。',
    'zh-Hans': '点按侧边栏的“工具”，会按截取、编辑、保存的顺序显示图片和视频工具。已经知道要做什么时，如“去除背景”或“遮盖姓名并截图”，请点按下方的“快捷操作”。“为录屏添加字幕”等针对视频的操作，选择录屏后会打开编辑窗口并直接开始该操作。可用工具名称旁的按钮设定在使用其他应用时也能启动的快捷键。“最近的工作”中汇集了保存为文件的内容和附加到笔记的截图。',
    vi: 'Nhấn “Công cụ” ở thanh bên để xem các công cụ theo thứ tự chụp, sửa và lưu ảnh, video. Khi đã biết mình cần làm gì, như “Xóa nền” hay “Chụp và che tên”, dùng “Làm nhanh” ở phía dưới. Với việc làm trên video như “Thêm phụ đề vào bản quay”, chọn một bản quay thì cửa sổ dựng mở ra và việc đó bắt đầu ngay. Nút cạnh tên công cụ đặt phím tắt để mở công cụ cả khi đang dùng ứng dụng khác. “Việc gần đây” gom những gì đã lưu thành tệp và ảnh chụp đã đính kèm vào ghi chú.'
  },
  '고치는 길은 둘입니다. ‘간단’은 찍은 자리에서 화살표, 글, 가리기를 바로 그립니다. ‘전문가’는 그림 편집 창을 열어 레이어와 배경 지우기, 색 맞추기를 씁니다. 영상은 둘 다 동영상 편집 창에서 고치고, 여는 모드만 다릅니다. 찍은 뒤의 작은 창과 녹화를 끝낸 카드, 도구 화면에서 고릅니다.': {
    en: 'There are two ways to edit. “Simple” draws arrows, text and redactions right where you captured. “Expert” opens the image editor for layers, background removal and color adjustment. Videos are edited in the video editor either way; only the mode it opens in differs. Choose in the small window after a capture, on the card after a recording, or on the Tools page.',
    ja: '直し方は2つあります。「かんたん」は撮ったその場で矢印やテキストを描いたり、見せたくない部分を隠したりできます。「エキスパート」は画像編集ウィンドウを開き、レイヤー、背景の消去、色の調整を使います。動画はどちらも動画編集ウィンドウで直し、開くモードだけが違います。撮った後の小さなウィンドウ、録画を終えたカード、ツール画面で選びます。',
    'zh-Hans': '修改方式有两种。“简易”可在截图处直接绘制箭头、文字和遮盖。“专家”会打开图片编辑窗口，可使用图层、去除背景和颜色调整。视频都在视频编辑窗口中修改，只是打开的模式不同。可在截图后的小窗口、录屏结束后的卡片和工具页面中选择。',
    vi: 'Có hai cách sửa. “Đơn giản” vẽ mũi tên, chữ và che ngay tại chỗ vừa chụp. “Chuyên gia” mở cửa sổ sửa ảnh để dùng lớp, xóa nền và chỉnh màu. Video thì cả hai cách đều sửa trong cửa sổ dựng video, chỉ khác chế độ khi mở. Chọn ở cửa sổ nhỏ sau khi chụp, thẻ sau khi quay hoặc trang công cụ.'
  },
  '화면 찍기': { en: 'Capture the screen', ja: '画面を撮る', 'zh-Hans': '截取屏幕', vi: 'Chụp màn hình' },
  '다른 앱을 쓰는 중에도 {{v5_tool_capture_key}}를 누르면 화면이 멈추고 도구 막대가 뜹니다. 숫자 키 [[1]]~[[5]]로 ‘영역’, ‘창’, ‘전체’, ‘스크롤’, ‘자유형’을 고릅니다. ‘영역’은 끌어서 고르고, 커서 옆의 확대경으로 끝을 맞춥니다. 마지막에 쓴 방식을 기억합니다. [[Esc]]를 누르면 그만둡니다. 단축키는 설정의 ‘도구’에서 바꿉니다.': {
    en: 'Press {{v5_tool_capture_key}} even while using another app: the screen freezes and the toolbar appears. Use the number keys [[1]]–[[5]] for “Region”, “Window”, “Full screen”, “Scroll” and “Freeform”. For “Region”, drag to select and line up the edges with the magnifier next to the cursor. The last mode you used is remembered. Press [[Esc]] to cancel. Change the shortcut under “Tools” in Settings.',
    ja: 'ほかのアプリを使っているときでも{{v5_tool_capture_key}}を押すと画面が止まり、ツールバーが出ます。数字キー[[1]]~[[5]]で「領域」「ウィンドウ」「全画面」「スクロール」「自由な形」を選びます。「領域」はドラッグして選び、カーソルの横の拡大鏡で端を合わせます。最後に使った方法を覚えています。[[Esc]]を押すとやめます。ショートカットは設定の「ツール」で変えます。',
    'zh-Hans': '使用其他应用时按 {{v5_tool_capture_key}}，屏幕会定格并出现工具条。用数字键 [[1]]~[[5]] 选择“区域”“窗口”“全屏”“滚动”“自由形状”。“区域”通过拖动选择，用光标旁的放大镜对准边缘。会记住上次使用的方式。按 [[Esc]] 取消。快捷键可在设置的“工具”中更改。',
    vi: 'Khi đang dùng ứng dụng khác, nhấn {{v5_tool_capture_key}}: màn hình dừng lại và thanh công cụ hiện ra. Dùng phím số [[1]]~[[5]] để chọn “Vùng”, “Cửa sổ”, “Toàn màn hình”, “Cuộn”, “Tự do”. Với “Vùng”, kéo để chọn và căn mép bằng kính lúp cạnh con trỏ. Ứng dụng nhớ cách dùng gần nhất. Nhấn [[Esc]] để hủy. Đổi phím tắt trong mục “Công cụ” của Cài đặt.'
  },
  '막대의 다른 단추': { en: 'Other buttons on the toolbar', ja: 'ツールバーのほかのボタン', 'zh-Hans': '工具条上的其他按钮', vi: 'Các nút khác trên thanh' },
  '‘지난 자리’는 앞에서 찍은 곳을 다시 찍습니다. ‘3초 뒤’는 메뉴처럼 누르고 있어야 보이는 것을 찍을 때 씁니다. 옆의 화살표에서 5초, 10초도 고릅니다. ‘커서’를 켜면 마우스 커서도 넣습니다. ‘영역’ 옆의 화살표에서는 크기나 비율을 정합니다. 모니터가 여럿이면 ‘전체’ 옆의 화살표에서 모두 한 장으로 찍습니다.': {
    en: '“Last area” captures the same place again. “In 3 sec” is for things that show only while you hold them open, such as menus; the arrow next to it also offers 5 and 10 seconds. Turn on “Cursor” to include the mouse pointer. The arrow next to “Region” sets a size or ratio. With several monitors, the arrow next to “Full screen” captures them all in one image.',
    ja: '「前回の場所」は前に撮った場所をもう一度撮ります。「3秒後」は、メニューのように開いている間しか見えないものを撮るときに使います。横の矢印で5秒、10秒も選べます。「カーソル」をオンにするとマウスカーソルも入れます。「領域」の横の矢印では大きさや比率を決めます。モニターが複数あるときは、「全画面」の横の矢印ですべてを1枚に撮ります。',
    'zh-Hans': '“上次的位置”会再次截取上次的地方。“3 秒后”用于截取菜单等只有按住时才显示的内容，旁边的箭头还可选择 5 秒和 10 秒。开启“光标”会包含鼠标指针。“区域”旁的箭头可设定大小或比例。有多台显示器时，可在“全屏”旁的箭头中将所有屏幕截成一张。',
    vi: '“Chỗ vừa rồi” chụp lại đúng chỗ đã chụp trước đó. “Sau 3 giây” dùng để chụp những thứ chỉ hiện khi đang giữ, như menu; mũi tên bên cạnh có cả 5 giây và 10 giây. Bật “Con trỏ” để chụp cả con trỏ chuột. Mũi tên cạnh “Vùng” đặt kích thước hoặc tỷ lệ. Nếu có nhiều màn hình, mũi tên cạnh “Toàn màn hình” chụp tất cả thành một ảnh.'
  },
  '키보드로 고르기': { en: 'Select with the keyboard', ja: 'キーボードで選ぶ', 'zh-Hans': '用键盘选择', vi: 'Chọn bằng bàn phím' },
  '화살표로 옮기고 [[Enter]]로 시작과 끝을 정합니다. [[Shift]]를 함께 누르면 10점씩 갑니다. ‘영역’에서 [[Space]]를 누르면 그 화면 전체를 고릅니다. [[Tab]]을 누르면 막대로 갑니다.': {
    en: 'Move with the arrow keys and press [[Enter]] to set the start and the end. Hold [[Shift]] to move 10 pixels at a time. In “Region”, [[Space]] selects that whole screen. [[Tab]] moves to the toolbar.',
    ja: '矢印キーで動かし、[[Enter]]で始まりと終わりを決めます。[[Shift]]と一緒に押すと10ピクセルずつ動きます。「領域」で[[Space]]を押すとその画面全体を選びます。[[Tab]]を押すとツールバーに移ります。',
    'zh-Hans': '用方向键移动，按 [[Enter]] 确定起点和终点。同时按 [[Shift]] 每次移动 10 像素。在“区域”中按 [[Space]] 会选中整个屏幕。按 [[Tab]] 可移到工具条。',
    vi: 'Di chuyển bằng phím mũi tên và nhấn [[Enter]] để đặt điểm đầu và điểm cuối. Giữ [[Shift]] để đi mỗi lần 10 điểm ảnh. Ở “Vùng”, nhấn [[Space]] để chọn cả màn hình đó. Nhấn [[Tab]] để sang thanh công cụ.'
  },
  '한 화면에 다 들어오지 않는 표나 글을 그림 한 장으로 찍습니다. 막대에서 ‘스크롤’을 고르고 내용이 움직이는 곳만 끌어서 고른 뒤, 마우스로 직접 천천히 내립니다. 앱이 대신 내리지는 않습니다. 다 내렸으면 ‘끝내기’나 캡처 단축키를 누릅니다. 이어지는 곳을 놓치면 알려 주니, 조금 올렸다가 다시 내리세요. 끝내 이어지지 않은 곳은 그림에 띠로 표시합니다. 번호도 없이 똑같은 줄만 이어지는 표는 얼마나 내렸는지 알 수 없습니다. 높이 30,000점까지 찍고, 넓게 고르면 그보다 먼저 멈춥니다.': {
    en: 'Captures a table or text that doesn’t fit on one screen as a single image. Choose “Scroll” on the toolbar, drag over only the part that moves, then scroll down slowly yourself with the mouse. The app doesn’t scroll for you. When you reach the end, click “Finish” or press the capture shortcut. If it loses track you’re told, so scroll up a little and down again. Places that couldn’t be joined are marked with a band in the image. In a table of identical rows without numbers, the app can’t tell how far you scrolled. It captures up to 30,000 pixels in height and stops sooner if the area is wide.',
    ja: '1画面に入りきらない表や文章を1枚の画像に撮ります。ツールバーで「スクロール」を選び、内容が動く部分だけをドラッグして選んだら、マウスを使って自分でゆっくり下にスクロールします。アプリが代わりにスクロールすることはありません。最後までスクロールしたら「終了」をクリックするか、キャプチャのショートカットを押します。つながる場所を見失うと知らせるので、少し上に戻してからもう一度スクロールしてください。最後までつながらなかった場所は、画像に帯で示します。番号もなく同じ行だけが続く表は、どれだけスクロールしたか判断できません。高さ30,000ピクセルまで撮り、広く選ぶとそれより先に止まります。',
    'zh-Hans': '将一屏放不下的表格或文字截成一张图片。在工具条中选择“滚动”，只拖选内容会移动的部分，然后用鼠标自己慢慢向下滚动。应用不会代为滚动。滚动到底后点按“结束”或按截图快捷键。衔接不上时会提示，请稍微向上滚动再向下。始终未能衔接的地方会在图片中用色带标出。没有编号且全是相同行的表格，无法判断滚动了多少。最多截取 30,000 像素高，选得较宽时会更早停止。',
    vi: 'Chụp bảng hay văn bản không vừa một màn hình thành một ảnh. Chọn “Cuộn” trên thanh, chỉ kéo chọn phần nội dung di chuyển, rồi tự cuộn xuống từ từ bằng chuột. Ứng dụng không cuộn thay. Cuộn hết thì nhấn “Kết thúc” hoặc phím tắt chụp. Nếu mất chỗ nối, ứng dụng sẽ báo; hãy cuộn lên một chút rồi xuống lại. Chỗ không nối được được đánh dấu bằng một dải trong ảnh. Với bảng chỉ gồm các dòng giống hệt nhau và không có số thứ tự, không thể biết đã cuộn bao nhiêu. Chụp tối đa cao 30.000 điểm ảnh, chọn vùng rộng thì dừng sớm hơn.'
  },
  '붙이기와 저장': { en: 'Attach and save', ja: '添付と保存', 'zh-Hans': '附加和保存', vi: 'Đính kèm và lưu' },
  '찍으면 작은 창이 열립니다. [[Enter]]를 누르면 첫 단추대로 하고 창을 닫습니다. 단축키로 찍으면 처음에는 파일로 저장합니다. ‘복사’나 ‘기록에 붙이기’의 ‘오늘 일지에’를 고르면 다음부터 그것이 첫 단추가 됩니다. ‘할 일로’나 ‘다른 기록에’도 고릅니다. 앱 안에서 시작하면 첫 단추는 오늘 일지에 붙이기입니다. [[Ctrl+C]]로 복사하고, [[Ctrl+S]]로 파일에 저장하고, [[Ctrl+Shift+S]]로 이름과 자리를 정해 저장합니다. 붙이거나 저장하지 않은 그림은 창을 닫으면 사라지고, 컴퓨터에 남지 않습니다.': {
    en: 'A small window opens after you capture. Press [[Enter]] to do what the first button says and close the window. When you capture with the shortcut, it saves a file at first. Choose “Copy”, or “To today’s journal” under “Attach to a note”, and that becomes the first button next time. “As a task” and “To another note” are there too. When you start inside the app, the first button attaches to today’s journal. [[Ctrl+C]] copies, [[Ctrl+S]] saves as a file, and [[Ctrl+Shift+S]] saves with a name and place you choose. An image you neither attach nor save disappears when you close the window and isn’t left on the computer.',
    ja: '撮ると小さなウィンドウが開きます。[[Enter]]を押すと最初のボタンのとおりに実行してウィンドウを閉じます。ショートカットで撮ったときは、最初はファイルに保存します。「コピー」や、「ノートに添付」の「今日の日誌に」を選ぶと、次からそれが最初のボタンになります。「タスクにする」や「別のノートに」も選べます。アプリの中から始めると、最初のボタンは今日の日誌に添付することです。[[Ctrl+C]]でコピーし、[[Ctrl+S]]でファイルに保存し、[[Ctrl+Shift+S]]で名前と場所を決めて保存します。添付も保存もしていない画像はウィンドウを閉じると消え、パソコンに残りません。',
    'zh-Hans': '截图后会打开一个小窗口。按 [[Enter]] 会执行第一个按钮的操作并关闭窗口。用快捷键截图时，最初是保存为文件。选择“复制”，或“附加到笔记”中的“到今日日志”后，下次它就会成为第一个按钮。也可以选择“设为待办”或“到其他笔记”。在应用内开始时，第一个按钮是附加到今日日志。按 [[Ctrl+C]] 复制，按 [[Ctrl+S]] 保存为文件，按 [[Ctrl+Shift+S]] 可指定名称和位置保存。没有附加也没有保存的图片，关闭窗口后就会消失，不会留在电脑中。',
    vi: 'Chụp xong, một cửa sổ nhỏ mở ra. Nhấn [[Enter]] để làm theo nút đầu tiên và đóng cửa sổ. Khi chụp bằng phím tắt, lúc đầu ảnh được lưu thành tệp. Chọn “Sao chép”, hoặc “Vào nhật ký hôm nay” trong “Đính kèm vào ghi chú”, thì lần sau đó sẽ là nút đầu tiên. Cũng có “Thành việc cần làm” và “Vào ghi chú khác”. Khi bắt đầu từ trong ứng dụng, nút đầu tiên là đính kèm vào nhật ký hôm nay. [[Ctrl+C]] để sao chép, [[Ctrl+S]] để lưu thành tệp, [[Ctrl+Shift+S]] để lưu với tên và vị trí tự chọn. Ảnh không đính kèm cũng không lưu sẽ mất khi đóng cửa sổ và không còn trên máy tính.'
  },
  '기록 없이 쓰기': { en: 'Use without notes', ja: 'ノートを開かずに使う', 'zh-Hans': '不打开笔记单独使用', vi: 'Dùng mà không mở ghi chú' },
  '시작 메뉴의 ‘DotMemo 화면 캡처’를 누르면 기록 창을 열지 않고 캡처만 켭니다. 작업 표시줄에 고정해도 되고, 알림 영역의 아이콘에서도 켭니다. 찍은 것은 ‘사진’ 폴더의 DotMemo에 날짜와 시각으로 저장하고 기록에는 아무것도 남기지 않습니다. 저장할 폴더는 설정의 ‘도구’에서 바꿉니다.': {
    en: 'Choose “DotMemo Screen capture” in the Start menu to start only the capture, without opening the notes window. You can pin it to the taskbar or start it from the icon in the notification area. Captures are saved to DotMemo in the Pictures folder, named by date and time, and nothing is left in your notes. Change the folder under “Tools” in Settings.',
    ja: 'スタートメニューの「DotMemo 画面キャプチャ」をクリックすると、ノートのウィンドウを開かずにキャプチャだけを起動します。タスクバーにピン留めすることも、通知領域のアイコンから起動することもできます。撮ったものは「ピクチャ」フォルダーのDotMemoに日付と時刻の名前で保存し、ノートには何も残しません。保存するフォルダーは設定の「ツール」で変えます。',
    'zh-Hans': '点按“开始”菜单中的“DotMemo 截图”，可不打开笔记窗口而只启动截图。可以固定到任务栏，也可以从通知区域的图标启动。截图会以日期和时间命名，保存到“图片”文件夹的 DotMemo 中，笔记中不会留下任何内容。保存文件夹可在设置的“工具”中更改。',
    vi: 'Chọn “DotMemo Chụp màn hình” trong menu Start để chỉ mở chụp màn hình mà không mở cửa sổ ghi chú. Có thể ghim vào thanh tác vụ hoặc mở từ biểu tượng ở vùng thông báo. Ảnh chụp được lưu vào DotMemo trong thư mục Ảnh theo ngày và giờ, không để lại gì trong ghi chú. Đổi thư mục lưu trong mục “Công cụ” của Cài đặt.'
  },
  '메뉴 막대의 DotMemo 아이콘이나 Dock 아이콘의 메뉴에서 ‘화면 캡처’를 누르면 기록 창을 열지 않고 캡처만 켭니다. 찍은 것은 ‘그림’ 폴더의 DotMemo에 날짜와 시각으로 저장하고 기록에는 아무것도 남기지 않습니다. 저장할 폴더와 메뉴 막대 아이콘은 설정의 ‘도구’에서 바꿉니다.': {
    en: 'Choose “Screen capture” in the menu of the DotMemo icon in the menu bar or the Dock to start only the capture, without opening the notes window. Captures are saved to DotMemo in the Pictures folder, named by date and time, and nothing is left in your notes. Change the folder and the menu bar icon under “Tools” in Settings.',
    ja: 'メニューバーのDotMemoアイコン、またはDockアイコンのメニューで「画面キャプチャ」をクリックすると、ノートのウィンドウを開かずにキャプチャだけを起動します。撮ったものは「ピクチャ」フォルダーのDotMemoに日付と時刻の名前で保存し、ノートには何も残しません。保存するフォルダーとメニューバーのアイコンは設定の「ツール」で変えます。',
    'zh-Hans': '在菜单栏的 DotMemo 图标或程序坞图标的菜单中点按“截图”，可不打开笔记窗口而只启动截图。截图会以日期和时间命名，保存到“图片”文件夹的 DotMemo 中，笔记中不会留下任何内容。保存文件夹和菜单栏图标可在设置的“工具”中更改。',
    vi: 'Chọn “Chụp màn hình” trong menu của biểu tượng DotMemo trên thanh menu hoặc Dock để chỉ mở chụp màn hình mà không mở cửa sổ ghi chú. Ảnh chụp được lưu vào DotMemo trong thư mục Ảnh theo ngày và giờ, không để lại gì trong ghi chú. Đổi thư mục lưu và biểu tượng trên thanh menu trong mục “Công cụ” của Cài đặt.'
  },
  '쓰던 자리에 바로 넣기': { en: 'Insert where you’re writing', ja: '書いている場所に直接入れる', 'zh-Hans': '直接插入到正在写的位置', vi: 'Chèn ngay vào chỗ đang viết' },
  '본문에서 `/화면`을 치고 ‘화면 캡처’를 고르면 앱이 잠시 비켜나고, 찍은 그림이 그 자리에 들어갑니다. {{command_palette}}를 누르고 ‘캡처’를 찾으면 방식마다 바로 시작할 수 있습니다. 사이드바의 ‘도구’에도 방식마다 단추가 있습니다.': {
    en: 'Type `/screen` in the text and choose “Screen capture”: the app steps aside for a moment and the image goes in right there. Press {{command_palette}} and search for “capture” to start any mode directly. “Tools” in the sidebar also has a button for each mode.',
    ja: '本文で`/画面`と入力して「画面キャプチャ」を選ぶと、アプリが一時的に隠れ、撮った画像がその場所に入ります。{{command_palette}}を押して「キャプチャ」を探すと、方法ごとにすぐ始められます。サイドバーの「ツール」にも方法ごとのボタンがあります。',
    'zh-Hans': '在正文中输入`/截图`并选择“截图”，应用会暂时隐藏，截取的图片会放在该位置。按 {{command_palette}} 查找“截图”，可直接以各种方式开始。侧边栏的“工具”中也有各方式的按钮。',
    vi: 'Gõ `/chụp` trong nội dung rồi chọn “Chụp màn hình”: ứng dụng tạm ẩn đi và ảnh chụp được đặt ngay vào chỗ đó. Nhấn {{command_palette}} rồi tìm “chụp” để bắt đầu ngay theo từng cách. “Công cụ” ở thanh bên cũng có nút cho từng cách.'
  },
  '찍은 뒤 작은 창에서 ‘간단’을 누르거나, 기록 안의 그림을 누르고 위에 나오는 막대에서 ‘주석’을 고릅니다. 키보드로는 화살표로 그림을 고르고 [[Tab]]을 누르면 막대로 갑니다. 펜, 형광펜, 눈금자, 화살표, 상자, 글, 번호, 치수선, 가리기 같은 도구가 있고, 단추에 마우스를 올리면 글자 키가 보입니다. ‘테두리와 여백’에서 그림자와 배경색을 더합니다. PNG, JPG, WebP 그림에 됩니다.': {
    en: 'Click “Simple” in the small window after a capture, or click an image in a note and choose “Annotate” in the bar above it. With the keyboard, select the image with the arrow keys and press [[Tab]] to go to the bar. There are tools such as pen, highlighter, ruler, arrow, box, text, number, dimension line and redact; rest the mouse on a button to see its letter key. Add a shadow and background color under “Border and margin”. Works with PNG, JPG and WebP images.',
    ja: '撮った後の小さなウィンドウで「かんたん」をクリックするか、ノートの中の画像をクリックし、上に出るバーで「注釈」を選びます。キーボードでは矢印キーで画像を選び、[[Tab]]を押すとバーに移ります。ペン、蛍光ペン、定規、矢印、四角、テキスト、番号、寸法線、隠すなどのツールがあり、ボタンにマウスを載せると文字キーが表示されます。「枠線と余白」で影と背景色を付けます。PNG、JPG、WebPの画像で使えます。',
    'zh-Hans': '截图后在小窗口中点按“简易”，或点按笔记中的图片，在上方出现的工具条中选择“批注”。用键盘时，用方向键选择图片后按 [[Tab]] 移到工具条。有画笔、荧光笔、标尺、箭头、方框、文字、编号、尺寸线、遮盖等工具，鼠标移到按钮上会显示字母键。在“边框和边距”中可添加阴影和背景颜色。适用于 PNG、JPG、WebP 图片。',
    vi: 'Nhấn “Đơn giản” trong cửa sổ nhỏ sau khi chụp, hoặc nhấn vào ảnh trong ghi chú rồi chọn “Chú thích” trên thanh hiện phía trên. Bằng bàn phím, chọn ảnh bằng phím mũi tên rồi nhấn [[Tab]] để sang thanh. Có các công cụ như bút, bút dạ quang, thước, mũi tên, khung, chữ, số thứ tự, đường kích thước và che; đưa chuột lên nút để thấy phím chữ. Thêm bóng và màu nền trong “Viền và lề”. Dùng được với ảnh PNG, JPG, WebP.'
  },
  '‘눈금자’를 누르면 그림 위에 자가 놓입니다. 끌어서 옮기고, 휠로 돌립니다. 자의 모서리 가까이에서 펜이나 형광펜을 그으면 자를 따라 곧게 그어집니다. 키보드로는 자를 고르고 화살표로 옮기고 [[Alt]]와 화살표로 돌립니다.': {
    en: 'Click “Ruler” to place a ruler on the image. Drag to move it and turn it with the wheel. Draw with the pen or highlighter near its edge and the line runs straight along it. With the keyboard, select the ruler, move it with the arrow keys and turn it with [[Alt]] and the arrow keys.',
    ja: '「定規」をクリックすると画像の上に定規が置かれます。ドラッグして動かし、ホイールで回します。定規の縁の近くでペンや蛍光ペンを引くと、定規に沿ってまっすぐ引けます。キーボードでは定規を選び、矢印キーで動かし、[[Alt]]と矢印キーで回します。',
    'zh-Hans': '点按“标尺”，图片上会出现一把尺子。拖动可移动，用滚轮旋转。在尺子边缘附近用画笔或荧光笔画线，会沿着尺子画直。用键盘时，选择尺子后用方向键移动，用 [[Alt]] 加方向键旋转。',
    vi: 'Nhấn “Thước” để đặt một cây thước lên ảnh. Kéo để di chuyển, xoay bằng con lăn. Vẽ bằng bút hay bút dạ quang gần mép thước thì nét chạy thẳng theo thước. Bằng bàn phím, chọn thước, di chuyển bằng phím mũi tên và xoay bằng [[Alt]] cùng phím mũi tên.'
  },
  '그린 것은 하나씩 ‘레이어’에 쌓입니다. 차례를 바꾸고, 숨기고, 잠그고, 투명도를 바꾸고, 여러 개를 묶습니다. 저장한 뒤에도 ‘주석’을 다시 누르면 이어서 고칩니다. 본문과 첨부, 내보내기, 맞추기에는 합친 그림만 나갑니다. 숨긴 레이어는 이 컴퓨터에만 있습니다. 백업에도 넣지 않으므로, 복원하면 그림은 그대로지만 레이어로 다시 고칠 수는 없습니다.': {
    en: 'Everything you draw is stacked one by one in “Layers”. Reorder, hide, lock, change the opacity, or group several. After saving, click “Annotate” again to continue editing. Only the merged image goes to the text, attachments, exports and sync. Hidden layers exist only on this computer. They aren’t in backups either, so after a restore the image is the same but can’t be edited as layers.',
    ja: '描いたものは1つずつ「レイヤー」に積み重なります。順番を変え、隠し、ロックし、透明度を変え、複数をまとめます。保存した後も「注釈」をもう一度クリックすると続きから直せます。本文、添付ファイル、エクスポート、同期には、合成した画像だけが出ます。隠れたレイヤーはこのパソコンにだけあります。バックアップにも入れないため、復元すると画像は同じですが、レイヤーとして直すことはできません。',
    'zh-Hans': '画下的内容会逐个叠放在“图层”中。可以更改顺序、隐藏、锁定、更改透明度，或将多个归为一组。保存后再次点按“批注”即可继续修改。正文、附件、导出和同步中只有合并后的图片。隐藏的图层只在此电脑上，也不包含在备份中，因此恢复后图片不变，但不能再以图层修改。',
    vi: 'Mỗi thứ vẽ ra được xếp chồng trong “Lớp”. Đổi thứ tự, ẩn, khóa, đổi độ mờ hoặc gom nhiều lớp lại. Sau khi lưu, nhấn lại “Chú thích” để sửa tiếp. Chỉ ảnh đã gộp được đưa vào nội dung, tệp đính kèm, bản xuất và đồng bộ. Các lớp ẩn chỉ có trên máy tính này. Chúng cũng không có trong bản sao lưu, nên sau khi khôi phục ảnh vẫn như cũ nhưng không sửa lại theo lớp được.'
  },
  '가린 그림': { en: 'Redacted images', ja: '隠した画像', 'zh-Hans': '遮盖过的图片', vi: 'Ảnh đã che' },
  '가리기, 모자이크, 자르기는 저장할 때 그림의 점을 바꾸므로 되돌릴 수 없습니다. 기록 안의 그림이면 원래 그림을 지우고 바꿉니다. 지우기 전에 원래 그림이 더 남아 있을 수 있는 곳(같은 그림의 다른 첨부, 백업, 맞추기 폴더)을 알려 줍니다. ‘원래 그림도 남기기’를 켜면 지우지 않습니다. 모자이크한 글자는 맞혀 볼 수 있으니, 번호나 이름처럼 꼭 숨길 것은 가리기로 덮으세요.': {
    en: 'Redact, mosaic and crop change the pixels when you save, so they can’t be undone. For an image in a note, the original image is deleted and replaced. Before deleting, you’re told where the original may still remain (other attachments of the same image, backups, the sync folder). Turn on “Keep the original image too” to keep it. Text under a mosaic can sometimes be guessed, so cover things that must stay hidden, such as numbers and names, with Redact.',
    ja: '「隠す」「モザイク」「切り抜き」は、保存するときに画像のピクセルを変えるため、元に戻せません。ノートの中の画像なら、元の画像を削除して置き換えます。削除する前に、元の画像がまだ残っている可能性のある場所(同じ画像の別の添付、バックアップ、同期フォルダー)を知らせます。「元の画像も残す」をオンにすると削除しません。モザイクをかけた文字は推測されることがあります。番号や名前のように必ず隠すものは「隠す」で覆ってください。',
    'zh-Hans': '遮盖、马赛克和裁剪在保存时会改变图片的像素，因此无法撤销。如果是笔记中的图片，会删除原图并替换。删除前会提示可能仍留有原图的地方（同一图片的其他附件、备份、同步文件夹）。开启“同时保留原图”则不会删除。打了马赛克的文字有可能被猜出，像号码和姓名等必须隐藏的内容请用遮盖覆盖。',
    vi: 'Che, khảm và cắt xén làm thay đổi điểm ảnh khi lưu nên không hoàn tác được. Nếu là ảnh trong ghi chú, ảnh gốc bị xóa và thay thế. Trước khi xóa, ứng dụng báo những nơi có thể còn ảnh gốc (tệp đính kèm khác của cùng ảnh, bản sao lưu, thư mục đồng bộ). Bật “Giữ cả ảnh gốc” thì không xóa. Chữ bị khảm vẫn có thể đoán ra, nên những thứ nhất định phải giấu như số và tên thì hãy phủ bằng Che.'
  },
  '화면을 읽을 권한': { en: 'Permission to read the screen', ja: '画面を読み取る権限', 'zh-Hans': '读取屏幕的权限', vi: 'Quyền đọc màn hình' },
  '처음 찍을 때 macOS의 권한이 필요합니다. 작은 창의 안내를 따라 시스템 설정에서 DotMemo를 켜고 앱을 다시 켭니다. 앱은 찍을 때와 스크롤 캡처를 하는 동안에만 화면을 읽습니다.': {
    en: 'macOS asks for permission the first time you capture. Follow the steps in the small window, turn on DotMemo in System Settings and restart the app. The app reads the screen only when you capture and during a scrolling capture.',
    ja: '初めて撮るときはmacOSの許可が必要です。小さなウィンドウの案内に従ってシステム設定でDotMemoをオンにし、アプリを起動し直します。アプリが画面を読み取るのは、撮るときとスクロールキャプチャの間だけです。',
    'zh-Hans': '首次截图时需要 macOS 的权限。请按小窗口中的说明在系统设置中开启 DotMemo，然后重新启动应用。应用只在截图时和滚动截图期间读取屏幕。',
    vi: 'Lần chụp đầu tiên cần quyền của macOS. Làm theo hướng dẫn trong cửa sổ nhỏ, bật DotMemo trong Cài đặt hệ thống rồi khởi động lại ứng dụng. Ứng dụng chỉ đọc màn hình khi chụp và trong lúc chụp cuộn.'
  },
  '검게 찍힐 때': { en: 'If the capture is black', ja: '黒く写るとき', 'zh-Hans': '截图为黑色时', vi: 'Khi ảnh chụp bị đen' },
  '회사의 문서 보안 프로그램이나 영상 앱이 캡처를 막은 화면은 검게 찍힙니다. DotMemo는 그 까닭을 알리고 멈추며, 막은 것을 피하지 않습니다. 관리자가 정책 파일로 화면 캡처를 끌 수도 있습니다.': {
    en: 'Screens that a company document security program or a video app blocks from capture come out black. DotMemo tells you why and stops; it doesn’t get around the block. An administrator can also turn off screen capture with the policy file.',
    ja: '会社の文書セキュリティプログラムや動画アプリがキャプチャを禁止した画面は黒く写ります。DotMemoは理由を知らせて止まり、禁止を回避しません。管理者がポリシーファイルで画面キャプチャをオフにすることもあります。',
    'zh-Hans': '被公司文档安全程序或视频应用禁止截取的画面会显示为黑色。DotMemo 会说明原因并停止，不会绕过限制。管理员也可以通过策略文件关闭截图。',
    vi: 'Màn hình bị chương trình bảo mật tài liệu của công ty hay ứng dụng video chặn chụp sẽ ra màu đen. DotMemo báo lý do rồi dừng, không tìm cách vượt qua. Quản trị viên cũng có thể tắt chụp màn hình bằng tệp chính sách.'
  },
  '기록 안의 그림을 누르고 위에 나오는 막대에서 ‘그림 편집’을 고르면 따로 뜨는 창에서 엽니다. 사이드바의 ‘도구’나 {{command_palette}}에서도 열고, 찍은 그림은 캡처의 작은 창에서 ‘전문가’를 눌러 바로 넘깁니다. 파일을 창으로 끌어다 놓거나 [[Ctrl+V]]로 붙여 시작해도 됩니다. PNG, JPG, WebP, BMP 그림을 열고 5천만 점까지 다룹니다. 표시만 몇 개 하려면 ‘주석’이 빠릅니다.': {
    en: 'Click an image in a note and choose “Image editor” in the bar above it to open it in a separate window. You can also open the editor from “Tools” in the sidebar or {{command_palette}}, and pass a new capture straight to it with “Expert” in the capture window. Or drop a file on the window, or paste with [[Ctrl+V]]. It opens PNG, JPG, WebP and BMP images up to 50 million pixels. For just a few marks, “Annotate” is quicker.',
    ja: 'ノートの中の画像をクリックし、上に出るバーで「画像編集」を選ぶと、別のウィンドウで開きます。サイドバーの「ツール」や{{command_palette}}からも開け、撮った画像はキャプチャの小さなウィンドウで「エキスパート」をクリックしてそのまま渡します。ファイルをウィンドウにドロップするか、[[Ctrl+V]]で貼り付けて始めてもかまいません。PNG、JPG、WebP、BMPの画像を開き、5,000万ピクセルまで扱います。印をいくつか付けるだけなら「注釈」が早いです。',
    'zh-Hans': '点按笔记中的图片，在上方出现的工具条中选择“图片编辑”，会在单独的窗口中打开。也可以从侧边栏的“工具”或 {{command_palette}} 打开；刚截取的图片可在截图小窗口中点按“专家”直接转入。还可以将文件拖入窗口，或按 [[Ctrl+V]] 粘贴开始。可打开 PNG、JPG、WebP、BMP 图片，最多 5000 万像素。只需做几个标记时，用“批注”更快。',
    vi: 'Nhấn vào ảnh trong ghi chú rồi chọn “Sửa ảnh” trên thanh hiện phía trên để mở trong cửa sổ riêng. Cũng có thể mở từ “Công cụ” ở thanh bên hoặc {{command_palette}}; ảnh vừa chụp thì nhấn “Chuyên gia” trong cửa sổ nhỏ để chuyển sang ngay. Hoặc kéo thả tệp vào cửa sổ, hay dán bằng [[Ctrl+V]]. Mở được ảnh PNG, JPG, WebP, BMP, tối đa 50 triệu điểm ảnh. Nếu chỉ cần đánh dấu vài chỗ thì “Chú thích” nhanh hơn.'
  },
  '시작 메뉴의 ‘DotMemo 그림 편집’을 누르면 기록 창을 열지 않고 그림 편집만 켭니다. 작업 표시줄에 고정해도 되고, 탐색기에서 그림을 마우스 오른쪽 단추로 누르고 ‘연결 프로그램’으로 열어도 됩니다. ‘파일로 저장’을 누르면 ‘사진’ 폴더의 DotMemo에 새 파일로 저장하고 기록에는 아무것도 남기지 않습니다. 저장할 폴더는 설정의 ‘도구’에서 바꿉니다.': {
    en: 'Choose “DotMemo Image editor” in the Start menu to start only the image editor, without opening the notes window. You can pin it to the taskbar, or right-click an image in File Explorer and open it with “Open with”. “Save as file” saves a new file to DotMemo in the Pictures folder and leaves nothing in your notes. Change the folder under “Tools” in Settings.',
    ja: 'スタートメニューの「DotMemo 画像編集」をクリックすると、ノートのウィンドウを開かずに画像編集だけを起動します。タスクバーにピン留めすることも、エクスプローラーで画像を右クリックして「プログラムから開く」で開くこともできます。「ファイルに保存」をクリックすると「ピクチャ」フォルダーのDotMemoに新しいファイルとして保存し、ノートには何も残しません。保存するフォルダーは設定の「ツール」で変えます。',
    'zh-Hans': '点按“开始”菜单中的“DotMemo 图片编辑”，可不打开笔记窗口而只启动图片编辑。可以固定到任务栏，也可以在文件资源管理器中右键点按图片，用“打开方式”打开。点按“保存为文件”会在“图片”文件夹的 DotMemo 中保存为新文件，笔记中不会留下任何内容。保存文件夹可在设置的“工具”中更改。',
    vi: 'Chọn “DotMemo Sửa ảnh” trong menu Start để chỉ mở sửa ảnh mà không mở cửa sổ ghi chú. Có thể ghim vào thanh tác vụ, hoặc nhấn chuột phải vào ảnh trong File Explorer rồi mở bằng “Mở bằng”. “Lưu thành tệp” lưu tệp mới vào DotMemo trong thư mục Ảnh và không để lại gì trong ghi chú. Đổi thư mục lưu trong mục “Công cụ” của Cài đặt.'
  },
  '메뉴 막대의 DotMemo 아이콘이나 Dock 아이콘의 메뉴에서 ‘그림 편집’을 누르면 기록 창을 열지 않고 그림 편집만 켭니다. ‘파일로 저장’을 누르면 ‘그림’ 폴더의 DotMemo에 새 파일로 저장하고 기록에는 아무것도 남기지 않습니다. 저장할 폴더는 설정의 ‘도구’에서 바꿉니다.': {
    en: 'Choose “Image editor” in the menu of the DotMemo icon in the menu bar or the Dock to start only the image editor, without opening the notes window. “Save as file” saves a new file to DotMemo in the Pictures folder and leaves nothing in your notes. Change the folder under “Tools” in Settings.',
    ja: 'メニューバーのDotMemoアイコン、またはDockアイコンのメニューで「画像編集」をクリックすると、ノートのウィンドウを開かずに画像編集だけを起動します。「ファイルに保存」をクリックすると「ピクチャ」フォルダーのDotMemoに新しいファイルとして保存し、ノートには何も残しません。保存するフォルダーは設定の「ツール」で変えます。',
    'zh-Hans': '在菜单栏的 DotMemo 图标或程序坞图标的菜单中点按“图片编辑”，可不打开笔记窗口而只启动图片编辑。点按“保存为文件”会在“图片”文件夹的 DotMemo 中保存为新文件，笔记中不会留下任何内容。保存文件夹可在设置的“工具”中更改。',
    vi: 'Chọn “Sửa ảnh” trong menu của biểu tượng DotMemo trên thanh menu hoặc Dock để chỉ mở sửa ảnh mà không mở cửa sổ ghi chú. “Lưu thành tệp” lưu tệp mới vào DotMemo trong thư mục Ảnh và không để lại gì trong ghi chú. Đổi thư mục lưu trong mục “Công cụ” của Cài đặt.'
  },
  '오른쪽의 ‘레이어’에서 그림을 겹쳐 놓고 따로 고칩니다. 눈을 누르면 숨기고, 자물쇠를 누르면 잠급니다. 끌어서 차례를 바꾸고, 아래에서 섞는 방법과 투명도를 정합니다. 글과 도형은 저장한 뒤에도 다시 고칠 수 있는 레이어입니다.': {
    en: 'In “Layers” on the right, stack images and edit them separately. Click the eye to hide a layer and the lock to lock it. Drag to reorder, and set the blend mode and opacity at the bottom. Text and shapes stay editable layers even after you save.',
    ja: '右の「レイヤー」で画像を重ね、別々に直します。目をクリックすると隠し、錠をクリックするとロックします。ドラッグして順番を変え、下で描画モードと透明度を決めます。テキストと図形は、保存した後も直せるレイヤーです。',
    'zh-Hans': '在右侧的“图层”中叠放图片并分别修改。点按眼睛可隐藏，点按锁可锁定。拖动可更改顺序，在下方设定混合模式和透明度。文字和形状在保存后仍是可以修改的图层。',
    vi: 'Trong “Lớp” ở bên phải, xếp chồng ảnh và sửa riêng từng lớp. Nhấn con mắt để ẩn, nhấn ổ khóa để khóa. Kéo để đổi thứ tự, đặt chế độ hòa trộn và độ mờ ở phía dưới. Chữ và hình vẫn là lớp sửa lại được sau khi lưu.'
  },
  '고르고 옮기기': { en: 'Select and move', ja: '選択と移動', 'zh-Hans': '选择和移动', vi: 'Chọn và di chuyển' },
  '네모, 타원, 올가미, 다각형, 비슷한 색으로 고칠 곳을 고릅니다. [[Ctrl]]을 누르고 끌면 더하고 [[Alt]]를 누르고 끌면 뺍니다. 고른 곳에만 그려지고 효과도 그 안에만 듭니다. ‘옮기기’로 옮기고 키우고 돌립니다. 여러 번 고쳐도 흐려지지 않습니다.': {
    en: 'Select the part to edit with a rectangle, ellipse, lasso or polygon, or by similar color. Hold [[Ctrl]] and drag to add, [[Alt]] and drag to subtract. Drawing and effects then apply only inside the selection. Use “Move” to move, resize and rotate. The image doesn’t get blurry however often you change it.',
    ja: '四角形、楕円、投げ縄、多角形、似た色で、直す場所を選択します。[[Ctrl]]を押しながらドラッグすると追加し、[[Alt]]を押しながらドラッグすると除きます。選択した場所だけに描かれ、効果もその中だけにかかります。「移動」で動かし、大きさを変え、回します。何度直してもぼやけません。',
    'zh-Hans': '用矩形、椭圆、套索、多边形或相近颜色选择要修改的部分。按住 [[Ctrl]] 拖动可增加，按住 [[Alt]] 拖动可减去。绘制和效果只作用于所选范围。用“移动”可移动、缩放和旋转。多次修改也不会变模糊。',
    vi: 'Chọn phần cần sửa bằng hình chữ nhật, hình elip, thòng lọng, đa giác hoặc màu gần giống. Giữ [[Ctrl]] và kéo để thêm, giữ [[Alt]] và kéo để bớt. Nét vẽ và hiệu ứng chỉ có tác dụng trong phần đã chọn. Dùng “Di chuyển” để dời, đổi kích thước và xoay. Sửa nhiều lần ảnh cũng không bị mờ.'
  },
  '붓, 연필, 지우개, 복제 도장, 채우기, 그러데이션이 있습니다. 왼쪽 단추는 주 색, 오른쪽 단추는 보조 색입니다. 복제 도장은 [[Ctrl]]을 누르고 가져올 곳을 누른 다음 그립니다. 펜으로 그리면 누르는 힘에 따라 굵어집니다.': {
    en: 'There are a brush, pencil, eraser, clone stamp, fill and gradient. The left button uses the primary color and the right button the secondary color. For the clone stamp, hold [[Ctrl]] and click the place to copy from, then draw. With a pen, lines get thicker as you press harder.',
    ja: 'ブラシ、鉛筆、消しゴム、コピースタンプ、塗りつぶし、グラデーションがあります。左ボタンはメインの色、右ボタンはサブの色です。コピースタンプは、[[Ctrl]]を押しながらコピー元をクリックしてから描きます。ペンで描くと、筆圧に応じて太くなります。',
    'zh-Hans': '有画笔、铅笔、橡皮擦、仿制图章、填充和渐变。左键使用主色，右键使用辅助色。使用仿制图章时，先按住 [[Ctrl]] 点按取样处，然后绘制。用手写笔绘制时，压力越大线条越粗。',
    vi: 'Có cọ, bút chì, tẩy, con dấu nhân bản, tô màu và chuyển màu. Nút trái dùng màu chính, nút phải dùng màu phụ. Với con dấu nhân bản, giữ [[Ctrl]] và nhấn vào chỗ cần lấy mẫu rồi vẽ. Vẽ bằng bút cảm ứng thì nét dày hơn khi nhấn mạnh hơn.'
  },
  '그림 아래의 ‘배경 지우기’를 누르면 지울 곳이 점선으로 보입니다. 남은 배경은 눌러서 더하고, 잘못 고른 곳은 [[Alt]]를 누르고 눌러서 뺍니다. 배경이 한 가지 색에 가까울수록 잘 됩니다. 도장이나 서명을 비치는 그림으로 만들 때 씁니다.': {
    en: 'Click “Remove background” below the image and a dotted line shows what will be erased. Click background that’s left to add it; hold [[Alt]] and click to take out what was picked by mistake. It works best when the background is close to one color. Use it to turn a stamp or signature into a see-through image.',
    ja: '画像の下の「背景を消す」をクリックすると、消える場所が点線で表示されます。残った背景はクリックして加え、間違って選ばれた場所は[[Alt]]を押しながらクリックして除きます。背景が1つの色に近いほどうまくいきます。はんこや署名を透過画像にするときに使います。',
    'zh-Hans': '点按图片下方的“去除背景”，将要去除的部分会以虚线显示。点按剩余的背景可增加，按住 [[Alt]] 点按可减去选错的部分。背景越接近单一颜色效果越好。适合将印章或签名制作成透明图片。',
    vi: 'Nhấn “Xóa nền” bên dưới ảnh, phần sẽ xóa hiện bằng đường chấm. Nhấn vào phần nền còn sót để thêm, giữ [[Alt]] và nhấn vào phần chọn nhầm để bớt. Nền càng gần một màu thì càng chính xác. Dùng khi muốn biến con dấu hay chữ ký thành ảnh trong suốt.'
  },
  '비스듬히 찍은 서류나 화이트보드의 네 모서리에 점을 맞추고 ‘바로잡기’를 누르면 반듯하게 폅니다. 한쪽이 어두우면 이어서 뜨는 ‘문서 또렷하게’를 누릅니다.': {
    en: 'Put the points on the four corners of a document or whiteboard photographed at an angle and click “Fix” to straighten it. If one side is dark, click “Clear up document”, which appears next.',
    ja: '斜めに撮った書類やホワイトボードの四隅に点を合わせ、「補正」をクリックするとまっすぐに伸ばします。片側が暗ければ、続けて出る「文書をくっきり」をクリックします。',
    'zh-Hans': '将点对准斜拍的文件或白板的四个角，点按“校正”即可拉平。如果一侧偏暗，请点按随后出现的“文档清晰化”。',
    vi: 'Đặt các điểm vào bốn góc của giấy tờ hay bảng trắng chụp nghiêng rồi nhấn “Chỉnh” để kéo thẳng. Nếu một bên bị tối, nhấn “Làm rõ tài liệu” hiện ra tiếp theo.'
  },
  '여러 그림을 옆이나 아래로 이어 한 장으로 만듭니다. 고치기 전과 고친 뒤를 견줄 때 씁니다. 차례와 간격을 정하고, 크기가 다르면 맞춥니다.': {
    en: 'Joins several images side by side or top to bottom into one. Use it to compare before and after. Set the order and spacing, and match the sizes if they differ.',
    ja: '複数の画像を横または縦につないで1枚にします。直す前と後を比べるときに使います。順番と間隔を決め、大きさが違うときは合わせます。',
    'zh-Hans': '将多张图片横向或纵向拼接成一张。适合对比修改前后。可设定顺序和间距，大小不同时可以统一。',
    vi: 'Nối nhiều ảnh theo chiều ngang hoặc dọc thành một ảnh. Dùng khi so sánh trước và sau khi sửa. Đặt thứ tự và khoảng cách, nếu kích thước khác nhau thì chỉnh cho khớp.'
  },
  '조정과 효과': { en: 'Adjustments and effects', ja: '調整と効果', 'zh-Hans': '调整和效果', vi: 'Điều chỉnh và hiệu ứng' },
  '‘조정’과 ‘효과’의 목록에 마우스를 올리면 그림에 바로 비쳐 보이고, 누르면 세기를 정합니다. 밝기와 대비, 레벨, 곡선, 흐리게, 선명하게, 모자이크, 그림자, 테두리 등이 있습니다. 가운데 선을 끌면 앞뒤를 견주어 볼 수 있습니다. ‘적용’을 누르기 전에는 바뀌지 않습니다.': {
    en: 'Rest the mouse on an item under “Adjustments” or “Effects” to preview it on the image, and click it to set the strength. There are brightness and contrast, levels, curves, blur, sharpen, mosaic, shadow, border and more. Drag the line in the middle to compare before and after. Nothing changes until you click “Apply”.',
    ja: '「調整」と「効果」の一覧にマウスを載せると画像でプレビューでき、クリックすると強さを決めます。明るさとコントラスト、レベル、トーンカーブ、ぼかし、シャープ、モザイク、影、枠線などがあります。中央の線をドラッグすると前後を比べられます。「適用」をクリックするまでは変わりません。',
    'zh-Hans': '将鼠标移到“调整”和“效果”的列表上，图片会立即预览，点按后设定强度。有亮度和对比度、色阶、曲线、模糊、锐化、马赛克、阴影、边框等。拖动中间的线可对比前后。点按“应用”之前不会改变。',
    vi: 'Đưa chuột lên các mục trong “Điều chỉnh” và “Hiệu ứng” để xem trước ngay trên ảnh, nhấn vào để đặt độ mạnh. Có độ sáng và tương phản, mức, đường cong, làm mờ, làm nét, khảm, bóng, viền và nhiều loại khác. Kéo đường ở giữa để so sánh trước và sau. Chưa nhấn “Áp dụng” thì chưa thay đổi.'
  },
  '[[Ctrl+Z]]로 되돌리고 [[Ctrl+Y]]로 다시 합니다. ‘되돌리기 목록’에서 한 줄을 누르면 그때로 바로 갑니다. 그림마다 100번까지 남습니다.': {
    en: 'Undo with [[Ctrl+Z]] and redo with [[Ctrl+Y]]. Click a line in “Undo list” to go straight back to that point. Up to 100 steps are kept for each image.',
    ja: '[[Ctrl+Z]]で元に戻し、[[Ctrl+Y]]でやり直します。「履歴」で1行クリックすると、その時点に直接移ります。画像ごとに100回まで残ります。',
    'zh-Hans': '按 [[Ctrl+Z]] 撤销，按 [[Ctrl+Y]] 重做。在“撤销列表”中点按某一行可直接回到那一步。每张图片最多保留 100 步。',
    vi: 'Hoàn tác bằng [[Ctrl+Z]], làm lại bằng [[Ctrl+Y]]. Nhấn một dòng trong “Danh sách hoàn tác” để về thẳng thời điểm đó. Mỗi ảnh giữ tối đa 100 bước.'
  },
  '[[Ctrl+S]]는 오른쪽 위의 단추와 같습니다. 기록에서 연 그림이면 그 기록에 새 그림으로 넣고 본문을 바꿉니다. 원래 그림은 첨부에 남습니다. 레이어도 함께 저장하므로 다시 열면 이어서 고칩니다. 그 밖의 그림은 새 파일로 저장하거나 오늘 일지, 할 일, 다른 기록에 붙입니다. 옆의 화살표에서 고르고, 고른 것을 기억합니다.': {
    en: '[[Ctrl+S]] does the same as the button at the top right. For an image opened from a note, a new image is added to that note and the text is updated. The original stays in the attachments. Layers are saved too, so you can continue when you open it again. Other images are saved as a new file or attached to today’s journal, a task or another note. Choose with the arrow next to it; your choice is remembered.',
    ja: '[[Ctrl+S]]は右上のボタンと同じです。ノートから開いた画像なら、そのノートに新しい画像として入れて本文を変えます。元の画像は添付ファイルに残ります。レイヤーも一緒に保存するため、もう一度開くと続きから直せます。そのほかの画像は新しいファイルとして保存するか、今日の日誌、タスク、別のノートに添付します。横の矢印で選び、選んだものを覚えています。',
    'zh-Hans': '[[Ctrl+S]] 与右上角的按钮相同。从笔记打开的图片会作为新图片放入该笔记并更新正文，原图保留在附件中。图层也会一并保存，再次打开可以继续修改。其他图片可保存为新文件，或附加到今日日志、待办或其他笔记。可在旁边的箭头中选择，并会记住所选。',
    vi: '[[Ctrl+S]] giống với nút ở góc trên bên phải. Ảnh mở từ ghi chú được thêm vào ghi chú đó thành ảnh mới và nội dung được cập nhật. Ảnh gốc vẫn còn trong tệp đính kèm. Các lớp cũng được lưu nên mở lại là sửa tiếp được. Các ảnh khác được lưu thành tệp mới hoặc đính kèm vào nhật ký hôm nay, việc cần làm hay ghi chú khác. Chọn ở mũi tên bên cạnh, lựa chọn được ghi nhớ.'
  },
  '연 파일은 바꾸지 않고 이름 뒤에 ‘_편집’을 붙인 새 파일을 만듭니다. 연 파일을 바꾸려면 화살표에서 ‘원래 파일에 저장’을 고릅니다. [[Ctrl+Shift+S]]로 이름, 형식, 품질을 정합니다. 파일에는 합친 그림만 들어가고 레이어는 남지 않습니다. 레이어를 남기려면 기록에 붙이세요.': {
    en: 'The file you opened isn’t changed; a new file is made with “_edited” added to its name. To change the opened file, choose “Save to the original file” from the arrow. [[Ctrl+Shift+S]] sets the name, format and quality. The file contains only the merged image, not the layers. To keep the layers, attach the image to a note.',
    ja: '開いたファイルは変えず、名前の末尾に「_編集」を付けた新しいファイルを作ります。開いたファイルを変えるには、矢印から「元のファイルに保存」を選びます。[[Ctrl+Shift+S]]で名前、形式、画質を決めます。ファイルに入るのは合成した画像だけで、レイヤーは残りません。レイヤーを残すにはノートに添付してください。',
    'zh-Hans': '不会更改打开的文件，而是创建名称末尾带有“_编辑”的新文件。要更改打开的文件，请在箭头中选择“保存到原文件”。按 [[Ctrl+Shift+S]] 可设定名称、格式和质量。文件中只有合并后的图片，不保留图层。要保留图层，请附加到笔记。',
    vi: 'Tệp đã mở không bị thay đổi; một tệp mới được tạo với “_đã sửa” thêm vào cuối tên. Muốn đổi tệp đã mở, chọn “Lưu vào tệp gốc” từ mũi tên. [[Ctrl+Shift+S]] để đặt tên, định dạng và chất lượng. Tệp chỉ chứa ảnh đã gộp, không giữ các lớp. Muốn giữ các lớp, hãy đính kèm vào ghi chú.'
  },
  '가리고 저장하기': { en: 'Redact and save', ja: '隠して保存する', 'zh-Hans': '遮盖后保存', vi: 'Che rồi lưu' },
  '‘가리기’로 덮거나 잘라 낸 뒤 저장하면 모든 레이어에서 그 자리를 지웁니다. 기록의 원래 그림도 지우고, 되돌리기 목록도 비웁니다. 그 전에 물으니, 원래 그림이 필요하면 ‘원래 그림도 남기기’를 켜세요. 같은 내용을 다른 자리로 옮겨 숨겨 둔 레이어는 앱이 알 수 없으니 지우고 저장하세요.': {
    en: 'When you cover something with “Redact” or crop it away and save, that area is erased from every layer. The original image in the note is deleted and the undo list is cleared too. You’re asked first, so if you need the original, turn on “Keep the original image too”. The app can’t know about hidden layers where you moved the same content somewhere else; delete them before saving.',
    ja: '「隠す」で覆うか切り抜いてから保存すると、すべてのレイヤーでその場所を消します。ノートの元の画像も削除し、履歴も空にします。その前に確認するので、元の画像が必要なら「元の画像も残す」をオンにしてください。同じ内容を別の場所に移して隠してあるレイヤーはアプリには分からないため、削除してから保存してください。',
    'zh-Hans': '用“遮盖”覆盖或裁剪后保存，会从所有图层中清除该处。笔记中的原图也会删除，撤销列表也会清空。操作前会询问，如需原图请开启“同时保留原图”。如果将相同内容移到别处并隐藏在图层中，应用无法得知，请删除后再保存。',
    vi: 'Khi phủ bằng “Che” hoặc cắt bỏ rồi lưu, chỗ đó bị xóa khỏi mọi lớp. Ảnh gốc trong ghi chú cũng bị xóa và danh sách hoàn tác được dọn sạch. Ứng dụng hỏi trước, nên nếu cần ảnh gốc hãy bật “Giữ cả ảnh gốc”. Ứng dụng không thể biết những lớp ẩn mà bạn đã chuyển cùng nội dung sang chỗ khác; hãy xóa chúng rồi mới lưu.'
  },
  '저장하지 않은 그림은 이 컴퓨터에 그때그때 적어 둡니다. 앱이 갑자기 꺼져도 그림 편집을 다시 열면 ‘이어서 하기’가 보입니다. 앱 잠금을 써도 이 파일은 암호화하지 않습니다. 저장하거나 버리면 지우고, 그대로 두어도 7일이 지나면 지웁니다. 백업과 맞추기 폴더에는 넣지 않습니다.': {
    en: 'Images you haven’t saved are written to this computer as you go. If the app closes suddenly, “Continue” appears when you open the image editor again. These files aren’t encrypted even if you use the app lock. They’re deleted when you save or discard, and after 7 days if left alone. They aren’t included in backups or the sync folder.',
    ja: '保存していない画像は、このパソコンに随時書き込みます。アプリが突然終了しても、画像編集をもう一度開くと「続きから」が表示されます。アプリのロックを使っていても、このファイルは暗号化しません。保存するか破棄すると削除し、そのままにしても7日過ぎると削除します。バックアップと同期フォルダーには入れません。',
    'zh-Hans': '未保存的图片会随时写入此电脑。即使应用意外关闭，再次打开图片编辑时也会显示“继续”。即使使用应用锁定，这些文件也不加密。保存或放弃后会删除，放置不管也会在 7 天后删除。不包含在备份和同步文件夹中。',
    vi: 'Ảnh chưa lưu được ghi dần vào máy tính này. Nếu ứng dụng tắt đột ngột, khi mở lại sửa ảnh sẽ thấy “Làm tiếp”. Dù dùng khóa ứng dụng, các tệp này không được mã hóa. Chúng bị xóa khi lưu hoặc bỏ, và nếu để nguyên thì sau 7 ngày cũng bị xóa. Chúng không có trong bản sao lưu và thư mục đồng bộ.'
  },
  '창 위의 ‘?’를 누르거나 [[?]]를 누르면 단축키 표가 나옵니다. 동작의 이름이나 키로 찾습니다. 표의 ‘화면 안내’는 처음 쓰는 사람에게 창의 어디에 무엇이 있는지 네 곳만 짚어 줍니다. 처음에 한 번만 권하고 다시 묻지 않습니다. 같은 표를 설정의 ‘단축키 모음’에서도 봅니다.': {
    en: 'Click “?” at the top of the window or press [[?]] to see the shortcut table. Search by action or key. “Tour” in the table points out just four places in the window for newcomers. It’s offered once at the start and not asked again. The same table is under “Keyboard shortcuts” in Settings.',
    ja: 'ウィンドウの上の「?」をクリックするか[[?]]を押すと、ショートカットの表が出ます。操作の名前やキーで探せます。表の「画面の案内」は、初めて使う人にウィンドウのどこに何があるかを4か所だけ示します。最初に一度だけ勧め、その後は聞きません。同じ表を設定の「ショートカット一覧」でも見られます。',
    'zh-Hans': '点按窗口上方的“?”或按 [[?]]，会显示快捷键表。可按操作名称或按键查找。表中的“界面导览”只指出四处，告诉初次使用的人窗口中哪里有什么。只在开始时推荐一次，之后不再询问。在设置的“快捷键一览”中也可查看同一张表。',
    vi: 'Nhấn “?” ở phía trên cửa sổ hoặc nhấn [[?]] để xem bảng phím tắt. Tìm theo tên thao tác hoặc phím. “Giới thiệu màn hình” trong bảng chỉ cho người mới bốn chỗ trong cửa sổ. Chỉ gợi ý một lần lúc đầu và không hỏi lại. Bảng này cũng có ở “Danh sách phím tắt” trong Cài đặt.'
  },
  '녹화하기': { en: 'Record the screen', ja: '録画する', 'zh-Hans': '录屏', vi: 'Quay màn hình' },
  '{{command_palette}}를 누르고 ‘화면 녹화’를 실행하면 화면 아래에 막대가 나옵니다. [[1]] 영역, [[2]] 창, [[3]] 화면 전체를 고르고 [[R]]을 누르면 3초 뒤에 시작합니다. 다시 [[R]]을 누르면 끝냅니다. 다른 앱을 쓰는 중에는 막대의 단추를 누르거나, 설정의 ‘도구’에서 정한 단축키로 시작하고 끝냅니다.': {
    en: 'Press {{command_palette}} and run “Screen recording”, and a bar appears at the bottom of the screen. Choose [[1]] region, [[2]] window or [[3]] full screen and press [[R]] to start after 3 seconds. Press [[R]] again to finish. While using another app, click the button on the bar, or start and finish with the shortcut set under “Tools” in Settings.',
    ja: '{{command_palette}}を押して「画面録画」を実行すると、画面の下にバーが出ます。[[1]]領域、[[2]]ウィンドウ、[[3]]全画面を選んで[[R]]を押すと、3秒後に始まります。もう一度[[R]]を押すと終了します。ほかのアプリを使っているときは、バーのボタンをクリックするか、設定の「ツール」で決めたショートカットで始めて終わります。',
    'zh-Hans': '按 {{command_palette}} 并执行“录屏”，屏幕下方会出现工具条。选择 [[1]] 区域、[[2]] 窗口或 [[3]] 全屏后按 [[R]]，3 秒后开始。再按 [[R]] 结束。使用其他应用时，可点按工具条上的按钮，或用在设置“工具”中设定的快捷键开始和结束。',
    vi: 'Nhấn {{command_palette}} rồi chạy “Quay màn hình”, một thanh hiện ở cuối màn hình. Chọn [[1]] vùng, [[2]] cửa sổ hoặc [[3]] toàn màn hình rồi nhấn [[R]] để bắt đầu sau 3 giây. Nhấn [[R]] lần nữa để kết thúc. Khi đang dùng ứng dụng khác, nhấn nút trên thanh, hoặc bắt đầu và kết thúc bằng phím tắt đã đặt trong mục “Công cụ” của Cài đặt.'
  },
  '찍을 영역': { en: 'The area to record', ja: '録画する領域', 'zh-Hans': '录制区域', vi: 'Vùng cần quay' },
  '영역을 고르면 화면에 상자가 나옵니다. 끌어서 새로 그리거나 상자와 손잡이를 끌어 맞춥니다. 키보드로는 화살표로 옮기고 [[Shift]]와 화살표로 크기를 바꿉니다. [[Alt]]를 함께 누르면 1점씩 움직입니다. 다음에 찍을 때도 그 자리에서 시작합니다.': {
    en: 'When you choose a region, a box appears on the screen. Drag to draw a new one, or drag the box and its handles to fit. With the keyboard, the arrow keys move it and [[Shift]] with the arrow keys changes its size. Hold [[Alt]] as well to move one pixel at a time. The next recording starts from the same place.',
    ja: '領域を選ぶと画面に枠が出ます。ドラッグして新しく描くか、枠とハンドルをドラッグして合わせます。キーボードでは矢印キーで動かし、[[Shift]]と矢印キーで大きさを変えます。[[Alt]]を一緒に押すと1ピクセルずつ動きます。次に録画するときも同じ場所から始まります。',
    'zh-Hans': '选择区域后，屏幕上会出现方框。拖动可重新绘制，也可拖动方框和手柄调整。用键盘时，方向键移动，[[Shift]] 加方向键更改大小。同时按 [[Alt]] 每次移动 1 像素。下次录制时也从该位置开始。',
    vi: 'Khi chọn vùng, một khung hiện trên màn hình. Kéo để vẽ khung mới, hoặc kéo khung và các tay nắm để chỉnh. Bằng bàn phím, phím mũi tên để di chuyển, [[Shift]] cùng phím mũi tên để đổi kích thước. Nhấn thêm [[Alt]] để đi mỗi lần 1 điểm ảnh. Lần quay sau cũng bắt đầu từ chỗ đó.'
  },
  '소리와 커서': { en: 'Sound and cursor', ja: '音とカーソル', 'zh-Hans': '声音和光标', vi: 'Âm thanh và con trỏ' },
  '[[M]]으로 마이크, [[S]]로 컴퓨터 소리를 켭니다. 둘 다 처음에는 꺼져 있습니다. 찍는 동안 막대에 소리의 크기가 보이고, 소리가 들어오지 않으면 알려 줍니다. [[C]]로 커서 둘레의 노란 원을 켜고 끕니다.': {
    en: 'Turn on the microphone with [[M]] and computer sound with [[S]]. Both are off at first. While recording, the bar shows the sound level and tells you if no sound is coming in. [[C]] turns the yellow circle around the cursor on and off.',
    ja: '[[M]]でマイク、[[S]]でパソコンの音をオンにします。最初はどちらもオフです。録画中はバーに音の大きさが表示され、音が入らないときは知らせます。[[C]]でカーソルの周りの黄色い円をオン・オフします。',
    'zh-Hans': '按 [[M]] 开启麦克风，按 [[S]] 开启电脑声音。两者最初都是关闭的。录制期间工具条显示音量，没有声音输入时会提示。按 [[C]] 开关光标周围的黄色圆圈。',
    vi: 'Bật micrô bằng [[M]], bật âm thanh máy tính bằng [[S]]. Lúc đầu cả hai đều tắt. Khi quay, thanh hiện mức âm thanh và báo nếu không có tiếng vào. [[C]] bật và tắt vòng tròn vàng quanh con trỏ.'
  },
  '멈춤과 표시': { en: 'Pause and marks', ja: '一時停止とマーク', 'zh-Hans': '暂停和标记', vi: 'Tạm dừng và đánh dấu' },
  '찍는 중에 [[P]]를 누르면 멈추고, 다시 누르면 이어서 찍습니다. 멈춘 동안은 영상에 들어가지 않습니다. [[M]]을 누르면 그때에 표시를 남깁니다. 표시는 다 찍은 뒤 재생 막대에 마름모로 보이고, 누르면 그 자리로 갑니다. 막대는 영상에 찍히지 않습니다.': {
    en: 'Press [[P]] while recording to pause, and again to continue. Paused time isn’t in the video. Press [[M]] to leave a mark at that moment. Afterwards marks appear as diamonds on the playback bar, and clicking one goes there. The bar isn’t recorded in the video.',
    ja: '録画中に[[P]]を押すと一時停止し、もう一度押すと続けて録画します。止めている間は動画に入りません。[[M]]を押すとその時点にマークを残します。マークは録画の後、再生バーにひし形で表示され、クリックするとその場所に移ります。バーは動画に写りません。',
    'zh-Hans': '录制时按 [[P]] 暂停，再按一次继续。暂停期间不会录入视频。按 [[M]] 会在当时留下标记。录制结束后，标记以菱形显示在播放条上，点按即可跳到该处。工具条不会录入视频。',
    vi: 'Đang quay, nhấn [[P]] để tạm dừng, nhấn lại để quay tiếp. Thời gian tạm dừng không có trong video. Nhấn [[M]] để đánh dấu thời điểm đó. Quay xong, dấu hiện thành hình thoi trên thanh phát, nhấn vào là đến chỗ đó. Thanh này không bị quay vào video.'
  },
  '끝낸 뒤': { en: 'When you finish', ja: '終えた後', 'zh-Hans': '结束后', vi: 'Sau khi kết thúc' },
  '끝내면 바로 볼 수 있습니다. ‘오늘 일지에 붙이기’, ‘파일로 저장’, ‘다듬기’, ‘할 일로 만들기’에서 고릅니다. 마지막에 쓴 것이 다음에 첫 단추가 됩니다. 본문에서 `/녹화`로 시작했으면 쓰던 자리에 들어갑니다.': {
    en: 'You can watch the recording right away. Choose “Attach to today’s journal”, “Save as file”, “Trim” or “Make it a task”. What you used last becomes the first button next time. If you started with `/record` in the text, it goes in where you were writing.',
    ja: '終えるとすぐに見られます。「今日の日誌に添付」「ファイルに保存」「トリミング」「タスクにする」から選びます。最後に使ったものが次の最初のボタンになります。本文で`/録画`から始めたときは、書いていた場所に入ります。',
    'zh-Hans': '结束后即可观看。可选择“附加到今日日志”“保存为文件”“修剪”或“设为待办”。上次使用的操作会成为下次的第一个按钮。如果是在正文中用`/录屏`开始的，会放到正在写的位置。',
    vi: 'Kết thúc là xem được ngay. Chọn “Đính kèm vào nhật ký hôm nay”, “Lưu thành tệp”, “Cắt” hoặc “Chuyển thành việc cần làm”. Lựa chọn dùng gần nhất sẽ là nút đầu tiên lần sau. Nếu bắt đầu bằng `/quay` trong nội dung, video được đặt vào chỗ đang viết.'
  },
  '시작 메뉴의 ‘DotMemo 화면 녹화’를 누르면 기록 창을 열지 않고 녹화만 켭니다. 알림 영역의 아이콘과 전역 단축키로도 켭니다. 끝내면 ‘파일로 저장’이 첫 단추이고, ‘동영상’ 폴더의 DotMemo에 저장합니다. 기록에는 아무것도 남기지 않습니다. 저장할 폴더는 설정의 ‘도구’에서 바꿉니다.': {
    en: 'Choose “DotMemo Screen recording” in the Start menu to start only the recorder, without opening the notes window. The icon in the notification area and the global shortcut also start it. When you finish, “Save as file” is the first button and saves to DotMemo in the Videos folder. Nothing is left in your notes. Change the folder under “Tools” in Settings.',
    ja: 'スタートメニューの「DotMemo 画面録画」をクリックすると、ノートのウィンドウを開かずに録画だけを起動します。通知領域のアイコンとグローバルショートカットでも起動します。終えると「ファイルに保存」が最初のボタンで、「ビデオ」フォルダーのDotMemoに保存します。ノートには何も残しません。保存するフォルダーは設定の「ツール」で変えます。',
    'zh-Hans': '点按“开始”菜单中的“DotMemo 录屏”，可不打开笔记窗口而只启动录屏。也可以从通知区域的图标和全局快捷键启动。结束后“保存为文件”是第一个按钮，保存到“视频”文件夹的 DotMemo 中。笔记中不会留下任何内容。保存文件夹可在设置的“工具”中更改。',
    vi: 'Chọn “DotMemo Quay màn hình” trong menu Start để chỉ mở quay màn hình mà không mở cửa sổ ghi chú. Cũng mở được từ biểu tượng ở vùng thông báo và phím tắt toàn cục. Khi kết thúc, “Lưu thành tệp” là nút đầu tiên và lưu vào DotMemo trong thư mục Video. Không để lại gì trong ghi chú. Đổi thư mục lưu trong mục “Công cụ” của Cài đặt.'
  },
  '메뉴 막대의 DotMemo 아이콘이나 Dock 아이콘의 메뉴에서 ‘화면 녹화’를 누르면 기록 창을 열지 않고 녹화만 켭니다. 전역 단축키로도 켭니다. 끝내면 ‘파일로 저장’이 첫 단추이고, ‘동영상’ 폴더의 DotMemo에 저장합니다. 기록에는 아무것도 남기지 않습니다. 저장할 폴더와 메뉴 막대 아이콘은 설정의 ‘도구’에서 바꿉니다.': {
    en: 'Choose “Screen recording” in the menu of the DotMemo icon in the menu bar or the Dock to start only the recorder, without opening the notes window. The global shortcut also starts it. When you finish, “Save as file” is the first button and saves to DotMemo in the Movies folder. Nothing is left in your notes. Change the folder and the menu bar icon under “Tools” in Settings.',
    ja: 'メニューバーのDotMemoアイコン、またはDockアイコンのメニューで「画面録画」をクリックすると、ノートのウィンドウを開かずに録画だけを起動します。グローバルショートカットでも起動します。終えると「ファイルに保存」が最初のボタンで、「ムービー」フォルダーのDotMemoに保存します。ノートには何も残しません。保存するフォルダーとメニューバーのアイコンは設定の「ツール」で変えます。',
    'zh-Hans': '在菜单栏的 DotMemo 图标或程序坞图标的菜单中点按“录屏”，可不打开笔记窗口而只启动录屏。也可以用全局快捷键启动。结束后“保存为文件”是第一个按钮，保存到“影片”文件夹的 DotMemo 中。笔记中不会留下任何内容。保存文件夹和菜单栏图标可在设置的“工具”中更改。',
    vi: 'Chọn “Quay màn hình” trong menu của biểu tượng DotMemo trên thanh menu hoặc Dock để chỉ mở quay màn hình mà không mở cửa sổ ghi chú. Phím tắt toàn cục cũng mở được. Khi kết thúc, “Lưu thành tệp” là nút đầu tiên và lưu vào DotMemo trong thư mục Phim. Không để lại gì trong ghi chú. Đổi thư mục lưu và biểu tượng trên thanh menu trong mục “Công cụ” của Cài đặt.'
  },
  '‘다듬기’에서 양쪽 손잡이로 남길 곳을 정하고 ‘잘라서 새로 저장’을 누릅니다. 화질은 그대로이고 원래 영상도 남습니다. 시작은 1초 간격으로 맞춰집니다.': {
    en: 'In “Trim”, set the part to keep with the handles on both ends and click “Trim and save as new”. The quality stays the same and the original video is kept. The start snaps to one-second steps.',
    ja: '「トリミング」で両端のハンドルを使って残す部分を決め、「トリミングして新しく保存」をクリックします。画質はそのままで、元の動画も残ります。始まりは1秒間隔に合わせます。',
    'zh-Hans': '在“修剪”中用两端的手柄设定要保留的部分，然后点按“修剪并另存为新视频”。画质不变，原视频也会保留。起点按 1 秒间隔对齐。',
    vi: 'Trong “Cắt”, dùng tay nắm ở hai đầu để đặt phần cần giữ rồi nhấn “Cắt và lưu thành video mới”. Chất lượng giữ nguyên và video gốc vẫn còn. Điểm bắt đầu được căn theo từng giây.'
  },
  '‘녹화한 파일’을 실행하면 찍은 영상과, 그 영상을 쓰는 기록이 보입니다. 20MB까지는 기록에 첨부하고 더 크면 링크를 적습니다. 링크로 적은 영상은 이 컴퓨터에만 있고 백업과 두 컴퓨터 맞추기에 들어가지 않습니다. 남겨야 하면 파일로 저장하세요.': {
    en: 'Run “Recorded files” to see your recordings and the notes that use them. Up to 20 MB, a recording is attached to the note; larger ones are written as a link. Linked videos exist only on this computer and aren’t included in backups or two-computer sync. Save them as files if you need to keep them.',
    ja: '「録画したファイル」を実行すると、録画した動画と、その動画を使うノートが見られます。20MBまではノートに添付し、それより大きいとリンクを書きます。リンクで書いた動画はこのパソコンにだけあり、バックアップと2台のパソコンの同期には入りません。残しておく必要があればファイルに保存してください。',
    'zh-Hans': '执行“录制的文件”，可查看录制的视频和使用该视频的笔记。20 MB 以内附加到笔记，更大的则写入链接。以链接写入的视频只在此电脑上，不包含在备份和两台电脑的同步中。需要保留时请保存为文件。',
    vi: 'Chạy “Tệp đã quay” để xem các video đã quay và những ghi chú dùng chúng. Video đến 20 MB được đính kèm vào ghi chú, lớn hơn thì ghi liên kết. Video ghi bằng liên kết chỉ có trên máy tính này, không có trong bản sao lưu và đồng bộ hai máy tính. Nếu cần giữ lại, hãy lưu thành tệp.'
  },
  '찍다가 꺼졌을 때': { en: 'If the computer turns off while recording', ja: '録画中に電源が切れたとき', 'zh-Hans': '录制过程中关机时', vi: 'Khi máy tắt lúc đang quay' },
  '찍는 동안 디스크에 바로 저장합니다. 컴퓨터가 꺼지거나 앱이 끝나도 다음에 켤 때 마지막 2초쯤 앞까지 되살려 보여 줍니다. 디스크에 2GB가 남지 않으면 시작하지 않고, 찍는 중에 모자라지면 그때까지 저장하고 멈춥니다.': {
    en: 'The recording is written to disk as it goes. If the computer turns off or the app closes, everything except about the last 2 seconds is recovered the next time you start it. Recording doesn’t start with less than 2 GB free, and if space runs out while recording, it saves up to that point and stops.',
    ja: '録画中はディスクに直接保存します。パソコンの電源が切れたりアプリが終了したりしても、次に起動したとき最後の2秒ほど前までを復元して表示します。ディスクの空きが2GBなければ始まらず、録画中に足りなくなるとそこまでを保存して止まります。',
    'zh-Hans': '录制期间直接保存到磁盘。即使电脑关机或应用退出，下次启动时也会恢复到最后约 2 秒之前的内容。磁盘剩余不足 2 GB 时不会开始，录制中空间不足时会保存到那时并停止。',
    vi: 'Khi quay, video được lưu thẳng vào ổ đĩa. Dù máy tính tắt hay ứng dụng đóng, lần mở sau sẽ khôi phục đến khoảng 2 giây trước lúc đó. Không bắt đầu nếu ổ đĩa còn dưới 2 GB, và nếu hết chỗ khi đang quay thì lưu đến lúc đó rồi dừng.'
  },
  '화면과 마이크를 쓸 권한': { en: 'Permission for the screen and microphone', ja: '画面とマイクを使う権限', 'zh-Hans': '使用屏幕和麦克风的权限', vi: 'Quyền dùng màn hình và micrô' },
  '처음 찍을 때 macOS의 권한이 필요합니다. 막대에 나오는 안내를 따라 시스템 설정에서 DotMemo를 켜고 앱을 다시 켭니다. 마이크는 처음 켤 때 따로 묻습니다.': {
    en: 'macOS asks for permission the first time you record. Follow the steps shown on the bar, turn on DotMemo in System Settings and restart the app. The microphone is asked separately the first time you turn it on.',
    ja: '初めて録画するときはmacOSの許可が必要です。バーに出る案内に従ってシステム設定でDotMemoをオンにし、アプリを起動し直します。マイクは初めてオンにするときに別に確認します。',
    'zh-Hans': '首次录制时需要 macOS 的权限。请按工具条中的说明在系统设置中开启 DotMemo，然后重新启动应用。麦克风在首次开启时会另行询问。',
    vi: 'Lần quay đầu tiên cần quyền của macOS. Làm theo hướng dẫn trên thanh, bật DotMemo trong Cài đặt hệ thống rồi khởi động lại ứng dụng. Micrô được hỏi riêng khi bật lần đầu.'
  },
  '회사의 문서 보안 프로그램이나 영상 앱이 막은 창은 검게 찍힙니다. DotMemo는 막은 것을 피하지 않습니다. 관리자가 정책 파일로 녹화나 마이크를 끌 수도 있습니다.': {
    en: 'Windows that a company document security program or a video app blocks are recorded black. DotMemo doesn’t get around the block. An administrator can also turn off recording or the microphone with the policy file.',
    ja: '会社の文書セキュリティプログラムや動画アプリが禁止したウィンドウは黒く写ります。DotMemoは禁止を回避しません。管理者がポリシーファイルで録画やマイクをオフにすることもあります。',
    'zh-Hans': '被公司文档安全程序或视频应用禁止的窗口会录成黑色。DotMemo 不会绕过限制。管理员也可以通过策略文件关闭录屏或麦克风。',
    vi: 'Cửa sổ bị chương trình bảo mật tài liệu của công ty hay ứng dụng video chặn sẽ bị quay thành màu đen. DotMemo không tìm cách vượt qua. Quản trị viên cũng có thể tắt quay màn hình hoặc micrô bằng tệp chính sách.'
  },
  '쓰면서 녹음하기': { en: 'Record while you write', ja: '書きながら録音する', 'zh-Hans': '边写边录音', vi: 'Vừa viết vừa ghi âm' },
  '기록의 오른쪽 위에 있는 마이크를 누르면 녹음하면서 계속 씁니다. 오늘 시간이 적힌 회의면 마이크 옆에 ‘녹음’이라고 적혀 있습니다. 본문에서 `/녹음`을 치거나 {{command_palette}}에서 ‘회의 녹음’을 실행해도 됩니다. ‘새 회의 기록에 녹음’은 회의 기록을 만들고 바로 시작합니다.': {
    en: 'Click the microphone at the top right of a note to record while you keep writing. For a meeting with a time today, “Record” is written next to the microphone. You can also type `/audio` in the text or run “Meeting recording” from {{command_palette}}. “Record in a new meeting note” creates a meeting note and starts right away.',
    ja: 'ノートの右上にあるマイクをクリックすると、録音しながら書き続けられます。今日の時刻が書かれた会議なら、マイクの横に「録音」と表示されます。本文で`/録音`と入力するか、{{command_palette}}で「会議の録音」を実行してもかまいません。「新しい会議ノートに録音」は会議ノートを作ってすぐに始めます。',
    'zh-Hans': '点按笔记右上角的麦克风，即可边录音边继续书写。今天设定了时间的会议，麦克风旁会显示“录音”。也可以在正文中输入`/录音`，或在 {{command_palette}} 中执行“会议录音”。“在新会议笔记中录音”会创建会议笔记并立即开始。',
    vi: 'Nhấn micrô ở góc trên bên phải ghi chú để ghi âm trong khi vẫn viết tiếp. Nếu là cuộc họp có giờ của hôm nay, cạnh micrô có chữ “Ghi âm”. Cũng có thể gõ `/ghi` trong nội dung hoặc chạy “Ghi âm cuộc họp” từ {{command_palette}}. “Ghi âm vào ghi chú họp mới” tạo ghi chú họp và bắt đầu ngay.'
  },
  '줄의 시각': { en: 'Times of lines', ja: '行の時刻', 'zh-Hans': '每行的时间', vi: 'Thời điểm của dòng' },
  '녹음하는 동안 글을 적은 줄의 오른쪽 여백에 적은 때가 붙습니다. 미리 써 둔 안건에 적어도 붙습니다. 시각은 화면에만 보이고 본문에는 아무것도 적지 않습니다. 줄을 옮기거나 고쳐도 시각이 따라갑니다. 어느 줄의 것인지 알 수 없으면 짐작해 붙이지 않고 물결 아래의 점으로 남깁니다.': {
    en: 'While you record, the time you wrote each line is put in the right margin. It works for agenda items you wrote in advance too. The times show only on the screen; nothing is written in the text. They follow when you move or edit a line. If the app can’t tell which line a time belongs to, it doesn’t guess but leaves a dot below the waveform.',
    ja: '録音している間に書いた行の右の余白に、書いた時刻が付きます。前もって書いておいた議題に書き足しても付きます。時刻は画面にだけ表示され、本文には何も書きません。行を動かしたり直したりしても時刻はついてきます。どの行のものか分からないときは推測で付けず、波形の下に点で残します。',
    'zh-Hans': '录音期间书写的行，右侧空白处会附上写下的时间。写在事先准备好的议题上也会附上。时间只显示在屏幕上，正文中不会写入任何内容。移动或修改该行，时间也会跟随。无法判断属于哪一行时，不会推测，而是在波形下方留下一个点。',
    vi: 'Khi ghi âm, thời điểm viết mỗi dòng được đặt ở lề phải. Viết vào mục nghị sự đã chuẩn bị trước cũng có. Thời điểm chỉ hiện trên màn hình, không ghi gì vào nội dung. Dời hay sửa dòng thì thời điểm vẫn đi theo. Nếu không biết thuộc dòng nào, ứng dụng không đoán mà để lại một chấm dưới dạng sóng.'
  },
  '다시 들을 대목에서 ‘표시’를 누르면 그때와 그 줄에 붉은 마름모가 남습니다. 녹음을 끝낸 뒤에는 듣는 띠의 ‘…’에서 더하거나 지웁니다.': {
    en: 'Click “Mark” at a part you’ll want to hear again, and a red diamond stays at that time and line. After recording, add or remove marks with “…” on the player.',
    ja: 'もう一度聞きたいところで「マーク」をクリックすると、その時点とその行に赤いひし形が残ります。録音を終えた後は、再生バーの「…」で加えたり消したりします。',
    'zh-Hans': '在需要重听的地方点按“标记”，该时间和该行会留下红色菱形。录音结束后，可在播放条的“…”中添加或删除。',
    vi: 'Ở đoạn muốn nghe lại, nhấn “Đánh dấu” thì một hình thoi đỏ được để lại ở thời điểm và dòng đó. Sau khi ghi xong, thêm hoặc xóa trong “…” của thanh nghe.'
  },
  '다시 듣기': { en: 'Listen again', ja: '聞き直す', 'zh-Hans': '重听', vi: 'Nghe lại' },
  '줄 옆의 시각을 누르면 그 줄을 적기 5초쯤 앞부터 들립니다. 물결을 누르거나 끌어 자리를 옮기고, 0.8배에서 2배까지 빠르기를 바꿉니다. 듣는 동안 지금 말하는 대목의 줄을 칠합니다. 들으면서 새로 적은 줄에도 시각이 붙습니다.': {
    en: 'Click the time next to a line to hear it from about 5 seconds before you wrote it. Click or drag the waveform to move, and change the speed from 0.8× to 2×. While you listen, the lines for the current part are highlighted. Lines you write while listening get times too.',
    ja: '行の横の時刻をクリックすると、その行を書く5秒ほど前から聞こえます。波形をクリックするかドラッグして場所を移し、0.8倍から2倍まで速さを変えます。聞いている間、今話している部分の行に色が付きます。聞きながら新しく書いた行にも時刻が付きます。',
    'zh-Hans': '点按行旁的时间，会从写下该行前约 5 秒处开始播放。点按或拖动波形可移动位置，速度可在 0.8 倍到 2 倍之间更改。播放时，当前所讲部分对应的行会着色。边听边写的新行也会附上时间。',
    vi: 'Nhấn thời điểm cạnh dòng để nghe từ khoảng 5 giây trước khi viết dòng đó. Nhấn hoặc kéo trên dạng sóng để đổi vị trí, đổi tốc độ từ 0,8 đến 2 lần. Khi nghe, các dòng của đoạn đang nói được tô màu. Dòng viết thêm trong lúc nghe cũng có thời điểm.'
  },
  '글쇠로 듣기': { en: 'Listen with the keyboard', ja: 'キーボードで聞く', 'zh-Hans': '用键盘收听', vi: 'Nghe bằng bàn phím' },
  '물결에 초점을 두고 화살표로 5초씩, [[PageUp]]과 [[PageDown]]으로 1분씩 옮기고 [[Space]]로 듣거나 멈춥니다. 줄의 시각에서는 위아래 화살표로 다음 시각에 가고 [[Enter]]로 듣습니다.': {
    en: 'With the focus on the waveform, the arrow keys move by 5 seconds, [[PageUp]] and [[PageDown]] by a minute, and [[Space]] plays or pauses. On a line’s time, the up and down arrows go to other times and [[Enter]] plays.',
    ja: '波形にフォーカスを置き、矢印キーで5秒ずつ、[[PageUp]]と[[PageDown]]で1分ずつ動かし、[[Space]]で再生・停止します。行の時刻では上下の矢印キーで次の時刻に移り、[[Enter]]で聞きます。',
    'zh-Hans': '焦点在波形上时，方向键每次移动 5 秒，[[PageUp]] 和 [[PageDown]] 每次移动 1 分钟，[[Space]] 播放或暂停。在行的时间上，上下方向键移到其他时间，[[Enter]] 播放。',
    vi: 'Khi tiêu điểm ở dạng sóng, phím mũi tên đi mỗi lần 5 giây, [[PageUp]] và [[PageDown]] đi mỗi lần 1 phút, [[Space]] để phát hoặc dừng. Ở thời điểm của dòng, phím mũi tên lên xuống sang thời điểm khác và [[Enter]] để nghe.'
  },
  '다른 기록이나 다른 앱을 볼 때': { en: 'When you look at another note or app', ja: '別のノートやアプリを見るとき', 'zh-Hans': '查看其他笔记或应用时', vi: 'Khi xem ghi chú hoặc ứng dụng khác' },
  '다른 기록을 열어도 녹음은 이어집니다. 탭 줄 옆의 붉은 표시를 누르면 녹음하는 기록으로 돌아옵니다. 다른 앱을 보면 화면 아래에 작은 막대가 떠서 녹음하는 중임을 알립니다. 앱을 잠가도 녹음은 이어지고, 잠긴 동안에는 기록의 이름을 보이지 않습니다. 컴퓨터가 잠들면 멈추고 깨어나면 알립니다.': {
    en: 'Recording continues when you open another note. Click the red mark next to the tabs to return to the note you’re recording in. When you look at another app, a small bar at the bottom of the screen shows that recording is on. Recording also continues while the app is locked, without showing the note’s name. If the computer goes to sleep, recording pauses, and you’re told when it wakes.',
    ja: '別のノートを開いても録音は続きます。タブの横の赤い表示をクリックすると、録音しているノートに戻ります。ほかのアプリを見ていると、画面の下に小さなバーが出て録音中であることを知らせます。アプリをロックしても録音は続き、ロック中はノートの名前を表示しません。パソコンがスリープすると止まり、復帰すると知らせます。',
    'zh-Hans': '打开其他笔记时录音也会继续。点按标签栏旁的红色标记可回到正在录音的笔记。查看其他应用时，屏幕下方会出现一个小工具条，提示正在录音。锁定应用后录音仍会继续，锁定期间不显示笔记名称。电脑进入睡眠时会停止，唤醒后会提示。',
    vi: 'Mở ghi chú khác thì ghi âm vẫn tiếp tục. Nhấn dấu đỏ cạnh hàng tab để về ghi chú đang ghi âm. Khi xem ứng dụng khác, một thanh nhỏ hiện ở cuối màn hình để báo đang ghi âm. Khóa ứng dụng thì ghi âm vẫn tiếp tục, và khi đang khóa không hiện tên ghi chú. Máy tính ngủ thì ghi âm dừng, thức dậy sẽ báo.'
  },
  '소리가 남는 곳': { en: 'Where the audio is kept', ja: '音声が残る場所', 'zh-Hans': '录音保存的位置', vi: 'Âm thanh được lưu ở đâu' },
  '끝내면 그 기록의 첨부 파일 하나가 됩니다. 1시간에 15MB쯤입니다. 다른 첨부처럼 백업에 들어가고, 두 컴퓨터를 맞추면 다른 컴퓨터에도 갑니다. 맞추기 폴더를 함께 보는 사람도 들을 수 있습니다. 자동 백업은 남겨 두는 수만큼 녹음도 함께 저장하므로, 얼마나 쓰는지 설정의 ‘백업’에 보입니다. 끝낸 뒤에 더한 표시와 시각은 다른 컴퓨터로 가지 않습니다.': {
    en: 'When you finish, the recording becomes an attachment of that note, about 15 MB per hour. Like other attachments, it’s included in backups and goes to your other computer when you sync. Anyone who shares the sync folder can listen to it. Automatic backups store recordings in every copy they keep, so “Backup” in Settings shows how much space they use. Marks and times added after recording don’t go to the other computer.',
    ja: '終えると、そのノートの添付ファイルの1つになります。1時間で15MBほどです。ほかの添付ファイルと同じようにバックアップに入り、2台のパソコンを同期するともう1台にも届きます。同期フォルダーを共有している人も聞けます。自動バックアップは残す数だけ録音も保存するため、どれだけ使うかを設定の「バックアップ」に表示します。終えた後に加えたマークと時刻は、もう1台には届きません。',
    'zh-Hans': '结束后会成为该笔记的一个附件，每小时约 15 MB。与其他附件一样包含在备份中，同步两台电脑时也会传到另一台。共享同步文件夹的人也能收听。自动备份保留多少份，就会保存多少份录音，因此设置的“备份”中会显示占用多少空间。结束后添加的标记和时间不会传到另一台电脑。',
    vi: 'Kết thúc, bản ghi trở thành một tệp đính kèm của ghi chú đó, khoảng 15 MB mỗi giờ. Như các tệp đính kèm khác, nó có trong bản sao lưu và sang máy tính kia khi đồng bộ. Người cùng dùng thư mục đồng bộ cũng nghe được. Sao lưu tự động lưu bản ghi âm trong mỗi bản được giữ, nên mục “Sao lưu” của Cài đặt cho biết tốn bao nhiêu dung lượng. Dấu và thời điểm thêm sau khi kết thúc không sang máy tính kia.'
  },
  '녹음하다 꺼졌을 때': { en: 'If the computer turns off while recording audio', ja: '録音中に電源が切れたとき', 'zh-Hans': '录音过程中关机时', vi: 'Khi máy tắt lúc đang ghi âm' },
  '녹음하는 동안 디스크에 바로 저장합니다. 컴퓨터가 꺼지거나 앱이 끝나도 다음에 켤 때 마지막 몇 초 앞까지 되살려 그 기록에 붙입니다. 녹음하던 기록이 지워졌으면 소리만 데이터 폴더의 media에 남기고 자리를 알립니다.': {
    en: 'The recording is written to disk as it goes. If the computer turns off or the app closes, the next start recovers all but the last few seconds and attaches it to the note. If the note was deleted, only the audio is left in media in the data folder and you’re told where it is.',
    ja: '録音中はディスクに直接保存します。パソコンの電源が切れたりアプリが終了したりしても、次に起動したとき最後の数秒前までを復元してそのノートに添付します。録音していたノートが削除されていれば、音声だけをデータフォルダーのmediaに残し、場所を知らせます。',
    'zh-Hans': '录音期间直接保存到磁盘。即使电脑关机或应用退出，下次启动时也会恢复到最后几秒之前的内容并附加到该笔记。如果正在录音的笔记已被删除，只将录音留在数据文件夹的 media 中，并提示位置。',
    vi: 'Khi ghi âm, dữ liệu được lưu thẳng vào ổ đĩa. Dù máy tính tắt hay ứng dụng đóng, lần mở sau sẽ khôi phục đến vài giây trước lúc đó và đính kèm vào ghi chú đó. Nếu ghi chú đã bị xóa, chỉ âm thanh được để lại trong media của thư mục dữ liệu và ứng dụng báo vị trí.'
  },
  '파일로 저장하거나 지우기': { en: 'Save as a file or delete', ja: 'ファイルに保存または削除', 'zh-Hans': '保存为文件或删除', vi: 'Lưu thành tệp hoặc xóa' },
  '듣는 띠의 ‘…’에서 ‘파일로 저장’을 고르면 다른 프로그램에서도 열리는 M4A로 바꿉니다. 적은 때와 표시는 넣지 않습니다. ‘녹음 지우기’는 소리와 시각만 치우고 적은 글은 남깁니다. 지운 소리는 30일 동안 휴지통의 ‘첨부 파일’에 있습니다.': {
    en: 'Choose “Save as file” in “…” on the player to convert the recording to M4A, which other programs can open. Times and marks aren’t included. “Delete recording” removes only the audio and the times; your text stays. Deleted audio is under “Attachments” in the Trash for 30 days.',
    ja: '再生バーの「…」で「ファイルに保存」を選ぶと、ほかのプログラムでも開けるM4Aに変換します。書いた時刻とマークは入れません。「録音を削除」は音声と時刻だけを取り除き、書いた文章は残します。削除した音声は30日間、ゴミ箱の「添付ファイル」にあります。',
    'zh-Hans': '在播放条的“…”中选择“保存为文件”，会转换为其他程序也能打开的 M4A，不包含书写时间和标记。“删除录音”只移除录音和时间，保留写下的文字。删除的录音会在回收站的“附件”中保留 30 天。',
    vi: 'Chọn “Lưu thành tệp” trong “…” của thanh nghe để chuyển sang M4A mà chương trình khác cũng mở được. Thời điểm viết và dấu không được đưa vào. “Xóa bản ghi âm” chỉ bỏ âm thanh và thời điểm, giữ lại chữ đã viết. Âm thanh đã xóa nằm trong “Tệp đính kèm” của Thùng rác 30 ngày.'
  },
  '내보낼 때': { en: 'When you export', ja: 'エクスポートするとき', 'zh-Hans': '导出时', vi: 'Khi xuất' },
  '기록을 Markdown으로 내보낼 때 녹음은 처음에 빼 둡니다. 함께 보내려면 내보내기 창에서 ‘회의 녹음 넣기’를 켜세요.': {
    en: 'When you export a note as Markdown, recordings are left out at first. To send them along, turn on “Include meeting recordings” in the export window.',
    ja: 'ノートをMarkdownでエクスポートするとき、録音は最初は除いてあります。一緒に送るには、エクスポートのウィンドウで「会議の録音を含める」をオンにしてください。',
    'zh-Hans': '将笔记导出为 Markdown 时，默认不包含录音。需要一并发送时，请在导出窗口中开启“包含会议录音”。',
    vi: 'Khi xuất ghi chú sang Markdown, bản ghi âm lúc đầu được bỏ ra. Muốn gửi kèm, bật “Kèm bản ghi âm cuộc họp” trong cửa sổ xuất.'
  },
  '온라인 회의': { en: 'Online meetings', ja: 'オンライン会議', 'zh-Hans': '线上会议', vi: 'Cuộc họp trực tuyến' },
  '마이크에 들리는 소리만 담습니다. 헤드셋을 쓰면 상대의 말이 담기지 않습니다. 컴퓨터에서 나는 소리까지 담으려면 ‘화면 녹화’에서 컴퓨터 소리를 켜세요.': {
    en: 'Only what the microphone hears is recorded. If you wear a headset, the other people’s voices aren’t included. To record the computer’s sound too, turn on computer sound in “Screen recording”.',
    ja: 'マイクに入る音だけを録音します。ヘッドセットを使うと、相手の声は録音されません。パソコンから出る音まで録音するには、「画面録画」でパソコンの音をオンにしてください。',
    'zh-Hans': '只录制麦克风听到的声音。使用耳机时，不会录到对方的声音。要同时录制电脑播放的声音，请在“录屏”中开启电脑声音。',
    vi: 'Chỉ ghi âm thanh vào micrô. Nếu đeo tai nghe, tiếng của người kia không được ghi. Muốn ghi cả âm thanh phát ra từ máy tính, hãy bật âm thanh máy tính trong “Quay màn hình”.'
  },
  '내가 함께하는 대화만 녹음하고, 함께 있는 사람에게 녹음한다고 알리세요. 내가 끼지 않은 비공개 대화를 녹음하면 통신비밀보호법 위반이 될 수 있습니다. 회사의 녹음 규칙은 따로 확인하세요. 관리자가 정책 파일로 녹음을 끌 수도 있습니다.': {
    en: 'Record only conversations you take part in, and tell the others that you’re recording. In Korea, recording a private conversation you aren’t part of can violate the Protection of Communications Secrets Act; check the law where you are. Check your company’s recording rules separately. An administrator can also turn off recording with the policy file.',
    ja: '自分が参加している会話だけを録音し、一緒にいる人に録音することを伝えてください。韓国では、自分が加わっていない非公開の会話を録音すると通信秘密保護法に違反することがあります。お使いの国の法律も確認してください。会社の録音規則は別に確認してください。管理者がポリシーファイルで録音をオフにすることもあります。',
    'zh-Hans': '只录制自己参与的谈话，并告知在场的人正在录音。在韩国，录制自己未参与的非公开谈话可能违反《通信秘密保护法》，请同时确认所在地的法律。公司的录音规定请另行确认。管理员也可以通过策略文件关闭录音。',
    vi: 'Chỉ ghi âm cuộc trò chuyện mà bạn tham gia và báo cho những người có mặt biết. Tại Hàn Quốc, ghi âm cuộc trò chuyện riêng tư mà mình không tham gia có thể vi phạm Luật Bảo vệ bí mật thông tin liên lạc; hãy kiểm tra luật nơi bạn ở. Quy định ghi âm của công ty cần xem riêng. Quản trị viên cũng có thể tắt ghi âm bằng tệp chính sách.'
  },
  '사이드바의 ‘도구’나 {{command_palette}}에서 ‘동영상 편집’을 고르면 따로 뜨는 창에서 엽니다. 영상을 창으로 끌어다 놓거나 [[Ctrl+O]]로 고릅니다. MP4, MOV, WebM, MKV 영상과 그림, 소리 파일을 열고, 여럿을 놓으면 차례로 이어 붙입니다. 화면 녹화를 끝낸 카드에서 ‘간단’이나 ‘전문가’를 눌러도 됩니다. 원본 파일은 바꾸지 않습니다.': {
    en: 'Choose “Video editor” under “Tools” in the sidebar or in {{command_palette}} to open it in a separate window. Drop a video on the window or choose one with [[Ctrl+O]]. It opens MP4, MOV, WebM and MKV videos, images and audio files; drop several to join them in order. You can also click “Simple” or “Expert” on the card after a screen recording. The original files aren’t changed.',
    ja: 'サイドバーの「ツール」または{{command_palette}}で「動画編集」を選ぶと、別のウィンドウで開きます。動画をウィンドウにドロップするか、[[Ctrl+O]]で選びます。MP4、MOV、WebM、MKVの動画と画像、音声ファイルを開き、複数をドロップすると順につなぎます。画面録画を終えたカードで「かんたん」か「エキスパート」をクリックしてもかまいません。元のファイルは変えません。',
    'zh-Hans': '在侧边栏的“工具”或 {{command_palette}} 中选择“视频编辑”，会在单独的窗口中打开。将视频拖入窗口，或按 [[Ctrl+O]] 选择。可打开 MP4、MOV、WebM、MKV 视频以及图片和音频文件，拖入多个会依次连接。也可以在录屏结束后的卡片中点按“简易”或“专家”。不会更改原文件。',
    vi: 'Chọn “Dựng video” trong “Công cụ” ở thanh bên hoặc trong {{command_palette}} để mở trong cửa sổ riêng. Kéo thả video vào cửa sổ hoặc chọn bằng [[Ctrl+O]]. Mở được video MP4, MOV, WebM, MKV, ảnh và tệp âm thanh; thả nhiều tệp thì nối theo thứ tự. Cũng có thể nhấn “Đơn giản” hoặc “Chuyên gia” trên thẻ sau khi quay màn hình. Tệp gốc không thay đổi.'
  },
  '시작 메뉴의 ‘DotMemo 동영상 편집’을 누르면 기록 창을 열지 않고 동영상 편집만 켭니다. 탐색기에서 영상을 마우스 오른쪽 단추로 누르고 ‘연결 프로그램’으로 열어도 됩니다. 첫 화면의 ‘바로 녹화하기’로 찍어 와서 이어 고칠 수도 있습니다. 만든 영상은 ‘동영상’ 폴더의 DotMemo에 저장하고 기록에는 아무것도 남기지 않습니다. 저장할 폴더는 설정의 ‘도구’에서 바꿉니다.': {
    en: 'Choose “DotMemo Video editor” in the Start menu to start only the video editor, without opening the notes window. You can also right-click a video in File Explorer and open it with “Open with”. “Record now” on the first screen lets you record something and go on editing it. Finished videos are saved to DotMemo in the Videos folder and nothing is left in your notes. Change the folder under “Tools” in Settings.',
    ja: 'スタートメニューの「DotMemo 動画編集」をクリックすると、ノートのウィンドウを開かずに動画編集だけを起動します。エクスプローラーで動画を右クリックし、「プログラムから開く」で開くこともできます。最初の画面の「今すぐ録画」で録画し、続けて編集することもできます。作った動画は「ビデオ」フォルダーのDotMemoに保存し、ノートには何も残しません。保存するフォルダーは設定の「ツール」で変えます。',
    'zh-Hans': '点按“开始”菜单中的“DotMemo 视频编辑”，可不打开笔记窗口而只启动视频编辑。也可以在文件资源管理器中右键点按视频，用“打开方式”打开。还可以用首屏的“立即录屏”录制后继续编辑。生成的视频保存到“视频”文件夹的 DotMemo 中，笔记中不会留下任何内容。保存文件夹可在设置的“工具”中更改。',
    vi: 'Chọn “DotMemo Dựng video” trong menu Start để chỉ mở dựng video mà không mở cửa sổ ghi chú. Cũng có thể nhấn chuột phải vào video trong File Explorer rồi mở bằng “Mở bằng”. “Quay ngay” ở màn hình đầu cho phép quay rồi sửa tiếp. Video tạo ra được lưu vào DotMemo trong thư mục Video và không để lại gì trong ghi chú. Đổi thư mục lưu trong mục “Công cụ” của Cài đặt.'
  },
  '메뉴 막대의 DotMemo 아이콘이나 Dock 아이콘의 메뉴에서 ‘동영상 편집’을 누르면 기록 창을 열지 않고 동영상 편집만 켭니다. 첫 화면의 ‘바로 녹화하기’로 찍어 와서 이어 고칠 수도 있습니다. 만든 영상은 ‘동영상’ 폴더의 DotMemo에 저장하고 기록에는 아무것도 남기지 않습니다. 저장할 폴더는 설정의 ‘도구’에서 바꿉니다.': {
    en: 'Choose “Video editor” in the menu of the DotMemo icon in the menu bar or the Dock to start only the video editor, without opening the notes window. “Record now” on the first screen lets you record something and go on editing it. Finished videos are saved to DotMemo in the Movies folder and nothing is left in your notes. Change the folder under “Tools” in Settings.',
    ja: 'メニューバーのDotMemoアイコン、またはDockアイコンのメニューで「動画編集」をクリックすると、ノートのウィンドウを開かずに動画編集だけを起動します。最初の画面の「今すぐ録画」で録画し、続けて編集することもできます。作った動画は「ムービー」フォルダーのDotMemoに保存し、ノートには何も残しません。保存するフォルダーは設定の「ツール」で変えます。',
    'zh-Hans': '在菜单栏的 DotMemo 图标或程序坞图标的菜单中点按“视频编辑”，可不打开笔记窗口而只启动视频编辑。还可以用首屏的“立即录屏”录制后继续编辑。生成的视频保存到“影片”文件夹的 DotMemo 中，笔记中不会留下任何内容。保存文件夹可在设置的“工具”中更改。',
    vi: 'Chọn “Dựng video” trong menu của biểu tượng DotMemo trên thanh menu hoặc Dock để chỉ mở dựng video mà không mở cửa sổ ghi chú. “Quay ngay” ở màn hình đầu cho phép quay rồi sửa tiếp. Video tạo ra được lưu vào DotMemo trong thư mục Phim và không để lại gì trong ghi chú. Đổi thư mục lưu trong mục “Công cụ” của Cài đặt.'
  },
  '구간 들어내기': { en: 'Cut out a part', ja: '一部を取り除く', 'zh-Hans': '删除一段', vi: 'Bỏ một đoạn' },
  '아래 시간 줄에서 영상 위를 죽 끌면 그 구간이 표시되고, ‘들어내기’를 누르면 빠집니다. 뒤의 영상이 당겨져 빈틈이 생기지 않고, 넣어 둔 글과 가리기도 제 장면을 따라갑니다. [[Delete]]도 같습니다.': {
    en: 'Drag along the video in the timeline below to mark a part, and click “Cut out” to remove it. The rest moves up so there’s no gap, and the text and redactions you added stay with their scenes. [[Delete]] does the same.',
    ja: '下のタイムラインで動画の上をドラッグするとその区間が示され、「取り除く」をクリックすると消えます。後ろの動画が詰まって隙間はできず、入れておいたテキストと隠した部分もそれぞれの場面についていきます。[[Delete]]でも同じです。',
    'zh-Hans': '在下方时间轴的视频上拖动，会标出该段，点按“剪掉”即可删去。后面的视频会前移，不留空隙，已添加的文字和遮盖也会跟随各自的画面。按 [[Delete]] 效果相同。',
    vi: 'Kéo dọc theo video trên dòng thời gian phía dưới để đánh dấu một đoạn, nhấn “Cắt bỏ” để bỏ. Phần sau dồn lên nên không có khoảng trống, chữ và phần che đã thêm vẫn đi theo cảnh của chúng. [[Delete]] cũng có tác dụng như vậy.'
  },
  '나누고 앞뒤 자르기': { en: 'Split and trim', ja: '分割と前後のカット', 'zh-Hans': '分割和修剪前后', vi: 'Tách và cắt đầu, cuối' },
  '재생 자리에서 [[S]]를 누르면 영상을 둘로 나눕니다. [[Q]]는 거기까지의 앞을, [[W]]는 거기부터 뒤를 잘라 냅니다. 조각의 양 끝을 끌어도 됩니다. 나눈 조각은 끌어서 차례를 바꾸고, 고르면 소리의 크기와, 소리가 서서히 커지고 작아지는 시간을 정합니다. [[Ctrl+B]]로도 나눕니다.': {
    en: 'Press [[S]] at the playhead to split the video in two. [[Q]] cuts away everything before it and [[W]] everything after it. You can also drag the ends of a clip. Drag clips to reorder them; select one to set its volume and how long the sound fades in and out. [[Ctrl+B]] splits too.',
    ja: '再生位置で[[S]]を押すと動画を2つに分けます。[[Q]]はそこまでの前を、[[W]]はそこから後ろを切り取ります。クリップの両端をドラッグしてもかまいません。分けたクリップはドラッグして順番を変え、選ぶと音の大きさと、音がだんだん大きく・小さくなる時間を決められます。[[Ctrl+B]]でも分けられます。',
    'zh-Hans': '在播放头处按 [[S]] 将视频分成两段。[[Q]] 剪去此处之前的部分，[[W]] 剪去此处之后的部分。也可以拖动片段的两端。拖动片段可更改顺序，选中后可设定音量以及声音淡入淡出的时间。按 [[Ctrl+B]] 也可分割。',
    vi: 'Nhấn [[S]] ở vị trí phát để tách video làm hai. [[Q]] cắt bỏ phần phía trước, [[W]] cắt bỏ phần phía sau. Cũng có thể kéo hai đầu của đoạn. Kéo các đoạn để đổi thứ tự; chọn một đoạn để đặt âm lượng và thời gian âm thanh to dần, nhỏ dần. [[Ctrl+B]] cũng để tách.'
  },
  '확대, 가리기, 화살표, 제목, 자막': { en: 'Zoom, redactions, arrows, titles, captions', ja: '拡大、隠す、矢印、タイトル、字幕', 'zh-Hans': '放大、遮盖、箭头、标题、字幕', vi: 'Phóng to, che, mũi tên, tiêu đề, phụ đề' },
  '[[1]]부터 [[5]]까지 누르면 재생 자리에 넣습니다. 미리 보기에서 끌어 자리와 크기를 정하고, 시간 줄에서 끌어 언제 나올지 정합니다. 글은 오른쪽 판에서 씁니다. ‘확대’는 그 자리로 다가갔다가 돌아옵니다.': {
    en: 'Press [[1]] to [[5]] to add one at the playhead. Drag in the preview to set its place and size, and in the timeline to set when it appears. Write text in the panel on the right. “Zoom in” moves in on that spot and comes back.',
    ja: '[[1]]から[[5]]を押すと再生位置に入れます。プレビューでドラッグして場所と大きさを、タイムラインでドラッグして出る時間を決めます。テキストは右のパネルで書きます。「拡大」はその場所に近づいてから戻ります。',
    'zh-Hans': '按 [[1]] 到 [[5]] 可在播放头处添加。在预览中拖动设定位置和大小，在时间轴中拖动设定出现的时间。文字在右侧面板中填写。“放大”会靠近该处再返回。',
    vi: 'Nhấn [[1]] đến [[5]] để thêm vào vị trí phát. Kéo trong phần xem trước để đặt vị trí và kích thước, kéo trên dòng thời gian để đặt lúc xuất hiện. Viết chữ ở bảng bên phải. “Phóng to” tiến lại gần chỗ đó rồi trở về.'
  },
  '자막 꾸미기': { en: 'Style captions', ja: '字幕を飾る', 'zh-Hans': '美化字幕', vi: 'Trang trí phụ đề' },
  '자막을 고르면 오른쪽 판에서 모양 여덟 가지를 지금 영상 위에 그려 보여 줍니다. 고르면 모든 자막이 함께 바뀝니다. 하나만 바꾸려면 ‘이 자막만 다르게’를 켭니다. 전문가 모드에서는 글씨체, 굵기, 색, 크기, 바탕, 자리와 나타나는 모습까지 정합니다. 제목과 마무리 글도 같은 방법으로 꾸밉니다. 이 컴퓨터에 깔린 글꼴도 고를 수 있지만, 그 글꼴이 없는 컴퓨터에서 열면 기본 글꼴로 그리고 알려 줍니다.': {
    en: 'Select a caption and the panel on the right shows eight styles drawn on the current video. Choosing one changes all captions together. To change only one, turn on “Change only this one (captions)”. In Expert mode you can set the font, weight, color, size, background, place and how it appears. Titles and end text are styled the same way. You can also choose fonts installed on this computer, but on a computer without that font the text is drawn in the default font and you’re told.',
    ja: '字幕を選ぶと、右のパネルに8つのスタイルを今の動画の上に描いて見せます。選ぶとすべての字幕が一緒に変わります。1つだけ変えるには「この字幕だけ変える」をオンにします。エキスパートモードでは書体、太さ、色、大きさ、背景、場所、現れ方まで決められます。タイトルと終わりのテキストも同じ方法で飾ります。このパソコンに入っているフォントも選べますが、そのフォントがないパソコンで開くと標準のフォントで描いて知らせます。',
    'zh-Hans': '选择字幕后，右侧面板会在当前视频上绘出八种样式。选择后所有字幕一起改变。只想更改一条时，请开启“仅更改此字幕”。在专家模式中可设定字体、粗细、颜色、大小、底色、位置和出现方式。标题和结尾文字也以同样的方式设置。也可以选择此电脑上安装的字体，但在没有该字体的电脑上打开时，会以默认字体显示并提示。',
    vi: 'Chọn một phụ đề, bảng bên phải hiện tám kiểu vẽ trên video hiện tại. Chọn kiểu nào thì mọi phụ đề cùng đổi. Muốn đổi riêng một phụ đề, bật “Chỉ đổi riêng mục này (phụ đề)”. Ở chế độ Chuyên gia, có thể đặt phông chữ, độ đậm, màu, cỡ, nền, vị trí và cách xuất hiện. Tiêu đề và chữ kết cũng trang trí như vậy. Có thể chọn phông chữ cài trên máy tính này, nhưng khi mở ở máy không có phông đó, chữ được vẽ bằng phông mặc định và ứng dụng sẽ báo.'
  },
  '자막을 고르고 오른쪽 판의 ‘말하는 낱말’을 펴면, 말하는 때에 맞춰 낱말을 하나씩 드러냅니다. ‘색’, ‘판’, ‘크게’, ‘말한 데까지’ 가운데 고르고 색도 넷 가운데 정합니다. 모든 자막에 함께 적용됩니다. 전문가 모드에서는 ‘자막’ 판의 ‘모양’에 있습니다. 말하는 때는 자막의 길이를 글자 수로 나누어 어림하므로, 말과 어긋나면 시간 줄에서 자막의 시작과 끝을 맞추세요.': {
    en: 'Select a caption and open “Spoken word” in the panel on the right to bring out the words one by one as they’re spoken. Choose “Color”, “Box”, “Large” or “Words spoken so far”, and one of four colors. It applies to all captions. In Expert mode it’s under “Style” in the “Captions” panel. The timing is estimated by dividing the caption’s length by its number of letters, so if it doesn’t match the speech, adjust the start and end of the caption in the timeline.',
    ja: '字幕を選んで右のパネルの「話している単語」を開くと、話すのに合わせて単語を1つずつ際立たせます。「色」「ボックス」「大きく」「話したところまで」から選び、色も4つから決めます。すべての字幕に適用されます。エキスパートモードでは「字幕」パネルの「スタイル」にあります。話す時点は字幕の長さを文字数で割って見積もるため、話とずれるときはタイムラインで字幕の始まりと終わりを合わせてください。',
    'zh-Hans': '选择字幕并展开右侧面板的“正在说的词”，会随着讲话逐词突出显示。可从“颜色”“底框”“大”“已说的部分”中选择，颜色也有四种可选。会应用到所有字幕。在专家模式中位于“字幕”面板的“样式”中。讲话时间是用字幕时长除以字数估算的，如果与讲话对不上，请在时间轴中调整字幕的开始和结束。',
    vi: 'Chọn phụ đề và mở “Từ đang nói” ở bảng bên phải để làm nổi từng từ theo lời nói. Chọn “Màu”, “Khung nền”, “Lớn” hoặc “Đến chỗ đã nói”, và một trong bốn màu. Áp dụng cho mọi phụ đề. Ở chế độ Chuyên gia, mục này nằm trong “Kiểu” của bảng “Phụ đề”. Thời điểm nói được ước tính bằng cách chia độ dài phụ đề cho số chữ, nên nếu lệch với lời nói, hãy chỉnh đầu và cuối phụ đề trên dòng thời gian.'
  },
  '전문가 모드에서 [[Ctrl+F]]를 누르거나 ‘자막’ 판의 돋보기를 누릅니다. 찾을 말을 적으면 몇 군데인지 보이고, [[Enter]]로 다음, [[Shift+Enter]]로 앞의 것으로 갑니다. ‘바꾸기’는 하나씩, ‘모두 바꾸기’는 한 번에 바꿉니다. 되돌리기 한 번이면 모두 돌아옵니다.': {
    en: 'In Expert mode, press [[Ctrl+F]] or click the magnifier in the “Captions” panel. Type the words to find and you see how many there are; [[Enter]] goes to the next and [[Shift+Enter]] to the previous. “Replace” changes them one by one, “Replace all” all at once. One undo brings everything back.',
    ja: 'エキスパートモードで[[Ctrl+F]]を押すか、「字幕」パネルの虫眼鏡をクリックします。探す言葉を書くと何か所あるかが表示され、[[Enter]]で次、[[Shift+Enter]]で前に移ります。「置換」は1つずつ、「すべて置換」は一度に変えます。元に戻すのは1回ですべて戻ります。',
    'zh-Hans': '在专家模式中按 [[Ctrl+F]]，或点按“字幕”面板的放大镜。输入要查找的文字会显示有几处，[[Enter]] 到下一处，[[Shift+Enter]] 到上一处。“替换”逐个更改，“全部替换”一次更改。撤销一次即可全部恢复。',
    vi: 'Ở chế độ Chuyên gia, nhấn [[Ctrl+F]] hoặc nhấn kính lúp ở bảng “Phụ đề”. Nhập từ cần tìm thì thấy có mấy chỗ; [[Enter]] sang chỗ sau, [[Shift+Enter]] về chỗ trước. “Thay thế” đổi từng chỗ, “Thay tất cả” đổi một lần. Hoàn tác một lần là trở lại hết.'
  },
  '창 위에서 ‘전문가’를 고르면 왼쪽에 재료, 글, 자막, 전환, 효과, 강조, 소리의 판이 나오고 시간 줄이 여러 줄이 됩니다. 줄마다 숨기거나 소리를 끕니다. ‘간단’으로 돌아가도 넣은 것은 그대로 그려지고, 보이지 않는 것이 몇 개인지 알려 줍니다.': {
    en: 'Choose “Expert” at the top of the window and panels for media, text, captions, transitions, effects, highlights and sound appear on the left, and the timeline gets several tracks. Hide or mute each track. If you go back to “Simple”, what you added is still drawn and you’re told how many items aren’t shown.',
    ja: 'ウィンドウの上で「エキスパート」を選ぶと、左に素材、テキスト、字幕、トランジション、効果、強調、音のパネルが出て、タイムラインが複数のトラックになります。トラックごとに隠すか音を消します。「かんたん」に戻っても入れたものはそのまま描かれ、表示されていないものがいくつあるかを知らせます。',
    'zh-Hans': '在窗口上方选择“专家”，左侧会出现素材、文字、字幕、转场、效果、高亮和声音面板，时间轴变为多条轨道。每条轨道可隐藏或静音。回到“简易”后，已添加的内容仍会照常绘制，并提示有几项未显示。',
    vi: 'Chọn “Chuyên gia” ở phía trên cửa sổ, các bảng tư liệu, chữ, phụ đề, chuyển cảnh, hiệu ứng, nhấn mạnh và âm thanh hiện ở bên trái, dòng thời gian có nhiều rãnh. Mỗi rãnh có thể ẩn hoặc tắt tiếng. Quay về “Đơn giản” thì những gì đã thêm vẫn được vẽ, và ứng dụng cho biết có mấy mục không hiện.'
  },
  '얹기, 전환, 효과': { en: 'Overlays, transitions, effects', ja: '重ね合わせ、トランジション、効果', 'zh-Hans': '叠加、转场、效果', vi: 'Chồng lên, chuyển cảnh, hiệu ứng' },
  '전문가 모드에서 ‘재료’의 영상과 그림을 누르면 영상 위에 얹습니다. 미리 보기에서 끌어 옮기고 크기를 바꿉니다. ‘전환’은 두 조각의 이음매에 넣습니다. [[T]]를 누르면 재생 자리에서 가까운 이음매에 넣습니다. ‘효과’에서는 색과 움직임을 고르고, 조각을 고르면 오른쪽 판에서 빠르기와 서서히 나타나는 시간을 정합니다. 빠르기를 바꾼 조각의 소리는 나지 않습니다.': {
    en: 'In Expert mode, click a video or image in “Media” to lay it over the video. Drag in the preview to move and resize it. “Transitions” go at the join of two clips; [[T]] adds one at the join nearest the playhead. In “Effects”, choose colors and motion; select a clip to set its speed and how long it takes to fade in in the panel on the right. A clip with a changed speed has no sound.',
    ja: 'エキスパートモードで「素材」の動画と画像をクリックすると、動画の上に重ねます。プレビューでドラッグして動かし、大きさを変えます。「トランジション」は2つのクリップのつなぎ目に入れます。[[T]]を押すと再生位置に近いつなぎ目に入れます。「効果」では色と動きを選び、クリップを選ぶと右のパネルで速さと、だんだん現れる時間を決めます。速さを変えたクリップの音は出ません。',
    'zh-Hans': '在专家模式中点按“素材”里的视频和图片，会叠加到视频上。在预览中拖动可移动和更改大小。“转场”放在两个片段的衔接处，按 [[T]] 会放到离播放头最近的衔接处。在“效果”中选择颜色和动态，选择片段后可在右侧面板设定速度和淡入时间。更改了速度的片段没有声音。',
    vi: 'Ở chế độ Chuyên gia, nhấn video hay ảnh trong “Tư liệu” để chồng lên video. Kéo trong phần xem trước để di chuyển và đổi kích thước. “Chuyển cảnh” đặt ở chỗ nối của hai đoạn; nhấn [[T]] để thêm vào chỗ nối gần vị trí phát nhất. Trong “Hiệu ứng”, chọn màu và chuyển động; chọn một đoạn để đặt tốc độ và thời gian hiện dần ở bảng bên phải. Đoạn đã đổi tốc độ thì không có tiếng.'
  },
  '전문가 모드의 ‘소리’에서 소리 파일을 배경음이나 목소리로 넣습니다. ‘말할 때 줄이기’를 켜면 말하는 동안 배경음이 작아집니다.': {
    en: 'Add audio files as background music or voice in “Sound” in Expert mode. Turn on “Lower during speech” to make the background quieter while someone is talking.',
    ja: 'エキスパートモードの「音」で、音声ファイルをBGMか声として入れます。「話している間は下げる」をオンにすると、話している間はBGMが小さくなります。',
    'zh-Hans': '在专家模式的“声音”中，可将音频文件作为背景音乐或人声添加。开启“说话时降低”后，讲话期间背景音乐会变小。',
    vi: 'Trong “Âm thanh” ở chế độ Chuyên gia, thêm tệp âm thanh làm nhạc nền hoặc giọng nói. Bật “Giảm khi có tiếng nói” để nhạc nền nhỏ lại khi có người nói.'
  },
  '가릴 때': { en: 'When you redact', ja: '隠すとき', 'zh-Hans': '遮盖时', vi: 'Khi che' },
  '비밀번호나 이름처럼 꼭 숨길 것은 단색 ‘가리기’로 덮으세요. 만든 영상에는 덮은 자리의 원래 모습이 들어가지 않습니다. ‘흐림’과 ‘모자이크’로 가린 글자는 되살릴 수 있어 내보내기 전에 알려 줍니다. 원본 영상에는 가리지 않은 모습이 그대로 있으니, 보낼 때는 만든 영상을 보내세요. 얹은 영상까지 가리려면 ‘얹은 영상도 가리기’를 켭니다.': {
    en: 'Cover things that must stay hidden, such as passwords and names, with the solid color “Redact”. The finished video doesn’t contain what was under it. Text hidden with “Blur” or “Mosaic” can sometimes be recovered, so you’re told before exporting. The original video still shows everything, so send the finished one. To redact overlaid videos as well, turn on “Redact overlaid videos too”.',
    ja: 'パスワードや名前のように必ず隠すものは、単色の「隠す」で覆ってください。作った動画には覆った場所の元の内容は入りません。「ぼかし」と「モザイク」で隠した文字は復元されることがあるため、エクスポートの前に知らせます。元の動画には隠していない映像がそのまま残っているので、送るときは作った動画を送ってください。重ねた動画まで隠すには「重ねた動画も隠す」をオンにします。',
    'zh-Hans': '密码和姓名等必须隐藏的内容，请用单色的“遮盖”覆盖。生成的视频中不包含被覆盖处的原貌。用“模糊”和“马赛克”遮盖的文字有可能被还原，因此导出前会提示。原视频中仍是未遮盖的画面，发送时请发送生成的视频。要连叠加的视频一起遮盖，请开启“叠加的视频也遮盖”。',
    vi: 'Những thứ nhất định phải giấu như mật khẩu và tên, hãy phủ bằng “Che” một màu. Video tạo ra không chứa hình gốc ở chỗ đã phủ. Chữ giấu bằng “Làm mờ” hay “Khảm” có thể bị khôi phục nên ứng dụng báo trước khi xuất. Video gốc vẫn còn nguyên phần chưa che, nên khi gửi hãy gửi video đã tạo. Muốn che cả video chồng lên, bật “Che cả video chồng lên”.'
  },
  '자막 파일': { en: 'Caption files', ja: '字幕ファイル', 'zh-Hans': '字幕文件', vi: 'Tệp phụ đề' },
  '자막 파일(SRT, VTT)을 창에 끌어다 놓거나, 위쪽의 이름을 누르고 ‘자막 가져오기’를 고르면 있던 자막과 바꿉니다. 메모장에서 ANSI로 저장한 한글 파일도 읽습니다. ‘내보내기’의 ‘자막’에서 자막만 따로 저장합니다. 자막 파일에는 글과 시각만 담기고 꾸민 모양은 담기지 않습니다. 영상으로 만들 때는 자막이 그림에 함께 들어갑니다.': {
    en: 'Drop a caption file (SRT, VTT) on the window, or click the name at the top and choose “Import captions”, to replace the current captions. Korean files saved as ANSI in Notepad can be read too. “Captions” under “Export” saves only the captions. Caption files contain only text and times, not the styling. When you make a video, the captions are part of the picture.',
    ja: '字幕ファイル(SRT、VTT)をウィンドウにドロップするか、上の名前をクリックして「字幕をインポート」を選ぶと、今の字幕と置き換えます。メモ帳でANSIとして保存した韓国語のファイルも読み取ります。「エクスポート」の「字幕」で字幕だけを別に保存します。字幕ファイルに入るのはテキストと時刻だけで、飾りは入りません。動画を作るときは、字幕が映像に一緒に入ります。',
    'zh-Hans': '将字幕文件（SRT、VTT）拖入窗口，或点按上方的名称选择“导入字幕”，会替换现有字幕。也能读取在记事本中以 ANSI 保存的韩文文件。在“导出”的“字幕”中可单独保存字幕。字幕文件只包含文字和时间，不包含样式。生成视频时，字幕会直接绘入画面。',
    vi: 'Kéo thả tệp phụ đề (SRT, VTT) vào cửa sổ, hoặc nhấn tên ở phía trên và chọn “Nhập phụ đề”, để thay phụ đề hiện có. Đọc được cả tệp tiếng Hàn lưu bằng ANSI trong Notepad. “Phụ đề” trong “Xuất” lưu riêng phụ đề. Tệp phụ đề chỉ có chữ và thời gian, không có kiểu trang trí. Khi tạo video, phụ đề nằm luôn trong hình.'
  },
  '[[Ctrl+E]]를 누르고 크기를 고릅니다. ‘파일로 만들기’는 MP4 파일로 저장하고, ‘만들어 오늘 일지에 붙이기’는 일지에 넣습니다. 만드는 동안에도 계속 고칠 수 있고, 그때 고친 것은 들어가지 않습니다. ‘지금 장면’은 보이는 장면을 그림으로 저장합니다.': {
    en: 'Press [[Ctrl+E]] and choose a size. “Create a file” saves an MP4 file, and “Create and attach to today’s journal” puts it in the journal. You can keep editing while it’s being made; those changes aren’t included. “Current frame” saves the scene you see as an image.',
    ja: '[[Ctrl+E]]を押して大きさを選びます。「ファイルを作成」はMP4ファイルとして保存し、「作成して今日の日誌に添付」は日誌に入れます。作成中も編集を続けられ、その間に直したものは入りません。「今の場面」は表示されている場面を画像として保存します。',
    'zh-Hans': '按 [[Ctrl+E]] 并选择大小。“生成文件”保存为 MP4 文件，“生成并附加到今日日志”放入日志。生成期间可继续编辑，那时所做的修改不会包含在内。“当前画面”将显示的画面保存为图片。',
    vi: 'Nhấn [[Ctrl+E]] và chọn kích thước. “Tạo thành tệp” lưu thành tệp MP4, “Tạo và đính kèm vào nhật ký hôm nay” đưa vào nhật ký. Trong lúc tạo vẫn sửa tiếp được, những thay đổi khi đó không được đưa vào. “Khung hình hiện tại” lưu cảnh đang thấy thành ảnh.'
  },
  '고친 것은 저절로 저장합니다. 앱이 꺼져도 다시 열면 이어서 하고, 첫 화면과 ‘도구’의 최근 작업에서 예전 프로젝트를 엽니다. 프로젝트는 원본 영상의 자리만 적어 두므로 원본을 지우면 만들 수 없습니다. 옮겼으면 ‘다시 잇기’로 고릅니다. 프로젝트는 백업에 들어가지만 원본 영상은 들어가지 않으니 원본은 따로 보관하세요. 두 컴퓨터 맞추기에는 둘 다 들어가지 않습니다.': {
    en: 'Your edits are saved automatically. If the app closes, you can continue when you open it again, and earlier projects open from the first screen and from Recent work under “Tools”. A project only notes where the original videos are, so if you delete them the video can’t be made. If you moved them, choose them again with “Relink”. Projects are in backups but original videos aren’t, so keep the originals separately. Neither is part of two-computer sync.',
    ja: '直したものは自動で保存します。アプリが終了しても開き直せば続きから行え、最初の画面と「ツール」の最近の作業から以前のプロジェクトを開きます。プロジェクトには元の動画の場所だけを書いておくため、元の動画を削除すると作成できません。移動したときは「再リンク」で選びます。プロジェクトはバックアップに入りますが元の動画は入らないため、元の動画は別に保管してください。2台のパソコンの同期にはどちらも入りません。',
    'zh-Hans': '修改会自动保存。应用关闭后重新打开可继续，也可从首屏和“工具”的最近的工作中打开以前的项目。项目只记录原视频的位置，删除原视频后就无法生成。如果移动过，请用“重新链接”选择。项目包含在备份中，但原视频不包含，请另行保管。两者都不包含在两台电脑的同步中。',
    vi: 'Những gì đã sửa được lưu tự động. Ứng dụng tắt rồi mở lại vẫn làm tiếp được, và mở các dự án cũ từ màn hình đầu hoặc từ việc gần đây trong “Công cụ”. Dự án chỉ ghi vị trí của video gốc, nên xóa video gốc thì không tạo được nữa. Nếu đã chuyển chỗ, chọn lại bằng “Liên kết lại”. Dự án có trong bản sao lưu nhưng video gốc thì không, nên hãy giữ riêng video gốc. Cả hai đều không có trong đồng bộ hai máy tính.'
  }
} as const satisfies TextTable
