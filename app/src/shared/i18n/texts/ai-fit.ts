import type { TextTable } from '.'

/** AI가 쓰는 글의 말투, 있는 프로젝트와 태그에 맞추기, 연관된 기록 잇기 */
export default {
  '머리글을 읽을 수 없습니다. ---와 --- 사이에는 ‘이름: 값’을 한 줄에 하나씩만 적으세요.': {
    en: 'The header can’t be read. Between --- and ---, write one “name: value” per line.', ja: 'ヘッダーを読めません。---と---の間には「名前: 値」を1行に1つずつ書いてください。',
    'zh-Hans': '无法读取文件头。请在 --- 和 --- 之间每行只写一个“名称: 值”。', vi: 'Không đọc được phần đầu. Giữa --- và ---, mỗi dòng chỉ ghi một “tên: giá trị”.'
  },
  'title에 날짜만 적었습니다. 무슨 일인지 알 수 있게 적으세요. 날짜는 date에 적습니다.': {
    en: 'title is only a date. Say what it is about, and put the date in date.', ja: 'titleが日付だけです。何の件か分かるように書いてください。日付はdateに書きます。',
    'zh-Hans': 'title 只写了日期。请写明是什么事，日期写在 date 中。', vi: 'title chỉ có ngày. Hãy ghi rõ là việc gì, còn ngày thì ghi ở date.'
  },
  '있는 태그를 붙였습니다: {tags}': { en: 'Added tags you already use: {tags}', ja: '既存のタグを付けました: {tags}', 'zh-Hans': '已添加现有标签：{tags}', vi: 'Đã gắn thẻ có sẵn: {tags}' },
  '새 태그가 생겼습니다: {tags}': { en: 'New tags were created: {tags}', ja: '新しいタグができました: {tags}', 'zh-Hans': '已创建新标签：{tags}', vi: 'Đã tạo thẻ mới: {tags}' },
  '연관된 기록 {n}건을 끝에 이었습니다.': { en: 'Linked {n} related notes at the end.', ja: '関連するノート{n}件を末尾にリンクしました。', 'zh-Hans': '已在末尾链接 {n} 条相关笔记。', vi: 'Đã liên kết {n} ghi chú liên quan ở cuối.' },
  '같은 날 같은 제목의 기록이 이미 있습니다. 거기에 더하려던 것이면 사용자에게 알리고 edit로 고치세요.': {
    en: 'There is already a note with the same title on the same day. If you meant to add to it, tell the user and use edit.', ja: '同じ日に同じタイトルのノートがすでにあります。そこに追記するつもりだったなら、ユーザーに伝えてeditで直してください。',
    'zh-Hans': '同一天已有同名笔记。如果本想追加到那条笔记，请告知用户并用 edit 修改。', vi: 'Cùng ngày đã có ghi chú trùng tiêu đề. Nếu định thêm vào đó, hãy báo người dùng và dùng edit.'
  },
  '‘{from}’을(를) 있는 프로젝트 ‘{to}’(으)로 넣었습니다.': { en: 'Read “{from}” as the existing project “{to}”.', ja: '「{from}」を既存のプロジェクト「{to}」として入れました。', 'zh-Hans': '已将“{from}”归入现有项目“{to}”。', vi: 'Đã hiểu “{from}” là dự án có sẵn “{to}”.' },
  '‘{name}’ 프로젝트가 없습니다.': { en: 'There is no project “{name}”.', ja: 'プロジェクト「{name}」はありません。', 'zh-Hans': '没有项目“{name}”。', vi: 'Không có dự án “{name}”.' },
  '있는 프로젝트: {names}.': { en: 'Existing projects: {names}.', ja: '既存のプロジェクト: {names}。', 'zh-Hans': '现有项目：{names}。', vi: 'Các dự án hiện có: {names}.' },
  'project를 빼거나 사용자에게 이름을 물어보세요. ‘찾고 고치기’를 허락하면 있는 이름을 알려 줍니다.': {
    en: 'Leave project out or ask the user for the name. The existing names are given once the user allows finding and editing.', ja: 'projectを省くか、ユーザーに名前を聞いてください。「探して直す」が許可されると既存の名前を知らせます。',
    'zh-Hans': '请去掉 project 或向用户询问名称。用户允许“查找和修改”后会告知现有名称。', vi: 'Hãy bỏ project hoặc hỏi người dùng tên dự án. Khi người dùng cho phép tìm và sửa, tên hiện có sẽ được cho biết.'
  },
  '정말 새로 만들려면 newproject: yes를 함께 적으세요.': { en: 'To really create it, add newproject: yes.', ja: '本当に新しく作るなら newproject: yes を書き足してください。', 'zh-Hans': '确实要新建时，请加上 newproject: yes。', vi: 'Nếu thật sự muốn tạo mới, hãy thêm newproject: yes.' },
  '이어진 기록: {links}': { en: 'Related notes: {links}', ja: '関連するノート: {links}', 'zh-Hans': '相关笔记：{links}', vi: 'Ghi chú liên quan: {links}' },
  '고른 말투와 다른 문장이 {n}개 있습니다: {list}': { en: '{n} sentences don’t use the chosen tone: {list}', ja: '選んだ文体と違う文が{n}つあります: {list}', 'zh-Hans': '有 {n} 个句子与所选语气不同：{list}', vi: 'Có {n} câu không đúng giọng văn đã chọn: {list}' },
  '고른 말투와 다르게 끝난 문장이 {n}개 있습니다. 다시 시키거나 직접 고치세요.': {
    en: '{n} sentences don’t end in the chosen tone. Run it again or edit them yourself.', ja: '選んだ文体と違う終わり方の文が{n}つあります。もう一度実行するか、直接直してください。',
    'zh-Hans': '有 {n} 个句子的结尾与所选语气不同。请重试或自行修改。', vi: 'Có {n} câu kết thúc không đúng giọng văn đã chọn. Hãy chạy lại hoặc tự sửa.'
  },
  '제목이 꼭 같은 것은 없어 비슷한 것을 찾았습니다. 맞는 것인지 제목을 보세요.': {
    en: 'No exact title match, so similar titles were used. Check that the title is the right one.', ja: '同じタイトルがないため、似たものを探しました。合っているかタイトルを確かめてください。',
    'zh-Hans': '没有完全相同的标题，已查找相似的标题。请确认标题是否正确。', vi: 'Không có tiêu đề trùng khớp nên đã tìm tiêu đề gần giống. Hãy kiểm tra xem có đúng không.'
  },
  '연관된 기록(잇고 싶으면 본문에 [[제목]]으로 적습니다):': { en: 'Related notes (to link one, write [[title]] in the body):', ja: '関連するノート（リンクするには本文に[[タイトル]]と書きます）:', 'zh-Hans': '相关笔记（如需链接，请在正文中写 [[标题]]）：', vi: 'Ghi chú liên quan (muốn liên kết thì ghi [[tiêu đề]] trong nội dung):' },
  'AI가 쓰는 말투': { en: 'Tone for AI writing', ja: 'AIの文体', 'zh-Hans': 'AI 写作语气', vi: 'Giọng văn của AI' },
  '원래 글을 따름': { en: 'Follow the source text', ja: '元の文に合わせる', 'zh-Hans': '沿用原文', vi: 'Theo văn bản gốc' },
  '합니다체': { en: 'Formal', ja: 'です・ます（丁寧）', 'zh-Hans': '正式', vi: 'Trang trọng' },
  '해요체': { en: 'Friendly', ja: 'です・ます（やわらかめ）', 'zh-Hans': '亲切', vi: 'Thân thiện' },
  '한다체': { en: 'Plain', ja: 'だ・である', 'zh-Hans': '平实', vi: 'Trung tính' },
  '개조식': { en: 'Short report phrases', ja: '箇条書き（体言止め）', 'zh-Hans': '要点式', vi: 'Gạch đầu dòng ngắn' },
  '말투를 바꾸지 않습니다. 새로 쓰는 글은 한 말투로 맞춥니다.': { en: 'The tone isn’t changed. New text keeps one tone throughout.', ja: '文体は変えません。新しく書く文は一つの文体にそろえます。', 'zh-Hans': '不改变语气。新写的内容保持同一语气。', vi: 'Không đổi giọng văn. Nội dung mới giữ một giọng thống nhất.' },
  '2호기를 점검했습니다. 압력이 기준을 넘어 다시 재야 합니다.': { en: 'We have inspected unit 2. The pressure exceeds the limit and must be measured again.', ja: '2号機を点検しました。圧力が基準を超えたため、再測定が必要です。', 'zh-Hans': '我们已检查 2 号机。压力超过标准，需要重新测量。', vi: 'Chúng tôi đã kiểm tra máy số 2. Áp suất vượt mức cho phép nên cần đo lại.' },
  '2호기를 점검했어요. 압력이 기준을 넘어 다시 재야 해요.': { en: 'I checked unit 2. The pressure is a bit too high, so let’s measure it again.', ja: '2号機を点検しましたよ。圧力が基準を超えていたので、もう一度測りましょう。', 'zh-Hans': '2 号机检查好啦。压力超标了，我们再测一次吧。', vi: 'Mình đã kiểm tra máy số 2. Áp suất hơi cao nên mình đo lại nhé.' },
  '2호기를 점검했다. 압력이 기준을 넘어 다시 재야 한다.': { en: 'Unit 2 was inspected. The pressure is over the limit and needs another reading.', ja: '2号機を点検した。圧力が基準を超えたため、再測定が必要だ。', 'zh-Hans': '检查了 2 号机。压力超标，需重测。', vi: 'Đã kiểm tra máy số 2. Áp suất vượt mức, cần đo lại.' },
  '2호기 점검 완료. 압력 기준 초과로 재측정 필요.': { en: 'Unit 2 inspected. Pressure over limit, re-measure.', ja: '2号機点検完了。圧力基準超過、再測定要。', 'zh-Hans': '2 号机检查完毕。压力超标，待重测。', vi: 'Máy số 2: đã kiểm tra. Áp suất vượt mức, cần đo lại.' },
  '{names}의 안내에도 이 말투를 적었습니다. 새 대화부터 씁니다.': { en: 'The guide for {names} now uses this tone too, starting with new conversations.', ja: '{names}の案内にもこの文体を書きました。新しい会話から使われます。', 'zh-Hans': '{names} 的指南也已写入此语气，从新对话开始生效。', vi: 'Hướng dẫn cho {names} cũng đã ghi giọng văn này, dùng từ cuộc trò chuyện mới.' },
  '연관된 기록 잇기': { en: 'Link related notes', ja: '関連するノートをリンク', 'zh-Hans': '链接相关笔记', vi: 'Liên kết ghi chú liên quan' },
  '말투 문체 어투 높임말 존댓말 반말 합니다 해요 개조식 윤문 다듬기 교정': { en: 'tone style voice formal casual polish rewrite proofread', ja: '文体 口調 敬語 です ます だ である 推敲 校正', 'zh-Hans': '语气 文体 正式 口语 润色 校对', vi: 'giọng văn phong cách trang trọng thân mật trau chuốt sửa' },
  '요약, 보고서, 글 다듬기, 답과 Claude Code·Codex가 넣는 글에 모두 씁니다. 이미 쓴 글은 ‘AI로 정리’의 ‘글 다듬기’를 누르면 이 말투로 고칩니다.': {
    en: 'Used for summaries, reports, polishing, answers, and what Claude Code and Codex add. For text you already have, “Polish the writing” in “Tidy with AI” rewrites it in this tone.',
    ja: '要約、報告書、推敲、回答と、Claude Code・Codexが入れる文すべてに使います。すでに書いた文は「AIで整理」の「文章を整える」を押すと、この文体に直します。',
    'zh-Hans': '用于摘要、报告、润色、回答，以及 Claude Code 和 Codex 写入的内容。已写好的文字可在“用 AI 整理”中点“润色文字”，改为此语气。',
    vi: 'Dùng cho tóm tắt, báo cáo, trau chuốt, câu trả lời và nội dung do Claude Code, Codex thêm vào. Với văn bản đã có, chọn “Trau chuốt câu chữ” trong “Sắp xếp bằng AI” để viết lại theo giọng này.'
  },
  '링크 관련 비슷한 이어진 연결 태그 자동': { en: 'link related similar connect tags automatic', ja: 'リンク 関連 似た つなぐ タグ 自動', 'zh-Hans': '链接 相关 相似 连接 标签 自动', vi: 'liên kết liên quan tương tự nối thẻ tự động' },
  'AI가 새 기록을 넣으면 제목, 태그, 프로젝트가 비슷한 기록을 이 컴퓨터에서 찾아 끝에 링크로 잇습니다. 세 건까지, 분명할 때만 잇습니다.': {
    en: 'When AI adds a note, notes with a similar title, tags and project are found on this computer and linked at the end. Up to three, and only when the match is clear.',
    ja: 'AIが新しいノートを入れると、タイトル、タグ、プロジェクトが似たノートをこのコンピューター内で探し、末尾にリンクします。はっきり合うものだけ、3件までです。',
    'zh-Hans': 'AI 添加新笔记时，会在本机查找标题、标签、项目相似的笔记，并在末尾添加链接。最多三条，仅在明确匹配时链接。',
    vi: 'Khi AI thêm ghi chú mới, ứng dụng tìm trên máy này các ghi chú có tiêu đề, thẻ, dự án tương tự và liên kết ở cuối. Tối đa ba ghi chú, chỉ khi khớp rõ ràng.'
  },
  '이 글에 맞음': { en: 'Fits this note', ja: 'このノートに合う', 'zh-Hans': '适合此笔记', vi: 'Hợp với ghi chú này' }
} satisfies TextTable
