import type { TextTable } from '.'

export default {
  '프로젝트의 번호가 맞지 않습니다.': { en: 'The project number doesn’t match.', ja: 'プロジェクトの番号が合いません。', 'zh-Hans': '项目编号不匹配。', vi: 'Số của dự án không khớp.' },
  '프로젝트를 찾지 못했습니다. 지웠거나 옮긴 것 같습니다.': {
    en: 'The project wasn’t found. It may have been moved or deleted.',
    ja: 'プロジェクトが見つかりません。移動または削除された可能性があります。',
    'zh-Hans': '找不到项目，可能已被移动或删除。',
    vi: 'Không tìm thấy dự án. Có thể dự án đã được chuyển đi hoặc bị xóa.'
  },
  '영상 작업자가 멈췄습니다.': { en: 'Video processing stopped.', ja: '動画の処理が停止しました。', 'zh-Hans': '视频处理程序已停止。', vi: 'Phần xử lý video đã dừng.' },
  '닫혔습니다.': { en: 'Closed.', ja: '閉じました。', 'zh-Hans': '已关闭。', vi: 'Đã đóng.' },
  '검은 화면': { en: 'Dip to black', ja: '黒画面', 'zh-Hans': '黑场', vi: 'Màn hình đen' },
  '밀어내기': { en: 'Push', ja: '押し出し', 'zh-Hans': '推入', vi: 'Đẩy' },
  '닦아내기': { en: 'Wipe', ja: 'ワイプ', 'zh-Hans': '擦除', vi: 'Quét' },
  '원 열기': { en: 'Circle open', ja: '円形に開く', 'zh-Hans': '圆形展开', vi: 'Mở vòng tròn' },
  '다가가기': { en: 'Move closer', ja: '近づく', 'zh-Hans': '推近', vi: 'Tiến lại gần' },
  '뒤집기': { en: 'Flip', ja: '裏返す', 'zh-Hans': '翻转', vi: 'Lật' },
  '흐려지기': { en: 'Blur through', ja: 'ぼけて切り替え', 'zh-Hans': '模糊过渡', vi: 'Nhòe dần' },
  '격자': { en: 'Grid', ja: '格子', 'zh-Hans': '网格', vi: 'Lưới' },
  '접기@@전환': { en: 'Fold', ja: '折りたたみ', 'zh-Hans': '折叠', vi: 'Gấp' },
  '물결': { en: 'Ripple', ja: '波紋', 'zh-Hans': '波纹', vi: 'Gợn sóng' },
  '셰이더': { en: 'Shader', ja: 'シェーダー', 'zh-Hans': '着色器', vi: 'Shader' },
  '내보낼 영상이 없습니다.': { en: 'There’s no video to export.', ja: 'エクスポートする動画がありません。', 'zh-Hans': '没有可导出的视频。', vi: 'Không có video để xuất.' },
  '이 컴퓨터에서는 영상에 소리를 넣을 수 없습니다.': { en: 'This computer can’t add sound to videos.', ja: 'このパソコンでは動画に音を入れられません。', 'zh-Hans': '这台电脑无法在视频中加入声音。', vi: 'Máy tính này không đưa được âm thanh vào video.' },
  '원본에서 장면을 읽지 못했습니다.': { en: 'Couldn’t read a frame from the source.', ja: '元の動画から場面を読み取れませんでした。', 'zh-Hans': '无法从源视频读取画面。', vi: 'Không đọc được khung hình từ video gốc.' },
  '원본을 찾지 못했습니다.': { en: 'The source file wasn’t found.', ja: '元のファイルが見つかりません。', 'zh-Hans': '找不到源文件。', vi: 'Không tìm thấy tệp gốc.' },
  '읽을 수 없는 그림입니다.': { en: 'This image can’t be read.', ja: '読み取れない画像です。', 'zh-Hans': '无法读取此图片。', vi: 'Không đọc được ảnh này.' },
  '길이가 없는 파일입니다.': { en: 'This file has no length.', ja: '長さのないファイルです。', 'zh-Hans': '此文件没有时长。', vi: 'Tệp này không có độ dài.' },
  '자막 판': { en: 'Caption panel', ja: '字幕パネル', 'zh-Hans': '字幕面板', vi: 'Bảng phụ đề' },
  '찾기 닫기': { en: 'Close search', ja: '検索を閉じる', 'zh-Hans': '关闭查找', vi: 'Đóng tìm kiếm' },
  '고른 <s>자막 하나</s>에 적용됩니다': { en: 'Applies to the <s>selected caption</s>', ja: '選択中の<s>字幕1つ</s>に適用されます', 'zh-Hans': '应用于所选的<s>一条字幕</s>', vi: 'Áp dụng cho <s>phụ đề đã chọn</s>' },
  '<s>모든 자막</s>에 적용됩니다': { en: 'Applies to <s>all captions</s>', ja: '<s>すべての字幕</s>に適用します', 'zh-Hans': '应用于<s>所有字幕</s>', vi: 'Áp dụng cho <s>tất cả phụ đề</s>' },
  '모든 자막에 적용됩니다': { en: 'Applies to all captions', ja: 'すべての字幕に適用します', 'zh-Hans': '应用于所有字幕', vi: 'Áp dụng cho tất cả phụ đề' },
  '자막을 고르면 글씨체, 크기, 색, 자리를 오른쪽 판에서 고치고, 그 자막만 다르게 할 수 있습니다.': {
    en: 'Select a caption to change its font, size, color and position in the right panel. You can also make just that caption different.',
    ja: '字幕を選ぶと、フォント、サイズ、色、位置を右のパネルで変更でき、その字幕だけを変えることもできます。',
    'zh-Hans': '选择字幕后，可在右侧面板中修改字体、大小、颜色和位置，也可以只更改这一条字幕。',
    vi: 'Chọn một phụ đề để đổi phông chữ, kích thước, màu và vị trí trong bảng bên phải. Bạn cũng có thể đổi riêng phụ đề đó.'
  },
  '재생 자리에': { en: 'Add at playhead', ja: '再生位置に追加', 'zh-Hans': '在播放头处添加', vi: 'Thêm tại vị trí phát' },
  'SRT나 VTT 파일을 가져옵니다': { en: 'Imports an SRT or VTT file', ja: 'SRTまたはVTTファイルをインポートします', 'zh-Hans': '导入 SRT 或 VTT 文件', vi: 'Nhập tệp SRT hoặc VTT' },
  '자막만 SRT 파일로 저장합니다': { en: 'Saves only the captions as an SRT file', ja: '字幕だけをSRTファイルに保存します', 'zh-Hans': '仅将字幕保存为 SRT 文件', vi: 'Chỉ lưu phụ đề thành tệp SRT' },
  '자막이 없습니다. 재생 자리에 쓰거나, 자막 파일(SRT, VTT)을 가져오세요.': {
    en: 'There are no captions. Write one at the playhead, or import a caption file (SRT, VTT).',
    ja: '字幕がありません。再生位置に書くか、字幕ファイル (SRT、VTT) をインポートしてください。',
    'zh-Hans': '没有字幕。请在播放头处输入，或导入字幕文件（SRT、VTT）。',
    vi: 'Chưa có phụ đề. Hãy viết tại vị trí phát hoặc nhập tệp phụ đề (SRT, VTT).'
  },
  '{clock} 자막': { en: 'Caption at {clock}', ja: '{clock}の字幕', 'zh-Hans': '{clock} 的字幕', vi: 'Phụ đề lúc {clock}' },
  '자막 고치기': { en: 'Edit caption', ja: '字幕を編集', 'zh-Hans': '修改字幕', vi: 'Sửa phụ đề' },
  '빈 자막 지우기': { en: 'Delete empty caption', ja: '空の字幕を削除', 'zh-Hans': '删除空字幕', vi: 'Xóa phụ đề trống' },
  '바꿀 말 (비우면 지웁니다)': { en: 'Replace with (leave empty to delete)', ja: '置換後の文字列 (空にすると削除)', 'zh-Hans': '替换为（留空则删除）', vi: 'Thay bằng (để trống để xóa)' },
  '앞의 것': { en: 'Previous match', ja: '前へ', 'zh-Hans': '上一个', vi: 'Kết quả trước' },
  '다음 것': { en: 'Next match', ja: '次へ', 'zh-Hans': '下一个', vi: 'Kết quả tiếp theo' },
  '큰 글': { en: 'Large text', ja: '大きな文字', 'zh-Hans': '大字', vi: 'Chữ lớn' },
  '화살표와 글': { en: 'Arrow and text', ja: '矢印と文字', 'zh-Hans': '箭头与文字', vi: 'Mũi tên và chữ' },
  '누르면 재생 자리에 들어가고, 바로 고쳐 쓸 수 있습니다.': {
    en: 'Click to add at the playhead, then edit right away.',
    ja: 'クリックすると再生位置に入り、すぐに書き換えられます。',
    'zh-Hans': '点按后会添加到播放头处，并可立即修改。',
    vi: 'Nhấn để thêm vào vị trí phát rồi sửa ngay được.'
  },
  '들어오기': { en: 'Slide in', ja: 'スライドイン', 'zh-Hans': '滑入', vi: 'Trượt vào' },
  '비밀번호나 이름은 흐림이나 모자이크 대신 가리기로 덮으세요. 흐리게 한 글자는 되살릴 수 있습니다.': {
    en: 'Cover passwords and names with Redact instead of Blur or Mosaic. Blurred text can be recovered.',
    ja: 'パスワードや名前は、「ぼかし」や「モザイク」ではなく「隠す」で覆ってください。ぼかした文字は復元されることがあります。',
    'zh-Hans': '密码或姓名请用“遮盖”覆盖，不要用“模糊”或“马赛克”。模糊的文字可以被还原。',
    vi: 'Hãy che mật khẩu và tên bằng “Che” thay vì “Làm mờ” hay “Khảm”. Chữ bị làm mờ có thể được khôi phục.'
  },
  '따뜻하게': { en: 'Warm', ja: '暖色', 'zh-Hans': '暖色', vi: 'Ấm' },
  '차갑게': { en: 'Cool', ja: '寒色', 'zh-Hans': '冷色', vi: 'Lạnh' },
  '먼저 영상을 넣으세요. 고른 조각이나 재생 자리의 영상에 효과를 겁니다.': {
    en: 'Add a video first. Effects apply to the selected clip or the video at the playhead.',
    ja: '先に動画を入れてください。選択したクリップか、再生位置の動画に効果をかけます。',
    'zh-Hans': '请先添加视频。效果会应用到所选片段或播放头处的视频。',
    vi: 'Hãy thêm video trước. Hiệu ứng áp dụng cho đoạn phim đã chọn hoặc video tại vị trí phát.'
  },
  '{what} 빼기': { en: 'Remove {what}', ja: '{what}を外す', 'zh-Hans': '移除{what}', vi: 'Gỡ bỏ {what}' },
  '<s>‘{name}’</s>에 겁니다': { en: 'Applies to <s>“{name}”</s>', ja: '<s>「{name}」</s>に適用します', 'zh-Hans': '应用于<s>“{name}”</s>', vi: 'Áp dụng cho <s>“{name}”</s>' },
  '여럿을 함께 걸 수 있습니다. 세기는 오른쪽 판에서 고칩니다.': {
    en: 'You can combine several. Adjust the strength in the right panel.',
    ja: '複数を同時にかけられます。強さは右のパネルで変更します。',
    'zh-Hans': '可以同时应用多种效果。强度在右侧面板中调整。',
    vi: 'Có thể dùng nhiều hiệu ứng cùng lúc. Chỉnh cường độ trong bảng bên phải.'
  },
  '넣을 것': { en: 'Things to add', ja: '追加するもの', 'zh-Hans': '可添加的内容', vi: 'Mục có thể thêm' },
  '목소리나 배경음 파일을 넣으면 여기에서 크기를 맞춥니다.': {
    en: 'Add a voice or background music file to adjust its volume here.',
    ja: '音声やBGMのファイルを入れると、ここで音量を調整できます。',
    'zh-Hans': '添加人声或背景音乐文件后，可在这里调整音量。',
    vi: 'Thêm tệp giọng nói hoặc nhạc nền để chỉnh âm lượng ở đây.'
  },
  '소리 넣기': { en: 'Add sound', ja: '音を追加', 'zh-Hans': '添加声音', vi: 'Thêm âm thanh' },
  '영상의 소리': { en: 'Video sound', ja: '動画の音', 'zh-Hans': '视频声音', vi: 'Âm thanh của video' },
  '영상 소리의 크기': { en: 'Video volume', ja: '動画の音量', 'zh-Hans': '视频音量', vi: 'Âm lượng video' },
  '조각마다 크기가 다릅니다. 여기서 바꾸면 모두 같아집니다.': {
    en: 'The clips have different volumes. Changing it here makes them all the same.',
    ja: 'クリップごとに音量が異なります。ここで変えると、すべて同じになります。',
    'zh-Hans': '各片段的音量不同。在这里更改后会全部统一。',
    vi: 'Các đoạn phim có âm lượng khác nhau. Đổi ở đây sẽ làm tất cả giống nhau.'
  },
  '소리의 크기': { en: 'Volume', ja: '音量', 'zh-Hans': '音量', vi: 'Âm lượng' },
  '말할 때 줄이기<small>다른 소리가 나는 동안 4분의 1로 줄입니다</small>': {
    en: 'Lower during speech<small>Drops to a quarter while other sounds play</small>',
    ja: '話している間は下げる<small>ほかの音が鳴っている間、4分の1に下げます</small>',
    'zh-Hans': '说话时降低<small>有其他声音时降到四分之一</small>',
    vi: 'Giảm khi có tiếng nói<small>Giảm còn một phần tư trong lúc có âm thanh khác</small>'
  },
  '{name} 말할 때 줄이기': { en: 'Lower {name} during speech', ja: '話している間は{name}を下げる', 'zh-Hans': '说话时降低{name}', vi: 'Giảm {name} khi có tiếng nói' },
  '말할 때 줄이기': { en: 'Lower during speech', ja: '話している間は下げる', 'zh-Hans': '说话时降低', vi: 'Giảm khi có tiếng nói' },
  '영상, 그림, 소리 파일을 가져오거나 창에 끌어다 놓으세요.': {
    en: 'Import video, image or sound files, or drag them into the window.',
    ja: '動画、画像、音のファイルをインポートするか、ウィンドウにドラッグしてください。',
    'zh-Hans': '请导入视频、图片或声音文件，或将其拖到窗口中。',
    vi: 'Hãy nhập tệp video, ảnh, âm thanh hoặc kéo thả vào cửa sổ.'
  },
  '누르면 재생 자리에 놓입니다. 영상과 그림은 영상 위에 얹고, 소리는 ‘설명’에 놓습니다. 원래 파일은 바꾸지 않습니다.': {
    en: 'Click to place it at the playhead. Videos and images go on top of the video, and sound goes on the “Narration” track. The original files don’t change.',
    ja: 'クリックすると再生位置に置かれます。動画と画像は動画の上に重ね、音は「ナレーション」に置きます。元のファイルは変更しません。',
    'zh-Hans': '点按后会放到播放头处。视频和图片叠加在视频上方，声音放在“旁白”轨道。原文件不会改变。',
    vi: 'Nhấn để đặt vào vị trí phát. Video và ảnh được chồng lên video, còn âm thanh nằm ở rãnh “Lời thuyết minh”. Tệp gốc không bị thay đổi.'
  },
  '소리를 넣었습니다. 영상도 넣어 주세요.': { en: 'Sound added. Add a video too.', ja: '音を追加しました。動画も入れてください。', 'zh-Hans': '已添加声音。请再添加视频。', vi: 'Đã thêm âm thanh. Hãy thêm cả video.' },
  '얹기': { en: 'Overlay', ja: '重ねる', 'zh-Hans': '叠加', vi: 'Chồng lên' },
  '재생 자리에 목소리로': { en: 'As voice at the playhead', ja: '再生位置に音声として', 'zh-Hans': '作为人声放到播放头处', vi: 'Làm giọng nói tại vị trí phát' },
  '처음부터 배경음으로': { en: 'As background music from the start', ja: '最初からBGMとして', 'zh-Hans': '作为背景音乐从头播放', vi: 'Làm nhạc nền từ đầu' },
  '배경음 넣기': { en: 'Add background music', ja: 'BGMを追加', 'zh-Hans': '添加背景音乐', vi: 'Thêm nhạc nền' },
  '영상 위에 얹기': { en: 'Overlay on the video', ja: '動画の上に重ねる', 'zh-Hans': '叠加到视频上', vi: 'Chồng lên video' },
  '재생 자리에 끼워 넣기': { en: 'Insert at the playhead', ja: '再生位置に挿入', 'zh-Hans': '插入到播放头位置', vi: 'Chèn vào vị trí phát' },
  '끼워 넣기': { en: 'Insert', ja: '挿入', 'zh-Hans': '插入', vi: 'Chèn' },
  '맨 뒤에 이어 붙이기': { en: 'Join at the end', ja: '最後につなぐ', 'zh-Hans': '接到末尾', vi: 'Nối vào cuối' },
  '재료 빼기': { en: 'Remove media', ja: '素材を外す', 'zh-Hans': '移除素材', vi: 'Gỡ bỏ tư liệu' },
  '{name} 놓을 곳': { en: 'Where to put {name}', ja: '{name}を置く場所', 'zh-Hans': '{name} 的放置位置', vi: 'Chỗ đặt {name}' },
  '전환은 이어 붙인 자리에 넣습니다. 영상을 하나 더 이어 붙이거나, 재생 자리에서 나누세요({keyOf}).': {
    en: 'Transitions go where clips are joined. Join another video, or split at the playhead ({keyOf}).',
    ja: 'トランジションはクリップのつなぎ目に入れます。動画をもう1つつなぐか、再生位置で分割してください ({keyOf})。',
    'zh-Hans': '转场添加在片段的衔接处。请再接入一段视频，或在播放头处分割（{keyOf}）。',
    vi: 'Chuyển cảnh nằm ở chỗ nối giữa các đoạn phim. Hãy nối thêm một video hoặc tách tại vị trí phát ({keyOf}).'
  },
  '앞 이음매': { en: 'Previous join', ja: '前のつなぎ目', 'zh-Hans': '上一个衔接处', vi: 'Chỗ nối trước' },
  '뒤 이음매': { en: 'Next join', ja: '次のつなぎ目', 'zh-Hans': '下一个衔接处', vi: 'Chỗ nối tiếp theo' },
  '이 컴퓨터에는 그래픽 카드가 없어 ‘{name}’로 나옵니다': {
    en: 'This computer has no graphics card, so “{name}” is used instead',
    ja: 'このパソコンにはグラフィックカードがないため、「{name}」になります',
    'zh-Hans': '这台电脑没有显卡，将以“{name}”代替',
    vi: 'Máy tính này không có card đồ họa nên sẽ dùng “{name}” thay thế'
  },
  '전환 길이': { en: 'Transition length', ja: 'トランジションの長さ', 'zh-Hans': '转场时长', vi: 'Độ dài chuyển cảnh' },
  '모든 이음매에 전환': { en: 'Transition at all joins', ja: 'すべてのつなぎ目にトランジション', 'zh-Hans': '在所有衔接处添加转场', vi: 'Chuyển cảnh ở mọi chỗ nối' },
  '모든 이음매에': { en: 'At all joins', ja: 'すべてのつなぎ目に', 'zh-Hans': '应用到所有衔接处', vi: 'Cho mọi chỗ nối' },
  '전환 빼기': { en: 'Remove transition', ja: 'トランジションを外す', 'zh-Hans': '移除转场', vi: 'Gỡ bỏ chuyển cảnh' },
  '전환 모두 빼기': { en: 'Remove all transitions', ja: 'トランジションをすべて外す', 'zh-Hans': '移除所有转场', vi: 'Gỡ bỏ mọi chuyển cảnh' },
  '넣은 전환 {others}개 모두 빼기': {
    en: 'Remove {others, plural, one {# transition} other {all # transitions}}',
    ja: '追加したトランジション{others}件をすべて外す',
    'zh-Hans': '移除已添加的全部 {others} 个转场',
    vi: 'Gỡ bỏ cả {others} chuyển cảnh đã thêm'
  },
  '전환하는 동안 앞 장면은 마지막 모습으로 멈춰 있습니다. 가린 것은 전환 중에도 가려집니다.': {
    en: 'During a transition, the outgoing clip freezes on its last frame. Redacted areas stay hidden during transitions too.',
    ja: 'トランジションの間、前の場面は最後のフレームで止まります。隠した部分はトランジション中も隠れたままです。',
    'zh-Hans': '转场过程中，前一个画面会停在最后一帧。被遮盖的部分在转场中也保持遮盖。',
    vi: 'Trong lúc chuyển cảnh, cảnh trước dừng ở khung hình cuối. Phần đã che vẫn được che trong khi chuyển cảnh.'
  },
  '전환': { en: 'Transitions', ja: 'トランジション', 'zh-Hans': '转场', vi: 'Chuyển cảnh' },
  '이렇게 보여요': { en: 'It looks like this', ja: 'こんなふうに見えます', 'zh-Hans': '看起来是这样', vi: 'Trông như thế này' },
  '{when} 녹화': { en: 'Recording {when}', ja: '{when}の録画', 'zh-Hans': '{when}的录屏', vi: 'Bản quay {when}' },
  '새 동영상': { en: 'New video', ja: '新しい動画', 'zh-Hans': '新建视频', vi: 'Video mới' },
  '넣을 줄이 없습니다.': { en: 'There’s no track to add it to.', ja: '入れるトラックがありません。', 'zh-Hans': '没有可放入的轨道。', vi: 'Không có rãnh để thêm vào.' },
  '영상 {n}': { en: 'Video {n}', ja: '動画 {n}', 'zh-Hans': '视频 {n}', vi: 'Video {n}' },
  '소리 {n}': { en: 'Sound {n}', ja: '音 {n}', 'zh-Hans': '声音 {n}', vi: 'Âm thanh {n}' },
  '영상 조각을 찾지 못했습니다.': { en: 'The video clip wasn’t found.', ja: '動画クリップが見つかりません。', 'zh-Hans': '找不到视频片段。', vi: 'Không tìm thấy đoạn phim.' },
  '이 프로젝트에 없는 재료입니다. 파일을 먼저 가져오세요.': {
    en: 'This media isn’t in the project. Import the file first.',
    ja: 'このプロジェクトにない素材です。先にファイルをインポートしてください。',
    'zh-Hans': '此项目中没有这个素材。请先导入文件。',
    vi: 'Tư liệu này không có trong dự án. Hãy nhập tệp trước.'
  },
  '색 짙기': { en: 'Color intensity', ja: '色の濃さ', 'zh-Hans': '颜色浓度', vi: 'Độ đậm màu' },
  '색 온도': { en: 'Color temperature', ja: '色温度', 'zh-Hans': '色温', vi: 'Nhiệt độ màu' },
  '어긋난 색': { en: 'Color split', ja: '色ずれ', 'zh-Hans': '色彩错位', vi: 'Lệch màu' },
  '흔들림': { en: 'Shake', ja: '揺れ', 'zh-Hans': '抖动', vi: 'Rung lắc' },
  '둥근 모서리': { en: 'Rounded corners', ja: '角丸', 'zh-Hans': '圆角', vi: 'Bo góc' },
  '영상 1': { en: 'Video 1', ja: '動画 1', 'zh-Hans': '视频 1', vi: 'Video 1' },
  '설명@@소리 줄': { en: 'Narration', ja: 'ナレーション', 'zh-Hans': '旁白', vi: 'Lời thuyết minh' },
  '재료를 찾지 못했습니다.': { en: 'The media wasn’t found.', ja: '素材が見つかりません。', 'zh-Hans': '找不到素材。', vi: 'Không tìm thấy tư liệu.' },
  '주 트랙이 하나가 아님': { en: 'Not exactly one main track', ja: 'メイントラックが1つではない', 'zh-Hans': '主轨道数量不是一个', vi: 'Không có đúng một rãnh chính' },
  '{where}: 번호가 겹침': { en: '{where}: duplicate number', ja: '{where}: 番号が重複', 'zh-Hans': '{where}：编号重复', vi: '{where}: trùng số' },
  '{where}: 장에 맞지 않음': { en: '{where}: not aligned to a frame', ja: '{where}: フレームに合っていない', 'zh-Hans': '{where}：未与帧对齐', vi: '{where}: không khớp với khung hình' },
  '{where}: 차례가 어긋남': { en: '{where}: wrong order', ja: '{where}: 順番が正しくない', 'zh-Hans': '{where}：顺序错误', vi: '{where}: sai thứ tự' },
  '{where}: 앞 조각과 겹침': { en: '{where}: overlaps the previous clip', ja: '{where}: 前のクリップと重なっている', 'zh-Hans': '{where}：与前一个片段重叠', vi: '{where}: chồng lên đoạn phim trước' },
  '{where}: 빈틈': { en: '{where}: gap', ja: '{where}: すき間がある', 'zh-Hans': '{where}：有空隙', vi: '{where}: có khoảng trống' },
  '{where}: 재료가 없음': { en: '{where}: media missing', ja: '{where}: 素材がない', 'zh-Hans': '{where}：缺少素材', vi: '{where}: thiếu tư liệu' },
  '{where}: 원본보다 김': { en: '{where}: longer than the source', ja: '{where}: 元のファイルより長い', 'zh-Hans': '{where}：比源文件长', vi: '{where}: dài hơn tệp gốc' },
  '{where}: 전환을 둘 수 없음': { en: '{where}: a transition can’t go here', ja: '{where}: トランジションを置けない', 'zh-Hans': '{where}：无法放置转场', vi: '{where}: không đặt được chuyển cảnh' },
  '{where}: 소리의 앞뒤가 조각보다 김': {
    en: '{where}: sound fades are longer than the clip',
    ja: '{where}: 音のフェードがクリップより長い',
    'zh-Hans': '{where}：声音的淡入淡出比片段长',
    vi: '{where}: phần tăng giảm âm thanh dài hơn đoạn phim'
  },
  '{where}: 그림의 앞뒤가 조각보다 김': {
    en: '{where}: picture fades are longer than the clip',
    ja: '{where}: 映像のフェードがクリップより長い',
    'zh-Hans': '{where}：画面的淡入淡出比片段长',
    vi: '{where}: phần hiện và mất dần của hình dài hơn đoạn phim'
  },
  '윤곽선': { en: 'Outline', ja: '縁取り', 'zh-Hans': '描边', vi: 'Viền' },
  '강조색 띠': { en: 'Accent bar', ja: 'アクセントカラーの帯', 'zh-Hans': '强调色色带', vi: 'Dải màu nhấn' },
  '밝은 판': { en: 'Light box', ja: '明るいボックス', 'zh-Hans': '浅色底框', vi: 'Khung sáng' },
  '큰 글씨': { en: 'Large text', ja: '大きな文字', 'zh-Hans': '大字', vi: 'Chữ lớn' },
  '손글씨': { en: 'Handwriting', ja: '手書き', 'zh-Hans': '手写体', vi: 'Chữ viết tay' },
  '명조': { en: 'Serif', ja: '明朝体', 'zh-Hans': '宋体', vi: 'Chữ có chân' },
  '판': { en: 'Box', ja: 'ボックス', 'zh-Hans': '底框', vi: 'Khung nền' },
  '말한 데까지': { en: 'Words spoken so far', ja: '話したところまで', 'zh-Hans': '已说的部分', vi: 'Đến chỗ đã nói' },
  '민트': { en: 'Mint', ja: 'ミント', 'zh-Hans': '薄荷绿', vi: 'Xanh bạc hà' },
  '산호': { en: 'Coral', ja: 'コーラル', 'zh-Hans': '珊瑚色', vi: 'San hô' },
  '둥근 글씨': { en: 'Rounded', ja: '丸文字', 'zh-Hans': '圆体', vi: 'Chữ tròn' },
  '주아': { en: 'Jua', ja: 'Jua', 'zh-Hans': 'Jua', vi: 'Jua' },
  '굵은 제목': { en: 'Heavy title', ja: '太い見出し', 'zh-Hans': '粗体标题', vi: 'Tiêu đề đậm' },
  '검은고딕': { en: 'Black Han Sans', ja: 'Black Han Sans', 'zh-Hans': 'Black Han Sans', vi: 'Black Han Sans' },
  '감자꽃': { en: 'Gamja Flower', ja: 'Gamja Flower', 'zh-Hans': 'Gamja Flower', vi: 'Gamja Flower' },
  '고운바탕': { en: 'Gowun Batang', ja: 'Gowun Batang', 'zh-Hans': 'Gowun Batang', vi: 'Gowun Batang' },
  '띠': { en: 'Bar', ja: '帯', 'zh-Hans': '色带', vi: 'Dải' },
  '{x}초': { en: '{x} sec', ja: '{x}秒', 'zh-Hans': '{x} 秒', vi: '{x} giây' },
  '나눌 곳이 없습니다. 재생 자리를 영상 위로 옮기세요.': {
    en: 'There’s nothing to split here. Move the playhead over a video.',
    ja: '分割できる場所がありません。再生位置を動画の上に移動してください。',
    'zh-Hans': '没有可分割的位置。请将播放头移到视频上。',
    vi: 'Không có chỗ để tách. Hãy chuyển vị trí phát vào trong video.'
  },
  '앞 잘라내기': { en: 'Trim start', ja: '前をトリミング', 'zh-Hans': '修剪开头', vi: 'Cắt phần đầu' },
  '뒤 잘라내기': { en: 'Trim end', ja: '後ろをトリミング', 'zh-Hans': '修剪结尾', vi: 'Cắt phần cuối' },
  '{spoken} 들어내기': { en: 'Cut out {spoken}', ja: '{spoken}を取り除く', 'zh-Hans': '剪掉 {spoken}', vi: 'Cắt bỏ {spoken}' },
  '먼저 영상을 넣으세요.': { en: 'Add a video first.', ja: '先に動画を入れてください。', 'zh-Hans': '请先添加视频。', vi: 'Hãy thêm video trước.' },
  '마무리 글': { en: 'Closing text', ja: '締めの文字', 'zh-Hans': '结尾文字', vi: 'Chữ kết thúc' },
  '{names} 넣기': { en: 'Add: {names}', ja: '追加: {names}', 'zh-Hans': '添加：{names}', vi: 'Thêm: {names}' },
  '효과를 붙일 조각을 먼저 고르세요.': { en: 'Select a clip to apply the effects to first.', ja: '先に効果を貼り付けるクリップを選択してください。', 'zh-Hans': '请先选择要粘贴效果的片段。', vi: 'Hãy chọn đoạn phim cần dán hiệu ứng trước.' },
  '효과를 가져올 조각을 고르고 먼저 복사하세요.': {
    en: 'Select the clip with the effects you want and copy it first.',
    ja: '先に、効果をコピーしたいクリップを選択してコピーしてください。',
    'zh-Hans': '请先选择带有所需效果的片段并复制。',
    vi: 'Trước tiên, hãy chọn đoạn phim có hiệu ứng cần lấy rồi sao chép.'
  },
  '효과와 모양 붙이기': { en: 'Paste effects and style', ja: '効果とスタイルを貼り付け', 'zh-Hans': '粘贴效果和样式', vi: 'Dán hiệu ứng và kiểu' },
  '바뀌는 것이 없습니다. 영상은 영상끼리, 자막은 자막끼리 붙일 수 있습니다.': {
    en: 'Nothing would change. You can paste from video to video, or from caption to caption.',
    ja: '変わるものがありません。動画は動画どうし、字幕は字幕どうしで貼り付けられます。',
    'zh-Hans': '没有任何变化。只能在视频之间或字幕之间粘贴。',
    vi: 'Không có gì thay đổi. Chỉ dán được từ video sang video, hoặc từ phụ đề sang phụ đề.'
  },
  '하나 더': { en: 'Duplicate', ja: '複製', 'zh-Hans': '复制一份', vi: 'Nhân bản' },
  '차례 바꾸기': { en: 'Reorder', ja: '順番を変更', 'zh-Hans': '调整顺序', vi: 'Đổi thứ tự' },
  '이어 붙인 자리가 없습니다. 영상을 하나 더 이어 붙이거나 나눈 뒤에 넣으세요.': {
    en: 'There are no joins. Join another video or split one, then add the transition.',
    ja: 'つなぎ目がありません。動画をもう1つつなぐか、分割してから追加してください。',
    'zh-Hans': '没有衔接处。请再接入一段视频或进行分割后再添加。',
    vi: 'Chưa có chỗ nối nào. Hãy nối thêm một video hoặc tách video rồi mới thêm.'
  },
  '전환 {name}': { en: 'Transition: {name}', ja: 'トランジション: {name}', 'zh-Hans': '转场：{name}', vi: 'Chuyển cảnh: {name}' },
  '가린 것이 드러납니다': { en: 'Redacted content will be exposed', ja: '隠した内容が見えるようになります', 'zh-Hans': '被遮盖的内容将会显露', vi: 'Nội dung đã che sẽ bị lộ' },
  '이 줄을 끄면 가리기 {covers}개가 함께 꺼져, 만든 영상에도 숨긴 내용이 그대로 나옵니다.': {
    en: 'Turning off this track also turns off {covers, plural, one {# redaction} other {# redactions}}, so the hidden content will appear in the finished video too.',
    ja: 'このトラックをオフにすると、隠す処理{covers}件も一緒にオフになり、作成した動画にも隠した内容がそのまま出ます。',
    'zh-Hans': '关闭此轨道后，其中的 {covers} 处遮盖也会一起关闭，生成的视频中会直接显示隐藏的内容。',
    vi: 'Tắt rãnh này sẽ tắt luôn {covers} phần che, và nội dung cần giấu sẽ hiện ra trong cả video được tạo.'
  },
  '그래도 끄기': { en: 'Turn off anyway', ja: 'それでもオフにする', 'zh-Hans': '仍然关闭', vi: 'Vẫn tắt' },
  '{name} 켜기': { en: 'Turn on {name}', ja: '{name}をオンにする', 'zh-Hans': '打开{name}', vi: 'Bật {name}' },
  '{name} 끄기': { en: 'Turn off {name}', ja: '{name}をオフにする', 'zh-Hans': '关闭{name}', vi: 'Tắt {name}' },
  '숨길 줄에 놓인 것을 먼저 고르세요.': {
    en: 'First select something on the track you want to hide.',
    ja: '先に、非表示にするトラックにあるものを選択してください。',
    'zh-Hans': '请先选择要隐藏的轨道上的内容。',
    vi: 'Trước tiên, hãy chọn một mục nằm trên rãnh cần ẩn.'
  },
  '주 영상의 줄은 숨길 수 없습니다.': { en: 'The main video track can’t be hidden.', ja: 'メインの動画トラックは非表示にできません。', 'zh-Hans': '主视频轨道无法隐藏。', vi: 'Không ẩn được rãnh video chính.' },
  '먼저 영상을 넣고 자막을 가져오세요.': { en: 'Add a video first, then import captions.', ja: '先に動画を入れてから、字幕をインポートしてください。', 'zh-Hans': '请先添加视频，再导入字幕。', vi: 'Hãy thêm video trước rồi mới nhập phụ đề.' },
  '‘{name}’에서 자막을 찾지 못했습니다. SRT나 VTT 파일인지 보세요.': {
    en: 'No captions were found in “{name}”. Check that it’s an SRT or VTT file.',
    ja: '「{name}」に字幕が見つかりません。SRTまたはVTTファイルか確認してください。',
    'zh-Hans': '在“{name}”中找不到字幕。请检查是否为 SRT 或 VTT 文件。',
    vi: 'Không tìm thấy phụ đề trong “{name}”. Hãy kiểm tra xem đó có phải là tệp SRT hoặc VTT không.'
  },
  '‘{name}’의 자막은 모두 영상이 끝난 뒤의 것이라 넣지 않았습니다.': {
    en: 'All the captions in “{name}” come after the end of the video, so none were added.',
    ja: '「{name}」の字幕はすべて動画が終わったあとのものなので、追加しませんでした。',
    'zh-Hans': '“{name}”中的字幕都在视频结束之后，因此没有添加。',
    vi: 'Mọi phụ đề trong “{name}” đều nằm sau khi video kết thúc nên không được thêm.'
  },
  '있던 자막 {had}개와 바꾸었습니다.': {
    en: 'Replaced {had, plural, one {# existing caption} other {# existing captions}}.',
    ja: '元の字幕{had}件と置き換えました。',
    'zh-Hans': '已替换原有的 {had} 条字幕。',
    vi: 'Đã thay {had} phụ đề cũ.'
  },
  '영상이 끝난 뒤의 {late}개는 뺐습니다.': {
    en: 'Left out {late, plural, one {# caption} other {# captions}} after the end of the video.',
    ja: '動画が終わったあとの{late}件は除きました。',
    'zh-Hans': '已去掉视频结束之后的 {late} 条。',
    vi: 'Đã bỏ {late} phụ đề nằm sau khi video kết thúc.'
  },
  '자막 {n}개를 가져왔습니다.': { en: 'Imported {n, plural, one {# caption} other {# captions}}.', ja: '字幕{n}件をインポートしました。', 'zh-Hans': '已导入 {n} 条字幕。', vi: 'Đã nhập {n} phụ đề.' },
  '자막 파일은 하나만 놓으세요. 가져오면 있던 자막과 바뀝니다.': {
    en: 'Drop only one caption file. Importing it replaces the existing captions.',
    ja: '字幕ファイルは1つだけドロップしてください。インポートすると、元の字幕と置き換わります。',
    'zh-Hans': '请只拖入一个字幕文件。导入后会替换原有字幕。',
    vi: 'Chỉ thả một tệp phụ đề. Khi nhập, phụ đề cũ sẽ bị thay.'
  },
  '자막 파일에는 글과 시각만 담기고 모양은 빠집니다.': {
    en: 'A caption file holds only the text and timing, not the style.',
    ja: '字幕ファイルには文字とタイミングだけが入り、スタイルは含まれません。',
    'zh-Hans': '字幕文件只包含文字和时间，不包含样式。',
    vi: 'Tệp phụ đề chỉ chứa chữ và thời gian, không có kiểu.'
  },
  '자막에서 바꾸기': { en: 'Replace in captions', ja: '字幕で置換', 'zh-Hans': '在字幕中替换', vi: 'Thay trong phụ đề' },
  '자막에서 모두 바꾸기': { en: 'Replace all in captions', ja: '字幕ですべて置換', 'zh-Hans': '在字幕中全部替换', vi: 'Thay tất cả trong phụ đề' },
  '{n}군데를 바꿨습니다.': { en: 'Replaced in {n, plural, one {# place} other {# places}}.', ja: '{n}か所を置換しました。', 'zh-Hans': '已替换 {n} 处。', vi: 'Đã thay ở {n} chỗ.' },
  ' 빈 자막 {gone}개는 지웠습니다.': {
    en: ' Deleted {gone, plural, one {# empty caption} other {# empty captions}}.',
    ja: '空の字幕{gone}件は削除しました。',
    'zh-Hans': '已删除 {gone} 条空字幕。',
    vi: ' Đã xóa {gone} phụ đề trống.'
  },
  '동영상을 만드는 중입니다. 그만두고 닫을까요?': { en: 'A video is being created. Stop it and close?', ja: '動画を作成中です。中止して閉じますか?', 'zh-Hans': '正在生成视频。要停止并关闭吗？', vi: 'Đang tạo video. Dừng lại và đóng?' },
  '만들던 파일은 남지 않습니다. 프로젝트는 저장되어 있습니다.': {
    en: 'The unfinished file won’t be kept. The project is saved.',
    ja: '作成中のファイルは残りません。プロジェクトは保存されています。',
    'zh-Hans': '未完成的文件不会保留。项目已保存。',
    vi: 'Tệp đang tạo sẽ không được giữ lại. Dự án đã được lưu.'
  },
  '그만두고 닫기': { en: 'Stop and close', ja: '中止して閉じる', 'zh-Hans': '停止并关闭', vi: 'Dừng và đóng' },
  '저장하지 못했습니다. 그래도 닫을까요?': { en: 'Couldn’t save. Close anyway?', ja: '保存できませんでした。それでも閉じますか?', 'zh-Hans': '无法保存。仍要关闭吗？', vi: 'Không lưu được. Vẫn đóng?' },
  '{why} 마지막으로 저장한 뒤에 고친 것이 사라집니다.': {
    en: '{why} Edits made since the last save will be lost.',
    ja: '{why}最後に保存したあとの編集内容は失われます。',
    'zh-Hans': '{why}上次保存后的修改将会丢失。',
    vi: '{why} Những gì đã sửa kể từ lần lưu gần nhất sẽ mất.'
  },
  '영상을 여는 중': { en: 'Opening the video', ja: '動画を開いています', 'zh-Hans': '正在打开视频', vi: 'Đang mở video' },
  '새 프로젝트를 만드는 중': { en: 'Creating a new project', ja: '新しいプロジェクトを作成中', 'zh-Hans': '正在创建新项目', vi: 'Đang tạo dự án mới' },
  '프로젝트를 여는 중': { en: 'Opening the project', ja: 'プロジェクトを開いています', 'zh-Hans': '正在打开项目', vi: 'Đang mở dự án' },
  '프로젝트 파일이 상해 {recovered}에 저장한 것으로 열었습니다. 상한 파일은 지우지 않았습니다.': {
    en: 'The project file is damaged, so the version saved on {recovered} was opened. The damaged file wasn’t deleted.',
    ja: 'プロジェクトファイルが破損しているため、{recovered}に保存したものを開きました。破損したファイルは削除していません。',
    'zh-Hans': '项目文件已损坏，因此打开了 {recovered} 保存的版本。损坏的文件没有删除。',
    vi: 'Tệp dự án bị hỏng nên đã mở bản được lưu {recovered}. Tệp hỏng không bị xóa.'
  },
  '파일을 여는 중': { en: 'Opening files', ja: 'ファイルを開いています', 'zh-Hans': '正在打开文件', vi: 'Đang mở tệp' },
  '재료 가져오기': { en: 'Import media', ja: '素材をインポート', 'zh-Hans': '导入素材', vi: 'Nhập tư liệu' },
  '원본 {n}개를 다시 이었습니다': { en: 'Relinked {n, plural, one {# source file} other {# source files}}', ja: '元のファイル{n}件を再リンクしました', 'zh-Hans': '已重新链接 {n} 个源文件', vi: 'Đã liên kết lại {n} tệp gốc' },
  '원본을 다시 이었습니다': { en: 'Source relinked', ja: '元のファイルを再リンクしました', 'zh-Hans': '已重新链接源文件', vi: 'Đã liên kết lại tệp gốc' },
  '원본 바꾸기': { en: 'Replace source', ja: '元のファイルを置き換え', 'zh-Hans': '替换源文件', vi: 'Thay tệp gốc' },
  '처음 것과 내용이 다른 파일입니다. 자른 자리와 가린 자리가 어긋나지 않았는지 보세요.': {
    en: 'This file’s contents differ from the original file. Check that your cuts and redactions still line up.',
    ja: '最初のファイルと内容が異なります。切った位置や隠した位置がずれていないか確認してください。',
    'zh-Hans': '此文件与最初的文件内容不同。请检查剪切位置和遮盖位置是否错开。',
    vi: 'Nội dung tệp này khác với tệp ban đầu. Hãy kiểm tra xem chỗ đã cắt và chỗ đã che có bị lệch không.'
  },
  '바뀐 원본 쓰기': { en: 'Use the changed source', ja: '変更された元のファイルを使用', 'zh-Hans': '使用已更改的源文件', vi: 'Dùng tệp gốc đã thay đổi' },
  '바뀐 원본을 씁니다': { en: 'Now using the changed source', ja: '変更された元のファイルを使います', 'zh-Hans': '已改用更改后的源文件', vi: 'Đang dùng tệp gốc đã thay đổi' },
  '동영상 편집이 넘겨받은 영상을 아직 열지 못했습니다.': {
    en: 'The video editor hasn’t opened the video sent to it yet.',
    ja: '動画編集は、受け取った動画をまだ開いていません。',
    'zh-Hans': '视频编辑还没有打开已接收的视频。',
    vi: 'Phần Dựng video chưa mở được video đã chuyển sang.'
  },
  '동영상 편집에서 하던 일이 아직 끝나지 않았습니다.': {
    en: 'The video editor hasn’t finished its current work yet.',
    ja: '動画編集の作業がまだ終わっていません。',
    'zh-Hans': '视频编辑中的工作尚未结束。',
    vi: 'Phần Dựng video vẫn chưa làm xong việc đang dở.'
  },
  '이 PC에 없는 글꼴({lost})은 기본 글씨체로 그립니다. 고른 것은 프로젝트에 그대로 남습니다.': {
    en: 'Fonts that aren’t on this computer ({lost}) are drawn in the default font. Your choice stays in the project.',
    ja: 'このパソコンにないフォント ({lost}) は標準のフォントで描画します。選んだフォントはプロジェクトにそのまま残ります。',
    'zh-Hans': '这台电脑上没有的字体（{lost}）会以默认字体绘制。所选字体仍保留在项目中。',
    vi: 'Phông chữ không có trên máy tính này ({lost}) sẽ được vẽ bằng phông mặc định. Lựa chọn của bạn vẫn được giữ trong dự án.'
  },
  '원본과 길이가 다릅니다.': { en: 'The length doesn’t match the source.', ja: '元のファイルと長さが異なります。', 'zh-Hans': '时长与源文件不同。', vi: 'Độ dài không khớp với tệp gốc.' },
  '그대로': { en: 'Original', ja: '元のサイズ', 'zh-Hans': '原始大小', vi: 'Cỡ gốc' },
  '내용이 바뀐 원본이 있습니다. 그대로 만들까요?': {
    en: 'A source file has changed. Create the video anyway?',
    ja: '内容が変わった元のファイルがあります。このまま作成しますか?',
    'zh-Hans': '有源文件的内容已更改。仍要生成吗？',
    vi: 'Có tệp gốc đã thay đổi nội dung. Vẫn tạo video?'
  },
  '‘{name}’이 마지막으로 연 뒤에 바뀌었습니다. 자른 자리와 가린 자리가 어긋났을 수 있습니다.': {
    en: '“{name}” has changed since you last opened it. Your cuts and redactions may no longer line up.',
    ja: '「{name}」は、最後に開いたあとに変更されました。切った位置や隠した位置がずれている可能性があります。',
    'zh-Hans': '“{name}”在上次打开后已更改。剪切位置和遮盖位置可能已错开。',
    vi: '“{name}” đã thay đổi kể từ lần mở gần nhất. Chỗ đã cắt và chỗ đã che có thể bị lệch.'
  },
  '이 컴퓨터에서는 소리를 넣을 수 없습니다. 소리 없이 만들까요?': {
    en: 'This computer can’t add sound. Create the video without sound?',
    ja: 'このパソコンでは音を入れられません。音なしで作成しますか?',
    'zh-Hans': '这台电脑无法加入声音。要生成无声视频吗？',
    vi: 'Máy tính này không đưa được âm thanh vào. Tạo video không có tiếng?'
  },
  '영상에 소리를 넣는 기능(AAC)이 이 컴퓨터에 없습니다. 그림과 글과 자막은 그대로 들어가고, 원본과 프로젝트의 소리도 그대로 남습니다.': {
    en: 'This computer doesn’t have the feature that adds sound to videos (AAC). The picture, text and captions are included as they are, and the sound stays in the source and the project.',
    ja: '動画に音を入れる機能 (AAC) がこのパソコンにありません。映像と文字と字幕はそのまま入り、元のファイルとプロジェクトの音もそのまま残ります。',
    'zh-Hans': '这台电脑没有为视频加入声音的功能 (AAC)。画面、文字和字幕会照常加入，源文件和项目中的声音也会保留。',
    vi: 'Máy tính này không có tính năng đưa âm thanh vào video (AAC). Hình, chữ và phụ đề vẫn được đưa vào đầy đủ, còn âm thanh trong tệp gốc và dự án vẫn giữ nguyên.'
  },
  '소리 없이 만들기': { en: 'Create without sound', ja: '音なしで作成', 'zh-Hans': '生成无声视频', vi: 'Tạo không có tiếng' },
  '만든 영상의 길이가 맞지 않습니다. 다시 만들어 보세요.': {
    en: 'The length of the finished video is wrong. Try creating it again.',
    ja: '作成した動画の長さが合いません。もう一度作成してみてください。',
    'zh-Hans': '生成的视频时长不正确。请重新生成。',
    vi: 'Độ dài của video đã tạo không khớp. Hãy thử tạo lại.'
  },
  '‘{folder}’ 폴더에 저장했습니다. {file}{also}': {
    en: 'Saved to the “{folder}” folder: {file}{also}',
    ja: '「{folder}」フォルダーに保存しました: {file}{also}',
    'zh-Hans': '已保存到“{folder}”文件夹：{file}{also}',
    vi: 'Đã lưu vào thư mục “{folder}”: {file}{also}'
  },
  '데이터 폴더를 옮기는 중입니다. 곧 앱이 다시 켜집니다': {
    en: 'The data folder is being moved. The app will restart soon',
    ja: 'データフォルダーを移動中です。まもなくアプリが再起動します',
    'zh-Hans': '正在移动数据文件夹。应用即将重新启动',
    vi: 'Đang chuyển thư mục dữ liệu. Ứng dụng sắp khởi động lại'
  },
  '확대 {n}%': { en: 'Zoom {n}%', ja: '拡大 {n}%', 'zh-Hans': '放大 {n}%', vi: 'Phóng to {n}%' },
  ' · {speed}배': { en: ' · {speed}×', ja: ' · {speed}倍', 'zh-Hans': ' · {speed} 倍', vi: ' · {speed}×' },
  ', 효과 있음': { en: ', with effects', ja: '、効果あり', 'zh-Hans': '，有效果', vi: ', có hiệu ứng' },
  '{at}부터 {long}': { en: 'from {at}, {long} long', ja: '開始{at}、長さ{long}', 'zh-Hans': '从 {at} 开始，时长 {long}', vi: 'từ {at}, dài {long}' },
  '전환 ‘{name}’ {spoken}': { en: '“{name}” transition, {spoken}', ja: 'トランジション「{name}」{spoken}', 'zh-Hans': '转场“{name}”，{spoken}', vi: 'Chuyển cảnh “{name}”, {spoken}' },
  '전환 없음': { en: 'No transition', ja: 'トランジションなし', 'zh-Hans': '无转场', vi: 'Không có chuyển cảnh' },
  '{clock} 이음매, {name}': { en: 'Join at {clock}, {name}', ja: '{clock}のつなぎ目、{name}', 'zh-Hans': '{clock} 的衔接处，{name}', vi: 'Chỗ nối lúc {clock}, {name}' },
  '전문가 모드에서 넣은 {kept}도 그대로 나옵니다.': {
    en: 'What you added in expert mode ({kept}) is included too.',
    ja: 'エキスパートモードで追加したもの ({kept}) もそのまま出力されます。',
    'zh-Hans': '在专家模式中添加的内容（{kept}）也会照常输出。',
    vi: 'Những gì đã thêm trong chế độ chuyên gia ({kept}) vẫn được giữ nguyên trong video.'
  },
  '자르기@@영상': { en: 'Cutting', ja: 'カット', 'zh-Hans': '剪切', vi: 'Cắt video' },
  '영상을 끌면 차례가 바뀌고, Shift를 누른 채 끌면 구간을 들어낼 수 있습니다': {
    en: 'Drag a clip to reorder it, or hold Shift and drag to cut out a section',
    ja: '動画をドラッグすると順番が変わり、Shiftを押しながらドラッグすると区間を取り除けます',
    'zh-Hans': '拖动视频可调整顺序，按住 Shift 拖动可剪掉一段',
    vi: 'Kéo video để đổi thứ tự, giữ Shift và kéo để cắt bỏ một đoạn'
  },
  '영상 위를 죽 끌면 그 구간을 들어낼 수 있습니다': { en: 'Drag across the video to cut out that section', ja: '動画の上をドラッグすると、その区間を取り除けます', 'zh-Hans': '在视频上拖动可剪掉该段', vi: 'Kéo ngang trên video để cắt bỏ đoạn đó' },
  '시간 줄 보기': { en: 'Timeline view', ja: 'タイムラインの表示', 'zh-Hans': '时间轴视图', vi: 'Xem dòng thời gian' },
  '시간 줄 확대': { en: 'Timeline zoom', ja: 'タイムラインの倍率', 'zh-Hans': '时间轴缩放', vi: 'Tỷ lệ dòng thời gian' },
  '넣은 것': { en: 'Added items', ja: '追加したもの', 'zh-Hans': '已添加的内容', vi: 'Mục đã thêm' },
  '확대, 가리기, 화살표, 제목이 여기에 놓입니다': {
    en: 'Zooms, redactions, arrows and titles go here',
    ja: '拡大、隠す処理、矢印、タイトルはここに入ります',
    'zh-Hans': '放大、遮盖、箭头和标题会放在这里',
    vi: 'Phóng to, phần che, mũi tên và tiêu đề nằm ở đây'
  },
  '자막이 여기에 놓입니다. 자막 파일(SRT, VTT)을 끌어다 놓아도 됩니다': {
    en: 'Captions go here. You can also drag in a caption file (SRT, VTT)',
    ja: '字幕はここに入ります。字幕ファイル (SRT、VTT) をドラッグしても追加できます',
    'zh-Hans': '字幕会放在这里。也可以拖入字幕文件（SRT、VTT）',
    vi: 'Phụ đề nằm ở đây. Cũng có thể kéo thả tệp phụ đề (SRT, VTT) vào'
  },
  '자막이 놓이는 줄': { en: 'Track for captions', ja: '字幕が入るトラック', 'zh-Hans': '放置字幕的轨道', vi: 'Rãnh cho phụ đề' },
  '제목과 화살표가 놓이는 줄': { en: 'Track for titles and arrows', ja: 'タイトルと矢印が入るトラック', 'zh-Hans': '放置标题和箭头的轨道', vi: 'Rãnh cho tiêu đề và mũi tên' },
  '확대와 가리기가 놓이는 줄': { en: 'Track for zooms and redactions', ja: '拡大と隠す処理が入るトラック', 'zh-Hans': '放置放大和遮盖的轨道', vi: 'Rãnh cho phóng to và phần che' },
  '영상 2': { en: 'Video 2', ja: '動画 2', 'zh-Hans': '视频 2', vi: 'Video 2' },
  '왼쪽의 재료를 누르면 영상 위에 얹습니다': { en: 'Click media on the left to overlay it on the video', ja: '左の素材をクリックすると、動画の上に重ねます', 'zh-Hans': '点按左侧的素材可叠加到视频上', vi: 'Nhấn tư liệu ở bên trái để chồng lên video' },
  '위에 얹은 것': { en: 'Overlays', ja: '重ねたもの', 'zh-Hans': '叠加内容', vi: 'Lớp chồng' },
  '효과를 건 조각': { en: 'Clips with effects', ja: '効果をかけたクリップ', 'zh-Hans': '带效果的片段', vi: 'Đoạn phim có hiệu ứng' },
  '{what} {n}개': { en: '{what}: {n}', ja: '{what}: {n}件', 'zh-Hans': '{what} {n} 个', vi: '{what}: {n}' }
} as const satisfies TextTable
