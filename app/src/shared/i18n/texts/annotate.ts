import type { TextTable } from '.'

export default {
  '휴지통에 있는 기록입니다. 다른 기록을 고르세요.': {
    en: 'This note is in the Trash. Choose another note.',
    ja: 'このノートはゴミ箱にあります。別のノートを選んでください。',
    'zh-Hans': '该笔记在回收站中。请选择其他笔记。',
    vi: 'Ghi chú này nằm trong Thùng rác. Hãy chọn ghi chú khác.'
  },
  '편집을 막아 둔 기록입니다. 다른 기록을 고르세요.': {
    en: 'This note is locked against editing. Choose another note.',
    ja: '編集がロックされたノートです。別のノートを選んでください。',
    'zh-Hans': '该笔记已锁定，不能编辑。请选择其他笔记。',
    vi: 'Ghi chú này đã khóa chỉnh sửa. Hãy chọn ghi chú khác.'
  },
  '파일 이름이 올바르지 않습니다.': { en: 'The file name isn’t valid.', ja: 'ファイル名が正しくありません。', 'zh-Hans': '文件名无效。', vi: 'Tên tệp không hợp lệ.' },
  '읽기만 하는 파일입니다.': { en: 'This file is read-only.', ja: '読み取り専用のファイルです。', 'zh-Hans': '该文件为只读。', vi: 'Tệp này chỉ để đọc.' },
  '되살릴 파일이 아닙니다.': { en: 'This file can’t be recovered.', ja: '復元できるファイルではありません。', 'zh-Hans': '该文件不能恢复。', vi: 'Đây không phải tệp có thể khôi phục.' },
  '지금 편집하는 동영상': { en: 'The video you’re editing now', ja: '編集中の動画', 'zh-Hans': '正在编辑的视频', vi: 'Video đang chỉnh sửa' },
  '파일이 없습니다. 옮겼거나 지운 것 같습니다.': {
    en: 'The file wasn’t found. It may have been moved or deleted.',
    ja: 'ファイルが見つかりません。移動または削除された可能性があります。',
    'zh-Hans': '找不到文件，可能已被移动或删除。',
    vi: 'Không tìm thấy tệp. Có thể tệp đã được chuyển đi hoặc bị xóa.'
  },
  '파일을 다룰 권한이 없습니다.': { en: 'You don’t have permission to use this file.', ja: 'このファイルを扱う権限がありません。', 'zh-Hans': '没有使用此文件的权限。', vi: 'Không có quyền dùng tệp này.' },
  '디스크에 빈자리가 없습니다.': { en: 'There’s no space left on the disk.', ja: 'ディスクに空き容量がありません。', 'zh-Hans': '磁盘空间不足。', vi: 'Ổ đĩa đã hết chỗ trống.' },
  '다른 프로그램이 쓰고 있습니다.': { en: 'Another program is using the file.', ja: 'ほかのプログラムが使用中です。', 'zh-Hans': '其他程序正在使用此文件。', vi: 'Một chương trình khác đang dùng tệp này.' },
  '파일을 다루지 못했습니다. ({code})': { en: 'Couldn’t process the file. ({code})', ja: 'ファイルを処理できませんでした。({code})', 'zh-Hans': '无法处理文件。({code})', vi: 'Không xử lý được tệp. ({code})' },
  '영상 폴더의 위치를 링크로 적을 수 없습니다.': {
    en: 'The location of the video folder can’t be written as a link.',
    ja: '動画フォルダーの場所をリンクとして書き込めません。',
    'zh-Hans': '无法将视频文件夹的位置写成链接。',
    vi: 'Không ghi được vị trí thư mục video thành liên kết.'
  },
  '녹화를 첨부하지 못했습니다. 녹화 파일은 그대로 있습니다.': {
    en: 'Couldn’t attach the recording. The recorded file is still there.',
    ja: '録画を添付できませんでした。録画ファイルはそのまま残っています。',
    'zh-Hans': '无法附加录制内容。录制的文件仍然保留。',
    vi: 'Không đính kèm được bản quay. Tệp đã quay vẫn còn nguyên.'
  },
  '영상을 첨부하지 못했습니다. 저장한 파일은 그대로 있습니다.': {
    en: 'Couldn’t attach the video. The saved file is still there.',
    ja: '動画を添付できませんでした。保存したファイルはそのまま残っています。',
    'zh-Hans': '无法附加视频。已保存的文件仍然保留。',
    vi: 'Không đính kèm được video. Tệp đã lưu vẫn còn nguyên.'
  },
  '예: 견적서 오류 확인 금요일까지': { en: 'Example: Check the quote for errors by Friday', ja: '例: 見積書の誤りを確認 金曜日まで', 'zh-Hans': '例如：检查报价单错误 周五之前', vi: 'Ví dụ: Kiểm tra lỗi báo giá trước thứ sáu' },
  '할 일 만들기': { en: 'Create task', ja: 'タスクを作成', 'zh-Hans': '创建待办', vi: 'Tạo việc cần làm' },
  '오늘 일지에 적습니다. 날짜가 없으면 오늘까지입니다.': {
    en: 'It’s added to today’s journal. Without a date, it’s due today.',
    ja: '今日の日誌に書き込みます。日付がなければ期限は今日です。',
    'zh-Hans': '将写入今日日志。没有日期时，截止日期为今天。',
    vi: 'Được ghi vào nhật ký hôm nay. Nếu không có ngày, hạn là hôm nay.'
  },
  '찾는 기록이 없습니다.': { en: 'No notes match.', ja: '一致するノートがありません。', 'zh-Hans': '没有匹配的笔记。', vi: 'Không có ghi chú phù hợp.' },
  '붙일 기록 찾기': { en: 'Find a note to attach to', ja: '添付先のノートを検索', 'zh-Hans': '查找要附加到的笔记', vi: 'Tìm ghi chú để đính kèm vào' },
  '기록 제목': { en: 'Note title', ja: 'ノートのタイトル', 'zh-Hans': '笔记标题', vi: 'Tiêu đề ghi chú' },
  '놓으면 열립니다': { en: 'Drop to open', ja: 'ドロップすると開きます', 'zh-Hans': '松开即可打开', vi: 'Thả để mở' },
  '화면 안내': { en: 'Tour', ja: '画面の案内', 'zh-Hans': '界面导览', vi: 'Giới thiệu màn hình' },
  '처음이시면 {한} 곳만 짚어 드립니다': { en: 'New here? Take a quick look at the main spots', ja: '初めての方に、主な場所だけご案内します', 'zh-Hans': '第一次使用？快速了解几个主要位置', vi: 'Mới dùng lần đầu? Xem nhanh vài chỗ chính' },
  '그냥 시작해도 됩니다. 안내와 단축키는 언제든 여기 ‘?’에 있습니다.': {
    en: 'You can also just start. The tour and shortcuts are always here under “?”.',
    ja: 'そのまま始めてもかまいません。画面の案内とショートカットは、いつでもこの「?」にあります。',
    'zh-Hans': '也可以直接开始。界面导览和快捷键随时都在这里的“?”中。',
    vi: 'Bạn cũng có thể bắt đầu luôn. Phần giới thiệu và phím tắt luôn có ở “?” này.'
  },
  '괜찮습니다': { en: 'No thanks', ja: '今はしない', 'zh-Hans': '不用了', vi: 'Không cần' },
  '얹을 그림': { en: 'Image to add', ja: '重ねる画像', 'zh-Hans': '要叠加的图片', vi: 'Ảnh cần thêm' },
  '눈금자의 모서리 가까이에서 그으면 자를 따라 그어집니다. 휠이나 Alt와 화살표로 돌립니다.': {
    en: 'Draw near the edge of the ruler to follow it. Rotate it with the wheel, or with Alt and the arrow keys.',
    ja: '定規の端の近くで描くと、定規に沿って線を引けます。ホイール、またはAltと矢印キーで回転します。',
    'zh-Hans': '在标尺边缘附近绘制，即可沿标尺画线。用滚轮或 Alt 加方向键旋转。',
    vi: 'Vẽ gần mép thước thì nét sẽ đi theo thước. Xoay bằng con lăn chuột hoặc Alt và phím mũi tên.'
  },
  '남길 곳을 끌어서 정합니다. 나머지는 저장할 때 버립니다.': {
    en: 'Drag to set the area to keep. The rest is discarded when you save.',
    ja: '残す範囲をドラッグして決めます。残りは保存するときに破棄されます。',
    'zh-Hans': '拖动以确定要保留的区域。其余部分会在保存时丢弃。',
    vi: 'Kéo để chọn vùng cần giữ. Phần còn lại sẽ bị bỏ khi lưu.'
  },
  '레이어를 눌러 옮기거나 크기를 바꿉니다. Shift를 누르면 여럿을 고릅니다.': {
    en: 'Click a layer to move or resize it. Hold Shift to select several.',
    ja: 'レイヤーをクリックして、移動したりサイズを変えたりします。Shiftを押しながらクリックすると、複数選べます。',
    'zh-Hans': '点按图层可移动或调整大小。按住 Shift 可选择多个。',
    vi: 'Nhấn vào lớp để di chuyển hoặc đổi kích thước. Giữ Shift để chọn nhiều lớp.'
  },
  '펜과 형광펜으로 그은 선 위를 지나가면 지워집니다.': {
    en: 'Move over pen and highlighter strokes to erase them.',
    ja: 'ペンと蛍光ペンで描いた線の上をなぞると消えます。',
    'zh-Hans': '划过用笔和荧光笔绘制的线条即可擦除。',
    vi: 'Lướt qua nét vẽ bằng bút và bút dạ quang để xóa.'
  },
  '이 그림을 고쳐 저장합니다.': { en: 'Your changes are saved to this image.', ja: 'この画像を編集して保存します。', 'zh-Hans': '修改后保存到此图片。', vi: 'Thay đổi được lưu vào chính ảnh này.' },
  ' 함께 쓰는 다른 기록에서도 바뀝니다.': {
    en: ' It also changes in other notes that use it.',
    ja: 'この画像を使っている他のノートでも変わります。',
    'zh-Hans': '使用这张图片的其他笔记也会随之改变。',
    vi: ' Ảnh cũng thay đổi trong các ghi chú khác đang dùng ảnh này.'
  },
  ' 레이어는 다음에도 고칠 수 있습니다.': { en: ' You can edit the layers again later.', ja: 'レイヤーは次回も編集できます。', 'zh-Hans': '图层以后仍可修改。', vi: ' Các lớp vẫn sửa được ở lần sau.' },
  '그림 편집에서 만든 레이어가 있습니다. 이어서 고치려면 그림 편집에서 여세요. 여기서 저장하면 새 그림으로 넣습니다.': {
    en: 'This image has layers made in the image editor. To keep editing them, open it in the image editor. If you save here, it’s added as a new image.',
    ja: '画像編集で作ったレイヤーがあります。続きから編集するには、画像編集で開いてください。ここで保存すると、新しい画像として追加します。',
    'zh-Hans': '此图片包含在图片编辑中创建的图层。如需继续编辑，请在图片编辑中打开。在此保存会添加为新图片。',
    vi: 'Ảnh này có các lớp được tạo trong phần Sửa ảnh. Để sửa tiếp, hãy mở trong phần Sửa ảnh. Nếu lưu ở đây, ảnh được thêm thành ảnh mới.'
  },
  '새 그림으로 넣습니다. 원래 그림은 첨부에 남습니다.': {
    en: 'It’s added as a new image. The original image stays in the attachments.',
    ja: '新しい画像として追加します。元の画像は添付ファイルに残ります。',
    'zh-Hans': '将添加为新图片。原图保留在附件中。',
    vi: 'Ảnh được thêm thành ảnh mới. Ảnh gốc vẫn còn trong tệp đính kèm.'
  },
  ' 가린 내용이 들어 있는 숨긴 레이어 {lost}개도 지웁니다.': {
    en: ' {lost, plural, one {# hidden layer} other {# hidden layers}} with redacted contents will also be deleted.',
    ja: '隠した内容が入っている非表示のレイヤー{lost}枚も削除します。',
    'zh-Hans': '还会删除 {lost} 个含有被遮盖内容的隐藏图层。',
    vi: ' {lost} lớp ẩn chứa nội dung đã che cũng bị xóa.'
  },
  '가린 그림을 새로 넣습니다. 원래 그림은 첨부에 남습니다.{gone}': {
    en: 'The redacted image is added as a new one. The original image stays in the attachments.{gone}',
    ja: '隠す処理をした画像を新しく追加します。元の画像は添付ファイルに残ります。{gone}',
    'zh-Hans': '将遮盖后的图片添加为新图片。原图保留在附件中。{gone}',
    vi: 'Ảnh đã che được thêm thành ảnh mới. Ảnh gốc vẫn còn trong tệp đính kèm.{gone}'
  },
  '모자이크한 글자는 맞혀 볼 수 있습니다. 원래 그림은 지웁니다.': {
    en: 'Mosaicked text can sometimes be guessed. The original image will be deleted.',
    ja: 'モザイクをかけた文字は推測されることがあります。元の画像は削除します。',
    'zh-Hans': '打了马赛克的文字有可能被猜出。原图将被删除。',
    vi: 'Chữ đã làm khảm vẫn có thể bị đoán ra. Ảnh gốc sẽ bị xóa.'
  },
  '가린 곳은 되돌릴 수 없고, 원래 그림은 지웁니다.': {
    en: 'Redacted areas can’t be recovered, and the original image will be deleted.',
    ja: '隠した部分は元に戻せません。元の画像は削除します。',
    'zh-Hans': '遮盖的部分无法恢复，原图将被删除。',
    vi: 'Không thể khôi phục phần đã che, và ảnh gốc sẽ bị xóa.'
  },
  '이 형식의 그림에는 주석을 달 수 없습니다.': { en: 'Images in this format can’t be annotated.', ja: 'この形式の画像には注釈を付けられません。', 'zh-Hans': '无法为此格式的图片添加批注。', vi: 'Không thể chú thích ảnh ở định dạng này.' },
  '그림을 바꿨습니다. 가리지 않은 같은 그림이 앱에 더 있습니다.': {
    en: 'Image replaced. The app still has the same image without redaction.',
    ja: '画像を置き換えました。隠す処理をしていない同じ画像がアプリにまだあります。',
    'zh-Hans': '已替换图片。应用中还有未遮盖的相同图片。',
    vi: 'Đã thay ảnh. Trong ứng dụng vẫn còn ảnh giống hệt chưa được che.'
  },
  '그림을 바꿨습니다.': { en: 'Image replaced.', ja: '画像を置き換えました。', 'zh-Hans': '已替换图片。', vi: 'Đã thay ảnh.' },
  '자르기와 테두리를 함께 쓴 그림은 먼저 저장한 뒤에 그림 편집에서 여세요.': {
    en: 'This image uses both a crop and a border. Save it first, then open it in the image editor.',
    ja: '切り抜きと枠線を一緒に使った画像は、先に保存してから画像編集で開いてください。',
    'zh-Hans': '同时使用了裁剪和边框的图片，请先保存，再在图片编辑中打开。',
    vi: 'Ảnh này dùng cả cắt xén và viền. Hãy lưu trước rồi mở trong phần Sửa ảnh.'
  },
  '주석을 버릴까요?': { en: 'Discard the annotations?', ja: '注釈を破棄しますか?', 'zh-Hans': '要放弃批注吗？', vi: 'Bỏ các chú thích?' },
  '그림은 그대로 남습니다.': { en: 'The image itself stays as it is.', ja: '画像はそのまま残ります。', 'zh-Hans': '图片保持不变。', vi: 'Ảnh vẫn giữ nguyên.' },
  '그림 편집에서 열기': { en: 'Open in image editor', ja: '画像編集で開く', 'zh-Hans': '在图片编辑中打开', vi: 'Mở trong Sửa ảnh' },
  '그림을 여는 중': { en: 'Opening the image', ja: '画像を開いています', 'zh-Hans': '正在打开图片', vi: 'Đang mở ảnh' },
  '주석을 다는 그림': { en: 'Image being annotated', ja: '注釈を付ける画像', 'zh-Hans': '正在批注的图片', vi: 'Ảnh đang chú thích' },
  '{angle}도. 화살표로 옮기고 Alt와 화살표로 돌립니다.': {
    en: '{angle}°. Move it with the arrow keys, and rotate it with Alt and the arrow keys.',
    ja: '{angle}度。矢印キーで移動し、Altと矢印キーで回転します。',
    'zh-Hans': '{angle} 度。用方向键移动，用 Alt 加方向键旋转。',
    vi: '{angle} độ. Di chuyển bằng phím mũi tên, xoay bằng Alt và phím mũi tên.'
  },
  '그림에 넣을 글': { en: 'Text to put on the image', ja: '画像に入れる文字', 'zh-Hans': '要放在图片上的文字', vi: 'Chữ để chèn vào ảnh' },
  '자를 자리를 그림 안에서 더 크게 끌어 주세요.': {
    en: 'Drag a larger crop area inside the image.',
    ja: '切り抜く範囲を、画像の中でもっと大きくドラッグしてください。',
    'zh-Hans': '请在图片内拖出更大的裁剪区域。',
    vi: 'Hãy kéo vùng cắt xén lớn hơn bên trong ảnh.'
  },
  '그림이 너무 커서 만들지 못했습니다.': { en: 'Couldn’t create the image because it’s too large.', ja: '画像が大きすぎて作成できませんでした。', 'zh-Hans': '图片太大，无法创建。', vi: 'Không tạo được ảnh vì ảnh quá lớn.' },
  '가릴 곳을 끌어서 덮습니다. 저장한 그림에는 가린 내용이 남지 않습니다.': {
    en: 'Drag over what you want to hide. Nothing underneath remains in the saved image.',
    ja: '隠したい部分をドラッグして覆います。保存した画像には、隠した内容は残りません。',
    'zh-Hans': '拖动以覆盖要遮盖的部分。保存的图片中不会留下被遮盖的内容。',
    vi: 'Kéo để phủ lên phần cần che. Ảnh đã lưu không còn giữ nội dung bị che.'
  },
  '모자이크한 글자는 맞혀 볼 수 있습니다. 꼭 숨길 것은 가리기로 덮으세요.': {
    en: 'Mosaicked text can sometimes be guessed. Cover anything that must stay hidden with Redact.',
    ja: 'モザイクをかけた文字は推測されることがあります。必ず隠したいものは「隠す」で覆ってください。',
    'zh-Hans': '打了马赛克的文字有可能被猜出。必须隐藏的内容请用“遮盖”覆盖。',
    vi: 'Chữ đã làm khảm vẫn có thể bị đoán ra. Hãy dùng Che cho những gì nhất định phải giấu.'
  },
  '번호 {n}': { en: 'Number {n}', ja: '番号{n}', 'zh-Hans': '编号 {n}', vi: 'Số {n}' },
  '끌어서 긋습니다. Shift를 누르면 45도씩 맞춥니다.': {
    en: 'Drag to draw. Hold Shift to snap to 45°.',
    ja: 'ドラッグして線を引きます。Shiftを押すと45度ずつそろいます。',
    'zh-Hans': '拖动绘制。按住 Shift 可按 45 度对齐。',
    vi: 'Kéo để vẽ. Giữ Shift để căn theo từng góc 45 độ.'
  },
  '치수선': { en: 'Dimension line', ja: '寸法線', 'zh-Hans': '尺寸线', vi: 'Đường kích thước' },
  '두 점 사이를 끌면 길이가 그림의 점(px)으로 적힙니다. Shift를 누르면 45도씩 맞춥니다.': {
    en: 'Drag between two points to show the length in image pixels (px). Hold Shift to snap to 45°.',
    ja: '2点の間をドラッグすると、長さが画像のピクセル (px) で表示されます。Shiftを押すと45度ずつそろいます。',
    'zh-Hans': '在两点之间拖动，会以图片像素 (px) 标出长度。按住 Shift 可按 45 度对齐。',
    vi: 'Kéo giữa hai điểm để ghi độ dài theo điểm ảnh (px). Giữ Shift để căn theo từng góc 45 độ.'
  },
  '글을 쓸 자리를 누릅니다. 다 쓰면 Esc를 누릅니다.': {
    en: 'Click where the text should go. Press Esc when you’re done.',
    ja: '文字を書く場所をクリックします。書き終えたらEscを押します。',
    'zh-Hans': '点按要写文字的位置。写完后按 Esc。',
    vi: 'Nhấn vào chỗ cần viết chữ. Viết xong thì nhấn Esc.'
  },
  '번호': { en: 'Number', ja: '番号', 'zh-Hans': '编号', vi: 'Số thứ tự' },
  '누를 때마다 다음 번호가 붙습니다.': { en: 'Each click adds the next number.', ja: 'クリックするたびに次の番号が付きます。', 'zh-Hans': '每点按一次，就会添加下一个编号。', vi: 'Mỗi lần nhấn sẽ thêm số tiếp theo.' },
  '끌어서 그립니다. Shift를 누르면 가로와 세로가 같아집니다.': {
    en: 'Drag to draw. Hold Shift to keep the width and height equal.',
    ja: 'ドラッグして描きます。Shiftを押すと横と縦が同じ長さになります。',
    'zh-Hans': '拖动绘制。按住 Shift 可使宽高相等。',
    vi: 'Kéo để vẽ. Giữ Shift để chiều ngang và chiều dọc bằng nhau.'
  },
  '밝게 남길 곳을 끕니다. 나머지는 어두워집니다. 여러 곳을 비출 수 있습니다.': {
    en: 'Drag over the area to keep bright. The rest gets darker. You can spotlight several areas.',
    ja: '明るく残す部分をドラッグします。残りは暗くなります。複数の場所を照らせます。',
    'zh-Hans': '拖动选择要保持明亮的区域，其余部分会变暗。可以突出多个区域。',
    vi: 'Kéo qua chỗ cần giữ sáng. Phần còn lại sẽ tối đi. Có thể rọi sáng nhiều chỗ.'
  },
  '얹은 그림': { en: 'Added image', ja: '重ねた画像', 'zh-Hans': '叠加的图片', vi: 'Ảnh đã thêm' },
  '얹은 그림을 끌어 옮기거나 크기를 바꿉니다.': {
    en: 'Drag the added image to move or resize it.',
    ja: '重ねた画像をドラッグして移動したり、サイズを変えたりします。',
    'zh-Hans': '拖动叠加的图片可移动或调整大小。',
    vi: 'Kéo ảnh đã thêm để di chuyển hoặc đổi kích thước.'
  },
  '펜': { en: 'Pen', ja: 'ペン', 'zh-Hans': '笔', vi: 'Bút' },
  '끌어서 긋습니다. Shift를 누르면 곧은 선이 됩니다.': {
    en: 'Drag to draw. Hold Shift for a straight line.',
    ja: 'ドラッグして描きます。Shiftを押すとまっすぐな線になります。',
    'zh-Hans': '拖动绘制。按住 Shift 可画直线。',
    vi: 'Kéo để vẽ. Giữ Shift để vẽ đường thẳng.'
  },
  '형광펜': { en: 'Highlighter', ja: '蛍光ペン', 'zh-Hans': '荧光笔', vi: 'Bút dạ quang' },
  '강조할 글 위를 끕니다. Shift를 누르거나 눈금자를 대면 곧게 그어집니다.': {
    en: 'Drag over the text to highlight. Hold Shift or use the ruler for a straight line.',
    ja: '強調する文字の上をドラッグします。Shiftを押すか定規を当てると、まっすぐに引けます。',
    'zh-Hans': '在要高亮的文字上拖动。按住 Shift 或使用标尺可画直线。',
    vi: 'Kéo qua chữ cần tô sáng. Giữ Shift hoặc dùng thước để kẻ thẳng.'
  },
  '{file} (‘{title}’의 첨부 휴지통)': {
    en: '{file} (deleted attachment of “{title}”, in Trash)',
    ja: '{file} (「{title}」の添付ファイルのゴミ箱)',
    'zh-Hans': '{file}（“{title}”的附件回收站）',
    vi: '{file} (tệp đính kèm của “{title}”, trong Thùng rác)'
  },
  '{file} (‘{title}’의 첨부)': { en: '{file} (attachment of “{title}”)', ja: '{file} (「{title}」の添付ファイル)', 'zh-Hans': '{file}（“{title}”的附件）', vi: '{file} (tệp đính kèm của “{title}”)' },
  '그 밖에 {n}개': { en: '{n} more', ja: 'ほか{n}件', 'zh-Hans': '另外 {n} 个', vi: '{n} mục khác' },
  '가리지 않은 같은 그림이 앱에 더 있습니다. ‘파일’ 화면과 휴지통에서 따로 지우세요.\n{lines}': {
    en: 'The app still has the same image without redaction. Delete it separately on the “File” page and in Trash.\n{lines}',
    ja: '隠す処理をしていない同じ画像がアプリにまだあります。「ファイル」画面とゴミ箱で別に削除してください。\n{lines}',
    'zh-Hans': '应用中还有未遮盖的相同图片。请在“文件”页面和回收站中另行删除。\n{lines}',
    vi: 'Trong ứng dụng vẫn còn ảnh giống hệt chưa được che. Hãy xóa riêng trong trang “Tệp” và Thùng rác.\n{lines}'
  },
  '이미 만든 백업 파일': { en: 'Backup files you’ve already made', ja: '作成済みのバックアップファイル', 'zh-Hans': '已创建的备份文件', vi: 'Các tệp sao lưu đã tạo' },
  '맞추기 폴더와 다른 컴퓨터. 맞춘 뒤에도 30일 넘게 남을 수 있고, 그쪽에서도 이 그림을 고쳤으면 충돌 사본에 보입니다': {
    en: 'The sync folder and your other computers. It can stay there for more than 30 days after syncing, and if this image was also edited there, it appears in a conflict copy',
    ja: '同期フォルダーと別のパソコン。同期した後も30日以上残ることがあり、そちらでもこの画像を編集していた場合は競合コピーに表示されます',
    'zh-Hans': '同步文件夹和其他电脑。同步后仍可能保留超过 30 天；如果那边也修改过这张图片，会显示在冲突副本中',
    vi: 'Thư mục đồng bộ và các máy tính khác. Ảnh có thể còn ở đó hơn 30 ngày sau khi đồng bộ, và nếu ảnh này cũng được sửa ở đó thì sẽ thấy trong bản sao xung đột'
  },
  '데이터 폴더를 옮긴 적이 있으면 예전 폴더': {
    en: 'The previous folder, if you’ve ever moved the data folder',
    ja: 'データフォルダーを移動したことがある場合は、以前のフォルダー',
    'zh-Hans': '如果移动过数据文件夹，则为以前的文件夹',
    vi: 'Thư mục cũ, nếu bạn từng chuyển thư mục dữ liệu'
  },
  '그림을 가져온 원래 파일': { en: 'The file the image originally came from', ja: '画像を取り込んだ元のファイル', 'zh-Hans': '图片来源的原始文件', vi: 'Tệp gốc của ảnh' },
  '가리거나 잘라 낸 곳은 되돌릴 수 없습니다.': { en: 'Redacted or cropped areas can’t be recovered.', ja: '隠した部分や切り抜いた部分は元に戻せません。', 'zh-Hans': '遮盖或裁剪掉的部分无法恢复。', vi: 'Không thể khôi phục phần đã che hoặc cắt bỏ.' },
  ' 바꾸기 전 파일은 첨부와 휴지통에 남기지 않습니다.': {
    en: ' The file from before the change isn’t kept in the attachments or Trash.',
    ja: '置き換える前のファイルは、添付ファイルにもゴミ箱にも残しません。',
    'zh-Hans': '替换前的文件不会保留在附件或回收站中。',
    vi: ' Tệp trước khi thay không được giữ lại trong tệp đính kèm hay Thùng rác.'
  },
  '다음 곳에는 원래 그림이 남아 있을 수 있으니 따로 지우세요.\n{lines}': {
    en: 'The original image may remain in the places below, so delete it there separately.\n{lines}',
    ja: '次の場所には元の画像が残っている可能性があるため、別に削除してください。\n{lines}',
    'zh-Hans': '以下位置可能仍留有原图，请另行删除。\n{lines}',
    vi: 'Ảnh gốc có thể vẫn còn ở những nơi sau, hãy xóa riêng.\n{lines}'
  },
  '얹은 그림이 없습니다.': { en: 'The added image is missing.', ja: '重ねた画像がありません。', 'zh-Hans': '找不到叠加的图片。', vi: 'Không tìm thấy ảnh đã thêm.' },
  '바탕 그림': { en: 'Background image', ja: '背景の画像', 'zh-Hans': '背景图片', vi: 'Ảnh nền' },
  '가리기와 모자이크는 비치게 할 수 없습니다.': {
    en: 'Redact and mosaic layers can’t be made transparent.',
    ja: '「隠す」と「モザイク」のレイヤーは透明にできません。',
    'zh-Hans': '遮盖和马赛克无法设为透明。',
    vi: 'Không thể làm trong suốt lớp che và lớp khảm.'
  },
  '묶음 풀기': { en: 'Ungroup', ja: 'グループを解除', 'zh-Hans': '取消编组', vi: 'Bỏ nhóm' },
  '묶기': { en: 'Group', ja: 'グループ化', 'zh-Hans': '编组', vi: 'Nhóm lại' },
  '묶음': { en: 'Group', ja: 'グループ', 'zh-Hans': '编组', vi: 'Nhóm' },
  '{title} (두 번 누르면 이름 바꾸기)': { en: '{title} (double-click to rename)', ja: '{title} (ダブルクリックで名前を変更)', 'zh-Hans': '{title}（双击可重命名）', vi: '{title} (nhấp đúp để đổi tên)' },
  '{title} 잠그기': { en: 'Lock {title}', ja: '{title}をロック', 'zh-Hans': '锁定{title}', vi: 'Khóa {title}' },
  '{title} 숨기기': { en: 'Hide {title}', ja: '{title}を非表示', 'zh-Hans': '隐藏{title}', vi: 'Ẩn {title}' },
  '숨기면 가린 내용이 드러납니다. 필요 없으면 지우세요.': {
    en: 'Hiding it reveals what it covers. If you don’t need it, delete it.',
    ja: '非表示にすると、隠した内容が見えてしまいます。不要なら削除してください。',
    'zh-Hans': '隐藏后，被遮盖的内容会显露出来。如不需要，请删除。',
    vi: 'Nếu ẩn đi, nội dung đã che sẽ lộ ra. Nếu không cần thì hãy xóa.'
  },
  '색과 굵기': { en: 'Color and thickness', ja: '色と太さ', 'zh-Hans': '颜色和粗细', vi: 'Màu và độ dày' },
  '가': { en: 'A', ja: 'あ', 'zh-Hans': '字', vi: 'A' },
  '자르기 풀기': { en: 'Remove crop', ja: '切り抜きを解除', 'zh-Hans': '取消裁剪', vi: 'Bỏ cắt xén' },
  '화면에 맞추기 (Ctrl+0)': { en: 'Fit to screen (Ctrl+0)', ja: '画面に合わせる (Ctrl+0)', 'zh-Hans': '适应屏幕 (Ctrl+0)', vi: 'Vừa màn hình (Ctrl+0)' },
  '배율 {n}퍼센트. 화면에 맞추기': { en: 'Zoom {n}%. Fit to screen', ja: '倍率{n}%。画面に合わせる', 'zh-Hans': '缩放 {n}%。适应屏幕', vi: 'Tỷ lệ {n}%. Vừa màn hình' },
  '테두리와 여백': { en: 'Border and margin', ja: '枠線と余白', 'zh-Hans': '边框和边距', vi: 'Viền và lề' },
  '테두리': { en: 'Border', ja: '枠線', 'zh-Hans': '边框', vi: 'Viền' },
  '테두리 색': { en: 'Border color', ja: '枠線の色', 'zh-Hans': '边框颜色', vi: 'Màu viền' },
  '여백': { en: 'Margin', ja: '余白', 'zh-Hans': '边距', vi: 'Lề' },
  '배경색': { en: 'Background color', ja: '背景色', 'zh-Hans': '背景颜色', vi: 'Màu nền' },
  '주석 도구': { en: 'Annotation tools', ja: '注釈ツール', 'zh-Hans': '批注工具', vi: 'Công cụ chú thích' },
  '{label} 더 보기': { en: 'More {label} tools', ja: '{label}のその他のツール', 'zh-Hans': '更多{label}工具', vi: 'Công cụ khác: {label}' },
  '설명': { en: 'Explain', ja: '説明', 'zh-Hans': '说明', vi: 'Giải thích' },
  '바탕@@도구 묶음': { en: 'Canvas', ja: 'キャンバス', 'zh-Hans': '画布', vi: 'Khung vẽ' },
  '그림 얹기': { en: 'Add image', ja: '画像を重ねる', 'zh-Hans': '叠加图片', vi: 'Thêm ảnh' },
  '자를 자리를 잡았습니다. 화살표로 옮기고 Alt와 화살표로 크기를 바꿉니다.': {
    en: 'Crop area set. Move it with the arrow keys, and resize it with Alt and the arrow keys.',
    ja: '切り抜く範囲を決めました。矢印キーで移動し、Altと矢印キーでサイズを変えます。',
    'zh-Hans': '已设定裁剪区域。用方向键移动，用 Alt 加方向键调整大小。',
    vi: 'Đã đặt vùng cắt xén. Di chuyển bằng phím mũi tên, đổi kích thước bằng Alt và phím mũi tên.'
  },
  '그림이 작아 자를 수 없습니다.': { en: 'The image is too small to crop.', ja: '画像が小さすぎて切り抜けません。', 'zh-Hans': '图片太小，无法裁剪。', vi: 'Ảnh quá nhỏ, không cắt xén được.' },
  '지울 선을 고르기 도구로 고른 뒤 Delete를 누르세요.': {
    en: 'Select the line to erase with the Select tool, then press Delete.',
    ja: '消したい線を「選択」ツールで選んでから、Deleteを押してください。',
    'zh-Hans': '请用“选择”工具选中要擦除的线条，然后按 Delete。',
    vi: 'Hãy chọn nét cần xóa bằng công cụ “Chọn” rồi nhấn Delete.'
  },
  '넣은 레이어: {label}. 화살표로 옮기고 Alt와 화살표로 크기를 바꿉니다.': {
    en: 'Layer added: {label}. Move it with the arrow keys, and resize it with Alt and the arrow keys.',
    ja: '追加したレイヤー: {label}。矢印キーで移動し、Altと矢印キーでサイズを変えます。',
    'zh-Hans': '已添加图层：{label}。用方向键移动，用 Alt 加方向键调整大小。',
    vi: 'Đã thêm lớp: {label}. Di chuyển bằng phím mũi tên, đổi kích thước bằng Alt và phím mũi tên.'
  },
  '고를 레이어가 없습니다.': { en: 'There are no layers to select.', ja: '選択できるレイヤーがありません。', 'zh-Hans': '没有可选择的图层。', vi: 'Không có lớp nào để chọn.' },
  '고른 레이어: {next}': { en: 'Layer selected: {next}', ja: '選択したレイヤー: {next}', 'zh-Hans': '已选择图层：{next}', vi: 'Đã chọn lớp: {next}' },
  '크기는 하나씩 바꿀 수 있습니다.': { en: 'You can resize only one layer at a time.', ja: 'サイズは1つずつ変更できます。', 'zh-Hans': '一次只能调整一个图层的大小。', vi: 'Mỗi lần chỉ đổi được kích thước một lớp.' },
  '얹을 그림은 30MB까지입니다.': { en: 'Images you add can be up to 30 MB.', ja: '重ねる画像は30MBまでです。', 'zh-Hans': '叠加的图片最大为 30MB。', vi: 'Ảnh thêm vào tối đa 30 MB.' },
  '잠근 레이어입니다. 잠금을 풀고 지우세요.': {
    en: 'This layer is locked. Unlock it before deleting it.',
    ja: 'ロックしたレイヤーです。ロックを解除してから削除してください。',
    'zh-Hans': '此图层已锁定。请先解锁再删除。',
    vi: 'Lớp này đang bị khóa. Hãy mở khóa rồi xóa.'
  },
  '맞는 단축키가 없습니다': { en: 'No shortcuts match', ja: '一致するショートカットがありません', 'zh-Hans': '没有匹配的快捷键', vi: 'Không có phím tắt phù hợp' },
  '전문가': { en: 'Expert', ja: 'エキスパート', 'zh-Hans': '专家', vi: 'Chuyên gia' },
  '소리가 들어 있지 않은 파일입니다.': { en: 'This file has no sound.', ja: '音声が入っていないファイルです。', 'zh-Hans': '此文件中没有声音。', vi: 'Tệp này không có âm thanh.' },
  '가운데가 상해 뒤쪽을 옮길 수 없습니다.': {
    en: 'The file is damaged in the middle, so the rest can’t be converted.',
    ja: '途中が破損しているため、それより後ろを変換できません。',
    'zh-Hans': '文件中间已损坏，无法转换后面的部分。',
    vi: 'Tệp bị hỏng ở giữa nên không chuyển đổi được phần sau.'
  },
  '이 영상은 그대로 옮길 수 없습니다.': { en: 'This video can’t be converted as it is.', ja: 'この動画はそのままでは変換できません。', 'zh-Hans': '无法直接转换此视频。', vi: 'Không thể chuyển đổi nguyên trạng video này.' },
  '옮긴 영상의 길이가 다릅니다.': { en: 'The converted video has a different length.', ja: '変換した動画の長さが異なります。', 'zh-Hans': '转换后的视频长度不一致。', vi: 'Video đã chuyển đổi có độ dài khác.' },
  '옮긴 영상에서 빠진 내용이 있습니다.': { en: 'Part of the converted video is missing.', ja: '変換した動画に抜けている部分があります。', 'zh-Hans': '转换后的视频缺少部分内容。', vi: 'Video đã chuyển đổi bị thiếu nội dung.' },
  '이 녹음은 다른 파일로 바꿀 수 없습니다.': { en: 'This recording can’t be converted to another file.', ja: 'この録音は別のファイルに変換できません。', 'zh-Hans': '无法将此录音转换为其他文件。', vi: 'Không thể chuyển bản ghi âm này sang tệp khác.' },
  '읽을 수 없는 형식입니다. 문서 보안이 걸렸거나 상한 파일일 수 있습니다.': {
    en: 'This format can’t be read. The file may be protected by document security, or damaged.',
    ja: '読み取れない形式です。文書セキュリティで保護されているか、破損したファイルの可能性があります。',
    'zh-Hans': '无法读取此格式。文件可能受文档安全软件保护，或已损坏。',
    vi: 'Không đọc được định dạng này. Tệp có thể đang được phần mềm bảo mật tài liệu bảo vệ hoặc đã bị hỏng.'
  },
  '이 컴퓨터에서 풀 수 없는 영상입니다.{x}': { en: 'This computer can’t decode this video.{x}', ja: 'このパソコンではデコードできない動画です。{x}', 'zh-Hans': '这台电脑无法解码此视频。{x}', vi: 'Máy tính này không giải mã được video này.{x}' },
  '이 컴퓨터에서 풀 수 없는 소리입니다.': { en: 'This computer can’t decode this sound.', ja: 'このパソコンではデコードできない音です。', 'zh-Hans': '这台电脑无法解码此声音。', vi: 'Máy tính này không giải mã được âm thanh này.' },
  '영상이나 소리가 들어 있지 않은 파일입니다.': { en: 'This file has no video or sound in it.', ja: '動画も音も入っていないファイルです。', 'zh-Hans': '此文件不包含视频或声音。', vi: 'Tệp này không có video hay âm thanh.' },
  '간단': { en: 'Simple', ja: 'かんたん', 'zh-Hans': '简易', vi: 'Đơn giản' },
  '그림을 읽지 못했습니다. 파일이 깨졌거나 이 앱이 모르는 형식입니다.': {
    en: 'Couldn’t read the image. The file is damaged or in a format this app doesn’t know.',
    ja: '画像を読み取れませんでした。ファイルが破損しているか、このアプリが対応していない形式です。',
    'zh-Hans': '无法读取图片。文件已损坏，或是此应用不支持的格式。',
    vi: 'Không đọc được ảnh. Tệp bị hỏng hoặc có định dạng mà ứng dụng này không hỗ trợ.'
  },
  '그림이 너무 커서 주석을 달 수 없습니다.': { en: 'The image is too large to annotate.', ja: '画像が大きすぎて注釈を付けられません。', 'zh-Hans': '图片太大，无法添加批注。', vi: 'Ảnh quá lớn, không chú thích được.' },
  '화면 안내 {n}/{n2}: {title}': { en: 'Tour {n}/{n2}: {title}', ja: '画面の案内 {n}/{n2}: {title}', 'zh-Hans': '界面导览 {n}/{n2}：{title}', vi: 'Giới thiệu màn hình {n}/{n2}: {title}' },
  '건너뛰기': { en: 'Skip', ja: 'スキップ', 'zh-Hans': '跳过', vi: 'Bỏ qua' },
  '마치기': { en: 'Finish', ja: '終了', 'zh-Hans': '结束', vi: 'Kết thúc' }
} as const satisfies TextTable
