import type { TextTable } from '.'

export default {
  '그림 열기': { en: 'Open image', ja: '画像を開く', 'zh-Hans': '打开图片', vi: 'Mở ảnh' },
  '저장하지 않음': { en: 'Not saved', ja: '未保存', 'zh-Hans': '未保存', vi: 'Chưa lưu' },
  '그림을 받지 못했습니다. 다시 저장해 주세요.': { en: 'The image didn’t arrive. Save it again.', ja: '画像を受け取れませんでした。もう一度保存してください。', 'zh-Hans': '未收到图片。请重新保存。', vi: 'Không nhận được ảnh. Hãy lưu lại.' },
  '그림이 있던 기록이 휴지통에 있습니다. 파일로 내보내거나 기록을 되살린 뒤 다시 저장하세요.': {
    en: 'The note that had this image is in Trash. Export the image as a file, or restore the note and save again.',
    ja: 'この画像があったノートはゴミ箱にあります。ファイルにエクスポートするか、ノートを復元してからもう一度保存してください。',
    'zh-Hans': '图片所在的笔记在回收站中。请将图片导出为文件，或恢复笔记后重新保存。',
    vi: 'Ghi chú chứa ảnh này đang ở trong Thùng rác. Hãy xuất ảnh thành tệp, hoặc khôi phục ghi chú rồi lưu lại.'
  },
  '편집을 막아 둔 기록입니다. 기록의 잠금을 풀거나 그림을 파일로 내보내세요.': {
    en: 'This note is locked for editing. Unlock the note, or export the image as a file.',
    ja: '編集をロックしたノートです。ノートのロックを解除するか、画像をファイルにエクスポートしてください。',
    'zh-Hans': '这条笔记已锁定，不能编辑。请解锁笔记，或将图片导出为文件。',
    vi: 'Ghi chú này đang bị khóa chỉnh sửa. Hãy mở khóa ghi chú hoặc xuất ảnh thành tệp.'
  },
  '그사이 기록의 그림이 바뀌어 덮어쓰지 않았습니다. 고친 것은 그대로입니다. 다른 곳에 넣거나 파일로 내보내세요.': {
    en: 'The image in the note changed in the meantime, so it wasn’t overwritten. Your edits are still here. Insert the image somewhere else or export it as a file.',
    ja: 'その間にノートの画像が変わったため、上書きしませんでした。編集した内容はそのまま残っています。別の場所に挿入するか、ファイルにエクスポートしてください。',
    'zh-Hans': '笔记中的图片在此期间发生了变化，因此没有覆盖。所做的修改仍然保留。请插入到其他位置，或导出为文件。',
    vi: 'Ảnh trong ghi chú đã thay đổi trong lúc đó nên không bị ghi đè. Những gì đã sửa vẫn còn nguyên. Hãy chèn vào chỗ khác hoặc xuất thành tệp.'
  },
  '본문에 그 그림이 없어 첨부에만 넣었습니다.': {
    en: 'The body no longer has that image, so it was added only to the attachments.',
    ja: '本文にその画像がないため、添付ファイルにだけ追加しました。',
    'zh-Hans': '正文中没有那张图片，因此只添加到了附件。',
    vi: 'Nội dung không còn ảnh đó nên ảnh chỉ được thêm vào tệp đính kèm.'
  },
  '자를 자리를 알 수 없습니다. 먼저 저장하고 다시 여세요.': {
    en: 'The crop area isn’t valid. Save first, then open the image again.',
    ja: '切り抜く場所が分かりません。先に保存してから開き直してください。',
    'zh-Hans': '无法确定裁剪位置。请先保存，再重新打开。',
    vi: 'Không xác định được vùng cắt xén. Hãy lưu trước rồi mở lại.'
  },
  '그림 편집이 갑자기 꺼져 다시 열었습니다.': {
    en: 'The image editor closed unexpectedly and was reopened.',
    ja: '画像編集が突然終了したため、開き直しました。',
    'zh-Hans': '图片编辑意外关闭，已重新打开。',
    vi: 'Phần Sửa ảnh bị đóng đột ngột nên đã được mở lại.'
  },
  '그림_{stamp}': { en: 'image_{stamp}', ja: '画像_{stamp}', 'zh-Hans': '图片_{stamp}', vi: 'ảnh_{stamp}' },
  '‘{name}’을 여는 동안 그림 편집이 두 번 꺼져 열지 않았습니다.': {
    en: '“{name}” wasn’t opened because the image editor closed twice while opening it.',
    ja: '「{name}」を開く途中で画像編集が2回終了したため、開きませんでした。',
    'zh-Hans': '打开“{name}”时图片编辑两次意外关闭，因此没有打开该文件。',
    vi: 'Không mở “{name}” vì phần Sửa ảnh đã bị đóng hai lần khi đang mở tệp này.'
  },
  '그림 편집을 열지 못했습니다. 넘겨받은 그림 {only}장은 앱을 끄기 전까지 남아 있습니다. 그림 편집을 다시 켜 보세요.': {
    en: 'Couldn’t open the image editor. {only, plural, one {# image} other {# images}} sent to it will be kept until you quit the app. Try opening the image editor again.',
    ja: '画像編集を開けませんでした。受け取った画像{only}枚は、アプリを終了するまで残っています。画像編集をもう一度開いてみてください。',
    'zh-Hans': '无法打开图片编辑。已接收的 {only} 张图片会保留到退出应用为止。请重新打开图片编辑。',
    vi: 'Không mở được phần Sửa ảnh. {only} ảnh đã chuyển sang vẫn được giữ cho đến khi thoát ứng dụng. Hãy thử mở lại phần Sửa ảnh.'
  },
  '‘{name}’은 움직이는 그림이라 첫 장만 열었습니다. 원래 파일은 바꾸지 않습니다.': {
    en: '“{name}” is an animated image, so only the first frame was opened. The original file won’t be changed.',
    ja: '「{name}」は動く画像のため、最初の1枚だけを開きました。元のファイルは変更しません。',
    'zh-Hans': '“{name}”是动态图片，因此只打开了第一帧。原文件不会改变。',
    vi: '“{name}” là ảnh động nên chỉ mở khung hình đầu tiên. Tệp gốc không bị thay đổi.'
  },
  '주석이 너무 커서 넘기지 못했습니다. 먼저 저장하세요.': {
    en: 'The annotations are too large to send. Save first.',
    ja: '注釈が大きすぎて渡せませんでした。先に保存してください。',
    'zh-Hans': '批注太大，无法传送。请先保存。',
    vi: 'Chú thích quá lớn nên không chuyển được. Hãy lưu trước.'
  },
  '그림 편집이 넘겨받은 그림 {only}장을 아직 열지 못했습니다.': {
    en: 'The image editor hasn’t opened {only, plural, one {# image} other {# images}} sent to it yet.',
    ja: '画像編集は、受け取った画像{only}枚をまだ開いていません。',
    'zh-Hans': '图片编辑还没有打开已接收的 {only} 张图片。',
    vi: 'Phần Sửa ảnh chưa mở được {only} ảnh đã chuyển sang.'
  },
  '그림을 만들지 못했습니다. 다시 저장해 주세요.': { en: 'Couldn’t create the image. Save it again.', ja: '画像を作成できませんでした。もう一度保存してください。', 'zh-Hans': '无法创建图片。请重新保存。', vi: 'Không tạo được ảnh. Hãy lưu lại.' },
  '넣을 자리를 찾지 못했습니다. 다른 곳에 붙이세요.': {
    en: 'The place to insert it wasn’t found. Attach it somewhere else.',
    ja: '挿入する場所が見つかりません。別の場所に添付してください。',
    'zh-Hans': '找不到插入位置。请附加到其他位置。',
    vi: 'Không tìm thấy chỗ để chèn. Hãy đính kèm vào chỗ khác.'
  },
  '편집 중인 기록을 저장하지 못해 그림을 넣지 않았습니다. {error}': {
    en: 'The note being edited couldn’t be saved, so the image wasn’t inserted. {error}',
    ja: '編集中のノートを保存できなかったため、画像を挿入しませんでした。{error}',
    'zh-Hans': '无法保存正在编辑的笔记，因此没有插入图片。{error}',
    vi: 'Không lưu được ghi chú đang chỉnh sửa nên ảnh chưa được chèn. {error}'
  },
  '파일이 너무 큽니다.': { en: 'The file is too large.', ja: 'ファイルが大きすぎます。', 'zh-Hans': '文件太大。', vi: 'Tệp quá lớn.' },
  '어느 파일인지 알 수 없습니다. 다른 이름으로 저장하세요.': {
    en: 'The file to save to is unknown. Save under a different name.',
    ja: 'どのファイルか分かりません。別の名前で保存してください。',
    'zh-Hans': '无法确定是哪个文件。请另存为其他名称。',
    vi: 'Không xác định được tệp nào. Hãy lưu bằng tên khác.'
  },
  '‘{name}’의 형식으로는 저장할 수 없습니다. 다른 이름으로 저장하세요.': {
    en: 'Images can’t be saved in the format of “{name}”. Save under a different name.',
    ja: '「{name}」の形式では保存できません。別の名前で保存してください。',
    'zh-Hans': '无法以“{name}”的格式保存。请另存为其他名称。',
    vi: 'Không lưu được theo định dạng của “{name}”. Hãy lưu bằng tên khác.'
  },
  '‘{name}’에 저장하지 못했습니다. 그 파일은 그대로 있습니다. {why}': {
    en: 'Couldn’t save to “{name}”. The file is unchanged. {why}',
    ja: '「{name}」に保存できませんでした。ファイルは元のままです。{why}',
    'zh-Hans': '无法保存到“{name}”。该文件没有改变。{why}',
    vi: 'Không lưu được vào “{name}”. Tệp đó vẫn giữ nguyên. {why}'
  },
  '그사이 다른 프로그램이 파일을 바꿨습니다. 고친 것은 그대로이니 다른 이름으로 저장하세요.': {
    en: 'Another program changed the file in the meantime. Your edits are still here, so save under a different name.',
    ja: 'その間に別のプログラムがファイルを変更しました。編集した内容は残っているので、別の名前で保存してください。',
    'zh-Hans': '其他程序在此期间更改了该文件。所做的修改仍然保留，请另存为其他名称。',
    vi: 'Một chương trình khác đã thay đổi tệp trong lúc đó. Những gì đã sửa vẫn còn, hãy lưu bằng tên khác.'
  },
  '지금 그림은 그대로 두고 옆에 엽니다': { en: 'Opens next to the current image, which stays as it is', ja: '今の画像はそのままにして、隣に開きます', 'zh-Hans': '保留当前图片，在旁边打开', vi: 'Mở bên cạnh, ảnh hiện tại vẫn giữ nguyên' },
  '색, 레이어, 되돌리기 목록': { en: 'Colors, layers, undo list', ja: '色、レイヤー、履歴', 'zh-Hans': '颜色、图层、撤销列表', vi: 'Màu, lớp, danh sách hoàn tác' },
  '‘{name}’은 열 수 없습니다. PNG, JPEG, WebP, BMP 그림만 엽니다.': {
    en: '“{name}” can’t be opened. Only PNG, JPEG, WebP and BMP images are supported.',
    ja: '「{name}」は開けません。開けるのはPNG、JPEG、WebP、BMPの画像だけです。',
    'zh-Hans': '无法打开“{name}”。只支持 PNG、JPEG、WebP、BMP 图片。',
    vi: 'Không mở được “{name}”. Chỉ mở được ảnh PNG, JPEG, WebP và BMP.'
  },
  '넣을 그림이 더 큽니다': { en: 'The image is larger than the canvas', ja: '挿入する画像のほうが大きいです', 'zh-Hans': '要插入的图片比画布大', vi: 'Ảnh cần chèn lớn hơn khung vẽ' },
  '넣을 그림은 {w} × {h}입니다. 바탕을 그만큼 넓힐까요? 넓히지 않으면 넘치는 곳이 잘립니다.': {
    en: 'The image to insert is {w} × {h}. Enlarge the canvas to fit it? Otherwise, anything outside the canvas is cropped.',
    ja: '挿入する画像は{w} × {h}です。キャンバスをそのサイズまで広げますか? 広げない場合、はみ出した部分は切り取られます。',
    'zh-Hans': '要插入的图片为 {w} × {h}。要将画布扩大到相同大小吗？如果不扩大，超出的部分会被裁掉。',
    vi: 'Ảnh cần chèn có cỡ {w} × {h}. Mở rộng khung vẽ cho vừa ảnh? Nếu không, phần thừa ra ngoài sẽ bị cắt.'
  },
  '넓히기': { en: 'Enlarge', ja: '広げる', 'zh-Hans': '扩大', vi: 'Mở rộng' },
  '클립보드에 그림이 없습니다. 그림을 복사한 뒤 다시 붙여넣으세요.': {
    en: 'There’s no image on the clipboard. Copy an image, then paste again.',
    ja: 'クリップボードに画像がありません。画像をコピーしてから、もう一度貼り付けてください。',
    'zh-Hans': '剪贴板中没有图片。请复制图片后再粘贴。',
    vi: 'Không có ảnh trong bảng nhớ tạm. Hãy sao chép ảnh rồi dán lại.'
  },
  '붙여넣은 그림': { en: 'Pasted image', ja: '貼り付けた画像', 'zh-Hans': '粘贴的图片', vi: 'Ảnh đã dán' },
  '합친 그림을 복사했습니다.': { en: 'Merged image copied.', ja: '結合した画像をコピーしました。', 'zh-Hans': '已复制合并后的图片。', vi: 'Đã sao chép ảnh đã gộp.' },
  '\'{name}\'을 닫을까요?': { en: 'Close “{name}”?', ja: '「{name}」を閉じますか?', 'zh-Hans': '要关闭“{name}”吗？', vi: 'Đóng “{name}”?' },
  '저장하지 않은 것이 사라집니다. 되돌릴 수 없습니다.': {
    en: 'Unsaved changes will be lost. This can’t be undone.',
    ja: '保存していない内容は失われます。元に戻せません。',
    'zh-Hans': '未保存的内容将会丢失，且无法撤销。',
    vi: 'Những gì chưa lưu sẽ mất. Không thể hoàn tác.'
  },
  '버리고 닫기': { en: 'Discard and close', ja: '破棄して閉じる', 'zh-Hans': '放弃并关闭', vi: 'Bỏ và đóng' },
  '저장하지 않은 그림이 {n}장 있습니다': { en: 'You have {n, plural, one {# unsaved image} other {# unsaved images}}', ja: '保存していない画像が{n}枚あります', 'zh-Hans': '有 {n} 张图片尚未保存', vi: 'Có {n} ảnh chưa lưu' },
  '{map}\n닫으면 고친 것이 사라집니다.': {
    en: '{map}\nIf you close now, your edits will be lost.',
    ja: '{map}\n閉じると、編集した内容は失われます。',
    'zh-Hans': '{map}\n关闭后，所做的修改将会丢失。',
    vi: '{map}\nNếu đóng, những gì đã sửa sẽ mất.'
  },
  '그림 편집이 넘겨받은 그림 {unopened}장을 아직 열지 못했습니다.': {
    en: 'The image editor hasn’t opened {unopened, plural, one {# image} other {# images}} sent to it yet.',
    ja: '画像編集は、受け取った画像{unopened}枚をまだ開いていません。',
    'zh-Hans': '图片编辑还没有打开已接收的 {unopened} 张图片。',
    vi: 'Phần Sửa ảnh chưa mở được {unopened} ảnh đã chuyển sang.'
  },
  '그림을 다루는 중에 문제가 생겼습니다. {message}': {
    en: 'Something went wrong while working on the image. {message}',
    ja: '画像の処理中に問題が発生しました。{message}',
    'zh-Hans': '处理图片时出现问题。{message}',
    vi: 'Đã xảy ra sự cố khi xử lý ảnh. {message}'
  },
  '1부터 200까지의 점(px)으로 적습니다.': { en: 'Enter a value from 1 to 200 pixels (px).', ja: '1～200ピクセル (px) の範囲で入力してください。', 'zh-Hans': '请输入 1 到 200 像素 (px)。', vi: 'Nhập từ 1 đến 200 điểm ảnh (px).' },
  '바꾸기@@크기': { en: 'Change', ja: '変更', 'zh-Hans': '更改', vi: 'Đổi' },
  '기록의 그림 바꾸기': { en: 'Replace the image in the note', ja: 'ノートの画像を置き換え', 'zh-Hans': '替换笔记中的图片', vi: 'Thay ảnh trong ghi chú' },
  '기록에 붙이기…': { en: 'Attach to a note…', ja: 'ノートに添付…', 'zh-Hans': '附加到笔记…', vi: 'Đính kèm vào ghi chú…' },
  '고른 곳 넓히기…': { en: 'Expand selection…', ja: '選択範囲を拡張…', 'zh-Hans': '扩展选区…', vi: 'Mở rộng vùng chọn…' },
  '얼마나 넓힐까요?': { en: 'Expand by how much?', ja: 'どのくらい拡張しますか?', 'zh-Hans': '要扩展多少？', vi: 'Mở rộng bao nhiêu?' },
  '고른 곳 좁히기…': { en: 'Contract selection…', ja: '選択範囲を縮小…', 'zh-Hans': '收缩选区…', vi: 'Thu hẹp vùng chọn…' },
  '얼마나 좁힐까요?': { en: 'Contract by how much?', ja: 'どのくらい縮小しますか?', 'zh-Hans': '要收缩多少？', vi: 'Thu hẹp bao nhiêu?' },
  '가장자리 부드럽게…': { en: 'Feather edges…', ja: '境界をぼかす…', 'zh-Hans': '羽化边缘…', vi: 'Làm mềm mép…' },
  '얼마나 부드럽게 할까요?': { en: 'Feather by how much?', ja: 'どのくらいぼかしますか?', 'zh-Hans': '要羽化多少？', vi: 'Làm mềm bao nhiêu?' },
  '파일을 레이어로 넣기…': { en: 'Insert file as layer…', ja: 'ファイルをレイヤーとして挿入…', 'zh-Hans': '将文件插入为图层…', vi: 'Chèn tệp thành lớp…' },
  '글과 도형을 그림으로 바꾸기': { en: 'Convert text and shapes to image', ja: '文字と図形を画像に変換', 'zh-Hans': '将文字与形状转换为图片', vi: 'Chuyển chữ và hình thành ảnh' },
  '이어 하기 파일이 없습니다.': { en: 'There’s no file to continue from.', ja: '続きから編集するためのファイルがありません。', 'zh-Hans': '没有用于继续编辑的文件。', vi: 'Không có tệp dùng để sửa tiếp.' },
  ' 가리지 않은 원래 파일 ‘{name}’은 그대로 있습니다.': {
    en: ' The original file without redactions, “{name}”, is still there.',
    ja: '隠していない元のファイル「{name}」はそのまま残っています。',
    'zh-Hans': '未遮盖的原文件“{name}”仍然保留。',
    vi: ' Tệp gốc chưa che “{name}” vẫn còn nguyên.'
  },
  '‘{name}’으로 저장했습니다.{told}{left}': { en: 'Saved as “{name}”.{told}{left}', ja: '「{name}」として保存しました。{told}{left}', 'zh-Hans': '已保存为“{name}”。{told}{left}', vi: 'Đã lưu thành “{name}”.{told}{left}' },
  '저장한 뒤로 고친 것이 없습니다. ‘{name}’에 있습니다.': {
    en: 'Nothing has changed since the last save. The image is in “{name}”.',
    ja: '保存してから変更はありません。画像は「{name}」にあります。',
    'zh-Hans': '上次保存后没有新的修改。图片在“{name}”中。',
    vi: 'Không có gì thay đổi kể từ lần lưu trước. Ảnh nằm trong “{name}”.'
  },
  '‘{name}’에 저장한 뒤로 고친 것이 없습니다.': {
    en: 'Nothing has changed since you saved to “{name}”.',
    ja: '「{name}」に保存してから変更はありません。',
    'zh-Hans': '保存到“{name}”后没有新的修改。',
    vi: 'Không có gì thay đổi kể từ khi lưu vào “{name}”.'
  },
  '‘{name}’을 바꿀까요?': { en: 'Replace “{name}”?', ja: '「{name}」を置き換えますか?', 'zh-Hans': '要替换“{name}”吗？', vi: 'Thay “{name}”?' },
  '방금 저장한 파일의 내용이 지금 그림으로 바뀝니다. 되돌릴 수 없고, 레이어는 파일에 남지 않습니다.': {
    en: 'The file you just saved will be replaced with the current image. This can’t be undone, and layers aren’t kept in the file.',
    ja: '保存したばかりのファイルの内容が今の画像に変わります。元に戻せません。レイヤーはファイルに残りません。',
    'zh-Hans': '刚刚保存的文件内容将替换为当前图片。此操作无法撤销，文件中也不会保留图层。',
    vi: 'Tệp vừa lưu sẽ được thay bằng ảnh hiện tại. Không thể hoàn tác và tệp không giữ lại các lớp.'
  },
  '원래 파일의 내용이 지금 그림으로 바뀝니다. 되돌릴 수 없고, 레이어는 파일에 남지 않습니다.': {
    en: 'The original file will be replaced with the current image. This can’t be undone, and layers aren’t kept in the file.',
    ja: '元のファイルの内容が今の画像に変わります。元に戻せません。レイヤーはファイルに残りません。',
    'zh-Hans': '原文件的内容将替换为当前图片。此操作无法撤销，文件中也不会保留图层。',
    vi: 'Tệp gốc sẽ được thay bằng ảnh hiện tại. Không thể hoàn tác và tệp không giữ lại các lớp.'
  },
  'JPEG라 비치는 곳은 흰색이 됩니다.': {
    en: 'JPEG has no transparency, so transparent areas become white.',
    ja: 'JPEGのため、透明な部分は白になります。',
    'zh-Hans': '由于是 JPEG，透明部分会变成白色。',
    vi: 'Vì là JPEG nên vùng trong suốt sẽ thành màu trắng.'
  },
  '파일 바꾸기': { en: 'Replace file', ja: 'ファイルを置き換え', 'zh-Hans': '替换文件', vi: 'Thay tệp' },
  '‘{name}’에 저장했습니다.{left}': { en: 'Saved to “{name}”.{left}', ja: '「{name}」に保存しました。{left}', 'zh-Hans': '已保存到“{name}”。{left}', vi: 'Đã lưu vào “{name}”.{left}' },
  '그림의 크기나 레이어의 번호가 맞지 않습니다.': { en: 'The image size or a layer number doesn’t match.', ja: '画像のサイズまたはレイヤーの番号が合いません。', 'zh-Hans': '图片大小或图层编号不匹配。', vi: 'Cỡ ảnh hoặc số của lớp không khớp.' },
  '그림의 조각이 없습니다.': { en: 'A piece of the image is missing.', ja: '画像の一部がありません。', 'zh-Hans': '图片的一部分缺失。', vi: 'Thiếu một phần của ảnh.' },
  '이 앱에서 읽을 수 없는 자료라 이어서 할 수 없습니다. 새 버전에서 고치던 그림이면 그 버전에서 여세요.': {
    en: 'This app can’t read the data, so you can’t continue. If you were editing the image in a newer version, open it there.',
    ja: 'このアプリでは読み取れないデータのため、続きから編集できません。新しいバージョンで編集していた画像なら、そのバージョンで開いてください。',
    'zh-Hans': '此应用无法读取这些数据，因此不能继续编辑。如果是在新版本中修改的图片，请用该版本打开。',
    vi: 'Ứng dụng không đọc được dữ liệu này nên không thể sửa tiếp. Nếu ảnh đang được sửa bằng phiên bản mới hơn, hãy mở bằng phiên bản đó.'
  },
  '레이어를 읽지 못해 합친 그림을 열었습니다. 저장하면 새 그림으로 넣습니다.': {
    en: 'Couldn’t read the layers, so the merged image was opened. When you save, it’s added as a new image.',
    ja: 'レイヤーを読み取れなかったため、結合した画像を開きました。保存すると、新しい画像として追加します。',
    'zh-Hans': '无法读取图层，因此打开了合并后的图片。保存时会作为新图片添加。',
    vi: 'Không đọc được các lớp nên đã mở ảnh đã gộp. Khi lưu, ảnh sẽ được thêm thành ảnh mới.'
  },
  '고치던 것이 남아 있습니다': { en: 'You have unfinished edits', ja: '編集途中の内容が残っています', 'zh-Hans': '有未完成的修改', vi: 'Còn phần đang sửa dở' },
  '‘{name}’을 고치다가 저장하지 않고 앱이 꺼졌습니다. 이어서 할까요? 취소하면 기록에 있는 그림을 엽니다.': {
    en: 'The app closed while you were editing “{name}”, before you saved. Continue where you left off? If you cancel, the image in the note is opened.',
    ja: '「{name}」の編集中に、保存しないままアプリが終了しました。続きから編集しますか? キャンセルすると、ノートにある画像を開きます。',
    'zh-Hans': '修改“{name}”时应用在保存前关闭了。要继续编辑吗？如果取消，将打开笔记中的图片。',
    vi: 'Ứng dụng đã tắt khi đang sửa “{name}” mà chưa lưu. Sửa tiếp? Nếu hủy, ảnh trong ghi chú sẽ được mở.'
  },
  '바탕@@레이어': { en: 'Background', ja: '背景', 'zh-Hans': '背景', vi: 'Nền' },
  '곱하기': { en: 'Multiply', ja: '乗算', 'zh-Hans': '正片叠底', vi: 'Nhân (Multiply)' },
  '스크린': { en: 'Screen', ja: 'スクリーン', 'zh-Hans': '滤色', vi: 'Lọc sáng (Screen)' },
  '오버레이': { en: 'Overlay', ja: 'オーバーレイ', 'zh-Hans': '叠加', vi: 'Phủ (Overlay)' },
  '어둡게': { en: 'Darken', ja: '比較 (暗)', 'zh-Hans': '变暗', vi: 'Tối hơn (Darken)' },
  '밝게': { en: 'Lighten', ja: '比較 (明)', 'zh-Hans': '变亮', vi: 'Sáng hơn (Lighten)' },
  '차이': { en: 'Difference', ja: '差の絶対値', 'zh-Hans': '差值', vi: 'Hiệu số (Difference)' },
  '레이어를 함께 저장하기에는 너무 큽니다': { en: 'Too large to save with layers', ja: 'レイヤーと一緒に保存するには大きすぎます', 'zh-Hans': '太大，无法连同图层一起保存', vi: 'Quá lớn để lưu kèm các lớp' },
  '레이어가 {fileSize}입니다. {fileSize2}까지 저장할 수 있습니다. 레이어를 몇 장 합치고 다시 저장하거나, 합친 그림만 저장하세요. 합친 그림만 저장하면 닫은 뒤에는 레이어를 고칠 수 없습니다.': {
    en: 'The layers take up {fileSize}. Up to {fileSize2} can be saved. Merge some layers and save again, or save only the merged image. If you save only the merged image, you can’t edit the layers after you close it.',
    ja: 'レイヤーは{fileSize}です。保存できるのは{fileSize2}までです。レイヤーをいくつか結合してもう一度保存するか、結合した画像だけを保存してください。結合した画像だけを保存すると、閉じたあとはレイヤーを編集できません。',
    'zh-Hans': '图层大小为 {fileSize}，最多可保存 {fileSize2}。请合并几个图层后重新保存，或只保存合并后的图片。如果只保存合并后的图片，关闭后将无法再修改图层。',
    vi: 'Các lớp chiếm {fileSize}. Chỉ lưu được tối đa {fileSize2}. Hãy gộp bớt lớp rồi lưu lại, hoặc chỉ lưu ảnh đã gộp. Nếu chỉ lưu ảnh đã gộp thì sau khi đóng sẽ không sửa các lớp được nữa.'
  },
  '합친 그림만 저장': { en: 'Save only the merged image', ja: '結合した画像だけを保存', 'zh-Hans': '只保存合并后的图片', vi: 'Chỉ lưu ảnh đã gộp' },
  '이 형식의 그림은 바꿔 저장할 수 없습니다. 파일로 내보내세요.': {
    en: 'Images in this format can’t be replaced. Export the image as a file.',
    ja: 'この形式の画像は置き換えて保存できません。ファイルにエクスポートしてください。',
    'zh-Hans': '无法替换保存此格式的图片。请导出为文件。',
    vi: 'Không thay được ảnh có định dạng này. Hãy xuất thành tệp.'
  },
  ' 가리지 않은 같은 그림이 앱에 더 있습니다.': {
    en: ' The app still has other copies of this image without redactions.',
    ja: '隠していない同じ画像が、アプリにまだあります。',
    'zh-Hans': '应用中还有未遮盖的相同图片。',
    vi: ' Trong ứng dụng vẫn còn ảnh giống hệt chưa được che.'
  },
  '기록의 그림을 바꿨습니다.{twins}': { en: 'Replaced the image in the note.{twins}', ja: 'ノートの画像を置き換えました。{twins}', 'zh-Hans': '已替换笔记中的图片。{twins}', vi: 'Đã thay ảnh trong ghi chú.{twins}' },
  '고친 그림을 기록에 넣었습니다. 원래 그림은 첨부에 남습니다.': {
    en: 'Inserted the edited image into the note. The original image stays in the attachments.',
    ja: '編集した画像をノートに挿入しました。元の画像は添付ファイルに残ります。',
    'zh-Hans': '已将修改后的图片插入笔记。原图仍保留在附件中。',
    vi: 'Đã chèn ảnh đã sửa vào ghi chú. Ảnh gốc vẫn còn trong tệp đính kèm.'
  },
  '할 일을 만들고 그림을 붙였습니다.': { en: 'Created a task and attached the image.', ja: 'タスクを作成し、画像を添付しました。', 'zh-Hans': '已创建待办并附加图片。', vi: 'Đã tạo việc cần làm và đính kèm ảnh.' },
  '‘{title}’에 넣었습니다.': { en: 'Inserted into “{title}”.', ja: '「{title}」に挿入しました。', 'zh-Hans': '已插入到“{title}”。', vi: 'Đã chèn vào “{title}”.' },
  '저장한 뒤로 고친 것이 없습니다.': { en: 'Nothing has changed since the last save.', ja: '保存してから変更はありません。', 'zh-Hans': '上次保存后没有新的修改。', vi: 'Không có gì thay đổi kể từ lần lưu trước.' },
  '그릴 때': { en: 'While drawing', ja: '描くとき', 'zh-Hans': '绘制时', vi: 'Khi vẽ' },
  '되돌리기와 복사': { en: 'Undo and copy', ja: '元に戻す・コピー', 'zh-Hans': '撤销与复制', vi: 'Hoàn tác và sao chép' },
  '색 맞추기': { en: 'Color adjustment', ja: '色の調整', 'zh-Hans': '颜色调整', vi: 'Chỉnh màu' },
  '두 색 바꾸기': { en: 'Swap the two colors', ja: '2つの色を入れ替え', 'zh-Hans': '交换两种颜色', vi: 'Đổi chỗ hai màu' },
  '굵기 줄이기': { en: 'Decrease thickness', ja: '細くする', 'zh-Hans': '减小粗细', vi: 'Giảm độ dày' },
  '굵기 늘리기': { en: 'Increase thickness', ja: '太くする', 'zh-Hans': '增大粗细', vi: 'Tăng độ dày' },
  '파일 열기…': { en: 'Open file…', ja: 'ファイルを開く…', 'zh-Hans': '打开文件…', vi: 'Mở tệp…' },
  '새 그림…': { en: 'New image…', ja: '新しい画像…', 'zh-Hans': '新建图片…', vi: 'Ảnh mới…' },
  '그림 닫기': { en: 'Close image', ja: '画像を閉じる', 'zh-Hans': '关闭图片', vi: 'Đóng ảnh' },
  '합친 그림 복사': { en: 'Copy merged image', ja: '結合した画像をコピー', 'zh-Hans': '复制合并后的图片', vi: 'Sao chép ảnh đã gộp' },
  '새 그림으로 붙여넣기': { en: 'Paste as new image', ja: '新しい画像として貼り付け', 'zh-Hans': '粘贴为新图片', vi: 'Dán thành ảnh mới' },
  '고른 곳 지우기': { en: 'Erase selection', ja: '選択範囲を消去', 'zh-Hans': '清除选区', vi: 'Xóa vùng chọn' },
  '주 색으로 채우기': { en: 'Fill with primary color', ja: 'メインカラーで塗りつぶし', 'zh-Hans': '用主色填充', vi: 'Tô bằng màu chính' },
  '고른 곳으로 자르기': { en: 'Crop to selection', ja: '選択範囲で切り抜き', 'zh-Hans': '按选区裁剪', vi: 'Cắt xén theo vùng chọn' },
  '그림 크기…': { en: 'Image size…', ja: '画像サイズ…', 'zh-Hans': '图片大小…', vi: 'Cỡ ảnh…' },
  '바탕 크기…': { en: 'Canvas size…', ja: 'キャンバスサイズ…', 'zh-Hans': '画布大小…', vi: 'Cỡ khung vẽ…' },
  '마지막 효과 한 번 더': { en: 'Repeat last effect', ja: '最後の効果をもう一度', 'zh-Hans': '重复上次效果', vi: 'Lặp lại hiệu ứng vừa dùng' },
  '그림 전체 보기': { en: 'Fit the whole image', ja: '画像全体を表示', 'zh-Hans': '显示整张图片', vi: 'Xem toàn bộ ảnh' },
  '올가미': { en: 'Lasso', ja: '投げ縄', 'zh-Hans': '套索', vi: 'Lasso' },
  '테두리만 옮기기': { en: 'Move outline only', ja: '選択枠だけを移動', 'zh-Hans': '仅移动选框', vi: 'Chỉ di chuyển đường viền' },
  '스포이트': { en: 'Eyedropper', ja: 'スポイト', 'zh-Hans': '吸管', vi: 'Hút màu' },
  '손': { en: 'Hand', ja: '手のひら', 'zh-Hans': '抓手', vi: 'Bàn tay' },
  '고르기. 누를 때마다 네모, 타원, 올가미, 다각형, 색으로': {
    en: 'Select. Each press switches between rectangle, ellipse, lasso, polygon and color',
    ja: '選択。押すたびに四角、楕円、投げ縄、多角形、色に切り替わります',
    'zh-Hans': '选择。每按一次，依次切换矩形、椭圆、套索、多边形、颜色',
    vi: 'Chọn. Mỗi lần nhấn đổi lần lượt giữa hình chữ nhật, hình elip, lasso, đa giác và màu'
  },
  '옮기기. 한 번 더 누르면 고른 테두리만': {
    en: 'Move. Press again to move only the selection outline',
    ja: '移動。もう一度押すと選択枠だけを移動',
    'zh-Hans': '移动。再按一次则仅移动选框',
    vi: 'Di chuyển. Nhấn lần nữa để chỉ di chuyển đường viền vùng chọn'
  },
  '같은 글쇠의 앞 도구로': { en: 'Previous tool on the same key', ja: '同じキーの前のツールに切り替え', 'zh-Hans': '切换到同一按键的上一个工具', vi: 'Công cụ trước đó của cùng phím' },
  '누르는 동안 손': { en: 'Hand tool while held down', ja: '押している間は手のひら', 'zh-Hans': '按住时使用抓手', vi: 'Bàn tay trong lúc giữ phím' },
  '하던 일 마치기': { en: 'Finish the current action', ja: '作業中の操作を確定', 'zh-Hans': '完成当前操作', vi: 'Hoàn tất thao tác đang làm' },
  '하던 일 그만두기': { en: 'Cancel the current action', ja: '作業中の操作を中止', 'zh-Hans': '取消当前操作', vi: 'Hủy thao tác đang làm' },
  '다각형의 마지막 꼭짓점 지우기': { en: 'Remove the last polygon corner', ja: '多角形の最後の頂点を削除', 'zh-Hans': '删除多边形的最后一个顶点', vi: 'Xóa đỉnh cuối cùng của đa giác' },
  '옮기기 도구로 1점씩, 10점씩': { en: 'With the Move tool, by 1 or 10 pixels', ja: '移動ツールで1ピクセルずつ、10ピクセルずつ', 'zh-Hans': '使用移动工具时，每次 1 像素或 10 像素', vi: 'Với công cụ Di chuyển, mỗi lần 1 hoặc 10 điểm ảnh' },
  '목록에서 위와 아래 레이어로': { en: 'Go to the layer above or below in the list', ja: '一覧で上または下のレイヤーへ', 'zh-Hans': '在列表中切换到上方或下方的图层', vi: 'Đến lớp phía trên hoặc phía dưới trong danh sách' },
  '레이어를 위로, 아래로': { en: 'Move the layer up or down', ja: 'レイヤーを上へ、下へ', 'zh-Hans': '上移或下移图层', vi: 'Đưa lớp lên trên hoặc xuống dưới' },
  '레이어 이름 바꾸기': { en: 'Rename layer', ja: 'レイヤー名を変更', 'zh-Hans': '重命名图层', vi: 'Đổi tên lớp' },
  '할 일이 정해졌으면 여기서': { en: 'Know what you need? Start here', ja: 'やることが決まっているならここから', 'zh-Hans': '已经想好要做什么，就从这里开始', vi: 'Đã biết cần làm gì thì bắt đầu ở đây' },
  '배경 지우기, 원근 바로잡기, 이어 붙이기, 가리기는 도구를 고르지 않고 바로 합니다.': {
    en: 'Remove background, Fix perspective, Join images and Redact work right away, without choosing a tool.',
    ja: '「背景を消す」「遠近を補正」「つなぎ合わせる」「隠す」は、ツールを選ばずにすぐ使えます。',
    'zh-Hans': '“去除背景”、“校正透视”、“拼接”和“遮盖”无需选择工具即可直接使用。',
    vi: '“Xóa nền”, “Chỉnh phối cảnh”, “Ghép nối” và “Che” dùng được ngay, không cần chọn công cụ.'
  },
  '도구는 왼쪽, 굵기는 위': { en: 'Tools on the left, thickness on top', ja: 'ツールは左、太さは上', 'zh-Hans': '工具在左侧，粗细在上方', vi: 'Công cụ ở bên trái, độ dày ở phía trên' },
  '도구를 고르면 위 줄이 그 도구의 굵기와 진하기로 바뀝니다.': {
    en: 'When you choose a tool, the top bar shows its thickness and intensity.',
    ja: 'ツールを選ぶと、上のバーがそのツールの太さと濃さに切り替わります。',
    'zh-Hans': '选择工具后，上方的栏会显示该工具的粗细和浓度。',
    vi: 'Khi chọn một công cụ, thanh phía trên sẽ hiện độ dày và độ đậm của công cụ đó.'
  },
  '레이어는 겹쳐 놓은 종이': { en: 'Layers are like stacked sheets of paper', ja: 'レイヤーは重ねた紙のようなもの', 'zh-Hans': '图层就像叠放的纸', vi: 'Lớp giống như những tờ giấy xếp chồng' },
  '새 레이어에 그리면 아래 그림은 그대로 남습니다. 눈 단추로 잠깐 숨길 수 있습니다.': {
    en: 'Draw on a new layer and the image below stays untouched. Use the eye button to hide a layer for a moment.',
    ja: '新しいレイヤーに描けば、下の画像はそのまま残ります。目のボタンで一時的に非表示にできます。',
    'zh-Hans': '在新图层上绘制，下方的图片不会改变。可以用眼睛按钮暂时隐藏图层。',
    vi: 'Vẽ trên lớp mới thì ảnh bên dưới vẫn giữ nguyên. Dùng nút con mắt để tạm ẩn lớp.'
  },
  '다 되면 여기서 남깁니다': { en: 'When you’re done, save it here', ja: 'できあがったらここで保存', 'zh-Hans': '完成后在这里保存', vi: 'Khi xong thì lưu ở đây' },
  '기록에 붙이거나 파일로 저장합니다. 다른 방법은 옆의 화살표에 있습니다. 저장하지 않고 닫아도 하던 것은 남습니다.': {
    en: 'Attach the image to a note or save it as a file. The arrow beside it has other ways to save. Your work is kept even if you close without saving.',
    ja: 'ノートに添付するか、ファイルに保存します。ほかの方法は横の矢印にあります。保存せずに閉じても、作業中の内容は残ります。',
    'zh-Hans': '可附加到笔记或保存为文件。其他方式在旁边的箭头中。即使不保存就关闭，未完成的工作也会保留。',
    vi: 'Đính kèm vào ghi chú hoặc lưu thành tệp. Các cách khác nằm ở mũi tên bên cạnh. Dù đóng mà chưa lưu, phần đang làm vẫn được giữ lại.'
  },
  '이어 하기를 맡은 곳이 없습니다.': { en: 'Nothing is set up to keep your progress.', ja: '続きから編集するための処理が用意されていません。', 'zh-Hans': '没有可用于继续编辑的处理程序。', vi: 'Chưa có phần nào phụ trách việc sửa tiếp.' },
  '점 {n}': { en: 'Point {n}', ja: '点 {n}', 'zh-Hans': '点 {n}', vi: 'Điểm {n}' },
  '{x}의 밝기를 {y}로': { en: 'Brightness {x} becomes {y}', ja: '明るさ{x}を{y}に', 'zh-Hans': '亮度 {x} 变为 {y}', vi: 'Độ sáng {x} thành {y}' },
  '처음 값으로': { en: 'Reset', ja: '初期値に戻す', 'zh-Hans': '恢复初始值', vi: 'Về giá trị ban đầu' },
  '앞뒤 견주기': { en: 'Compare before and after', ja: '適用前後を比較', 'zh-Hans': '对比前后效果', vi: 'So sánh trước và sau' },
  '적용하는 중': { en: 'Applying', ja: '適用中', 'zh-Hans': '正在应用', vi: 'Đang áp dụng' },
  '가장 어둡고 밝은 곳에 맞추기': { en: 'Fit to the darkest and brightest points', ja: '最も暗い点と明るい点に合わせる', 'zh-Hans': '对齐到最暗处和最亮处', vi: 'Khớp theo chỗ tối nhất và sáng nhất' },
  '고른 곳에만 적용합니다.': { en: 'Applies only to the selection.', ja: '選択範囲にだけ適用します。', 'zh-Hans': '仅应用于选区。', vi: 'Chỉ áp dụng cho vùng chọn.' },
  '‘{name}’ 레이어에 적용합니다.': { en: 'Applies to the “{name}” layer.', ja: '「{name}」レイヤーに適用します。', 'zh-Hans': '应用于“{name}”图层。', vi: 'Áp dụng cho lớp “{name}”.' },
  '글자와 화면 그림이 또렷합니다. 비치는 곳도 그대로 담습니다.': {
    en: 'Text and screenshots stay sharp. Transparent areas are kept.',
    ja: '文字や画面の画像がくっきり残ります。透明な部分もそのまま残ります。',
    'zh-Hans': '文字和截图清晰。透明部分也会保留。',
    vi: 'Chữ và ảnh chụp màn hình sắc nét. Vùng trong suốt vẫn được giữ nguyên.'
  },
  '사진에 알맞고 어디서나 열립니다. 비치는 곳은 흰색이 됩니다.': {
    en: 'Good for photos and opens anywhere. Transparent areas become white.',
    ja: '写真に向いていて、どこでも開けます。透明な部分は白になります。',
    'zh-Hans': '适合照片，随处都能打开。透明部分会变成白色。',
    vi: 'Hợp với ảnh chụp và mở được ở mọi nơi. Vùng trong suốt sẽ thành màu trắng.'
  },
  '같은 화질에서 가장 작습니다. 오래된 프로그램은 열지 못합니다.': {
    en: 'The smallest file at the same quality. Older programs can’t open it.',
    ja: '同じ画質なら最も小さくなります。古いプログラムでは開けません。',
    'zh-Hans': '相同画质下文件最小。旧程序无法打开。',
    vi: 'Nhỏ nhất với cùng chất lượng. Chương trình cũ không mở được.'
  },
  '저장할 곳 고르기': { en: 'Choose where to save', ja: '保存先を選択', 'zh-Hans': '选择保存位置', vi: 'Chọn nơi lưu' },
  '품질': { en: 'Quality', ja: '品質', 'zh-Hans': '质量', vi: 'Chất lượng' },
  '파일 크기': { en: 'File size', ja: 'ファイルサイズ', 'zh-Hans': '文件大小', vi: 'Cỡ tệp' },
  '재는 중': { en: 'calculating', ja: '計算中', 'zh-Hans': '正在计算', vi: 'đang tính' },
  '약 {fileSize}': { en: 'about {fileSize}', ja: '約{fileSize}', 'zh-Hans': '约 {fileSize}', vi: 'khoảng {fileSize}' },
  '더 많은 효과': { en: 'More effects', ja: 'その他の効果', 'zh-Hans': '更多效果', vi: 'Hiệu ứng khác' },
  '연 그림': { en: 'Images currently open', ja: '開いている画像', 'zh-Hans': '打开的图片', vi: 'Ảnh đang mở' },
  '그림을 열면 볼 수 있습니다': { en: 'Available once you open an image', ja: '画像を開くと使えます', 'zh-Hans': '打开图片后即可使用', vi: 'Dùng được sau khi mở ảnh' },
  '그림 편집은 전문가 모드입니다': { en: 'The image editor runs in expert mode', ja: '画像編集はエキスパートモードです', 'zh-Hans': '图片编辑为专家模式', vi: 'Phần Sửa ảnh chạy ở chế độ chuyên gia' },
  '간단한 표시는 찍은 자리에서 바로 합니다. 화면을 캡처한 뒤 ‘{label}’을 누르면 화살표, 글, 가리기를 씁니다.': {
    en: 'Add simple marks right where you capture. After capturing the screen, choose “{label}” to use arrows, text and redaction.',
    ja: '簡単な書き込みは、キャプチャしたその場でできます。画面をキャプチャしたあと「{label}」を押すと、矢印、文字、隠す機能を使えます。',
    'zh-Hans': '简单标注可在截图后直接完成。截取屏幕后点按“{label}”，即可使用箭头、文字和遮盖。',
    vi: 'Có thể đánh dấu đơn giản ngay tại chỗ vừa chụp. Chụp màn hình xong, nhấn “{label}” để dùng mũi tên, chữ và phần che.'
  },
  '간단한 표시는 기록에서 바로 합니다. 기록 안의 그림을 고르고 ‘주석’을 누르면 화살표, 글, 가리기를 씁니다.': {
    en: 'Add simple marks right in the note. Select an image in the note and choose “Annotate” to use arrows, text and redaction.',
    ja: '簡単な書き込みは、ノートの中でできます。ノート内の画像を選んで「注釈」を押すと、矢印、文字、隠す機能を使えます。',
    'zh-Hans': '简单标注可直接在笔记中完成。选择笔记中的图片并点按“批注”，即可使用箭头、文字和遮盖。',
    vi: 'Có thể đánh dấu đơn giản ngay trong ghi chú. Chọn ảnh trong ghi chú rồi nhấn “Chú thích” để dùng mũi tên, chữ và phần che.'
  },
  '다른 저장 방법': { en: 'Other ways to save', ja: 'その他の保存方法', 'zh-Hans': '其他保存方式', vi: 'Cách lưu khác' },
  '저장하지 않은 것이 있습니다': { en: 'There are unsaved changes', ja: '保存していない内容があります', 'zh-Hans': '有未保存的内容', vi: 'Có nội dung chưa lưu' },
  '{name} 닫기': { en: 'Close {name}', ja: '{name}を閉じる', 'zh-Hans': '关闭 {name}', vi: 'Đóng {name}' },
  '밝기의 분포': { en: 'Brightness distribution', ja: '明るさの分布', 'zh-Hans': '亮度分布', vi: 'Phân bố độ sáng' },
  '어두워짐': { en: 'Darker', ja: '暗くする', 'zh-Hans': '调暗', vi: 'Làm tối' },
  '밝아짐': { en: 'Lighter', ja: '明るくする', 'zh-Hans': '调亮', vi: 'Làm sáng' },
  '대비와 색': { en: 'Contrast and color', ja: 'コントラストと色', 'zh-Hans': '对比度与颜色', vi: 'Độ tương phản và màu' },
  '레이어 다루기': { en: 'Layer actions', ja: 'レイヤーの操作', 'zh-Hans': '图层操作', vi: 'Thao tác với lớp' },
  '섞기': { en: 'Blend mode', ja: 'モード', 'zh-Hans': '混合模式', vi: 'Hòa trộn' },
  '섞기: {labelOf}': { en: 'Blend mode: {labelOf}', ja: '描画モード: {labelOf}', 'zh-Hans': '混合模式：{labelOf}', vi: 'Chế độ hòa trộn: {labelOf}' },
  '두 번 누르면 이름을 바꿉니다': { en: 'Double-click to rename', ja: 'ダブルクリックで名前を変更', 'zh-Hans': '双击可重命名', vi: 'Nhấp đúp để đổi tên' },
  '{name} 잠그기': { en: 'Lock {name}', ja: '{name}をロック', 'zh-Hans': '锁定 {name}', vi: 'Khóa {name}' },
  '레이어 잠그기': { en: 'Lock layer', ja: 'レイヤーをロック', 'zh-Hans': '锁定图层', vi: 'Khóa lớp' },
  '{name} 숨기기': { en: 'Hide {name}', ja: '{name}を非表示', 'zh-Hans': '隐藏 {name}', vi: 'Ẩn {name}' },
  '레이어 보이기': { en: 'Show layer', ja: 'レイヤーを表示', 'zh-Hans': '显示图层', vi: 'Hiện lớp' },
  '레이어 숨기기': { en: 'Hide layer', ja: 'レイヤーを非表示', 'zh-Hans': '隐藏图层', vi: 'Ẩn lớp' },
  '굵기 바꾸기': { en: 'Change thickness', ja: '太さを変更', 'zh-Hans': '更改粗细', vi: 'Đổi độ dày' },
  '주 색으로 바꾸기': { en: 'Change to primary color', ja: 'メインカラーに変更', 'zh-Hans': '改为主色', vi: 'Đổi sang màu chính' },
  '‘{name}’에 다시 저장': { en: 'Save to “{name}” again', ja: '「{name}」にもう一度保存', 'zh-Hans': '再次保存到“{name}”', vi: 'Lưu lại vào “{name}”' },
  '원래 파일에 저장…': { en: 'Save to the original file…', ja: '元のファイルに保存…', 'zh-Hans': '保存到原文件…', vi: 'Lưu vào tệp gốc…' },
  '‘{where}’의 그림 바꾸기': { en: 'Replace the image in “{where}”', ja: '「{where}」の画像を置き換え', 'zh-Hans': '替换“{where}”中的图片', vi: 'Thay ảnh trong “{where}”' },
  '‘{where}’에 넣기': { en: 'Insert into “{where}”', ja: '「{where}」に挿入', 'zh-Hans': '插入到“{where}”', vi: 'Chèn vào “{where}”' },
  '조정': { en: 'Adjustments', ja: '調整', 'zh-Hans': '调整', vi: 'Điều chỉnh' },
  '비침': { en: 'Transparent', ja: '透明', 'zh-Hans': '透明', vi: 'Trong suốt' },
  '폭': { en: 'Width', ja: '幅', 'zh-Hans': '宽度', vi: 'Rộng' },
  '도구의 옵션': { en: 'Tool options', ja: 'ツールのオプション', 'zh-Hans': '工具选项', vi: 'Tùy chọn công cụ' },
  '어디에 넣을까요?': { en: 'Where should it go?', ja: 'どこに挿入しますか?', 'zh-Hans': '要插入到哪里？', vi: 'Chèn vào đâu?' },
  '가리거나 잘라 낸 곳은 저장하면 되돌릴 수 없습니다.': {
    en: 'Redacted or cropped areas can’t be restored after you save.',
    ja: '隠した部分や切り抜いた部分は、保存すると元に戻せません。',
    'zh-Hans': '被遮盖或裁掉的部分在保存后无法恢复。',
    vi: 'Phần đã che hoặc cắt bỏ sẽ không thể khôi phục sau khi lưu.'
  },
  ' 모자이크한 글자는 맞혀 볼 수 있으니 꼭 숨길 것은 가리기로 덮으세요.': {
    en: ' Mosaicked text can sometimes be guessed, so cover anything that must stay hidden with Redact.',
    ja: 'モザイクをかけた文字は推測されることがあるので、必ず隠したいものは「隠す」で覆ってください。',
    'zh-Hans': '打了马赛克的文字有可能被猜出，必须隐藏的内容请用“遮盖”覆盖。',
    vi: ' Chữ đã làm khảm vẫn có thể bị đoán ra, vì vậy hãy dùng “Che” cho những gì nhất định phải giấu.'
  },
  '숨긴 레이어 {n}장도 함께 저장합니다. 가린 자리는 비웠지만, 같은 내용을 다른 자리에 옮겨 두었다면 그 레이어를 지우고 저장하세요.': {
    en: '{n, plural, one {# hidden layer is} other {# hidden layers are}} saved too. Redacted areas were cleared from them, but if you moved the same content elsewhere, delete that layer before saving.',
    ja: '非表示のレイヤー{n}枚も一緒に保存します。隠した場所は空にしましたが、同じ内容を別の場所に移してある場合は、そのレイヤーを削除してから保存してください。',
    'zh-Hans': '{n} 个隐藏的图层也会一起保存。被遮盖的位置已清空，但如果把相同内容移到了其他位置，请删除该图层后再保存。',
    vi: '{n} lớp đang ẩn cũng được lưu cùng. Chỗ đã che đã được làm trống, nhưng nếu cùng nội dung đó đã được chuyển sang chỗ khác, hãy xóa lớp đó rồi mới lưu.'
  },
  '새 그림으로 넣을까요?': { en: 'Insert as a new image?', ja: '新しい画像として挿入しますか?', 'zh-Hans': '要作为新图片插入吗？', vi: 'Chèn thành ảnh mới?' },
  '그림을 바꿀까요?': { en: 'Replace the image?', ja: '画像を置き換えますか?', 'zh-Hans': '要替换图片吗？', vi: 'Thay ảnh?' },
  '고친 그림을 새로 넣고 본문의 그림을 그것으로 바꿉니다. 원래 그림은 첨부에 남습니다.': {
    en: 'The edited image is added and takes the place of the one in the body. The original image stays in the attachments.',
    ja: '編集した画像を新しく追加し、本文の画像と置き換えます。元の画像は添付ファイルに残ります。',
    'zh-Hans': '将添加修改后的图片，并用它替换正文中的图片。原图仍保留在附件中。',
    vi: 'Ảnh đã sửa được thêm mới và thay cho ảnh trong nội dung. Ảnh gốc vẫn còn trong tệp đính kèm.'
  },
  ' 가리지 않은 모습이 앱에 남습니다.': { en: ' The version without redactions stays in the app.', ja: '隠していない状態の画像がアプリに残ります。', 'zh-Hans': '未遮盖的图片会留在应用中。', vi: ' Bản chưa che vẫn còn trong ứng dụng.' },
  '‘{name}’을 버릴까요?': { en: 'Discard “{name}”?', ja: '「{name}」を破棄しますか?', 'zh-Hans': '要放弃“{name}”吗？', vi: 'Bỏ “{name}”?' },
  '저장하지 않은 그림이 있습니다<small>7일이 지나면 지웁니다</small>': {
    en: 'You have unsaved images<small>Deleted after 7 days</small>',
    ja: '保存していない画像があります<small>7日たつと削除します</small>',
    'zh-Hans': '有未保存的图片<small>7 天后删除</small>',
    vi: 'Có ảnh chưa lưu<small>Sẽ bị xóa sau 7 ngày</small>'
  },
  '최근 그림': { en: 'Recent images', ja: '最近の画像', 'zh-Hans': '最近的图片', vi: 'Ảnh gần đây' },
  '{name} 이어서 하기': { en: 'Continue {name}', ja: '{name}を続きから編集', 'zh-Hans': '继续编辑 {name}', vi: 'Làm tiếp {name}' },
  '비율 지키기': { en: 'Keep proportions', ja: '縦横比を維持', 'zh-Hans': '保持比例', vi: 'Giữ tỷ lệ' },
  '줄이고 키우는 방법': { en: 'Resizing method', ja: '拡大と縮小の方法', 'zh-Hans': '缩放方式', vi: 'Cách đổi kích thước' },
  '부드럽게': { en: 'Smooth', ja: 'なめらか', 'zh-Hans': '平滑', vi: 'Mượt' },
  '점 그대로': { en: 'Keep pixels', ja: 'ピクセルのまま', 'zh-Hans': '保留像素', vi: 'Giữ nguyên điểm ảnh' },
  '그림을 둘 자리': { en: 'Image position', ja: '画像の位置', 'zh-Hans': '图片位置', vi: 'Vị trí ảnh' },
  '앞뒤를 가르는 자리': { en: 'Divider between before and after', ja: '適用前と適用後の境目', 'zh-Hans': '前后对比的分界线', vi: 'Vạch chia trước và sau' },
  '앞': { en: 'Before', ja: '適用前', 'zh-Hans': '应用前', vi: 'Trước' },
  '뒤': { en: 'After', ja: '適用後', 'zh-Hans': '应用后', vi: 'Sau' },
  '고칠 그림을 열어 주세요': { en: 'Open an image to edit', ja: '編集する画像を開いてください', 'zh-Hans': '请打开要修改的图片', vi: 'Mở ảnh cần sửa' },
  '여기로 끌어다 놓아도 됩니다. 연 파일은 골라서 저장할 때만 바뀝니다.': {
    en: 'You can also drag it here. The file you open changes only when you choose to save to it.',
    ja: 'ここにドラッグしても開けます。開いたファイルは、選んで保存したときだけ変わります。',
    'zh-Hans': '也可以拖到这里。只有选择保存到原文件时，打开的文件才会改变。',
    vi: 'Cũng có thể kéo thả vào đây. Tệp đã mở chỉ thay đổi khi bạn chọn lưu vào chính tệp đó.'
  },
  '파일 열기': { en: 'Open file', ja: 'ファイルを開く', 'zh-Hans': '打开文件', vi: 'Mở tệp' },
  '고른 곳 <b>{w} × {h}</b>': { en: 'Selection <b>{w} × {h}</b>', ja: '選択範囲 <b>{w} × {h}</b>', 'zh-Hans': '选区 <b>{w} × {h}</b>', vi: 'Vùng chọn <b>{w} × {h}</b>' },
  '앱이 꺼져도 이어서 할 수 있습니다. 아직 저장한 것은 아닙니다.': {
    en: 'You can continue even if the app closes. The image itself isn’t saved yet.',
    ja: 'アプリが終了しても続きから編集できます。まだ保存されたわけではありません。',
    'zh-Hans': '即使应用关闭也能继续编辑。图片本身尚未保存。',
    vi: 'Dù ứng dụng bị tắt, bạn vẫn có thể sửa tiếp. Ảnh vẫn chưa được lưu.'
  },
  '편집 중인 상태를 저장해 두었습니다': { en: 'Your progress is kept', ja: '編集中の状態を残してあります', 'zh-Hans': '已保留编辑进度', vi: 'Đã giữ lại phần đang sửa' },
  '실제 크기로': { en: 'Actual size', ja: '実際のサイズに', 'zh-Hans': '实际大小', vi: 'Về kích thước thực' },
  '되돌리기 목록': { en: 'Undo list', ja: '履歴', 'zh-Hans': '撤销列表', vi: 'Danh sách hoàn tác' },
  '보조 색': { en: 'Secondary color', ja: 'サブカラー', 'zh-Hans': '辅助色', vi: 'Màu phụ' },
  '보조 색 {back}': { en: 'Secondary color {back}', ja: 'サブカラー {back}', 'zh-Hans': '辅助色 {back}', vi: 'Màu phụ {back}' },
  '주 색': { en: 'Primary color', ja: 'メインカラー', 'zh-Hans': '主色', vi: 'Màu chính' },
  '주 색 {ink}': { en: 'Primary color {ink}', ja: 'メインカラー {ink}', 'zh-Hans': '主色 {ink}', vi: 'Màu chính {ink}' }
} as const satisfies TextTable
