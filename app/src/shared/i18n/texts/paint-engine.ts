import type { TextTable } from '.'

export default {
  '그림이 너무 큽니다. 5천만 점까지 다룰 수 있습니다.': {
    en: 'The image is too large. Images can have up to 50 million pixels.',
    ja: '画像が大きすぎます。扱えるのは5000万ピクセルまでです。',
    'zh-Hans': '图片太大。最多支持 5000 万像素。',
    vi: 'Ảnh quá lớn. Chỉ xử lý được ảnh tối đa 50 triệu điểm ảnh.'
  },
  '메모리가 모자라 더 담을 수 없습니다. 레이어를 합치거나 다른 그림을 닫아 주세요.': {
    en: 'There isn’t enough memory to hold more. Merge layers or close other images.',
    ja: 'メモリが足りないため、これ以上追加できません。レイヤーを結合するか、ほかの画像を閉じてください。',
    'zh-Hans': '内存不足，无法继续添加。请合并图层或关闭其他图片。',
    vi: 'Không đủ bộ nhớ để chứa thêm. Hãy gộp lớp hoặc đóng bớt ảnh khác.'
  },
  '연 그림이 없습니다.': { en: 'No image is open.', ja: '開いている画像がありません。', 'zh-Hans': '没有打开的图片。', vi: 'Không có ảnh nào đang mở.' },
  '그만두었습니다. 그림은 그대로입니다.': { en: 'Stopped. The image is unchanged.', ja: '中止しました。画像は元のままです。', 'zh-Hans': '已停止。图片没有改变。', vi: 'Đã dừng. Ảnh vẫn giữ nguyên.' },
  '잠근 레이어입니다. 레이어 목록에서 잠금을 풀어 주세요.': {
    en: 'This layer is locked. Unlock it in the layer list.',
    ja: 'ロックしたレイヤーです。レイヤー一覧でロックを解除してください。',
    'zh-Hans': '此图层已锁定。请在图层列表中解锁。',
    vi: 'Lớp này đang bị khóa. Hãy mở khóa trong danh sách lớp.'
  },
  '숨긴 레이어입니다. 레이어 목록에서 눈을 눌러 보이게 해 주세요.': {
    en: 'This layer is hidden. Click the eye in the layer list to show it.',
    ja: '非表示のレイヤーです。レイヤー一覧で目のアイコンを押して表示してください。',
    'zh-Hans': '此图层已隐藏。请在图层列表中点按眼睛图标将其显示。',
    vi: 'Lớp này đang bị ẩn. Hãy nhấn biểu tượng con mắt trong danh sách lớp để hiện lại.'
  },
  '글과 도형 레이어에는 바로 그릴 수 없습니다. 그림 레이어를 고르거나 새 레이어를 만드세요.': {
    en: 'You can’t draw directly on a text or shape layer. Choose an image layer or create a new layer.',
    ja: '文字や図形のレイヤーには直接描けません。画像のレイヤーを選ぶか、新しいレイヤーを作成してください。',
    'zh-Hans': '不能直接在文字或形状图层上绘制。请选择图片图层或新建图层。',
    vi: 'Không vẽ trực tiếp lên lớp chữ hoặc hình được. Hãy chọn lớp ảnh hoặc tạo lớp mới.'
  },
  '가린 {label}': { en: '{label} (redacted)', ja: '{label} (隠し済み)', 'zh-Hans': '{label}（已遮盖）', vi: '{label} (đã che)' },
  '꺼졌을 때 이어서 할 자료를 적지 못했습니다. 지금 저장해 두세요. {why}': {
    en: 'Couldn’t store your progress in case the app closes. Save the image now. {why}',
    ja: 'アプリが終了したときに続きから編集するためのデータを書き込めませんでした。今すぐ保存してください。{why}',
    'zh-Hans': '无法写入用于意外关闭后继续编辑的数据。请立即保存。{why}',
    vi: 'Không ghi được dữ liệu để sửa tiếp khi ứng dụng bị tắt. Hãy lưu ngay. {why}'
  },
  '글과 도형에는 지울 배경이 없습니다. 레이어 목록에서 그림 레이어를 고르세요.': {
    en: 'Text and shapes have no background to remove. Choose an image layer in the layer list.',
    ja: '文字と図形には消す背景がありません。レイヤー一覧で画像のレイヤーを選んでください。',
    'zh-Hans': '文字与形状没有可去除的背景。请在图层列表中选择图片图层。',
    vi: 'Chữ và hình không có nền để xóa. Hãy chọn lớp ảnh trong danh sách lớp.'
  },
  '빈 레이어입니다. 그림이 있는 레이어를 고르세요.': {
    en: 'This layer is empty. Choose a layer with something on it.',
    ja: '空のレイヤーです。絵のあるレイヤーを選んでください。',
    'zh-Hans': '这是空图层。请选择有内容的图层。',
    vi: 'Lớp này trống. Hãy chọn lớp có hình.'
  },
  '지울 곳이 없습니다. 허용 오차를 올리거나 지울 곳을 누르세요.': {
    en: 'There’s nothing to remove. Raise the tolerance or click the area to remove.',
    ja: '消す部分がありません。許容値を上げるか、消したい場所をクリックしてください。',
    'zh-Hans': '没有可去除的部分。请提高容差，或点按要去除的位置。',
    vi: 'Không có phần nào để xóa. Hãy tăng dung sai hoặc nhấn vào chỗ cần xóa.'
  },
  '‘{name}’을 열지 못했습니다. 파일이 깨졌거나 이 앱이 모르는 형식입니다.': {
    en: 'Couldn’t open “{name}”. The file is damaged or in a format this app doesn’t support.',
    ja: '「{name}」を開けませんでした。ファイルが破損しているか、このアプリが対応していない形式です。',
    'zh-Hans': '无法打开“{name}”。文件已损坏，或格式不受此应用支持。',
    vi: 'Không mở được “{name}”. Tệp bị hỏng hoặc có định dạng mà ứng dụng không hỗ trợ.'
  },
  '그림을 열지 못했습니다. 파일이 깨졌거나 이 앱이 모르는 형식입니다.': {
    en: 'Couldn’t open the image. The file is damaged or in a format this app doesn’t support.',
    ja: '画像を開けませんでした。ファイルが破損しているか、このアプリが対応していない形式です。',
    'zh-Hans': '无法打开图片。文件已损坏，或格式不受此应用支持。',
    vi: 'Không mở được ảnh. Tệp bị hỏng hoặc có định dạng mà ứng dụng không hỗ trợ.'
  },
  '레이어로 넣기': { en: 'Insert as layer', ja: 'レイヤーとして挿入', 'zh-Hans': '插入为图层', vi: 'Chèn thành lớp' },
  '빈 레이어라 복사할 것이 없습니다.': { en: 'This layer is empty, so there’s nothing to copy.', ja: '空のレイヤーのため、コピーするものがありません。', 'zh-Hans': '这是空图层，没有可复制的内容。', vi: 'Lớp này trống nên không có gì để sao chép.' },
  '그림 편집에서 고친 그림을 이어 하기 파일에 적지 못했습니다: {lost}': {
    en: 'Couldn’t write these images edited in the image editor to the file for continuing later: {lost}',
    ja: '画像編集で編集した次の画像を、続きから編集するためのファイルに書き込めませんでした: {lost}',
    'zh-Hans': '无法将图片编辑中修改的以下图片写入用于继续编辑的文件：{lost}',
    vi: 'Không ghi được các ảnh sau đã sửa trong phần Sửa ảnh vào tệp dùng để sửa tiếp: {lost}'
  },
  '글과 도형에는 조정과 효과를 쓸 수 없습니다. ‘그림’ 메뉴에서 그림으로 바꾼 뒤 다시 하세요.': {
    en: 'Adjustments and effects can’t be used on text and shapes. Convert them to an image from the “Image” menu, then try again.',
    ja: '文字と図形には調整と効果を使えません。「画像」メニューで画像に変換してから、もう一度お試しください。',
    'zh-Hans': '文字与形状不能使用调整和效果。请先在“图片”菜单中转换为图片，然后重试。',
    vi: 'Không dùng được điều chỉnh và hiệu ứng cho chữ và hình. Hãy chuyển thành ảnh trong menu “Ảnh” rồi làm lại.'
  },
  '이어 붙일 그림을 하나 넘게 고르세요.': { en: 'Choose two or more images to join.', ja: 'つなぎ合わせる画像を2枚以上選んでください。', 'zh-Hans': '请选择两张以上要拼接的图片。', vi: 'Hãy chọn từ hai ảnh trở lên để ghép nối.' },
  '사이': { en: 'Gap', ja: '間隔', 'zh-Hans': '间距', vi: 'Khoảng cách' },
  '레이어 순서': { en: 'Layer order', ja: 'レイヤーの順序', 'zh-Hans': '图层顺序', vi: 'Thứ tự lớp' },
  '가리기에는 섞기와 투명도를 쓰지 않습니다. 비쳐 보이면 가린 것이 아닙니다.': {
    en: 'Redactions don’t use blend mode or transparency. If anything shows through, it isn’t redacted.',
    ja: '「隠す」では描画モードと透明度を使いません。透けて見えるなら、隠したことになりません。',
    'zh-Hans': '遮盖不使用混合模式和透明度。如果能透出内容，就不算遮盖。',
    vi: 'Phần che không dùng chế độ hòa trộn và độ trong suốt. Nếu vẫn nhìn xuyên qua được thì chưa phải là che.'
  },
  '테두리 옮기기': { en: 'Move the outline', ja: '選択枠を移動', 'zh-Hans': '移动选框', vi: 'Di chuyển đường viền' },
  '빈 레이어라 옮길 것이 없습니다.': { en: 'This layer is empty, so there’s nothing to move.', ja: '空のレイヤーのため、移動するものがありません。', 'zh-Hans': '这是空图层，没有可移动的内容。', vi: 'Lớp này trống nên không có gì để di chuyển.' },
  '그림으로 바꾸기': { en: 'Convert to image', ja: '画像に変換', 'zh-Hans': '转换为图片', vi: 'Chuyển thành ảnh' },
  '먼저 남길 곳을 고르세요.': { en: 'Select the area to keep first.', ja: '先に残す場所を選択してください。', 'zh-Hans': '请先选择要保留的区域。', vi: 'Hãy chọn vùng cần giữ lại trước.' },
  '닫은 그림입니다.': { en: 'This image is closed.', ja: '閉じた画像です。', 'zh-Hans': '此图片已关闭。', vi: 'Ảnh này đã đóng.' },
  '저장할 그림이 닫혔습니다.': { en: 'The image to save was closed.', ja: '保存する画像が閉じられました。', 'zh-Hans': '要保存的图片已关闭。', vi: 'Ảnh cần lưu đã bị đóng.' },
  '저장할 그림을 만드는 중': { en: 'Preparing the image to save', ja: '保存する画像を作成中', 'zh-Hans': '正在生成要保存的图片', vi: 'Đang tạo ảnh để lưu' },
  '고른 곳 넓히기': { en: 'Expand selection', ja: '選択範囲を拡張', 'zh-Hans': '扩展选区', vi: 'Mở rộng vùng chọn' },
  '고른 곳 좁히기': { en: 'Contract selection', ja: '選択範囲を縮小', 'zh-Hans': '收缩选区', vi: 'Thu hẹp vùng chọn' },
  '가장자리 부드럽게': { en: 'Feather edges', ja: '境界をぼかす', 'zh-Hans': '羽化边缘', vi: 'Làm mềm mép' },
  '빈 레이어라 고를 것이 없습니다.': { en: 'This layer is empty, so there’s nothing to select.', ja: '空のレイヤーのため、選択するものがありません。', 'zh-Hans': '这是空图层，没有可选择的内容。', vi: 'Lớp này trống nên không có gì để chọn.' },
  '먼저 그림에서 고칠 곳을 고르세요.': { en: 'Select the area to edit in the image first.', ja: '先に画像で編集する場所を選択してください。', 'zh-Hans': '请先在图片中选择要修改的区域。', vi: 'Hãy chọn vùng cần sửa trong ảnh trước.' },
  '네 점이 엇갈렸습니다. 종이의 네 모서리에 하나씩 맞추세요.': {
    en: 'The four points cross each other. Put one on each corner of the paper.',
    ja: '4つの点が交差しています。紙の四隅に1つずつ合わせてください。',
    'zh-Hans': '四个点交叉了。请将它们分别对准纸张的四个角。',
    vi: 'Bốn điểm bị chéo nhau. Hãy đặt mỗi điểm vào một góc của tờ giấy.'
  },
  '네 점이 너무 가깝습니다. 종이의 네 모서리에 하나씩 맞추세요.': {
    en: 'The four points are too close together. Put one on each corner of the paper.',
    ja: '4つの点が近すぎます。紙の四隅に1つずつ合わせてください。',
    'zh-Hans': '四个点靠得太近。请将它们分别对准纸张的四个角。',
    vi: 'Bốn điểm quá gần nhau. Hãy đặt mỗi điểm vào một góc của tờ giấy.'
  },
  '그림을 그릴 메모리가 모자랍니다. 다른 그림을 닫고 다시 해 보세요.': {
    en: 'There isn’t enough memory to draw the image. Close other images and try again.',
    ja: '画像を描くメモリが足りません。ほかの画像を閉じてから、もう一度お試しください。',
    'zh-Hans': '内存不足，无法绘制图片。请关闭其他图片后重试。',
    vi: 'Không đủ bộ nhớ để vẽ ảnh. Hãy đóng bớt ảnh khác rồi thử lại.'
  },
  '아직 풀지 않은 타일입니다.': { en: 'This tile hasn’t been unpacked yet.', ja: 'まだ展開していないタイルです。', 'zh-Hans': '此图块尚未解压。', vi: 'Ô ảnh này chưa được giải nén.' },
  '가운데 가로': { en: 'Horizontal center', ja: '中心の横位置', 'zh-Hans': '中心横向位置', vi: 'Tâm theo chiều ngang' },
  '가운데 세로': { en: 'Vertical center', ja: '中心の縦位置', 'zh-Hans': '中心纵向位置', vi: 'Tâm theo chiều dọc' },
  '흐리게': { en: 'Blur', ja: 'ぼかし', 'zh-Hans': '模糊', vi: 'Làm mờ' },
  '반지름': { en: 'Radius', ja: '半径', 'zh-Hans': '半径', vi: 'Bán kính' },
  '개인정보를 가리는 데에는 쓰지 마세요. 흐린 글자는 되살릴 수 있습니다. ‘가리기’를 쓰세요.': {
    en: 'Don’t use this to hide personal information. Blurred text can be recovered. Use “Redact” instead.',
    ja: '個人情報を隠すためには使わないでください。ぼかした文字は復元されることがあります。「隠す」を使ってください。',
    'zh-Hans': '请勿用它来遮盖个人信息。模糊的文字可以被还原。请使用“遮盖”。',
    vi: 'Đừng dùng để che thông tin cá nhân. Chữ bị làm mờ có thể được khôi phục. Hãy dùng “Che”.'
  },
  '밝기와 대비': { en: 'Brightness and contrast', ja: '明るさとコントラスト', 'zh-Hans': '亮度与对比度', vi: 'Độ sáng và độ tương phản' },
  '선을 눌러 점을 더하고 끕니다. 점을 두 번 누르면 없앱니다.': {
    en: 'Click the line to add a point, then drag it. Double-click a point to remove it.',
    ja: '線をクリックして点を追加し、ドラッグします。点をダブルクリックすると消えます。',
    'zh-Hans': '点按线条可添加点，然后拖动。双击点可将其删除。',
    vi: 'Nhấn vào đường để thêm điểm rồi kéo. Nhấp đúp vào điểm để xóa.'
  },
  '세기': { en: 'Strength', ja: '強さ', 'zh-Hans': '强度', vi: 'Cường độ' },
  '채도': { en: 'Saturation', ja: '彩度', 'zh-Hans': '饱和度', vi: 'Độ bão hòa' },
  '없는 효과입니다.': { en: 'This effect doesn’t exist.', ja: '存在しない効果です。', 'zh-Hans': '没有这种效果。', vi: 'Không có hiệu ứng này.' },
  '움직임 흐림': { en: 'Motion blur', ja: 'モーションぼかし', 'zh-Hans': '动感模糊', vi: 'Mờ chuyển động' },
  '거리': { en: 'Distance', ja: '距離', 'zh-Hans': '距离', vi: 'Khoảng cách' },
  '각도': { en: 'Angle', ja: '角度', 'zh-Hans': '角度', vi: 'Góc' },
  '방사 흐림': { en: 'Radial blur', ja: '回転ぼかし', 'zh-Hans': '旋转模糊', vi: 'Mờ xoay tròn' },
  '확대 흐림': { en: 'Zoom blur', ja: 'ズームぼかし', 'zh-Hans': '缩放模糊', vi: 'Mờ phóng to' },
  '잡티 넣기': { en: 'Add noise', ja: 'ノイズを追加', 'zh-Hans': '添加杂色', vi: 'Thêm nhiễu' },
  '덮는 넓이': { en: 'Coverage', ja: '適用範囲', 'zh-Hans': '覆盖范围', vi: 'Độ phủ' },
  '테두리 두르기': { en: 'Outline', ja: '縁取り', 'zh-Hans': '描边', vi: 'Viền quanh' },
  '두께': { en: 'Thickness', ja: '太さ', 'zh-Hans': '粗细', vi: 'Độ dày' },
  '번짐': { en: 'Softness', ja: 'ぼかし', 'zh-Hans': '柔化', vi: 'Độ nhòe' },
  '배경이 비치는 레이어의 모양을 따라 주 색으로 두릅니다. 배경 지우기를 먼저 하세요.': {
    en: 'Draws an outline in the primary color around the shape of a layer with a transparent background. Use “Remove background” first.',
    ja: '背景が透明なレイヤーの形に沿って、メインカラーで縁取ります。先に「背景を消す」を使ってください。',
    'zh-Hans': '沿着背景透明的图层形状，用主色描边。请先使用“去除背景”。',
    vi: 'Viền theo hình của lớp có nền trong suốt bằng màu chính. Hãy dùng “Xóa nền” trước.'
  },
  '칸의 크기': { en: 'Block size', ja: 'マスのサイズ', 'zh-Hans': '方格大小', vi: 'Cỡ ô' },
  '개인정보를 가리는 데에는 쓰지 마세요. 글자를 맞혀 볼 수 있습니다. 아래의 ‘가리기’를 쓰세요.': {
    en: 'Don’t use this to hide personal information. The text can be guessed. Use “Redact” below instead.',
    ja: '個人情報を隠すためには使わないでください。文字は推測されることがあります。下の「隠す」を使ってください。',
    'zh-Hans': '请勿用它来遮盖个人信息。文字有可能被猜出。请使用下方的“遮盖”。',
    vi: 'Đừng dùng để che thông tin cá nhân. Chữ vẫn có thể bị đoán ra. Hãy dùng “Che” ở bên dưới.'
  },
  '가장자리 찾기': { en: 'Find edges', ja: '輪郭検出', 'zh-Hans': '查找边缘', vi: 'Tìm cạnh' },
  '양각': { en: 'Emboss', ja: 'エンボス', 'zh-Hans': '浮雕', vi: 'Chạm nổi' },
  '진하기': { en: 'Intensity', ja: '濃さ', 'zh-Hans': '浓度', vi: 'Độ đậm' },
  '배경이 비치는 레이어에서 보입니다. 배경 지우기를 먼저 하세요.': {
    en: 'Visible on layers with a transparent background. Use “Remove background” first.',
    ja: '背景が透明なレイヤーで表示されます。先に「背景を消す」を使ってください。',
    'zh-Hans': '在背景透明的图层上才能看到。请先使用“去除背景”。',
    vi: 'Chỉ thấy trên lớp có nền trong suốt. Hãy dùng “Xóa nền” trước.'
  },
  '연필 스케치': { en: 'Pencil sketch', ja: '鉛筆スケッチ', 'zh-Hans': '铅笔素描', vi: 'Phác họa bút chì' },
  '연필 굵기': { en: 'Pencil thickness', ja: '鉛筆の太さ', 'zh-Hans': '铅笔粗细', vi: 'Độ dày bút chì' },
  '포스터화': { en: 'Posterize', ja: 'ポスタリゼーション', 'zh-Hans': '色调分离', vi: 'Áp phích hóa' },
  '색 단계': { en: 'Color levels', ja: '色の段階', 'zh-Hans': '颜色级数', vi: 'Số mức màu' },
  '문서 또렷하게': { en: 'Clear up document', ja: '文書をくっきり', 'zh-Hans': '文档清晰化', vi: 'Làm rõ tài liệu' },
  '종이 희게': { en: 'Whiten paper', ja: '紙を白く', 'zh-Hans': '纸张变白', vi: 'Làm trắng giấy' },
  '밝은 곳': { en: 'Bright area', ja: '明るい範囲', 'zh-Hans': '明亮范围', vi: 'Vùng sáng' },
  '저장한 그림에는 가린 내용이 남지 않습니다': { en: 'Redacted content isn’t kept in the saved image', ja: '保存した画像に、隠した内容は残りません', 'zh-Hans': '保存的图片中不会留下被遮盖的内容', vi: 'Ảnh đã lưu không giữ lại nội dung bị che' },
  '글자는 맞혀 볼 수 있습니다. 개인정보는 단색으로 가리세요': {
    en: 'Text can sometimes be guessed. Use Solid color for personal information',
    ja: '文字は推測されることがあります。個人情報は「単色」で隠してください',
    'zh-Hans': '文字有可能被猜出。个人信息请用“纯色”遮盖',
    vi: 'Chữ vẫn có thể bị đoán ra. Hãy dùng “Một màu” để che thông tin cá nhân'
  },
  '가릴 곳을 끌어서 덮으세요': { en: 'Drag over the area to redact', ja: '隠す場所をドラッグして覆ってください', 'zh-Hans': '拖动以覆盖要遮盖的区域', vi: 'Kéo để phủ lên vùng cần che' },
  '고른 곳 덮기': { en: 'Cover selection', ja: '選択範囲を覆う', 'zh-Hans': '覆盖选区', vi: 'Phủ vùng chọn' },
  '지울 곳 1% 아래': { en: 'Area to remove: under 1%', ja: '消す範囲 1%未満', 'zh-Hans': '要去除的部分：不到 1%', vi: 'Phần sẽ xóa: dưới 1%' },
  '지울 곳 {n}%': { en: 'Area to remove: {n}%', ja: '消す範囲 {n}%', 'zh-Hans': '要去除的部分：{n}%', vi: 'Phần sẽ xóa: {n}%' },
  '점선 안을 지웁니다': { en: 'Everything inside the dotted line is removed', ja: '点線の内側を消します', 'zh-Hans': '将去除虚线内的部分', vi: 'Xóa phần bên trong đường nét đứt' },
  '누르면 더하고, Alt와 누르면 뺍니다': { en: 'Click to add, Alt+click to subtract', ja: 'クリックで追加し、Altを押しながらクリックすると除きます', 'zh-Hans': '点按添加，按住 Alt 点按减去', vi: 'Nhấn để thêm, giữ Alt và nhấn để trừ bớt' },
  '허용 오차': { en: 'Tolerance', ja: '許容値', 'zh-Hans': '容差', vi: 'Dung sai' },
  '물건만 남기고 뒤를 비칩니다': { en: 'Keep the subject and make the rest transparent', ja: '被写体だけを残して背景を透明に', 'zh-Hans': '只保留主体，背景变透明', vi: 'Chỉ giữ lại vật thể, phần còn lại trong suốt' },
  '비스듬한 문서를 반듯하게': { en: 'Straighten a document shot at an angle', ja: '斜めに写った文書をまっすぐに', 'zh-Hans': '把倾斜的文档变得端正', vi: 'Chỉnh thẳng tài liệu bị chụp xiên' },
  '여러 장을 한 장으로': { en: 'Several images into one', ja: '複数の画像を1枚に', 'zh-Hans': '将多张图片合为一张', vi: 'Nhiều ảnh thành một ảnh' },
  '이름과 번호를 되돌릴 수 없게': { en: 'Hide names and numbers for good', ja: '名前や番号を元に戻せないように', 'zh-Hans': '让姓名和号码无法还原', vi: 'Che tên và số để không thể khôi phục' },
  '붙이기': { en: 'Join', ja: 'つなぐ', 'zh-Hans': '拼接', vi: 'Ghép' },
  '잇는 쪽': { en: 'Direction', ja: 'つなぐ方向', 'zh-Hans': '拼接方向', vi: 'Hướng ghép' },
  '옆으로': { en: 'Across', ja: '横へ', 'zh-Hans': '横向', vi: 'Sang ngang' },
  '아래로@@붙이는 쪽': { en: 'Down', ja: '下へ', 'zh-Hans': '向下', vi: 'Xuống dưới' },
  '붙일 차례': { en: 'Joining order', ja: 'つなぐ順番', 'zh-Hans': '拼接顺序', vi: 'Thứ tự ghép' },
  '{name} 앞으로': { en: 'Move {name} up', ja: '{name}を前へ', 'zh-Hans': '将 {name} 前移', vi: 'Đưa {name} lên trước' },
  '{name} 뒤로': { en: 'Move {name} down', ja: '{name}を後ろへ', 'zh-Hans': '将 {name} 后移', vi: 'Đưa {name} ra sau' },
  '{name} 빼기': { en: 'Remove {name}', ja: '{name}を外す', 'zh-Hans': '移除 {name}', vi: 'Gỡ bỏ {name}' },
  '그림 더하기': { en: 'Add image', ja: '画像を追加', 'zh-Hans': '添加图片', vi: 'Thêm ảnh' },
  '파일에서 고르기…': { en: 'Choose from files…', ja: 'ファイルから選択…', 'zh-Hans': '从文件中选择…', vi: 'Chọn từ tệp…' },
  '간격': { en: 'Gap', ja: '間隔', 'zh-Hans': '间距', vi: 'Khoảng cách' },
  '너비를 지금 그림에 맞추기': { en: 'Match the width of the current image', ja: '幅を今の画像に合わせる', 'zh-Hans': '宽度与当前图片一致', vi: 'Chỉnh chiều rộng theo ảnh hiện tại' },
  '높이를 지금 그림에 맞추기': { en: 'Match the height of the current image', ja: '高さを今の画像に合わせる', 'zh-Hans': '高度与当前图片一致', vi: 'Chỉnh chiều cao theo ảnh hiện tại' },
  '크기 맞추기': { en: 'Match size', ja: 'サイズを合わせる', 'zh-Hans': '统一大小', vi: 'Khớp kích thước' },
  '붙일 그림을 더하세요.': { en: 'Add images to join.', ja: 'つなぐ画像を追加してください。', 'zh-Hans': '请添加要拼接的图片。', vi: 'Hãy thêm ảnh cần ghép.' },
  '사이와 남는 곳은 보조 색으로 채웁니다.': {
    en: 'Gaps and leftover areas are filled with the secondary color.',
    ja: '間隔と余った部分はサブカラーで塗りつぶします。',
    'zh-Hans': '间距和空余部分用辅助色填充。',
    vi: 'Khoảng cách và phần thừa được tô bằng màu phụ.'
  },
  '바로잡기': { en: 'Fix', ja: '補正', 'zh-Hans': '校正', vi: 'Chỉnh' },
  '네 점을 종이의 모서리에 맞추세요': { en: 'Match the four points to the corners of the paper', ja: '4つの点を紙の角に合わせてください', 'zh-Hans': '将四个点对准纸张的四角', vi: 'Đặt bốn điểm khớp với các góc của tờ giấy' },
  '점을 끌면 돋보기가 보입니다': { en: 'A magnifier appears while you drag a point', ja: '点をドラッグすると拡大鏡が表示されます', 'zh-Hans': '拖动点时会显示放大镜', vi: 'Khi kéo điểm sẽ hiện kính lúp' },
  '원근을 바로잡았습니다. 한쪽이 어두우면 종이를 희게 할 수 있습니다.': {
    en: 'Perspective fixed. If one side is dark, you can whiten the paper.',
    ja: '遠近を補正しました。片側が暗い場合は、紙を白くできます。',
    'zh-Hans': '已校正透视。如果有一侧偏暗，可以让纸张变白。',
    vi: 'Đã chỉnh phối cảnh. Nếu một bên bị tối, bạn có thể làm trắng giấy.'
  },
  '{name} 점': { en: '{name} point', ja: '{name}の点', 'zh-Hans': '{name}的点', vi: 'Điểm: {name}' },
  '끌거나 화살표 키로 옮깁니다': { en: 'Drag or use the arrow keys to move it', ja: 'ドラッグまたは矢印キーで動かします', 'zh-Hans': '拖动或用方向键移动', vi: 'Kéo hoặc dùng phím mũi tên để di chuyển' },
  '남길 곳 {w} × {h}': { en: 'Area to keep {w} × {h}', ja: '残す範囲 {w} × {h}', 'zh-Hans': '保留区域 {w} × {h}', vi: 'Vùng giữ lại {w} × {h}' },
  '밝은 곳만 남깁니다': { en: 'Only the bright area is kept', ja: '明るい部分だけを残します', 'zh-Hans': '只保留明亮的部分', vi: 'Chỉ giữ lại vùng sáng' },
  '네모를 끌어 맞추고 Enter를 누르세요': { en: 'Drag the box to fit, then press Enter', ja: '枠をドラッグして合わせ、Enterを押してください', 'zh-Hans': '拖动方框进行调整，然后按 Enter', vi: 'Kéo khung cho vừa rồi nhấn Enter' },
  '남길 곳을 끌어서 잡고 Enter를 누릅니다.': {
    en: 'Drag over the area to keep, then press Enter.',
    ja: '残す場所をドラッグして囲み、Enterを押します。',
    'zh-Hans': '拖动选出要保留的区域，然后按 Enter。',
    vi: 'Kéo để chọn vùng cần giữ lại rồi nhấn Enter.'
  },
  '이제 그릴 곳을 끌면 고른 자리의 그림이 옮겨집니다.': {
    en: 'Now drag where you want to paint. The image from the spot you chose is copied there.',
    ja: '描きたい場所をドラッグすると、選んだ場所の画像が写されます。',
    'zh-Hans': '现在拖动要绘制的位置，所选位置的图像就会复制过来。',
    vi: 'Bây giờ hãy kéo ở chỗ cần vẽ, hình từ chỗ đã chọn sẽ được sao chép sang.'
  },
  'Ctrl을 누르고 가져올 곳을 먼저 누르세요.': {
    en: 'First, hold Ctrl and click the spot to copy from.',
    ja: '先に、Ctrlを押しながらコピー元の場所をクリックしてください。',
    'zh-Hans': '请先按住 Ctrl 点按要取样的位置。',
    vi: 'Trước tiên, hãy giữ Ctrl và nhấn vào chỗ cần lấy mẫu.'
  },
  '왼쪽 단추는 주 색, 오른쪽 단추는 보조 색입니다. [ 와 ]로 굵기를 바꿉니다.': {
    en: 'The left button uses the primary color and the right button the secondary color. Press [ and ] to change the thickness.',
    ja: '左ボタンはメインカラー、右ボタンはサブカラーです。[ と ] で太さを変えます。',
    'zh-Hans': '左键为主色，右键为辅助色。按 [ 和 ] 可更改粗细。',
    vi: 'Nút trái dùng màu chính, nút phải dùng màu phụ. Nhấn [ và ] để đổi độ dày.'
  },
  '가장자리가 또렷한 점으로 그립니다. 굵기를 1로 하면 점 하나씩 고칠 수 있습니다.': {
    en: 'Draws crisp, hard-edged pixels. Set the thickness to 1 to edit one pixel at a time.',
    ja: '輪郭のくっきりした点で描きます。太さを1にすると、1ピクセルずつ編集できます。',
    'zh-Hans': '用边缘清晰的点绘制。将粗细设为 1，可以逐个像素修改。',
    vi: 'Vẽ bằng nét có mép sắc rõ. Đặt độ dày bằng 1 để sửa từng điểm ảnh.'
  },
  '고른 레이어를 지워 비치게 합니다.': { en: 'Erases on the selected layer, leaving it transparent.', ja: '選択したレイヤーを消して透明にします。', 'zh-Hans': '在所选图层上擦除，使其变透明。', vi: 'Tẩy lớp đã chọn để vùng đó trở nên trong suốt.' },
  'Ctrl을 누르고 가져올 곳을 먼저 누릅니다. 그다음 끌면 그 자리의 그림이 옮겨집니다.': {
    en: 'First, hold Ctrl and click the spot to copy from. Then drag to copy the image from that spot.',
    ja: '先に、Ctrlを押しながらコピー元の場所をクリックします。次にドラッグすると、その場所の画像が写されます。',
    'zh-Hans': '先按住 Ctrl 点按要取样的位置，然后拖动，该位置的图像就会复制过来。',
    vi: 'Trước tiên, giữ Ctrl và nhấn vào chỗ cần lấy mẫu. Sau đó kéo để sao chép hình từ chỗ đó sang.'
  },
  '칠하기': { en: 'Paint', ja: '塗る', 'zh-Hans': '上色', vi: 'Tô' },
  '누른 곳의 색을 가져옵니다. 오른쪽 단추는 보조 색으로 가져옵니다.': {
    en: 'Picks the color where you click. The right button picks it as the secondary color.',
    ja: 'クリックした場所の色を取ります。右ボタンではサブカラーとして取ります。',
    'zh-Hans': '吸取点按位置的颜色。用右键则取为辅助色。',
    vi: 'Lấy màu ở chỗ bạn nhấn. Nút phải lấy làm màu phụ.'
  },
  '끌어서 보는 곳을 옮깁니다. 다른 도구를 쓰는 중에는 Space를 누르고 끕니다.': {
    en: 'Drag to move the view. While using another tool, hold Space and drag.',
    ja: 'ドラッグして表示する場所を動かします。ほかのツールを使っているときは、Spaceを押しながらドラッグします。',
    'zh-Hans': '拖动可移动视图。使用其他工具时，按住 Space 拖动。',
    vi: 'Kéo để di chuyển vùng xem. Khi đang dùng công cụ khác, giữ Space và kéo.'
  },
  '테두리 바꾸기': { en: 'Change the outline', ja: '選択枠を変更', 'zh-Hans': '更改选框', vi: 'Đổi đường viền' },
  '돌리기': { en: 'Rotate', ja: '回転', 'zh-Hans': '旋转', vi: 'Xoay' },
  '끌면 옮기고, 네모를 끌면 크기가, 동그라미를 끌면 각도가 바뀝니다. 화살표 키로도 옮깁니다.': {
    en: 'Drag to move, drag a square to resize, or drag a circle to rotate. The arrow keys also move it.',
    ja: 'ドラッグで移動、四角いハンドルでサイズ変更、丸いハンドルで回転します。矢印キーでも移動できます。',
    'zh-Hans': '拖动可移动，拖动方形控点可调整大小，拖动圆形控点可旋转。也可以用方向键移动。',
    vi: 'Kéo để di chuyển, kéo ô vuông để đổi kích thước, kéo chấm tròn để xoay. Cũng có thể di chuyển bằng phím mũi tên.'
  },
  '그림은 두고 고른 테두리만 옮기거나 크기를 바꿉니다.': {
    en: 'Moves or resizes only the selection outline. The image stays as it is.',
    ja: '画像はそのままにして、選択枠だけを移動したりサイズを変えたりします。',
    'zh-Hans': '图片保持不变，仅移动选框或调整其大小。',
    vi: 'Chỉ di chuyển hoặc đổi kích thước đường viền vùng chọn, ảnh vẫn giữ nguyên.'
  },
  '도형 넣기': { en: 'Insert shape', ja: '図形を挿入', 'zh-Hans': '插入形状', vi: 'Chèn hình' },
  '글 넣기': { en: 'Insert text', ja: '文字を挿入', 'zh-Hans': '插入文字', vi: 'Chèn chữ' },
  '글을 쓸 자리를 누릅니다. 쓴 글을 누르면 다시 고칩니다. 다 쓰면 Esc를 누릅니다.': {
    en: 'Click where you want to write. Click existing text to edit it. Press Esc when you’re done.',
    ja: '文字を書く場所をクリックします。書いた文字をクリックすると、もう一度編集できます。書き終わったらEscを押します。',
    'zh-Hans': '点按要输入文字的位置。点按已有文字可重新修改。完成后按 Esc。',
    vi: 'Nhấn vào chỗ cần viết chữ. Nhấn vào chữ đã viết để sửa lại. Viết xong thì nhấn Esc.'
  },
  '끌어서 그립니다. Shift를 누르면 비율이나 각도를 맞춥니다. 그린 뒤에도 레이어를 골라 고칠 수 있습니다.': {
    en: 'Drag to draw. Hold Shift to keep the proportions or snap the angle. You can still edit it later by choosing its layer.',
    ja: 'ドラッグして描きます。Shiftを押すと比率や角度がそろいます。描いたあとも、レイヤーを選んで編集できます。',
    'zh-Hans': '拖动绘制。按住 Shift 可固定比例或角度。绘制后仍可选择图层进行修改。',
    vi: 'Kéo để vẽ. Giữ Shift để giữ đúng tỷ lệ hoặc góc. Vẽ xong vẫn có thể chọn lớp để sửa.'
  },
  '단단하기': { en: 'Hardness', ja: '硬さ', 'zh-Hans': '硬度', vi: 'Độ cứng' },
  '손떨림 줄이기': { en: 'Stabilizer', ja: '手ブレ補正', 'zh-Hans': '手抖修正', vi: 'Chống rung tay' },
  '고르는 곳': { en: 'Area', ja: '対象の範囲', 'zh-Hans': '作用范围', vi: 'Phạm vi' },
  '이어진 곳': { en: 'Connected area', ja: 'つながった部分', 'zh-Hans': '相连区域', vi: 'Vùng liền nhau' },
  '그림 전체': { en: 'Whole image', ja: '画像全体', 'zh-Hans': '整张图片', vi: 'Toàn bộ ảnh' },
  '고르는 방법': { en: 'Selection mode', ja: '選択方法', 'zh-Hans': '选择方式', vi: 'Cách chọn' },
  '새로': { en: 'New', ja: '新規', 'zh-Hans': '新建', vi: 'Mới' },
  '빼기@@고르기': { en: 'Subtract', ja: '除く', 'zh-Hans': '减去', vi: 'Trừ bớt' },
  '겹친 곳': { en: 'Intersect', ja: '重なった部分', 'zh-Hans': '相交', vi: 'Phần giao nhau' },
  '모양': { en: 'Shape', ja: '形', 'zh-Hans': '形状', vi: 'Hình dạng' },
  '작게': { en: 'Small', ja: '小さく', 'zh-Hans': '小', vi: 'Nhỏ' },
  '곧게': { en: 'Linear', ja: '直線', 'zh-Hans': '线性', vi: 'Thẳng' },
  '둥글게': { en: 'Radial', ja: '円形', 'zh-Hans': '径向', vi: 'Tròn' },
  '끝의 색': { en: 'End color', ja: '終わりの色', 'zh-Hans': '结束颜色', vi: 'Màu cuối' },
  '보조 색으로': { en: 'Secondary color', ja: 'サブカラー', 'zh-Hans': '辅助色', vi: 'Màu phụ' },
  '비치게': { en: 'Transparent', ja: '透明', 'zh-Hans': '透明', vi: 'Trong suốt' },
  '누른 곳과 비슷한 색을 주 색으로 바꿉니다. 오른쪽 단추는 보조 색입니다.': {
    en: 'Changes similar colors where you click to the primary color. The right button uses the secondary color.',
    ja: 'クリックした場所と似た色をメインカラーに変えます。右ボタンではサブカラーになります。',
    'zh-Hans': '将与点按位置相近的颜色换成主色。用右键则为辅助色。',
    vi: 'Đổi các màu giống với chỗ bạn nhấn thành màu chính. Nút phải dùng màu phụ.'
  },
  '끈 방향으로 주 색에서 보조 색으로 바뀝니다. Shift를 누르면 45도씩 맞춥니다.': {
    en: 'Blends from the primary color to the secondary color in the direction you drag. Hold Shift to snap to 45° steps.',
    ja: 'ドラッグした方向に、メインカラーからサブカラーへ変わります。Shiftを押すと45度ずつにそろいます。',
    'zh-Hans': '沿拖动方向从主色渐变到辅助色。按住 Shift 可每 45 度对齐。',
    vi: 'Chuyển từ màu chính sang màu phụ theo hướng kéo. Giữ Shift để khớp theo từng nấc 45 độ.'
  },
  '올가미로 고르기': { en: 'Lasso select', ja: '投げ縄で選択', 'zh-Hans': '套索选择', vi: 'Chọn bằng lasso' },
  '누를 때마다 꼭짓점이 늘어납니다. 처음 점을 누르거나 Enter를 누르면 끝납니다.': {
    en: 'Each click adds a corner. Click the first point or press Enter to finish.',
    ja: 'クリックするたびに頂点が増えます。最初の点をクリックするかEnterを押すと終わります。',
    'zh-Hans': '每次点按都会添加一个顶点。点按起点或按 Enter 结束。',
    vi: 'Mỗi lần nhấn sẽ thêm một đỉnh. Nhấn vào điểm đầu tiên hoặc nhấn Enter để kết thúc.'
  },
  '끌어서 고릅니다. Shift를 누르면 정사각형입니다. Ctrl을 누르면 더하고, Alt를 누르면 뺍니다.': {
    en: 'Drag to select. Hold Shift for a square, Ctrl to add, or Alt to subtract.',
    ja: 'ドラッグして選択します。Shiftを押すと正方形になります。Ctrlを押すと追加し、Altを押すと除きます。',
    'zh-Hans': '拖动选择。按住 Shift 为正方形，按住 Ctrl 添加，按住 Alt 减去。',
    vi: 'Kéo để chọn. Giữ Shift để chọn hình vuông, giữ Ctrl để thêm, giữ Alt để trừ bớt.'
  },
  '끌어서 고릅니다. Shift를 누르면 동그라미입니다. Ctrl을 누르면 더하고, Alt를 누르면 뺍니다.': {
    en: 'Drag to select. Hold Shift for a circle, Ctrl to add, or Alt to subtract.',
    ja: 'ドラッグして選択します。Shiftを押すと円になります。Ctrlを押すと追加し、Altを押すと除きます。',
    'zh-Hans': '拖动选择。按住 Shift 为圆形，按住 Ctrl 添加，按住 Alt 减去。',
    vi: 'Kéo để chọn. Giữ Shift để chọn hình tròn, giữ Ctrl để thêm, giữ Alt để trừ bớt.'
  },
  '따라 그린 안쪽을 고릅니다. Ctrl을 누르면 더하고, Alt를 누르면 뺍니다.': {
    en: 'Selects the area inside the line you draw. Hold Ctrl to add, or Alt to subtract.',
    ja: '描いた線の内側を選択します。Ctrlを押すと追加し、Altを押すと除きます。',
    'zh-Hans': '选择所画线条内的区域。按住 Ctrl 添加，按住 Alt 减去。',
    vi: 'Chọn phần bên trong đường bạn vẽ. Giữ Ctrl để thêm, giữ Alt để trừ bớt.'
  },
  '꼭짓점을 차례로 누릅니다. Ctrl을 누르면 더하고, Alt를 누르면 뺍니다.': {
    en: 'Click each corner in turn. Hold Ctrl to add, or Alt to subtract.',
    ja: '頂点を順にクリックします。Ctrlを押すと追加し、Altを押すと除きます。',
    'zh-Hans': '依次点按各个顶点。按住 Ctrl 添加，按住 Alt 减去。',
    vi: 'Nhấn lần lượt vào từng đỉnh. Giữ Ctrl để thêm, giữ Alt để trừ bớt.'
  },
  '누른 곳과 비슷한 색을 고릅니다. 고른 뒤에 허용 오차를 바꾸면 다시 고릅니다. Ctrl을 누르면 더하고, Alt를 누르면 뺍니다.': {
    en: 'Selects colors similar to where you click. If you change the tolerance afterward, the selection updates. Hold Ctrl to add, or Alt to subtract.',
    ja: 'クリックした場所と似た色を選択します。選択したあとに許容値を変えると、選択し直します。Ctrlを押すと追加し、Altを押すと除きます。',
    'zh-Hans': '选择与点按位置相近的颜色。选择后更改容差会重新选择。按住 Ctrl 添加，按住 Alt 减去。',
    vi: 'Chọn các màu giống với chỗ bạn nhấn. Nếu đổi dung sai sau khi chọn, vùng chọn sẽ được cập nhật. Giữ Ctrl để thêm, giữ Alt để trừ bớt.'
  }
} as const satisfies TextTable
