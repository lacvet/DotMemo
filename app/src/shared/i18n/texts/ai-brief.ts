import type { TextTable } from '.'

/** 보고서 맨 앞의 요약과 근거, Claude나 Codex에 직접 시키고 답 받기 */
export default {
  '핵심 요약': { en: 'Key points', ja: '要点', 'zh-Hans': '要点', vi: 'Điểm chính' },
  '근거': { en: 'Sources', ja: '根拠', 'zh-Hans': '依据', vi: 'Căn cứ' },
  '근거 기록 열기': { en: 'Open the source note', ja: '根拠のノートを開く', 'zh-Hans': '打开依据笔记', vi: 'Mở ghi chú làm căn cứ' },
  '맨 앞에 요약 넣기': { en: 'Add a summary at the top', ja: '先頭に要約を入れる', 'zh-Hans': '在开头加入摘要', vi: 'Thêm tóm tắt ở đầu' },
  '세 줄까지 쓰고 줄마다 근거 기록을 답니다. 아래의 보고서는 그대로 둡니다': {
    en: 'Up to three lines, each with its source notes. The report below stays as it is', ja: '3行まで書き、行ごとに根拠のノートを付けます。下のレポートはそのままです',
    'zh-Hans': '最多三行，每行附上依据笔记。下面的报告保持不变', vi: 'Tối đa ba dòng, mỗi dòng kèm ghi chú làm căn cứ. Báo cáo bên dưới giữ nguyên'
  },
  '요약할 내용이 없습니다.': { en: 'There is nothing to summarize.', ja: '要約する内容がありません。', 'zh-Hans': '没有可总结的内容。', vi: 'Không có gì để tóm tắt.' },
  '근거를 확인하지 못한 요약 {n}줄을 뺐습니다. 근거를 잘못 달았거나 보고서에 없는 숫자를 적었습니다.': {
    en: 'Left out {n} summary lines whose sources didn’t check out. They cited the wrong source or used a number that isn’t in the report.',
    ja: '根拠を確認できなかった要約{n}行を除きました。根拠が合わないか、レポートにない数字が書かれていました。',
    'zh-Hans': '已去掉 {n} 行无法核实依据的摘要。依据标注有误，或写了报告中没有的数字。',
    vi: 'Đã bỏ {n} dòng tóm tắt không xác minh được căn cứ. Các dòng đó dẫn sai căn cứ hoặc ghi con số không có trong báo cáo.'
  },
  '근거를 확인한 요약이 없어 보고서만 보입니다. 다시 시키거나 다른 모델을 골라 보세요.': {
    en: 'No summary line could be checked against its source, so only the report is shown. Try again or choose another model.',
    ja: '根拠を確認できた要約がないため、レポートだけを表示します。もう一度頼むか、別のモデルを選んでください。',
    'zh-Hans': '没有能核实依据的摘要，因此只显示报告。请重试或选择其他模型。', vi: 'Không có dòng tóm tắt nào xác minh được căn cứ nên chỉ hiện báo cáo. Hãy thử lại hoặc chọn mô hình khác.'
  },
  '요약은 남아 있습니다.': { en: 'Your summary is still here.', ja: '要約は残っています。', 'zh-Hans': '摘要仍然保留。', vi: 'Bản tóm tắt vẫn còn.' },
  '요약으로 돌아가기': { en: 'Back to the summary', ja: '要約に戻る', 'zh-Hans': '返回摘要', vi: 'Quay lại tóm tắt' },
  '그동안 보고서가 바뀌었습니다. 다시 요약하세요.': { en: 'The report has changed since then. Summarize it again.', ja: 'その間にレポートが変わりました。もう一度要約してください。', 'zh-Hans': '报告已有变化。请重新总结。', vi: 'Báo cáo đã thay đổi. Hãy tóm tắt lại.' },

  'Claude·Codex에 시킬 말 복사': { en: 'Copy prompt for Claude or Codex', ja: 'Claude・Codexへの指示をコピー', 'zh-Hans': '复制给 Claude 或 Codex 的指令', vi: 'Sao chép chỉ dẫn cho Claude hoặc Codex' },
  '시킬 곳': { en: 'Ask', ja: '頼む先', 'zh-Hans': '交给', vi: 'Giao cho' },
  '누르면 지시와 글을 함께 복사합니다. Claude나 Codex에 붙여 넣고, 받은 답을 여기로 가져옵니다.': {
    en: 'Choosing one copies the prompt together with the text. Paste it into Claude or Codex, then bring the answer back here.',
    ja: '押すと指示と文章を一緒にコピーします。ClaudeかCodexに貼り付け、受け取った回答をここに持ってきます。',
    'zh-Hans': '点击后会同时复制指令和文字。粘贴到 Claude 或 Codex，再把回答带回这里。', vi: 'Khi bấm, chỉ dẫn và nội dung được sao chép cùng nhau. Dán vào Claude hoặc Codex rồi mang câu trả lời về đây.'
  },
  '지시와 글을 복사했습니다.': { en: 'Copied the prompt and the text.', ja: '指示と文章をコピーしました。', 'zh-Hans': '已复制指令和文字。', vi: 'Đã sao chép chỉ dẫn và nội dung.' },
  '지시와 글 {n}자를 복사했습니다. Claude나 Codex의 새 대화에 붙여 넣으세요.': {
    en: 'The prompt and text ({n} characters) are copied. Paste them into a new chat in Claude or Codex.', ja: '指示と文章{n}字をコピーしました。ClaudeかCodexの新しい会話に貼り付けてください。',
    'zh-Hans': '已复制指令和文字，共 {n} 字。请粘贴到 Claude 或 Codex 的新对话中。', vi: 'Đã sao chép chỉ dẫn và nội dung ({n} ký tự). Hãy dán vào cuộc trò chuyện mới trong Claude hoặc Codex.'
  },
  '받은 답을 통째로 복사해 아래에 붙여 넣으세요. 서버로 받은 답과 똑같이 검사합니다.': {
    en: 'Copy the whole answer and paste it below. It is checked the same way as an answer from the server.', ja: '受け取った回答をまるごとコピーして、下に貼り付けてください。サーバーの回答と同じように確認します。',
    'zh-Hans': '请复制完整回答并粘贴到下面。检查方式与服务器的回答相同。', vi: 'Sao chép toàn bộ câu trả lời và dán vào bên dưới. Câu trả lời được kiểm tra giống như từ máy chủ.'
  },
  '받은 답': { en: 'Answer', ja: '受け取った回答', 'zh-Hans': '收到的回答', vi: 'Câu trả lời' },
  '여기에 붙여 넣으세요': { en: 'Paste it here', ja: 'ここに貼り付けてください', 'zh-Hans': '粘贴到这里', vi: 'Dán vào đây' },
  '앱은 아무 데도 보내지 않습니다. 붙여 넣은 글은 그 AI의 서버로 가니, 회사가 허락한 곳에만 쓰세요.': {
    en: 'The app sends nothing. What you paste goes to that AI’s servers, so only use one your company allows.', ja: 'アプリはどこにも送りません。貼り付けた文章はそのAIのサーバーに送られるので、会社が認めたものだけを使ってください。',
    'zh-Hans': '应用不会发送任何内容。粘贴的文字会传到该 AI 的服务器，请只使用公司允许的服务。', vi: 'Ứng dụng không gửi gì cả. Nội dung bạn dán sẽ đến máy chủ của AI đó, nên chỉ dùng nơi công ty cho phép.'
  },
  '다시 복사': { en: 'Copy again', ja: 'もう一度コピー', 'zh-Hans': '再次复制', vi: 'Sao chép lại' },
  '답 확인하기': { en: 'Check the answer', ja: '回答を確認', 'zh-Hans': '检查回答', vi: 'Kiểm tra câu trả lời' },
  '붙여 넣은 답이 없습니다.': { en: 'No answer was pasted.', ja: '貼り付けた回答がありません。', 'zh-Hans': '没有粘贴回答。', vi: 'Chưa dán câu trả lời.' }
} satisfies TextTable
