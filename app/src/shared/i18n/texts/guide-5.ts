import type { TextTable } from '.'

/** 5.31.0의 가이드와 새로운 기능 */
export default {
  '글로 복사되지 않는 화면의 글자를 읽어 클립보드에 넣습니다. {{command_palette}}에서 ‘화면 글자 복사’를 찾거나 도구 화면의 ‘바로 하기’에서 누르고 읽을 곳을 끌어서 고릅니다. 이미 찍었으면 작은 창의 ‘글자 복사’를 누릅니다. 읽은 글은 그 창에서 고쳐 다시 복사합니다. 한국어, 영어, 숫자를 읽고 틀린 글자가 있을 수 있으니 숫자와 이름은 확인하세요. 이 컴퓨터에서만 읽고 그림도 글도 파일로 남기지 않습니다. 단축키는 설정의 ‘도구’에서 정합니다.': {
    en: 'Reads text on the screen that can’t be copied and puts it on the clipboard. Find “Copy text from screen” in {{command_palette}} or press it under “Quick actions” on the Tools page, then drag over the area to read. If you have already captured, press “Copy text” in the small window. You can edit the text there and copy it again. It reads Korean, English and numbers, and some characters may be wrong, so check numbers and names. Reading happens only on this computer, and neither the picture nor the text is saved to a file. Set a shortcut under “Tools” in Settings.',
    ja: 'コピーできない画面の文字を読み取り、クリップボードに入れます。{{command_palette}}で「画面の文字をコピー」を探すか、ツール画面の「すぐに使う」で押し、読み取る範囲をドラッグします。すでに撮った場合は、小さなウィンドウの「文字をコピー」を押します。読み取った文字はそのウィンドウで直してもう一度コピーできます。韓国語、英語、数字を読み取ります。間違った文字が含まれることがあるので、数字と名前は確認してください。このパソコンの中だけで読み取り、画像も文字もファイルに残しません。ショートカットは設定の「ツール」で決めます。',
    'zh-Hans': '读取屏幕上无法复制的文字并放入剪贴板。在{{command_palette}}中查找“复制屏幕文字”，或在工具页面的“快捷操作”中点击，然后拖动选择要读取的区域。如果已经截图，请点击小窗口中的“复制文字”。读取的文字可以在该窗口中修改后再次复制。可读取韩语、英语和数字，可能有误读，请核对数字和姓名。只在这台电脑上读取，图片和文字都不会保存为文件。快捷键在设置的“工具”中设定。',
    vi: 'Đọc chữ trên màn hình không sao chép được và đưa vào bảng nhớ tạm. Tìm “Sao chép chữ trên màn hình” trong {{command_palette}} hoặc nhấn ở mục “Làm nhanh” trên trang Công cụ, rồi kéo để chọn vùng cần đọc. Nếu đã chụp rồi, hãy nhấn “Sao chép chữ” trong cửa sổ nhỏ. Bạn có thể sửa chữ trong cửa sổ đó rồi sao chép lại. Đọc được tiếng Hàn, tiếng Anh và số; có thể có ký tự sai nên hãy kiểm tra số và tên. Chỉ đọc trên máy này, không lưu hình hay chữ thành tệp. Đặt phím tắt ở mục “Công cụ” trong Cài đặt.'
  },
  '여러 날 일정': {
    en: 'Multi-day events',
    ja: '複数日の予定',
    'zh-Hans': '多日日程',
    vi: 'Lịch nhiều ngày'
  },
  '출장이나 교육처럼 며칠 이어지는 일정은 달력의 날짜를 우클릭하고 ‘여러 날 일정 넣기…’로 넣습니다. ‘새 기록’ 옆의 화살표에도 있습니다. 월과 주 보기에 띠 하나로 보이고, 누르면 고치고, 월 보기에서 끌거나 [[Alt+→]]를 누르면 통째로 옮깁니다. 우클릭하면 그 이름으로 새 기록을 만듭니다. 연차 개수에는 들지 않고, 찾기와 보고서에는 나오지 않습니다.': {
    en: 'For a trip or training that lasts several days, right-click a date in the calendar and choose “Add multi-day event…”. It is also under the arrow next to “New note”. It appears as one band in the month and week views. Click it to edit; in the month view, drag it or press [[Alt+→]] to move all of it. Right-click it to create a note with the same name. It doesn’t count as leave, and it doesn’t appear in search or reports.',
    ja: '出張や研修のように何日も続く予定は、カレンダーの日付を右クリックし、「複数日の予定を追加…」で追加します。「新しいノート」の横の矢印にもあります。月と週の表示に1本の帯で表示され、クリックすると編集でき、月の表示でドラッグするか[[Alt+→]]を押すと丸ごと移動します。右クリックすると、その名前で新しいノートを作ります。年休の日数には含まれず、検索とレポートには出ません。',
    'zh-Hans': '出差或培训等持续多天的日程，请在日历中右键单击日期，选择“添加多日日程…”。“新建笔记”旁边的箭头里也有。它在月视图和周视图中显示为一条色带，单击可修改，在月视图中拖动或按 [[Alt+→]] 可整体移动。右键单击可以用该名称新建笔记。它不计入年假天数，也不会出现在搜索和报告中。',
    vi: 'Với chuyến công tác hay khóa đào tạo nhiều ngày, hãy nhấp chuột phải vào ngày trong lịch và chọn “Thêm lịch nhiều ngày…”. Mục này cũng có ở mũi tên cạnh “Ghi chú mới”. Lịch hiện thành một dải ở chế độ xem tháng và tuần. Nhấp để sửa; ở chế độ xem tháng, kéo hoặc nhấn [[Alt+→]] để chuyển cả dải. Nhấp chuột phải để tạo ghi chú mới với tên đó. Lịch này không tính vào số ngày phép và không xuất hiện trong tìm kiếm hay báo cáo.'
  }
} satisfies TextTable
