import type { TextTable } from '.'

export default {
  '다른 녹음을 저장하는 중입니다. 다 저장한 뒤에 하세요.': {
    en: 'Another recording is being saved. Try again when it’s finished.',
    ja: '別の録音を保存中です。保存が終わってから行ってください。',
    'zh-Hans': '正在保存其他录音。请在保存完成后再试。',
    vi: 'Đang lưu bản ghi âm khác. Hãy thử lại khi lưu xong.'
  },
  '저장하는 창이 닫혀 끝내지 못했습니다. 다시 하세요.': {
    en: 'Couldn’t finish because the saving window was closed. Try again.',
    ja: '保存中のウィンドウが閉じられたため、完了できませんでした。やり直してください。',
    'zh-Hans': '保存窗口已关闭，未能完成。请重试。',
    vi: 'Chưa xong vì cửa sổ lưu đã đóng. Hãy thử lại.'
  },
  '저장하는 중이 아닙니다.': { en: 'Nothing is being saved.', ja: '保存中ではありません。', 'zh-Hans': '当前没有在保存。', vi: 'Hiện không lưu gì cả.' },
  '데이터 폴더를 옮기는 중입니다. 앱이 다시 켜진 뒤에 녹음하세요.': {
    en: 'The data folder is being moved. Record after the app restarts.',
    ja: 'データフォルダーを移動中です。アプリが再起動してから録音してください。',
    'zh-Hans': '正在移动数据文件夹。请在应用重新启动后再录音。',
    vi: 'Đang chuyển thư mục dữ liệu. Hãy ghi âm sau khi ứng dụng khởi động lại.'
  },
  '녹음을 마무리하는 중입니다. 지금 끝내도 녹음한 소리는 컴퓨터에 남아 있고, 다음에 켤 때 이어서 마무리합니다.': {
    en: 'The recording is being finalized. If you quit now, the recorded sound stays on this computer and is finalized the next time you open the app.',
    ja: '録音の仕上げ中です。今終了しても録音した音声はパソコンに残り、次に起動したときに続きを行います。',
    'zh-Hans': '正在完成录音。即使现在退出，录下的声音也会保留在电脑上，下次启动时继续完成。',
    vi: 'Đang hoàn tất bản ghi âm. Dù thoát bây giờ, âm thanh đã ghi vẫn nằm trên máy tính và sẽ được hoàn tất vào lần mở sau.'
  },
  '녹음하는 창이 닫혔습니다.': { en: 'The recording window was closed.', ja: '録音中のウィンドウが閉じられました。', 'zh-Hans': '录音窗口已关闭。', vi: 'Cửa sổ ghi âm đã đóng.' },
  '앞서 끝맺지 못한 녹음을 마무리하는 중입니다. 잠시 뒤에 다시 누르세요.': {
    en: 'An earlier unfinished recording is being finalized. Try again in a moment.',
    ja: '前回終わらなかった録音の仕上げ中です。しばらくしてからもう一度クリックしてください。',
    'zh-Hans': '正在完成之前未结束的录音。请稍后再点按。',
    vi: 'Đang hoàn tất bản ghi âm dở dang trước đó. Hãy nhấn lại sau giây lát.'
  },
  '‘{title}’에서 녹음하는 중입니다. 그 녹음을 끝낸 뒤에 시작하세요.': {
    en: 'A recording is in progress in “{title}”. Finish it before you start a new one.',
    ja: '「{title}」で録音中です。その録音を終了してから開始してください。',
    'zh-Hans': '正在“{title}”中录音。请结束该录音后再开始。',
    vi: 'Đang ghi âm trong “{title}”. Hãy kết thúc bản ghi đó rồi bắt đầu.'
  },
  '다른 기록에서 녹음하는 중입니다. 그 녹음을 끝낸 뒤에 시작하세요.': {
    en: 'A recording is in progress in another note. Finish it before you start a new one.',
    ja: '別のノートで録音中です。その録音を終了してから開始してください。',
    'zh-Hans': '正在其他笔记中录音。请结束该录音后再开始。',
    vi: 'Đang ghi âm trong ghi chú khác. Hãy kết thúc bản ghi đó rồi bắt đầu.'
  },
  '휴지통에 있는 기록입니다. 되살린 뒤에 녹음하세요.': {
    en: 'This note is in the Trash. Restore it before recording.',
    ja: 'このノートはゴミ箱にあります。復元してから録音してください。',
    'zh-Hans': '该笔记在回收站中。请恢复后再录音。',
    vi: 'Ghi chú này nằm trong Thùng rác. Hãy khôi phục rồi ghi âm.'
  },
  '편집을 막아 둔 기록입니다. 잠금을 푼 뒤에 녹음하세요.': {
    en: 'This note is locked against editing. Unlock it before recording.',
    ja: '編集がロックされたノートです。ロックを解除してから録音してください。',
    'zh-Hans': '该笔记已锁定，不能编辑。请解除锁定后再录音。',
    vi: 'Ghi chú này đã khóa chỉnh sửa. Hãy mở khóa rồi ghi âm.'
  },
  '저장할 디스크에 {room}만 남아 녹음을 시작하지 않았습니다. 500MB가 넘어야 합니다.': {
    en: 'Recording didn’t start because only {room} is left on the disk for saving. More than 500MB is needed.',
    ja: '保存先のディスクの空きが{room}しかないため、録音を開始しませんでした。500MBを超える空きが必要です。',
    'zh-Hans': '保存磁盘仅剩 {room}，未开始录音。需要超过 500MB。',
    vi: 'Chưa bắt đầu ghi âm vì ổ đĩa lưu chỉ còn {room}. Cần hơn 500MB.'
  },
  '녹음하는 중이 아닙니다.': { en: 'Not recording.', ja: '録音中ではありません。', 'zh-Hans': '当前没有在录音。', vi: 'Hiện không ghi âm.' },
  '{span}이 되어 녹음을 끝냈습니다. 이어서 녹음하려면 새로 시작하세요.': {
    en: 'The recording reached {span} and was finished. Start a new one to keep recording.',
    ja: '{span}に達したため、録音を終了しました。続けて録音するには新しく開始してください。',
    'zh-Hans': '已录满{span}，录音已结束。要继续录音，请重新开始。',
    vi: 'Đã ghi được {span} nên bản ghi âm kết thúc. Để ghi tiếp, hãy bắt đầu bản mới.'
  },
  '30분 동안 조용해 녹음을 멈췄습니다. 회의가 끝났으면 끝내고, 아니면 이어 녹음하세요.': {
    en: 'Recording was paused after 30 minutes of silence. Finish it if the meeting is over, or resume recording.',
    ja: '30分間無音だったため、録音を一時停止しました。会議が終わったなら終了し、続くなら録音を再開してください。',
    'zh-Hans': '已连续 30 分钟没有声音，录音已暂停。如果会议已结束，请结束录音；否则请继续录音。',
    vi: 'Đã tạm dừng ghi âm vì im lặng 30 phút. Nếu cuộc họp đã xong hãy kết thúc, nếu chưa hãy ghi tiếp.'
  },
  '디스크에 남은 자리가 모자라 여기까지 녹음하고 끝냈습니다.': {
    en: 'The disk is running out of space, so the recording was finished here.',
    ja: 'ディスクの空きが足りないため、ここで録音を終了しました。',
    'zh-Hans': '磁盘空间不足，录音到此结束。',
    vi: 'Ổ đĩa sắp hết chỗ nên bản ghi âm kết thúc ở đây.'
  },
  '녹음할 기록이 없습니다.': { en: 'There’s no note to record in.', ja: '録音するノートがありません。', 'zh-Hans': '没有可录音的笔记。', vi: 'Không có ghi chú để ghi âm.' },
  '기록에 붙이지 못한 녹음({span})을 앱의 데이터 폴더에 남겼습니다: {file}': {
    en: 'A recording ({span}) that couldn’t be attached to its note was kept in the data folder: {file}',
    ja: 'ノートに添付できなかった録音({span})をアプリのデータフォルダーに残しました: {file}',
    'zh-Hans': '无法添加到笔记的录音（{span}）已保留在应用的数据文件夹中：{file}',
    vi: 'Bản ghi âm ({span}) không đính kèm được vào ghi chú đã được giữ trong thư mục dữ liệu: {file}'
  },
  '기록에 붙이지 못한 녹음을 앱의 데이터 폴더에 남겼습니다: {file}': {
    en: 'A recording that couldn’t be attached to its note was kept in the data folder: {file}',
    ja: 'ノートに添付できなかった録音をアプリのデータフォルダーに残しました: {file}',
    'zh-Hans': '无法添加到笔记的录音已保留在应用的数据文件夹中：{file}',
    vi: 'Bản ghi âm không đính kèm được vào ghi chú đã được giữ trong thư mục dữ liệu: {file}'
  },
  '컴퓨터가 잠들어 녹음을 멈췄습니다. 이어서 녹음하려면 ‘이어 녹음’을 누르세요.': {
    en: 'Recording was paused because the computer went to sleep. Click “Resume recording” to continue.',
    ja: 'パソコンがスリープしたため、録音を一時停止しました。続けるには「録音を再開」をクリックしてください。',
    'zh-Hans': '电脑进入睡眠，录音已暂停。要继续录音，请点按“继续录音”。',
    vi: 'Đã tạm dừng ghi âm vì máy tính ngủ. Để ghi tiếp, hãy nhấn “Ghi tiếp”.'
  },
  '회의를 녹음하는 중입니다. 녹음을 끝낸 뒤 다시 하세요.': {
    en: 'A meeting is being recorded. Finish the recording and try again.',
    ja: '会議を録音中です。録音を終了してからやり直してください。',
    'zh-Hans': '正在录制会议。请在结束录音后重试。',
    vi: 'Đang ghi âm cuộc họp. Hãy kết thúc ghi âm rồi thử lại.'
  },
  '녹음을 파일로 저장하는 중입니다. 다 저장한 뒤 다시 하세요.': {
    en: 'A recording is being saved as a file. Try again when it’s finished.',
    ja: '録音をファイルに保存中です。保存が終わってからやり直してください。',
    'zh-Hans': '正在将录音保存为文件。请在保存完成后重试。',
    vi: 'Đang lưu bản ghi âm thành tệp. Hãy thử lại khi lưu xong.'
  },
  '소리 파일을 찾을 수 없습니다.': { en: 'Couldn’t find the sound file.', ja: '音声ファイルが見つかりません。', 'zh-Hans': '找不到声音文件。', vi: 'Không tìm thấy tệp âm thanh.' },
  '녹음을 찾을 수 없습니다.': { en: 'Couldn’t find the recording.', ja: '録音が見つかりません。', 'zh-Hans': '找不到录音。', vi: 'Không tìm thấy bản ghi âm.' },
  '녹음하는 중입니다. 끝낸 뒤에 하세요.': { en: 'Recording is in progress. Try again when it’s finished.', ja: '録音中です。終了してから行ってください。', 'zh-Hans': '正在录音。请在结束后再试。', vi: 'Đang ghi âm. Hãy thử lại khi kết thúc.' },
  '되돌릴 녹음이 없습니다. 첨부 휴지통에서 되살릴 수 있습니다.': {
    en: 'There’s no recording to undo. You can restore it from the attachment trash.',
    ja: '元に戻す録音がありません。添付ファイルのゴミ箱から復元できます。',
    'zh-Hans': '没有可撤销的录音。可以从附件回收站恢复。',
    vi: 'Không có bản ghi âm nào để hoàn tác. Có thể khôi phục từ thùng rác tệp đính kèm.'
  },
  '내가 함께하는 대화만 녹음하세요': { en: 'Record only conversations you take part in', ja: '自分が参加している会話だけを録音してください', 'zh-Hans': '请只录制自己参与的谈话', vi: 'Chỉ ghi âm cuộc trò chuyện mà bạn tham gia' },
  '내가 끼지 않은 비공개 대화를 녹음하면 통신비밀보호법 위반이 될 수 있습니다. 함께 있는 사람에게도 녹음한다고 알려 주세요.': {
    en: 'In South Korea, recording a private conversation you’re not part of can violate the Protection of Communications Secrets Act. Tell the people with you that you’re recording.',
    ja: '韓国では、自分が参加していない非公開の会話を録音すると、通信秘密保護法に違反するおそれがあります。その場にいる人にも録音することを伝えてください。',
    'zh-Hans': '在韩国，录制自己未参与的非公开谈话可能违反《通信秘密保护法》。请告知在场的人正在录音。',
    vi: 'Tại Hàn Quốc, ghi âm cuộc trò chuyện riêng tư mà bạn không tham gia có thể vi phạm Luật Bảo vệ bí mật thông tin liên lạc. Hãy cho những người có mặt biết bạn đang ghi âm.'
  },
  '회사의 녹음 규칙은 따로 확인하세요': { en: 'Check your company’s recording rules', ja: '会社の録音ルールは別途確認してください', 'zh-Hans': '请另行确认公司的录音规定', vi: 'Hãy kiểm tra riêng quy định ghi âm của công ty' },
  '법과 별개로 녹음을 막거나 허락을 받게 하는 곳이 있습니다.': {
    en: 'Apart from the law, some workplaces ban recording or require permission.',
    ja: '法律とは別に、録音を禁止したり許可を求めたりする会社があります。',
    'zh-Hans': '除法律外，有些公司禁止录音或要求事先获得许可。',
    vi: 'Ngoài luật, có nơi cấm ghi âm hoặc yêu cầu xin phép.'
  },
  '마이크 고르기': { en: 'Choose microphone', ja: 'マイクを選択', 'zh-Hans': '选择麦克风', vi: 'Chọn micrô' },
  '이 컴퓨터에서 처음 한 번만 알립니다.': { en: 'Shown only once on this computer.', ja: 'このパソコンでは最初の1回だけお知らせします。', 'zh-Hans': '在此电脑上只提示一次。', vi: 'Chỉ thông báo một lần trên máy tính này.' },
  '소리는 이 기록에 첨부 파일로 남습니다': {
    en: 'The sound is kept as an attachment to this note',
    ja: '音声はこのノートの添付ファイルとして残ります',
    'zh-Hans': '声音会作为附件保存在此笔记中',
    vi: 'Âm thanh được lưu làm tệp đính kèm của ghi chú này'
  },
  '인터넷으로 보내지 않습니다.': { en: 'It’s never sent over the internet.', ja: 'インターネットには送信しません。', 'zh-Hans': '不会通过互联网发送。', vi: 'Không gửi qua internet.' },
  '맞추기를 켜 두어 맞추기 폴더에도 들어갑니다. 그 폴더를 함께 보는 사람도 들을 수 있습니다.': {
    en: 'Sync is on, so it also goes into the sync folder. Anyone who shares that folder can listen to it.',
    ja: '同期がオンのため、同期フォルダーにも入ります。そのフォルダーを共有している人も聞くことができます。',
    'zh-Hans': '同步已开启，因此也会放入同步文件夹。共用该文件夹的人也可以收听。',
    vi: 'Đồng bộ đang bật nên âm thanh cũng vào thư mục đồng bộ. Người dùng chung thư mục đó cũng nghe được.'
  },
  '백업에도 다른 첨부처럼 들어갑니다.': {
    en: 'It’s included in backups like other attachments.',
    ja: 'ほかの添付ファイルと同じようにバックアップにも入ります。',
    'zh-Hans': '也会像其他附件一样包含在备份中。',
    vi: 'Âm thanh cũng có trong bản sao lưu như các tệp đính kèm khác.'
  },
  '마이크: {name}': { en: 'Microphone: {name}', ja: 'マイク: {name}', 'zh-Hans': '麦克风：{name}', vi: 'Micrô: {name}' },
  '마이크에 들리는 소리만 담습니다. 헤드셋으로 하는 온라인 회의는 상대의 말이 담기지 않으니 ‘화면 녹화’에서 컴퓨터 소리를 켜세요.': {
    en: 'Only what the microphone hears is recorded. In an online meeting with a headset, the other side isn’t recorded, so use “Screen recording” with computer sound on.',
    ja: 'マイクに入る音だけを録音します。ヘッドセットを使うオンライン会議では相手の声が録音されないため、「画面録画」でパソコンの音をオンにしてください。',
    'zh-Hans': '只录制麦克风听到的声音。使用耳机参加在线会议时录不到对方的声音，请在“录屏”中开启电脑声音。',
    vi: 'Chỉ ghi những gì micrô nghe được. Khi họp trực tuyến bằng tai nghe, lời của phía bên kia không được ghi, nên hãy dùng “Quay màn hình” và bật âm thanh máy tính.'
  },
  '녹음 시작': { en: 'Start recording', ja: '録音を開始', 'zh-Hans': '开始录音', vi: 'Bắt đầu ghi âm' },
  '지금 들어오는 소리': { en: 'Sound level now', ja: '今入っている音', 'zh-Hans': '当前输入的声音', vi: 'Âm thanh đang vào' },
  '녹음하며 쓰기': { en: 'Record while you write', ja: '録音しながら書く', 'zh-Hans': '边录音边写', vi: 'Vừa ghi âm vừa viết' },
  '녹음': { en: 'Record', ja: '録音', 'zh-Hans': '录音', vi: 'Ghi âm' },
  '녹음한 시간': { en: 'Recorded time', ja: '録音時間', 'zh-Hans': '已录时长', vi: 'Thời gian đã ghi' },
  '지금을 표시하기': { en: 'Mark this moment', ja: '今の時点をマーク', 'zh-Hans': '标记此刻', vi: 'Đánh dấu lúc này' },
  '녹음하는 기록으로 가기': { en: 'Go to the note you’re recording in', ja: '録音中のノートに移動', 'zh-Hans': '前往正在录音的笔记', vi: 'Đến ghi chú đang ghi âm' },
  '제목 없는 기록': { en: 'Untitled note', ja: '無題のノート', 'zh-Hans': '无标题笔记', vi: 'Ghi chú không có tiêu đề' },
  '‘{folder}’ 폴더에 저장했습니다: {file}': {
    en: 'Saved to the “{folder}” folder: {file}',
    ja: '「{folder}」フォルダーに保存しました: {file}',
    'zh-Hans': '已保存到“{folder}”文件夹：{file}',
    vi: 'Đã lưu vào thư mục “{folder}”: {file}'
  },
  '{length}짜리 녹음을 지웠습니다. 적은 글은 그대로입니다.': {
    en: 'Deleted the recording ({length}). Your text hasn’t changed.',
    ja: '{length}の録音を削除しました。書いた文章はそのままです。',
    'zh-Hans': '已删除时长 {length} 的录音。写下的内容保持不变。',
    vi: 'Đã xóa bản ghi âm dài {length}. Nội dung đã viết vẫn giữ nguyên.'
  },
  '소리 파일을 찾을 수 없습니다. 첨부 휴지통에 있거나, 다른 컴퓨터에서 아직 오지 않았을 수 있습니다.': {
    en: 'Couldn’t find the sound file. It may be in the attachment trash, or it may not have arrived from your other computer yet.',
    ja: '音声ファイルが見つかりません。添付ファイルのゴミ箱にあるか、別のパソコンからまだ届いていない可能性があります。',
    'zh-Hans': '找不到声音文件。它可能在附件回收站中，或尚未从另一台电脑同步过来。',
    vi: 'Không tìm thấy tệp âm thanh. Tệp có thể nằm trong thùng rác tệp đính kèm hoặc chưa được chuyển đến từ máy tính khác.'
  },
  '파일로 저장하는 중입니다 · {percent}%': { en: 'Saving as a file · {percent}%', ja: 'ファイルに保存中です · {percent}%', 'zh-Hans': '正在保存为文件 · {percent}%', vi: 'Đang lưu thành tệp · {percent}%' },
  '컴퓨터가 꺼지기 전까지 녹음한 {length} 이 기록에 붙였습니다. 마지막 몇 초는 빠졌을 수 있습니다.': {
    en: 'Attached what was recorded before the computer turned off ({length}) to this note. The last few seconds may be missing.',
    ja: 'パソコンの電源が切れる前に録音した{length}をこのノートに添付しました。最後の数秒は抜けている可能性があります。',
    'zh-Hans': '已将电脑关机前录下的 {length} 附加到此笔记。最后几秒可能缺失。',
    vi: 'Đã đính kèm {length} ghi được trước khi máy tính tắt vào ghi chú này. Vài giây cuối có thể bị thiếu.'
  },
  '소리가 들어오지 않습니다. 마이크를 확인하세요': { en: 'No sound is coming in. Check the microphone', ja: '音が入ってきません。マイクを確認してください', 'zh-Hans': '没有声音输入。请检查麦克风', vi: 'Không có âm thanh. Hãy kiểm tra micrô' },
  '오래 조용합니다. 회의가 끝났으면 기록에서 끝내세요': {
    en: 'It’s been quiet for a while. If the meeting is over, finish in the note',
    ja: 'しばらく無音です。会議が終わったら、ノートで終了してください',
    'zh-Hans': '已安静很久。如果会议已结束，请在笔记中结束录音',
    vi: 'Im lặng đã lâu. Nếu họp xong, hãy kết thúc trong ghi chú'
  },
  '앱이 잠겨 있습니다': { en: 'The app is locked', ja: 'アプリはロックされています', 'zh-Hans': '应用已锁定', vi: 'Ứng dụng đang bị khóa' },
  '녹음을 멈췄습니다': { en: 'Recording paused', ja: '録音を一時停止しました', 'zh-Hans': '录音已暂停', vi: 'Đã tạm dừng ghi âm' },
  '녹음하는 중': { en: 'Recording', ja: '録音中', 'zh-Hans': '正在录音', vi: 'Đang ghi âm' },
  '표시 {n}': { en: 'Mark · {n}', ja: 'マーク {n}', 'zh-Hans': '标记 {n}', vi: 'Đánh dấu · {n}' },
  '기록으로': { en: 'Go to note', ja: 'ノートへ', 'zh-Hans': '前往笔记', vi: 'Đến ghi chú' },
  '지운 줄': { en: 'Deleted line', ja: '削除した行', 'zh-Hans': '已删除的行', vi: 'Dòng đã xóa' },
  '녹음 {n}개': { en: '{n, plural, one {# recording} other {# recordings}}', ja: '録音{n}件', 'zh-Hans': '{n} 段录音', vi: '{n} bản ghi âm' },
  '이 자리에 표시': { en: 'Mark this spot', ja: 'この位置にマーク', 'zh-Hans': '标记此处', vi: 'Đánh dấu chỗ này' },
  '이 자리의 표시 지우기': { en: 'Delete the mark here', ja: 'この位置のマークを削除', 'zh-Hans': '删除此处的标记', vi: 'Xóa dấu ở chỗ này' },
  '이 기록에 새로 녹음': { en: 'New recording in this note', ja: 'このノートに新しく録音', 'zh-Hans': '在此笔记中新录音', vi: 'Ghi âm mới trong ghi chú này' },
  '녹음 지우기': { en: 'Delete recording', ja: '録音を削除', 'zh-Hans': '删除录音', vi: 'Xóa bản ghi âm' },
  '적은 글은 그대로 남습니다.': { en: 'Your text stays as it is.', ja: '書いた文章はそのまま残ります。', 'zh-Hans': '写下的内容会保留。', vi: 'Nội dung đã viết vẫn giữ nguyên.' },
  '회의 녹음 듣기': { en: 'Listen to the meeting recording', ja: '会議の録音を聞く', 'zh-Hans': '收听会议录音', vi: 'Nghe bản ghi âm cuộc họp' },
  '듣기': { en: 'Listen', ja: '聞く', 'zh-Hans': '收听', vi: 'Nghe' },
  '듣는 자리': { en: 'Playback position', ja: '再生位置', 'zh-Hans': '播放位置', vi: 'Vị trí phát' },
  '10초 앞으로 되돌리기': { en: 'Go back 10 seconds', ja: '10秒戻る', 'zh-Hans': '后退 10 秒', vi: 'Lùi 10 giây' },
  '−10초': { en: '−10 s', ja: '−10秒', 'zh-Hans': '−10 秒', vi: '−10 giây' },
  '10초 뒤로': { en: 'Go forward 10 seconds', ja: '10秒進む', 'zh-Hans': '前进 10 秒', vi: 'Tiến 10 giây' },
  '+10초': { en: '+10 s', ja: '+10秒', 'zh-Hans': '+10 秒', vi: '+10 giây' },
  '빠르기 {n}배': { en: 'Speed {n}×', ja: '速度{n}倍', 'zh-Hans': '{n} 倍速', vi: 'Tốc độ {n}×' },
  '{n}배': { en: '{n}×', ja: '{n}倍', 'zh-Hans': '{n} 倍', vi: '{n}×' },
  '녹음 메뉴': { en: 'Recording menu', ja: '録音メニュー', 'zh-Hans': '录音菜单', vi: 'Menu ghi âm' },
  '마이크를 여는 중입니다': { en: 'Opening the microphone', ja: 'マイクを準備しています', 'zh-Hans': '正在打开麦克风', vi: 'Đang mở micrô' },
  '녹음을 마무리하는 중입니다': { en: 'Finalizing the recording', ja: '録音を仕上げています', 'zh-Hans': '正在完成录音', vi: 'Đang hoàn tất bản ghi âm' },
  '앞서 끝맺지 못한 녹음을 마무리하는 중입니다': { en: 'Finalizing the earlier unfinished recording', ja: '前回終わらなかった録音を仕上げています', 'zh-Hans': '正在完成上次未结束的录音', vi: 'Đang hoàn tất bản ghi âm dở dang trước đó' },
  '찾은 마이크가 없습니다': { en: 'No microphones found', ja: 'マイクが見つかりません', 'zh-Hans': '未找到麦克风', vi: 'Không tìm thấy micrô nào' },
  '녹음하지 못했습니다.': { en: 'Couldn’t record.', ja: '録音できませんでした。', 'zh-Hans': '无法录音。', vi: 'Không ghi âm được.' },
  '마이크 설정 열기': { en: 'Open microphone settings', ja: 'マイクの設定を開く', 'zh-Hans': '打开麦克风设置', vi: 'Mở cài đặt micrô' },
  '이어 녹음': { en: 'Resume recording', ja: '録音を再開', 'zh-Hans': '继续录音', vi: 'Ghi tiếp' },
  '6초째 소리가 들어오지 않습니다. ‘{mic}’의 소리가 켜져 있는지 확인하세요.': {
    en: 'No sound for 6 seconds. Check that “{mic}” isn’t muted.',
    ja: '6秒間、音が入っていません。「{mic}」がミュートになっていないか確認してください。',
    'zh-Hans': '已有 6 秒没有声音。请检查“{mic}”是否已静音。',
    vi: 'Đã 6 giây không có âm thanh. Hãy kiểm tra xem “{mic}” có bị tắt tiếng không.'
  },
  '마이크 바꾸기': { en: 'Change microphone', ja: 'マイクを変更', 'zh-Hans': '更换麦克风', vi: 'Đổi micrô' },
  '오래 조용합니다. 회의가 끝났으면 녹음을 끝내세요.': {
    en: 'It’s been quiet for a while. If the meeting is over, finish the recording.',
    ja: 'しばらく無音です。会議が終わったら録音を終了してください。',
    'zh-Hans': '已安静很久。如果会议已结束，请结束录音。',
    vi: 'Im lặng đã lâu. Nếu họp xong, hãy kết thúc ghi âm.'
  },
  '계속 녹음': { en: 'Keep recording', ja: '録音を続ける', 'zh-Hans': '保持录音', vi: 'Tiếp tục ghi âm' },
  '멈춤 · 소리를 담지 않습니다': { en: 'Paused · No sound is recorded', ja: '一時停止中 · 音は録音されません', 'zh-Hans': '已暂停 · 不录制声音', vi: 'Tạm dừng · Không ghi âm thanh' },
  '저장 중 · {size}': { en: 'Saving · {size}', ja: '保存中 · {size}', 'zh-Hans': '正在保存 · {size}', vi: 'Đang lưu · {size}' },
  '마이크를 쓸 수 없습니다. 시스템 설정에서 DotMemo에 마이크를 허락한 뒤 다시 하세요.': {
    en: 'Microphone unavailable. Allow DotMemo to use it in your system settings, then try again.',
    ja: 'マイクを使えません。システム設定でDotMemoにマイクの使用を許可してからやり直してください。',
    'zh-Hans': '无法使用麦克风。请在系统设置中允许 DotMemo 使用麦克风，然后重试。',
    vi: 'Không dùng được micrô. Hãy cho phép DotMemo dùng micrô trong cài đặt hệ thống rồi thử lại.'
  },
  '연결된 마이크가 없습니다. 마이크를 꽂은 뒤 다시 하세요.': {
    en: 'No microphone is connected. Plug one in and try again.',
    ja: '接続されているマイクがありません。マイクを接続してからやり直してください。',
    'zh-Hans': '没有已连接的麦克风。请插入麦克风后重试。',
    vi: 'Không có micrô nào được kết nối. Hãy cắm micrô rồi thử lại.'
  },
  '소리를 쓰지 못해 여기까지 저장했습니다. ({why})': {
    en: 'Couldn’t write the sound, so it was saved up to this point. ({why})',
    ja: '音声を書き込めなかったため、ここまで保存しました。({why})',
    'zh-Hans': '无法写入声音，因此保存到这里为止。（{why}）',
    vi: 'Không ghi được âm thanh nên chỉ lưu đến đây. ({why})'
  },
  '소리 파일을 읽지 못했습니다. 파일이 없어졌거나 다른 프로그램이 쓰고 있을 수 있습니다.': {
    en: 'Couldn’t read the sound file. It may be missing or in use by another program.',
    ja: '音声ファイルを読み込めませんでした。ファイルがなくなったか、別のプログラムが使用している可能性があります。',
    'zh-Hans': '无法读取声音文件。文件可能已丢失，或正被其他程序使用。',
    vi: 'Không đọc được tệp âm thanh. Tệp có thể đã mất hoặc đang được chương trình khác sử dụng.'
  },
  '{length}짜리 녹음을 기록에 붙이지 못해 앱의 데이터 폴더에 남겼습니다.': {
    en: 'Couldn’t attach the recording ({length}) to the note, so it was kept in the app’s data folder.',
    ja: '{length}の録音をノートに添付できなかったため、アプリのデータフォルダーに残しました。',
    'zh-Hans': '无法将时长 {length} 的录音附加到笔记，已保留在应用的数据文件夹中。',
    vi: 'Không đính kèm được bản ghi âm dài {length} vào ghi chú nên đã giữ lại trong thư mục dữ liệu của ứng dụng.'
  },
  '녹음을 기록에 붙이지 못해 앱의 데이터 폴더에 남겼습니다.': {
    en: 'Couldn’t attach the recording to the note, so it was kept in the app’s data folder.',
    ja: '録音をノートに添付できなかったため、アプリのデータフォルダーに残しました。',
    'zh-Hans': '无法将录音附加到笔记，已保留在应用的数据文件夹中。',
    vi: 'Không đính kèm được bản ghi âm vào ghi chú nên đã giữ lại trong thư mục dữ liệu của ứng dụng.'
  },
  '앞서 끝맺지 못한 녹음({length})을 기록에 붙였습니다': {
    en: 'Attached the earlier unfinished recording ({length}) to its note',
    ja: '前回終わらなかった録音 ({length}) をノートに添付しました',
    'zh-Hans': '已将上次未结束的录音（{length}）附加到笔记',
    vi: 'Đã đính kèm bản ghi âm dở dang trước đó ({length}) vào ghi chú'
  },
  '녹음한 {length} 이 기록에 붙였습니다': {
    en: 'Recording ({length}) attached to this note',
    ja: '録音した{length}をこのノートに添付しました',
    'zh-Hans': '已将录下的 {length} 附加到此笔记',
    vi: 'Đã đính kèm bản ghi âm {length} vào ghi chú này'
  },
  '녹음한 {length} 기록에 붙였습니다': { en: 'Recording ({length}) attached to its note', ja: '録音した{length}をノートに添付しました', 'zh-Hans': '已将录下的 {length} 附加到笔记', vi: 'Đã đính kèm bản ghi âm {length} vào ghi chú' },
  '줄을 적은 시각': { en: 'When each line was written', ja: '行を書いた時刻', 'zh-Hans': '写下各行的时间', vi: 'Thời điểm viết từng dòng' },
  '표시한 줄': { en: 'Marked line', ja: 'マークした行', 'zh-Hans': '已标记的行', vi: 'Dòng đã đánh dấu' },
  '{time}부터 듣기': { en: 'Listen from {time}', ja: '{time}から聞く', 'zh-Hans': '从 {time} 开始收听', vi: 'Nghe từ {time}' },
  '쓰던 마이크({name})가 빠져 다른 마이크({next})로 이어서 녹음합니다.': {
    en: 'The microphone in use ({name}) was disconnected, so recording continues with another one ({next}).',
    ja: '使用中のマイク ({name}) が外れたため、別のマイク ({next}) で録音を続けます。',
    'zh-Hans': '正在使用的麦克风（{name}）已断开，将用另一个麦克风（{next}）继续录音。',
    vi: 'Micrô đang dùng ({name}) bị ngắt nên tiếp tục ghi âm bằng micrô khác ({next}).'
  },
  '쓰던 마이크({name})가 빠져 소리가 담기지 않습니다. 다시 꽂은 뒤 마이크를 고르세요.': {
    en: 'The microphone in use ({name}) was disconnected, so no sound is being recorded. Plug it back in, then choose a microphone.',
    ja: '使用中のマイク ({name}) が外れたため、音が録音されていません。接続し直してからマイクを選んでください。',
    'zh-Hans': '正在使用的麦克风（{name}）已断开，没有在录制声音。请重新插入后选择麦克风。',
    vi: 'Micrô đang dùng ({name}) bị ngắt nên không ghi được âm thanh. Hãy cắm lại rồi chọn micrô.'
  },
  '녹음 파일이 없습니다.': { en: 'There’s no recording file.', ja: '録音ファイルがありません。', 'zh-Hans': '没有录音文件。', vi: 'Không có tệp ghi âm.' },
  '받아쓰기 파일 고르기': { en: 'Choose the transcription file', ja: '文字起こしファイルを選ぶ', 'zh-Hans': '选择语音转写文件', vi: 'Chọn tệp chép lời' },
  '받아쓰기 파일': { en: 'Transcription file', ja: '文字起こしファイル', 'zh-Hans': '语音转写文件', vi: 'Tệp chép lời' },
  '이 컴퓨터에서는 받아쓰기를 쓸 수 없습니다': {
    en: 'This computer can’t transcribe', ja: 'このパソコンでは文字起こしを使えません', 'zh-Hans': '此电脑无法使用转写', vi: 'Máy tính này không dùng được tính năng chép lời'
  },
  '받아쓰기 파일이 바뀌었거나 없습니다': {
    en: 'The transcription file changed or is missing', ja: '文字起こしファイルが変更されたか、ありません', 'zh-Hans': '转写文件已更改或不存在', vi: 'Tệp chép lời đã thay đổi hoặc không còn'
  },
} as const satisfies TextTable
