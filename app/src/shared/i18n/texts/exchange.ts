import type { TextTable } from '.'

/** 다른 앱의 자료 가져오기와 다른 앱으로 내보내기 */
export default {
  'Markdown 폴더': { en: 'Markdown folder', ja: 'Markdown フォルダー', 'zh-Hans': 'Markdown 文件夹', vi: 'Thư mục Markdown' },
  '보관함 폴더를 그대로 고릅니다.': { en: 'Pick the vault folder itself.', ja: '保管庫のフォルダーをそのまま選びます。', 'zh-Hans': '直接选择仓库文件夹。', vi: 'Chọn chính thư mục vault.' },
  '설정의 ‘모든 워크스페이스 콘텐츠 내보내기’나 페이지의 ‘내보내기’에서 ‘Markdown 및 CSV’로 받은 ZIP을 고릅니다.': {
    en: 'Use “Export all workspace content” in Settings, or “Export” on a page, choose “Markdown & CSV”, then pick the ZIP.', ja: '設定の「すべてのワークスペースコンテンツをエクスポート」かページの「エクスポート」で「Markdown & CSV」を選び、受け取ったZIPを選びます。',
    'zh-Hans': '在设置的“导出全部工作区内容”或页面的“导出”中选择“Markdown 和 CSV”，然后选择得到的 ZIP。', vi: 'Dùng “Export all workspace content” trong Settings hoặc “Export” trên trang, chọn “Markdown & CSV”, rồi chọn tệp ZIP nhận được.'
  },
  '그래프 폴더를 그대로 고릅니다.': { en: 'Pick the graph folder itself.', ja: 'グラフのフォルダーをそのまま選びます。', 'zh-Hans': '直接选择图谱文件夹。', vi: 'Chọn chính thư mục graph.' },
  '‘파일 → 내보내기’에서 JEX나 ‘Markdown + Front Matter’로 저장해 고릅니다.': {
    en: 'Save as JEX or “Markdown + Front Matter” from File → Export, then pick it.', ja: '「ファイル → エクスポート」でJEXか「Markdown + Front Matter」として保存し、それを選びます。',
    'zh-Hans': '通过“文件 → 导出”保存为 JEX 或“Markdown + Front Matter”，然后选择它。', vi: 'Lưu dạng JEX hoặc “Markdown + Front Matter” từ File → Export rồi chọn.'
  },
  '노트북을 ENEX로 내보내 고릅니다. 여러 개를 함께 골라도 됩니다.': { en: 'Export notebooks as ENEX and pick them. You can pick several at once.', ja: 'ノートブックをENEXで書き出して選びます。複数を一緒に選べます。', 'zh-Hans': '将笔记本导出为 ENEX 后选择，可以同时选择多个。', vi: 'Xuất sổ tay thành ENEX rồi chọn. Có thể chọn nhiều tệp cùng lúc.' },
  'Bear, Typora처럼 Markdown 파일로 저장하는 앱의 폴더를 고릅니다.': { en: 'Pick a folder from an app that saves Markdown files, such as Bear or Typora.', ja: 'BearやTyporaのようにMarkdownファイルで保存するアプリのフォルダーを選びます。', 'zh-Hans': '选择以 Markdown 文件保存的应用（如 Bear、Typora）的文件夹。', vi: 'Chọn thư mục của ứng dụng lưu bằng tệp Markdown, như Bear hoặc Typora.' },
  '가져올 글을 찾지 못했습니다.': { en: 'No notes to import were found.', ja: '取り込むノートが見つかりませんでした。', 'zh-Hans': '没有找到可导入的笔记。', vi: 'Không tìm thấy ghi chú để nhập.' },
  '가져올 글을 찾지 못했습니다. 다른 앱이 저장한 폴더나, 내보낸 ZIP·ENEX·JEX 파일을 고르세요.': {
    en: 'No notes to import were found. Pick a folder saved by another app, or an exported ZIP, ENEX or JEX file.', ja: '取り込むノートが見つかりませんでした。ほかのアプリが保存したフォルダーか、書き出したZIP・ENEX・JEXファイルを選んでください。',
    'zh-Hans': '没有找到可导入的笔记。请选择其他应用保存的文件夹，或导出的 ZIP、ENEX、JEX 文件。', vi: 'Không tìm thấy ghi chú để nhập. Hãy chọn thư mục do ứng dụng khác lưu, hoặc tệp ZIP, ENEX, JEX đã xuất.'
  },
  '다른 앱의 자료가 든 폴더를 고르세요': { en: 'Choose the folder with the other app’s notes', ja: 'ほかのアプリの資料が入ったフォルダーを選んでください', 'zh-Hans': '请选择存放其他应用资料的文件夹', vi: 'Chọn thư mục chứa dữ liệu của ứng dụng khác' },
  '폴더 고르기': { en: 'Choose a folder', ja: 'フォルダーを選ぶ', 'zh-Hans': '选择文件夹', vi: 'Chọn thư mục' },
  'Obsidian, Logseq, Markdown 폴더': { en: 'Obsidian, Logseq, Markdown folders', ja: 'Obsidian、Logseq、Markdown フォルダー', 'zh-Hans': 'Obsidian、Logseq、Markdown 文件夹', vi: 'Thư mục Obsidian, Logseq, Markdown' },
  '내보낸 파일을 고르세요': { en: 'Choose the exported files', ja: '書き出したファイルを選んでください', 'zh-Hans': '请选择导出的文件', vi: 'Chọn tệp đã xuất' },
  '자료를 살펴보는 중…': { en: 'Looking through the notes…', ja: '資料を確認しています…', 'zh-Hans': '正在查看资料…', vi: 'Đang xem dữ liệu…' },
  '앱에서 자료를 꺼내는 방법': { en: 'How to get your notes out of each app', ja: '各アプリから資料を取り出す方法', 'zh-Hans': '如何从各应用导出资料', vi: 'Cách lấy dữ liệu ra khỏi từng ứng dụng' },
  '폴더@@여럿': { en: 'Folders', ja: 'フォルダー', 'zh-Hans': '文件夹', vi: 'Thư mục' },
  '폴더 이름대로': { en: 'By folder name', ja: 'フォルダー名のとおり', 'zh-Hans': '按文件夹名称', vi: 'Theo tên thư mục' },
  '맨 위 폴더나 노트북의 이름으로 프로젝트를 찾고, 없으면 만듭니다: {names}': { en: 'Finds or creates projects named after the top folders or notebooks: {names}', ja: '一番上のフォルダーやノートブックの名前でプロジェクトを探し、なければ作ります: {names}', 'zh-Hans': '按最上层文件夹或笔记本的名称查找项目，没有则新建：{names}', vi: 'Tìm dự án theo tên thư mục hoặc sổ tay trên cùng, chưa có thì tạo mới: {names}' },
  '링크, 그림과 첨부, 태그, 할 일의 기한을 함께 옮깁니다. 제목과 날짜가 같은 기록이 있으면 건너뜁니다. 원본은 바꾸지 않습니다.': {
    en: 'Links, pictures, attachments, tags and task due dates come along. Notes whose title and date already exist are skipped. The originals aren’t changed.', ja: 'リンク、画像と添付、タグ、タスクの期限も一緒に移します。タイトルと日付が同じ記録があれば飛ばします。元の資料は変わりません。',
    'zh-Hans': '链接、图片和附件、标签以及待办的截止日期会一并导入。标题和日期相同的记录会跳过。不会更改原始资料。', vi: 'Liên kết, hình ảnh, tệp đính kèm, thẻ và hạn của việc cần làm được chuyển cùng. Ghi chép trùng tiêu đề và ngày sẽ bị bỏ qua. Bản gốc không thay đổi.'
  },
  '도중에 멈췄습니다. 여기까지 가져온 기록은 남아 있고, 다시 가져오면 나머지만 들어옵니다.': { en: 'Stopped partway. What was imported so far stays, and importing again brings in only the rest.', ja: '途中で止めました。ここまでの記録は残り、もう一度取り込むと残りだけが入ります。', 'zh-Hans': '已中途停止。已导入的记录会保留，再次导入时只会导入其余部分。', vi: 'Đã dừng giữa chừng. Ghi chép đã nhập vẫn còn, nhập lại sẽ chỉ thêm phần còn lại.' },
  '가져온 기록 {n}개를 휴지통으로 옮겼습니다.': { en: 'Moved {n, plural, one {# imported entry} other {# imported entries}} to the trash.', ja: '取り込んだ記録 {n}件をゴミ箱に移しました。', 'zh-Hans': '已将导入的 {n} 条记录移到回收站。', vi: 'Đã chuyển {n} ghi chép đã nhập vào thùng rác.' },
  '가져온 기록 모두 휴지통으로': { en: 'Move everything imported to the trash', ja: '取り込んだ記録をすべてゴミ箱へ', 'zh-Hans': '将导入的记录全部移到回收站', vi: 'Chuyển mọi ghi chép đã nhập vào thùng rác' },
  '기록에서 쓰지 않는 파일 {n}개는 가져오지 않았습니다. 원본 폴더에 그대로 있습니다.': { en: '{n, plural, one {# file} other {# files}} not used by any note {n, plural, one {was} other {were}} not imported. They are still in the original folder.', ja: 'ノートで使われていないファイル {n}個は取り込みませんでした。元のフォルダーにそのままあります。', 'zh-Hans': '有 {n} 个未被任何笔记使用的文件没有导入，仍在原文件夹中。', vi: '{n} tệp không được ghi chú nào dùng nên không nhập. Chúng vẫn ở thư mục gốc.' },
  '파일이 너무 많습니다. 기록이 든 폴더만 고르세요.': { en: 'There are too many files. Pick only the folder with your notes.', ja: 'ファイルが多すぎます。ノートの入ったフォルダーだけを選んでください。', 'zh-Hans': '文件太多。请只选择存放笔记的文件夹。', vi: 'Có quá nhiều tệp. Chỉ chọn thư mục chứa ghi chú.' },
  '파일이 손상되었습니다. 끝까지 복사되지 않았거나 다른 파일입니다.': { en: 'The file is damaged. It may not have been copied completely, or it’s a different kind of file.', ja: 'ファイルが壊れています。最後までコピーされていないか、別のファイルです。', 'zh-Hans': '文件已损坏。可能没有复制完整，或者是其他文件。', vi: 'Tệp bị hỏng. Có thể chưa sao chép xong hoặc là tệp khác.' },
  '다른 가져오기가 끝난 뒤에 다시 하세요.': { en: 'Try again after the other import finishes.', ja: 'ほかの取り込みが終わってからもう一度お試しください。', 'zh-Hans': '请等其他导入完成后再试。', vi: 'Hãy thử lại sau khi lượt nhập kia xong.' },
  '[암호로 잠긴 글이라 가져오지 못했습니다]': { en: '[This text was encrypted and could not be imported]', ja: '[パスワードで保護された文なので取り込めませんでした]', 'zh-Hans': '[此段文字已加密，无法导入]', vi: '[Đoạn này được mã hóa nên không nhập được]' },
  '다른 앱': { en: 'Another app', ja: 'ほかのアプリ', 'zh-Hans': '其他应用', vi: 'Ứng dụng khác' },
  '열 앱': { en: 'App to open it in', ja: '開くアプリ', 'zh-Hans': '打开所用的应用', vi: 'Ứng dụng sẽ mở' },
  '링크, 첨부, 할 일의 기한, 콜아웃을 그 앱이 읽는 모양으로 바꿉니다. 이 앱의 기록은 바뀌지 않습니다.': { en: 'Links, attachments, due dates and callouts are written the way that app reads them. Your entries here don’t change.', ja: 'リンク、添付、タスクの期限、コールアウトをそのアプリが読める形に変えます。このアプリの記録は変わりません。', 'zh-Hans': '链接、附件、截止日期和标注会转换为该应用能读取的格式。本应用中的记录不会改变。', vi: 'Liên kết, tệp đính kèm, hạn và khung chú thích được viết theo cách ứng dụng đó đọc được. Ghi chép ở đây không đổi.' },
  '폴더로 저장합니다. Obsidian의 보관함 고르기에서 ‘폴더를 보관함으로 열기’로 그 폴더를 엽니다.': { en: 'Saves a folder. In Obsidian’s vault picker, use “Open folder as vault” to open it.', ja: 'フォルダーとして保存します。Obsidianの保管庫の選択で「保管庫としてフォルダを開く」を使って開きます。', 'zh-Hans': '保存为文件夹。在 Obsidian 的仓库选择中用“打开文件夹作为仓库”打开。', vi: 'Lưu thành thư mục. Trong Obsidian, dùng “Open folder as vault” để mở.' },
  'ZIP으로 저장합니다. Notion의 설정에 있는 ‘가져오기’에서 그 ZIP을 고릅니다.': { en: 'Saves a ZIP. Pick it under “Import” in Notion’s settings.', ja: 'ZIPで保存します。Notionの設定の「インポート」でそのZIPを選びます。', 'zh-Hans': '保存为 ZIP。在 Notion 设置的“导入”中选择该 ZIP。', vi: 'Lưu thành ZIP. Chọn tệp đó trong mục “Import” ở cài đặt Notion.' },
  '폴더로 저장합니다. Logseq의 ‘그래프 추가’에서 그 폴더를 고릅니다.': { en: 'Saves a folder. Pick it with “Add a graph” in Logseq.', ja: 'フォルダーとして保存します。Logseqの「グラフを追加」でそのフォルダーを選びます。', 'zh-Hans': '保存为文件夹。在 Logseq 的“添加图谱”中选择该文件夹。', vi: 'Lưu thành thư mục. Chọn thư mục đó bằng “Add a graph” trong Logseq.' },
  '폴더로 저장합니다. Joplin의 ‘파일 → 가져오기’에서 ‘Markdown + Front Matter(폴더)’로 그 폴더를 고릅니다.': { en: 'Saves a folder. In Joplin, use File → Import → “Markdown + Front Matter (Directory)” and pick it.', ja: 'フォルダーとして保存します。Joplinの「ファイル → インポート」で「Markdown + Front Matter（ディレクトリ）」を選び、そのフォルダーを指定します。', 'zh-Hans': '保存为文件夹。在 Joplin 的“文件 → 导入”中用“Markdown + Front Matter（目录）”选择该文件夹。', vi: 'Lưu thành thư mục. Trong Joplin, dùng File → Import → “Markdown + Front Matter (Directory)” rồi chọn thư mục.' },
  'ENEX 파일로 저장합니다. Evernote의 ‘파일 → 가져오기’에서 고릅니다. ENEX를 읽는 다른 앱에서도 열 수 있습니다.': { en: 'Saves an ENEX file. Pick it under File → Import in Evernote. Other apps that read ENEX can open it too.', ja: 'ENEXファイルで保存します。Evernoteの「ファイル → インポート」で選びます。ENEXを読めるほかのアプリでも開けます。', 'zh-Hans': '保存为 ENEX 文件。在 Evernote 的“文件 → 导入”中选择。其他支持 ENEX 的应用也能打开。', vi: 'Lưu thành tệp ENEX. Chọn trong File → Import của Evernote. Ứng dụng khác đọc được ENEX cũng mở được.' },
  '{basename}: 파일을 읽지 못해 붙이지 않았습니다. {dest} ({why})': {
    en: '{basename}: The file couldn’t be read, so it wasn’t attached. {dest} ({why})', ja: '{basename}: ファイルを読めなかったため添付しませんでした。{dest} ({why})',
    'zh-Hans': '{basename}：无法读取文件，未添加附件。{dest}（{why}）', vi: '{basename}: Không đọc được tệp nên chưa đính kèm. {dest} ({why})'
  }
} satisfies TextTable
