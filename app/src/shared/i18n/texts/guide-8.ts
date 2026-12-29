import type { TextTable } from '.'

/** 5.34.0부터 1.0.0까지의 가이드와 새로운 기능 */
export default {
  '보고서의 프로젝트 현황': {
    en: 'Project status in reports',
    ja: 'レポートのプロジェクトの状況',
    'zh-Hans': '报告中的项目概况',
    vi: 'Tình hình dự án trong báo cáo'
  },
  '보고서 맨 위의 표에 프로젝트마다 상태, 이 기간에 끝낸 일, 남은 일, 지난 일, 다음 마감이 나옵니다. 끝낸 일도 남은 일도 없는 프로젝트는 나오지 않고, 하위 프로젝트는 상위에 더하지 않고 따로 셉니다. 지난 기간의 보고서에서는 그 기간이 끝난 날에 남아 있던 일을 셉니다. 상태는 지금의 것이고, 끝낸 날이 없는 할 일은 그 전에 끝낸 것으로 봅니다. 필요 없으면 ‘넣을 내용’에서 ‘프로젝트 현황’을 끕니다.': {
    en: 'The table at the top of a report shows each project’s status, tasks finished in the period, tasks still to do, overdue tasks and next due date. Projects with no finished or open tasks are left out, and subprojects are counted on their own, not added to the parent. A report for a past period counts the tasks that were still open on its last day. The status is the current one, and a finished task without a finish date counts as finished before then. If you don’t need the table, turn off “Project status” under “What to include”.',
    ja: 'レポートのいちばん上の表に、プロジェクトごとの状態、この期間に完了したタスク、残っているタスク、期限切れのタスク、次の期限が出ます。完了したタスクも残っているタスクもないプロジェクトは出ません。サブプロジェクトは上位に足さず、別に数えます。過去の期間のレポートでは、その期間の最終日に残っていたタスクを数えます。状態は現在のもので、終えた日のない完了タスクはそれより前に終えたものとして扱います。不要な場合は「入れる内容」で「プロジェクトの状況」をオフにします。',
    'zh-Hans': '报告最上方的表格列出每个项目的状态、本期完成的待办、未完成的待办、已逾期的待办和下个截止日期。既没有已完成也没有未完成待办的项目不会列出；子项目单独计算，不计入上级项目。以往时段的报告按该时段最后一天尚未完成的待办计算。状态为当前状态，没有完成日期的已完成待办视为在此之前完成。不需要时，在“要加入的内容”中关闭“项目概况”。',
    vi: 'Bảng ở đầu báo cáo cho biết trạng thái, việc đã xong trong kỳ, việc còn lại, việc quá hạn và hạn sắp tới của từng dự án. Dự án không có việc đã xong hay còn lại sẽ không hiện, và dự án con được tính riêng, không cộng vào dự án cha. Báo cáo của kỳ đã qua tính những việc còn lại vào ngày cuối kỳ đó. Trạng thái là trạng thái hiện tại, còn việc đã xong mà không có ngày hoàn thành được coi là xong trước đó. Nếu không cần, hãy tắt “Tình hình dự án” ở “Nội dung đưa vào”.'
  },
  '보고서에 프로젝트 현황표': {
    en: 'A project status table in reports',
    ja: 'レポートにプロジェクトの状況の表',
    'zh-Hans': '报告中新增项目概况表',
    vi: 'Bảng tình hình dự án trong báo cáo'
  },
  '주간·월간 보고서 맨 위에 프로젝트마다 상태, 이 기간에 끝낸 일, 남은 일, 지난 일, 다음 마감을 보여 주는 표가 들어갑니다. 필요 없으면 ‘넣을 내용’에서 ‘프로젝트 현황’을 끄세요.': {
    en: 'Weekly and monthly reports now start with a table of each project’s status, tasks finished in the period, tasks still to do, overdue tasks and next due date. If you don’t need it, turn off “Project status” under “What to include”.',
    ja: '週間・月間レポートのいちばん上に、プロジェクトごとの状態、この期間に完了したタスク、残っているタスク、期限切れのタスク、次の期限をまとめた表が入ります。不要な場合は「入れる内容」で「プロジェクトの状況」をオフにしてください。',
    'zh-Hans': '周报和月报的最上方会加入一张表，列出每个项目的状态、本期完成的待办、未完成的待办、已逾期的待办和下个截止日期。不需要时，请在“要加入的内容”中关闭“项目概况”。',
    vi: 'Đầu báo cáo tuần và báo cáo tháng có bảng cho biết trạng thái, việc đã xong trong kỳ, việc còn lại, việc quá hạn và hạn sắp tới của từng dự án. Nếu không cần, hãy tắt “Tình hình dự án” ở “Nội dung đưa vào”.'
  },
  'Word 표의 좁은 칸': {
    en: 'Narrow columns in Word tables',
    ja: 'Wordの表の狭い列',
    'zh-Hans': 'Word 表格中的窄列',
    vi: 'Cột hẹp trong bảng Word'
  },
  '기록이나 보고서를 Word로 저장할 때 표의 짧은 글이 한 글자씩 꺾이지 않도록 칸 너비를 맞춥니다.': {
    en: 'When you save a note or report as Word, table columns are sized so that short text no longer breaks one character at a time.',
    ja: 'ノートやレポートをWordとして保存するとき、表の短い文字が1文字ずつ折り返されないように列の幅を合わせます。',
    'zh-Hans': '将笔记或报告保存为 Word 时，会调整表格列宽，短文字不再逐字换行。',
    vi: 'Khi lưu ghi chú hoặc báo cáo thành Word, độ rộng cột được chỉnh để chữ ngắn không còn bị ngắt từng ký tự.'
  },
  '보고서에 문단과 그림이 그대로': {
    en: 'Paragraphs and pictures stay whole in reports',
    ja: 'レポートに段落と画像がそのまま',
    'zh-Hans': '报告中段落和图片保持原样',
    vi: 'Báo cáo giữ nguyên đoạn văn và hình'
  },
  '여러 줄로 쓴 문단이 줄마다 나뉘지 않고 한 항목으로 들어갑니다. 그림, 표, HTML, 구성도도 보고서 화면과 Word, PDF에 보이는 대로 들어갑니다. 글만 필요하면 ‘그림, 표, 코드’를 끄세요.': {
    en: 'A paragraph written over several lines goes in as one item instead of one item per line. Pictures, tables, HTML and diagrams appear as they look, on the report screen and in Word and PDF. For text only, turn off “Pictures, tables and code”.',
    ja: '複数行で書いた段落が、行ごとに分かれず1つの項目として入ります。画像、表、HTML、構成図も、レポートの画面とWord、PDFに見たままの形で入ります。文章だけが必要な場合は「画像、表、コード」をオフにしてください。',
    'zh-Hans': '写成多行的段落会作为一项放入，不再按行拆开。图片、表格、HTML 和结构图也会按所见的样子出现在报告画面、Word 和 PDF 中。只需要文字时，请关闭“图片、表格和代码”。',
    vi: 'Đoạn văn viết nhiều dòng được đưa vào thành một mục, không còn tách theo từng dòng. Hình, bảng, HTML và sơ đồ cũng hiện đúng như bạn thấy trên màn hình báo cáo, trong Word và PDF. Nếu chỉ cần chữ, hãy tắt “Hình, bảng và mã”.'
  },
  '결론만 모은 보고서': {
    en: 'A report of conclusions only',
    ja: '結論だけを集めたレポート',
    'zh-Hans': '只汇总结论的报告',
    vi: 'Báo cáo chỉ gồm kết luận'
  },
  '‘결론이나 첫 문단만’을 켜면 기록마다 ‘결론’이나 ‘요약’ 제목 아래의 글만 넣고, 그런 제목이 없으면 첫 문단이나 첫 항목 셋을 넣습니다. AI를 쓰지 않습니다. 월간 보고서에도 이제 기록에 적은 글을 넣을 수 있습니다.': {
    en: 'Turn on “Conclusion or first paragraph only” and each note adds only the text under a “Conclusion” or “Summary” heading, or its first paragraph or first three items if there is no such heading. No AI is used. Monthly reports can now include note text too.',
    ja: '「結論か最初の段落だけ」をオンにすると、ノートごとに「結論」や「要約」の見出しの下の文章だけが入り、そのような見出しがなければ最初の段落か最初の3項目が入ります。AIは使いません。月間レポートにもノートの文章を入れられるようになりました。',
    'zh-Hans': '开启“仅结论或第一段”后，每篇笔记只放入“结论”或“总结”标题下的内容；没有这类标题时，放入第一段或前三项。不使用 AI。月报现在也可以包含笔记中写的内容。',
    vi: 'Bật “Chỉ kết luận hoặc đoạn đầu” thì mỗi ghi chú chỉ đưa vào phần dưới tiêu đề “Kết luận” hoặc “Tóm tắt”; nếu không có tiêu đề như vậy thì lấy đoạn đầu hoặc ba mục đầu. Không dùng AI. Báo cáo tháng giờ cũng có thể gồm nội dung ghi chú.'
  },
  '주간 보고서에 다른 기록의 글도': {
    en: 'Text from other notes in the weekly report',
    ja: '週間レポートにほかのノートの文章も',
    'zh-Hans': '周报也可包含其他笔记的内容',
    vi: 'Báo cáo tuần có cả nội dung ghi chú khác'
  },
  '보고서 오른쪽의 ‘다른 기록에 적은 글’을 켜면 제목을 붙인 기록에 적은 글도 금주 실적에 들어갑니다. 지금까지는 일지의 글만 들어가고 다른 기록은 제목만 나왔습니다. 처음에는 꺼져 있습니다.': {
    en: 'Turn on “Text from other notes” on the right of the report and the text of titled notes goes into done this week. Until now only journal text was included and other notes showed just their titles. It’s off at first.',
    ja: 'レポートの右の「ほかのノートに書いた文章」をオンにすると、タイトルのあるノートの文章も今週の実績に入ります。これまでは日誌の文章だけが入り、ほかのノートはタイトルだけでした。最初はオフです。',
    'zh-Hans': '开启报告右侧的“其他笔记中写的内容”后，有标题的笔记内容也会放入本周完成。此前只包含日志内容，其他笔记只显示标题。默认关闭。',
    vi: 'Bật “Nội dung từ ghi chú khác” ở bên phải báo cáo thì nội dung của ghi chú có tiêu đề cũng vào kết quả tuần này. Trước đây chỉ có nội dung nhật ký, ghi chú khác chỉ hiện tiêu đề. Lúc đầu mục này tắt.'
  },
  'AI가 쓰는 말투 고르기': {
    en: 'Choose the tone AI writes in',
    ja: 'AIの文体を選べます',
    'zh-Hans': '可以选择 AI 的写作语气',
    vi: 'Chọn giọng văn cho AI'
  },
  '설정 → AI에서 합니다체, 해요체, 한다체, 개조식 가운데 하나를 고르면 요약, 보고서, 글 다듬기와 Claude Code·Codex가 넣는 글이 모두 그 말투로 나옵니다. 번역한 듯한 말과 틀에 박힌 말도 덜어 냅니다.': {
    en: 'Pick formal, friendly, plain or short report phrases in Settings → AI. Summaries, reports, polishing and what Claude Code and Codex add all follow it, with fewer stock phrases.',
    ja: '設定 → AIで文体を選ぶと、要約、報告書、文章の手直し、Claude CodeとCodexが入れる文がすべてその文体になります。翻訳調や決まり文句も減らします。',
    'zh-Hans': '在设置 → AI 中选择正式、亲切、平实或要点式，摘要、报告、润色以及 Claude Code 和 Codex 写入的内容都会采用该语气，并减少翻译腔和套话。',
    vi: 'Chọn trang trọng, thân thiện, trung tính hoặc gạch đầu dòng ngắn trong Cài đặt → AI. Tóm tắt, báo cáo, trau chuốt và nội dung do Claude Code, Codex thêm vào đều theo giọng đó, bớt câu sáo rỗng.'
  },
  'AI가 넣는 기록이 제자리로': {
    en: 'AI notes land in the right place',
    ja: 'AIのノートが正しい場所に入ります',
    'zh-Hans': 'AI 添加的笔记归入正确位置',
    vi: 'Ghi chú do AI thêm vào đúng chỗ'
  },
  'AI가 넣은 기록의 제목이 날짜로 적히던 것을 고쳤습니다. 프로젝트와 태그는 조금 다르게 적어도 이미 있는 것에 맞추고, 없는 프로젝트를 말없이 만들지 않습니다.': {
    en: 'Notes added by AI no longer get a date as their title. Projects and tags are matched to the ones you already have even if written a little differently, and new projects aren’t created silently.',
    ja: 'AIが入れたノートのタイトルが日付になる問題を直しました。プロジェクトとタグは少し違って書かれても既存のものに合わせ、ないプロジェクトを黙って作りません。',
    'zh-Hans': '修复了 AI 添加的笔记标题变成日期的问题。项目和标签即使写法略有不同，也会匹配到已有的项目和标签，不会擅自新建项目。',
    vi: 'Đã sửa lỗi ghi chú do AI thêm có tiêu đề là ngày. Dự án và thẻ dù ghi hơi khác vẫn được khớp với cái đã có, và ứng dụng không tự tạo dự án mới.'
  },
  '연관된 기록과 태그를 알아서': {
    en: 'Related notes and tags, found for you',
    ja: '関連ノートとタグを自動で',
    'zh-Hans': '自动找到相关笔记和标签',
    vi: 'Tự tìm ghi chú liên quan và thẻ'
  },
  'AI가 새 기록을 넣으면 비슷한 기록을 이 컴퓨터에서 찾아 끝에 링크로 잇습니다. 직접 쓴 기록에서도 태그 창을 열면 그 글에 맞는 태그가 맨 위에 보입니다.': {
    en: 'When AI adds a note, similar notes are found on this computer and linked at the end. For notes you write yourself, the tag box now shows the tags that fit first.',
    ja: 'AIが新しいノートを入れると、似たノートをこのコンピューター内で探して末尾にリンクします。自分で書いたノートでも、タグ欄を開くと合うタグが一番上に出ます。',
    'zh-Hans': 'AI 添加新笔记时，会在本机查找相似的笔记并在末尾添加链接。自己写的笔记，打开标签框时也会先显示合适的标签。',
    vi: 'Khi AI thêm ghi chú, ứng dụng tìm các ghi chú tương tự trên máy này và liên kết ở cuối. Với ghi chú bạn tự viết, ô thẻ cũng hiện các thẻ phù hợp trước.'
  },
  'AI에게 있는 기록도 고쳐 달라고 하기': {
    en: 'Ask AI tools to change existing notes',
    ja: '既存のノートもAIに直してもらえます',
    'zh-Hans': '也可以让 AI 工具修改已有笔记',
    vi: 'Nhờ công cụ AI sửa cả ghi chú đã có'
  },
  'Claude Code와 Codex에 “어제 회의 기록에 결정한 것 덧붙여 줘”, “제목이 점검 보고인 글을 표로 고쳐 줘”라고 하면 제목이나 날짜로 찾아 고칩니다. 처음에 앱이 한 번 묻고, 고치기 전의 글은 버전 기록에 남으며, 알림에서 바로 되돌립니다. 지우지는 못합니다.': {
    en: 'Tell Claude Code or Codex “Add the decisions to yesterday’s meeting note” or “Turn the note titled Inspection report into a table”, and it finds the note by title or date and changes it. The app asks once first, keeps the earlier text in the version history, and lets you undo from the message. It can’t delete anything.',
    ja: 'Claude CodeやCodexに「昨日の会議ノートに決定事項を追記して」「タイトルが点検報告のノートを表に直して」と頼むと、タイトルや日付で探して変更します。初回にアプリが一度確認し、変更前の内容は版の履歴に残り、通知からすぐに元に戻せます。削除はできません。',
    'zh-Hans': '对 Claude Code 或 Codex 说“在昨天的会议笔记中补充决定事项”“把标题为检查报告的笔记改成表格”，即可按标题或日期查找并修改。首次使用时应用会询问一次，修改前的内容保留在版本历史中，可在提示中立即撤销。不能删除。',
    vi: 'Nói với Claude Code hoặc Codex “Thêm các quyết định vào ghi chú họp hôm qua” hay “Sửa ghi chú có tiêu đề Báo cáo kiểm tra thành bảng”, công cụ sẽ tìm theo tiêu đề hoặc ngày rồi sửa. Ứng dụng hỏi một lần lúc đầu, giữ nội dung cũ trong lịch sử phiên bản và cho hoàn tác ngay từ thông báo. Không thể xóa.'
  },
  'SVG와 HTML 코드도 그림으로': {
    en: 'SVG and HTML code shown as pictures',
    ja: 'SVGやHTMLのコードも図で表示',
    'zh-Hans': 'SVG 和 HTML 代码显示为图片',
    vi: 'Mã SVG và HTML hiện thành hình'
  },
  '본문의 코드 블록에 SVG나 모양을 정한 HTML을 넣으면 그림으로 보입니다. PDF, Word, HTML로 내보내도 그림으로 들어갑니다. 코드에 든 스크립트는 돌지 않고, 바깥 주소에도 연결하지 않습니다.': {
    en: 'Put SVG or styled HTML in a code block and it shows as a picture. It also goes into PDF, Word and HTML exports as a picture. Scripts in the code never run and nothing is loaded from the internet.',
    ja: '本文のコードブロックにSVGやスタイル付きのHTMLを入れると図として表示します。PDF、Word、HTMLへの書き出しにも図として入ります。コード内のスクリプトは動かず、外部のアドレスにも接続しません。',
    'zh-Hans': '在正文的代码块中放入 SVG 或带样式的 HTML，即可显示为图片。导出为 PDF、Word、HTML 时也会作为图片放入。代码中的脚本不会运行，也不会连接外部地址。',
    vi: 'Đặt SVG hoặc HTML có định dạng vào khối mã, ứng dụng sẽ hiện thành hình. Khi xuất ra PDF, Word và HTML cũng là hình. Tập lệnh trong mã không chạy và không kết nối ra địa chỉ bên ngoài.'
  },
  '구성도의 글이 상자 안에': {
    en: 'Diagram text stays inside its box',
    ja: '構成図の文字が枠に収まります',
    'zh-Hans': '结构图文字不再超出方框',
    vi: 'Chữ trong sơ đồ nằm gọn trong ô'
  },
  'Mermaid 구성도의 상자가 작아 글과 겹치던 것을 고쳤습니다. 넓은 구성도는 읽을 수 있는 크기로 두고 옆으로 밀어 봅니다.': {
    en: 'Boxes in Mermaid diagrams were too small and overlapped their text. This is fixed. Wide diagrams stay at a readable size, and you scroll sideways to see the rest.',
    ja: 'Mermaidの構成図で枠が小さく文字と重なっていた問題を直しました。横に広い図は読める大きさのまま表示し、横にスクロールして見ます。',
    'zh-Hans': '修复了 Mermaid 结构图方框过小、与文字重叠的问题。较宽的结构图保持可读大小，可左右滚动查看。',
    vi: 'Đã sửa lỗi ô trong sơ đồ Mermaid quá nhỏ nên chồng lên chữ. Sơ đồ rộng giữ kích thước đọc được và bạn cuộn ngang để xem.'
  },
  '첫 캡처도 바로': {
    en: 'The first capture appears right away',
    ja: '最初のキャプチャもすぐに',
    'zh-Hans': '首次截图也立即显示',
    vi: 'Lần chụp đầu tiên cũng hiện ngay'
  },
  '캡처 창이 느리게 뜨는 PC에서는 창을 미리 준비해 두어 첫 캡처도 누르자마자 뜹니다. 준비해 두는 동안 모니터 한 대에 메모리를 약 50MB 씁니다. 설정의 ‘도구’에서 늘 켜거나 끕니다.': {
    en: 'On a PC where the capture window opens slowly, the app keeps it ready so even the first capture appears at once. It uses about 50 MB of memory per display while ready. Turn it always on or off under “Tools” in Settings.',
    ja: 'キャプチャ画面の表示が遅いPCでは、画面を前もって準備しておき、最初のキャプチャもすぐに表示します。準備している間、モニター1台につき約50MBのメモリを使います。設定の「ツール」で常にオン、またはオフにできます。',
    'zh-Hans': '在截图窗口打开较慢的电脑上，应用会预先准备窗口，首次截图也能立即显示。准备期间每台显示器约占用 50 MB 内存。可在设置的“工具”中选择始终开启或关闭。',
    vi: 'Trên máy mở cửa sổ chụp chậm, ứng dụng chuẩn bị sẵn cửa sổ để lần chụp đầu tiên cũng hiện ngay. Khi chuẩn bị sẵn, mỗi màn hình dùng khoảng 50 MB bộ nhớ. Chọn luôn bật hoặc tắt trong mục “Công cụ” của Cài đặt.'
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
} satisfies TextTable
