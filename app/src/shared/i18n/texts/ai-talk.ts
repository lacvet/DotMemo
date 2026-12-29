import type { TextTable } from '.'

/** ‘기록에 묻기’의 이어지는 대화와, 답에서 만드는 할 일·일정 */
export default {
  '이어서 물으면 앞의 물음과 답(많아야 3개)도 함께 보냅니다. 할 일이나 일정을 만들어 달라고 하면 확인 카드를 보입니다.': {
    en: 'Follow-ups also send up to 3 earlier questions and answers. Ask to create a task or event and a card to check appears.',
    ja: '続けて質問すると、前の質問と回答(最大3件)も一緒に送ります。タスクや予定の作成を頼むと、確認カードを表示します。',
    'zh-Hans': '继续提问时，会同时发送之前的问题和回答（最多 3 组）。请它创建待办或日程时，会显示确认卡片。',
    vi: 'Khi hỏi tiếp, tối đa 3 câu hỏi và trả lời trước đó cũng được gửi. Nếu bạn nhờ tạo việc cần làm hoặc lịch, một thẻ xác nhận sẽ hiện ra.'
  },
  '시작 시각을 적거나 끝 시각을 비우세요.': {
    en: 'Enter a start time or clear the end time.', ja: '開始時刻を入力するか、終了時刻を空にしてください。',
    'zh-Hans': '请填写开始时间，或清空结束时间。', vi: 'Hãy nhập giờ bắt đầu hoặc xóa giờ kết thúc.'
  },
  '끝 시각은 시작보다 늦어야 합니다.': {
    en: 'The end time must be after the start time.', ja: '終了時刻は開始時刻より後にしてください。',
    'zh-Hans': '结束时间必须晚于开始时间。', vi: 'Giờ kết thúc phải sau giờ bắt đầu.'
  },
  '새로 묻기': { en: 'New question', ja: '新しく質問', 'zh-Hans': '重新提问', vi: 'Hỏi mới' },
  '묻던 대화는 남아 있습니다.': {
    en: 'Your conversation is still here.', ja: '質問中の会話は残っています。', 'zh-Hans': '刚才的对话还在。', vi: 'Cuộc trò chuyện vẫn còn đó.'
  },
  '대화로 돌아가기': { en: 'Back to conversation', ja: '会話に戻る', 'zh-Hans': '返回对话', vi: 'Quay lại trò chuyện' },
  '점검 결과': { en: 'Check results', ja: '確認の結果', 'zh-Hans': '检查结果', vi: 'Kết quả kiểm tra' },
  '됩니다': { en: 'Works', ja: '使えます', 'zh-Hans': '可用', vi: 'Dùng được' },
  '확인하세요': { en: 'Needs attention', ja: '確認してください', 'zh-Hans': '请确认', vi: 'Cần xem lại' },
  '안 됩니다': { en: 'Not available', ja: '使えません', 'zh-Hans': '不可用', vi: 'Không dùng được' },
  '확인하지 못함': { en: 'Could not check', ja: '確認できませんでした', 'zh-Hans': '未能检查', vi: 'Chưa kiểm tra được' },
  '그림을 읽습니다.': { en: 'It can read images.', ja: '画像を読み取れます。', 'zh-Hans': '可以读取图片。', vi: 'Đọc được hình ảnh.' },
  '그림을 읽는지는 확인하지 못했습니다. 서버가 바쁘지 않을 때 다시 점검하세요.': {
    en: 'Could not tell whether it reads images. Check again when the server is less busy.',
    ja: '画像を読み取れるかは確認できませんでした。サーバーが混んでいないときにもう一度確認してください。',
    'zh-Hans': '未能确认是否可以读取图片。请在服务器空闲时重新检查。',
    vi: 'Chưa biết có đọc được hình ảnh không. Hãy kiểm tra lại khi máy chủ bớt bận.'
  },
  '시험 그림의 숫자를 읽지 못했습니다. 그림을 읽는 모델이 아닐 수 있습니다.': {
    en: 'It did not read the number in the test image. This model may not support images.',
    ja: 'テスト画像の数字を読み取れませんでした。画像に対応していないモデルかもしれません。',
    'zh-Hans': '未能读出测试图片中的数字。该模型可能不支持图片。',
    vi: 'Không đọc được số trong ảnh thử. Mô hình này có thể không hỗ trợ hình ảnh.'
  },
  '뜻이 비슷한 글을 찾는 데 쓰는 임베딩이 됩니다. 모델: {name}': {
    en: 'Embeddings, used to find text with a similar meaning, are available. Model: {name}',
    ja: '意味の近い文章を探すための埋め込みが使えます。モデル: {name}',
    'zh-Hans': '可使用用于查找含义相近文字的嵌入（embedding）。模型：{name}',
    vi: 'Có embedding, dùng để tìm nội dung có nghĩa tương tự. Mô hình: {name}'
  },
  '임베딩이 되는지는 확인하지 못했습니다. 서버가 바쁘지 않을 때 다시 점검하세요.': {
    en: 'Could not tell whether embeddings work. Check again when the server is less busy.',
    ja: '埋め込みが使えるかは確認できませんでした。サーバーが混んでいないときにもう一度確認してください。',
    'zh-Hans': '未能确认嵌入（embedding）是否可用。请在服务器空闲时重新检查。',
    vi: 'Chưa biết embedding có dùng được không. Hãy kiểm tra lại khi máy chủ bớt bận.'
  },
  '이 주소에서 임베딩 모델을 찾지 못했습니다.': {
    en: 'No embedding model was found at this address.', ja: 'このアドレスに埋め込みモデルは見つかりませんでした。',
    'zh-Hans': '在此地址未找到嵌入（embedding）模型。', vi: 'Không tìm thấy mô hình embedding tại địa chỉ này.'
  },
  '그림 읽기와 임베딩은 지금 있는 AI 기능에 쓰지 않으므로 없어도 됩니다.': {
    en: 'The current AI features don’t use image reading or embeddings, so it’s fine if they are missing.',
    ja: '画像の読み取りと埋め込みは今のAI機能では使わないため、なくてもかまいません。',
    'zh-Hans': '现有的 AI 功能不使用图片读取和嵌入，因此没有也没关系。',
    vi: 'Các tính năng AI hiện có không dùng đọc hình ảnh hay embedding, nên thiếu cũng không sao.'
  },
  '점검하는 중입니다. 서버가 바쁘면 오래 걸립니다.': {
    en: 'Checking. This takes longer when the server is busy.', ja: '確認しています。サーバーが混んでいると時間がかかります。',
    'zh-Hans': '正在检查。服务器繁忙时需要更久。', vi: 'Đang kiểm tra. Sẽ lâu hơn khi máy chủ bận.'
  },
  '답을 받았습니다. 첫 글자까지 {n}초 걸렸습니다.': {
    en: 'The server answered. The first character took {n} s.', ja: '回答を受け取りました。最初の文字まで{n}秒でした。',
    'zh-Hans': '已收到回答。到第一个字用了 {n} 秒。', vi: 'Máy chủ đã trả lời. Chữ đầu tiên mất {n} giây.'
  },
  '그 뒤로 1초에 약 {n}자를 씁니다.': {
    en: 'After that it writes about {n} Korean characters per second.', ja: 'その後は1秒に韓国語で約{n}文字を書きます。',
    'zh-Hans': '之后每秒约写 {n} 个韩文字符。', vi: 'Sau đó viết khoảng {n} ký tự tiếng Hàn mỗi giây.'
  },
  '모델이 먼저 생각한 뒤에 답해 첫 글자가 늦습니다. ‘바꾸기’에서 ‘생각하지 않고 바로 답하기’를 켜 보세요. 켜도 생각하는 모델이 있습니다.': {
    en: 'The model thinks before it answers, so the first character comes late. Try turning on “Answer right away without thinking” under “Change”. Some models still think.',
    ja: 'モデルが先に考えてから答えるため、最初の文字が遅れます。「変更」で「考えずにすぐ答える」をオンにしてみてください。オンにしても考えるモデルがあります。',
    'zh-Hans': '模型会先思考再回答，所以第一个字来得慢。请在“更改”中打开“不思考直接回答”。有些模型打开后仍会思考。',
    vi: 'Mô hình suy nghĩ trước khi trả lời nên chữ đầu tiên đến chậm. Hãy bật “Trả lời ngay, không suy nghĩ” trong “Đổi”. Có mô hình vẫn suy nghĩ dù đã bật.'
  },
  '할 일 뽑기와 일정 만들기에 필요한 답의 모양을 지킵니다.': {
    en: 'It keeps the answer format needed to find tasks and create events.', ja: 'タスクの抽出と予定の作成に必要な回答の形式を守ります。',
    'zh-Hans': '能按提取待办和创建日程所需的格式回答。', vi: 'Giữ đúng dạng câu trả lời cần để rút việc và tạo lịch.'
  },
  '서버가 답의 모양을 맞춰 주지 않습니다. 할 일 뽑기와 일정 만들기가 가끔 실패할 수 있습니다. 서버 관리자에게 구조화된 출력(response_format)을 쓸 수 있는지 물어보세요.': {
    en: 'The server does not enforce the answer format. Finding tasks and creating events may fail now and then. Ask the server administrator whether structured output (response_format) is available.',
    ja: 'サーバーが回答の形式をそろえません。タスクの抽出と予定の作成がときどき失敗することがあります。構造化出力（response_format）を使えるか、サーバーの管理者に聞いてください。',
    'zh-Hans': '服务器不保证回答的格式。提取待办和创建日程有时可能失败。请向服务器管理员确认能否使用结构化输出（response_format）。',
    vi: 'Máy chủ không giữ đúng dạng câu trả lời. Rút việc và tạo lịch đôi khi có thể lỗi. Hãy hỏi quản trị máy chủ xem có dùng được đầu ra có cấu trúc (response_format) không.'
  },
  '이어서 묻기': { en: 'Ask a follow-up', ja: '続けて質問', 'zh-Hans': '继续提问', vi: 'Hỏi tiếp' },
  '일정 만들기': { en: 'Create event', ja: '予定を作成', 'zh-Hans': '创建日程', vi: 'Tạo lịch' },
  '만들지 않기': { en: 'Don’t create', ja: '作成しない', 'zh-Hans': '不创建', vi: 'Không tạo' },
  '만들었습니다.': { en: 'Created.', ja: '作成しました。', 'zh-Hans': '已创建。', vi: 'Đã tạo.' },
  'AI로 일정 만들기': { en: 'Create events with AI', ja: 'AIで予定を作成', 'zh-Hans': '用 AI 创建日程', vi: 'Tạo lịch bằng AI' },
  '일정으로': { en: 'To calendar', ja: '予定にする', 'zh-Hans': '转为日程', vi: 'Thành lịch' },
  '일정 글': { en: 'Schedule text', ja: '予定の文章', 'zh-Hans': '日程文字', vi: 'Nội dung lịch' },
  '예: 다음 주 화요일 3시 회의, 목요일부터 사흘 출장': {
    en: 'e.g. Meeting next Tuesday at 3, then a 3-day business trip from Thursday', ja: '例: 来週火曜3時に会議、木曜から3日間出張',
    'zh-Hans': '例如：下周二 3 点开会，周四起出差三天', vi: 'Ví dụ: Họp 3 giờ thứ Ba tuần sau, đi công tác ba ngày từ thứ Năm'
  },
  '일정 찾기': { en: 'Find events', ja: '予定を探す', 'zh-Hans': '查找日程', vi: 'Tìm lịch' },
  '일정이나 할 일을 찾지 못했습니다. 위의 글을 고쳐 다시 찾아 보세요.': {
    en: 'No event or task found. Edit the text above and try again.', ja: '予定やタスクが見つかりませんでした。上の文章を直してもう一度お試しください。',
    'zh-Hans': '没有找到日程或待办。请修改上面的文字后再试。', vi: 'Không tìm thấy lịch hay việc cần làm. Hãy sửa nội dung ở trên rồi thử lại.'
  },
  '글이 길거나 답이 끊겨 빠진 것이 있을 수 있습니다.': {
    en: 'The text was long or the answer was cut off, so something may be missing.', ja: '文章が長いか回答が途切れたため、抜けがあるかもしれません。',
    'zh-Hans': '文字过长或回答被中断，可能有遗漏。', vi: 'Nội dung dài hoặc câu trả lời bị cắt nên có thể còn thiếu.'
  },
  '글에 연도가 없어 {year}년으로 정했습니다.': {
    en: 'No year in the text, so {year} was chosen.', ja: '文章に年がないため、{year}年にしました。',
    'zh-Hans': '文字中没有年份，已定为 {year} 年。', vi: 'Nội dung không ghi năm nên đã chọn năm {year}.'
  },
  '지난 날짜입니다.': { en: 'This date is in the past.', ja: '過去の日付です。', 'zh-Hans': '这是过去的日期。', vi: 'Ngày này đã qua.' },
  '날짜가 없는 것은 {date}에 두었습니다.': {
    en: 'Items without a date were put on {date}.', ja: '日付のないものは{date}にしました。',
    'zh-Hans': '没有日期的项目已放在 {date}。', vi: 'Mục không có ngày đã được đặt vào {date}.'
  },
  '할 일로 바꾸기': { en: 'Make it a task', ja: 'タスクに変更', 'zh-Hans': '改为待办', vi: 'Đổi thành việc' },
  '일정으로 바꾸기': { en: 'Make it an event', ja: '予定に変更', 'zh-Hans': '改为日程', vi: 'Đổi thành lịch' },
  '그림을 붙여 넣거나 끌어 놓으면 글자를 읽습니다. 그림은 서버에 보내지 않습니다.': {
    en: 'Paste or drop a picture to read its text. The picture is not sent to the server.', ja: '画像を貼り付けるかドロップすると文字を読み取ります。画像はサーバーに送りません。',
    'zh-Hans': '粘贴或拖入图片即可读取文字。图片不会发送到服务器。', vi: 'Dán hoặc thả ảnh để đọc chữ. Ảnh không được gửi lên máy chủ.'
  },
  '그림에서 글자를 찾지 못했습니다.': { en: 'No text found in the picture.', ja: '画像に文字が見つかりませんでした。', 'zh-Hans': '图片中没有找到文字。', vi: 'Không tìm thấy chữ trong ảnh.' },
  '그림을 읽지 못했습니다. 더 작게 자른 그림으로 다시 해 보세요.': {
    en: 'Couldn’t read the picture. Try again with a smaller crop.', ja: '画像を読み取れませんでした。小さく切り抜いてもう一度お試しください。',
    'zh-Hans': '无法读取图片。请裁剪得小一些后再试。', vi: 'Không đọc được ảnh. Hãy cắt nhỏ ảnh rồi thử lại.'
  },
  '할 일을 오늘 일지에 적었습니다.': {
    en: 'Added the task to today’s journal.', ja: 'タスクを今日の日誌に書きました。', 'zh-Hans': '已将待办写入今天的日志。', vi: 'Đã ghi việc cần làm vào nhật ký hôm nay.'
  }
} satisfies TextTable
