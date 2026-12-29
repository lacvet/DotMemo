import type { TextTable } from '.'

/** 5.33.0의 가이드와 새로운 기능 */
export default {
  'AI가 넣는 기록의 프로젝트, 태그, 연관된 기록': {
    en: 'Project, tags and related notes for what AI adds',
    ja: 'AIが入れるノートのプロジェクト、タグ、関連ノート',
    'zh-Hans': 'AI 添加笔记时的项目、标签和相关笔记',
    vi: 'Dự án, thẻ và ghi chú liên quan khi AI thêm'
  },
  '프로젝트와 태그는 띄어쓰기나 글자가 조금 달라도 이미 있는 것에 넣습니다. 맞는 프로젝트가 없으면 넣지 않고 AI에게 알려 다시 고르게 하고, “새 프로젝트로 만들어 줘”라고 할 때만 만듭니다. AI가 태그를 적지 않으면 이미 쓰는 태그에서 고릅니다. 비슷한 기록은 세 건까지 끝에 링크로 이으며, 설정 → AI의 ‘연관된 기록 잇기’에서 끕니다. 알림의 ‘실행 취소’로 모두 되돌립니다.': {
    en: 'Projects and tags go to the ones you already have even if the spacing or a letter differs. If no project fits, nothing is added and the AI is told to choose again; a new one is made only when you ask for it. If the AI gives no tags, the app picks from tags you already use. Up to three similar notes are linked at the end; turn this off with “Link related notes” in Settings → AI. “Undo” in the notice takes all of it back.',
    ja: 'プロジェクトとタグは、空白や文字が少し違っても既存のものに入れます。合うプロジェクトがなければ入れずにAIに知らせて選び直させ、「新しいプロジェクトにして」と言ったときだけ作ります。AIがタグを書かなければ、使っているタグから選びます。似たノートは3件まで末尾にリンクし、設定 → AIの「関連するノートをリンク」でオフにできます。通知の「元に戻す」ですべて戻ります。',
    'zh-Hans': '项目和标签即使空格或个别字不同，也会归入已有的项目和标签。没有合适的项目时不会添加，而是告知 AI 重新选择；只有您要求新建时才会创建。AI 没写标签时，会从常用标签中选择。最多将三条相似笔记链接到末尾，可在设置 → AI 的“链接相关笔记”中关闭。点通知中的“撤销”即可全部还原。',
    vi: 'Dự án và thẻ được đưa vào cái đã có dù khác khoảng trắng hay một chữ. Nếu không có dự án phù hợp, ứng dụng không thêm mà báo AI chọn lại; chỉ tạo mới khi bạn yêu cầu. Nếu AI không ghi thẻ, ứng dụng chọn từ các thẻ bạn đang dùng. Tối đa ba ghi chú tương tự được liên kết ở cuối; tắt ở “Liên kết ghi chú liên quan” trong Cài đặt → AI. Nhấn “Hoàn tác” trong thông báo để trả lại tất cả.'
  },
  'AI가 쓰는 글의 말투': {
    en: 'The tone AI writes in',
    ja: 'AIが書く文の文体',
    'zh-Hans': 'AI 写作的语气',
    vi: 'Giọng văn khi AI viết'
  },
  '설정 → AI의 ‘AI가 쓰는 말투’에서 고릅니다. 이미 쓴 글은 기록의 ‘AI로 정리’에서 ‘글 다듬기’를 누르면 그 말투로 바뀌고, 바뀐 곳을 보고 넣습니다. 넣어 둔 Claude Code와 Codex의 안내에도 바로 적히니 새 대화부터 그 말투로 씁니다. 말투가 다른 문장이 남으면 몇 개인지 알려 줍니다.': {
    en: 'Choose it under “Tone for AI writing” in Settings → AI. To change text you already have, open “Tidy with AI” in the note and pick “Polish the writing”; you see what changed before it goes in. The guides added to Claude Code and Codex are updated at once, so new conversations use the same tone. If some sentences still differ, the app tells you how many.',
    ja: '設定 → AIの「AIの文体」で選びます。すでに書いた文は、ノートの「AIで整理」で「文章を整える」を押すとその文体に変わり、変わった所を見てから入れます。Claude CodeとCodexに入れた案内にもすぐ書かれるので、新しい会話から同じ文体になります。文体の違う文が残ると、いくつあるか知らせます。',
    'zh-Hans': '在设置 → AI 的“AI 写作语气”中选择。已写好的文字，在笔记的“用 AI 整理”中点“润色文字”即可改为该语气，查看改动后再放入。已添加到 Claude Code 和 Codex 的指南也会立即更新，从新对话开始使用同一语气。如果仍有语气不同的句子，应用会告知数量。',
    vi: 'Chọn ở mục “Giọng văn của AI” trong Cài đặt → AI. Với văn bản đã có, mở “Sắp xếp bằng AI” trong ghi chú rồi chọn “Trau chuốt câu chữ”; bạn xem chỗ thay đổi trước khi đưa vào. Hướng dẫn đã thêm vào Claude Code và Codex được cập nhật ngay nên cuộc trò chuyện mới dùng cùng giọng. Nếu còn câu khác giọng, ứng dụng báo số câu.'
  },
  'Claude Code와 Codex로 있는 기록 고치기': {
    en: 'Change existing notes with Claude Code and Codex',
    ja: 'Claude CodeとCodexで既存のノートを直す',
    'zh-Hans': '用 Claude Code 和 Codex 修改已有笔记',
    vi: 'Sửa ghi chú đã có bằng Claude Code và Codex'
  },
  '“어제 회의 기록에 결정한 것 덧붙여 줘”나 “제목이 점검 보고인 글을 표로 고쳐 줘”처럼 제목이나 날짜를 말하면 AI가 그 기록을 찾아 읽고 고칩니다. 맞는 것이 여럿이면 제목과 날짜만 보고 어느 것인지 묻습니다. 처음 시킬 때 앱이 한 번 묻고, 설정의 ‘AI’에서 켜고 끕니다. 읽거나 고칠 때마다 앱이 알리고, 고친 것은 알림의 ‘실행 취소’로 되돌립니다. 고치기 전의 글은 버전 기록에도 남습니다. 그사이 내가 고친 글은 덮어쓰지 않습니다. 읽은 글은 그 AI의 서버로 갈 수 있으니, 보내면 안 되는 기록에는 ‘보내지 않을 태그’를 붙이세요. 편집을 막은 기록은 고치지 못하고, 지우기는 하지 못합니다.': {
    en: 'Name a title or date, such as “Add the decisions to yesterday’s meeting note” or “Turn the note titled Inspection report into a table”, and the AI finds, reads and changes that note. If several match, it sees only titles and dates and asks you which one. The app asks once the first time, and you turn this on or off under “AI” in Settings. The app tells you every time something is read or changed, and “Undo” in the message takes a change back. The earlier text also stays in the version history. Text you edited in the meantime is never overwritten. What it reads may go to that AI’s server, so add one of your “Tags never sent” to notes that must not be sent. Notes locked for editing can’t be changed, and nothing can be deleted.',
    ja: '「昨日の会議ノートに決定事項を追記して」「タイトルが点検報告のノートを表に直して」のようにタイトルや日付を伝えると、AIがそのノートを探して読み、変更します。該当するものが複数あるときは、タイトルと日付だけを見てどれかを尋ねます。初回にアプリが一度確認し、設定の「AI」でオンとオフを切り替えます。読んだり変更したりするたびにアプリが知らせ、変更は通知の「元に戻す」で取り消せます。変更前の内容は版の履歴にも残ります。その間に自分で直した内容は上書きしません。読んだ内容はそのAIのサーバーに送られることがあるので、送ってはいけないノートには「送らないタグ」を付けてください。編集をロックしたノートは変更できず、削除はできません。',
    'zh-Hans': '说出标题或日期，例如“在昨天的会议笔记中补充决定事项”或“把标题为检查报告的笔记改成表格”，AI 就会找到、读取并修改该笔记。如有多条符合，只会看到标题和日期，并询问是哪一条。首次使用时应用会询问一次，可在设置的“AI”中开启或关闭。每次读取或修改应用都会提示，修改可用提示中的“撤销”取消。修改前的内容也保留在版本历史中。期间您自己修改的内容不会被覆盖。读取的内容可能会发送到该 AI 的服务器，不能发送的笔记请加上“不发送的标签”。已锁定编辑的笔记无法修改，也不能删除任何内容。',
    vi: 'Nêu tiêu đề hoặc ngày, ví dụ “Thêm các quyết định vào ghi chú họp hôm qua” hay “Sửa ghi chú có tiêu đề Báo cáo kiểm tra thành bảng”, AI sẽ tìm, đọc và sửa ghi chú đó. Nếu có nhiều ghi chú phù hợp, AI chỉ thấy tiêu đề và ngày rồi hỏi bạn chọn. Ứng dụng hỏi một lần khi dùng lần đầu, và bạn bật hoặc tắt trong mục “AI” của Cài đặt. Ứng dụng báo mỗi khi có gì được đọc hoặc sửa, và “Hoàn tác” trong thông báo sẽ lấy lại như cũ. Nội dung trước khi sửa cũng nằm trong lịch sử phiên bản. Phần bạn tự sửa trong lúc đó không bị ghi đè. Nội dung đã đọc có thể được gửi tới máy chủ của AI đó, nên hãy gắn “Thẻ không gửi” cho ghi chú không được phép gửi. Không thể sửa ghi chú đã khóa chỉnh sửa và không thể xóa gì.'
  },
  '구성도, SVG, HTML을 그림으로': {
    en: 'Diagrams, SVG and HTML as pictures',
    ja: '構成図、SVG、HTMLを図で表示',
    'zh-Hans': '将结构图、SVG、HTML 显示为图片',
    vi: 'Hiện sơ đồ, SVG và HTML thành hình'
  },
  '[[/]]를 눌러 코드 블록을 만들고 언어를 고르면 그림으로 보입니다. ‘Mermaid’는 상자와 화살표를 글로 적는 구성도와 흐름도, ‘SVG’는 그림 코드, ‘HTML’은 `<style>`이나 배치를 적은 코드입니다. 모양을 정하지 않은 짧은 HTML은 코드로 둡니다. ‘원문 보기’를 누르거나 그림을 두 번 누르면 코드를 고칩니다. 넓은 구성도는 옆으로 밀어 봅니다. 스크립트는 돌지 않고 바깥 주소의 그림과 글꼴은 불러오지 않습니다. 내보낸 PDF, Word, HTML에도 그림으로 들어갑니다.': {
    en: 'Press [[/]] to add a code block and choose its language to see a picture. “Mermaid” draws diagrams and flowcharts from text, “SVG” shows drawing code, and “HTML” shows code that has a `<style>` or a layout. Short HTML without any styling stays as code. Click “View source” or double-click the picture to edit the code. Scroll sideways to see a wide diagram. Scripts never run, and pictures and fonts from outside addresses are not loaded. They also go into exported PDF, Word and HTML files as pictures.',
    ja: '[[/]]を押してコードブロックを作り、言語を選ぶと図で表示されます。「Mermaid」は枠と矢印を文字で書く構成図やフロー図、「SVG」は図のコード、「HTML」は`<style>`や配置を書いたコードです。スタイルのない短いHTMLはコードのまま表示します。「ソースを表示」を押すか図をダブルクリックするとコードを直せます。横に広い構成図は横にスクロールして見ます。スクリプトは動かず、外部アドレスの画像やフォントは読み込みません。書き出したPDF、Word、HTMLにも図として入ります。',
    'zh-Hans': '按 [[/]] 添加代码块并选择语言，即可显示为图片。“Mermaid”用文字描述方框和箭头来绘制结构图和流程图，“SVG”是图形代码，“HTML”是写有 `<style>` 或布局的代码。没有样式的简短 HTML 保持为代码。点击“查看源代码”或双击图片即可修改代码。较宽的结构图可左右滚动查看。脚本不会运行，也不会加载外部地址的图片和字体。导出的 PDF、Word、HTML 中也会作为图片放入。',
    vi: 'Nhấn [[/]] để thêm khối mã rồi chọn ngôn ngữ, mã sẽ hiện thành hình. “Mermaid” vẽ sơ đồ và lưu đồ từ chữ, “SVG” là mã hình vẽ, “HTML” là mã có `<style>` hoặc bố cục. HTML ngắn không có định dạng vẫn hiện là mã. Bấm “Xem mã nguồn” hoặc nhấp đúp vào hình để sửa mã. Cuộn ngang để xem sơ đồ rộng. Tập lệnh không chạy, hình và phông chữ từ địa chỉ bên ngoài không được tải. Khi xuất ra PDF, Word và HTML cũng là hình.'
  },
  '다른 앱으로 내보내기': { en: 'Export to other apps', ja: 'ほかのアプリに書き出す', 'zh-Hans': '导出到其他应用', vi: 'Xuất sang ứng dụng khác' },
  'AI로 정리하기': { en: 'Tidying with AI', ja: 'AIで整理する', 'zh-Hans': '用 AI 整理', vi: 'Sắp xếp bằng AI' },
  '설정의 ‘AI’에서 회사에 있는 vLLM 서버의 주소를 적고 ‘연결 확인’을 누른 뒤 모델을 고릅니다. 이은 뒤 ‘점검’을 누르면 얼마나 빨리 답하는지, 할 일 뽑기에 맞는 답을 하는지, 그림을 읽는지, 임베딩이 되는지 보입니다. 지어낸 글과 그림만 보내고 기록은 보내지 않습니다. 주소는 `http://10.0.0.5:8000`처럼 적습니다. 앱에는 AI 모델이 들어 있지 않으므로 서버가 있어야 합니다. 회사 밖일 수 있는 주소는 한 번 더 묻습니다. 주소와 키는 이 컴퓨터에만 두고, 키는 암호로 보관합니다. 백업과 맞추기에는 들어가지 않습니다.': {
    en: 'Under “AI” in Settings, enter the address of your company’s vLLM server, click “Check connection”, then pick a model. Once connected, press “Check” to see how fast it answers, whether its answers suit finding tasks, whether it reads images, and whether embeddings work. Only made-up text and a made-up image are sent, never your notes. Write the address like `http://10.0.0.5:8000`. The app doesn’t include an AI model, so you need a server. If an address may be outside your company, the app asks once more. The address and key stay on this computer, and the key is stored encrypted. Neither goes into backups or sync.',
    ja: '設定の「AI」で社内のvLLMサーバーのアドレスを書き、「接続を確認」を押してからモデルを選びます。接続した後に「確認」を押すと、どのくらい速く答えるか、タスクの抽出に合う形で答えるか、画像を読み取れるか、埋め込みが使えるかを表示します。送るのは作り物の文章と画像だけで、ノートは送りません。アドレスは`http://10.0.0.5:8000`のように書きます。アプリにAIモデルは入っていないため、サーバーが必要です。社外の可能性があるアドレスはもう一度確認します。アドレスとキーはこのコンピューターだけに置き、キーは暗号化して保存します。バックアップや同期には入りません。',
    'zh-Hans': '在设置的“AI”中填写公司 vLLM 服务器的地址，点击“检查连接”后选择模型。连接后点击“检查”，可查看回答速度、回答格式是否适合提取待办、能否读取图片以及嵌入（embedding）是否可用。只发送虚构的文字和图片，不发送笔记。地址按 `http://10.0.0.5:8000` 的格式填写。应用不包含 AI 模型，因此需要服务器。可能在公司外部的地址会再确认一次。地址和密钥只保存在此电脑上，密钥加密保存，不会进入备份和同步。',
    vi: 'Trong “AI” của Cài đặt, nhập địa chỉ máy chủ vLLM của công ty, bấm “Kiểm tra kết nối” rồi chọn mô hình. Sau khi kết nối, bấm “Kiểm tra” để xem máy chủ trả lời nhanh thế nào, trả lời có hợp để rút việc không, có đọc được hình ảnh và dùng được embedding không. Chỉ gửi văn bản và hình ảnh bịa ra, không gửi ghi chú. Viết địa chỉ như `http://10.0.0.5:8000`. Ứng dụng không kèm mô hình AI nên cần có máy chủ. Địa chỉ có thể ở ngoài công ty sẽ được hỏi lại một lần. Địa chỉ và khóa chỉ nằm trên máy này, khóa được mã hóa. Cả hai không đi vào sao lưu hay đồng bộ.'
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
  '설정의 ‘AI’ 아래쪽에서 ‘안내 넣기’를 누릅니다. 그 뒤 새 대화에서 시키면 AI가 글 파일을 만들어 앱으로 열고, 앱이 알맞은 곳에 넣습니다. 스킬 이름은 `dotmemo`입니다. 앱을 새 버전으로 바꾸면 넣어 둔 안내도 새것으로 바꾸고 알려 줍니다. Claude Code는 `~/.claude/skills`에, Codex는 `~/.agents/skills`와 `~/.codex/AGENTS.md`에 넣습니다. 적혀 있던 지시는 그대로 두고, ‘빼기’를 누르면 앱이 넣은 것만 지웁니다. 앱을 다른 폴더로 옮겼으면 다시 넣으세요.': {
    en: 'Click “Add guide” at the bottom of “AI” in Settings. When you ask in a new chat, the AI writes a text file and opens it with the app, which puts it in the right place. The skill is named `dotmemo`. When you update the app, the guide you added is updated too and the app tells you. For Claude Code it goes in `~/.claude/skills`, and for Codex in `~/.agents/skills` and `~/.codex/AGENTS.md`. Instructions that were there stay, and “Remove” deletes only what the app added. If you move the app to another folder, add the guide again.',
    ja: '設定の「AI」の下のほうで「案内を入れる」を押します。そのあと新しい会話で頼むと、AIがテキストファイルを作ってアプリで開き、アプリがふさわしい場所に入れます。スキルの名前は`dotmemo`です。アプリを新しいバージョンにすると、入れてあった案内も新しくしてお知らせします。Claude Codeは`~/.claude/skills`に、Codexは`~/.agents/skills`と`~/.codex/AGENTS.md`に入れます。書いてあった指示はそのまま残し、「外す」を押すとアプリが入れたものだけを消します。アプリを別のフォルダーに移したら入れ直してください。',
    'zh-Hans': '在设置的“AI”下方点击“添加说明”。之后在新对话中提出要求，AI 会写一个文本文件并用本应用打开，应用会放到合适的位置。技能名称为 `dotmemo`。更新应用后，已添加的说明也会随之更新并提示您。Claude Code 的说明放在 `~/.claude/skills`，Codex 的放在 `~/.agents/skills` 和 `~/.codex/AGENTS.md`。原有指令保持不变，点击“移除”只会删除本应用添加的内容。如果把应用移到了其他文件夹，请重新添加。',
    vi: 'Bấm “Thêm hướng dẫn” ở phần dưới của “AI” trong Cài đặt. Sau đó, khi bạn yêu cầu trong cuộc trò chuyện mới, AI viết một tệp văn bản rồi mở bằng ứng dụng, và ứng dụng đưa vào đúng chỗ. Tên skill là `dotmemo`. Khi cập nhật ứng dụng, hướng dẫn đã thêm cũng được cập nhật và ứng dụng báo cho bạn. Claude Code dùng `~/.claude/skills`, Codex dùng `~/.agents/skills` và `~/.codex/AGENTS.md`. Chỉ dẫn có sẵn được giữ nguyên, và “Gỡ” chỉ xóa phần ứng dụng đã thêm. Nếu chuyển ứng dụng sang thư mục khác, hãy thêm lại.'
  },
  'Claude Code와 Codex로 넣을 수 있는 것': { en: 'What Claude Code and Codex can add', ja: 'Claude CodeとCodexで入れられるもの', 'zh-Hans': 'Claude Code 和 Codex 可以添加的内容', vi: 'Những gì Claude Code và Codex thêm được' },
  '기록은 “DotMemo에 오늘 작업 정리해 줘”나 “구성도를 그려서 보고서로 정리해 줘”, 일정은 “내일 2시 회의 넣어 줘”나 “4일부터 사흘 부산 출장”, 할 일은 “금요일까지 견적서 보내기, 할 일로 넣어 줘”, 일지는 “오늘 일지에 점검 결과 적어 줘”, 연차는 “다음 주 월요일 연차 넣어 줘”, 알림은 “회의 10분 전에 알려 줘”라고 합니다. 프로젝트, 태그, 상태, 중요도를 말하거나 그림과 파일을 붙여 달라고 해도 됩니다. 넣은 뒤 앱에 뜨는 알림에서 ‘실행 취소’를 누르면 되돌립니다.': {
    en: 'For a note, say “Write up today’s work in DotMemo” or “Write a report with a system diagram”. For an event, “Add a meeting tomorrow at 2” or “Busan trip for three days from the 4th”. For a task, “Add a task: send the quote by Friday”. For the journal, “Put the inspection result in today’s journal”. For leave, “Add a day off next Monday”. For a reminder, “Remind me 10 minutes before the meeting”. You can also name a project, tags, a status or a priority, or ask to attach images and files. To take it back, click “Undo” in the message the app shows.',
    ja: 'ノートは「DotMemoに今日の作業をまとめて」や「構成図を描いて報告書にまとめて」、予定は「明日2時の会議を入れて」や「4日から3日間、釜山出張」、タスクは「金曜までに見積書を送る、をタスクに入れて」、日誌は「今日の日誌に点検結果を書いて」、休暇は「来週の月曜に休暇を入れて」、通知は「会議の10分前に知らせて」と頼みます。プロジェクト、タグ、状態、重要度を伝えたり、画像やファイルを付けるよう頼んだりもできます。入れたあとアプリに出る通知で「元に戻す」を押すと取り消せます。',
    'zh-Hans': '笔记可说“把今天的工作整理到 DotMemo”或“画出结构图并整理成报告”；日程可说“添加明天 2 点的会议”或“4 号起去釜山出差三天”；待办可说“添加待办：周五前发送报价单”；日志可说“把检查结果写进今天的日志”；年假可说“下周一添加年假”；提醒可说“会议前 10 分钟提醒我”。也可以说明项目、标签、状态和重要程度，或要求附上图片和文件。添加后，在应用显示的提示中点击“撤销”即可撤回。',
    vi: 'Với ghi chú, hãy nói “Ghi lại việc hôm nay vào DotMemo” hoặc “Vẽ sơ đồ hệ thống và viết thành báo cáo”. Với lịch: “Thêm cuộc họp 2 giờ ngày mai” hoặc “Đi công tác Busan ba ngày từ mùng 4”. Với việc cần làm: “Thêm việc: gửi báo giá trước thứ Sáu”. Với nhật ký: “Ghi kết quả kiểm tra vào nhật ký hôm nay”. Với ngày phép: “Thêm ngày phép thứ Hai tuần sau”. Với nhắc nhở: “Nhắc tôi trước cuộc họp 10 phút”. Bạn cũng có thể nêu dự án, thẻ, trạng thái, mức ưu tiên, hoặc nhờ đính kèm ảnh và tệp. Để hoàn tác, bấm “Hoàn tác” trong thông báo của ứng dụng.'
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
} satisfies TextTable
