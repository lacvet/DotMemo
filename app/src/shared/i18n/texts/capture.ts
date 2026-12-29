import type { TextTable } from '.'

export default {
  '그림을 받지 못했습니다. 다시 찍어 주세요.': { en: 'The image didn’t arrive. Capture it again.', ja: '画像を受け取れませんでした。もう一度キャプチャしてください。', 'zh-Hans': '未收到图片。请重新截图。', vi: 'Không nhận được ảnh. Hãy chụp lại.' },
  '화면을 고르는 중이 아닙니다.': { en: 'No screen selection is in progress.', ja: '画面を選択中ではありません。', 'zh-Hans': '当前没有在选择屏幕。', vi: 'Hiện không chọn màn hình.' },
  '지난번에 찍은 자리가 없습니다. 모니터가 바뀌었으면 새로 고르세요.': {
    en: 'There’s no last area to capture. If your monitors have changed, choose a new area.',
    ja: '前回キャプチャした場所がありません。モニターが変わった場合は、新しく選んでください。',
    'zh-Hans': '没有上次截取的位置。如果显示器有变化，请重新选择。',
    vi: 'Không có chỗ đã chụp lần trước. Nếu màn hình đã thay đổi, hãy chọn chỗ mới.'
  },
  '고른 자리가 화면을 거의 채워 안내 창을 둘 곳이 없습니다. 옆이나 아래에 자리를 조금 남기고 고르세요.': {
    en: 'The area you selected nearly fills the screen, so there’s no room for the guide window. Leave some space at the side or below, then select again.',
    ja: '選んだ場所が画面のほとんどを占めているため、案内ウィンドウを置く場所がありません。横か下に少し余白を残して選んでください。',
    'zh-Hans': '所选位置几乎占满屏幕，没有地方放置提示窗口。请在旁边或下方留出一些空间后重新选择。',
    vi: 'Chỗ đã chọn gần như chiếm hết màn hình nên không còn chỗ đặt cửa sổ hướng dẫn. Hãy chừa một ít khoảng trống ở bên cạnh hoặc bên dưới rồi chọn lại.'
  },
  '붙이거나 저장하지 않은 캡처가 {left}장 있습니다.': {
    en: '{left, plural, one {# capture hasn’t} other {# captures haven’t}} been attached or saved.',
    ja: '添付も保存もしていないキャプチャが{left}枚あります。',
    'zh-Hans': '有 {left} 张截图尚未附加或保存。',
    vi: 'Có {left} ảnh chụp chưa được đính kèm hoặc lưu.'
  },
  '찍은 그림이 {MAX_SHOTS}장입니다. 먼저 붙이거나 버리세요.': {
    en: 'You have {MAX_SHOTS, plural, one {# capture} other {# captures}}. Attach or discard some first.',
    ja: 'キャプチャした画像が{MAX_SHOTS}枚あります。先に添付するか破棄してください。',
    'zh-Hans': '已截取 {MAX_SHOTS} 张图片。请先附加或放弃。',
    vi: 'Đã có {MAX_SHOTS} ảnh chụp. Trước tiên, hãy đính kèm hoặc bỏ bớt.'
  },
  '창을 찾지 못했습니다. 닫혔는지 확인하고 다시 찍어 주세요.': {
    en: 'The window wasn’t found. Check whether it was closed, then capture again.',
    ja: 'ウィンドウが見つかりません。閉じていないか確認して、もう一度キャプチャしてください。',
    'zh-Hans': '找不到窗口。请确认窗口是否已关闭，然后重新截图。',
    vi: 'Không tìm thấy cửa sổ. Hãy kiểm tra xem cửa sổ đã bị đóng chưa rồi chụp lại.'
  },
  '스크롤을 받는 중이 아닙니다.': { en: 'No scrolling capture is in progress.', ja: 'スクロールキャプチャ中ではありません。', 'zh-Hans': '当前没有在滚动截图。', vi: 'Hiện không chụp cuộn.' },
  '화면을 읽지 못했습니다. 다시 찍어 주세요.': { en: 'Couldn’t read the screen. Capture it again.', ja: '画面を読み取れませんでした。もう一度キャプチャしてください。', 'zh-Hans': '无法读取屏幕。请重新截图。', vi: 'Không đọc được màn hình. Hãy chụp lại.' },
  '편집 중인 내용을 저장하지 못해 붙이지 않았습니다. {error}': {
    en: 'It wasn’t attached because your current edits couldn’t be saved. {error}',
    ja: '編集中の内容を保存できなかったため、添付しませんでした。{error}',
    'zh-Hans': '无法保存正在编辑的内容，因此没有附加。{error}',
    vi: 'Chưa đính kèm vì không lưu được nội dung đang sửa. {error}'
  },
  '편집 중인 내용을 저장하지 못했습니다. {error}': {
    en: 'Couldn’t save your current edits. {error}',
    ja: '編集中の内容を保存できませんでした。{error}',
    'zh-Hans': '无法保存正在编辑的内容。{error}',
    vi: 'Không lưu được nội dung đang sửa. {error}'
  },
  '오늘 일지에': { en: 'To today’s journal', ja: '今日の日誌に', 'zh-Hans': '到今日日志', vi: 'Vào nhật ký hôm nay' },
  '표시를 마치고 작은 창으로 돌아갑니다': { en: 'Finish marking up and go back to the small window', ja: '書き込みを終えて小さいウィンドウに戻ります', 'zh-Hans': '结束标注并返回小窗口', vi: 'Đánh dấu xong và quay lại cửa sổ nhỏ' },
  '여기에서 화살표, 글, 가리기를 그립니다': { en: 'Draw arrows, text and redactions here', ja: 'ここで矢印、文字、隠す処理を描きます', 'zh-Hans': '在这里绘制箭头、文字和遮盖', vi: 'Vẽ mũi tên, chữ và phần che ngay tại đây' },
  '그림 편집 창에서 레이어, 배경 지우기, 효과를 씁니다': {
    en: 'Use layers, background removal and effects in the image editor',
    ja: '画像編集ウィンドウでレイヤー、背景を消す機能、効果を使います',
    'zh-Hans': '在图片编辑窗口中使用图层、去除背景和效果',
    vi: 'Dùng lớp, xóa nền và hiệu ứng trong cửa sổ sửa ảnh'
  },
  '다른 곳에 저장': { en: 'Save somewhere else', ja: '別の場所に保存', 'zh-Hans': '保存到其他位置', vi: 'Lưu vào chỗ khác' },
  '복사했습니다': { en: 'Copied', ja: 'コピーしました', 'zh-Hans': '已复制', vi: 'Đã sao chép' },
  '붙여 넣을 곳에서 붙여 넣으세요.': { en: 'Paste it where you need it.', ja: '貼り付けたい場所で貼り付けてください。', 'zh-Hans': '请在需要的位置粘贴。', vi: 'Hãy dán vào chỗ cần dùng.' },
  '저장했습니다': { en: 'Saved', ja: '保存しました', 'zh-Hans': '已保存', vi: 'Đã lưu' },
  '권한을 받았습니다. 다시 찍으세요.': { en: 'Permission granted. Capture again.', ja: '権限が許可されました。もう一度キャプチャしてください。', 'zh-Hans': '已获得权限。请重新截图。', vi: 'Đã được cấp quyền. Hãy chụp lại.' },
  'macOS는 허락한 앱만 화면을 찍게 합니다. 찍은 그림은 이 컴퓨터에만 있고 밖으로 보내지 않습니다.': {
    en: 'macOS lets only the apps you allow capture the screen. Captured images stay on this computer and aren’t sent anywhere.',
    ja: 'macOSでは、許可したアプリだけが画面をキャプチャできます。キャプチャした画像はこのパソコンにだけ残り、外部には送信されません。',
    'zh-Hans': 'macOS 只允许已获许可的应用截取屏幕。截取的图片只保存在这台电脑上，不会发送到外部。',
    vi: 'macOS chỉ cho những ứng dụng được bạn cho phép chụp màn hình. Ảnh chụp chỉ nằm trên máy tính này và không gửi ra ngoài.'
  },
  '켜져 있는데도 이 화면이 나오면 목록에서 DotMemo를 지우고 다시 넣으세요. 앱을 업데이트한 뒤에 그럴 수 있습니다.': {
    en: 'If you still see this when DotMemo is already on, remove DotMemo from the list and add it again. This can happen after the app is updated.',
    ja: 'オンになっているのにこの画面が出る場合は、リストからDotMemoを削除して追加し直してください。アプリを更新した後に起こることがあります。',
    'zh-Hans': '如果已经打开却仍出现此画面，请从列表中删除 DotMemo 后重新添加。更新应用后可能会出现这种情况。',
    vi: 'Nếu đã bật mà vẫn thấy màn hình này, hãy xóa DotMemo khỏi danh sách rồi thêm lại. Việc này có thể xảy ra sau khi cập nhật ứng dụng.'
  },
  '찍은 곳이 온통 검습니다. 캡처를 막아 둔 프로그램이거나 보안 프로그램이 화면을 가린 것입니다. 이런 화면은 찍지 않습니다.': {
    en: 'The captured area is completely black. Either the program blocks captures or a security program covered the screen. Screens like this can’t be captured.',
    ja: 'キャプチャした場所が真っ黒です。キャプチャを禁止しているプログラムか、セキュリティプログラムが画面を隠しています。このような画面はキャプチャしません。',
    'zh-Hans': '截取的位置全是黑色。可能是该程序禁止截图，或安全程序遮住了屏幕。这类画面不会截取。',
    vi: 'Chỗ vừa chụp toàn màu đen. Có thể chương trình đó chặn chụp màn hình hoặc phần mềm bảo mật đã che màn hình. Những màn hình như vậy sẽ không được chụp.'
  },
  '검은 곳이 많습니다. 캡처를 막은 화면이 섞였을 수 있으니 확인하세요.': {
    en: 'Much of the image is black. It may include a screen that blocks captures, so check it.',
    ja: '黒い部分が多くなっています。キャプチャを禁止した画面が混ざっている可能性があるので、確認してください。',
    'zh-Hans': '黑色部分较多。其中可能包含禁止截图的画面，请确认。',
    vi: 'Có nhiều chỗ màu đen. Có thể lẫn màn hình chặn chụp, hãy kiểm tra.'
  },
  '캡처를 버릴까요?': { en: 'Discard this capture?', ja: 'キャプチャを破棄しますか?', 'zh-Hans': '要放弃这张截图吗？', vi: 'Bỏ ảnh chụp này?' },
  '단 주석도 함께 사라지며 되돌릴 수 없습니다.': {
    en: 'Your annotations will be lost too. This can’t be undone.',
    ja: '付けた注釈も一緒に失われ、元に戻せません。',
    'zh-Hans': '添加的批注也会一并丢失，且无法撤销。',
    vi: 'Chú thích đã thêm cũng sẽ mất. Không thể hoàn tác.'
  },
  '캡처 {n}장을 버릴까요?': { en: 'Discard {n, plural, one {# capture} other {# captures}}?', ja: 'キャプチャ{n}枚を破棄しますか?', 'zh-Hans': '要放弃 {n} 张截图吗？', vi: 'Bỏ {n} ảnh chụp?' },
  '\'{title}\'에 붙였습니다.': { en: 'Attached to “{title}”.', ja: '「{title}」に添付しました。', 'zh-Hans': '已附加到“{title}”。', vi: 'Đã đính kèm vào “{title}”.' },
  '복사했습니다.': { en: 'Copied.', ja: 'コピーしました。', 'zh-Hans': '已复制。', vi: 'Đã sao chép.' },
  '파일로 저장했습니다.': { en: 'Saved as a file.', ja: 'ファイルに保存しました。', 'zh-Hans': '已保存为文件。', vi: 'Đã lưu thành tệp.' },
  '앞 캡처': { en: 'Previous capture', ja: '前のキャプチャ', 'zh-Hans': '上一张截图', vi: 'Ảnh chụp trước' },
  '다음 캡처': { en: 'Next capture', ja: '次のキャプチャ', 'zh-Hans': '下一张截图', vi: 'Ảnh chụp tiếp theo' },
  '창을 찍는 중': { en: 'Capturing the window', ja: 'ウィンドウをキャプチャ中', 'zh-Hans': '正在截取窗口', vi: 'Đang chụp cửa sổ' },
  '스크롤 캡처를 준비하는 중': { en: 'Preparing scrolling capture', ja: 'スクロールキャプチャを準備中', 'zh-Hans': '正在准备滚动截图', vi: 'Đang chuẩn bị chụp cuộn' },
  '찍지 못했습니다': { en: 'Couldn’t capture', ja: 'キャプチャできませんでした', 'zh-Hans': '无法截图', vi: 'Không chụp được' },
  '찍은 그림. 가로 {width}, 세로 {height}': {
    en: 'Captured image. Width {width}, height {height}',
    ja: 'キャプチャした画像。横{width}、縦{height}',
    'zh-Hans': '截取的图片。宽 {width}，高 {height}',
    vi: 'Ảnh đã chụp. Ngang {width}, dọc {height}'
  },
  '창을 읽지 못했습니다. 최소화했는지 확인하세요.': {
    en: 'Couldn’t read the window. Check whether it’s minimized.',
    ja: 'ウィンドウを読み取れませんでした。最小化していないか確認してください。',
    'zh-Hans': '无法读取窗口。请确认窗口是否已最小化。',
    vi: 'Không đọc được cửa sổ. Hãy kiểm tra xem cửa sổ có bị thu xuống không.'
  },
  '찍을 모양을 그리세요 · 누르거나 Enter로 꼭짓점을 놓고, 처음 점에서 닫습니다': {
    en: 'Draw the shape to capture · Click or press Enter to place corners, and close it at the first point',
    ja: 'キャプチャする形を描いてください · クリックかEnterで頂点を置き、最初の点で閉じます',
    'zh-Hans': '请绘制要截取的形状 · 点按或按 Enter 放置顶点，在起点处闭合',
    vi: 'Vẽ hình cần chụp · Nhấn chuột hoặc nhấn Enter để đặt đỉnh, khép lại ở điểm đầu tiên'
  },
  '점 {n}개': { en: '{n, plural, one {# point} other {# points}}', ja: '点{n}個', 'zh-Hans': '{n} 个点', vi: '{n} điểm' },
  '꼭짓점 {n}개. 화살표로 옮겨 Enter로 더 놓고, 처음 자리에서 Enter를 누르면 찍습니다.': {
    en: '{n, plural, one {# corner} other {# corners}}. Move with the arrow keys and press Enter to place more. Press Enter at the starting point to capture.',
    ja: '頂点{n}個。矢印キーで動かしてEnterで追加します。最初の場所でEnterを押すとキャプチャします。',
    'zh-Hans': '{n} 个顶点。用方向键移动，按 Enter 继续放置；回到起点按 Enter 即可截取。',
    vi: '{n} đỉnh. Dùng phím mũi tên để di chuyển và nhấn Enter để đặt thêm. Nhấn Enter tại điểm đầu tiên để chụp.'
  },
  '찍을 곳을 끌어서 고르세요 · Space 이 화면 전체': {
    en: 'Drag to select what to capture · Space for this whole screen',
    ja: 'キャプチャする場所をドラッグして選んでください · Spaceでこの画面全体',
    'zh-Hans': '请拖动选择截取位置 · 按 Space 截取整个屏幕',
    vi: 'Kéo để chọn chỗ cần chụp · Space: toàn bộ màn hình này'
  },
  '시작한 자리를 정했습니다. 화살표로 끝을 옮기고 Enter를 누르세요.': {
    en: 'The starting point is set. Move the end with the arrow keys, then press Enter.',
    ja: '開始位置を決めました。矢印キーで終わりの位置を動かし、Enterを押してください。',
    'zh-Hans': '已确定起点。请用方向键移动终点，然后按 Enter。',
    vi: 'Đã đặt điểm bắt đầu. Hãy dùng phím mũi tên để di chuyển điểm cuối rồi nhấn Enter.'
  },
  '찍을 모니터를 누르세요 · Enter 이 모니터 · A 모니터 모두': {
    en: 'Click a monitor to capture · Enter for this monitor · A for all monitors',
    ja: 'キャプチャするモニターをクリックしてください · Enterでこのモニター · Aですべてのモニター',
    'zh-Hans': '请点按要截取的显示器 · 按 Enter 截取此显示器 · 按 A 截取所有显示器',
    vi: 'Nhấn vào màn hình cần chụp · Enter: màn hình này · A: mọi màn hình'
  },
  '화면을 누르거나 Enter를 치면 찍습니다': { en: 'Click the screen or press Enter to capture', ja: '画面をクリックするかEnterを押すとキャプチャします', 'zh-Hans': '点按屏幕或按 Enter 即可截取', vi: 'Nhấn vào màn hình hoặc nhấn Enter để chụp' },
  '내용이 움직이는 곳만 끌어서 고르세요 · 고른 뒤에 직접 내리면 이어 붙입니다': {
    en: 'Drag over only the part that scrolls · Then scroll down yourself and it’s joined into one image',
    ja: '内容が動く部分だけをドラッグして選んでください · 選んだ後に自分で下へスクロールすると、つなぎ合わせます',
    'zh-Hans': '请只拖选内容会滚动的部分 · 选好后自行向下滚动，即可拼接',
    vi: 'Chỉ kéo chọn phần nội dung cuộn được · Chọn xong, hãy tự cuộn xuống để ghép nối'
  },
  '새로 고침': { en: 'Refresh', ja: '再読み込み', 'zh-Hans': '刷新', vi: 'Làm mới' },
  '찍을 창이 없습니다. 최소화한 창은 나오지 않습니다.': {
    en: 'There are no windows to capture. Minimized windows aren’t shown.',
    ja: 'キャプチャできるウィンドウがありません。最小化したウィンドウは表示されません。',
    'zh-Hans': '没有可截取的窗口。已最小化的窗口不会显示。',
    vi: 'Không có cửa sổ nào để chụp. Cửa sổ đã thu xuống sẽ không hiện ra.'
  },
  '지난 자리': { en: 'Last area', ja: '前回の場所', 'zh-Hans': '上次的位置', vi: 'Chỗ vừa rồi' },
  'DotMemo 보이기': { en: 'Show DotMemo', ja: 'DotMemo を表示', 'zh-Hans': '显示 DotMemo', vi: 'Hiện DotMemo' },
  '커서': { en: 'Cursor', ja: 'カーソル', 'zh-Hans': '光标', vi: 'Con trỏ' },
  '영역의 크기': { en: 'Region size', ja: '領域のサイズ', 'zh-Hans': '区域大小', vi: 'Kích thước vùng' },
  '마음대로': { en: 'Any size', ja: '自由', 'zh-Hans': '任意大小', vi: 'Tùy ý' },
  '{a}:{b} 비율': { en: '{a}:{b} ratio', ja: '{a}:{b}の比率', 'zh-Hans': '{a}:{b} 比例', vi: 'Tỷ lệ {a}:{b}' },
  '기다릴 시간': { en: 'Delay', ja: '待ち時間', 'zh-Hans': '延时', vi: 'Thời gian chờ' },
  '{n}초 뒤': { en: 'In {n} sec', ja: '{n}秒後', 'zh-Hans': '{n} 秒后', vi: 'Sau {n} giây' },
  '찍을 모니터': { en: 'Monitor to capture', ja: 'キャプチャするモニター', 'zh-Hans': '要截取的显示器', vi: 'Màn hình cần chụp' },
  '모니터 하나': { en: 'One monitor', ja: 'モニター1台', 'zh-Hans': '一台显示器', vi: 'Một màn hình' },
  '모니터 모두 한 장으로': { en: 'All monitors in one image', ja: 'すべてのモニターを1枚に', 'zh-Hans': '所有显示器合为一张', vi: 'Mọi màn hình trong một ảnh' },
  '막대 옮기기. 화살표로 옮깁니다.': { en: 'Move the toolbar. Use the arrow keys.', ja: 'ツールバーを移動。矢印キーで動かします。', 'zh-Hans': '移动工具栏。用方向键移动。', vi: 'Di chuyển thanh công cụ. Dùng phím mũi tên để di chuyển.' },
  '찍는 방식': { en: 'Capture mode', ja: 'キャプチャの方法', 'zh-Hans': '截图方式', vi: 'Cách chụp' },
  '영역의 크기 고르기': { en: 'Choose region size', ja: '領域のサイズを選択', 'zh-Hans': '选择区域大小', vi: 'Chọn kích thước vùng' },
  '찍을 모니터 고르기': { en: 'Choose monitor to capture', ja: 'キャプチャするモニターを選択', 'zh-Hans': '选择要截取的显示器', vi: 'Chọn màn hình cần chụp' },
  '기다릴 시간 고르기': { en: 'Choose delay', ja: '待ち時間を選択', 'zh-Hans': '选择延时', vi: 'Chọn thời gian chờ' },
  '{seconds}초 뒤': { en: 'In {seconds} sec', ja: '{seconds}秒後', 'zh-Hans': '{seconds} 秒后', vi: 'Sau {seconds} giây' },
  '지금까지 이은 모습': { en: 'Image joined so far', ja: 'ここまでつなぎ合わせた画像', 'zh-Hans': '目前已拼接的图片', vi: 'Ảnh đã ghép đến lúc này' },
  '· 끊긴 곳 {breaks}': { en: '· {breaks, plural, one {# gap} other {# gaps}}', ja: '· 途切れ{breaks}か所', 'zh-Hans': '· {breaks} 处断开', vi: '· {breaks} chỗ đứt' },
  '캡처 단축키를 다시 눌러도 끝납니다.': {
    en: 'You can also press the capture shortcut again to finish.',
    ja: 'キャプチャのショートカットをもう一度押しても終了します。',
    'zh-Hans': '再次按截图快捷键也可以结束。',
    vi: 'Nhấn lại phím tắt chụp màn hình cũng sẽ kết thúc.'
  },
  '여기서 이어지지 않았습니다': { en: 'Not joined here', ja: 'ここでつながっていません', 'zh-Hans': '此处未能拼接', vi: 'Chỗ này không ghép được' },
  '이어 붙이지 못했습니다.': { en: 'Couldn’t join the images.', ja: 'つなぎ合わせられませんでした。', 'zh-Hans': '无法拼接。', vi: 'Không ghép nối được.' },
  '화면을 읽는 중입니다.': { en: 'Reading the screen.', ja: '画面を読み取っています。', 'zh-Hans': '正在读取屏幕。', vi: 'Đang đọc màn hình.' },
  '테두리 안에서 천천히 내리세요.': { en: 'Scroll down slowly inside the frame.', ja: '枠の中でゆっくり下へスクロールしてください。', 'zh-Hans': '请在边框内缓慢向下滚动。', vi: 'Hãy cuộn xuống từ từ trong khung.' },
  '이어 붙이고 있습니다.': { en: 'Joining the images.', ja: 'つなぎ合わせています。', 'zh-Hans': '正在拼接。', vi: 'Đang ghép nối.' },
  '똑같은 줄이 이어져 얼마나 내렸는지 알 수 없습니다. 줄이 빠질 수 있습니다.': {
    en: 'Identical lines keep repeating, so there’s no way to tell how far you scrolled. Some lines may be missed.',
    ja: '同じ行が続いているため、どれだけスクロールしたか分かりません。行が抜けることがあります。',
    'zh-Hans': '连续出现相同的行，无法判断滚动了多少。可能会漏掉一些行。',
    vi: 'Các dòng giống hệt nhau nối tiếp nên không biết đã cuộn bao nhiêu. Có thể bị sót dòng.'
  },
  '이어지는 곳을 놓쳤습니다. 조금 위로 올렸다가 천천히 내리세요.': {
    en: 'Lost track of where to join. Scroll up a little, then slowly back down.',
    ja: 'つながる場所を見失いました。少し上に戻してから、ゆっくり下へスクロールしてください。',
    'zh-Hans': '找不到衔接的位置。请稍微向上滚动，再缓慢向下滚动。',
    vi: 'Đã mất chỗ nối. Hãy cuộn lên một chút rồi cuộn xuống từ từ.'
  },
  '이어지지 않은 곳이 {breaks}군데 있습니다. 그림에 띠로 표시했습니다. 줄이 빠졌을 수 있으니 확인하세요.': {
    en: 'There {breaks, plural, one {is # place} other {are # places}} where the image didn’t join, marked with a band. Lines may be missing, so check the image.',
    ja: 'つながっていない場所が{breaks}か所あります。画像に帯で示しました。行が抜けている可能性があるので、確認してください。',
    'zh-Hans': '有 {breaks} 处未能拼接，已在图片中用色带标出。可能漏掉了一些行，请确认。',
    vi: 'Có {breaks} chỗ không ghép được, đã đánh dấu bằng dải màu trên ảnh. Có thể bị sót dòng, hãy kiểm tra.'
  },
  '똑같은 줄이 이어진 곳이 있습니다. 줄이 빠졌을 수 있으니 확인하세요.': {
    en: 'Identical lines repeat in some places. Lines may be missing, so check the image.',
    ja: '同じ行が続いている場所があります。行が抜けている可能性があるので、確認してください。',
    'zh-Hans': '有些地方连续出现相同的行。可能漏掉了一些行，请确认。',
    vi: 'Có chỗ các dòng giống hệt nhau nối tiếp. Có thể bị sót dòng, hãy kiểm tra.'
  },
  '한 번에 이을 수 있는 길이를 다 채워 여기까지 찍었습니다.': {
    en: 'The capture stopped here because it reached the maximum length.',
    ja: '一度につなげられる長さの上限に達したため、ここまでキャプチャしました。',
    'zh-Hans': '已达到一次可拼接的最大长度，因此截取到这里为止。',
    vi: 'Đã đạt độ dài tối đa có thể ghép một lần nên chỉ chụp đến đây.'
  },
  '화면의 크기가 바뀌어 그 앞까지 찍었습니다.': {
    en: 'The screen size changed, so only the part before that was captured.',
    ja: '画面のサイズが変わったため、その前までキャプチャしました。',
    'zh-Hans': '屏幕大小发生变化，因此只截取到变化之前。',
    vi: 'Kích thước màn hình đã thay đổi nên chỉ chụp đến trước chỗ đó.'
  },
  '캡처를 막은 화면이 나와 그 앞까지 찍었습니다.': {
    en: 'A screen that blocks captures appeared, so only the part before that was captured.',
    ja: 'キャプチャを禁止した画面が出たため、その前までキャプチャしました。',
    'zh-Hans': '出现了禁止截图的画面，因此只截取到该画面之前。',
    vi: 'Xuất hiện màn hình chặn chụp nên chỉ chụp đến trước chỗ đó.'
  },
  '찍기까지 남은 시간': { en: 'Time until capture', ja: 'キャプチャまでの残り時間', 'zh-Hans': '距离截图的剩余时间', vi: 'Thời gian còn lại trước khi chụp' },
  '얼린 화면. 화살표로 옮기고 Enter로 고릅니다.': {
    en: 'Frozen screen. Move with the arrow keys and select with Enter.',
    ja: '静止した画面。矢印キーで動かし、Enterで選びます。',
    'zh-Hans': '静止的画面。用方向键移动，按 Enter 选择。',
    vi: 'Màn hình đã dừng hình. Dùng phím mũi tên để di chuyển và nhấn Enter để chọn.'
  },
  '스크롤 캡처의 자리': { en: 'Scrolling capture area', ja: 'スクロールキャプチャの場所', 'zh-Hans': '滚动截图的位置', vi: 'Vùng chụp cuộn' }
} as const satisfies TextTable
