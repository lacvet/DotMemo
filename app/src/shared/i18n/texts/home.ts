import type { TextTable } from '.'

export default {
  '찍기': { en: 'Capture', ja: '撮る', 'zh-Hans': '截取', vi: 'Chụp/quay' },
  '남기기': { en: 'Save', ja: '残す', 'zh-Hans': '保存', vi: 'Lưu' },
  '{name} 바로 하기': { en: 'Quick actions: {name}', ja: 'すぐに使う: {name}', 'zh-Hans': '快捷操作：{name}', vi: 'Làm nhanh: {name}' },
  '{name}의 다른 방법': { en: 'Other ways: {name}', ja: 'その他の方法: {name}', 'zh-Hans': '其他方式：{name}', vi: 'Cách khác: {name}' },
  '{name} 더 보기': { en: 'More options for {name}', ja: '{name}のその他の操作', 'zh-Hans': '{name}的更多选项', vi: 'Tùy chọn khác của {name}' },
  '{folder} 폴더 열기': { en: 'Open “{folder}” folder', ja: '「{folder}」フォルダーを開く', 'zh-Hans': '打开“{folder}”文件夹', vi: 'Mở thư mục “{folder}”' },
  '{where}\n설정의 ‘도구’에서 바꿉니다': {
    en: '{where}\nChange it under “Tools” in Settings',
    ja: '{where}\n設定の「ツール」で変更できます',
    'zh-Hans': '{where}\n可在设置的“工具”中更改',
    vi: '{where}\nĐổi trong mục “Công cụ” của Cài đặt'
  },
  '기록이나 파일로': { en: 'To a note or file', ja: 'ノートやファイルに', 'zh-Hans': '到笔记或文件', vi: 'Vào ghi chú hoặc tệp' },
  '파일 고르기…': { en: 'Choose file…', ja: 'ファイルを選択…', 'zh-Hans': '选择文件…', vi: 'Chọn tệp…' },
  '새로 녹화하기': { en: 'New recording', ja: '新しく録画', 'zh-Hans': '新建录屏', vi: 'Quay mới' },
  '오늘 화면에서 숨겼습니다. 설정의 ‘도구’에서 다시 켭니다.': {
    en: 'Hidden from the Today page. You can turn it back on under “Tools” in Settings.',
    ja: '今日の画面で非表示にしました。設定の「ツール」でもう一度オンにできます。',
    'zh-Hans': '已在今日页面中隐藏。可在设置的“工具”中重新开启。',
    vi: 'Đã ẩn khỏi trang Hôm nay. Có thể bật lại trong mục “Công cụ” của Cài đặt.'
  },
  '이어서 고치기': { en: 'Continue editing', ja: '続きから編集', 'zh-Hans': '继续编辑', vi: 'Sửa tiếp' },
  '이어서 고치기: {title}': { en: 'Continue editing: {title}', ja: '続きから編集: {title}', 'zh-Hans': '继续编辑：{title}', vi: 'Sửa tiếp: {title}' },
  '찍거나 녹화한 것이 여기에 모입니다': { en: 'Your captures and recordings appear here', ja: 'キャプチャや録画がここに集まります', 'zh-Hans': '截图和录屏会汇总在这里', vi: 'Ảnh chụp và bản quay sẽ được gom ở đây' },
  '도구 띠 더 보기': { en: 'More tool options', ja: 'ツールのその他の操作', 'zh-Hans': '工具的更多选项', vi: 'Tùy chọn khác của công cụ' },
  '도구 모두 보기': { en: 'Show all tools', ja: 'すべてのツールを表示', 'zh-Hans': '显示所有工具', vi: 'Xem mọi công cụ' },
  '단축키 정하기': { en: 'Set a shortcut', ja: 'ショートカットを設定', 'zh-Hans': '设置快捷键', vi: 'Đặt phím tắt' },
  '오늘 화면에서 숨기기': { en: 'Hide from Today page', ja: '今日の画面で非表示', 'zh-Hans': '在今日页面中隐藏', vi: 'Ẩn khỏi trang Hôm nay' },
  '⌘나 ⌥를 함께 누릅니다.': { en: 'Press it together with ⌘ or ⌥.', ja: '⌘か⌥と一緒に押します。', 'zh-Hans': '请同时按住 ⌘ 或 ⌥。', vi: 'Nhấn cùng với ⌘ hoặc ⌥.' },
  'Ctrl이나 Alt를 함께 누릅니다.': { en: 'Press it together with Ctrl or Alt.', ja: 'CtrlかAltと一緒に押します。', 'zh-Hans': '请同时按住 Ctrl 或 Alt。', vi: 'Nhấn cùng với Ctrl hoặc Alt.' },
  '‘{name}’ 단축키를 정했습니다. 다른 앱을 쓰는 중에도 켜집니다.': {
    en: 'Shortcut set for “{name}”. It works even while you use another app.',
    ja: '「{name}」のショートカットを設定しました。ほかのアプリを使っているときも使えます。',
    'zh-Hans': '已设置“{name}”的快捷键。即使正在使用其他应用也有效。',
    vi: 'Đã đặt phím tắt cho “{name}”. Dùng được cả khi đang dùng ứng dụng khác.'
  },
  '{name} 단축키 {keys}': { en: '{name} shortcut: {keys}', ja: '{name}のショートカット: {keys}', 'zh-Hans': '{name}快捷键：{keys}', vi: 'Phím tắt của {name}: {keys}' },
  '다른 앱을 쓰는 중에도 켜는 단축키': {
    en: 'Shortcut that works even while you use another app',
    ja: 'ほかのアプリを使っているときも使えるショートカット',
    'zh-Hans': '使用其他应用时也有效的快捷键',
    vi: 'Phím tắt dùng được cả khi đang dùng ứng dụng khác'
  },
  '다른 조합을 누르면 바뀝니다. Delete를 누르면 없앱니다.': {
    en: 'Press another combination to change it. Press Delete to remove it.',
    ja: '別の組み合わせを押すと変更できます。Deleteを押すと解除します。',
    'zh-Hans': '按其他组合键即可更改。按 Delete 可清除快捷键。',
    vi: 'Nhấn tổ hợp khác để đổi. Nhấn Delete để xóa.'
  },
  'Esc를 누르면 그만둡니다.': { en: 'Press Esc to cancel.', ja: 'Escを押すとキャンセルします。', 'zh-Hans': '按 Esc 取消。', vi: 'Nhấn Esc để hủy.' },
  '기록에서 지웠거나 휴지통에 있습니다': { en: 'Deleted from the note, or the note is in Trash', ja: 'ノートから削除されたか、ゴミ箱にあります', 'zh-Hans': '已从笔记中删除，或笔记在回收站中', vi: 'Đã bị xóa khỏi ghi chú hoặc đang trong Thùng rác' },
  '파일을 옮겼거나 지웠습니다': { en: 'The file was moved or deleted', ja: 'ファイルが移動または削除されました', 'zh-Hans': '文件已被移动或删除', vi: 'Tệp đã được chuyển đi hoặc bị xóa' },
  '‘{title}’에 붙임': { en: 'Attached to “{title}”', ja: '「{title}」に添付', 'zh-Hans': '已附加到“{title}”', vi: 'Đã đính kèm vào “{title}”' },
  '{title} 더 보기': { en: 'More options for {title}', ja: '{title}のその他の操作', 'zh-Hans': '{title}的更多选项', vi: 'Tùy chọn khác của {title}' },
  '목록에서 뺐습니다. 기록의 그림은 그대로 있습니다.': {
    en: 'Removed from the list. The image in the note is unchanged.',
    ja: 'リストから外しました。ノートの画像はそのままです。',
    'zh-Hans': '已从列表中移除。笔记中的图片保持不变。',
    vi: 'Đã bỏ khỏi danh sách. Ảnh trong ghi chú vẫn giữ nguyên.'
  },
  '목록에서 뺐습니다. 파일은 그대로 있습니다.': {
    en: 'Removed from the list. The file is still there.',
    ja: 'リストから外しました。ファイルはそのまま残っています。',
    'zh-Hans': '已从列表中移除。文件仍然保留。',
    vi: 'Đã bỏ khỏi danh sách. Tệp vẫn còn nguyên.'
  },
  '최근 작업': { en: 'Recent work', ja: '最近の作業', 'zh-Hans': '最近的工作', vi: 'Việc gần đây' },
  '최근 작업을 불러오지 못했습니다. <button>다시 시도</button>': {
    en: 'Couldn’t load recent work. <button>Try again</button>',
    ja: '最近の作業を読み込めませんでした。<button>再試行</button>',
    'zh-Hans': '无法加载最近的工作。<button>重试</button>',
    vi: 'Không tải được việc gần đây. <button>Thử lại</button>'
  },
  '최근 작업이 없습니다': { en: 'No recent work', ja: '最近の作業はありません', 'zh-Hans': '没有最近的工作', vi: 'Chưa có việc gần đây' },
  '도구로 만든 것을 파일로 저장하거나 기록에 붙이면 여기에 모입니다.': {
    en: 'What you make with the tools appears here once you save it as a file or attach it to a note.',
    ja: 'ツールで作ったものをファイルに保存するかノートに添付すると、ここに集まります。',
    'zh-Hans': '将用工具制作的内容保存为文件或附加到笔记后，会汇总在这里。',
    vi: 'Những gì tạo bằng công cụ sẽ được gom ở đây khi bạn lưu thành tệp hoặc đính kèm vào ghi chú.'
  },
  '도구 바로 켜기': { en: 'Open a tool', ja: 'ツールをすぐに開く', 'zh-Hans': '快速打开工具', vi: 'Mở nhanh công cụ' },
  '도구 화면 열기': { en: 'Open Tools page', ja: 'ツール画面を開く', 'zh-Hans': '打开工具页面', vi: 'Mở trang Công cụ' },
  '찍고, 고치고, 기록에 남깁니다': { en: 'Capture, edit, and keep it in your notes', ja: '撮って、編集して、ノートに残します', 'zh-Hans': '截取、编辑，并保存到笔记中', vi: 'Chụp, chỉnh sửa và lưu vào ghi chú' },
  '쓸 수 있는 도구가 없습니다': { en: 'No tools available', ja: '使えるツールがありません', 'zh-Hans': '没有可用的工具', vi: 'Không có công cụ nào dùng được' },
  '회사 정책이 도구를 모두 껐습니다. 설정의 ‘사내 모드’에서 까닭을 볼 수 있습니다.': {
    en: 'Company policy has turned off all tools. See “Company mode” in Settings for the reason.',
    ja: '会社のポリシーですべてのツールがオフになっています。理由は設定の「社内モード」で確認できます。',
    'zh-Hans': '公司策略已关闭所有工具。可在设置的“公司模式”中查看原因。',
    vi: 'Chính sách công ty đã tắt mọi công cụ. Có thể xem lý do ở “Chế độ công ty” trong Cài đặt.'
  },
  '캡처': { en: 'Capture', ja: 'キャプチャ', 'zh-Hans': '截图', vi: 'Chụp' },
  '오늘 일지에 붙이거나, 파일로 저장하거나, 복사합니다.': {
    en: 'Attach it to today’s journal, save it as a file, or copy it.',
    ja: '今日の日誌に添付するか、ファイルに保存するか、コピーします。',
    'zh-Hans': '可附加到今日日志、保存为文件或复制。',
    vi: 'Đính kèm vào nhật ký hôm nay, lưu thành tệp hoặc sao chép.'
  },
  '그림@@폴더': { en: 'Pictures', ja: 'ピクチャ', 'zh-Hans': '图片', vi: 'Ảnh' },
  '오늘 일지에 붙이거나, 파일로 저장합니다.': {
    en: 'Attach it to today’s journal or save it as a file.',
    ja: '今日の日誌に添付するか、ファイルに保存します。',
    'zh-Hans': '可附加到今日日志或保存为文件。',
    vi: 'Đính kèm vào nhật ký hôm nay hoặc lưu thành tệp.'
  },
  '비디오@@폴더': { en: 'Videos', ja: 'ビデオ', 'zh-Hans': '视频', vi: 'Video' },
  '작업': { en: 'Work', ja: '作業', 'zh-Hans': '工作', vi: 'Công việc' },
  '찍은 자리에서 화살표, 글, 가리기': { en: 'Arrows, text and redaction right where you capture', ja: '撮ったその場で矢印や文字を入れる、隠す', 'zh-Hans': '在截图处直接添加箭头、文字和遮盖', vi: 'Thêm mũi tên, chữ, phần che ngay tại chỗ chụp' },
  '화면을 찍고 그 자리에서 바로 표시합니다': { en: 'Captures the screen so you can mark it up right there', ja: '画面をキャプチャして、その場ですぐに書き込みます', 'zh-Hans': '截取屏幕并当场标注', vi: 'Chụp màn hình rồi đánh dấu ngay tại chỗ' },
  '레이어, 배경 지우기, 색 맞추기': { en: 'Layers, background removal, color adjustment', ja: 'レイヤー、背景の消去、色の調整', 'zh-Hans': '图层、去除背景、颜色调整', vi: 'Lớp, xóa nền, chỉnh màu' },
  '그림 편집 창을 엽니다': { en: 'Opens the image editor window', ja: '画像編集ウィンドウを開きます', 'zh-Hans': '打开图片编辑窗口', vi: 'Mở cửa sổ sửa ảnh' },
  '자르고, 가리고, 자막 넣기': { en: 'Trim, redact, add captions', ja: '切る、隠す、字幕を入れる', 'zh-Hans': '修剪、遮盖、添加字幕', vi: 'Cắt, che, thêm phụ đề' },
  '동영상 편집을 간단 모드로 엽니다': { en: 'Opens the video editor in simple mode', ja: '動画編集をかんたんモードで開きます', 'zh-Hans': '以简易模式打开视频编辑', vi: 'Mở phần Dựng video ở chế độ đơn giản' },
  '여러 줄, 장면 전환, 효과, 소리': { en: 'Several tracks, transitions, effects, sound', ja: '複数のトラック、トランジション、効果、音', 'zh-Hans': '多条轨道、转场、效果、声音', vi: 'Nhiều rãnh, chuyển cảnh, hiệu ứng, âm thanh' },
  '동영상 편집을 전문가 모드로 엽니다': { en: 'Opens the video editor in expert mode', ja: '動画編集をエキスパートモードで開きます', 'zh-Hans': '以专家模式打开视频编辑', vi: 'Mở phần Dựng video ở chế độ chuyên gia' },
  '이름 가리고 캡처': { en: 'Capture with names redacted', ja: '名前を隠してキャプチャ', 'zh-Hans': '遮盖姓名并截图', vi: 'Chụp và che tên' },
  '긴 화면을 한 장으로': { en: 'Long page as one image', ja: '長い画面を1枚に', 'zh-Hans': '将长页面截成一张图', vi: 'Chụp trang dài thành một ảnh' },
  '비뚤어진 사진 바로잡기': { en: 'Straighten a tilted photo', ja: '傾いた写真をまっすぐに', 'zh-Hans': '校正倾斜的照片', vi: 'Chỉnh thẳng ảnh bị nghiêng' },
  '녹화에 자막 넣기': { en: 'Add captions to a recording', ja: '録画に字幕を入れる', 'zh-Hans': '为录屏添加字幕', vi: 'Thêm phụ đề vào bản quay' },
  '어느 녹화에 넣을까요?': { en: 'Which recording do you want to caption?', ja: 'どの録画に字幕を入れますか?', 'zh-Hans': '要为哪个录屏添加字幕？', vi: 'Thêm phụ đề vào bản quay nào?' },
  '앞뒤 잘라 내기': { en: 'Trim start and end', ja: '前後をトリミング', 'zh-Hans': '修剪开头和结尾', vi: 'Cắt phần đầu và phần cuối' },
  '어느 녹화를 자를까요?': { en: 'Which recording do you want to trim?', ja: 'どの録画をトリミングしますか?', 'zh-Hans': '要修剪哪个录屏？', vi: 'Cắt bản quay nào?' },
  '화면 속 이름 가리기': { en: 'Redact names on screen', ja: '画面の中の名前を隠す', 'zh-Hans': '遮盖画面中的姓名', vi: 'Che tên trên màn hình' },
  '어느 녹화에서 가릴까요?': { en: 'Which recording do you want to redact?', ja: 'どの録画で隠しますか?', 'zh-Hans': '要遮盖哪个录屏中的内容？', vi: 'Che trong bản quay nào?' }
} as const satisfies TextTable
