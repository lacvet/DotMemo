/** 첨부 파일 속 글자 찾기 */
import type { TextTable } from '.'

export default {
  '첨부 파일@@묶음': { en: 'Attachments', ja: '添付ファイル', 'zh-Hans': '附件', vi: 'Tệp đính kèm' },
  '파일만 보기': { en: 'Show files only', ja: 'ファイルだけを表示', 'zh-Hans': '只显示文件', vi: 'Chỉ hiện tệp' },
  '기록 100개 이상': { en: '100 or more notes', ja: 'ノート100件以上', 'zh-Hans': '100 条以上笔记', vi: '100 ghi chú trở lên' },
  '{no}쪽@@자리': { en: 'Page {no}', ja: '{no}ページ目', 'zh-Hans': '第 {no} 页', vi: 'Trang {no}' },
  '시트 ‘{name}’': { en: 'Sheet “{name}”', ja: 'シート「{name}」', 'zh-Hans': '工作表“{name}”', vi: 'Trang tính “{name}”' },
  '숨긴 시트 ‘{name}’': { en: 'Hidden sheet “{name}”', ja: '非表示シート「{name}」', 'zh-Hans': '隐藏工作表“{name}”', vi: 'Trang tính ẩn “{name}”' },
  '시트 ‘{name}’ {row}행': { en: 'Sheet “{name}”, row {row}', ja: 'シート「{name}」{row}行目', 'zh-Hans': '工作表“{name}”第 {row} 行', vi: 'Trang tính “{name}”, hàng {row}' },
  '숨긴 시트 ‘{name}’ {row}행': {
    en: 'Hidden sheet “{name}”, row {row}',
    ja: '非表示シート「{name}」{row}行目',
    'zh-Hans': '隐藏工作表“{name}”第 {row} 行',
    vi: 'Trang tính ẩn “{name}”, hàng {row}'
  },
  '슬라이드 {no}@@자리': { en: 'Slide {no}', ja: 'スライド{no}', 'zh-Hans': '第 {no} 张幻灯片', vi: 'Trang chiếu {no}' },
  '슬라이드 {no} 발표자 메모': { en: 'Slide {no}, speaker notes', ja: 'スライド{no}の発表者ノート', 'zh-Hans': '第 {no} 张幻灯片的演讲者备注', vi: 'Ghi chú của diễn giả, trang chiếu {no}' },
  '머리글@@문서': { en: 'Header', ja: 'ヘッダー', 'zh-Hans': '页眉', vi: 'Đầu trang' },
  '바닥글@@문서': { en: 'Footer', ja: 'フッター', 'zh-Hans': '页脚', vi: 'Chân trang' },
  '메모@@문서': { en: 'Comment', ja: 'コメント', 'zh-Hans': '批注', vi: 'Nhận xét' },
  '파일 이름@@자리': { en: 'File name', ja: 'ファイル名', 'zh-Hans': '文件名', vi: 'Tên tệp' },
  '그림 속 글자': { en: 'Text in image', ja: '画像内の文字', 'zh-Hans': '图片中的文字', vi: 'Chữ trong ảnh' },
  '외 {n}곳': { en: '+{n} more', ja: 'ほか{n}か所', 'zh-Hans': '另有 {n} 处', vi: 'và {n} chỗ khác' },
  '일부만 읽었습니다': { en: 'Partly read', ja: '一部だけ読み取り済み', 'zh-Hans': '仅读取了一部分', vi: 'Chỉ đọc được một phần' },
  '아직 읽지 않은 첨부가 {n}개 있습니다. 다 읽으면 더 나올 수 있습니다.': {
    en: '{n, plural, one {# attachment hasn’t} other {# attachments haven’t}} been read yet. More results may appear later.',
    ja: 'まだ読み取っていない添付ファイルが{n}件あります。読み取りが終わると結果が増えることがあります。',
    'zh-Hans': '还有 {n} 个附件尚未读取。读完后可能会有更多结果。',
    vi: 'Còn {n} tệp đính kèm chưa đọc. Khi đọc xong có thể có thêm kết quả.'
  },
  '읽지 않은 문서 {n}개': {
    en: '{n, plural, one {# document} other {# documents}} not read yet', ja: '未読み取りの文書{n}件', 'zh-Hans': '{n} 个文档尚未读取', vi: 'Còn {n} tài liệu chưa đọc'
  },
  '맞는 기록과 파일이 없습니다. 낱말을 줄이거나 조건을 풀어 보세요.': {
    en: 'No matching notes or files. Try fewer words or loosen the conditions.',
    ja: '一致するノートやファイルがありません。単語を減らすか、条件をゆるめてみてください。',
    'zh-Hans': '没有匹配的笔记或文件。请减少词语或放宽条件。',
    vi: 'Không có ghi chú hay tệp nào khớp. Hãy bớt từ hoặc nới điều kiện.'
  },
  '맞는 파일이 없습니다.': { en: 'No matching files.', ja: '一致するファイルがありません。', 'zh-Hans': '没有匹配的文件。', vi: 'Không có tệp nào khớp.' },
  '<kbd>Enter</kbd> 미리보기': { en: '<kbd>Enter</kbd> Preview', ja: '<kbd>Enter</kbd> プレビュー', 'zh-Hans': '<kbd>Enter</kbd> 预览', vi: '<kbd>Enter</kbd> Xem trước' },
  '기록을 새 탭으로': { en: 'Note in new tab', ja: 'ノートを新しいタブで', 'zh-Hans': '在新标签页打开笔记', vi: 'Ghi chú ở tab mới' },
  '맞은 자리': { en: 'Matches', ja: '一致した場所', 'zh-Hans': '匹配位置', vi: 'Chỗ khớp' },
  '{n}곳': { en: '{n}', ja: '{n}か所', 'zh-Hans': '{n} 处', vi: '{n}' },
  '원본@@파일': { en: 'Original', ja: '元のファイル', 'zh-Hans': '原文件', vi: 'Bản gốc' },
  '읽은 글': { en: 'Text read', ja: '読み取った文字', 'zh-Hans': '读取的文字', vi: 'Chữ đã đọc' },
  '보는 방법': { en: 'View as', ja: '表示方法', 'zh-Hans': '查看方式', vi: 'Cách xem' },
  '여기까지만 읽었습니다. 이 뒤의 글은 찾기에 나오지 않습니다.': {
    en: 'Reading stopped here. Text after this point doesn’t appear in search.',
    ja: 'ここまで読み取りました。この後の文字は検索に出ません。',
    'zh-Hans': '只读取到这里。之后的文字不会出现在搜索结果中。',
    vi: 'Chỉ đọc đến đây. Phần chữ sau chỗ này không có trong kết quả tìm.'
  },
  '지워졌거나 바뀐 파일입니다': { en: 'This file was deleted or changed', ja: '削除または変更されたファイルです', 'zh-Hans': '此文件已被删除或更改', vi: 'Tệp này đã bị xóa hoặc thay đổi' },
  '찾은 뒤에 파일이 달라져 내용을 보여 줄 수 없습니다. 다시 찾으면 지금 있는 파일만 나옵니다.': {
    en: 'The file changed after the search, so its text can’t be shown. Search again to see only the files that exist now.',
    ja: '検索した後にファイルが変わったため、内容を表示できません。もう一度検索すると、今あるファイルだけが出ます。',
    'zh-Hans': '搜索之后文件发生了变化，无法显示内容。重新搜索后只会显示现有的文件。',
    vi: 'Tệp đã thay đổi sau khi tìm nên không hiện được nội dung. Tìm lại để chỉ thấy các tệp hiện có.'
  },
  '다시 찾기@@찾기': { en: 'Search again', ja: 'もう一度検索', 'zh-Hans': '重新搜索', vi: 'Tìm lại' },
  '내용을 불러오지 못했습니다': { en: 'Couldn’t load the text', ja: '内容を読み込めませんでした', 'zh-Hans': '无法加载内容', vi: 'Không tải được nội dung' },
  '첨부 파일 속 글자 찾기': { en: 'Search inside attachments', ja: '添付ファイル内の文字を検索', 'zh-Hans': '搜索附件中的文字', vi: 'Tìm chữ trong tệp đính kèm' },
  'Word, Excel, PowerPoint, PDF와 그림 속 글자를 찾기에서 함께 찾습니다. 뽑은 글은 이 컴퓨터에만 두고, 백업과 맞추기에 넣지 않습니다. 끄면 지웁니다.': {
    en: 'Search also looks inside Word, Excel, PowerPoint and PDF files and images. The text it reads stays on this computer and isn’t included in backups or sync. Turning this off deletes it.',
    ja: '検索でWord、Excel、PowerPoint、PDF、画像内の文字も探します。読み取った文字はこのパソコンだけに置き、バックアップと同期には含めません。オフにすると削除します。',
    'zh-Hans': '搜索时也查找 Word、Excel、PowerPoint、PDF 和图片中的文字。读取的文字只保存在这台电脑上，不会加入备份和同步。关闭后会删除。',
    vi: 'Khi tìm sẽ tìm cả chữ trong tệp Word, Excel, PowerPoint, PDF và ảnh. Chữ đã đọc chỉ nằm trên máy tính này, không đưa vào sao lưu và đồng bộ. Tắt đi thì chữ đã đọc bị xóa.'
  },
  '문서와 그림': { en: 'Documents and images', ja: '文書と画像', 'zh-Hans': '文档和图片', vi: 'Tài liệu và ảnh' },
  '문서만': { en: 'Documents only', ja: '文書だけ', 'zh-Hans': '仅文档', vi: 'Chỉ tài liệu' },
  '문서 {docs}개와 그림 {images}개가 남았습니다.': {
    en: '{docs, plural, one {# document} other {# documents}} and {images, plural, one {# image} other {# images}} left to read.',
    ja: '残り：文書{docs}件、画像{images}件。', 'zh-Hans': '还剩 {docs} 个文档和 {images} 张图片。', vi: 'Còn {docs} tài liệu và {images} ảnh.'
  },
  '그림 {n}개가 남았습니다.': {
    en: '{n, plural, one {# image} other {# images}} left to read.', ja: '残り：画像{n}件。', 'zh-Hans': '还剩 {n} 张图片。', vi: 'Còn {n} ảnh.'
  },
  '그림은 자리를 비운 동안 읽습니다.': {
    en: 'Images are read while you’re away.', ja: '画像は席を外している間に読み取ります。', 'zh-Hans': '图片会在你离开电脑时读取。', vi: 'Ảnh được đọc khi bạn rời máy.'
  },
  '메모리가 넉넉해지면 그림을 읽습니다.': {
    en: 'Images are read when there’s enough free memory.', ja: 'メモリに余裕ができると画像を読み取ります。', 'zh-Hans': '内存充足时再读取图片。', vi: 'Ảnh sẽ được đọc khi đủ bộ nhớ trống.'
  },
  '첨부 {n}개를 다 살펴봤습니다. 뽑은 글 {size}': {
    en: 'Checked all {n, plural, one {# attachment} other {# attachments}}. Text read: {size}',
    ja: '添付ファイル{n}件をすべて確認しました。読み取った文字 {size}',
    'zh-Hans': '已检查全部 {n} 个附件。读取的文字 {size}',
    vi: 'Đã xem hết {n} tệp đính kèm. Chữ đã đọc: {size}'
  },
  '문서 {n}개가 남았습니다.': {
    en: '{n, plural, one {# document} other {# documents}} left to read.',
    ja: '残り：文書{n}件。',
    'zh-Hans': '还剩 {n} 个文档。',
    vi: 'Còn {n} tài liệu.'
  },
  '꺼져 있습니다. 뽑은 글은 지웠습니다.': {
    en: 'This is off. The text that was read has been deleted.',
    ja: 'オフです。読み取った文字は削除しました。',
    'zh-Hans': '已关闭。读取的文字已删除。',
    vi: 'Đang tắt. Chữ đã đọc đã được xóa.'
  },
  '껐지만 뽑은 글을 지우지 못했습니다. 다시 지워 주세요.': {
    en: 'This is off, but the text that was read couldn’t be deleted. Try deleting it again.',
    ja: 'オフですが、読み取った文字を削除できませんでした。もう一度削除してください。',
    'zh-Hans': '已关闭，但无法删除读取的文字。请重新删除。',
    vi: 'Đã tắt nhưng chưa xóa được chữ đã đọc. Hãy xóa lại.'
  },
  '다시 지우기': { en: 'Delete again', ja: 'もう一度削除', 'zh-Hans': '重新删除', vi: 'Xóa lại' },
  '배터리를 쓰는 동안 천천히 읽습니다.': { en: 'Reading slowly while on battery.', ja: 'バッテリー使用中はゆっくり読み取ります。', 'zh-Hans': '使用电池时会放慢读取。', vi: 'Đọc chậm lại khi dùng pin.' },
  '도구 창을 닫으면 이어 읽습니다.': {
    en: 'Reading continues when you close the tool window.',
    ja: 'ツールのウィンドウを閉じると続きを読み取ります。',
    'zh-Hans': '关闭工具窗口后继续读取。',
    vi: 'Đóng cửa sổ công cụ thì sẽ đọc tiếp.'
  },
  '디스크에 남은 자리가 적어 멈췄습니다.': {
    en: 'Paused because the disk is almost full.',
    ja: 'ディスクの空き容量が少ないため停止しました。',
    'zh-Hans': '磁盘剩余空间不足，已暂停。',
    vi: 'Đã dừng vì ổ đĩa còn ít chỗ trống.'
  },
  '데이터 폴더가 연결되면 읽습니다.': {
    en: 'Reading starts when the data folder is connected.',
    ja: 'データフォルダが接続されると読み取ります。',
    'zh-Hans': '数据文件夹连接后开始读取。',
    vi: 'Sẽ đọc khi thư mục dữ liệu được kết nối.'
  },
  '찾기에 쓰는 파일을 만들지 못해 멈췄습니다. ‘처음부터 다시’를 누르면 새로 만듭니다.': {
    en: 'Paused because the search file couldn’t be created. Choose “Start over” to make a new one.',
    ja: '検索用のファイルを作成できず停止しました。「最初からやり直す」を押すと作り直します。',
    'zh-Hans': '无法创建搜索用的文件，已暂停。点击“从头开始”可重新创建。',
    vi: 'Đã dừng vì không tạo được tệp dùng để tìm. Nhấn “Làm lại từ đầu” để tạo mới.'
  },
  '지금 읽기': { en: 'Read now', ja: '今すぐ読み取る', 'zh-Hans': '立即读取', vi: 'Đọc ngay' },
  '처음부터 다시': { en: 'Start over', ja: '最初からやり直す', 'zh-Hans': '从头开始', vi: 'Làm lại từ đầu' },
  '다 읽지 못한 파일 {n}개': {
    en: '{n, plural, one {# file} other {# files}} not fully read',
    ja: '最後まで読み取れなかったファイル{n}件',
    'zh-Hans': '{n} 个文件未能完整读取',
    vi: '{n} tệp chưa đọc hết'
  },
  '누르면 그 기록으로 갑니다.': { en: 'Select a file to go to its note.', ja: '選ぶとそのノートに移動します。', 'zh-Hans': '点击可前往对应的笔记。', vi: 'Nhấn vào tệp để tới ghi chú của nó.' },
  '글자가 없습니다. 스캔한 문서는 아직 읽지 못합니다': {
    en: 'No text found. Scanned documents can’t be read yet',
    ja: '文字がありません。スキャンした文書はまだ読み取れません',
    'zh-Hans': '没有文字。暂时无法读取扫描的文档',
    vi: 'Không có chữ. Chưa đọc được tài liệu quét'
  },
  '암호가 걸려 있습니다': { en: 'Protected with a password', ja: 'パスワードがかかっています', 'zh-Hans': '设有密码', vi: 'Có đặt mật khẩu' },
  '글 복사를 막아 둔 PDF라 읽지 않았습니다': {
    en: 'Not read because this PDF doesn’t allow copying text',
    ja: '文字のコピーが禁止されたPDFのため読み取りませんでした',
    'zh-Hans': '此 PDF 禁止复制文字，因此没有读取',
    vi: 'Không đọc vì tệp PDF này chặn sao chép chữ'
  },
  '예전 Office 형식입니다. docx, xlsx, pptx로 저장하면 읽습니다': {
    en: 'Older Office format. Save it as docx, xlsx or pptx to have it read',
    ja: '以前のOffice形式です。docx、xlsx、pptxで保存すると読み取ります',
    'zh-Hans': '旧版 Office 格式。另存为 docx、xlsx 或 pptx 后即可读取',
    vi: 'Định dạng Office cũ. Lưu thành docx, xlsx hoặc pptx thì sẽ đọc được'
  },
  '파일이 깨졌거나 보안이 걸려 있어 열 수 없습니다': {
    en: 'Can’t be opened because it’s damaged or secured',
    ja: '破損しているか保護されているため開けません',
    'zh-Hans': '文件已损坏或受到保护，无法打开',
    vi: 'Không mở được vì tệp bị hỏng hoặc được bảo mật'
  },
  '너무 크거나 오래 걸려 읽지 않았습니다': {
    en: 'Not read because it’s too large or takes too long',
    ja: '大きすぎるか時間がかかりすぎるため読み取りませんでした',
    'zh-Hans': '文件过大或耗时过长，因此没有读取',
    vi: 'Không đọc vì tệp quá lớn hoặc mất quá nhiều thời gian'
  },
  '앞부분만 읽었습니다': { en: 'Only the beginning was read', ja: '最初の部分だけ読み取りました', 'zh-Hans': '只读取了开头部分', vi: 'Chỉ đọc phần đầu' },
  '글자가 많아 위쪽만 읽었습니다': {
    en: 'Only the top was read because there’s a lot of text',
    ja: '文字が多いため上の部分だけ読み取りました',
    'zh-Hans': '文字较多，只读取了上方部分',
    vi: 'Chỉ đọc phần trên vì có nhiều chữ'
  },
  '검색 ocr 엑셀 워드 pdf 이미지 색인': { en: 'search ocr excel word pdf image index', ja: '検索 ocr エクセル ワード pdf 画像 索引', 'zh-Hans': '搜索 ocr excel word pdf 图片 索引', vi: 'tìm kiếm ocr excel word pdf ảnh chỉ mục' },
  '읽을 문서나 그림이 없습니다. 기록에 첨부하면 저절로 읽습니다.': {
    en: 'No documents or images to read yet. Attach one to a note and it’s read automatically.',
    ja: '読み取る文書や画像はまだありません。ノートに添付すると自動で読み取ります。',
    'zh-Hans': '还没有可读取的文档或图片。附加到笔记后会自动读取。',
    vi: 'Chưa có tài liệu hay ảnh nào để đọc. Khi đính kèm vào ghi chú, tệp sẽ được đọc tự động.'
  },
  '읽을 문서가 없습니다. 기록에 첨부하면 저절로 읽습니다.': {
    en: 'No documents to read yet. Attach one to a note and it’s read automatically.',
    ja: '読み取る文書はまだありません。ノートに添付すると自動で読み取ります。',
    'zh-Hans': '还没有可读取的文档。附加到笔记后会自动读取。',
    vi: 'Chưa có tài liệu nào để đọc. Khi đính kèm vào ghi chú, tệp sẽ được đọc tự động.'
  },
  '전원을 연결하면 그림을 읽습니다.': {
    en: 'Images are read when the computer is plugged in.', ja: '電源につなぐと画像を読み取ります。', 'zh-Hans': '接通电源后再读取图片。', vi: 'Ảnh sẽ được đọc khi máy cắm sạc.'
  },
  '첨부 파일 속 글자 찾기를 끌까요?': {
    en: 'Turn off searching inside attachments?', ja: '添付ファイル内の文字検索をオフにしますか？', 'zh-Hans': '要关闭搜索附件中的文字吗？',
    vi: 'Tắt tìm chữ trong tệp đính kèm?'
  },
  '뽑은 글을 모두 지웁니다. 다시 켜면 파일을 처음부터 다시 읽어야 해서 오래 걸릴 수 있습니다.': {
    en: 'All extracted text is deleted. Turning it back on reads every file again from the start, which can take a long time.', ja: '取り出した文字をすべて削除します。再びオンにするとファイルを最初から読み直すため、時間がかかることがあります。', 'zh-Hans': '将删除所有提取出的文字。重新开启时需要从头读取文件，可能耗时很久。',
    vi: 'Toàn bộ chữ đã trích sẽ bị xóa. Khi bật lại, mọi tệp phải được đọc lại từ đầu nên có thể mất nhiều thời gian.'
  },
  '끄고 지우기': {
    en: 'Turn off and delete', ja: 'オフにして削除', 'zh-Hans': '关闭并删除',
    vi: 'Tắt và xóa'
  }
} as const satisfies TextTable
