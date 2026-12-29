import type { TextTable } from '.'

/** AI 서버로 정리하기, 기록에 묻기, 이 컴퓨터의 AI 도구에 넣는 안내 */
export default {
  '{path}가 32KB를 넘어 Codex가 끝까지 읽지 않습니다. 줄인 뒤에 다시 하세요.': {
    en: '{path} is over 32 KB, so Codex will not read it to the end. Shorten it and try again.', ja: '{path}が32KBを超えているため、Codexは最後まで読みません。短くしてからやり直してください。',
    'zh-Hans': '{path} 超过 32KB，Codex 不会读到结尾。请缩短后重试。', vi: '{path} lớn hơn 32KB nên Codex không đọc hết. Hãy rút gọn rồi thử lại.'
  },
  '서버에 닿지 않습니다. 주소와 회사 네트워크 연결을 확인하세요.': {
    en: 'Cannot reach the server. Check the address and your company network connection.', ja: 'サーバーに届きません。アドレスと社内ネットワークの接続を確認してください。',
    'zh-Hans': '无法连接到服务器。请检查地址和公司网络连接。', vi: 'Không kết nối được máy chủ. Hãy kiểm tra địa chỉ và mạng công ty.'
  },
  '멈췄습니다.': { en: 'Stopped.', ja: '停止しました。', 'zh-Hans': '已停止。', vi: 'Đã dừng.' },
  '서버가 답하지 않습니다. 서버가 켜져 있는지, 포트가 맞는지 확인하세요.': {
    en: 'The server is not responding. Check that it is running and that the port is right.', ja: 'サーバーが応答しません。起動しているか、ポートが正しいか確認してください。',
    'zh-Hans': '服务器没有响应。请确认服务器已启动且端口正确。', vi: 'Máy chủ không phản hồi. Hãy kiểm tra máy chủ đã bật và cổng đúng chưa.'
  },
  '그 이름의 서버를 찾지 못했습니다. 주소를 확인하세요.': {
    en: 'No server with that name was found. Check the address.', ja: 'その名前のサーバーが見つかりません。アドレスを確認してください。',
    'zh-Hans': '找不到该名称的服务器。请检查地址。', vi: 'Không tìm thấy máy chủ có tên đó. Hãy kiểm tra địa chỉ.'
  },
  '서버의 인증서를 믿을 수 없습니다. 회사의 인증서를 이 컴퓨터에 설치한 뒤 다시 하세요.': {
    en: 'The server’s certificate is not trusted. Install your company’s certificate on this computer and try again.', ja: 'サーバーの証明書を信頼できません。会社の証明書をこのコンピューターに入れてからやり直してください。',
    'zh-Hans': '服务器证书不受信任。请在此电脑上安装公司证书后重试。', vi: 'Chứng chỉ của máy chủ không đáng tin cậy. Hãy cài chứng chỉ của công ty vào máy này rồi thử lại.'
  },
  'https가 아닌 서버입니다. 주소를 http://로 적어 보세요.': {
    en: 'This server does not use https. Try an address that starts with http://.', ja: 'httpsではないサーバーです。アドレスをhttp://で書いてみてください。',
    'zh-Hans': '该服务器不是 https。请尝试以 http:// 开头的地址。', vi: 'Máy chủ này không dùng https. Hãy thử địa chỉ bắt đầu bằng http://.'
  },
  '답을 받는 도중에 연결이 끊어졌습니다. 다시 하세요.': {
    en: 'The connection was lost while receiving the answer. Try again.', ja: '回答を受け取る途中で接続が切れました。やり直してください。',
    'zh-Hans': '接收回答时连接中断。请重试。', vi: 'Mất kết nối khi đang nhận câu trả lời. Hãy thử lại.'
  },
  '서버가 키를 받지 않았습니다. API 키를 확인하세요.': {
    en: 'The server did not accept the key. Check the API key.', ja: 'サーバーがキーを受け付けませんでした。APIキーを確認してください。',
    'zh-Hans': '服务器未接受密钥。请检查 API 密钥。', vi: 'Máy chủ không chấp nhận khóa. Hãy kiểm tra khóa API.'
  },
  '이 주소에서 AI 서버를 찾지 못했습니다. 주소와 모델을 확인하세요.': {
    en: 'No AI server was found at this address. Check the address and the model.', ja: 'このアドレスにAIサーバーが見つかりません。アドレスとモデルを確認してください。',
    'zh-Hans': '在此地址找不到 AI 服务器。请检查地址和模型。', vi: 'Không tìm thấy máy chủ AI ở địa chỉ này. Hãy kiểm tra địa chỉ và mô hình.'
  },
  '서버가 바쁩니다. 잠시 뒤에 다시 하세요.': {
    en: 'The server is busy. Try again in a moment.', ja: 'サーバーが混み合っています。しばらくしてからやり直してください。',
    'zh-Hans': '服务器繁忙。请稍后重试。', vi: 'Máy chủ đang bận. Hãy thử lại sau giây lát.'
  },
  '서버가 거절했습니다({status}): {detail}': {
    en: 'The server refused the request ({status}): {detail}', ja: 'サーバーが拒否しました({status}): {detail}',
    'zh-Hans': '服务器拒绝了请求（{status}）：{detail}', vi: 'Máy chủ từ chối ({status}): {detail}'
  },
  '서버가 거절했습니다({status}).': {
    en: 'The server refused the request ({status}).', ja: 'サーバーが拒否しました({status})。',
    'zh-Hans': '服务器拒绝了请求（{status}）。', vi: 'Máy chủ từ chối ({status}).'
  },
  '서버가 답을 만들다가 멈췄습니다: {why}': {
    en: 'The server stopped while writing the answer: {why}', ja: 'サーバーが回答の途中で止まりました: {why}',
    'zh-Hans': '服务器在生成回答时停止：{why}', vi: 'Máy chủ dừng khi đang viết câu trả lời: {why}'
  },
  '답이 너무 길어 멈췄습니다.': { en: 'Stopped because the answer was too long.', ja: '回答が長すぎるため停止しました。', 'zh-Hans': '回答过长，已停止。', vi: 'Đã dừng vì câu trả lời quá dài.' },
  '회사 정책으로 AI를 쓸 수 없습니다.': {
    en: 'Company policy does not allow AI.', ja: '会社のポリシーによりAIは使えません。',
    'zh-Hans': '公司策略不允许使用 AI。', vi: 'Chính sách công ty không cho dùng AI.'
  },
  '주소를 읽을 수 없습니다. http://서버:8000 처럼 적으세요.': {
    en: 'This address cannot be read. Write it like http://server:8000.', ja: 'アドレスを読み取れません。http://サーバー:8000 のように書いてください。',
    'zh-Hans': '无法识别该地址。请按 http://服务器:8000 的格式填写。', vi: 'Không đọc được địa chỉ. Hãy viết như http://may-chu:8000.'
  },
  '사내 모드나 회사 정책이 이 주소를 막습니다. 설정 → 사내 모드의 ‘사내 주소’를 확인하세요.': {
    en: 'Company mode or company policy blocks this address. Check “Internal addresses” in Settings → Company mode.', ja: '社内モードか会社のポリシーがこのアドレスを止めています。設定 → 社内モードの「社内アドレス」を確認してください。',
    'zh-Hans': '公司模式或公司策略阻止了此地址。请检查“设置 → 公司模式”中的“公司内部地址”。', vi: 'Chế độ công ty hoặc chính sách công ty chặn địa chỉ này. Hãy xem “Địa chỉ nội bộ” trong Cài đặt → Chế độ công ty.'
  },
  '회사 밖일 수 있는 주소입니다. 확인한 뒤에 이으세요.': {
    en: 'This address may be outside your company. Check it before connecting.', ja: '社外の可能性があるアドレスです。確認してから接続してください。',
    'zh-Hans': '该地址可能在公司外部。请确认后再连接。', vi: 'Địa chỉ này có thể ở ngoài công ty. Hãy kiểm tra trước khi kết nối.'
  },
  '보관한 API 키를 풀지 못했습니다. 설정 → AI에서 키를 다시 넣으세요.': {
    en: 'The saved API key could not be unlocked. Enter it again in Settings → AI.', ja: '保存したAPIキーを復号できませんでした。設定 → AIでキーを入れ直してください。',
    'zh-Hans': '无法解密已保存的 API 密钥。请在“设置 → AI”中重新输入。', vi: 'Không giải mã được khóa API đã lưu. Hãy nhập lại trong Cài đặt → AI.'
  },
  '이 컴퓨터에서는 키를 암호로 보관할 수 없어 저장하지 않았습니다.': {
    en: 'This computer cannot store the key encrypted, so it was not saved.', ja: 'このコンピューターではキーを暗号化して保存できないため、保存しませんでした。',
    'zh-Hans': '此电脑无法加密保存密钥，因此未保存。', vi: 'Máy này không lưu khóa ở dạng mã hóa được nên khóa chưa được lưu.'
  },
  'AI 서버를 아직 잇지 않았습니다. 설정 → AI에서 주소를 넣으세요.': {
    en: 'No AI server is connected yet. Enter an address in Settings → AI.', ja: 'AIサーバーはまだ接続していません。設定 → AIでアドレスを入れてください。',
    'zh-Hans': '尚未连接 AI 服务器。请在“设置 → AI”中填写地址。', vi: 'Chưa kết nối máy chủ AI. Hãy nhập địa chỉ trong Cài đặt → AI.'
  },
  '보낼 글이 없습니다.': { en: 'There is no text to send.', ja: '送る文章がありません。', 'zh-Hans': '没有可发送的文字。', vi: 'Không có nội dung để gửi.' },
  '답을 읽지 못했습니다. 다시 하거나 다른 모델을 골라 보세요.': {
    en: 'The answer could not be read. Try again or pick another model.', ja: '回答を読み取れませんでした。やり直すか、別のモデルを選んでください。',
    'zh-Hans': '无法读取回答。请重试或选择其他模型。', vi: 'Không đọc được câu trả lời. Hãy thử lại hoặc chọn mô hình khác.'
  },
  '서버가 빈 답을 보냈습니다. 다시 하거나 다른 모델을 골라 보세요.': {
    en: 'The server sent an empty answer. Try again or pick another model.', ja: 'サーバーが空の回答を返しました。やり直すか、別のモデルを選んでください。',
    'zh-Hans': '服务器返回了空回答。请重试或选择其他模型。', vi: 'Máy chủ gửi câu trả lời trống. Hãy thử lại hoặc chọn mô hình khác.'
  },
  '요약': { en: 'Summarize', ja: '要約', 'zh-Hans': '摘要', vi: 'Tóm tắt' },
  '한 문장과 중요한 것 몇 줄': { en: 'One sentence and a few key points', ja: '一文と大事な点を数行', 'zh-Hans': '一句话加几条要点', vi: 'Một câu và vài ý chính' },
  '할 일 뽑기': { en: 'Find tasks', ja: 'タスクを抜き出す', 'zh-Hans': '提取待办', vi: 'Tìm việc cần làm' },
  '기한까지 찾아 체크리스트로': { en: 'A checklist, with due dates when given', ja: '期限も探してチェックリストに', 'zh-Hans': '连同截止日期整理成清单', vi: 'Thành danh sách, kèm hạn nếu có' },
  '글 다듬기': { en: 'Polish the writing', ja: '文章を整える', 'zh-Hans': '润色文字', vi: 'Trau chuốt câu chữ' },
  '맞춤법과 어색한 문장을 고칩니다. 바뀐 곳을 보고 넣습니다': {
    en: 'Fixes spelling and awkward sentences. You see each change before inserting', ja: '誤字や不自然な文を直します。変わったところを見てから入れます',
    'zh-Hans': '修正错别字和不通顺的句子。查看改动后再插入', vi: 'Sửa chính tả và câu gượng. Bạn xem chỗ thay đổi rồi mới chèn'
  },
  '표로 정리': { en: 'Turn into a table', ja: '表にまとめる', 'zh-Hans': '整理成表格', vi: 'Sắp thành bảng' },
  '흩어진 내용을 표 하나로': { en: 'Scattered details in one table', ja: '散らばった内容をひとつの表に', 'zh-Hans': '把零散内容归入一张表', vi: 'Gom nội dung rải rác vào một bảng' },
  '제목과 태그 짓기': { en: 'Suggest a title and tags', ja: 'タイトルとタグを付ける', 'zh-Hans': '拟定标题和标签', vi: 'Đặt tiêu đề và thẻ' },
  '내용에 맞는 이름을 몇 개 제안합니다': { en: 'Offers a few names that fit the text', ja: '内容に合う名前をいくつか提案します', 'zh-Hans': '根据内容给出几个名称', vi: 'Gợi ý vài tên hợp nội dung' },
  '영어': { en: 'English', ja: '英語', 'zh-Hans': '英语', vi: 'Tiếng Anh' },
  '한국어': { en: 'Korean', ja: '韓国語', 'zh-Hans': '韩语', vi: 'Tiếng Hàn' },
  '일본어': { en: 'Japanese', ja: '日本語', 'zh-Hans': '日语', vi: 'Tiếng Nhật' },
  '중국어(간체)': { en: 'Chinese (Simplified)', ja: '中国語(簡体字)', 'zh-Hans': '中文（简体）', vi: 'Tiếng Trung (giản thể)' },
  '베트남어': { en: 'Vietnamese', ja: 'ベトナム語', 'zh-Hans': '越南语', vi: 'Tiếng Việt' },
  '기록에 묻기': { en: 'Ask your notes', ja: 'ノートに質問', 'zh-Hans': '向笔记提问', vi: 'Hỏi ghi chú' },
  'AI로 정리': { en: 'Tidy with AI', ja: 'AIで整理', 'zh-Hans': '用 AI 整理', vi: 'Sắp xếp bằng AI' },
  '회사에 있는 AI 서버(vLLM)를 이으면 기록을 요약하고, 할 일을 뽑고, 글을 다듬고, 기록에 물어볼 수 있습니다. 아직 이은 서버가 없습니다.': {
    en: 'Connect your company’s AI server (vLLM) to summarize notes, find tasks, polish writing and ask your notes questions. No server is connected yet.', ja: '社内のAIサーバー(vLLM)に接続すると、ノートの要約、タスクの抜き出し、文章の手直し、ノートへの質問ができます。まだ接続したサーバーはありません。',
    'zh-Hans': '连接公司的 AI 服务器（vLLM）后，可以摘要笔记、提取待办、润色文字并向笔记提问。目前尚未连接服务器。', vi: 'Kết nối máy chủ AI của công ty (vLLM) để tóm tắt ghi chú, tìm việc cần làm, trau chuốt câu chữ và hỏi ghi chú. Chưa có máy chủ nào được kết nối.'
  },
  'AI 서버 잇기': { en: 'Connect an AI server', ja: 'AIサーバーに接続', 'zh-Hans': '连接 AI 服务器', vi: 'Kết nối máy chủ AI' },
  '보내는 곳: {host}, {model}': { en: 'Sent to: {host}, {model}', ja: '送り先: {host}、{model}', 'zh-Hans': '发送到：{host}，{model}', vi: 'Gửi tới: {host}, {model}' },
  '기록에서 찾는 중…': { en: 'Searching your notes…', ja: 'ノートを探しています…', 'zh-Hans': '正在查找笔记…', vi: 'Đang tìm trong ghi chú…' },
  '생각하는 중…': { en: 'Thinking…', ja: '考えています…', 'zh-Hans': '正在思考…', vi: 'Đang suy nghĩ…' },
  '쓰는 중…': { en: 'Writing…', ja: '書いています…', 'zh-Hans': '正在撰写…', vi: 'Đang viết…' },
  '답을 기다리는 중…': { en: 'Waiting for an answer…', ja: '回答を待っています…', 'zh-Hans': '正在等待回答…', vi: 'Đang chờ câu trả lời…' },
  '{all}번 가운데 {n}번째': { en: 'Part {n} of {all}', ja: '{all}回中{n}回目', 'zh-Hans': '第 {n} 次，共 {all} 次', vi: 'Lần {n} trên {all}' },
  '이 지시를 저장': { en: 'Save this instruction', ja: 'この指示を保存', 'zh-Hans': '保存此指令', vi: 'Lưu chỉ dẫn này' },
  '이름을 붙이면 다음부터 눌러서 시킬 수 있습니다.': {
    en: 'Give it a name and you can run it with a click next time.', ja: '名前を付けると、次からは押すだけで頼めます。',
    'zh-Hans': '起个名称，下次点一下即可执行。', vi: 'Đặt tên để lần sau chỉ cần bấm là chạy.'
  },
  '고른 글 {n}': { en: 'Selection, {n}', ja: '選んだ文章 {n}', 'zh-Hans': '所选文字 {n}', vi: 'Phần đã chọn, {n}' },
  '‘{title}’ 전체 {n}': { en: 'All of “{title}”, {n}', ja: '「{title}」全体 {n}', 'zh-Hans': '“{title}”全文 {n}', vi: 'Toàn bộ “{title}”, {n}' },
  '보내지 않기로 한 태그가 있는 기록이라 AI로 보내지 않습니다. 설정 → AI에서 태그를 바꿀 수 있습니다.': {
    en: 'This note has a tag you chose not to send, so it is not sent to AI. You can change the tags in Settings → AI.', ja: '送らないと決めたタグが付いているため、AIには送りません。タグは設定 → AIで変えられます。',
    'zh-Hans': '该笔记带有您设定不发送的标签，因此不会发送给 AI。可在“设置 → AI”中更改标签。', vi: 'Ghi chú này có thẻ bạn đã chọn không gửi nên không gửi cho AI. Có thể đổi thẻ trong Cài đặt → AI.'
  },
  '보낼 글': { en: 'Text to send', ja: '送る文章', 'zh-Hans': '要发送的文字', vi: 'Nội dung gửi' },
  '고른 글': { en: 'Selection', ja: '選んだ文章', 'zh-Hans': '所选文字', vi: 'Phần đã chọn' },
  '기록 전체': { en: 'Whole note', ja: 'ノート全体', 'zh-Hans': '整篇笔记', vi: 'Cả ghi chú' },
  '보고서로 정리': { en: 'Turn into a report', ja: '報告書にまとめる', 'zh-Hans': '整理成报告', vi: 'Sắp thành báo cáo' },
  '프로젝트별로 한 일, 정한 것, 남은 일을 묶습니다': {
    en: 'Groups what was done, decided and left, by project', ja: 'プロジェクトごとに、やったこと、決めたこと、残りをまとめます',
    'zh-Hans': '按项目归纳已完成、已决定和剩余的工作', vi: 'Gom việc đã làm, đã quyết và còn lại theo dự án'
  },
  '번역': { en: 'Translate', ja: '翻訳', 'zh-Hans': '翻译', vi: 'Dịch' },
  '옮길 언어': { en: 'Language to translate into', ja: '翻訳先の言語', 'zh-Hans': '目标语言', vi: 'Ngôn ngữ đích' },
  '번역하기': { en: 'Translate', ja: '翻訳する', 'zh-Hans': '翻译', vi: 'Dịch' },
  '직접 시키기': { en: 'Your own instruction', ja: '自分で頼む', 'zh-Hans': '自定义指令', vi: 'Tự ra chỉ dẫn' },
  '직접 시키기 (예: 고객에게 보낼 말투로 바꿔 줘)': {
    en: 'Your own instruction (e.g. rewrite it for a customer)', ja: '自分で頼む (例: お客様に送る口調にして)',
    'zh-Hans': '自定义指令（例如：改成发给客户的语气）', vi: 'Tự ra chỉ dẫn (vd: viết lại để gửi khách hàng)'
  },
  '보내기': { en: 'Send', ja: '送る', 'zh-Hans': '发送', vi: 'Gửi' },
  '지시 저장': { en: 'Save instruction', ja: '指示を保存', 'zh-Hans': '保存指令', vi: 'Lưu chỉ dẫn' },
  '근거로 보낸 기록': { en: 'Notes sent as sources', ja: '根拠として送ったノート', 'zh-Hans': '作为依据发送的笔记', vi: 'Ghi chú đã gửi làm căn cứ' },
  '새 기록으로': { en: 'As a new note', ja: '新しいノートに', 'zh-Hans': '存为新笔记', vi: 'Thành ghi chú mới' },
  '물음': { en: 'Question', ja: '質問', 'zh-Hans': '问题', vi: 'Câu hỏi' },
  '예: 압력 게이지는 언제 바꿨지?': {
    en: 'e.g. When did we replace the pressure gauge?', ja: '例: 圧力計はいつ交換した？',
    'zh-Hans': '例如：压力表是什么时候换的？', vi: 'vd: Thay đồng hồ áp suất khi nào?'
  },
  '묻기': { en: 'Ask', ja: '質問する', 'zh-Hans': '提问', vi: 'Hỏi' },
  '물음에 맞는 기록을 이 컴퓨터에서 찾아, 많아야 8개의 맞는 부분만 물음과 함께 보냅니다.': {
    en: 'Matching notes are found on this computer, and only the matching parts of up to 8 notes are sent with your question.', ja: '質問に合うノートをこのコンピューターで探し、多くても8件の合う部分だけを質問と一緒に送ります。',
    'zh-Hans': '在此电脑上查找与问题相符的笔记，最多只将 8 篇中的相关部分与问题一起发送。', vi: 'Tìm ghi chú phù hợp ngay trên máy này và chỉ gửi phần phù hợp của tối đa 8 ghi chú cùng câu hỏi.'
  },
  '맞는 기록이 있지만 보내지 않기로 한 태그가 있어 뺐습니다.': {
    en: 'There are matching notes, but they were left out because of a tag you chose not to send.', ja: '合うノートはありますが、送らないと決めたタグが付いているため外しました。',
    'zh-Hans': '有相符的笔记，但因带有不发送的标签而被排除。', vi: 'Có ghi chú phù hợp nhưng đã bỏ ra vì có thẻ bạn chọn không gửi.'
  },
  '맞는 기록을 찾지 못했습니다. 기록에 적힌 낱말로 물어보세요.': {
    en: 'No matching notes were found. Ask with words that appear in your notes.', ja: '合うノートが見つかりませんでした。ノートに書いた言葉で質問してください。',
    'zh-Hans': '没有找到相符的笔记。请用笔记中出现的词提问。', vi: 'Không tìm thấy ghi chú phù hợp. Hãy hỏi bằng từ có trong ghi chú.'
  },
  'AI가 쓴 글은 틀릴 수 있습니다. 번호의 기록을 열어 확인하세요.': {
    en: 'AI can be wrong. Open the numbered notes to check.', ja: 'AIの文章は間違うことがあります。番号のノートを開いて確認してください。',
    'zh-Hans': 'AI 写的内容可能有误。请打开对应编号的笔记核对。', vi: 'AI có thể sai. Hãy mở ghi chú theo số để kiểm tra.'
  },
  '{title} 할 일': { en: '{title} tasks', ja: '{title} タスク', 'zh-Hans': '{title} 待办', vi: 'Việc cần làm: {title}' },
  '{title} 정리': { en: '{title} summary', ja: '{title} まとめ', 'zh-Hans': '{title} 整理', vi: 'Tổng hợp: {title}' },
  '그동안 본문이 바뀌어 넣지 않았습니다. 복사해서 넣으세요.': {
    en: 'The note changed in the meantime, so nothing was inserted. Copy the text and paste it in.', ja: 'その間に本文が変わったため入れませんでした。コピーして貼り付けてください。',
    'zh-Hans': '期间正文已更改，因此未插入。请复制后粘贴。', vi: 'Nội dung đã thay đổi trong lúc đó nên chưa chèn. Hãy sao chép rồi dán vào.'
  },
  '본문에 넣었습니다. 되돌리기로 되돌릴 수 있습니다.': {
    en: 'Inserted into the note. You can take it back with Undo.', ja: '本文に入れました。「元に戻す」で戻せます。',
    'zh-Hans': '已插入正文。可用“撤销”恢复。', vi: 'Đã chèn vào ghi chú. Có thể bỏ bằng Hoàn tác.'
  },
  '맨 아래에 넣기': { en: 'Insert at the end', ja: 'いちばん下に入れる', 'zh-Hans': '插入到末尾', vi: 'Chèn vào cuối' },
  '고른 글 바꾸기': { en: 'Replace selection', ja: '選んだ文章を置き換える', 'zh-Hans': '替换所选文字', vi: 'Thay phần đã chọn' },
  '본문 바꾸기': { en: 'Replace the text', ja: '本文を置き換える', 'zh-Hans': '替换正文', vi: 'Thay nội dung' },
  '고른 글 아래에 넣기': { en: 'Insert below selection', ja: '選んだ文章の下に入れる', 'zh-Hans': '插入到所选文字下方', vi: 'Chèn dưới phần đã chọn' },
  '다시 시키기': { en: 'Run again', ja: 'もう一度頼む', 'zh-Hans': '重新执行', vi: 'Chạy lại' },
  '다른 일 시키기': { en: 'Do something else', ja: 'ほかのことを頼む', 'zh-Hans': '执行其他操作', vi: 'Làm việc khác' },
  '다른 곳에 넣기': { en: 'Insert elsewhere', ja: '別の場所に入れる', 'zh-Hans': '插入到其他位置', vi: 'Chèn chỗ khác' },
  '바뀐 곳': { en: 'Changes', ja: '変わったところ', 'zh-Hans': '改动之处', vi: 'Chỗ thay đổi' },
  '다듬은 글': { en: 'Polished text', ja: '整えた文章', 'zh-Hans': '润色后的文字', vi: 'Bản đã trau chuốt' },
  '할 일을 찾지 못했습니다.': { en: 'No tasks were found.', ja: 'タスクが見つかりませんでした。', 'zh-Hans': '没有找到待办。', vi: 'Không tìm thấy việc cần làm.' },
  'AI가 쓴 글은 틀릴 수 있습니다. 넣기 전에 확인하세요.': {
    en: 'AI can be wrong. Check before you insert.', ja: 'AIの文章は間違うことがあります。入れる前に確認してください。',
    'zh-Hans': 'AI 写的内容可能有误。请在插入前核对。', vi: 'AI có thể sai. Hãy kiểm tra trước khi chèn.'
  },
  '답이 길어 중간에 끊겼습니다. 글을 나누어 골라 다시 해 보세요.': {
    en: 'The answer was cut off because it was too long. Select a smaller part and try again.', ja: '回答が長く途中で切れました。文章を分けて選び、やり直してください。',
    'zh-Hans': '回答过长，中途被截断。请分段选择文字后重试。', vi: 'Câu trả lời quá dài nên bị cắt giữa chừng. Hãy chọn từng phần rồi thử lại.'
  },
  '원문에 있던 링크나 그림 {n}개가 빠졌습니다: {list}': {
    en: 'Links or images from the original are missing ({n}): {list}', ja: '元の文章にあったリンクや画像が{n}件抜けています: {list}',
    'zh-Hans': '原文中的 {n} 个链接或图片缺失：{list}', vi: 'Thiếu {n} liên kết hoặc ảnh có trong bản gốc: {list}'
  },
  '견주는 중…': { en: 'Comparing…', ja: '比べています…', 'zh-Hans': '正在比较…', vi: 'Đang so sánh…' },
  '고칠 곳이 없습니다.': { en: 'Nothing to change.', ja: '直すところはありません。', 'zh-Hans': '没有需要修改的地方。', vi: 'Không có gì cần sửa.' },
  '기록을 찾지 못했습니다.': { en: 'The note was not found.', ja: 'ノートが見つかりませんでした。', 'zh-Hans': '找不到该笔记。', vi: 'Không tìm thấy ghi chú.' },
  '지금: {title}': { en: 'Now: {title}', ja: '今: {title}', 'zh-Hans': '当前：{title}', vi: 'Hiện tại: {title}' },
  '제목을 바꿨습니다.': { en: 'The title was changed.', ja: 'タイトルを変えました。', 'zh-Hans': '已更改标题。', vi: 'Đã đổi tiêu đề.' },
  'AI 서버를 끊을까요?': { en: 'Disconnect the AI server?', ja: 'AIサーバーとの接続を解除しますか？', 'zh-Hans': '要断开 AI 服务器吗？', vi: 'Ngắt kết nối máy chủ AI?' },
  '주소와 키를 이 컴퓨터에서 지웁니다. 기록은 그대로입니다.': {
    en: 'The address and key are removed from this computer. Your notes stay as they are.', ja: 'アドレスとキーをこのコンピューターから消します。ノートはそのままです。',
    'zh-Hans': '将从此电脑删除地址和密钥。笔记保持不变。', vi: 'Địa chỉ và khóa sẽ bị xóa khỏi máy này. Ghi chú giữ nguyên.'
  },
  '끊기': { en: 'Disconnect', ja: '接続を解除', 'zh-Hans': '断开', vi: 'Ngắt kết nối' },
  '한 번에 {n}토큰까지 읽습니다': { en: 'Reads up to {n} tokens at once', ja: '一度に{n}トークンまで読みます', 'zh-Hans': '一次最多读取 {n} 个 token', vi: 'Đọc tối đa {n} token mỗi lần' },
  '서버가 길이를 알려 주지 않아 8,192토큰으로 봅니다': {
    en: 'The server does not report its length, so 8,192 tokens is assumed', ja: 'サーバーが長さを知らせないため、8,192トークンとみなします',
    'zh-Hans': '服务器未提供长度，按 8,192 个 token 处理', vi: 'Máy chủ không báo độ dài nên coi là 8.192 token'
  },
  'API 키를 암호로 보관하고 있습니다': { en: 'The API key is stored encrypted', ja: 'APIキーを暗号化して保存しています', 'zh-Hans': 'API 密钥已加密保存', vi: 'Khóa API được lưu ở dạng mã hóa' },
  'API 키 없이 잇습니다': { en: 'Connects without an API key', ja: 'APIキーなしで接続します', 'zh-Hans': '不使用 API 密钥连接', vi: 'Kết nối không cần khóa API' },
  '회사 밖일 수 있는 주소입니다': {
    en: 'This address may be outside your company', ja: '社外の可能性があるアドレスです',
    'zh-Hans': '该地址可能在公司外部', vi: 'Địa chỉ này có thể ở ngoài công ty'
  },
  '이 주소로 잇기': { en: 'Connect to this address', ja: 'このアドレスに接続', 'zh-Hans': '连接此地址', vi: 'Kết nối địa chỉ này' },
  '{host}은(는) 사설 주소가 아닙니다. 이 주소로 이으면 고른 기록의 글이 그 서버로 갑니다. 회사가 허락한 서버인지 확인하세요.': {
    en: '{host} is not a private address. If you connect, the text of notes you pick goes to that server. Make sure your company allows it.', ja: '{host}はプライベートアドレスではありません。接続すると、選んだノートの文章がそのサーバーに送られます。会社が許可したサーバーか確認してください。',
    'zh-Hans': '{host} 不是私有地址。连接后，您选择的笔记内容会发送到该服务器。请确认公司允许使用该服务器。', vi: '{host} không phải địa chỉ riêng. Nếu kết nối, nội dung ghi chú bạn chọn sẽ được gửi tới máy chủ đó. Hãy chắc chắn công ty cho phép.'
  },
  '서버에 켜져 있는 모델이 없습니다.': {
    en: 'No model is running on the server.', ja: 'サーバーで動いているモデルがありません。',
    'zh-Hans': '服务器上没有正在运行的模型。', vi: 'Không có mô hình nào đang chạy trên máy chủ.'
  },
  'AI 서버를 이었습니다.': { en: 'AI server connected.', ja: 'AIサーバーに接続しました。', 'zh-Hans': '已连接 AI 服务器。', vi: 'Đã kết nối máy chủ AI.' },
  '주소': { en: 'Address', ja: 'アドレス', 'zh-Hans': '地址', vi: 'Địa chỉ' },
  'vLLM을 켤 때 정한 주소입니다. 예: http://10.0.0.5:8000': {
    en: 'The address set when vLLM was started, e.g. http://10.0.0.5:8000', ja: 'vLLMを起動したときに決めたアドレスです。例: http://10.0.0.5:8000',
    'zh-Hans': '启动 vLLM 时设定的地址。例如：http://10.0.0.5:8000', vi: 'Địa chỉ đặt khi bật vLLM, vd: http://10.0.0.5:8000'
  },
  'API 키': { en: 'API key', ja: 'APIキー', 'zh-Hans': 'API 密钥', vi: 'Khóa API' },
  '서버가 키를 받을 때만 넣습니다. 이 컴퓨터에만 암호로 보관하고, 백업과 맞추기에 넣지 않습니다.': {
    en: 'Only if the server asks for a key. It is stored encrypted on this computer only, never in backups or sync.', ja: 'サーバーがキーを求めるときだけ入れます。このコンピューターだけに暗号化して保存し、バックアップや同期には入れません。',
    'zh-Hans': '仅在服务器需要密钥时填写。只在此电脑上加密保存，不会进入备份或同步。', vi: 'Chỉ nhập khi máy chủ cần khóa. Khóa được mã hóa và chỉ lưu trên máy này, không đưa vào sao lưu hay đồng bộ.'
  },
  '보관한 키를 씁니다': { en: 'Using the saved key', ja: '保存したキーを使います', 'zh-Hans': '使用已保存的密钥', vi: 'Dùng khóa đã lưu' },
  '모델': { en: 'Model', ja: 'モデル', 'zh-Hans': '模型', vi: 'Mô hình' },
  '생각하지 않고 바로 답하기': { en: 'Answer right away without thinking', ja: '考えずにすぐ答える', 'zh-Hans': '不思考直接回答', vi: 'Trả lời ngay, không suy nghĩ' },
  '생각하는 모델(Qwen3 등)에서 훨씬 빨라집니다': {
    en: 'Much faster with models that think, such as Qwen3', ja: '考えるモデル(Qwen3など)でずっと速くなります',
    'zh-Hans': '对会思考的模型（如 Qwen3）快得多', vi: 'Nhanh hơn nhiều với mô hình có suy nghĩ (như Qwen3)'
  },
  '이 모델로 잇기': { en: 'Connect with this model', ja: 'このモデルで接続', 'zh-Hans': '用此模型连接', vi: 'Kết nối với mô hình này' },
  '확인하는 중…': { en: 'Checking…', ja: '確認しています…', 'zh-Hans': '正在检查…', vi: 'Đang kiểm tra…' },
  '연결 확인': { en: 'Check connection', ja: '接続を確認', 'zh-Hans': '检查连接', vi: 'Kiểm tra kết nối' },
  '보내지 않을 태그': { en: 'Tags never sent', ja: '送らないタグ', 'zh-Hans': '不发送的标签', vi: 'Thẻ không gửi' },
  '예: 비공개, 인사': { en: 'e.g. private, hr', ja: '例: 非公開、人事', 'zh-Hans': '例如：保密, 人事', vi: 'vd: riêng tư, nhân sự' },
  '아직 없습니다. ‘AI로 정리’에서 직접 시킬 말을 적고 ‘지시 저장’을 누르세요.': {
    en: 'None yet. In “Tidy with AI”, write your own instruction and choose “Save instruction”.', ja: 'まだありません。「AIで整理」で頼む内容を書き、「指示を保存」を押してください。',
    'zh-Hans': '暂无。请在“用 AI 整理”中写下指令，然后点击“保存指令”。', vi: 'Chưa có. Trong “Sắp xếp bằng AI”, hãy viết chỉ dẫn rồi bấm “Lưu chỉ dẫn”.'
  },
  '넣지 않았습니다': { en: 'Not added', ja: '入れていません', 'zh-Hans': '未添加', vi: 'Chưa thêm' },
  '넣었습니다': { en: 'Added', ja: '入れました', 'zh-Hans': '已添加', vi: 'Đã thêm' },
  '앱의 자리나 안내가 바뀌었습니다. 다시 넣으세요': {
    en: 'The app’s location or the guide has changed. Add it again', ja: 'アプリの場所か案内が変わりました。入れ直してください',
    'zh-Hans': '应用位置或说明已更改。请重新添加', vi: 'Vị trí ứng dụng hoặc hướng dẫn đã đổi. Hãy thêm lại'
  },
  '같은 이름의 다른 안내가 있습니다. 넣으면 그 파일은 .bak으로 남깁니다': {
    en: 'Another guide has the same name. If you add ours, that file is kept as .bak', ja: '同じ名前の別の案内があります。入れると、そのファイルは.bakとして残します',
    'zh-Hans': '已有同名的其他说明。添加后，该文件会保留为 .bak', vi: 'Có hướng dẫn khác cùng tên. Khi thêm, tệp đó được giữ lại dạng .bak'
  },
  '이 컴퓨터에서 {name}를 찾지 못했습니다. 설치한 뒤에 넣으세요.': {
    en: '{name} was not found on this computer. Install it first.', ja: 'このコンピューターに{name}が見つかりません。インストールしてから入れてください。',
    'zh-Hans': '此电脑上找不到 {name}。请安装后再添加。', vi: 'Không tìm thấy {name} trên máy này. Hãy cài đặt trước.'
  },
  '{name}에 안내를 넣었습니다. 새 대화에서 “DotMemo에 오늘 작업 정리해 줘”라고 해 보세요.': {
    en: 'The guide was added to {name}. In a new chat, try “Write up today’s work in DotMemo”.', ja: '{name}に案内を入れました。新しい会話で「DotMemoに今日の作業をまとめて」と頼んでみてください。',
    'zh-Hans': '已将说明添加到 {name}。在新对话中试试“把今天的工作整理到 DotMemo”。', vi: 'Đã thêm hướng dẫn vào {name}. Trong cuộc trò chuyện mới, hãy thử “Ghi lại việc hôm nay vào DotMemo”.'
  },
  '다시 넣기': { en: 'Add again', ja: '入れ直す', 'zh-Hans': '重新添加', vi: 'Thêm lại' },
  '안내 넣기': { en: 'Add guide', ja: '案内を入れる', 'zh-Hans': '添加说明', vi: 'Thêm hướng dẫn' },
  '{name}에서 안내를 뺐습니다.': { en: 'The guide was removed from {name}.', ja: '{name}から案内を外しました。', 'zh-Hans': '已从 {name} 移除说明。', vi: 'Đã gỡ hướng dẫn khỏi {name}.' },
  '회사의 AI 서버': { en: 'Company AI server', ja: '会社のAIサーバー', 'zh-Hans': '公司的 AI 服务器', vi: 'Máy chủ AI của công ty' },
  'AI 서버': { en: 'AI server', ja: 'AIサーバー', 'zh-Hans': 'AI 服务器', vi: 'Máy chủ AI' },
  'vllm llm 요약 연결 주소 모델 api 키 openai 점검 속도': {
    en: 'vllm llm summary connect address model api key openai check speed', ja: 'vllm llm 要約 接続 アドレス モデル api キー openai 確認 速度',
    'zh-Hans': 'vllm llm 摘要 连接 地址 模型 api 密钥 openai 检查 速度', vi: 'vllm llm tóm tắt kết nối địa chỉ mô hình api khóa openai kiểm tra tốc độ'
  },
  '회사에 있는 vLLM 서버를 이으면 요약, 할 일 뽑기, 글 다듬기, 기록에 묻기를 쓸 수 있습니다. 시킬 때만, 고른 글만 그 서버로 보냅니다. 다른 곳으로는 연결하지 않습니다.': {
    en: 'Connect your company’s vLLM server to summarize, find tasks, polish writing and ask your notes. Only the text you pick is sent, only when you ask, and only to that server.', ja: '社内のvLLMサーバーに接続すると、要約、タスクの抜き出し、文章の手直し、ノートへの質問が使えます。頼んだときだけ、選んだ文章だけをそのサーバーに送ります。ほかには接続しません。',
    'zh-Hans': '连接公司的 vLLM 服务器后，可使用摘要、提取待办、润色和向笔记提问。仅在您执行时将所选文字发送到该服务器，不会连接其他地方。', vi: 'Kết nối máy chủ vLLM của công ty để tóm tắt, tìm việc cần làm, trau chuốt và hỏi ghi chú. Chỉ gửi phần bạn chọn, khi bạn yêu cầu, và chỉ tới máy chủ đó.'
  },
  '이 태그가 붙은 기록은 AI로 보내지 않고, 기록에 묻기에서도 뺍니다. 쉼표로 나누어 적습니다.': {
    en: 'Notes with these tags are never sent to AI and are left out of “Ask your notes”. Separate tags with commas.', ja: 'このタグが付いたノートはAIに送らず、「ノートに質問」でも外します。カンマで区切って書きます。',
    'zh-Hans': '带有这些标签的笔记不会发送给 AI，也不参与“向笔记提问”。用逗号分隔。', vi: 'Ghi chú có thẻ này không gửi cho AI và cũng bị bỏ khỏi “Hỏi ghi chú”. Cách nhau bằng dấu phẩy.'
  },
  '비공개 제외 개인정보': { en: 'private exclude personal', ja: '非公開 除外 個人情報', 'zh-Hans': '保密 排除 个人信息', vi: 'riêng tư loại trừ cá nhân' },
  '저장한 지시': { en: 'Saved instructions', ja: '保存した指示', 'zh-Hans': '已保存的指令', vi: 'Chỉ dẫn đã lưu' },
  '프롬프트 명령': { en: 'prompt command', ja: 'プロンプト 命令', 'zh-Hans': '提示词 命令', vi: 'prompt lệnh' },
  '이 컴퓨터의 AI 도구': { en: 'AI tools on this computer', ja: 'このコンピューターのAIツール', 'zh-Hans': '此电脑上的 AI 工具', vi: 'Công cụ AI trên máy này' },
  '클로드 코드 안내 스킬 기록 일정 자동': {
    en: 'claude code guide skill note event automatic', ja: 'クロード コード 案内 スキル ノート 予定 自動',
    'zh-Hans': 'claude code 说明 技能 笔记 日程 自动', vi: 'claude code hướng dẫn skill ghi chú lịch tự động'
  },
  '“DotMemo에 오늘 작업 정리해 줘”, “내일 2시 회의 넣어 줘”라고 하면 기록과 일정을 만들게 안내 파일을 넣습니다. 누를 때만 쓰고, 우리가 만든 것만 지웁니다.': {
    en: 'Adds a guide file so that “Write up today’s work in DotMemo” or “Add a meeting tomorrow at 2” creates notes and events. It is written only when you click, and only our own file is ever removed.', ja: '「DotMemoに今日の作業をまとめて」「明日2時の会議を入れて」と頼むとノートや予定を作れるよう、案内ファイルを入れます。押したときだけ書き、このアプリが作ったものだけを消します。',
    'zh-Hans': '添加说明文件后，说“把今天的工作整理到 DotMemo”或“添加明天 2 点的会议”就会创建笔记和日程。仅在点击时写入，也只删除本应用创建的文件。', vi: 'Thêm tệp hướng dẫn để khi nói “Ghi lại việc hôm nay vào DotMemo” hay “Thêm cuộc họp 2 giờ ngày mai” sẽ tạo ghi chú và lịch. Chỉ ghi khi bạn bấm và chỉ xóa tệp do ứng dụng tạo.'
  },
  '늘 읽는 지시 파일에는 안내를 가리키는 줄만 더하고, 적혀 있던 것은 그대로 둡니다.': {
    en: 'Only a few lines that point to the guide are added to the instruction file it always reads. What was there stays as it is.', ja: 'いつも読む指示ファイルには案内を指す行だけを足し、書いてあったものはそのままにします。',
    'zh-Hans': '只在其始终读取的指令文件中添加指向说明的几行，原有内容保持不变。', vi: 'Chỉ thêm vài dòng trỏ tới hướng dẫn vào tệp chỉ dẫn luôn được đọc. Nội dung có sẵn giữ nguyên.'
  },
  '코덱스 안내 agents 기록 일정 자동': {
    en: 'codex guide agents note event automatic', ja: 'codex 案内 agents ノート 予定 自動',
    'zh-Hans': 'codex 说明 agents 笔记 日程 自动', vi: 'codex hướng dẫn agents ghi chú lịch tự động'
  },
  '다른 AI에 알려 주기': { en: 'Tell another AI', ja: 'ほかのAIに教える', 'zh-Hans': '告诉其他 AI', vi: 'Hướng dẫn AI khác' },
  '같은 안내를 복사해 다른 AI의 지시에 붙여 넣습니다.': {
    en: 'Copy the same guide and paste it into another AI’s instructions.', ja: '同じ案内をコピーして、ほかのAIの指示に貼り付けます。',
    'zh-Hans': '复制同样的说明，粘贴到其他 AI 的指令中。', vi: 'Sao chép cùng hướng dẫn rồi dán vào chỉ dẫn của AI khác.'
  },
  '안내 복사 cursor gemini copilot': {
    en: 'copy guide cursor gemini copilot', ja: '案内 コピー cursor gemini copilot',
    'zh-Hans': '复制 说明 cursor gemini copilot', vi: 'sao chép hướng dẫn cursor gemini copilot'
  },
  '안내를 복사했습니다.': { en: 'The guide was copied.', ja: '案内をコピーしました。', 'zh-Hans': '已复制说明。', vi: 'Đã sao chép hướng dẫn.' },
  '안내 복사': { en: 'Copy guide', ja: '案内をコピー', 'zh-Hans': '复制说明', vi: 'Sao chép hướng dẫn' },
  '그대로 보내기': { en: 'Send as is', ja: 'そのまま送る', 'zh-Hans': '原样发送', vi: 'Gửi nguyên trạng' },
  '{n}개 가리고 보내기': { en: 'Hide {n} and send', ja: '{n}件を隠して送る', 'zh-Hans': '隐藏 {n} 处后发送', vi: 'Che {n} chỗ rồi gửi' },
  'S-Notion(예전 이름)의 데이터, 다른 앱(Notion, Obsidian 등)의 자료, 문서 파일을 가져옵니다.': {
    en: 'Bring in data from S-Notion (the old name), other apps (Notion, Obsidian and more), or document files.', ja: 'S-Notion（以前の名前）のデータ、ほかのアプリ(Notion、Obsidianなど)の資料、文書ファイルを取り込みます。',
    'zh-Hans': '导入 S-Notion（旧名称）的数据、其他应用（Notion、Obsidian 等）的资料以及文档文件。', vi: 'Nhập dữ liệu từ S-Notion (tên cũ), ứng dụng khác (Notion, Obsidian…) hoặc tệp tài liệu.'
  },
  'AI 서버 연결': { en: 'AI server connection', ja: 'AIサーバー接続', 'zh-Hans': 'AI 服务器连接', vi: 'Kết nối máy chủ AI' },
  '하지 않습니다. 아래의 AI 서버 한 곳만 빼고 앱 안에서 밖으로 가는 연결을 모두 막습니다': {
    en: 'None. Every outgoing connection from the app is blocked, except to the one AI server below', ja: 'しません。下のAIサーバー1か所を除き、アプリから外への接続をすべて止めます',
    'zh-Hans': '不连接。除下方的一台 AI 服务器外，应用内所有对外连接均被阻止', vi: 'Không. Mọi kết nối ra ngoài từ ứng dụng đều bị chặn, trừ một máy chủ AI bên dưới'
  },
  '{url}. 사용자가 누를 때만 고른 글을 보냅니다': {
    en: '{url}. The picked text is sent only when the user asks', ja: '{url}。ユーザーが押したときだけ、選んだ文章を送ります',
    'zh-Hans': '{url}。仅在用户点击时发送所选文字', vi: '{url}. Chỉ gửi phần đã chọn khi người dùng bấm'
  },
  '쓸 수 없습니다 (회사 정책)': { en: 'Not allowed (company policy)', ja: '使えません (会社のポリシー)', 'zh-Hans': '不可使用（公司策略）', vi: 'Không dùng được (chính sách công ty)' },
  '잇지 않았습니다': { en: 'Not connected', ja: '接続していません', 'zh-Hans': '未连接', vi: 'Chưa kết nối' },
  '{path}이(가) UTF-8 글이 아니어서 고치지 않았습니다. UTF-8로 저장한 뒤에 다시 하세요.': {
    en: '{path} is not UTF-8 text, so it was not changed. Save it as UTF-8 and try again.', ja: '{path}はUTF-8のテキストではないため変更しませんでした。UTF-8で保存してからやり直してください。',
    'zh-Hans': '{path} 不是 UTF-8 文本，因此未修改。请另存为 UTF-8 后重试。', vi: '{path} không phải văn bản UTF-8 nên chưa được sửa. Hãy lưu dạng UTF-8 rồi thử lại.'
  },
  '번호를 가리고 보냈습니다. 있던 번호가 지워지지 않게, 글을 바꾸지 않고 더하기만 합니다.': {
    en: 'Numbers were hidden before sending. So that the originals aren’t erased, the result can only be added, not swapped in.', ja: '番号を隠して送りました。元の番号が消えないように、文章は置き換えず追加だけします。',
    'zh-Hans': '发送前已隐藏号码。为避免原有号码被删除，结果只能添加，不能替换原文。', vi: 'Các số đã được che trước khi gửi. Để số gốc không bị mất, kết quả chỉ được thêm vào chứ không thay nội dung.'
  }
} satisfies TextTable
