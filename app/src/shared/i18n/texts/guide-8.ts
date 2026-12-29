import type { TextTable } from '.'

/** 5.34.0부터 1.0.0까지의 가이드와 새로운 기능 */
export default {
  '보고서 맨 앞에 요약 넣기': {
    en: 'Add a summary at the top of a report',
    ja: 'レポートの先頭に要約を入れる',
    'zh-Hans': '在报告开头加入摘要',
    vi: 'Thêm tóm tắt ở đầu báo cáo'
  },
  '보고서의 ‘⋯’ 메뉴에서 ‘AI로 정리’를 열고 ‘맨 앞에 요약 넣기’를 누릅니다. 세 줄까지 쓰고, 줄마다 근거가 된 보고서의 줄과 기록을 보입니다. 기록을 눌러 확인하고 ‘요약으로 돌아가기’로 돌아옵니다. 그 알림이 사라졌으면 보고서에서 ‘AI로 정리’를 다시 여세요. 앱은 근거 번호, 숫자, 겹치는 말을 견주어 맞지 않는 줄을 뺍니다. 문장의 뜻이 맞는지까지는 알지 못하니 근거를 보고 쓰세요. 아래의 보고서는 앱이 만든 그대로입니다. ‘새 기록으로’ 만들면 근거가 기록 링크로 남고, ‘복사’한 글에는 링크를 넣지 않습니다.': {
    en: 'Open “Tidy with AI” from a report’s “⋯” menu and choose “Add a summary at the top”. It writes up to three lines and shows the report lines and notes each one is based on. Click a note to check it, then come back with “Back to the summary”. If that notice is gone, open “Tidy with AI” from the report again. The app compares source numbers, figures and shared words, and leaves out lines that don’t match. It can’t tell whether the meaning is right, so check the sources before you use it. The report below stays exactly as the app made it. “As a new note” keeps the sources as links to notes; “Copy” leaves the links out.',
    ja: 'レポートの「⋯」メニューから「AIで整理」を開き、「先頭に要約を入れる」を選びます。3行まで書き、行ごとに根拠になったレポートの行とノートを見せます。ノートを押して確かめ、「要約に戻る」で戻ります。その通知が消えていたら、レポートから「AIで整理」をもう一度開いてください。アプリは根拠の番号、数字、重なる言葉を比べ、合わない行を除きます。文の意味が正しいかまでは分からないので、根拠を見てから使ってください。下のレポートはアプリが作ったままです。「新しいノートに」すると根拠がノートのリンクとして残り、「コピー」した文章にはリンクを入れません。',
    'zh-Hans': '从报告的“⋯”菜单打开“用 AI 整理”，选择“在开头加入摘要”。最多写三行，并显示每行所依据的报告内容和笔记。点击笔记核对后，用“返回摘要”回来。如果该提示已消失，请从报告中再次打开“用 AI 整理”。应用会比对依据编号、数字和相同的词语，去掉不符的行。应用无法判断句子的意思是否正确，请查看依据后再使用。下面的报告保持应用生成的原样。用“存为新笔记”会把依据保留为笔记链接，“复制”的文字不含链接。',
    vi: 'Mở “Sắp xếp bằng AI” từ menu “⋯” của báo cáo và chọn “Thêm tóm tắt ở đầu”. Ứng dụng viết tối đa ba dòng, kèm dòng báo cáo và ghi chú làm căn cứ cho từng dòng. Bấm vào ghi chú để kiểm tra rồi bấm “Quay lại tóm tắt”. Nếu thông báo đó đã mất, hãy mở lại “Sắp xếp bằng AI” từ báo cáo. Ứng dụng so số thứ tự căn cứ, con số và từ trùng nhau, rồi bỏ dòng không khớp. Ứng dụng không biết ý của câu có đúng không, nên hãy xem căn cứ trước khi dùng. Báo cáo bên dưới giữ nguyên. “Thành ghi chú mới” giữ căn cứ dưới dạng liên kết, còn “Sao chép” không kèm liên kết.'
  },
  'Claude나 Codex에 복사해서 시키기': {
    en: 'Copy to Claude or Codex',
    ja: 'ClaudeやCodexにコピーして頼む',
    'zh-Hans': '复制给 Claude 或 Codex',
    vi: 'Sao chép sang Claude hoặc Codex'
  },
  'AI 서버를 잇지 않아도 됩니다. 보고서의 ‘⋯’ 메뉴에서 ‘Claude·Codex에 시킬 말 복사’를 누르면 지시와 보고서가 함께 복사됩니다. Claude나 Codex의 새 대화에 붙여 넣고, 받은 답을 통째로 복사해 앱의 칸에 넣고 ‘답 확인하기’를 누릅니다. 기록에서는 ‘AI로 정리’를 열고 ‘Claude · Codex’를 고릅니다. 앱은 아무 데도 보내지 않지만, 붙여 넣은 글은 그 AI의 서버로 갑니다. 회사가 허락한 곳에만 쓰세요.': {
    en: 'You don’t need to connect an AI server. “Copy prompt for Claude or Codex” in a report’s “⋯” menu copies the prompt and the report together. Paste them into a new chat in Claude or Codex, copy the whole answer, put it in the box in the app and click “Check the answer”. In a note, open “Tidy with AI” and choose “Claude · Codex”. The app sends nothing, but what you paste goes to that AI’s servers. Use it only where your company allows.',
    ja: 'AIサーバーにつながなくても使えます。レポートの「⋯」メニューの「Claude・Codexへの指示をコピー」を押すと、指示とレポートがまとめてコピーされます。ClaudeやCodexの新しい会話に貼り付け、受け取った回答を丸ごとコピーしてアプリの欄に入れ、「回答を確認」を押します。ノートでは「AIで整理」を開いて「Claude · Codex」を選びます。アプリはどこにも送りませんが、貼り付けた文章はそのAIのサーバーに渡ります。会社が許可したところでだけ使ってください。',
    'zh-Hans': '不必连接 AI 服务器。在报告的“⋯”菜单中点击“复制给 Claude 或 Codex 的指令”，指令和报告会一起复制。粘贴到 Claude 或 Codex 的新对话中，再把完整的回答复制到应用的输入框，点击“检查回答”。在笔记中，打开“用 AI 整理”并选择“Claude · Codex”。应用不会发送任何内容，但粘贴的文字会传到该 AI 的服务器。请只在公司允许的地方使用。',
    vi: 'Không cần kết nối máy chủ AI. “Sao chép chỉ dẫn cho Claude hoặc Codex” trong menu “⋯” của báo cáo sao chép cả chỉ dẫn và báo cáo. Dán vào cuộc trò chuyện mới của Claude hoặc Codex, sao chép toàn bộ câu trả lời vào ô trong ứng dụng rồi bấm “Kiểm tra câu trả lời”. Trong ghi chú, mở “Sắp xếp bằng AI” và chọn “Claude · Codex”. Ứng dụng không gửi gì, nhưng nội dung bạn dán sẽ đến máy chủ của AI đó. Chỉ dùng ở nơi công ty cho phép.'
  },
  '보고서 맨 앞에 근거가 달린 요약': {
    en: 'A summary with sources at the top of a report',
    ja: 'レポートの先頭に根拠つきの要約',
    'zh-Hans': '在报告开头加入带依据的摘要',
    vi: 'Tóm tắt có nguồn ở đầu báo cáo'
  },
  '보고서의 ‘⋯’ 메뉴에서 ‘AI로 정리’ → ‘맨 앞에 요약 넣기’를 누르면 세 줄까지 요약하고, 줄마다 근거가 된 기록을 답니다. 누르면 그 기록이 열립니다. 근거를 확인하지 못했거나 보고서에 없는 숫자가 든 줄은 빼고 몇 줄인지 알립니다. 아래의 보고서는 바꾸지 않습니다.': {
    en: 'From a report’s “⋯” menu, choose “Tidy with AI” → “Add a summary at the top” to get up to three lines, each with the notes it is based on. Click a note to open it. Lines whose sources can’t be confirmed, or with numbers that aren’t in the report, are left out and you’re told how many. The report below is not changed.',
    ja: 'レポートの「⋯」メニューで「AIで整理」→「先頭に要約を入れる」を選ぶと、3行までに要約し、行ごとに根拠のノートを付けます。押すとそのノートが開きます。根拠を確かめられない行や、レポートにない数字がある行は除き、何行除いたかを知らせます。下のレポートは変えません。',
    'zh-Hans': '在报告的“⋯”菜单中选择“用 AI 整理”→“在开头加入摘要”，会写出最多三行摘要，每行都附上作为依据的笔记，点击即可打开。无法确认依据的行，或含有报告中没有的数字的行会被去掉，并告知去掉了几行。下面的报告不会改变。',
    vi: 'Trong menu “⋯” của báo cáo, chọn “Sắp xếp bằng AI” → “Thêm tóm tắt ở đầu” để có tối đa ba dòng, mỗi dòng kèm ghi chú làm căn cứ. Bấm vào để mở ghi chú đó. Dòng không xác nhận được căn cứ hoặc có con số không có trong báo cáo sẽ bị bỏ, và ứng dụng cho biết đã bỏ mấy dòng. Phần báo cáo bên dưới không đổi.'
  },
  'Claude나 Codex에 시키기': {
    en: 'Use Claude or Codex',
    ja: 'ClaudeやCodexに頼む',
    'zh-Hans': '交给 Claude 或 Codex',
    vi: 'Nhờ Claude hoặc Codex'
  },
  'AI 서버가 없어도 됩니다. 보고서의 ‘⋯’ 메뉴에서 ‘Claude·Codex에 시킬 말 복사’를 누르면 지시와 보고서를 함께 복사합니다. 붙여 넣어 받은 답을 앱에 넣으면 똑같이 검사합니다. 기록의 ‘AI로 정리’에서도 됩니다.': {
    en: 'No AI server needed. “Copy prompt for Claude or Codex” in a report’s “⋯” menu copies the prompt and the report together. Paste them there, bring the answer back, and the app checks it the same way. It also works from “Tidy with AI” in a note.',
    ja: 'AIサーバーがなくても使えます。レポートの「⋯」メニューの「Claude・Codexへの指示をコピー」で、指示とレポートをまとめてコピーします。貼り付けて受け取った回答をアプリに入れると、同じように確かめます。ノートの「AIで整理」でも使えます。',
    'zh-Hans': '不需要 AI 服务器。在报告的“⋯”菜单中点击“复制给 Claude 或 Codex 的指令”，会把指令和报告一起复制。粘贴过去，再把得到的回答放回应用，就会以同样方式检查。在笔记的“用 AI 整理”中也可以使用。',
    vi: 'Không cần máy chủ AI. “Sao chép chỉ dẫn cho Claude hoặc Codex” trong menu “⋯” của báo cáo sao chép cả chỉ dẫn và báo cáo. Dán vào đó, mang câu trả lời về ứng dụng và nó được kiểm tra như nhau. Cũng dùng được từ “Sắp xếp bằng AI” trong ghi chú.'
  },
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
