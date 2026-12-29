import type { TextTable } from '.'

/** 이 컴퓨터의 AI 도구가 넣는 것과 그 결과, 안내를 새것으로 바꾼 알림 */
export default {
  '{key}의 값 ‘{value}’을(를) 읽을 수 없습니다.': { en: 'The value “{value}” for {key} can’t be read.', ja: '{key}の値「{value}」を読み取れません。', 'zh-Hans': '无法读取 {key} 的值“{value}”。', vi: 'Không đọc được giá trị “{value}” của {key}.' },
  'dotmemo에는 {kinds} 가운데 하나를 적어야 합니다.': { en: 'dotmemo must be one of: {kinds}.', ja: 'dotmemoには次のいずれかを書いてください: {kinds}。', 'zh-Hans': 'dotmemo 必须是以下之一：{kinds}。', vi: 'dotmemo phải là một trong: {kinds}.' },
  '{kind}에 쓸 수 없는 항목입니다: {names}': { en: 'Not allowed for {kind}: {names}', ja: '{kind}では使えない項目です: {names}', 'zh-Hans': '{kind} 不能使用以下项目：{names}', vi: 'Mục không dùng được cho {kind}: {names}' },
  'date가 있어야 합니다.': { en: 'date is required.', ja: 'dateが必要です。', 'zh-Hans': '缺少 date。', vi: 'Cần có date.' },
  'until이 date보다 앞입니다.': { en: 'until is earlier than date.', ja: 'untilがdateより前です。', 'zh-Hans': 'until 早于 date。', vi: 'until sớm hơn date.' },
  'end는 start보다 뒤여야 합니다.': { en: 'end must be later than start.', ja: 'endはstartより後にしてください。', 'zh-Hans': 'end 必须晚于 start。', vi: 'end phải sau start.' },
  'title이 있어야 합니다.': { en: 'title is required.', ja: 'titleが必要です。', 'zh-Hans': '缺少 title。', vi: 'Cần có title.' },
  '반차와 반반차는 하루씩 적어야 합니다.': { en: 'Half and quarter days must be added one day at a time.', ja: '半休と時間休は1日ずつ書いてください。', 'zh-Hans': '半天假和四分之一天假必须逐日填写。', vi: 'Nghỉ nửa ngày và một phần tư ngày phải ghi từng ngày.' },
  '연차는 한 번에 {n}일까지 넣을 수 있습니다.': { en: 'You can add up to {n} days off at a time.', ja: '休暇は一度に{n}日まで入れられます。', 'zh-Hans': '一次最多可添加 {n} 天年假。', vi: 'Mỗi lần thêm được tối đa {n} ngày nghỉ.' },
  'remind의 시각이 이미 지났습니다.': { en: 'The time in remind has already passed.', ja: 'remindの時刻はすでに過ぎています。', 'zh-Hans': 'remind 的时间已过。', vi: 'Thời điểm trong remind đã qua.' },
  '일지에 적을 글이 없습니다.': { en: 'There is nothing to add to the journal.', ja: '日誌に書く内容がありません。', 'zh-Hans': '没有要写入日志的内容。', vi: 'Không có gì để ghi vào nhật ký.' },
  '{date} 일지에 이미 같은 글이 있습니다.': { en: 'The {date} journal already has the same text.', ja: '{date}の日誌にすでに同じ内容があります。', 'zh-Hans': '{date} 的日志中已有相同内容。', vi: 'Nhật ký {date} đã có nội dung này.' },
  '{date} 일지가 잠겨 있습니다. 잠금을 해제한 뒤 다시 하세요.': { en: 'The {date} journal is locked. Unlock it and try again.', ja: '{date}の日誌はロックされています。解除してからやり直してください。', 'zh-Hans': '{date} 的日志已锁定。请解锁后重试。', vi: 'Nhật ký {date} đang khóa. Hãy mở khóa rồi thử lại.' },
  '{date} 일지에 적었습니다.': { en: 'Added to the {date} journal.', ja: '{date}の日誌に書きました。', 'zh-Hans': '已写入 {date} 的日志。', vi: 'Đã ghi vào nhật ký {date}.' },
  '적은 날이 모두 쉬는 날이라 연차를 넣지 않았습니다.': { en: 'Every day you gave is already a day off, so no leave was added.', ja: '指定した日はすべて休みの日なので、休暇を入れませんでした。', 'zh-Hans': '所填日期均为休息日，未添加年假。', vi: 'Các ngày đã ghi đều là ngày nghỉ nên không thêm ngày phép.' },
  '적은 날에 이미 연차가 있습니다.': { en: 'There is already leave on those days.', ja: '指定した日にはすでに休暇があります。', 'zh-Hans': '所填日期已有年假。', vi: 'Các ngày đó đã có ngày phép.' },
  '연차를 넣었습니다: {dates}': { en: 'Leave added: {dates}', ja: '休暇を入れました: {dates}', 'zh-Hans': '已添加年假：{dates}', vi: 'Đã thêm ngày phép: {dates}' },
  '프로젝트 {name}': { en: 'project {name}', ja: 'プロジェクト {name}', 'zh-Hans': '项目 {name}', vi: 'dự án {name}' },
  '프로젝트를 새로 만들었습니다': { en: 'new project created', ja: 'プロジェクトを新しく作りました', 'zh-Hans': '已新建项目', vi: 'đã tạo dự án mới' },
  '알림 있음': { en: 'with a reminder', ja: 'リマインダーあり', 'zh-Hans': '有提醒', vi: 'có nhắc nhở' },
  '넣었습니다: {what}': { en: 'Added: {what}', ja: '入れました: {what}', 'zh-Hans': '已添加：{what}', vi: 'Đã thêm: {what}' },
  '이미 있어 다시 넣지 않았습니다: {what}': { en: 'Already there, so it was not added again: {what}', ja: 'すでにあるため、もう一度は入れませんでした: {what}', 'zh-Hans': '已存在，未重复添加：{what}', vi: 'Đã có nên không thêm lại: {what}' },
  'AI 도구가 {n}건을 넣었습니다.': { en: 'An AI tool added {n, plural, one {# item} other {# items}}.', ja: 'AIツールが{n}件を入れました。', 'zh-Hans': 'AI 工具已添加 {n} 项。', vi: 'Công cụ AI đã thêm {n} mục.' },
  '그 뒤에 일지를 고쳐서 되돌리지 않았습니다.': { en: 'The journal was edited after that, so it was not undone.', ja: 'そのあと日誌が編集されたため、元に戻しませんでした。', 'zh-Hans': '之后日志已被修改，因此未撤销。', vi: 'Nhật ký đã được sửa sau đó nên không hoàn tác.' },
  '예전 이름(snotion-record)으로 넣은 안내가 있습니다. 다시 넣으면 새 이름으로 바꿉니다': {
    en: 'A guide was added under the old name (snotion-record). Add it again to switch to the new name', ja: '以前の名前（snotion-record）で入れた案内があります。入れ直すと新しい名前に変わります',
    'zh-Hans': '有以旧名称（snotion-record）添加的说明。重新添加即可换成新名称', vi: 'Có hướng dẫn đã thêm bằng tên cũ (snotion-record). Thêm lại để đổi sang tên mới'
  },
  '이렇게 말하면 됩니다': { en: 'What you can say', ja: 'こう頼めます', 'zh-Hans': '可以这样说', vi: 'Bạn có thể nói' },
  '안내를 넣은 AI의 새 대화에서 씁니다. Claude Code에서는 /{skill}로도 부릅니다.': {
    en: 'Use these in a new chat with an AI tool that has the guide. In Claude Code you can also type /{skill}.', ja: '案内を入れたAIの新しい会話で使います。Claude Codeでは/{skill}でも呼び出せます。',
    'zh-Hans': '在已添加说明的 AI 的新对话中使用。在 Claude Code 中也可输入 /{skill}。', vi: 'Dùng trong cuộc trò chuyện mới với AI đã có hướng dẫn. Trong Claude Code cũng có thể gõ /{skill}.'
  },
  '할 수 있는 것 예시 스킬 dotmemo 일정 할 일 일지 연차 알림': {
    en: 'examples what can it do skill dotmemo event task journal leave reminder', ja: 'できること 例 スキル dotmemo 予定 タスク 日誌 休暇 リマインダー', 'zh-Hans': '可以做什么 示例 技能 dotmemo 日程 待办 日志 年假 提醒', vi: 'có thể làm gì ví dụ skill dotmemo lịch việc nhật ký ngày phép nhắc nhở'
  },
  '“DotMemo에 오늘 작업 정리해 줘”': { en: '“Write up today’s work in DotMemo”', ja: '「DotMemoに今日の作業をまとめて」', 'zh-Hans': '“把今天的工作整理到 DotMemo”', vi: '“Ghi lại việc hôm nay vào DotMemo”' },
  '새 기록. 정한 것과 할 일도 모읍니다': { en: 'A new note, with decisions and tasks collected too', ja: '新しいノート。決まったこととタスクも集めます', 'zh-Hans': '新笔记，决定事项和待办也会汇总', vi: 'Ghi chú mới, gom cả quyết định và việc cần làm' },
  '“구성도를 그려서 보고서로 정리해 줘”': { en: '“Write a report with a system diagram”', ja: '「構成図を描いて報告書にまとめて」', 'zh-Hans': '“画出结构图并整理成报告”', vi: '“Vẽ sơ đồ hệ thống và viết thành báo cáo”' },
  '본문에 그림으로 보이는 구성도와 흐름도, 표': { en: 'Diagrams, flowcharts and tables drawn right in the note', ja: '本文に図として表示される構成図、フロー図、表', 'zh-Hans': '正文中直接显示的结构图、流程图和表格', vi: 'Sơ đồ, lưu đồ và bảng hiện ngay trong ghi chú' },
  '“내일 2시 회의 넣어 줘”, “4일부터 사흘 부산 출장”': { en: '“Add a meeting tomorrow at 2”, “Busan trip for three days from the 4th”', ja: '「明日2時の会議を入れて」「4日から3日間、釜山出張」', 'zh-Hans': '“添加明天 2 点的会议”“4 号起去釜山出差三天”', vi: '“Thêm cuộc họp 2 giờ ngày mai”, “Đi công tác Busan ba ngày từ mùng 4”' },
  '달력의 일정. 시간, 하루 종일, 여러 날': { en: 'A calendar event: timed, all day or several days', ja: 'カレンダーの予定。時刻つき、終日、複数日', 'zh-Hans': '日历日程：定时、全天或多天', vi: 'Lịch: theo giờ, cả ngày hoặc nhiều ngày' },
  '“금요일까지 견적서 보내기, 할 일로 넣어 줘”': { en: '“Add a task: send the quote by Friday”', ja: '「金曜までに見積書を送る、をタスクに入れて」', 'zh-Hans': '“添加待办：周五前发送报价单”', vi: '“Thêm việc: gửi báo giá trước thứ Sáu”' },
  '할 일. 맡은 사람, 시간, 반복까지': { en: 'A task, with a person, time or repeat', ja: 'タスク。担当者、時刻、繰り返しも', 'zh-Hans': '待办，可含负责人、时间和重复', vi: 'Việc cần làm, kèm người phụ trách, giờ, lặp lại' },
  '“오늘 일지에 점검 결과 적어 줘”': { en: '“Put the inspection result in today’s journal”', ja: '「今日の日誌に点検結果を書いて」', 'zh-Hans': '“把检查结果写进今天的日志”', vi: '“Ghi kết quả kiểm tra vào nhật ký hôm nay”' },
  '그날 일지의 끝에 덧붙입니다': { en: 'Added to the end of that day’s journal', ja: 'その日の日誌の最後に書き足します', 'zh-Hans': '追加到当天日志的末尾', vi: 'Thêm vào cuối nhật ký ngày đó' },
  '“다음 주 월요일 연차 넣어 줘”': { en: '“Add a day off next Monday”', ja: '「来週の月曜に休暇を入れて」', 'zh-Hans': '“下周一添加年假”', vi: '“Thêm ngày phép thứ Hai tuần sau”' },
  '연차와 반차. 쉬는 날은 뺍니다': { en: 'Full or half days off. Holidays are skipped', ja: '休暇と半休。休みの日は除きます', 'zh-Hans': '年假和半天假，自动跳过休息日', vi: 'Nghỉ cả ngày hoặc nửa ngày, bỏ qua ngày nghỉ' },
  '“회의 10분 전에 알려 줘”': { en: '“Remind me 10 minutes before the meeting”', ja: '「会議の10分前に知らせて」', 'zh-Hans': '“会议前 10 分钟提醒我”', vi: '“Nhắc tôi trước cuộc họp 10 phút”' },
  '이 컴퓨터에 뜨는 알림': { en: 'A reminder on this computer', ja: 'このコンピューターに出る通知', 'zh-Hans': '在此电脑上弹出的提醒', vi: 'Nhắc nhở hiện trên máy này' },
  '“이 캡처도 같이 붙여 줘”': { en: '“Attach this screenshot too”', ja: '「このキャプチャも一緒に付けて」', 'zh-Hans': '“把这张截图也附上”', vi: '“Đính kèm cả ảnh chụp này”' },
  '기록에 그림과 파일 붙이기': { en: 'Images and files attached to the note', ja: 'ノートに画像やファイルを付けます', 'zh-Hans': '为笔记附上图片和文件', vi: 'Đính kèm ảnh và tệp vào ghi chú' },
  '이미 있는 것을 찾거나 고치거나 지우지는 못합니다. 넣은 것은 앱의 알림에서 바로 되돌릴 수 있습니다.': {
    en: 'It can’t find, change or delete what is already there. You can undo what was added right from the message in the app.', ja: 'すでにあるものを探したり、直したり、消したりはできません。入れたものはアプリの通知からすぐ元に戻せます。',
    'zh-Hans': '无法查找、修改或删除已有内容。添加的内容可在应用的提示中立即撤销。', vi: 'Không tìm, sửa hay xóa được những gì đã có. Có thể hoàn tác ngay từ thông báo trong ứng dụng.'
  },
  '{names}에 넣어 둔 안내를 이 버전에 맞게 바꿨습니다. 스킬 이름은 {skill}입니다.': {
    en: 'The guide you added to {names} was updated for this version. The skill is named {skill}.', ja: '{names}に入れてあった案内をこのバージョンに合わせて変えました。スキルの名前は{skill}です。',
    'zh-Hans': '已将添加到 {names} 的说明更新为此版本。技能名称为 {skill}。', vi: 'Hướng dẫn đã thêm vào {names} được cập nhật cho phiên bản này. Tên skill là {skill}.'
  },
  '새 대화부터 기록, 일정, 할 일, 일지, 연차, 알림을 말로 넣을 수 있습니다.': {
    en: 'From your next chat you can add notes, events, tasks, journal lines, days off and reminders just by asking.', ja: '次の新しい会話から、ノート、予定、タスク、日誌、休暇、通知を言葉で入れられます。',
    'zh-Hans': '从新对话开始，可以用说的方式添加笔记、日程、待办、日志、年假和提醒。', vi: 'Từ cuộc trò chuyện mới, bạn có thể nói để thêm ghi chú, lịch, việc, nhật ký, ngày phép và nhắc nhở.'
  },
  '{name}의 안내는 바꾸지 못했습니다. {why}': { en: 'The guide for {name} could not be updated. {why}', ja: '{name}の案内は変えられませんでした。{why}', 'zh-Hans': '未能更新 {name} 的说明。{why}', vi: 'Không cập nhật được hướng dẫn cho {name}. {why}' },
  'AI 도구에 새 스킬을 등록했습니다': { en: 'New skill added to your AI tools', ja: 'AIツールに新しいスキルを登録しました', 'zh-Hans': '已在 AI 工具中注册新技能', vi: 'Đã đăng ký skill mới cho công cụ AI' },
  'AI 도구의 안내를 바꾸지 못했습니다': { en: 'The guide for your AI tools could not be updated', ja: 'AIツールの案内を変えられませんでした', 'zh-Hans': '未能更新 AI 工具的说明', vi: 'Không cập nhật được hướng dẫn cho công cụ AI' },
  '할 수 있는 것 보기': { en: 'See what you can do', ja: 'できることを見る', 'zh-Hans': '查看可以做什么', vi: 'Xem những gì làm được' }
} satisfies TextTable
