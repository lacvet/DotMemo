import type { TextTable } from '.'

/** AI 도구가 이미 있는 기록을 찾고 고치는 일 */
export default {
  '조건에 맞는 기록이 없습니다. 보내지 않을 태그가 붙은 기록과 휴지통의 기록은 찾아 주지 않습니다.': {
    en: 'No matching notes. Notes with one of the “Tags never sent” and notes in the trash are never returned.', ja: '条件に合うノートがありません。「送らないタグ」が付いたノートとゴミ箱のノートは対象外です。',
    'zh-Hans': '没有符合条件的笔记。带有“不发送的标签”的笔记和回收站中的笔记不会返回。', vi: 'Không có ghi chú phù hợp. Ghi chú có “Thẻ không gửi” và ghi chú trong thùng rác không được trả về.'
  },
  'AI 도구가 기록 {n}건의 제목과 날짜를 보았습니다.': { en: 'An AI tool saw the titles and dates of {n} notes.', ja: 'AIツールがノート{n}件のタイトルと日付を見ました。', 'zh-Hans': 'AI 工具查看了 {n} 条笔记的标题和日期。', vi: 'Công cụ AI đã xem tiêu đề và ngày của {n} ghi chú.' },
  '기록 {n}건을 찾았습니다. 하나를 골라 id로 다시 찾으세요.': { en: 'Found {n} notes. Pick one and find it again by id.', ja: 'ノートが{n}件見つかりました。1件を選び、idで検索し直してください。', 'zh-Hans': '找到 {n} 条笔记。请选择一条并用 id 重新查找。', vi: 'Tìm thấy {n} ghi chú. Hãy chọn một và tìm lại bằng id.' },
  '그날의 일지입니다. 제목과 날짜는 바꿀 수 없습니다.': { en: 'This is that day’s journal. Its title and date can’t be changed.', ja: 'その日の日誌です。タイトルと日付は変更できません。', 'zh-Hans': '这是当天的日志，不能更改标题和日期。', vi: 'Đây là nhật ký của ngày đó. Không thể đổi tiêu đề và ngày.' },
  '편집을 막아 둔 기록이라 고칠 수 없습니다.': { en: 'This note is locked for editing, so it can’t be changed.', ja: '編集がロックされたノートのため変更できません。', 'zh-Hans': '此笔记已锁定编辑，无法修改。', vi: 'Ghi chú này đang khóa chỉnh sửa nên không thể thay đổi.' },
  '제목에 같은 말이 든 기록이 {n}건 더 있습니다.': { en: '{n} more notes have the same words in the title.', ja: 'タイトルに同じ語を含むノートがほかに{n}件あります。', 'zh-Hans': '另有 {n} 条笔记的标题包含相同文字。', vi: 'Còn {n} ghi chú khác có cùng từ trong tiêu đề.' },
  'AI 도구가 ‘{title}’ 기록을 읽었습니다.': { en: 'An AI tool read the note “{title}”.', ja: 'AIツールがノート「{title}」を読みました。', 'zh-Hans': 'AI 工具读取了笔记“{title}”。', vi: 'Công cụ AI đã đọc ghi chú “{title}”.' },
  '기록 1건을 찾았습니다.': { en: 'Found 1 note.', ja: 'ノートが1件見つかりました。', 'zh-Hans': '找到 1 条笔记。', vi: 'Tìm thấy 1 ghi chú.' },
  'id에 맞는 기록이 없습니다. dotmemo: find로 다시 찾으세요.': { en: 'No note has this id. Find it again with dotmemo: find.', ja: 'このidのノートがありません。dotmemo: findで検索し直してください。', 'zh-Hans': '没有该 id 的笔记。请用 dotmemo: find 重新查找。', vi: 'Không có ghi chú nào có id này. Hãy tìm lại bằng dotmemo: find.' },
  '‘{title}’ 기록은 편집을 막아 두었습니다. 앱에서 푼 뒤 다시 하세요.': { en: '“{title}” is locked for editing. Unlock it in the app and try again.', ja: '「{title}」は編集がロックされています。アプリで解除してからやり直してください。', 'zh-Hans': '“{title}”已锁定编辑。请在应用中解锁后重试。', vi: '“{title}” đang khóa chỉnh sửa. Hãy mở khóa trong ứng dụng rồi thử lại.' },
  '본문을 고치려면 put에 replace(전체 바꾸기)나 append(끝에 더하기)를 적어야 합니다.': { en: 'To change the body, set put to replace (whole body) or append (add to the end).', ja: '本文を変更するには、putにreplace（全体を置き換え）かappend（末尾に追加）を書いてください。', 'zh-Hans': '要修改正文，请将 put 设为 replace（替换全文）或 append（追加到末尾）。', vi: 'Để sửa nội dung, đặt put là replace (thay toàn bộ) hoặc append (thêm vào cuối).' },
  'put을 적었는데 본문이 없습니다.': { en: 'put is set but there is no body.', ja: 'putが書かれていますが本文がありません。', 'zh-Hans': '已设置 put，但没有正文。', vi: 'Có put nhưng không có nội dung.' },
  '찾은 뒤에 기록이 바뀌었거나 base가 다릅니다. dotmemo: find로 다시 읽고 고치세요.': { en: 'The note changed after it was found, or base doesn’t match. Read it again with dotmemo: find, then edit.', ja: '検索後にノートが変わったか、baseが一致しません。dotmemo: findで読み直してから変更してください。', 'zh-Hans': '查找后笔记已更改，或 base 不一致。请用 dotmemo: find 重新读取后再修改。', vi: 'Ghi chú đã thay đổi sau khi tìm, hoặc base không khớp. Hãy đọc lại bằng dotmemo: find rồi sửa.' },
  '이미 그대로라 고치지 않았습니다: {what}': { en: 'Already the same, so nothing was changed: {what}', ja: 'すでに同じ内容のため変更しませんでした: {what}', 'zh-Hans': '内容已相同，未作修改：{what}', vi: 'Đã giống sẵn nên không thay đổi: {what}' },
  '고쳤습니다: {what}': { en: 'Changed: {what}', ja: '変更しました: {what}', 'zh-Hans': '已修改：{what}', vi: 'Đã sửa: {what}' },
  '본문에 있던 그림과 링크 {n}개가 빠졌습니다. 일부러 뺀 것이 아니면 다시 넣으세요.': { en: '{n} pictures or links that were in the body are gone. Put them back unless you removed them on purpose.', ja: '本文にあった画像やリンク{n}件がなくなりました。意図したものでなければ戻してください。', 'zh-Hans': '正文中原有的 {n} 个图片或链接已消失。如非有意删除，请放回。', vi: '{n} hình hoặc liên kết trong nội dung đã mất. Hãy đặt lại nếu không cố ý xóa.' },
  '본문 {from}자 → {to}자': { en: 'body {from} → {to} characters', ja: '本文 {from}字 → {to}字', 'zh-Hans': '正文 {from} 字 → {to} 字', vi: 'nội dung {from} → {to} ký tự' },
  'until이 since보다 앞입니다.': { en: 'until is earlier than since.', ja: 'untilがsinceより前です。', 'zh-Hans': 'until 早于 since。', vi: 'until sớm hơn since.' },
  '찾을 제목(title)이나 날짜(date)를 적어야 합니다.': { en: 'Give a title or date to look for.', ja: '探すタイトル（title）か日付（date）を書いてください。', 'zh-Hans': '请写出要查找的标题（title）或日期（date）。', vi: 'Hãy ghi tiêu đề (title) hoặc ngày (date) cần tìm.' },
  '고칠 기록의 id가 있어야 합니다. dotmemo: find로 먼저 찾으세요.': { en: 'The id of the note to change is required. Find it first with dotmemo: find.', ja: '変更するノートのidが必要です。先にdotmemo: findで探してください。', 'zh-Hans': '需要要修改的笔记的 id。请先用 dotmemo: find 查找。', vi: 'Cần id của ghi chú cần sửa. Hãy tìm trước bằng dotmemo: find.' },
  '아직 사용자가 허락하지 않았습니다. DotMemo 창에 뜬 물음에서 ‘허락’을 누르면 이 파일이 결과로 바뀝니다. 사용자에게 알리고, 누른 뒤에 이 파일을 다시 읽으세요.': {
    en: 'The user has not allowed this yet. When they press “Allow” in the DotMemo window, this file is replaced with the result. Tell the user, and read this file again after they press it.',
    ja: 'ユーザーがまだ許可していません。DotMemoの画面の確認で「許可」を押すと、このファイルが結果に変わります。ユーザーに伝え、押したあとにこのファイルを読み直してください。',
    'zh-Hans': '用户尚未允许。用户在 DotMemo 窗口的提示中按“允许”后，此文件会变为结果。请告知用户，并在其按下后重新读取此文件。',
    vi: 'Người dùng chưa cho phép. Khi họ bấm “Cho phép” trong cửa sổ DotMemo, tệp này sẽ được thay bằng kết quả. Hãy báo cho người dùng và đọc lại tệp này sau khi họ bấm.'
  },
  'AI 도구가 기록을 찾고 고치게 할까요?': { en: 'Let AI tools find and change your notes?', ja: 'AIツールにノートの検索と変更を許可しますか?', 'zh-Hans': '允许 AI 工具查找和修改笔记吗？', vi: 'Cho phép công cụ AI tìm và sửa ghi chú?' },
  '이 컴퓨터의 AI 도구(Claude Code, Codex 등)가 제목이나 날짜로 기록을 찾아 읽고, 시킨 대로 고치려고 합니다. 읽은 글은 그 AI의 서버로 갈 수 있습니다. 고치기 전의 글은 버전 기록에 남고, ‘보내지 않을 태그’가 붙은 기록은 넘기지 않습니다. 설정 → AI에서 언제든 끌 수 있습니다.': {
    en: 'An AI tool on this computer (Claude Code, Codex, etc.) wants to find notes by title or date, read them, and change them as you asked. What it reads may go to that AI’s server. The text from before a change stays in the version history, and notes with one of your “Tags never sent” are never handed over. You can turn this off any time in Settings → AI.',
    ja: 'このパソコンのAIツール（Claude Code、Codexなど）が、タイトルや日付でノートを探して読み、頼まれたとおりに変更しようとしています。読んだ内容はそのAIのサーバーに送られることがあります。変更前の内容は版の履歴に残り、「送らないタグ」が付いたノートは渡しません。設定 → AIでいつでもオフにできます。',
    'zh-Hans': '此电脑上的 AI 工具（Claude Code、Codex 等）想按标题或日期查找并读取笔记，并按您的要求修改。读取的内容可能会发送到该 AI 的服务器。修改前的内容会保留在版本历史中，带有“不发送的标签”的笔记不会提供。可随时在 设置 → AI 中关闭。',
    vi: 'Công cụ AI trên máy này (Claude Code, Codex, v.v.) muốn tìm ghi chú theo tiêu đề hoặc ngày, đọc và sửa theo yêu cầu của bạn. Nội dung đã đọc có thể được gửi tới máy chủ của AI đó. Nội dung trước khi sửa vẫn còn trong lịch sử phiên bản, và ghi chú có “Thẻ không gửi” sẽ không được chuyển. Bạn có thể tắt bất cứ lúc nào trong Cài đặt → AI.'
  },
  '허락': { en: 'Allow', ja: '許可', 'zh-Hans': '允许', vi: 'Cho phép' },
  '그 뒤에 기록을 고쳐서 되돌리지 않았습니다. 앞의 글은 버전 기록에 있습니다.': { en: 'The note was edited after that, so it was not undone. The earlier text is in the version history.', ja: 'そのあとノートが編集されたため、元に戻しませんでした。前の内容は版の履歴にあります。', 'zh-Hans': '之后笔记被修改过，因此未撤销。之前的内容在版本历史中。', vi: 'Ghi chú đã được sửa sau đó nên không hoàn tác. Nội dung trước có trong lịch sử phiên bản.' },
  'AI 도구가 {n}건을 넣거나 고쳤습니다.': { en: 'An AI tool added or changed {n} items.', ja: 'AIツールが{n}件を追加または変更しました。', 'zh-Hans': 'AI 工具添加或修改了 {n} 项。', vi: 'Công cụ AI đã thêm hoặc sửa {n} mục.' },
  'AI 도구가 있는 기록을 찾고 고치기': { en: 'Let AI tools find and change notes', ja: 'AIツールによるノートの検索と変更', 'zh-Hans': '允许 AI 工具查找和修改笔记', vi: 'Cho phép công cụ AI tìm và sửa ghi chú' },
  '제목이나 날짜로 말하면 AI가 그 기록을 읽고 고칩니다. 읽은 글은 그 AI의 서버로 갈 수 있습니다. 읽거나 고칠 때마다 알리고, 고친 것은 알림에서 되돌립니다. 보내지 않을 태그가 붙은 기록은 넘기지 않고, 지우기는 하지 못합니다.': {
    en: 'Say a title or date and the AI reads and changes that note. What it reads may go to that AI’s server. You are told every time it reads or changes something, and you can undo a change from the notice. Notes with one of your “Tags never sent” are never handed over, and it can’t delete anything.',
    ja: 'タイトルや日付を伝えると、AIがそのノートを読んで変更します。読んだ内容はそのAIのサーバーに送られることがあります。読んだり変更したりするたびに知らせ、変更は通知から元に戻せます。「送らないタグ」が付いたノートは渡さず、削除はできません。',
    'zh-Hans': '说出标题或日期，AI 就会读取并修改该笔记。读取的内容可能会发送到该 AI 的服务器。每次读取或修改都会通知，修改可在通知中撤销。带有“不发送的标签”的笔记不会提供，也不能删除。',
    vi: 'Nói tiêu đề hoặc ngày, AI sẽ đọc và sửa ghi chú đó. Nội dung đã đọc có thể được gửi tới máy chủ của AI đó. Mỗi lần đọc hoặc sửa đều có thông báo, và bạn có thể hoàn tác từ thông báo. Ghi chú có “Thẻ không gửi” sẽ không được chuyển, và AI không thể xóa.'
  },
  '클로드 코덱스 수정 편집 검색 허락 읽기': { en: 'claude codex edit change search allow read permission', ja: 'claude codex 編集 変更 検索 許可 読み取り', 'zh-Hans': 'claude codex 编辑 修改 搜索 允许 读取', vi: 'claude codex sửa tìm cho phép đọc' },
  '“어제 회의 기록에 결정한 것 덧붙여 줘”, “제목이 점검 보고인 글을 표로 고쳐 줘”': { en: '“Add the decisions to yesterday’s meeting note”, “Turn the note titled Inspection report into a table”', ja: '「昨日の会議ノートに決定事項を追記して」「タイトルが点検報告のノートを表に直して」', 'zh-Hans': '“在昨天的会议笔记中补充决定事项”、“把标题为检查报告的笔记改成表格”', vi: '“Thêm các quyết định vào ghi chú họp hôm qua”, “Sửa ghi chú có tiêu đề Báo cáo kiểm tra thành bảng”' },
  '있는 기록과 일정을 제목이나 날짜로 찾아 고치기. 처음에 앱이 한 번 묻습니다': { en: 'Finds notes and events by title or date and changes them. The app asks once, the first time', ja: '既存のノートや予定をタイトルや日付で探して変更。初回にアプリが一度確認します', 'zh-Hans': '按标题或日期查找并修改已有的笔记和日程。首次使用时应用会询问一次', vi: 'Tìm và sửa ghi chú, lịch theo tiêu đề hoặc ngày. Ứng dụng hỏi một lần khi dùng lần đầu' },
  '지우지는 못합니다. 넣거나 고친 것은 앱의 알림에서 바로 되돌릴 수 있습니다.': { en: 'It can’t delete anything. What it adds or changes can be undone right from the app’s notice.', ja: '削除はできません。追加や変更はアプリの通知からすぐに元に戻せます。', 'zh-Hans': '不能删除。添加或修改的内容可在应用通知中立即撤销。', vi: 'Không thể xóa. Những gì đã thêm hoặc sửa có thể hoàn tác ngay từ thông báo của ứng dụng.' }
} satisfies TextTable
