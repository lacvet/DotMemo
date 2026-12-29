import type { TextTable } from '.'

export default {
  '영상, 소리, 그림': { en: 'Video, sound, images', ja: '動画、音、画像', 'zh-Hans': '视频、声音、图片', vi: 'Video, âm thanh, ảnh' },
  '원본 다시 잇기': { en: 'Relink source', ja: '元のファイルを再リンク', 'zh-Hans': '重新链接源文件', vi: 'Liên kết lại tệp gốc' },
  '파일을 저장하지 못했습니다.': { en: 'Couldn’t save the file.', ja: 'ファイルを保存できませんでした。', 'zh-Hans': '无法保存文件。', vi: 'Không lưu được tệp.' },
  '만들고 있는 파일이 아닙니다.': { en: 'This file isn’t being created.', ja: '作成中のファイルではありません。', 'zh-Hans': '此文件不是正在生成的文件。', vi: 'Đây không phải là tệp đang được tạo.' },
  '파일의 크기가 올바르지 않습니다.': { en: 'The file size isn’t valid.', ja: 'ファイルのサイズが正しくありません。', 'zh-Hans': '文件大小不正确。', vi: 'Cỡ tệp không hợp lệ.' },
  '만든 파일을 찾지 못했습니다.': { en: 'The created file wasn’t found.', ja: '作成したファイルが見つかりません。', 'zh-Hans': '找不到生成的文件。', vi: 'Không tìm thấy tệp đã tạo.' },
  '동영상 편집이 갑자기 꺼져 다시 열었습니다. 마지막으로 저장한 데부터 이어집니다.': {
    en: 'The video editor closed unexpectedly and was reopened. You can continue from the last save.',
    ja: '動画編集が突然終了したため、開き直しました。最後に保存したところから続けられます。',
    'zh-Hans': '视频编辑意外关闭，已重新打开。将从上次保存处继续。',
    vi: 'Phần Dựng video bị đóng đột ngột nên đã được mở lại. Bạn có thể làm tiếp từ lần lưu gần nhất.'
  },
  '동영상을 만드는 중입니다. 지금 끝내면 만들던 파일은 남지 않습니다. 프로젝트는 저장되어 있습니다.': {
    en: 'A video is being created. If you quit now, the unfinished file won’t be kept. The project is saved.',
    ja: '動画を作成中です。今終了すると、作成中のファイルは残りません。プロジェクトは保存されています。',
    'zh-Hans': '正在生成视频。如果现在退出，未完成的文件不会保留。项目已保存。',
    vi: 'Đang tạo video. Nếu thoát bây giờ, tệp đang tạo sẽ không được giữ lại. Dự án đã được lưu.'
  },
  '동영상을 만드는 중입니다. 다 만들거나 그만둔 뒤에 하세요.': {
    en: 'A video is being created. Wait until it finishes, or stop it first.',
    ja: '動画を作成中です。完了するか、中止してから行ってください。',
    'zh-Hans': '正在生成视频。请在完成或停止后再操作。',
    vi: 'Đang tạo video. Hãy đợi tạo xong hoặc dừng lại rồi làm tiếp.'
  },
  '잠그기 전에 고친 것을 다 저장하지 못했습니다.': {
    en: 'Some edits couldn’t be saved before locking.',
    ja: 'ロックする前に、編集した内容をすべて保存できませんでした。',
    'zh-Hans': '锁定前未能保存全部修改。',
    vi: 'Không lưu được hết những gì đã sửa trước khi khóa.'
  },
  '데이터 폴더를 옮기는 중입니다. 앱이 다시 켜진 뒤에 하세요.': {
    en: 'The data folder is being moved. Try again after the app restarts.',
    ja: 'データフォルダーを移動中です。アプリが再起動してから行ってください。',
    'zh-Hans': '正在移动数据文件夹。请在应用重新启动后再操作。',
    vi: 'Đang chuyển thư mục dữ liệu. Hãy thử lại sau khi ứng dụng khởi động lại.'
  },
  '내용을 받지 못했습니다.': { en: 'The contents didn’t arrive.', ja: '内容を受け取れませんでした。', 'zh-Hans': '未收到内容。', vi: 'Không nhận được nội dung.' },
  '방금 고친 것을 저장할 수 없습니다. 되돌리기(Ctrl+Z)를 누르면 다시 저장합니다.': {
    en: 'The last edit can’t be saved. Press Undo (Ctrl+Z) to save again.',
    ja: '直前の編集を保存できません。「元に戻す」(Ctrl+Z) を押すと、もう一度保存します。',
    'zh-Hans': '无法保存刚才的修改。按“撤销”(Ctrl+Z) 后会重新保存。',
    vi: 'Không lưu được thay đổi vừa rồi. Nhấn “Hoàn tác” (Ctrl+Z) để lưu lại.'
  },
  '{s}초': { en: '{s} sec', ja: '{s}秒', 'zh-Hans': '{s} 秒', vi: '{s} giây' },
  '{m}분 {s}초': { en: '{m} min {s} sec', ja: '{m}分{s}秒', 'zh-Hans': '{m} 分 {s} 秒', vi: '{m} phút {s} giây' },
  '동영상 편집이 갑자기 꺼졌습니다. 마지막으로 저장한 데까지 남아 있습니다.': {
    en: 'The video editor closed unexpectedly. Everything up to the last save is kept.',
    ja: '動画編集が突然終了しました。最後に保存したところまで残っています。',
    'zh-Hans': '视频编辑意外关闭。上次保存前的内容仍然保留。',
    vi: 'Phần Dựng video bị đóng đột ngột. Nội dung đến lần lưu gần nhất vẫn còn.'
  },
  '동영상 편집을 열지 못했습니다. 고치던 것은 저장되어 있습니다. 동영상 편집을 다시 켜 보세요.': {
    en: 'Couldn’t open the video editor. Your work is saved. Try opening the video editor again.',
    ja: '動画編集を開けませんでした。編集中の内容は保存されています。動画編集をもう一度開いてみてください。',
    'zh-Hans': '无法打开视频编辑。未完成的工作已保存。请重新打开视频编辑。',
    vi: 'Không mở được phần Dựng video. Phần đang sửa đã được lưu. Hãy thử mở lại phần Dựng video.'
  },
  '이 컴퓨터에서는 화면 녹화를 쓸 수 없습니다.': {
    en: 'Screen recording isn’t available on this computer.',
    ja: 'このパソコンでは画面録画を使えません。',
    'zh-Hans': '这台电脑无法使用录屏。',
    vi: 'Không dùng được tính năng quay màn hình trên máy tính này.'
  },
  '편집 창이 없습니다.': { en: 'There’s no editor window.', ja: '編集ウィンドウがありません。', 'zh-Hans': '没有编辑窗口。', vi: 'Không có cửa sổ chỉnh sửa.' },
  '읽지 못한 프로젝트': { en: 'Unreadable project', ja: '読み込めなかったプロジェクト', 'zh-Hans': '无法读取的项目', vi: 'Dự án không đọc được' },
  '‘{name}’의 자리를 알 수 없어 저장하지 못했습니다.': {
    en: 'Couldn’t save because the location of “{name}” is unknown.',
    ja: '「{name}」の場所が分からないため、保存できませんでした。',
    'zh-Hans': '无法确定“{name}”的位置，因此没有保存。',
    vi: 'Không lưu được vì không xác định được vị trí của “{name}”.'
  },
  '휴지통으로 보내지 못했습니다.': { en: 'Couldn’t move it to Trash.', ja: 'ゴミ箱に移動できませんでした。', 'zh-Hans': '无法移到回收站。', vi: 'Không chuyển được vào Thùng rác.' },
  '원본 영상과 같은 파일에는 저장할 수 없습니다. 다른 이름을 고르세요.': {
    en: 'You can’t save over the source video. Choose a different name.',
    ja: '元の動画と同じファイルには保存できません。別の名前を選んでください。',
    'zh-Hans': '不能覆盖源视频文件。请选择其他名称。',
    vi: 'Không thể lưu đè lên video gốc. Hãy chọn tên khác.'
  },
  '편집 중인 기록을 저장하지 못해 붙이지 않았습니다. {error}': {
    en: 'The note being edited couldn’t be saved, so the video wasn’t attached. {error}',
    ja: '編集中のノートを保存できなかったため、添付しませんでした。{error}',
    'zh-Hans': '无法保存正在编辑的笔记，因此没有附加。{error}',
    vi: 'Không lưu được ghi chú đang chỉnh sửa nên video chưa được đính kèm. {error}'
  },
  '열 수 있는 영상, 소리, 그림이 아닙니다.': {
    en: 'This isn’t a video, sound or image file that can be opened.',
    ja: '開ける動画、音、画像ではありません。',
    'zh-Hans': '不是可以打开的视频、声音或图片。',
    vi: 'Đây không phải là video, âm thanh hoặc ảnh có thể mở được.'
  },
  '빈 파일입니다.': { en: 'The file is empty.', ja: '空のファイルです。', 'zh-Hans': '这是空文件。', vi: 'Tệp trống.' },
  '열려 있지 않은 원본입니다.': { en: 'This source file isn’t open.', ja: '開いていない元のファイルです。', 'zh-Hans': '此源文件没有打开。', vi: 'Tệp gốc này không được mở.' },
  '‘{basename}’을 읽지 못했습니다. {why}': { en: 'Couldn’t read “{basename}”. {why}', ja: '「{basename}」を読み取れませんでした。{why}', 'zh-Hans': '无法读取“{basename}”。{why}', vi: 'Không đọc được “{basename}”. {why}' },
  '원본과 갈래가 다른 파일입니다.': { en: 'This file is a different type from the source.', ja: '元のファイルと種類が異なるファイルです。', 'zh-Hans': '此文件与源文件的类型不同。', vi: 'Tệp này khác loại với tệp gốc.' },
  '재생 자리에 끼워 넣습니다': { en: 'Insert at the playhead', ja: '再生位置に挿入します', 'zh-Hans': '插入到播放头位置', vi: 'Chèn vào vị trí phát' },
  '파일과 도움말': { en: 'Files and help', ja: 'ファイルとヘルプ', 'zh-Hans': '文件与帮助', vi: 'Tệp và trợ giúp' },
  '재생과 멈춤': { en: 'Play and pause', ja: '再生と一時停止', 'zh-Hans': '播放与暂停', vi: 'Phát và tạm dừng' },
  '2초 전으로': { en: 'Back 2 sec', ja: '2秒戻る', 'zh-Hans': '后退 2 秒', vi: 'Lùi 2 giây' },
  '한 장 앞': { en: 'Previous frame', ja: '前のフレーム', 'zh-Hans': '上一帧', vi: 'Khung hình trước' },
  '한 장 뒤': { en: 'Next frame', ja: '次のフレーム', 'zh-Hans': '下一帧', vi: 'Khung hình tiếp theo' },
  '1초 앞': { en: 'Back 1 sec', ja: '1秒戻る', 'zh-Hans': '后退 1 秒', vi: 'Lùi 1 giây' },
  '1초 뒤': { en: 'Forward 1 sec', ja: '1秒進む', 'zh-Hans': '前进 1 秒', vi: 'Tiến 1 giây' },
  '앞의 자른 자리': { en: 'Previous cut', ja: '前の分割位置', 'zh-Hans': '上一个分割点', vi: 'Điểm cắt trước' },
  '뒤의 자른 자리': { en: 'Next cut', ja: '次の分割位置', 'zh-Hans': '下一个分割点', vi: 'Điểm cắt tiếp theo' },
  '처음으로': { en: 'Go to start', ja: '先頭へ', 'zh-Hans': '跳到开头', vi: 'Về đầu' },
  '끝으로': { en: 'Go to end', ja: '末尾へ', 'zh-Hans': '跳到结尾', vi: 'Đến cuối' },
  '여기까지 앞을 잘라내기': { en: 'Trim everything before here', ja: 'ここより前をトリミング', 'zh-Hans': '剪掉此处之前的部分', vi: 'Cắt bỏ phần trước chỗ này' },
  '여기부터 뒤를 잘라내기': { en: 'Trim everything after here', ja: 'ここより後ろをトリミング', 'zh-Hans': '剪掉此处之后的部分', vi: 'Cắt bỏ phần sau chỗ này' },
  '지우고 뒤를 당기기': { en: 'Delete and close the gap', ja: '削除して後ろを詰める', 'zh-Hans': '删除并补上空隙', vi: 'Xóa và kéo phần sau lên' },
  '고른 것을 한 장 앞으로': { en: 'Move selection 1 frame earlier', ja: '選択したものを1フレーム前へ', 'zh-Hans': '将所选内容前移 1 帧', vi: 'Dời mục đã chọn lên trước 1 khung hình' },
  '고른 것을 한 장 뒤로': { en: 'Move selection 1 frame later', ja: '選択したものを1フレーム後ろへ', 'zh-Hans': '将所选内容后移 1 帧', vi: 'Dời mục đã chọn về sau 1 khung hình' },
  '고른 것을 1초 앞으로': { en: 'Move selection 1 sec earlier', ja: '選択したものを1秒前へ', 'zh-Hans': '将所选内容前移 1 秒', vi: 'Dời mục đã chọn lên trước 1 giây' },
  '고른 것을 1초 뒤로': { en: 'Move selection 1 sec later', ja: '選択したものを1秒後ろへ', 'zh-Hans': '将所选内容后移 1 秒', vi: 'Dời mục đã chọn về sau 1 giây' },
  '오려 두기': { en: 'Cut', ja: '切り取り', 'zh-Hans': '剪切', vi: 'Cắt' },
  '복사한 것의 효과와 모양만 붙이기': { en: 'Paste only the effects and style of the copied item', ja: 'コピーしたものの効果とスタイルだけを貼り付け', 'zh-Hans': '仅粘贴所复制内容的效果和样式', vi: 'Chỉ dán hiệu ứng và kiểu của mục đã sao chép' },
  '바로 뒤에 하나 더': { en: 'Duplicate right after', ja: 'すぐ後ろに複製', 'zh-Hans': '在后面复制一份', vi: 'Nhân bản ngay phía sau' },
  '고른 것의 줄 숨기기와 보이기': { en: 'Show or hide the track of the selected item', ja: '選択したもののトラックを表示/非表示', 'zh-Hans': '显示或隐藏所选内容的轨道', vi: 'Hiện hoặc ẩn rãnh của mục đã chọn' },
  '끝에 붙기': { en: 'Snap to edges', ja: '端に吸着', 'zh-Hans': '吸附到边缘', vi: 'Bám vào mép' },
  '넓게 보기': { en: 'Zoom timeline in', ja: 'タイムラインを拡大', 'zh-Hans': '放大时间轴', vi: 'Phóng to dòng thời gian' },
  '좁게 보기': { en: 'Zoom timeline out', ja: 'タイムラインを縮小', 'zh-Hans': '缩小时间轴', vi: 'Thu nhỏ dòng thời gian' },
  '영상 열기': { en: 'Open video', ja: '動画を開く', 'zh-Hans': '打开视频', vi: 'Mở video' },
  '누른 채 영상 위를 끌어 구간 고르기': { en: 'Hold and drag over the video to select a section', ja: '押しながら動画の上をドラッグして区間を選択', 'zh-Hans': '按住并在视频上拖动以选择一段', vi: 'Giữ phím và kéo trên video để chọn một đoạn' },
  '자르는 일은 모두 이 줄에서': { en: 'All your cutting happens on this timeline', ja: '切る作業はすべてこのタイムラインで', 'zh-Hans': '剪切都在这条时间轴上完成', vi: 'Mọi thao tác cắt đều nằm trên dòng thời gian này' },
  '영상 위를 죽 끌어 필요 없는 구간을 고르고 들어냅니다. 원본 파일은 바뀌지 않습니다.': {
    en: 'Drag across the video to select a section you don’t need, then cut it out. The source file doesn’t change.',
    ja: '動画の上をドラッグして不要な区間を選び、取り除きます。元のファイルは変わりません。',
    'zh-Hans': '在视频上拖动，选择不需要的一段并剪掉。源文件不会改变。',
    vi: 'Kéo ngang trên video để chọn đoạn không cần rồi cắt bỏ. Tệp gốc không bị thay đổi.'
  },
  '보고 있는 장면에 넣기': { en: 'Add to the frame you’re viewing', ja: '表示中の場面に追加', 'zh-Hans': '添加到当前画面', vi: 'Thêm vào khung hình đang xem' },
  '확대, 가리기, 화살표, 글을 지금 보이는 장면부터 넣습니다. 넣은 것은 끌어서 옮기고 끝을 끌어 길이를 바꿉니다.': {
    en: 'Zooms, redactions, arrows and text start at the frame you see now. Drag an item to move it, or drag its ends to change its length.',
    ja: '拡大、隠す処理、矢印、文字を、今表示している場面から追加します。追加したものはドラッグで移動し、端をドラッグして長さを変えます。',
    'zh-Hans': '放大、遮盖、箭头和文字从当前画面开始添加。拖动可移动已添加的内容，拖动两端可更改时长。',
    vi: 'Phóng to, phần che, mũi tên và chữ được thêm từ khung hình đang thấy. Kéo mục đã thêm để di chuyển, kéo hai đầu để đổi độ dài.'
  },
  '넣을 것은 왼쪽에': { en: 'Everything you can add is on the left', ja: '追加するものは左に', 'zh-Hans': '可添加的内容在左侧', vi: 'Mục có thể thêm nằm ở bên trái' },
  '재료, 글, 자막, 전환, 효과를 골라 누르면 보고 있는 장면에 들어갑니다. 고친 값은 오른쪽 판에서 바꿉니다.': {
    en: 'Choose media, text, captions, transitions or effects to add them to the frame you’re viewing. Change their values in the right panel.',
    ja: '素材、文字、字幕、トランジション、効果を選んでクリックすると、表示中の場面に入ります。値は右のパネルで変更します。',
    'zh-Hans': '选择并点按素材、文字、字幕、转场或效果，即可添加到当前画面。数值在右侧面板中更改。',
    vi: 'Chọn tư liệu, chữ, phụ đề, chuyển cảnh hoặc hiệu ứng để thêm vào khung hình đang xem. Chỉnh các giá trị trong bảng bên phải.'
  },
  '편집하는 방법': { en: 'How to edit', ja: '編集の仕方', 'zh-Hans': '编辑方法', vi: 'Cách chỉnh sửa' },
  '간단하게, 더 자세하게': { en: 'Simple, or in more detail', ja: 'かんたんに、もっと細かく', 'zh-Hans': '简单编辑，或更加精细', vi: 'Đơn giản hoặc chi tiết hơn' },
  '전문가를 고르면 전환, 효과, 속도, 겹쳐 놓기까지 다룹니다. 오가도 만들던 것은 그대로입니다.': {
    en: 'Choose Expert to work with transitions, effects, speed and overlays. Switching back and forth keeps your work as it is.',
    ja: '「エキスパート」を選ぶと、トランジション、効果、速度、重ね合わせまで扱えます。切り替えても、作業中の内容はそのままです。',
    'zh-Hans': '选择“专家”后，可以使用转场、效果、速度和叠加。来回切换不会影响正在制作的内容。',
    vi: 'Chọn “Chuyên gia” để dùng cả chuyển cảnh, hiệu ứng, tốc độ và lớp chồng. Chuyển qua lại không làm thay đổi phần đang làm.'
  },
  '다 되면 여기서 만듭니다': { en: 'When you’re done, create the video here', ja: 'できあがったらここで作成', 'zh-Hans': '完成后在这里生成', vi: 'Khi xong thì tạo video ở đây' },
  '파일로 저장하거나 기록에 붙입니다. 하던 것은 저절로 저장되니 언제든 닫아도 됩니다.': {
    en: 'Save the video as a file or attach it to a note. Your work is saved automatically, so you can close at any time.',
    ja: 'ファイルに保存するか、ノートに添付します。作業中の内容は自動で保存されるので、いつでも閉じられます。',
    'zh-Hans': '可保存为文件或附加到笔记。未完成的工作会自动保存，随时都可以关闭。',
    vi: 'Lưu thành tệp hoặc đính kèm vào ghi chú. Phần đang làm được tự động lưu nên có thể đóng bất cứ lúc nào.'
  },
  '시간 줄에서 영상의 양 끝을 끌어 앞뒤를 자르세요': {
    en: 'Drag either end of the video in the timeline to trim it',
    ja: 'タイムラインで動画の両端をドラッグして、前後をトリミングしてください',
    'zh-Hans': '在时间轴上拖动视频的两端，修剪开头和结尾',
    vi: 'Kéo hai đầu video trên dòng thời gian để cắt phần đầu và phần cuối'
  },
  '보고 있는 장면의 앞을 자르려면 {head}, 뒤를 자르려면 {tail}를 누릅니다.': {
    en: 'Press {head} to trim everything before the frame you’re viewing, or {tail} to trim everything after it.',
    ja: '表示中の場面より前をトリミングするには{head}、後ろをトリミングするには{tail}を押します。',
    'zh-Hans': '要剪掉当前画面之前的部分，请按 {head}；要剪掉之后的部分，请按 {tail}。',
    vi: 'Nhấn {head} để cắt bỏ phần trước khung hình đang xem, nhấn {tail} để cắt bỏ phần sau.'
  },
  '상자를 이름이 있는 자리로 끌어다 놓으세요': { en: 'Drag the box over the name you want to hide', ja: '枠を名前のある場所にドラッグしてください', 'zh-Hans': '将方框拖到有姓名的位置', vi: 'Kéo khung đến chỗ có tên cần che' },
  '처음부터 끝까지 가립니다. 필요한 때만 가리려면 시간 줄에서 양 끝을 끌어 줄입니다.': {
    en: 'It’s covered from start to finish. To cover it only when needed, drag the ends in the timeline to shorten it.',
    ja: '最初から最後まで隠します。必要なときだけ隠すには、タイムラインで両端をドラッグして短くします。',
    'zh-Hans': '从头到尾都会遮盖。如果只需在某段时间遮盖，请在时间轴上拖动两端缩短。',
    vi: 'Phần này được che từ đầu đến cuối. Nếu chỉ cần che một lúc, hãy kéo hai đầu trên dòng thời gian để rút ngắn.'
  },
  '알겠습니다': { en: 'Got it', ja: 'わかりました', 'zh-Hans': '知道了', vi: 'Đã hiểu' },
  '지금 장면': { en: 'Current frame', ja: '今の場面', 'zh-Hans': '当前画面', vi: 'Khung hình hiện tại' },
  '파일로 만들기': { en: 'Create a file', ja: 'ファイルを作成', 'zh-Hans': '生成文件', vi: 'Tạo thành tệp' },
  '만들어 오늘 일지에 붙이기': { en: 'Create and attach to today’s journal', ja: '作成して今日の日誌に添付', 'zh-Hans': '生成并附加到今日日志', vi: 'Tạo và đính kèm vào nhật ký hôm nay' },
  '무엇을': { en: 'What to export', ja: 'エクスポートする内容', 'zh-Hans': '导出内容', vi: 'Nội dung cần xuất' },
  '지금 보이는 장면을 {w} × {h} 그림(PNG)으로 저장합니다. 가린 자리는 가려진 채로 담깁니다.': {
    en: 'Saves the frame you see now as a {w} × {h} image (PNG). Redacted areas stay covered.',
    ja: '今表示している場面を{w} × {h}の画像 (PNG) として保存します。隠した部分は隠れたまま保存されます。',
    'zh-Hans': '将当前画面保存为 {w} × {h} 的图片 (PNG)。被遮盖的部分保持遮盖。',
    vi: 'Lưu khung hình đang thấy thành ảnh {w} × {h} (PNG). Phần đã che vẫn được che.'
  },
  '그림으로 저장': { en: 'Save as image', ja: '画像として保存', 'zh-Hans': '保存为图片', vi: 'Lưu thành ảnh' },
  '크기': { en: 'Size', ja: 'サイズ', 'zh-Hans': '大小', vi: 'Kích thước' },
  'MP4 · {w} × {h} · {spoken} · 많아야 {fileSize}쯤': {
    en: 'MP4 · {w} × {h} · {spoken} · up to about {fileSize}',
    ja: 'MP4 · {w} × {h} · {spoken} · 最大で約{fileSize}',
    'zh-Hans': 'MP4 · {w} × {h} · {spoken} · 最多约 {fileSize}',
    vi: 'MP4 · {w} × {h} · {spoken} · tối đa khoảng {fileSize}'
  },
  '꺼 둔 줄에 가리기가 {bared}개 있습니다. 그대로 만들면 숨긴 내용이 보입니다.': {
    en: '{bared, plural, one {# redaction is} other {# redactions are}} on a track that’s turned off. If you create the video now, the hidden content will be visible.',
    ja: 'オフにしたトラックに隠す処理が{bared}件あります。このまま作成すると、隠した内容が見えます。',
    'zh-Hans': '已关闭的轨道上有 {bared} 处遮盖。如果直接生成，隐藏的内容会显示出来。',
    vi: 'Có {bared} phần che nằm trên rãnh đang tắt. Nếu tạo video ngay, nội dung cần giấu sẽ hiện ra.'
  },
  '그래픽 카드를 쓸 수 없어 전환 {other}개가 ‘서서히’로 나옵니다.': {
    en: 'The graphics card can’t be used, so {other, plural, one {# transition} other {# transitions}} will appear as “Fade”.',
    ja: 'グラフィックカードを使えないため、トランジション{other}件が「フェード」になります。',
    'zh-Hans': '无法使用显卡，因此 {other} 个转场会以“淡入”显示。',
    vi: 'Không dùng được card đồ họa nên {other} chuyển cảnh sẽ hiện thành “Mờ dần”.'
  },
  '이 PC에 없는 글꼴({lost})은 기본 글씨체로 나옵니다.': {
    en: 'Fonts that aren’t on this computer ({lost}) will appear in the default font.',
    ja: 'このパソコンにないフォント ({lost}) は標準のフォントになります。',
    'zh-Hans': '这台电脑上没有的字体（{lost}）会以默认字体显示。',
    vi: 'Phông chữ không có trên máy tính này ({lost}) sẽ hiện bằng phông mặc định.'
  },
  '아직 고쳐 쓰지 않은 글이 {blanks}개 있습니다.': {
    en: '{blanks, plural, one {# text still has} other {# texts still have}} the sample wording.',
    ja: 'まだ書き換えていない文字が{blanks}件あります。',
    'zh-Hans': '还有 {blanks} 处文字没有修改。',
    vi: 'Còn {blanks} chữ mẫu chưa được sửa.'
  },
  '흐림이나 모자이크로 가린 글자는 되살릴 수 있습니다. 꼭 숨길 것은 단색으로 가리세요.': {
    en: 'Text hidden with blur or mosaic can be recovered. Cover anything that must stay hidden with Solid color.',
    ja: 'ぼかしやモザイクで隠した文字は復元されることがあります。必ず隠したいものは「単色」で隠してください。',
    'zh-Hans': '用模糊或马赛克遮盖的文字可以被还原。必须隐藏的内容请用“纯色”遮盖。',
    vi: 'Chữ được che bằng làm mờ hoặc khảm có thể được khôi phục. Hãy dùng “Một màu” để che những gì nhất định phải giấu.'
  },
  '넣은 자막이 없습니다. 자막 파일이 있으면 창에 끌어다 놓거나 위의 이름을 눌러 가져올 수 있습니다.': {
    en: 'There are no captions. If you have a caption file, drag it into the window, or click the name at the top to import it.',
    ja: '字幕がありません。字幕ファイルがある場合は、ウィンドウにドラッグするか、上の名前を押してインポートできます。',
    'zh-Hans': '没有字幕。如果有字幕文件，可以拖到窗口中，或点按上方的名称导入。',
    vi: 'Chưa có phụ đề. Nếu có tệp phụ đề, hãy kéo thả vào cửa sổ hoặc nhấn vào tên ở phía trên để nhập.'
  },
  '자막 {n}개의 글과 시각만 저장합니다.': {
    en: 'Saves only the text and timing of {n, plural, one {# caption} other {# captions}}.',
    ja: '字幕{n}件の文字とタイミングだけを保存します。',
    'zh-Hans': '仅保存 {n} 条字幕的文字和时间。',
    vi: 'Chỉ lưu chữ và thời gian của {n} phụ đề.'
  },
  'SRT는 동영상 재생기와 다른 편집기에서 두루 읽습니다.': {
    en: 'SRT works in most video players and other editors.',
    ja: 'SRTは、動画プレーヤーやほかの編集ソフトで広く使えます。',
    'zh-Hans': 'SRT 可用于大多数视频播放器和其他编辑软件。',
    vi: 'SRT dùng được trong hầu hết trình phát video và phần mềm dựng khác.'
  },
  'VTT는 웹 페이지의 영상에 붙일 때 씁니다.': { en: 'Use VTT for videos on web pages.', ja: 'VTTは、Webページの動画に付けるときに使います。', 'zh-Hans': 'VTT 用于为网页中的视频添加字幕。', vi: 'VTT dùng để gắn vào video trên trang web.' },
  '영상으로 만들 때는 자막이 그림에 함께 들어갑니다.': {
    en: 'When you create a video, the captions become part of the picture.',
    ja: '動画を作成すると、字幕は映像の中に入ります。',
    'zh-Hans': '生成视频时，字幕会直接嵌入画面。',
    vi: 'Khi tạo video, phụ đề được đưa thẳng vào hình.'
  },
  '글씨체, 색, 자리, 나타나는 모습은 자막 파일에 담기지 않습니다. 모양까지 남기려면 영상으로 만드세요.': {
    en: 'A caption file doesn’t keep the font, color, position or how captions appear. To keep the style, create a video.',
    ja: 'フォント、色、位置、現れ方は字幕ファイルに入りません。スタイルも残すには、動画として作成してください。',
    'zh-Hans': '字幕文件不包含字体、颜色、位置和出现方式。如需保留样式，请生成视频。',
    vi: 'Tệp phụ đề không chứa phông chữ, màu, vị trí và cách xuất hiện. Muốn giữ cả kiểu thì hãy tạo video.'
  },
  '자막 저장': { en: 'Save captions', ja: '字幕を保存', 'zh-Hans': '保存字幕', vi: 'Lưu phụ đề' },
  '만드는 중': { en: 'Creating', ja: '作成中', 'zh-Hans': '正在生成', vi: 'Đang tạo' },
  '영상을 만드는 중': { en: 'Creating the video', ja: '動画を作成中', 'zh-Hans': '正在生成视频', vi: 'Đang tạo video' },
  '{n}초쯤 남음': { en: 'About {n} sec left', ja: '残り約{n}秒', 'zh-Hans': '大约还剩 {n} 秒', vi: 'Còn khoảng {n} giây' },
  '{n}분쯤 남음': { en: 'About {n} min left', ja: '残り約{n}分', 'zh-Hans': '大约还剩 {n} 分钟', vi: 'Còn khoảng {n} phút' },
  '이 판을 닫아도 계속 만듭니다. 지금부터 고친 것은 들어가지 않습니다.': {
    en: 'It keeps going even if you close this panel. Edits you make from now on aren’t included.',
    ja: 'このパネルを閉じても作成は続きます。これから編集した内容は入りません。',
    'zh-Hans': '关闭此面板后仍会继续生成。从现在起的修改不会包含在内。',
    vi: 'Đóng bảng này thì video vẫn được tạo tiếp. Những gì sửa từ bây giờ sẽ không được đưa vào.'
  },
  '기록에 붙였습니다': { en: 'Attached to the note', ja: 'ノートに添付しました', 'zh-Hans': '已附加到笔记', vi: 'Đã đính kèm vào ghi chú' },
  '다 만들었습니다': { en: 'Video created', ja: '作成しました', 'zh-Hans': '已生成', vi: 'Đã tạo xong' },
  '영상이 커서 첨부하지 않고 링크로 넣었습니다.': {
    en: 'The video is large, so it was added as a link instead of an attachment.',
    ja: '動画が大きいため、添付せずにリンクとして挿入しました。',
    'zh-Hans': '视频较大，因此没有附加，而是以链接形式插入。',
    vi: 'Video lớn nên được chèn dưới dạng liên kết thay vì đính kèm.'
  },
  '첨부로 넣었습니다.': { en: 'Added as an attachment.', ja: '添付ファイルとして追加しました。', 'zh-Hans': '已作为附件添加。', vi: 'Đã thêm thành tệp đính kèm.' },
  '이 컴퓨터에서 소리를 넣을 수 없어 소리 없이 만들었습니다.': {
    en: 'This computer can’t add sound, so the video was created without it.',
    ja: 'このパソコンでは音を入れられないため、音なしで作成しました。',
    'zh-Hans': '这台电脑无法加入声音，因此生成了无声视频。',
    vi: 'Máy tính này không đưa được âm thanh vào nên video được tạo không có tiếng.'
  },
  '다시 만들기': { en: 'Create again', ja: 'もう一度作成', 'zh-Hans': '重新生成', vi: 'Tạo lại' },
  '만들지 못했습니다': { en: 'Couldn’t create the video', ja: '作成できませんでした', 'zh-Hans': '无法生成', vi: 'Không tạo được video' },
  '만들던 파일은 남지 않았습니다.': { en: 'The unfinished file wasn’t kept.', ja: '作成中のファイルは残っていません。', 'zh-Hans': '未完成的文件没有保留。', vi: 'Tệp đang tạo không được giữ lại.' },
  '영상을 열면 볼 수 있습니다': { en: 'Available once you open a video', ja: '動画を開くと使えます', 'zh-Hans': '打开视频后即可使用', vi: 'Dùng được sau khi mở video' },
  '고른 것의 속성': { en: 'Properties of the selected item', ja: '選択したもののプロパティ', 'zh-Hans': '所选内容的属性', vi: 'Thuộc tính của mục đã chọn' },
  '다른 프로젝트 열기': { en: 'Open another project', ja: '別のプロジェクトを開く', 'zh-Hans': '打开其他项目', vi: 'Mở dự án khác' },
  '저장하지 못했습니다': { en: 'Couldn’t save', ja: '保存できませんでした', 'zh-Hans': '未能保存', vi: 'Không lưu được' },
  '저장됨': { en: 'Saved', ja: '保存済み', 'zh-Hans': '已保存', vi: 'Đã lưu' },
  '내보내기 ({formatShortcut})': { en: 'Export ({formatShortcut})', ja: 'エクスポート ({formatShortcut})', 'zh-Hans': '导出 ({formatShortcut})', vi: 'Xuất ({formatShortcut})' },
  '만드는 중 {percent}%': { en: 'Creating {percent}%', ja: '作成中 {percent}%', 'zh-Hans': '正在生成 {percent}%', vi: 'Đang tạo {percent}%' },
  '확대한 자리 옮기기': { en: 'Move the zoomed area', ja: '拡大した場所を移動', 'zh-Hans': '移动放大的位置', vi: 'Di chuyển chỗ phóng to' },
  '끌어서 보일 곳을 옮깁니다': { en: 'Drag to choose what’s shown', ja: 'ドラッグして表示する場所を動かします', 'zh-Hans': '拖动以移动显示的位置', vi: 'Kéo để di chuyển phần hiển thị' },
  '자리 옮기기': { en: 'Change position', ja: '位置を変更', 'zh-Hans': '更改位置', vi: 'Đổi vị trí' },
  '화살표 옮기기': { en: 'Move arrow', ja: '矢印を移動', 'zh-Hans': '移动箭头', vi: 'Di chuyển mũi tên' },
  '가리키는 곳 옮기기': { en: 'Move where the arrow points', ja: '矢印の指す場所を移動', 'zh-Hans': '移动箭头指向的位置', vi: 'Di chuyển chỗ mũi tên chỉ vào' },
  '화살표 글 옮기기': { en: 'Move arrow text', ja: '矢印の文字を移動', 'zh-Hans': '移动箭头文字', vi: 'Di chuyển chữ của mũi tên' },
  '영상을 잘라도 배경음은 제자리에 있고, 영상이 끝나면 함께 그칩니다.': {
    en: 'Background music stays in place when you cut the video, and stops when the video ends.',
    ja: '動画を切ってもBGMはそのままの位置にあり、動画が終わると一緒に止まります。',
    'zh-Hans': '剪切视频时背景音乐保持原位，并在视频结束时一起停止。',
    vi: 'Khi cắt video, nhạc nền vẫn giữ nguyên vị trí và dừng khi video kết thúc.'
  },
  '전문가 모드에서 넣은 색, 효과, 속도가 그대로 걸려 있습니다.': {
    en: 'The color, effects and speed set in expert mode are still applied.',
    ja: 'エキスパートモードで設定した色、効果、速度がそのままかかっています。',
    'zh-Hans': '在专家模式中设置的颜色、效果和速度仍然有效。',
    vi: 'Màu, hiệu ứng và tốc độ đã đặt trong chế độ chuyên gia vẫn được áp dụng.'
  },
  '자리와 크기': { en: 'Position and size', ja: '位置とサイズ', 'zh-Hans': '位置与大小', vi: 'Vị trí và kích thước' },
  '커지기': { en: 'Fade in', ja: 'フェードイン', 'zh-Hans': '淡入', vi: 'Tăng dần' },
  '작아지기': { en: 'Fade out', ja: 'フェードアウト', 'zh-Hans': '淡出', vi: 'Giảm dần' },
  '색을 원래대로': { en: 'Reset color', ja: '色を元に戻す', 'zh-Hans': '恢复原来的颜色', vi: 'Đưa màu về ban đầu' },
  '효과 모두 빼기': { en: 'Remove all effects', ja: '効果をすべて外す', 'zh-Hans': '移除所有效果', vi: 'Gỡ bỏ mọi hiệu ứng' },
  '효과 더 고르기': { en: 'Choose more effects', ja: 'ほかの効果も選ぶ', 'zh-Hans': '选择更多效果', vi: 'Chọn thêm hiệu ứng' },
  '효과 고르기': { en: 'Choose effects', ja: '効果を選ぶ', 'zh-Hans': '选择效果', vi: 'Chọn hiệu ứng' },
  '{v}배': { en: '{v}×', ja: '{v}倍', 'zh-Hans': '{v} 倍', vi: '{v}×' },
  '속도': { en: 'Speed', ja: '速度', 'zh-Hans': '速度', vi: 'Tốc độ' },
  '{now}배': { en: '{now}×', ja: '{now}倍', 'zh-Hans': '{now} 倍', vi: '{now}×' },
  '{v}배로': { en: 'Speed: {v}×', ja: '速度を{v}倍に', 'zh-Hans': '速度改为 {v} 倍', vi: 'Tốc độ: {v}×' },
  '1배가 아니면 소리가 나지 않습니다.': { en: 'There’s no sound unless the speed is 1×.', ja: '1倍以外では音が出ません。', 'zh-Hans': '速度不是 1 倍时没有声音。', vi: 'Chỉ có tiếng khi tốc độ là 1×.' },
  '나타나기': { en: 'Fade in', ja: 'フェードイン', 'zh-Hans': '淡入', vi: 'Hiện dần' },
  '사라지기': { en: 'Fade out', ja: 'フェードアウト', 'zh-Hans': '淡出', vi: 'Mất dần' },
  '검은 화면에서 밝아지고, 검은 화면으로 어두워집니다.': {
    en: 'The video fades in from black and fades out to black.',
    ja: '黒い画面から明るくなり、黒い画面へ暗くなります。',
    'zh-Hans': '从黑色画面逐渐变亮，再逐渐变为黑色画面。',
    vi: 'Hình sáng dần từ màn hình đen và tối dần về màn hình đen.'
  },
  '화면@@영상': { en: 'Frame size', ja: '画面', 'zh-Hans': '画面', vi: 'Khung hình' },
  '영상 조각': { en: 'Video clips', ja: '動画クリップ', 'zh-Hans': '视频片段', vi: 'Đoạn phim' },
  '시간 줄에서 조각을 고르면 자리, 색, 속도, 소리를 여기에서 바꿉니다.': {
    en: 'Select a clip in the timeline to change its position, color, speed and sound here.',
    ja: 'タイムラインでクリップを選ぶと、位置、色、速度、音をここで変更できます。',
    'zh-Hans': '在时间轴上选择片段后，可在这里更改位置、颜色、速度和声音。',
    vi: 'Chọn một đoạn phim trên dòng thời gian để đổi vị trí, màu, tốc độ và âm thanh ở đây.'
  },
  '자리': { en: 'Position', ja: '位置', 'zh-Hans': '位置', vi: 'Vị trí' },
  '만든 영상에는 가린 자리의 그림이 남지 않습니다.': {
    en: 'The finished video doesn’t contain what’s under the redacted areas.',
    ja: '作成した動画に、隠した部分の映像は残りません。',
    'zh-Hans': '生成的视频中不会留下被遮盖部分的画面。',
    vi: 'Video đã tạo không giữ lại hình ở phần đã che.'
  },
  '글자는 되살릴 수 있습니다. 이름이나 비밀번호는 단색으로 가리세요.': {
    en: 'Text can be recovered. Cover names and passwords with Solid color.',
    ja: '文字は復元されることがあります。名前やパスワードは「単色」で隠してください。',
    'zh-Hans': '文字可以被还原。姓名或密码请用“纯色”遮盖。',
    vi: 'Chữ có thể được khôi phục. Hãy dùng “Một màu” để che tên và mật khẩu.'
  },
  '얹은 영상도 가리기<small>영상을 옮겨도 가린 자리는 따라가지 않습니다</small>': {
    en: 'Redact overlaid videos too<small>The redacted area doesn’t follow when you move a video</small>',
    ja: '重ねた動画も隠す<small>動画を移動しても、隠す場所は一緒に動きません</small>',
    'zh-Hans': '叠加的视频也遮盖<small>移动视频时，遮盖的位置不会跟着移动</small>',
    vi: 'Che cả video chồng lên<small>Khi di chuyển video, chỗ che không di chuyển theo</small>'
  },
  '얹은 영상도 가리기': { en: 'Redact overlaid videos too', ja: '重ねた動画も隠す', 'zh-Hans': '叠加的视频也遮盖', vi: 'Che cả video chồng lên' },
  '화면 가운데': { en: 'Center of the frame', ja: '画面中央', 'zh-Hans': '画面中央', vi: 'Giữa khung hình' },
  '글의 자리': { en: 'Text position', ja: '文字の位置', 'zh-Hans': '文字位置', vi: 'Vị trí chữ' },
  '작은 글': { en: 'Small text', ja: '小さな文字', 'zh-Hans': '小字', vi: 'Chữ nhỏ' },
  'Enter로 마치고, 줄은 Shift+Enter로 바꿉니다.': {
    en: 'Press Enter to finish and Shift+Enter for a new line.',
    ja: 'Enterで確定し、Shift+Enterで改行します。',
    'zh-Hans': '按 Enter 完成，按 Shift+Enter 换行。',
    vi: 'Nhấn Enter để hoàn tất, nhấn Shift+Enter để xuống dòng.'
  },
  '{tenth}초에 끝납니다.': { en: 'Ends at {tenth} sec.', ja: '{tenth}秒に終わります。', 'zh-Hans': '在第 {tenth} 秒结束。', vi: 'Kết thúc ở giây thứ {tenth}.' },
  '영상이나 그림을 여기로 끌어다 놓으세요': { en: 'Drag a video or image here', ja: '動画や画像をここにドラッグしてください', 'zh-Hans': '将视频或图片拖到这里', vi: 'Kéo thả video hoặc ảnh vào đây' },
  '옮겨진 원본': { en: 'Moved source', ja: '移動された元のファイル', 'zh-Hans': '已移动的源文件', vi: 'Tệp gốc đã bị chuyển đi' },
  '파일을 옮겼거나 이름을 바꿨으면 다시 골라 주세요. 자른 것과 넣은 것은 그대로입니다.': {
    en: 'If you moved or renamed the file, choose it again. Your cuts and additions are unchanged.',
    ja: 'ファイルを移動したり名前を変えたりした場合は、もう一度選んでください。切った部分や追加したものはそのままです。',
    'zh-Hans': '如果移动或重命名了文件，请重新选择。剪切和添加的内容不受影响。',
    vi: 'Nếu đã chuyển hoặc đổi tên tệp, hãy chọn lại. Những gì đã cắt và thêm vẫn giữ nguyên.'
  },
  '‘{name}’ 말고 {n}개 더 찾지 못했습니다': {
    en: '“{name}” and {n, plural, one {# other file} other {# other files}} weren’t found',
    ja: '「{name}」とほか{n}件が見つかりません',
    'zh-Hans': '找不到“{name}”和另外 {n} 个文件',
    vi: 'Không tìm thấy “{name}” và {n} tệp khác'
  },
  '‘{name}’ 찾지 못했습니다': { en: '“{name}” wasn’t found', ja: '「{name}」が見つかりません', 'zh-Hans': '找不到“{name}”', vi: 'Không tìm thấy “{name}”' },
  '다시 잇기': { en: 'Relink', ja: '再リンク', 'zh-Hans': '重新链接', vi: 'Liên kết lại' },
  '바뀐 원본': { en: 'Changed source', ja: '変更された元のファイル', 'zh-Hans': '已更改的源文件', vi: 'Tệp gốc đã thay đổi' },
  '마지막으로 연 뒤에 파일이 바뀌었습니다. 자른 자리와 가린 자리가 어긋나지 않았는지 살펴보세요.': {
    en: 'The file has changed since you last opened it. Check that your cuts and redactions still line up.',
    ja: '最後に開いたあとにファイルが変更されました。切った位置や隠した位置がずれていないか確認してください。',
    'zh-Hans': '文件在上次打开后已更改。请检查剪切位置和遮盖位置是否错开。',
    vi: 'Tệp đã thay đổi kể từ lần mở gần nhất. Hãy kiểm tra xem chỗ đã cắt và chỗ đã che có bị lệch không.'
  },
  '‘{name}’의 내용이 바뀌었습니다': { en: 'The contents of “{name}” have changed', ja: '「{name}」の内容が変わりました', 'zh-Hans': '“{name}”的内容已更改', vi: 'Nội dung của “{name}” đã thay đổi' },
  '처음 파일 고르기': { en: 'Choose the original file', ja: '最初のファイルを選択', 'zh-Hans': '选择最初的文件', vi: 'Chọn tệp ban đầu' },
  '이대로 쓰기': { en: 'Use as is', ja: 'このまま使う', 'zh-Hans': '直接使用', vi: 'Dùng luôn tệp này' },
  '미리 보기 준비': { en: 'Preparing preview', ja: 'プレビューを準備中', 'zh-Hans': '正在准备预览', vi: 'Đang chuẩn bị xem trước' },
  '재생이 가볍도록 작은 파일을 만들어 둡니다. 그동안에도 고칠 수 있고, 만드는 영상은 원본으로 만듭니다.': {
    en: 'A small file is being made so playback runs smoothly. You can keep editing in the meantime, and the finished video is made from the source.',
    ja: '軽く再生できるように、小さいファイルを作っています。その間も編集でき、動画は元のファイルから作成します。',
    'zh-Hans': '正在制作小文件，以便流畅播放。期间仍可编辑，最终视频会用源文件生成。',
    vi: 'Đang tạo tệp nhỏ để phát mượt hơn. Trong lúc đó vẫn sửa được, và video hoàn chỉnh được tạo từ tệp gốc.'
  },
  '미리 보기 준비 {lighting}%': { en: 'Preparing preview {lighting}%', ja: 'プレビューを準備中 {lighting}%', 'zh-Hans': '正在准备预览 {lighting}%', vi: 'Đang chuẩn bị xem trước {lighting}%' },
  '재생이 끊기지 않게 화질을 낮춰 보입니다. 만드는 영상은 그대로입니다.': {
    en: 'Quality is lowered so playback doesn’t stutter. The finished video isn’t affected.',
    ja: '再生が途切れないように画質を下げて表示しています。作成する動画には影響しません。',
    'zh-Hans': '为避免播放卡顿，已降低画质显示。生成的视频不受影响。',
    vi: 'Chất lượng hình được giảm để phát không bị giật. Video được tạo không bị ảnh hưởng.'
  },
  '가볍게 보는 중': { en: 'Lighter preview', ja: '軽い画質で表示中', 'zh-Hans': '正在以低画质预览', vi: 'Đang xem bản nhẹ' },
  '읽지 못한 프로젝트를 휴지통으로 보낼까요?': { en: 'Move the unreadable project to Trash?', ja: '読み込めなかったプロジェクトをゴミ箱に移動しますか?', 'zh-Hans': '要将无法读取的项目移到回收站吗？', vi: 'Chuyển dự án không đọc được vào Thùng rác?' },
  '‘{name}’ 프로젝트를 휴지통으로 보낼까요?': { en: 'Move the project “{name}” to Trash?', ja: 'プロジェクト「{name}」をゴミ箱に移動しますか?', 'zh-Hans': '要将项目“{name}”移到回收站吗？', vi: 'Chuyển dự án “{name}” vào Thùng rác?' },
  '자르고 넣은 것만 사라집니다. 원본 영상과 만든 영상은 지우지 않습니다.': {
    en: 'Only your cuts and additions are removed. Source videos and finished videos aren’t deleted.',
    ja: 'なくなるのは、切った部分や追加したものだけです。元の動画と作成した動画は削除しません。',
    'zh-Hans': '只会移除剪切和添加的内容。源视频和生成的视频不会被删除。',
    vi: 'Chỉ mất những gì đã cắt và thêm. Video gốc và video đã tạo không bị xóa.'
  },
  '휴지통으로': { en: 'Move to Trash', ja: 'ゴミ箱に移動', 'zh-Hans': '移到回收站', vi: 'Chuyển vào Thùng rác' },
  '고칠 영상을 열어 주세요': { en: 'Open a video to edit', ja: '編集する動画を開いてください', 'zh-Hans': '请打开要编辑的视频', vi: 'Mở video cần dựng' },
  '여기로 끌어다 놓아도 됩니다. 여럿을 놓으면 차례로 이어 붙입니다. 원본 파일은 바뀌지 않습니다.': {
    en: 'You can also drag videos here. Several videos are joined in order. The source files don’t change.',
    ja: 'ここにドラッグしても開けます。複数をドロップすると、順番につなぎ合わせます。元のファイルは変わりません。',
    'zh-Hans': '也可以拖到这里。拖入多个视频时会按顺序拼接。源文件不会改变。',
    vi: 'Cũng có thể kéo thả vào đây. Nếu thả nhiều video, chúng sẽ được ghép nối theo thứ tự. Tệp gốc không bị thay đổi.'
  },
  '바로 녹화하기': { en: 'Record now', ja: '今すぐ録画', 'zh-Hans': '立即录屏', vi: 'Quay ngay' },
  '최근 프로젝트': { en: 'Recent projects', ja: '最近のプロジェクト', 'zh-Hans': '最近的项目', vi: 'Dự án gần đây' },
  '더 새로운 버전에서 만들었습니다': { en: 'Made with a newer version', ja: 'より新しいバージョンで作成されました', 'zh-Hans': '由更新的版本创建', vi: 'Được tạo bằng phiên bản mới hơn' },
  '파일이 상했거나 다른 프로그램이 쥐고 있습니다': {
    en: 'The file is damaged or in use by another program',
    ja: 'ファイルが破損しているか、別のプログラムが使用中です',
    'zh-Hans': '文件已损坏，或正被其他程序占用',
    vi: 'Tệp bị hỏng hoặc đang được chương trình khác dùng'
  },
  '원본이 옮겨졌습니다': { en: 'The source has been moved', ja: '元のファイルが移動されました', 'zh-Hans': '源文件已被移动', vi: 'Tệp gốc đã bị chuyển đi' },
  '자막 모양: {name}': { en: 'Caption style: {name}', ja: '字幕のスタイル: {name}', 'zh-Hans': '字幕样式：{name}', vi: 'Kiểu phụ đề: {name}' },
  '자막 모양 견본': { en: 'Caption style samples', ja: '字幕スタイルの見本', 'zh-Hans': '字幕样式示例', vi: 'Mẫu kiểu phụ đề' },
  '바로': { en: 'Instantly', ja: 'すぐに', 'zh-Hans': '直接出现', vi: 'Ngay lập tức' },
  '자막이 나타나는 모습': { en: 'How captions appear', ja: '字幕の現れ方', 'zh-Hans': '字幕出现方式', vi: 'Cách phụ đề xuất hiện' },
  '자막 나타나기: {name}': { en: 'How captions appear: {name}', ja: '字幕の現れ方: {name}', 'zh-Hans': '字幕出现方式：{name}', vi: 'Cách phụ đề xuất hiện: {name}' },
  '자막@@문장 속': { en: 'captions', ja: '字幕', 'zh-Hans': '字幕', vi: 'phụ đề' },
  '모든 자막@@문장 속': { en: 'all captions', ja: 'すべての字幕', 'zh-Hans': '所有字幕', vi: 'tất cả phụ đề' },
  '글@@문장 속': { en: 'text', ja: '文字', 'zh-Hans': '文字', vi: 'chữ' },
  '모든 제목과 마무리 글@@문장 속': { en: 'all titles and closing text', ja: 'すべてのタイトルと締めの文字', 'zh-Hans': '所有标题和结尾文字', vi: 'tất cả tiêu đề và chữ kết thúc' },
  '이 {one}만 다르게': { en: 'Change only this one ({one})', ja: 'この{one}だけ変える', 'zh-Hans': '仅更改此{one}', vi: 'Chỉ đổi riêng mục này ({one})' },
  '다른 {one}은 바뀌지 않습니다': { en: 'Other {one} won’t change', ja: 'ほかの{one}は変わりません', 'zh-Hans': '其他{one}不会改变', vi: 'Các mục {one} khác không thay đổi' },
  '지금은 {all}이 함께 바뀝니다': { en: 'Changes apply to {all}', ja: '今は{all}が一緒に変わります', 'zh-Hans': '当前会同时更改{all}', vi: 'Thay đổi sẽ áp dụng cho {all}' },
  '{all}과 같게': { en: 'Match {all}', ja: '{all}と同じにする', 'zh-Hans': '与{all}保持一致', vi: 'Giống với {all}' },
  '{all}을 이 모양으로': { en: 'Apply this style to {all}', ja: '{all}をこのスタイルに', 'zh-Hans': '将{all}改为此样式', vi: 'Áp dụng kiểu này cho {all}' },
  '고딕': { en: 'Sans serif', ja: 'ゴシック体', 'zh-Hans': '黑体', vi: 'Chữ không chân' },
  '앱에 든 글씨체': { en: 'Fonts in the app', ja: 'アプリ内蔵のフォント', 'zh-Hans': '应用自带的字体', vi: 'Phông chữ có sẵn trong ứng dụng' },
  '이 PC의 글꼴': { en: 'Fonts on this computer', ja: 'このパソコンのフォント', 'zh-Hans': '这台电脑的字体', vi: 'Phông chữ trên máy tính này' },
  '글씨체': { en: 'Font', ja: 'フォント', 'zh-Hans': '字体', vi: 'Phông chữ' },
  '이 글꼴이 없는 PC에서는 기본 글씨체로 보입니다.': {
    en: 'On computers without this font, the default font is used.',
    ja: 'このフォントがないパソコンでは、標準のフォントで表示されます。',
    'zh-Hans': '在没有此字体的电脑上，会以默认字体显示。',
    vi: 'Trên máy tính không có phông này, chữ sẽ hiện bằng phông mặc định.'
  },
  '글자색': { en: 'Text color', ja: '文字の色', 'zh-Hans': '文字颜色', vi: 'Màu chữ' },
  '글씨': { en: 'Text', ja: '文字', 'zh-Hans': '文字', vi: 'Chữ' },
  '자막 크기': { en: 'Caption size', ja: '字幕のサイズ', 'zh-Hans': '字幕大小', vi: 'Cỡ phụ đề' },
  '바탕과 자리': { en: 'Background and position', ja: '背景と位置', 'zh-Hans': '背景与位置', vi: 'Nền và vị trí' },
  '자막 바탕': { en: 'Caption background', ja: '字幕の背景', 'zh-Hans': '字幕背景', vi: 'Nền phụ đề' },
  '{BACK_NAMES} 색': { en: '{BACK_NAMES} color', ja: '{BACK_NAMES}の色', 'zh-Hans': '{BACK_NAMES}颜色', vi: 'Màu của {BACK_NAMES}' },
  '바탕이 없으면 밝은 화면에서 흰 글자가 보이지 않을 수 있습니다.': {
    en: 'Without a background, white text may be hard to see on bright scenes.',
    ja: '背景がないと、明るい画面で白い文字が見えないことがあります。',
    'zh-Hans': '如果没有背景，在明亮的画面上可能看不清白色文字。',
    vi: 'Nếu không có nền, chữ trắng có thể khó thấy trên khung hình sáng.'
  },
  '자막 자리': { en: 'Caption position', ja: '字幕の位置', 'zh-Hans': '字幕位置', vi: 'Vị trí phụ đề' },
  '글씨체와 색': { en: 'Font and color', ja: 'フォントと色', 'zh-Hans': '字体与颜色', vi: 'Phông chữ và màu' },
  '판 색': { en: 'Box color', ja: 'ボックスの色', 'zh-Hans': '底框颜色', vi: 'Màu khung nền' },
  '말하는 낱말: {name}': { en: 'Spoken word: {name}', ja: '話している単語: {name}', 'zh-Hans': '正在说的词：{name}', vi: 'Từ đang nói: {name}' },
  '낱말의 색': { en: 'Word color', ja: '単語の色', 'zh-Hans': '词的颜色', vi: 'Màu của từ' },
  '말하는 때는 자막의 길이를 글자 수로 나누어 어림합니다.': {
    en: 'Word timing is estimated by dividing the caption’s length by its number of characters.',
    ja: '話すタイミングは、字幕の長さを文字数で割って推定します。',
    'zh-Hans': '说话时间按字幕时长除以字数估算。',
    vi: 'Thời điểm của từng từ được ước tính bằng cách chia độ dài phụ đề cho số ký tự.'
  },
  ' 움직임을 줄여 두어 트는 동안에는 색만 바뀌고, 만든 영상에서는 고른 모양대로 움직입니다.': {
    en: ' Motion is reduced, so only the color changes during playback. The finished video moves the way you chose.',
    ja: '動きを減らす設定のため、再生中は色だけが変わります。作成した動画では、選んだとおりに動きます。',
    'zh-Hans': '由于开启了减弱动态效果，播放时只有颜色变化。生成的视频会按所选样式显示动态。',
    vi: ' Đang giảm chuyển động nên khi phát chỉ có màu thay đổi. Trong video được tạo, từ sẽ chuyển động theo kiểu đã chọn.'
  }
} as const satisfies TextTable
