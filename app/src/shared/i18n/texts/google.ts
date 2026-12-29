import type { TextTable } from '.'

/** 구글 달력 잇기와 보기 */
export default {
  '구글 달력': {
    en: 'Google Calendar',
    ja: 'Googleカレンダー',
    'zh-Hans': 'Google 日历',
    vi: 'Google Lịch'
  },
  '구글 일정': {
    en: 'Google event',
    ja: 'Googleの予定',
    'zh-Hans': 'Google 日程',
    vi: 'Lịch Google'
  },
  '구글 달력 연결': {
    en: 'Google Calendar connection',
    ja: 'Googleカレンダーの接続',
    'zh-Hans': 'Google 日历连接',
    vi: 'Kết nối Google Lịch'
  },
  '구글이 클라이언트 ID나 보안 비밀번호를 받지 않았습니다. 다시 확인하세요.': {
    en: 'Google did not accept the client ID or client secret. Check them again.',
    ja: 'GoogleがクライアントIDまたはクライアントシークレットを受け付けませんでした。もう一度確認してください。',
    'zh-Hans': 'Google 未接受客户端 ID 或客户端密钥。请重新检查。',
    vi: 'Google không chấp nhận ID hoặc mã bí mật ứng dụng khách. Hãy kiểm tra lại.'
  },
  '구글이 지금은 답하지 못합니다. 잠시 뒤에 다시 하세요.': {
    en: 'Google can’t answer right now. Try again in a moment.',
    ja: 'Googleが今は応答できません。しばらくしてからもう一度お試しください。',
    'zh-Hans': 'Google 暂时无法响应。请稍后再试。',
    vi: 'Google hiện chưa trả lời được. Hãy thử lại sau giây lát.'
  },
  '구글이 거절했습니다({status}): {detail}': {
    en: 'Google refused the request ({status}): {detail}',
    ja: 'Googleが拒否しました（{status}）: {detail}',
    'zh-Hans': 'Google 拒绝了请求（{status}）：{detail}',
    vi: 'Google đã từ chối ({status}): {detail}'
  },
  '구글이 거절했습니다({status}).': {
    en: 'Google refused the request ({status}).',
    ja: 'Googleが拒否しました（{status}）。',
    'zh-Hans': 'Google 拒绝了请求（{status}）。',
    vi: 'Google đã từ chối ({status}).'
  },
  '구글에 닿지 않습니다. 인터넷 연결을 확인하세요.': {
    en: 'Can’t reach Google. Check your internet connection.',
    ja: 'Googleに接続できません。インターネット接続を確認してください。',
    'zh-Hans': '无法连接 Google。请检查互联网连接。',
    vi: 'Không kết nối được tới Google. Hãy kiểm tra kết nối internet.'
  },
  '구글의 답을 읽지 못했습니다. 잠시 뒤에 다시 하세요.': {
    en: 'Couldn’t read Google’s answer. Try again in a moment.',
    ja: 'Googleの応答を読み取れませんでした。しばらくしてからもう一度お試しください。',
    'zh-Hans': '无法读取 Google 的响应。请稍后再试。',
    vi: 'Không đọc được câu trả lời của Google. Hãy thử lại sau giây lát.'
  },
  '5분 동안 로그인하지 않아 그만두었습니다. 다시 이으세요.': {
    en: 'Stopped because no one signed in for 5 minutes. Connect again.',
    ja: '5分間ログインがなかったため中止しました。もう一度接続してください。',
    'zh-Hans': '5 分钟内未登录，已停止。请重新连接。',
    vi: 'Đã dừng vì không đăng nhập trong 5 phút. Hãy kết nối lại.'
  },
  '다 됐습니다. 이 창을 닫고 DotMemo로 돌아가세요.': {
    en: 'All done. Close this window and go back to DotMemo.',
    ja: '完了しました。このウィンドウを閉じてDotMemoに戻ってください。',
    'zh-Hans': '已完成。请关闭此窗口并返回 DotMemo。',
    vi: 'Xong rồi. Hãy đóng cửa sổ này và quay lại DotMemo.'
  },
  '잇지 않았습니다. 이 창을 닫고 DotMemo로 돌아가세요.': {
    en: 'Not connected. Close this window and go back to DotMemo.',
    ja: '接続しませんでした。このウィンドウを閉じてDotMemoに戻ってください。',
    'zh-Hans': '未连接。请关闭此窗口并返回 DotMemo。',
    vi: 'Chưa kết nối. Hãy đóng cửa sổ này và quay lại DotMemo.'
  },
  '구글에서 허락하지 않아 잇지 않았습니다.': {
    en: 'Not connected because access wasn’t allowed at Google.',
    ja: 'Googleで許可されなかったため、接続しませんでした。',
    'zh-Hans': '由于未在 Google 授权，因此没有连接。',
    vi: 'Chưa kết nối vì chưa cho phép ở Google.'
  },
  '회사 정책으로 구글 달력을 쓸 수 없습니다.': {
    en: 'Google Calendar is turned off by company policy.',
    ja: '会社のポリシーによりGoogleカレンダーは使えません。',
    'zh-Hans': '根据公司策略，无法使用 Google 日历。',
    vi: 'Chính sách công ty không cho dùng Google Lịch.'
  },
  '사내 모드에서는 구글에 연결하지 않습니다.': {
    en: 'Company mode doesn’t connect to Google.',
    ja: '社内モードではGoogleに接続しません。',
    'zh-Hans': '公司模式下不会连接 Google。',
    vi: 'Chế độ công ty không kết nối tới Google.'
  },
  '사내 모드에서는 구글에 연결하지 않습니다. 읽어 둔 구글 일정도 보이지 않습니다.': {
    en: 'Company mode doesn’t connect to Google. Google events read earlier are hidden too.',
    ja: '社内モードではGoogleに接続しません。読み込み済みのGoogleの予定も表示しません。',
    'zh-Hans': '公司模式下不会连接 Google。之前读取的 Google 日程也不显示。',
    vi: 'Chế độ công ty không kết nối tới Google. Lịch Google đã đọc trước đó cũng được ẩn.'
  },
  '이 컴퓨터에서는 로그인을 암호로 보관할 수 없어 잇지 않았습니다.': {
    en: 'Not connected because this computer can’t store the sign-in encrypted.',
    ja: 'このパソコンではログイン情報を暗号化して保管できないため、接続しませんでした。',
    'zh-Hans': '此电脑无法加密保存登录信息，因此没有连接。',
    vi: 'Chưa kết nối vì máy này không lưu mã hóa được thông tin đăng nhập.'
  },
  '클라이언트 ID와 보안 비밀번호를 적으세요.': {
    en: 'Enter the client ID and client secret.',
    ja: 'クライアントIDとクライアントシークレットを入力してください。',
    'zh-Hans': '请填写客户端 ID 和客户端密钥。',
    vi: 'Hãy nhập ID và mã bí mật ứng dụng khách.'
  },
  '구글 화면에서 달력을 보는 권한에 모두 체크해야 합니다. 다시 이으세요.': {
    en: 'On Google’s page, check every permission for viewing calendars. Then connect again.',
    ja: 'Googleの画面でカレンダーを見る権限にすべてチェックを入れる必要があります。もう一度接続してください。',
    'zh-Hans': '需要在 Google 页面勾选所有查看日历的权限。请重新连接。',
    vi: 'Trên trang Google cần chọn mọi quyền xem lịch. Hãy kết nối lại.'
  },
  '보관한 구글 로그인을 풀지 못했습니다. 끊은 뒤 다시 이으세요.': {
    en: 'Couldn’t unlock the saved Google sign-in. Disconnect, then connect again.',
    ja: '保管したGoogleのログイン情報を復号できませんでした。接続を解除してから、もう一度接続してください。',
    'zh-Hans': '无法解密已保存的 Google 登录信息。请断开后重新连接。',
    vi: 'Không mở được thông tin đăng nhập Google đã lưu. Hãy ngắt rồi kết nối lại.'
  },
  '구글 로그인이 풀렸습니다. 다시 이으세요.': {
    en: 'You’ve been signed out of Google. Connect again.',
    ja: 'Googleのログインが切れました。もう一度接続してください。',
    'zh-Hans': 'Google 登录已失效。请重新连接。',
    vi: 'Đăng nhập Google đã hết hiệu lực. Hãy kết nối lại.'
  },
  '구글 달력을 이었습니다.': {
    en: 'Connected to Google Calendar.',
    ja: 'Googleカレンダーに接続しました。',
    'zh-Hans': '已连接 Google 日历。',
    vi: 'Đã kết nối Google Lịch.'
  },
  'console.cloud.google.com에서 프로젝트를 만들고 ‘Google Calendar API’를 사용 설정합니다.': {
    en: 'At console.cloud.google.com, create a project and enable “Google Calendar API”.',
    ja: 'console.cloud.google.comでプロジェクトを作成し、「Google Calendar API」を有効にします。',
    'zh-Hans': '在 console.cloud.google.com 创建项目并启用“Google Calendar API”。',
    vi: 'Tại console.cloud.google.com, tạo dự án và bật “Google Calendar API”.'
  },
  '‘OAuth 동의 화면’을 만들고, 게시 상태가 ‘테스트’이면 내 구글 계정을 테스트 사용자로 더합니다. 테스트 상태에서는 7일마다 다시 이어야 합니다.': {
    en: 'Set up the OAuth consent screen. If its status is “Testing”, add your Google account as a test user. While it is in testing, you need to connect again every 7 days.',
    ja: 'OAuth同意画面を作成し、公開ステータスが「テスト」なら自分のGoogleアカウントをテストユーザーに追加します。テスト中は7日ごとに接続し直す必要があります。',
    'zh-Hans': '设置 OAuth 同意屏幕。如果发布状态为“测试”，请将自己的 Google 账号添加为测试用户。测试状态下每 7 天需要重新连接。',
    vi: 'Tạo màn hình xin phép OAuth. Nếu trạng thái là “Thử nghiệm”, hãy thêm tài khoản Google của bạn làm người dùng thử. Khi đang thử nghiệm, cứ 7 ngày phải kết nối lại.'
  },
  '‘사용자 인증 정보’에서 ‘데스크톱 앱’ OAuth 클라이언트를 만들어, 나온 ID와 보안 비밀번호를 아래에 적습니다.': {
    en: 'Under “Credentials”, create an OAuth client of type “Desktop app”, then enter its ID and secret below.',
    ja: '「認証情報」で「デスクトップアプリ」のOAuthクライアントを作成し、表示されたIDとシークレットを下に入力します。',
    'zh-Hans': '在“凭据”中创建类型为“桌面应用”的 OAuth 客户端，并在下方填写其 ID 和密钥。',
    vi: 'Trong “Thông tin xác thực”, tạo ứng dụng khách OAuth loại “Ứng dụng trên máy tính”, rồi nhập ID và mã bí mật bên dưới.'
  },
  '클라이언트 ID': {
    en: 'Client ID',
    ja: 'クライアントID',
    'zh-Hans': '客户端 ID',
    vi: 'ID ứng dụng khách'
  },
  '클라이언트 보안 비밀번호': {
    en: 'Client secret',
    ja: 'クライアントシークレット',
    'zh-Hans': '客户端密钥',
    vi: 'Mã bí mật ứng dụng khách'
  },
  '구글 계정의 비밀번호가 아닙니다. 이 컴퓨터에만 암호로 보관합니다.': {
    en: 'This is not your Google password. It is stored encrypted on this computer only.',
    ja: 'Googleアカウントのパスワードではありません。このパソコンにだけ暗号化して保管します。',
    'zh-Hans': '这不是 Google 账号的密码。仅加密保存在此电脑上。',
    vi: 'Đây không phải mật khẩu Google. Chỉ lưu mã hóa trên máy này.'
  },
  '보관한 것을 씁니다': {
    en: 'Using the saved one',
    ja: '保管したものを使います',
    'zh-Hans': '使用已保存的密钥',
    vi: 'Dùng mã đã lưu'
  },
  '브라우저에서 구글에 로그인하고 허락해 주세요.': {
    en: 'Sign in to Google in your browser and allow access.',
    ja: 'ブラウザーでGoogleにログインして許可してください。',
    'zh-Hans': '请在浏览器中登录 Google 并授权。',
    vi: 'Hãy đăng nhập Google trong trình duyệt và cho phép.'
  },
  '구글 계정 잇기': {
    en: 'Connect Google account',
    ja: 'Googleアカウントに接続',
    'zh-Hans': '连接 Google 账号',
    vi: 'Kết nối tài khoản Google'
  },
  '구글 달력을 끊을까요?': {
    en: 'Disconnect Google Calendar?',
    ja: 'Googleカレンダーの接続を解除しますか？',
    'zh-Hans': '要断开 Google 日历吗？',
    vi: 'Ngắt kết nối Google Lịch?'
  },
  '로그인과 읽어 둔 구글 일정을 이 컴퓨터에서 지웁니다. 구글의 일정과 앱의 기록은 그대로입니다.': {
    en: 'This removes the sign-in and the Google events stored on this computer. Your events at Google and your notes in the app stay.',
    ja: 'ログイン情報と読み込んだGoogleの予定をこのパソコンから削除します。Googleの予定とアプリのノートはそのままです。',
    'zh-Hans': '将从此电脑删除登录信息和已读取的 Google 日程。Google 上的日程和应用中的笔记保持不变。',
    vi: 'Xóa thông tin đăng nhập và lịch Google đã đọc khỏi máy này. Lịch trên Google và ghi chú trong ứng dụng vẫn còn.'
  },
  '보일 달력': {
    en: 'Calendars to show',
    ja: '表示するカレンダー',
    'zh-Hans': '要显示的日历',
    vi: 'Lịch hiển thị'
  },
  '읽는 중…': { en: 'Reading…', ja: '読み込み中…', 'zh-Hans': '正在读取…', vi: 'Đang đọc…' },
  '마지막으로 읽은 때: {time}': {
    en: 'Last read: {time}',
    ja: '最後に読み込んだ時刻: {time}',
    'zh-Hans': '上次读取：{time}',
    vi: 'Lần đọc cuối: {time}'
  },
  '구글 달력의 일정을 달력과 시간표에 함께 보입니다. 읽기만 하고 구글의 일정은 바꾸지 않습니다. 읽은 일정은 이 컴퓨터에만 두고, 기록, 백업, 맞추기에는 넣지 않습니다. 사내 모드를 켜면 막힙니다.': {
    en: 'Shows Google Calendar events in the calendar and timetables. DotMemo only reads them and never changes anything at Google. The events stay on this computer and are not added to notes, backups or sync. Company mode blocks this.',
    ja: 'Googleカレンダーの予定をカレンダーと時間割に一緒に表示します。読み取るだけで、Googleの予定は変更しません。読み込んだ予定はこのパソコンにだけ置き、ノート、バックアップ、同期には入れません。社内モードをオンにするとブロックします。',
    'zh-Hans': '在日历和时间表中一并显示 Google 日历的日程。只读取，不会更改 Google 上的日程。读取的日程只保存在此电脑上，不会进入笔记、备份和同步。开启公司模式后会被阻止。',
    vi: 'Hiện lịch Google cùng trong lịch và thời gian biểu. Chỉ đọc, không thay đổi gì trên Google. Lịch đã đọc chỉ nằm trên máy này, không đưa vào ghi chú, sao lưu hay đồng bộ. Bật chế độ công ty thì sẽ bị chặn.'
  },
  '구글 캘린더 일정 연동 계정 google calendar': {
    en: 'google calendar events account connect sync',
    ja: 'Google カレンダー 予定 連携 アカウント',
    'zh-Hans': '谷歌 日历 日程 连接 账号 google',
    vi: 'google lịch sự kiện tài khoản liên kết'
  },
  '이었습니다. 달력을 볼 때 일정을 읽기만 합니다': {
    en: 'Connected. Events are only read, when the calendar is viewed',
    ja: '接続しています。カレンダーを見るときに予定を読み取るだけです',
    'zh-Hans': '已连接。仅在查看日历时读取日程',
    vi: 'Đã kết nối. Chỉ đọc lịch khi xem lịch'
  },
  '하지 않습니다. 사용자가 이은 아래의 곳만 빼고 앱 안에서 밖으로 가는 연결을 모두 막습니다': {
    en: 'None. Every outgoing connection from the app is blocked, except to the places below that the user connected',
    ja: 'しません。ユーザーが接続した下記を除き、アプリから外への接続をすべて止めます',
    'zh-Hans': '不连接。除用户连接的下列位置外，应用内所有对外连接均被阻止',
    vi: 'Không. Mọi kết nối ra ngoài từ ứng dụng đều bị chặn, trừ những nơi bên dưới do người dùng kết nối'
  },
  '설정의 ‘사내 모드’에서 구글 계정을 이으면 구글 달력의 일정이 달력, 주간 시간표, 오늘 화면에 함께 보입니다. 테두리만 있는 칸이 구글 일정이고, 읽기만 하므로 옮기거나 고칠 수 없습니다. 우클릭하면 같은 이름과 시간으로 회의 기록을 만듭니다. 이으려면 구글 클라우드에서 만든 ‘데스크톱 앱’ 클라이언트가 있어야 하며, 만드는 차례는 설정에 적혀 있습니다. 앱을 쓰는 동안 10분이 지난 것만 새로 읽습니다. 사내 모드를 켜면 연결하지 않고 일정도 숨깁니다.': {
    en: 'Connect a Google account under “Company mode” in Settings, and Google Calendar events appear in the calendar, the weekly timetable and Today. Outlined items are Google events. They are read-only, so you can’t move or edit them. Right-click one to create a meeting note with the same name and time. To connect, you need a “Desktop app” client made in Google Cloud. Settings lists the steps. While you use the app, events are read again only when they are more than 10 minutes old. With company mode on, the app doesn’t connect and hides the events.',
    ja: '設定の「社内モード」でGoogleアカウントに接続すると、Googleカレンダーの予定がカレンダー、週間の時間割、今日の画面に一緒に表示されます。枠線だけの項目がGoogleの予定で、読み取り専用のため移動や編集はできません。右クリックすると、同じ名前と時刻で会議のノートを作成します。接続には、Google Cloudで作成した「デスクトップアプリ」のクライアントが必要です。作成の手順は設定に書いてあります。アプリの使用中は、10分以上たったものだけを読み込み直します。社内モードをオンにすると接続せず、予定も隠します。',
    'zh-Hans': '在设置的“公司模式”中连接 Google 账号后，Google 日历的日程会一并显示在日历、周时间表和今天页面中。只有边框的项目是 Google 日程，仅供查看，不能移动或编辑。右键单击可用相同的名称和时间创建会议笔记。连接需要在 Google Cloud 中创建的“桌面应用”客户端，创建步骤写在设置中。使用应用期间，只重新读取超过 10 分钟的日程。开启公司模式后不会连接，日程也会隐藏。',
    vi: 'Kết nối tài khoản Google trong “Chế độ công ty” của Cài đặt thì lịch Google hiện cùng trong lịch, thời gian biểu tuần và trang Hôm nay. Mục chỉ có đường viền là lịch Google, chỉ để xem nên không di chuyển hay sửa được. Nhấp chuột phải để tạo ghi chú họp cùng tên và giờ. Để kết nối, cần có ứng dụng khách loại “Ứng dụng trên máy tính” tạo trong Google Cloud. Các bước được ghi trong Cài đặt. Khi đang dùng ứng dụng, chỉ đọc lại lịch đã quá 10 phút. Bật chế độ công ty thì ứng dụng không kết nối và ẩn lịch.'
  }
} satisfies TextTable
