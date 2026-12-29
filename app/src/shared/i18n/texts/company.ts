import type { TextTable } from '.'

export default {
  '설치판 (사용자 폴더)': { en: 'Installed (user folder)', ja: 'インストール版 (ユーザーフォルダー)', 'zh-Hans': '安装版（用户文件夹）', vi: 'Bản cài đặt (thư mục người dùng)' },
  '무설치판 (실행 파일 하나)': { en: 'Portable (single executable)', ja: 'ポータブル版 (実行ファイル1つ)', 'zh-Hans': '便携版（单个可执行文件）', vi: 'Bản không cần cài (một tệp thực thi)' },
  '압축을 풀어서 실행': { en: 'Run from an extracted folder', ja: '展開したフォルダーから実行', 'zh-Hans': '解压后运行', vi: 'Chạy từ thư mục đã giải nén' },
  '맥 앱': { en: 'Mac app', ja: 'Macアプリ', 'zh-Hans': 'Mac 应用', vi: 'Ứng dụng Mac' },
  '주소 열기': { en: 'Opening web addresses', ja: 'アドレスを開く', 'zh-Hans': '打开网址', vi: 'Mở địa chỉ web' },
  '메일 주소': { en: 'Email addresses', ja: 'メールアドレス', 'zh-Hans': '邮箱地址', vi: 'Địa chỉ email' },
  '문의': { en: 'Contact', ja: '問い合わせ先', 'zh-Hans': '联系方式', vi: 'Liên hệ' },
  '기본 브라우저로 엽니다': { en: 'Opens in the default browser', ja: '既定のブラウザーで開きます', 'zh-Hans': '用默认浏览器打开', vi: 'Mở bằng trình duyệt mặc định' },
  '열지 않습니다 (회사 정책)': { en: 'Not opened (company policy)', ja: '開きません (会社のポリシー)', 'zh-Hans': '不打开（公司策略）', vi: 'Không mở (chính sách công ty)' },
  '사내 주소만 엽니다: 사설 IP, 점 없는 이름, {hosts}': {
    en: 'Opens internal addresses only: private IPs, names without a dot, {hosts}',
    ja: '社内アドレスだけ開きます: プライベートIP、ドットのない名前、{hosts}',
    'zh-Hans': '只打开内部地址：私有 IP、不含点的名称、{hosts}',
    vi: 'Chỉ mở địa chỉ nội bộ: IP riêng, tên không có dấu chấm, {hosts}'
  },
  ' 그리고 ': { en: ' and ', ja: '、かつ ', 'zh-Hans': '，并且 ', vi: ' và ' },
  '사내 주소만 엽니다: 사설 IP, 점 없는 이름': {
    en: 'Opens internal addresses only: private IPs, names without a dot',
    ja: '社内アドレスだけ開きます: プライベートIP、ドットのない名前',
    'zh-Hans': '只打开内部地址：私有 IP、不含点的名称',
    vi: 'Chỉ mở địa chỉ nội bộ: IP riêng, tên không có dấu chấm'
  },
  '버전@@앱': { en: 'Version', ja: 'バージョン', 'zh-Hans': '版本', vi: 'Phiên bản' },
  '설치 방식': { en: 'Installation type', ja: 'インストール方法', 'zh-Hans': '安装方式', vi: 'Kiểu cài đặt' },
  '관리자 권한': { en: 'Administrator rights', ja: '管理者権限', 'zh-Hans': '管理员权限', vi: 'Quyền quản trị' },
  '쓰지 않습니다': { en: 'Not used', ja: '使いません', 'zh-Hans': '不使用', vi: 'Không dùng' },
  '자동 업데이트': { en: 'Automatic updates', ja: '自動更新', 'zh-Hans': '自动更新', vi: 'Tự động cập nhật' },
  '없습니다. 새 버전은 파일을 옮겨 와 직접 설치합니다': {
    en: 'None. New versions are installed by hand from a file brought to this computer',
    ja: 'ありません。新しいバージョンはファイルを持ち込んで手動でインストールします',
    'zh-Hans': '没有。新版本需将文件带到本机后手动安装',
    vi: 'Không có. Phiên bản mới được cài thủ công từ tệp chép vào máy'
  },
  '실행 파일': { en: 'Executable file', ja: '実行ファイル', 'zh-Hans': '可执行文件', vi: 'Tệp thực thi' },
  '연결': { en: 'Connections', ja: '接続', 'zh-Hans': '连接', vi: 'Kết nối' },
  '하지 않습니다. 앱 안에서 밖으로 가는 연결을 모두 막습니다': {
    en: 'None. The app blocks all outgoing connections from inside',
    ja: '行いません。アプリ内から外部への接続をすべてブロックします',
    'zh-Hans': '不连接。应用内部会阻止所有对外连接',
    vi: 'Không. Ứng dụng chặn mọi kết nối ra ngoài từ bên trong'
  },
  '켠 뒤 막은 연결': { en: 'Connections blocked since start', ja: '起動後にブロックした接続', 'zh-Hans': '启动后阻止的连接', vi: 'Kết nối đã chặn từ khi mở' },
  '{n}건': { en: '{n}', ja: '{n}件', 'zh-Hans': '{n} 次', vi: '{n}' },
  '점검': { en: 'Check', ja: '確認', 'zh-Hans': '检查', vi: 'Kiểm tra' },
  '아직 하지 않았습니다': { en: 'Not run yet', ja: 'まだ行っていません', 'zh-Hans': '尚未进行', vi: 'Chưa thực hiện' },
  '주소를 누르면': { en: 'When a web address is clicked', ja: 'アドレスをクリックすると', 'zh-Hans': '点按网址时', vi: 'Khi nhấn vào địa chỉ web' },
  '메일 주소를 누르면': { en: 'When an email address is clicked', ja: 'メールアドレスをクリックすると', 'zh-Hans': '点按邮箱地址时', vi: 'Khi nhấn vào địa chỉ email' },
  '메일 앱을 엽니다': { en: 'Opens the mail app', ja: 'メールアプリを開きます', 'zh-Hans': '打开邮件应用', vi: 'Mở ứng dụng thư' },
  '앱이 스스로 막는 것은 실수로 나가는 일을 줄입니다. 보증은 회사의 방화벽으로 하세요.': {
    en: 'The app’s own blocking reduces accidental connections. For a guarantee, use your company’s firewall.',
    ja: 'アプリ自身によるブロックは、誤って外部に出ることを減らすものです。確実に保証するには会社のファイアウォールを使ってください。',
    'zh-Hans': '应用自身的阻止可减少意外外连。要确保万无一失，请使用公司的防火墙。',
    vi: 'Việc ứng dụng tự chặn giúp giảm kết nối ra ngoài do nhầm lẫn. Để bảo đảm chắc chắn, hãy dùng tường lửa của công ty.'
  },
  '첨부를 다른 프로그램으로 열면 그 프로그램의 연결은 막지 못합니다.': {
    en: 'If you open an attachment in another program, that program’s connections can’t be blocked.',
    ja: '添付ファイルをほかのプログラムで開くと、そのプログラムの接続はブロックできません。',
    'zh-Hans': '用其他程序打开附件时，无法阻止该程序的连接。',
    vi: 'Nếu mở tệp đính kèm bằng chương trình khác thì không chặn được kết nối của chương trình đó.'
  },
  '기록 속의 공유 폴더 링크를 열면 운영체제가 그 서버에 연결합니다. 처음 여는 서버는 먼저 묻습니다.': {
    en: 'Opening a shared folder link in a note makes the operating system connect to that server. The app asks first for servers you haven’t opened before.',
    ja: 'ノート内の共有フォルダーのリンクを開くと、OSがそのサーバーに接続します。初めて開くサーバーは先に確認します。',
    'zh-Hans': '打开笔记中的共享文件夹链接时，操作系统会连接该服务器。首次打开的服务器会先询问。',
    vi: 'Khi mở liên kết thư mục dùng chung trong ghi chú, hệ điều hành sẽ kết nối tới máy chủ đó. Ứng dụng hỏi trước với máy chủ mở lần đầu.'
  },
  '방화벽으로 확인하기': { en: 'Checking with a firewall', ja: 'ファイアウォールで確認する', 'zh-Hans': '用防火墙验证', vi: 'Kiểm tra bằng tường lửa' },
  '관리자 권한의 PowerShell에서 이 실행 파일의 나가는 연결을 막고 앱을 써 보세요. 모든 기능이 그대로 동작해야 합니다.': {
    en: 'In PowerShell with administrator rights, block outgoing connections for this executable file and use the app. Every feature should work as before.',
    ja: '管理者権限のPowerShellでこの実行ファイルの送信接続をブロックし、アプリを使ってみてください。すべての機能がそのまま動作するはずです。',
    'zh-Hans': '在具有管理员权限的 PowerShell 中阻止此可执行文件的出站连接，然后使用应用。所有功能都应照常工作。',
    vi: 'Trong PowerShell có quyền quản trị, hãy chặn kết nối ra ngoài của tệp thực thi này rồi dùng thử ứng dụng. Mọi tính năng phải hoạt động như cũ.'
  },
  'DotMemo 나가는 연결 막기': { en: 'Block DotMemo outgoing connections', ja: 'DotMemoの送信接続をブロック', 'zh-Hans': '阻止 DotMemo 出站连接', vi: 'Chặn kết nối ra ngoài của DotMemo' },
  '저장하는 곳': { en: 'Where data is stored', ja: '保存場所', 'zh-Hans': '存储位置', vi: 'Nơi lưu trữ' },
  '이 컴퓨터 밖으로 나갈 수 있는 길: {places}. 앱의 연결이 아니라 운영체제의 파일 쓰기이므로 앱이 막지 않습니다.': {
    en: 'Ways data can leave this computer: {places}. These are file writes by the operating system, not connections made by the app, so the app doesn’t block them.',
    ja: 'このパソコンの外に出る可能性のある経路: {places}。アプリの接続ではなくOSによるファイルの書き込みなので、アプリはブロックしません。',
    'zh-Hans': '数据可能离开此电脑的途径：{places}。这是操作系统的文件写入，不是应用的连接，因此应用不会阻止。',
    vi: 'Những đường dữ liệu có thể ra khỏi máy tính này: {places}. Đây là việc ghi tệp của hệ điều hành, không phải kết nối của ứng dụng, nên ứng dụng không chặn.'
  },
  '두 컴퓨터 맞추기 폴더': { en: 'two-computer sync folder', ja: '2台のパソコンの同期フォルダー', 'zh-Hans': '两台电脑的同步文件夹', vi: 'thư mục đồng bộ hai máy tính' },
  '함께 쓰는 폴더에 저장하지 않습니다.': { en: 'Nothing is saved to shared folders.', ja: '共有のフォルダーには保存しません。', 'zh-Hans': '不会保存到共用文件夹。', vi: 'Không lưu vào thư mục dùng chung.' },
  '두 컴퓨터 맞추기 폴더의 기록과 첨부는 암호화하지 않습니다. 폴더의 접근 권한으로 지키세요.': {
    en: 'Notes and attachments in the two-computer sync folder aren’t encrypted. Protect them with the folder’s access permissions.',
    ja: '2台のパソコンの同期フォルダーにあるノートと添付ファイルは暗号化しません。フォルダーのアクセス権で保護してください。',
    'zh-Hans': '两台电脑的同步文件夹中的笔记和附件不加密。请通过文件夹的访问权限加以保护。',
    vi: 'Ghi chú và tệp đính kèm trong thư mục đồng bộ hai máy tính không được mã hóa. Hãy bảo vệ bằng quyền truy cập thư mục.'
  },
  '그 폴더에 올린 첨부는 어느 컴퓨터도 쓰지 않게 되면 30일 뒤에 지웁니다. 목록에서 컴퓨터를 빼면 그 컴퓨터가 올린 파일을 지웁니다.': {
    en: 'Attachments put in that folder are deleted 30 days after no computer uses them. Removing a computer from the list deletes the files it put there.',
    ja: 'そのフォルダーに置いた添付ファイルは、どのパソコンも使わなくなってから30日後に削除します。一覧からパソコンを外すと、そのパソコンが置いたファイルを削除します。',
    'zh-Hans': '放入该文件夹的附件在没有任何电脑使用 30 天后删除。从列表中移除电脑时，会删除该电脑放入的文件。',
    vi: 'Tệp đính kèm đưa vào thư mục đó sẽ bị xóa sau 30 ngày kể từ khi không máy tính nào dùng. Khi bỏ một máy tính khỏi danh sách, các tệp do máy đó đưa lên sẽ bị xóa.'
  },
  '도구에서 ‘파일로 저장’을 누를 때만 그 도구의 폴더에 씁니다. 이름이 겹치면 번호를 붙이고 덮어쓰지 않습니다.': {
    en: 'Files are written to a tool’s folder only when you click “Save as file” in that tool. If the name is taken, a number is added; nothing is overwritten.',
    ja: 'ツールで「ファイルに保存」をクリックしたときだけ、そのツールのフォルダーに書き込みます。名前が重なる場合は番号を付け、上書きしません。',
    'zh-Hans': '只有在工具中点按“保存为文件”时，才会写入该工具的文件夹。名称重复时会加编号，不会覆盖。',
    vi: 'Chỉ ghi vào thư mục của công cụ khi bạn nhấn “Lưu thành tệp” trong công cụ đó. Nếu trùng tên thì thêm số, không ghi đè.'
  },
  '사용자가 내보내기, 백업, 첨부 저장으로 고른 폴더에도 파일을 씁니다.': {
    en: 'Files are also written to folders you choose for exports, backups and saved attachments.',
    ja: 'エクスポート、バックアップ、添付ファイルの保存でユーザーが選んだフォルダーにもファイルを書き込みます。',
    'zh-Hans': '也会将文件写入用户为导出、备份和保存附件所选的文件夹。',
    vi: 'Tệp cũng được ghi vào thư mục người dùng chọn khi xuất, sao lưu hoặc lưu tệp đính kèm.'
  },
  '쓰는 권한': { en: 'Permissions used', ja: '使用する権限', 'zh-Hans': '使用的权限', vi: 'Quyền được dùng' },
  '쓰는 것': { en: 'Used', ja: '使用するもの', 'zh-Hans': '使用项', vi: 'Có dùng' },
  '알림, 클립보드, 전역 단축키({keys}), 로그인할 때 시작(켰을 때만)': {
    en: 'Notifications, clipboard, global shortcuts ({keys}), start at login (only when turned on)',
    ja: '通知、クリップボード、グローバルショートカット({keys})、ログイン時に起動(オンにした場合のみ)',
    'zh-Hans': '通知、剪贴板、全局快捷键（{keys}）、登录时启动（仅在开启时）',
    vi: 'Thông báo, bảng nhớ tạm, phím tắt toàn cục ({keys}), mở khi đăng nhập (chỉ khi bật)'
  },
  '설치 파일이 만드는 것': { en: 'Created by the installer', ja: 'インストーラーが作成するもの', 'zh-Hans': '安装程序创建的内容', vi: 'Những gì trình cài đặt tạo ra' },
  '이 사용자의 시작 메뉴에 앱과 도구의 바로가기, ‘연결 프로그램’ 목록의 항목. 기본 앱은 바꾸지 않고, 앱을 지우면 함께 지웁니다': {
    en: 'Shortcuts to the app and its tools in this user’s Start menu, and an entry in the “Open with” list. Default apps aren’t changed, and all of this is removed when the app is uninstalled',
    ja: 'このユーザーのスタートメニューにアプリとツールのショートカット、「プログラムから開く」一覧の項目。既定のアプリは変更せず、アプリを削除すると一緒に削除します',
    'zh-Hans': '此用户“开始”菜单中的应用和工具快捷方式，以及“打开方式”列表中的一项。不更改默认应用，卸载应用时一并删除',
    vi: 'Lối tắt của ứng dụng và công cụ trong menu Start của người dùng này, một mục trong danh sách “Mở bằng”. Không đổi ứng dụng mặc định; khi gỡ ứng dụng thì xóa cùng'
  },
  '쓰지 않습니다 (회사 정책)': { en: 'Not used (company policy)', ja: '使いません (会社のポリシー)', 'zh-Hans': '不使用（公司策略）', vi: 'Không dùng (chính sách công ty)' },
  '사용자가 캡처를 시작할 때만 화면을 읽습니다. 스크롤 캡처는 끝낼 때까지 고른 자리를 계속 읽습니다. 붙이거나 저장하기 전에는 파일로 쓰지 않습니다. 캡처를 막아 둔 화면은 찍지 못합니다': {
    en: 'The screen is read only when the user starts a capture. Scrolling capture keeps reading the selected area until it’s finished. Nothing is written to a file until it’s attached or saved. Screens protected against capture can’t be captured',
    ja: 'ユーザーがキャプチャを開始したときだけ画面を読み取ります。スクロールキャプチャは終了するまで選んだ範囲を読み続けます。添付または保存するまでファイルには書き込みません。キャプチャが禁止された画面は撮れません',
    'zh-Hans': '仅在用户开始截图时读取屏幕。滚动截图会持续读取所选区域直到结束。添加或保存之前不会写入文件。禁止截图的画面无法截取',
    vi: 'Chỉ đọc màn hình khi người dùng bắt đầu chụp. Chụp cuộn đọc liên tục vùng đã chọn cho đến khi kết thúc. Không ghi thành tệp trước khi đính kèm hoặc lưu. Không chụp được màn hình đã chặn chụp'
  },
  '사용자가 녹화를 시작할 때만 화면을 읽습니다. 찍는 동안 데이터 폴더의 media에 바로 저장하고 밖으로 보내지 않습니다. 캡처를 막아 둔 창은 검게 찍힙니다. 컴퓨터 소리는 사용자가 켰을 때만 담습니다': {
    en: 'The screen is read only when the user starts recording. While recording, it’s saved directly to media in the data folder and never sent anywhere. Windows protected against capture are recorded as black. Computer sound is included only when the user turns it on',
    ja: 'ユーザーが録画を開始したときだけ画面を読み取ります。録画中はデータフォルダーのmediaに直接保存し、外部には送りません。キャプチャが禁止されたウィンドウは黒く録画されます。パソコンの音はユーザーがオンにしたときだけ録音します',
    'zh-Hans': '仅在用户开始录屏时读取屏幕。录制期间直接保存到数据文件夹的 media 中，不会对外发送。禁止截图的窗口会录成黑色。仅在用户开启时才录入电脑声音',
    vi: 'Chỉ đọc màn hình khi người dùng bắt đầu quay. Trong khi quay, dữ liệu được lưu thẳng vào media trong thư mục dữ liệu và không gửi ra ngoài. Cửa sổ đã chặn chụp sẽ hiện màu đen. Âm thanh máy tính chỉ được ghi khi người dùng bật'
  },
  '녹화할 때 사용자가 켰을 때만 듣습니다. 듣는 동안 소리의 크기가 보입니다': {
    en: 'Used only when the user turns it on for a screen recording. The volume is shown while it’s on',
    ja: '録画時にユーザーがオンにしたときだけ使います。使用中は音量が表示されます',
    'zh-Hans': '仅在录屏时由用户开启后使用。使用期间会显示音量',
    vi: 'Chỉ dùng khi người dùng bật trong lúc quay màn hình. Trong khi dùng, âm lượng được hiển thị'
  },
  '녹화할 때 사용자가 켰을 때와 회의를 녹음할 때만 듣습니다. 듣는 동안 소리의 크기가 보입니다': {
    en: 'Used only when the user turns it on for a screen recording and when recording a meeting. The volume is shown while it’s on',
    ja: '録画時にユーザーがオンにしたときと、会議を録音するときだけ使います。使用中は音量が表示されます',
    'zh-Hans': '仅在录屏时由用户开启后以及录制会议时使用。使用期间会显示音量',
    vi: 'Chỉ dùng khi người dùng bật trong lúc quay màn hình và khi ghi âm cuộc họp. Trong khi dùng, âm lượng được hiển thị'
  },
  '사용자가 기록에서 녹음을 시작할 때만 마이크를 듣습니다. 녹음하는 동안에는 앱에 표시가 있고, 다른 앱을 볼 때도 숨길 수 없는 막대가 떠 있습니다. 앱을 잠가도 녹음은 이어집니다. 소리는 데이터 폴더의 media에 바로 적고, 끝나면 그 기록의 첨부로 옮겨 다른 첨부처럼 백업에 넣고, 맞추기를 켰으면 맞추기 폴더에도 넣습니다. 소리 파일에는 줄마다의 시각과 소리의 크기만 함께 적고 제목이나 사람의 이름은 적지 않습니다': {
    en: 'The microphone is used only when the user starts recording in a note. While recording, the app shows an indicator, and a bar that can’t be hidden stays on screen even over other apps. Recording continues when the app is locked. The sound is written directly to media in the data folder. When recording ends, it becomes an attachment of that note, so it’s included in backups like other attachments and, if sync is on, in the sync folder. The sound file contains only the time of each line and the volume, not titles or people’s names',
    ja: 'ユーザーがノートで録音を開始したときだけマイクを使います。録音中はアプリに表示があり、ほかのアプリを見ているときも隠せないバーが表示されます。アプリをロックしても録音は続きます。音声はデータフォルダーのmediaに直接書き込み、終わるとそのノートの添付ファイルに移します。ほかの添付ファイルと同じようにバックアップに含め、同期がオンなら同期フォルダーにも入れます。音声ファイルには行ごとの時刻と音量だけを一緒に書き、タイトルや人の名前は書きません',
    'zh-Hans': '仅在用户于笔记中开始录音时使用麦克风。录音期间应用内有标识，查看其他应用时也会显示无法隐藏的浮动条。锁定应用后录音仍会继续。声音直接写入数据文件夹的 media，结束后移为该笔记的附件，与其他附件一样纳入备份；若已开启同步，也会放入同步文件夹。声音文件中只附带每行的时间和音量，不写入标题或人名',
    vi: 'Chỉ dùng micrô khi người dùng bắt đầu ghi âm trong ghi chú. Trong khi ghi, ứng dụng có dấu hiệu báo và một thanh không ẩn được vẫn hiện khi xem ứng dụng khác. Khóa ứng dụng thì vẫn ghi tiếp. Âm thanh được ghi thẳng vào media trong thư mục dữ liệu; khi kết thúc, bản ghi trở thành tệp đính kèm của ghi chú đó, được sao lưu như các tệp đính kèm khác và, nếu bật đồng bộ, được đưa vào thư mục đồng bộ. Tệp âm thanh chỉ kèm thời điểm của từng dòng và âm lượng, không kèm tiêu đề hay tên người'
  },
  '사용자가 고르거나 끌어다 놓은 영상, 소리, 그림, 자막만 읽습니다. 원본은 고치지 않고, 어디를 자르고 가렸는지는 데이터 폴더의 media에 따로 적습니다. 그 파일에는 원본의 경로가 들어 있고, 백업에도 함께 들어갑니다. 재생이 밀리거나 그래픽 장치를 쓰지 못하면 원본을 작게 줄인 미리 보기 파일을 이 사용자의 폴더에 4GB까지 만듭니다. 여기에는 가리기 전의 모습이 있습니다. 프로젝트나 원본을 지우면 이 파일도 지우며, 늦어도 동영상 편집을 다음에 열고 닫을 때 지웁니다. 글씨체를 고를 때 이 컴퓨터에 깔린 글꼴의 이름을 읽습니다. 가려서 만든 새 영상에는 가린 자리의 원래 모습이 들어가지 않지만, 원본에는 그대로 남아 있습니다': {
    en: 'Only videos, sounds, images and captions the user chooses or drops in are read. Originals aren’t changed; what was cut and redacted is written separately to media in the data folder. That file contains the paths of the originals and is included in backups. If playback lags or the graphics device can’t be used, smaller preview files of the originals are made in this user’s folder, up to 4GB. They show the picture before redaction. They’re deleted when the project or original is deleted, or at the latest when the video editor is next opened and closed. When choosing a font, the names of the fonts installed on this computer are read. A new video made with redaction doesn’t contain what was under the redacted areas, but the original still does',
    ja: 'ユーザーが選んだ、またはドロップした動画、音声、画像、字幕だけを読み取ります。元のファイルは変更せず、どこを切り、どこを隠したかはデータフォルダーのmediaに別に書き込みます。そのファイルには元のファイルのパスが含まれ、バックアップにも入ります。再生が遅れる場合やグラフィックデバイスを使えない場合は、元の動画を小さくしたプレビューファイルをこのユーザーのフォルダーに4GBまで作成します。これには隠す前の映像が含まれます。プロジェクトや元のファイルを削除するとこのファイルも削除し、遅くとも動画編集を次に開いて閉じるときに削除します。書体を選ぶときは、このパソコンにインストールされたフォントの名前を読み取ります。隠して作成した新しい動画には隠した部分の元の映像は入りませんが、元のファイルにはそのまま残っています',
    'zh-Hans': '只读取用户选择或拖入的视频、声音、图片和字幕。不修改原文件，剪切和遮盖的位置另外写入数据文件夹的 media。该文件包含原文件的路径，也会纳入备份。播放卡顿或无法使用图形设备时，会在此用户的文件夹中生成缩小的预览文件，最多 4GB，其中包含遮盖之前的画面。删除项目或原文件时会一并删除，最迟在下次打开并关闭视频编辑时删除。选择字体时会读取此电脑已安装字体的名称。遮盖后生成的新视频不包含被遮盖处的原画面，但原文件中仍然保留',
    vi: 'Chỉ đọc video, âm thanh, ảnh và phụ đề do người dùng chọn hoặc kéo thả vào. Tệp gốc không bị sửa; những chỗ đã cắt và che được ghi riêng vào media trong thư mục dữ liệu. Tệp đó chứa đường dẫn của tệp gốc và cũng nằm trong bản sao lưu. Nếu phát bị chậm hoặc không dùng được thiết bị đồ họa, ứng dụng tạo tệp xem trước thu nhỏ trong thư mục của người dùng này, tối đa 4GB. Các tệp này có hình ảnh trước khi che. Khi xóa dự án hoặc tệp gốc thì chúng cũng bị xóa, chậm nhất là vào lần mở rồi đóng phần dựng video tiếp theo. Khi chọn phông chữ, ứng dụng đọc tên các phông đã cài trên máy tính này. Video mới tạo sau khi che không chứa hình ảnh gốc ở chỗ đã che, nhưng tệp gốc vẫn còn nguyên'
  },
  '쓰지 않는 것': { en: 'Not used', ja: '使用しないもの', 'zh-Hans': '不使用项', vi: 'Không dùng' },
  '카메라, 위치, USB·블루투스 장치': { en: 'Camera, location, USB and Bluetooth devices', ja: 'カメラ、位置情報、USB・Bluetooth機器', 'zh-Hans': '摄像头、位置、USB 和蓝牙设备', vi: 'Máy ảnh, vị trí, thiết bị USB và Bluetooth' },
  '회사 정책': { en: 'Company policy', ja: '会社のポリシー', 'zh-Hans': '公司策略', vi: 'Chính sách công ty' },
  '켜짐 (회사 정책)': { en: 'On (company policy)', ja: 'オン (会社のポリシー)', 'zh-Hans': '已开启（公司策略）', vi: 'Đang bật (chính sách công ty)' },
  '켜짐': { en: 'On', ja: 'オン', 'zh-Hans': '已开启', vi: 'Đang bật' },
  '꺼짐': { en: 'Off', ja: 'オフ', 'zh-Hans': '已关闭', vi: 'Đang tắt' },
  '정책 파일': { en: 'Policy file', ja: 'ポリシーファイル', 'zh-Hans': '策略文件', vi: 'Tệp chính sách' },
  '{error}. 무엇을 막으려 했는지 알 수 없어 사내 모드를 켜 두었습니다': {
    en: '{error}. It’s unclear what the policy meant to block, so company mode was turned on',
    ja: '{error}。何をブロックしようとしたのか分からないため、社内モードをオンにしました',
    'zh-Hans': '{error}。无法得知策略要阻止什么，因此已开启公司模式',
    vi: '{error}. Không rõ chính sách muốn chặn gì nên đã bật chế độ công ty'
  },
  '모르는 항목': { en: 'Unknown entries', ja: '不明な項目', 'zh-Hans': '未知项', vi: 'Mục không xác định' },
  '{keys} (이 버전은 따르지 않습니다)': { en: '{keys} (ignored by this version)', ja: '{keys} (このバージョンでは適用されません)', 'zh-Hans': '{keys}（此版本不遵循）', vi: '{keys} (phiên bản này không áp dụng)' },
  '없습니다': { en: 'None', ja: 'ありません', 'zh-Hans': '没有', vi: 'Không có' },
  '전문은 설정의 정보 > 오픈소스 라이선스에서 글 파일로 저장할 수 있습니다.': {
    en: 'You can save the full texts as a text file in Settings under About > Open source licenses.',
    ja: '全文は設定の「情報 > オープンソースライセンス」でテキストファイルとして保存できます。',
    'zh-Hans': '可以在“设置”的“关于 > 开源许可证”中将全文保存为文本文件。',
    vi: 'Có thể lưu toàn văn thành tệp văn bản trong Cài đặt, mục Giới thiệu > Giấy phép mã nguồn mở.'
  },
  'DotMemo {version} 보안 요약': { en: 'DotMemo {version} security summary', ja: 'DotMemo {version} セキュリティ概要', 'zh-Hans': 'DotMemo {version} 安全摘要', vi: 'Tóm tắt bảo mật DotMemo {version}' },
  '{at} UTC에 앱이 만들었습니다.': { en: 'Created by the app at {at} UTC.', ja: '{at} UTCにアプリが作成しました。', 'zh-Hans': '由应用于 {at} UTC 创建。', vi: 'Do ứng dụng tạo lúc {at} UTC.' },
  '바깥 주소입니다': { en: 'This is an external address', ja: '外部のアドレスです', 'zh-Hans': '这是外部地址', vi: 'Đây là địa chỉ bên ngoài' },
  '사내 모드라서 열지 않았습니다.': { en: 'It wasn’t opened because company mode is on.', ja: '社内モードのため開きませんでした。', 'zh-Hans': '公司模式已开启，因此未打开。', vi: 'Không mở vì đang bật chế độ công ty.' },
  '주소를 열지 않습니다': { en: 'Web addresses aren’t opened', ja: 'アドレスは開きません', 'zh-Hans': '不打开网址', vi: 'Không mở địa chỉ web' },
  '회사 정책으로 막혀 있습니다.': { en: 'It’s blocked by company policy.', ja: '会社のポリシーで制限されています。', 'zh-Hans': '已被公司策略禁止。', vi: 'Bị chặn theo chính sách công ty.' },
  '메일 주소입니다': { en: 'This is an email address', ja: 'メールアドレスです', 'zh-Hans': '这是邮箱地址', vi: 'Đây là địa chỉ email' },
  '회사 정책으로 메일 앱을 열지 않습니다.': {
    en: 'Company policy doesn’t allow opening the mail app.',
    ja: '会社のポリシーにより、メールアプリを開きません。',
    'zh-Hans': '根据公司策略，不打开邮件应用。',
    vi: 'Theo chính sách công ty, ứng dụng thư không được mở.'
  },
  '문의: {contact}': { en: 'Contact: {contact}', ja: '問い合わせ先: {contact}', 'zh-Hans': '联系方式：{contact}', vi: 'Liên hệ: {contact}' },
  '회사 정책으로 사내 모드가 켜져 있습니다.': { en: 'Company mode is turned on by company policy.', ja: '会社のポリシーで社内モードがオンになっています。', 'zh-Hans': '公司模式已由公司策略开启。', vi: 'Chế độ công ty được bật theo chính sách công ty.' },
  '사내 주소는 회사 정책으로 정해져 있습니다.': { en: 'Internal addresses are set by company policy.', ja: '社内アドレスは会社のポリシーで決まっています。', 'zh-Hans': '内部地址由公司策略设定。', vi: 'Địa chỉ nội bộ do chính sách công ty quy định.' },
  '작업 스레드의 연결': { en: 'Worker thread connections', ja: '作業スレッドの接続', 'zh-Hans': '工作线程的连接', vi: 'Kết nối của luồng xử lý' },
  '화면의 실시간 통신(WebRTC)': { en: 'Real-time communication from the app window (WebRTC)', ja: '画面のリアルタイム通信(WebRTC)', 'zh-Hans': '界面的实时通信（WebRTC）', vi: 'Giao tiếp thời gian thực của giao diện (WebRTC)' },
  '사용자가 절차 기록에서 찍는 키나 단추를 누를 때만 화면을 읽습니다. 찍은 화면은 가리기 전 그대로 이 사용자의 앱 폴더 아래 StepDrafts에 파일로 두고, 기록을 만들거나 버리면 지웁니다. 암호화하지 않고 백업과 맞추기에 넣지 않습니다. 키보드로 친 글자는 읽지 않습니다': {
    en: 'The screen is read only when you press the capture key or button in step recording. Captured screens are kept uncovered as files under StepDrafts in this user’s app folder and deleted when the note is made or discarded. They are not encrypted and are not included in backup or sync. What you type is not read',
    ja: '手順の記録で撮影キーかボタンを押したときだけ画面を読み取ります。撮った画面は隠す前のまま、このユーザーのアプリフォルダー内のStepDraftsにファイルとして置き、ノートを作るか破棄すると削除します。暗号化せず、バックアップと同期に含めません。キーボードで打った文字は読み取りません',
    'zh-Hans': '仅在步骤记录中按下截图键或按钮时读取屏幕。截取的画面以未遮挡的原样保存在该用户应用文件夹下的 StepDrafts 中，生成笔记或放弃后删除。不加密，不纳入备份和同步。不读取键盘输入的文字',
    vi: 'Chỉ đọc màn hình khi bạn nhấn phím hoặc nút chụp trong ghi quy trình. Ảnh đã chụp được giữ ở dạng chưa che thành tệp trong StepDrafts thuộc thư mục ứng dụng của người dùng này và bị xóa khi tạo ghi chú hoặc bỏ. Không mã hóa, không đưa vào sao lưu và đồng bộ. Chữ bạn gõ không bị đọc'
  },
  '회사 양식 채우기는 사용자가 고른 Word 파일을 읽고 채운 새 파일을 고른 곳에 저장하며, 양식의 자리와 칸에 정한 것을 설정에 적습니다. 표 가져오기는 사용자가 고른 Excel·CSV 파일만 읽습니다. 암호가 걸렸거나 보안 프로그램이 잠근 파일은 읽지 않습니다': {
    en: 'Filling in a company form reads the Word file you choose, saves a new filled file where you choose, and records the form’s location and your choices for its blanks in the settings. Table import reads only the Excel or CSV file you choose. Files that are password-protected or locked by security software are not read',
    ja: '会社の様式への記入は、選んだWordファイルを読み、記入した新しいファイルを選んだ場所に保存し、様式の場所と欄の指定を設定に書きます。表の取り込みは選んだExcel・CSVファイルだけを読みます。パスワード付きやセキュリティソフトがロックしたファイルは読みません',
    'zh-Hans': '填写公司范本时读取您选择的 Word 文件，把填好的新文件保存到您选择的位置，并在设置中记录范本位置和各栏的选择。表格导入只读取您选择的 Excel 或 CSV 文件。带密码或被安全软件锁定的文件不读取',
    vi: 'Điền biểu mẫu công ty đọc tệp Word bạn chọn, lưu tệp mới đã điền vào nơi bạn chọn, và ghi vị trí biểu mẫu cùng lựa chọn cho từng ô vào cài đặt. Nhập bảng chỉ đọc tệp Excel hoặc CSV bạn chọn. Tệp có mật khẩu hoặc bị phần mềm bảo mật khóa không được đọc'
  },
  '첨부 파일에서 뽑은 글을 이 사용자의 앱 폴더 아래 SearchText에 둡니다. 그림의 글은 앱에 든 모델로 이 컴퓨터에서 읽습니다. 암호화하지 않고 백업과 맞추기에 넣지 않으며, 설정에서 끄면 지웁니다. 암호가 걸렸거나 복사를 막은 문서는 읽지 않습니다': {
    en: 'Text extracted from attachments is kept under SearchText in this user’s app folder. Text in images is read on this computer by models included in the app. It is not encrypted, is not included in backup or sync, and is deleted when the feature is turned off in Settings. Password-protected and copy-protected documents are not read',
    ja: '添付ファイルから読み取った文字は、このユーザーのアプリフォルダー内のSearchTextに置きます。画像の文字はアプリに含まれるモデルでこのパソコン上で読み取ります。暗号化せず、バックアップと同期に含めず、設定でオフにすると削除します。パスワード付きやコピー禁止の文書は読み取りません',
    'zh-Hans': '从附件提取的文字保存在该用户应用文件夹下的 SearchText 中。图片中的文字由应用内置模型在本机读取。不加密，不纳入备份和同步，在设置中关闭后删除。不读取带密码或禁止复制的文档',
    vi: 'Chữ trích từ tệp đính kèm được giữ trong SearchText thuộc thư mục ứng dụng của người dùng này. Chữ trong ảnh được đọc ngay trên máy này bằng mô hình có sẵn trong ứng dụng. Không mã hóa, không đưa vào sao lưu và đồng bộ, và bị xóa khi tắt trong Cài đặt. Không đọc tài liệu có mật khẩu hoặc chặn sao chép'
  }
} as const satisfies TextTable
