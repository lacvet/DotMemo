import type { TextTable } from '.'

/** 5.32.0의 가이드와 새로운 기능 */
export default {
  '여러 줄의 서식 바꾸기': {
    en: 'Format several lines',
    ja: '複数行の書式を変える',
    'zh-Hans': '更改多行格式',
    vi: 'Đổi định dạng nhiều dòng'
  },
  '끌어서 여러 줄을 고르면 위에 막대가 나옵니다. 제목, 체크리스트, 목록 같은 종류와 굵게, 글자 크기, 색을 고른 줄에 한 번에 씁니다. 키보드로는 [[Alt+F10]]을 눌러 막대로 들어가고, [[←]]와 [[→]]로 옮기고, [[Esc]]로 본문에 돌아옵니다. 맥에서는 [[fn]]도 함께 눌러야 할 수 있습니다.': {
    en: 'Drag over several lines and a bar appears above them. The type, such as heading, checklist or list, and bold, text size and color apply to all the selected lines at once. From the keyboard, press [[Alt+F10]] to enter the bar, [[←]] and [[→]] to move, and [[Esc]] to return to the text. On a Mac you may also need to hold [[fn]].',
    ja: '複数行をドラッグして選ぶと、上にバーが表示されます。見出し、チェックリスト、リストなどの種類と、太字、文字サイズ、色を、選んだ行に一度に適用します。キーボードでは [[Alt+F10]] でバーに入り、[[←]] と [[→]] で移動し、[[Esc]] で本文に戻ります。Mac では [[fn]] も一緒に押す必要がある場合があります。',
    'zh-Hans': '拖动选中多行后，上方会出现格式栏。标题、清单、列表等类型以及加粗、文字大小、颜色会一次应用到所选各行。用键盘时，按 [[Alt+F10]] 进入格式栏，用 [[←]] 和 [[→]] 移动，按 [[Esc]] 返回正文。在 Mac 上可能还需要同时按 [[fn]]。',
    vi: 'Kéo chọn nhiều dòng thì một thanh hiện ra phía trên. Kiểu như tiêu đề, danh sách kiểm, danh sách cùng chữ đậm, cỡ chữ và màu được áp dụng cho mọi dòng đã chọn cùng lúc. Với bàn phím, nhấn [[Alt+F10]] để vào thanh, [[←]] và [[→]] để di chuyển, [[Esc]] để về nội dung. Trên Mac có thể cần nhấn thêm [[fn]].'
  },
  '본문에서 [[Ctrl]]을 누른 채 휠을 굴리면 본문만 50%에서 300%까지 커지고 작아집니다. 터치패드에서는 두 손가락을 벌리거나 오므립니다. 다른 화면의 글자와 저장되는 글은 그대로입니다. 알림의 ‘원래 크기로’를 누르면 100%로 돌아가고, 설정의 ‘편집기’에서도 고릅니다.': {
    en: 'Hold [[Ctrl]] and scroll over the text to zoom only the text, from 50% to 300%. On a touchpad, spread or pinch two fingers. Text elsewhere in the app and what is saved stay the same. Press “Reset size” in the notice to return to 100%, or choose a size under “Editor” in Settings.',
    ja: '本文で [[Ctrl]] を押しながらホイールを回すと、本文だけが50%から300%まで拡大、縮小されます。タッチパッドでは2本の指を広げたり閉じたりします。ほかの画面の文字と保存される文章は変わりません。通知の「元のサイズに戻す」を押すと100%に戻り、設定の「エディター」でも選べます。',
    'zh-Hans': '在正文中按住 [[Ctrl]] 滚动滚轮，只有正文会在 50% 到 300% 之间放大或缩小。在触控板上张开或捏合两指即可。其他界面的文字和保存的内容不变。点击通知中的“恢复原大小”可回到 100%，也可在设置的“编辑器”中选择。',
    vi: 'Giữ [[Ctrl]] và lăn con lăn trên nội dung để chỉ phóng to hay thu nhỏ nội dung, từ 50% đến 300%. Trên bàn di chuột, hãy mở rộng hoặc chụm hai ngón tay. Chữ ở màn hình khác và nội dung được lưu không đổi. Nhấn “Về cỡ ban đầu” trong thông báo để về 100%, hoặc chọn trong mục “Trình soạn thảo” ở Cài đặt.'
  },
  'DotMemo 화면 찍기': {
    en: 'Capture DotMemo itself',
    ja: 'DotMemo の画面を撮る',
    'zh-Hans': '截取 DotMemo 界面',
    vi: 'Chụp màn hình DotMemo'
  },
  '앱에서 캡처를 켜면 DotMemo의 창은 잠시 숨습니다. DotMemo 화면을 찍으려면 막대에서 ‘DotMemo 보이기’를 누르거나 [[N]]을 누르세요. 창이 돌아오고 화면을 다시 읽습니다. 다음에도 그대로 켜져 있습니다. 다른 앱에서도 듣는 단축키로 시작하면 처음부터 창을 숨기지 않습니다.': {
    en: 'When you start a capture from the app, DotMemo’s windows hide for a moment. To capture DotMemo itself, press “Show DotMemo” in the bar or press [[N]]. The windows come back and the screen is read again. It stays on next time. If you start with the shortcut that works in other apps, the windows are never hidden.',
    ja: 'アプリからキャプチャを始めると、DotMemo のウィンドウは一時的に隠れます。DotMemo の画面を撮るには、バーの「DotMemo を表示」を押すか [[N]] を押します。ウィンドウが戻り、画面を読み直します。次回もオンのままです。ほかのアプリでも使えるショートカットで始めると、最初からウィンドウは隠れません。',
    'zh-Hans': '从应用中开始截图时，DotMemo 的窗口会暂时隐藏。要截取 DotMemo 界面，请点击栏中的“显示 DotMemo”或按 [[N]]。窗口会恢复，并重新读取屏幕。下次仍保持开启。如果用在其他应用中也有效的快捷键开始，窗口从一开始就不会隐藏。',
    vi: 'Khi bắt đầu chụp từ ứng dụng, cửa sổ DotMemo sẽ tạm ẩn. Để chụp chính DotMemo, nhấn “Hiện DotMemo” trên thanh hoặc nhấn [[N]]. Cửa sổ hiện lại và màn hình được đọc lại. Lần sau tùy chọn vẫn bật. Nếu bắt đầu bằng phím tắt dùng được trong ứng dụng khác, cửa sổ không bị ẩn ngay từ đầu.'
  },
  'DotMemo 화면 녹화하기': {
    en: 'Record DotMemo itself',
    ja: 'DotMemo の画面を録画する',
    'zh-Hans': '录制 DotMemo 界面',
    vi: 'Quay màn hình DotMemo'
  },
  '앱에서 녹화를 켜면 DotMemo의 창은 잠시 숨습니다. 막대에서 ‘DotMemo 보이기’를 누르거나 [[N]]을 누르면 창이 돌아와 함께 찍힙니다. 녹화 막대는 영상에 찍히지 않습니다. 다음에도 그대로 켜져 있습니다.': {
    en: 'When you start a recording from the app, DotMemo’s windows hide for a moment. Press “Show DotMemo” in the bar or press [[N]] and the windows come back and are recorded too. The recording bar does not appear in the video. It stays on next time.',
    ja: 'アプリから録画を始めると、DotMemo のウィンドウは一時的に隠れます。バーの「DotMemo を表示」を押すか [[N]] を押すと、ウィンドウが戻り、一緒に録画されます。録画バーは動画に映りません。次回もオンのままです。',
    'zh-Hans': '从应用中开始录屏时，DotMemo 的窗口会暂时隐藏。点击栏中的“显示 DotMemo”或按 [[N]]，窗口会恢复并一起录制。录屏栏不会出现在视频中。下次仍保持开启。',
    vi: 'Khi bắt đầu quay từ ứng dụng, cửa sổ DotMemo sẽ tạm ẩn. Nhấn “Hiện DotMemo” trên thanh hoặc nhấn [[N]] để cửa sổ hiện lại và được quay cùng. Thanh quay không xuất hiện trong video. Lần sau tùy chọn vẫn bật.'
  },
  '절차에서 마우스가 있던 자리': {
    en: 'Where the cursor was in a step',
    ja: '手順でカーソルがあった場所',
    'zh-Hans': '步骤中光标所在的位置',
    vi: 'Vị trí con trỏ trong từng bước'
  },
  '찍을 때 마우스가 어디 있었는지 다듬기 창에서 반투명한 점선 원으로 보입니다. [[Space]]나 아래의 화살표 단추로 끄고 켭니다. 만든 기록의 그림에는 들어가지 않습니다. 기록에도 남기려면 도구 막대의 타원이나 화살표로 그리세요.': {
    en: 'The editing window shows where the cursor was at capture as a faint dashed circle. Turn it off and on with [[Space]] or the arrow button at the bottom. It is not part of the pictures in the finished note. To keep a mark there, draw an ellipse or arrow from the toolbar.',
    ja: '撮ったときにカーソルがどこにあったかを、編集ウィンドウで半透明の点線の円で表示します。[[Space]] か下の矢印ボタンで表示を切り替えます。できあがったノートの画像には入りません。ノートにも残すには、ツールバーの楕円や矢印で描いてください。',
    'zh-Hans': '编辑窗口会用半透明的虚线圆圈显示截取时光标的位置。可用 [[Space]] 或下方的箭头按钮开关。生成的笔记图片中不会包含它。如果想在笔记中也保留标记，请用工具栏的椭圆或箭头绘制。',
    vi: 'Cửa sổ chỉnh sửa hiện vị trí con trỏ lúc chụp bằng vòng tròn nét đứt mờ. Bật tắt bằng [[Space]] hoặc nút mũi tên ở dưới. Vòng này không nằm trong hình của ghi chú đã tạo. Muốn giữ dấu trong ghi chú, hãy vẽ hình elip hoặc mũi tên từ thanh công cụ.'
  },
} satisfies TextTable
