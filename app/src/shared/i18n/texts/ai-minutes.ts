import type { TextTable } from '.'

/** AI로 회의록 쓰기와 하루·한 주 초안 */
export default {
  '회의록 쓰기': { en: 'Write minutes', ja: '議事録を書く', 'zh-Hans': '撰写会议纪要', vi: 'Viết biên bản họp' },
  '받아쓴 글 {n}자와 내가 적은 글로 논의, 결정 사항, 할 일을 씁니다': {
    en: 'Writes discussion, decisions and tasks from the transcript ({n} characters) and your note', ja: '文字起こし{n}文字と自分のメモから、議論、決定事項、タスクを書きます',
    'zh-Hans': '根据 {n} 个字符的转写文字和我的笔记，写出讨论、决定事项和待办', vi: 'Viết phần thảo luận, quyết định và việc cần làm từ bản chép lời ({n} ký tự) và ghi chú của bạn'
  },
  '{title} 회의록': { en: '{title} minutes', ja: '{title} 議事録', 'zh-Hans': '{title} 会议纪要', vi: 'Biên bản: {title}' },
  '근거 확인 필요': { en: 'check the source', ja: '根拠を要確認', 'zh-Hans': '依据待核对', vi: 'cần kiểm tra căn cứ' },
  '담당 확인 필요: {name}': { en: 'check the owner: {name}', ja: '担当を要確認: {name}', 'zh-Hans': '负责人待核对：{name}', vi: 'cần kiểm tra người phụ trách: {name}' },
  '근거 시각을 확인하지 못한 줄이 {n}개 있습니다. 그 줄은 받아쓴 글에서 확인하세요.': {
    en: 'Lines whose time could not be found in the transcript: {n}. Check them against the transcript.', ja: '根拠の時刻が文字起こしにない行が{n}行あります。文字起こしで確認してください。',
    'zh-Hans': '有 {n} 行的依据时间在转写文字中找不到。请对照转写文字核对。', vi: 'Có {n} dòng không tìm thấy thời điểm trong bản chép lời. Hãy đối chiếu với bản chép lời.'
  },
  '합친 답에서 빠진 결정이나 할 일이 있어, 나누어 뽑은 것을 모두 두었습니다. 겹치는 줄이 있는지 확인하세요.': {
    en: 'The combined answer left out decisions or tasks, so everything found in each part is kept. Check for repeated lines.',
    ja: 'まとめた回答に抜けた決定事項やタスクがあったため、分けて抜き出したものをすべて残しました。重複する行がないか確認してください。',
    'zh-Hans': '合并后的回答漏掉了决定或待办，因此保留了分段提取的全部内容。请检查是否有重复的行。',
    vi: 'Câu trả lời gộp bỏ sót quyết định hoặc việc cần làm, nên giữ lại toàn bộ những gì lấy từ từng phần. Hãy kiểm tra dòng trùng.'
  },
  '하루 초안': { en: 'Draft of the day', ja: '1日の下書き', 'zh-Hans': '当日草稿', vi: 'Bản nháp trong ngày' },
  '한 주 초안': { en: 'Draft of the week', ja: '1週間の下書き', 'zh-Hans': '本周草稿', vi: 'Bản nháp trong tuần' },
  '{day} 하루 초안': { en: 'Daily draft, {day}', ja: '{day} 1日の下書き', 'zh-Hans': '{day} 当日草稿', vi: 'Bản nháp ngày {day}' },
  '{day} 한 주 초안': { en: 'Weekly draft, week of {day}', ja: '{day}の週の下書き', 'zh-Hans': '{day} 当周草稿', vi: 'Bản nháp tuần {day}' },
  '모아 쓰기': { en: 'Draft from your notes', ja: 'ノートから下書き', 'zh-Hans': '汇总成草稿', vi: 'Soạn từ ghi chú' },
  '{day} 기준입니다. 끝낸 일, 정한 것, 남은 일, 일정은 앱이 모아 보내고, AI는 문장만 다듬습니다. 본문 전체는 보내지 않습니다.': {
    en: 'Based on {day}. The app gathers finished tasks, decisions, open tasks and the schedule, and AI only words the lines. Note bodies are not sent.',
    ja: '{day}が基準です。完了したタスク、決定事項、残りのタスク、予定はアプリが集めて送り、AIは文を整えるだけです。本文そのものは送りません。',
    'zh-Hans': '以 {day} 为准。已完成事项、决定、未完成事项和日程由应用汇总后发送，AI 只润色句子。不发送笔记正文。',
    vi: 'Tính theo ngày {day}. Ứng dụng gom việc đã xong, quyết định, việc còn lại và lịch rồi gửi đi, AI chỉ chỉnh câu chữ. Không gửi nội dung ghi chú.'
  },
  '그 기간에 모을 것이 없습니다.': {
    en: 'There is nothing to gather for that period.', ja: 'その期間にまとめるものがありません。', 'zh-Hans': '该期间没有可汇总的内容。', vi: 'Không có gì để gom trong khoảng đó.'
  },
  '기록에서 모은 {n}줄': { en: 'Lines gathered from your notes: {n}', ja: 'ノートから集めた{n}行', 'zh-Hans': '从笔记中汇总的 {n} 行', vi: 'Số dòng gom từ ghi chú: {n}' },
  '이 기간에 정한 것': { en: 'Decided in this period', ja: 'この期間に決めたこと', 'zh-Hans': '本期决定', vi: 'Đã quyết trong kỳ' },
  '남은 일': { en: 'Still to do', ja: '残っていること', 'zh-Hans': '未完成事项', vi: 'Việc còn lại' },
  'AI의 문장을 쓰지 않고 원래 글을 둔 줄이 {n}개 있습니다. 답에 없었거나 원래 없던 숫자를 적었습니다.': {
    en: 'Lines left as originally written: {n}. The answer skipped them or added numbers that were not there.', ja: '元の文のままにした行が{n}行あります。回答になかったか、元にない数字が書かれていました。',
    'zh-Hans': '有 {n} 行保留原文。回答中缺少这些行，或写入了原文没有的数字。', vi: 'Có {n} dòng được giữ nguyên bản gốc. Câu trả lời bỏ sót hoặc thêm số không có trong bản gốc.'
  }
} satisfies TextTable
