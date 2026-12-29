import type { TextTable } from '.'

export default {
  '‘{name}’ 외 {n}개를': { en: '“{name}” and {n} more', ja: '「{name}」ほか{n}件', 'zh-Hans': '“{name}”及另外 {n} 个', vi: '“{name}” và {n} tệp khác' },
  '‘{name}’를': { en: '“{name}”', ja: '「{name}」', 'zh-Hans': '“{name}”', vi: '“{name}”' },
  '첨부 {names} 보내지 않았습니다. 파일의 형식이 달라졌습니다. 문서 보안 프로그램이나 백신이 바꾸었을 수 있습니다. 맞는 파일이면 떼었다가 다시 붙이세요.': {
    en: 'Attachments not sent: {names}. The file format has changed, possibly because of a document security program or antivirus software. If it’s the right file, remove it and attach it again.',
    ja: '添付ファイル{names}は送信していません。ファイルの形式が変わっています。文書セキュリティのプログラムやウイルス対策ソフトが変更した可能性があります。正しいファイルなら、いったん外してから添付し直してください。',
    'zh-Hans': '附件{names}没有发送。文件格式已改变，可能是文档安全程序或杀毒软件所致。如果文件无误，请移除后重新附加。',
    vi: 'Chưa gửi tệp đính kèm {names}. Định dạng tệp đã thay đổi, có thể do chương trình bảo mật tài liệu hoặc phần mềm diệt virus. Nếu đúng là tệp cần dùng, hãy gỡ ra rồi đính kèm lại.'
  },
  '첨부 {names} 아직 보내지 않았습니다. 하루에 {OFTEN}번 넘게 바뀌어, 저장이 30분 멎거나 앱을 끝낼 때 보냅니다.': {
    en: 'Attachments not sent yet: {names}. They changed more than {OFTEN} times in a day, so they’ll be sent once nothing has been saved for 30 minutes or when you quit the app.',
    ja: '添付ファイル{names}はまだ送信していません。1日に{OFTEN}回を超えて変わったため、30分間保存がないとき、またはアプリを終了するときに送信します。',
    'zh-Hans': '附件{names}尚未发送。一天内更改超过 {OFTEN} 次，因此会在 30 分钟没有新的保存后，或退出应用时发送。',
    vi: 'Chưa gửi tệp đính kèm {names}. Tệp đã thay đổi hơn {OFTEN} lần trong một ngày nên sẽ được gửi khi 30 phút không có lần lưu nào hoặc khi thoát ứng dụng.'
  },
  '하루 동안 충돌 사본이 {COPIES}개 생겨 더 만들지 않고 미뤘습니다. 파일은 컴퓨터마다 그대로 있습니다. 필요 없는 사본을 지우면 이어서 맞춥니다.': {
    en: '{COPIES, plural, one {# conflict copy was} other {# conflict copies were}} made in one day, so no more are being made for now. The files on each computer are unchanged. Delete the copies you don’t need and syncing continues.',
    ja: '1日に競合コピーが{COPIES}件できたため、これ以上は作らずに保留しています。ファイルは各パソコンにそのまま残っています。不要なコピーを削除すると、続けて同期します。',
    'zh-Hans': '一天内产生了 {COPIES} 个冲突副本，因此暂时不再创建。各台电脑上的文件保持不变。删除不需要的副本后将继续同步。',
    vi: 'Trong một ngày đã có {COPIES} bản sao xung đột nên tạm hoãn, không tạo thêm. Tệp trên mỗi máy tính vẫn giữ nguyên. Xóa những bản sao không cần thì việc đồng bộ sẽ tiếp tục.'
  },
  '‘{title}’ 외 {n}개 기록에 {rest}': {
    en: '“{title}” and {n, plural, one {# other note} other {# other notes}}: {rest}',
    ja: '「{title}」ほか{n}件のノート: {rest}',
    'zh-Hans': '“{title}”及另外 {n} 条笔记：{rest}',
    vi: '“{title}” và {n} ghi chú khác: {rest}'
  },
  '‘{title}’ 기록에 {rest}': { en: 'Note “{title}”: {rest}', ja: 'ノート「{title}」: {rest}', 'zh-Hans': '笔记“{title}”：{rest}', vi: 'Ghi chú “{title}”: {rest}' },
  '고친 첨부 {files} 아직 보내지 않았습니다. 아직 목록을 올리지 않은 컴퓨터가 맞추기를 끝내면 보냅니다. 쓰지 않는 컴퓨터면 목록에서 빼세요.': {
    en: 'Edited attachments not sent yet: {files}. They’ll be sent after the computer that hasn’t uploaded its list finishes syncing. If you no longer use that computer, remove it from the list.',
    ja: '編集した添付ファイル{files}はまだ送信していません。まだ一覧をアップロードしていないパソコンの同期が終わると送信します。使わないパソコンなら、リストから外してください。',
    'zh-Hans': '修改后的附件{files}尚未发送。尚未上传列表的电脑完成同步后会发送。如果那台电脑已不再使用，请从列表中移除。',
    vi: 'Chưa gửi tệp đính kèm đã sửa {files}. Tệp sẽ được gửi khi máy tính chưa tải danh sách lên đồng bộ xong. Nếu không còn dùng máy tính đó, hãy bỏ khỏi danh sách.'
  },
  '고친 첨부 {files} 아직 보내지 않았습니다. ‘{name}’ 외 {n}대의 DotMemo를 업데이트하면 보냅니다. 쓰지 않는 컴퓨터면 목록에서 빼세요.': {
    en: 'Edited attachments not sent yet: {files}. They’ll be sent after you update DotMemo on “{name}” and {n, plural, one {# other computer} other {# other computers}}. Remove any computer you no longer use from the list.',
    ja: '編集した添付ファイル{files}はまだ送信していません。「{name}」ほか{n}台のDotMemoを更新すると送信します。使わないパソコンなら、リストから外してください。',
    'zh-Hans': '修改后的附件{files}尚未发送。更新“{name}”及另外 {n} 台电脑上的 DotMemo 后会发送。如果有不再使用的电脑，请从列表中移除。',
    vi: 'Chưa gửi tệp đính kèm đã sửa {files}. Tệp sẽ được gửi khi bạn cập nhật DotMemo trên “{name}” và {n} máy tính khác. Nếu có máy tính không còn dùng, hãy bỏ khỏi danh sách.'
  },
  '고친 첨부 {files} 아직 보내지 않았습니다. ‘{name}’의 DotMemo를 업데이트하면 보냅니다. 쓰지 않는 컴퓨터면 목록에서 빼세요.': {
    en: 'Edited attachments not sent yet: {files}. They’ll be sent after you update DotMemo on “{name}”. If you no longer use that computer, remove it from the list.',
    ja: '編集した添付ファイル{files}はまだ送信していません。「{name}」のDotMemoを更新すると送信します。使わないパソコンなら、リストから外してください。',
    'zh-Hans': '修改后的附件{files}尚未发送。更新“{name}”上的 DotMemo 后会发送。如果那台电脑已不再使用，请从列表中移除。',
    vi: 'Chưa gửi tệp đính kèm đã sửa {files}. Tệp sẽ được gửi khi bạn cập nhật DotMemo trên “{name}”. Nếu không còn dùng máy tính đó, hãy bỏ khỏi danh sách.'
  },
  '다른 컴퓨터의 DotMemo가 더 새 버전입니다. 이 컴퓨터의 앱도 업데이트하세요.': {
    en: 'The other computer has a newer version of DotMemo. Update the app on this computer too.',
    ja: '別のパソコンのDotMemoのほうが新しいバージョンです。このパソコンのアプリも更新してください。',
    'zh-Hans': '另一台电脑上的 DotMemo 版本更新。请也更新这台电脑上的应用。',
    vi: 'Máy tính kia có phiên bản DotMemo mới hơn. Hãy cập nhật cả ứng dụng trên máy tính này.'
  },
  '동기화 폴더가 다른 것으로 바뀌었습니다. 동기화를 끄고 다시 연결하세요.': {
    en: 'The sync folder was replaced with a different one. Turn off sync, then connect again.',
    ja: '同期フォルダーが別のものに変わりました。同期をオフにしてから、接続し直してください。',
    'zh-Hans': '同步文件夹已变成另一个文件夹。请关闭同步后重新连接。',
    vi: 'Thư mục đồng bộ đã bị đổi thành thư mục khác. Hãy tắt đồng bộ rồi kết nối lại.'
  },
  '백업을 복원했거나 데이터 폴더를 바꿔서 멈췄습니다. 다시 이으면 이 컴퓨터의 기록과 폴더의 기록을 합칩니다.': {
    en: 'Sync stopped because a backup was restored or the data folder was changed. If you resume, the notes on this computer and the notes in the folder are merged.',
    ja: 'バックアップを復元したか、データフォルダーを変更したため、同期が止まりました。再開すると、このパソコンのノートとフォルダーのノートを統合します。',
    'zh-Hans': '由于恢复了备份或更改了数据文件夹，同步已停止。继续同步后，会合并这台电脑的笔记与文件夹中的笔记。',
    vi: 'Đồng bộ đã dừng vì bản sao lưu được khôi phục hoặc thư mục dữ liệu đã đổi. Khi tiếp tục, ghi chú trên máy tính này và ghi chú trong thư mục sẽ được gộp lại.'
  },
  '동기화 폴더에 남은 공간이 없습니다.': { en: 'There’s no free space left in the sync folder.', ja: '同期フォルダーに空き容量がありません。', 'zh-Hans': '同步文件夹没有剩余空间。', vi: 'Thư mục đồng bộ không còn dung lượng trống.' },
  '동기화 폴더에 쓸 수 없습니다. 폴더의 권한을 확인하세요.': {
    en: 'Couldn’t write to the sync folder. Check the folder’s permissions.',
    ja: '同期フォルダーに書き込めません。フォルダーの権限を確認してください。',
    'zh-Hans': '无法写入同步文件夹。请检查文件夹的权限。',
    vi: 'Không ghi được vào thư mục đồng bộ. Hãy kiểm tra quyền của thư mục.'
  },
  '동기화 폴더를 읽거나 쓰지 못했습니다. ({code})': {
    en: 'Couldn’t read from or write to the sync folder. ({code})',
    ja: '同期フォルダーを読み書きできませんでした。({code})',
    'zh-Hans': '无法读取或写入同步文件夹。（{code}）',
    vi: 'Không đọc hoặc ghi được thư mục đồng bộ. ({code})'
  },
  '데이터 폴더 안은 고를 수 없습니다. 다른 컴퓨터와 함께 보는 폴더를 고르세요.': {
    en: 'You can’t choose a folder inside the data folder. Choose a folder that your other computer can see too.',
    ja: 'データフォルダーの中は選べません。別のパソコンからも見えるフォルダーを選んでください。',
    'zh-Hans': '不能选择数据文件夹中的位置。请选择另一台电脑也能看到的文件夹。',
    vi: 'Không thể chọn chỗ nằm trong thư mục dữ liệu. Hãy chọn thư mục mà máy tính kia cũng thấy được.'
  },
  '데이터 폴더를 품고 있는 폴더는 고를 수 없습니다. 다른 폴더를 고르세요.': {
    en: 'You can’t choose a folder that contains the data folder. Choose a different folder.',
    ja: 'データフォルダーを含むフォルダーは選べません。別のフォルダーを選んでください。',
    'zh-Hans': '不能选择包含数据文件夹的文件夹。请选择其他文件夹。',
    vi: 'Không thể chọn thư mục chứa thư mục dữ liệu. Hãy chọn thư mục khác.'
  },
  '이미 빠진 컴퓨터입니다.': { en: 'That computer has already been removed.', ja: 'すでに外したパソコンです。', 'zh-Hans': '那台电脑已被移除。', vi: 'Máy tính đó đã được gỡ bỏ rồi.' },
  '지금은 맞출 수 없어 빼지 못했습니다. 맞추기가 다시 되면 하세요.': {
    en: 'It couldn’t be removed because syncing isn’t possible right now. Try again when sync works again.',
    ja: '今は同期できないため、外せませんでした。同期できるようになってから行ってください。',
    'zh-Hans': '目前无法同步，因此没有移除。请在同步恢复后再操作。',
    vi: 'Hiện không đồng bộ được nên chưa gỡ bỏ được. Hãy thử lại khi đồng bộ hoạt động trở lại.'
  },
  '맞추기 시작하고 한 시간이 지나야 뺄 수 있습니다. 그 컴퓨터가 올린 것이 늦게 도착할 수 있어서입니다. {left}분 뒤에 다시 하세요.': {
    en: 'You can remove a computer only after sync has been on for an hour, because what that computer uploaded may arrive late. Try again in {left, plural, one {# minute} other {# minutes}}.',
    ja: '外せるのは、同期を始めてから1時間たった後です。そのパソコンがアップロードしたものが遅れて届くことがあるためです。{left}分後にもう一度行ってください。',
    'zh-Hans': '开始同步一小时后才能移除，因为那台电脑上传的内容可能会延迟到达。请在 {left} 分钟后重试。',
    vi: 'Chỉ có thể gỡ bỏ sau khi bắt đầu đồng bộ được một giờ, vì những gì máy tính đó tải lên có thể đến muộn. Hãy thử lại sau {left} phút.'
  },
  '다른 컴퓨터': { en: 'Other computer', ja: '別のパソコン', 'zh-Hans': '其他电脑', vi: 'Máy tính khác' },
  '그 컴퓨터의 DotMemo가 더 새 버전입니다. 이 컴퓨터의 앱을 업데이트한 뒤에 빼세요.': {
    en: 'That computer has a newer version of DotMemo. Update the app on this computer before removing it.',
    ja: 'そのパソコンのDotMemoのほうが新しいバージョンです。このパソコンのアプリを更新してから外してください。',
    'zh-Hans': '那台电脑上的 DotMemo 版本更新。请先更新这台电脑上的应用，再移除它。',
    vi: 'Máy tính đó có phiên bản DotMemo mới hơn. Hãy cập nhật ứng dụng trên máy tính này rồi mới gỡ bỏ.'
  },
  '그 컴퓨터가 지금 올리고 있습니다. 끝난 뒤에 다시 하세요. 더는 쓰지 않으면 먼저 그 컴퓨터에서 맞추기를 끄세요.': {
    en: 'That computer is uploading now. Try again when it finishes. If you no longer use it, turn off sync on that computer first.',
    ja: 'そのパソコンは今アップロード中です。終わってからもう一度行ってください。もう使わない場合は、先にそのパソコンで同期をオフにしてください。',
    'zh-Hans': '那台电脑正在上传。请在完成后重试。如果不再使用，请先在那台电脑上关闭同步。',
    vi: 'Máy tính đó đang tải lên. Hãy thử lại khi tải xong. Nếu không còn dùng nữa, trước tiên hãy tắt đồng bộ trên máy tính đó.'
  },
  '받은 것은 모두 넘겨받았지만, 폴더에서 그 컴퓨터의 자리를 다 지우지 못했습니다. 동기화 프로그램이 쓰고 있을 수 있습니다. 잠시 뒤에 다시 빼세요.': {
    en: 'Everything received was taken over, but that computer’s part of the folder couldn’t be fully deleted. A sync program may be using it. Try removing the computer again in a moment.',
    ja: '受け取ったものはすべて引き継ぎましたが、フォルダーにあるそのパソコンの分を完全には削除できませんでした。同期プログラムが使用中の可能性があります。しばらくしてからもう一度外してください。',
    'zh-Hans': '收到的内容已全部接管，但无法完全删除文件夹中属于那台电脑的部分。同步程序可能正在使用它。请稍后重新移除。',
    vi: 'Đã tiếp quản mọi thứ nhận được, nhưng chưa xóa hết được phần của máy tính đó trong thư mục. Có thể chương trình đồng bộ đang dùng phần này. Hãy gỡ bỏ lại sau ít phút.'
  },
  '아직 맞추기를 끝내지 않은 다른 컴퓨터가 있습니다. 그 컴퓨터를 먼저 빼거나, 그 컴퓨터에서 맞추기를 끝내세요.': {
    en: 'Another computer hasn’t finished syncing yet. Remove that computer first, or let it finish syncing.',
    ja: 'まだ同期を終えていない別のパソコンがあります。先にそのパソコンを外すか、そのパソコンで同期を終えてください。',
    'zh-Hans': '还有其他电脑尚未完成同步。请先移除那台电脑，或在那台电脑上完成同步。',
    vi: 'Còn máy tính khác chưa đồng bộ xong. Hãy gỡ bỏ máy tính đó trước, hoặc đồng bộ xong trên máy tính đó.'
  },
  '그 파일을 쓰는 프로그램이 있으면 닫고, 잠시 뒤에 다시 하세요.': {
    en: 'If a program is using the file, close it and try again in a moment.',
    ja: 'そのファイルを使用しているプログラムがあれば閉じて、しばらくしてからもう一度行ってください。',
    'zh-Hans': '如果有程序正在使用该文件，请将其关闭，稍后重试。',
    vi: 'Nếu có chương trình đang dùng tệp đó, hãy đóng lại rồi thử lại sau ít phút.'
  },
  '다른 컴퓨터에서 지운 기록을 아직 이 컴퓨터에서 지우지 못해 빼지 않았습니다.': {
    en: 'Couldn’t remove it, because notes deleted on another computer haven’t been deleted on this computer yet.',
    ja: 'ほかのパソコンで削除したノートを、このパソコンでまだ削除できていないため、外しませんでした。',
    'zh-Hans': '在另一台电脑上删除的笔记尚未从这台电脑上删除，因此没有移除。',
    vi: 'Chưa gỡ bỏ, vì ghi chú đã xóa trên máy tính khác vẫn chưa được xóa trên máy tính này.'
  },
  '첨부 ‘{first}’ 외 {n}개를 아직 이 컴퓨터에 받지 못해 빼지 않았습니다.': {
    en: 'It wasn’t removed because “{first}” and {n, plural, one {# other attachment} other {# other attachments}} haven’t arrived on this computer yet.',
    ja: '添付ファイル「{first}」ほか{n}件がまだこのパソコンに届いていないため、外しませんでした。',
    'zh-Hans': '附件“{first}”及另外 {n} 个尚未传到这台电脑，因此没有移除。',
    vi: 'Chưa gỡ bỏ vì tệp đính kèm “{first}” và {n} tệp khác chưa đến máy tính này.'
  },
  '첨부 ‘{first}’를 아직 이 컴퓨터에 받지 못해 빼지 않았습니다.': {
    en: 'It wasn’t removed because the attachment “{first}” hasn’t arrived on this computer yet.',
    ja: '添付ファイル「{first}」がまだこのパソコンに届いていないため、外しませんでした。',
    'zh-Hans': '附件“{first}”尚未传到这台电脑，因此没有移除。',
    vi: 'Chưa gỡ bỏ vì tệp đính kèm “{first}” chưa đến máy tính này.'
  },
  '첨부 ‘{first}’ 외 {n}개를 아직 이 컴퓨터에서 지우지 못해 빼지 않았습니다.': {
    en: 'It wasn’t removed because “{first}” and {n, plural, one {# other attachment} other {# other attachments}} haven’t been deleted from this computer yet.',
    ja: '添付ファイル「{first}」ほか{n}件をまだこのパソコンから削除できていないため、外しませんでした。',
    'zh-Hans': '附件“{first}”及另外 {n} 个尚未从这台电脑删除，因此没有移除。',
    vi: 'Chưa gỡ bỏ vì tệp đính kèm “{first}” và {n} tệp khác chưa xóa được khỏi máy tính này.'
  },
  '첨부 ‘{first}’를 아직 이 컴퓨터에서 지우지 못해 빼지 않았습니다.': {
    en: 'It wasn’t removed because the attachment “{first}” hasn’t been deleted from this computer yet.',
    ja: '添付ファイル「{first}」をまだこのパソコンから削除できていないため、外しませんでした。',
    'zh-Hans': '附件“{first}”尚未从这台电脑删除，因此没有移除。',
    vi: 'Chưa gỡ bỏ vì tệp đính kèm “{first}” chưa xóa được khỏi máy tính này.'
  },
  '넘겨받은 첨부 가운데 아직 올리지 못한 것이 있어 빼지 않았습니다. {reason}': {
    en: 'It wasn’t removed because some of the attachments taken over haven’t been uploaded yet. {reason}',
    ja: '引き継いだ添付ファイルの中に、まだアップロードできていないものがあるため、外しませんでした。{reason}',
    'zh-Hans': '接管的附件中有尚未上传的内容，因此没有移除。{reason}',
    vi: 'Chưa gỡ bỏ vì trong các tệp đính kèm đã tiếp quản còn tệp chưa tải lên được. {reason}'
  },
  '열어 둔 파일을 닫고, 잠시 뒤에 다시 하세요.': {
    en: 'Close any open files and try again in a moment.',
    ja: '開いているファイルを閉じて、しばらくしてからもう一度行ってください。',
    'zh-Hans': '请关闭已打开的文件，稍后重试。',
    vi: 'Hãy đóng các tệp đang mở rồi thử lại sau ít phút.'
  },
  '이름을 모르는 첨부': { en: 'Unnamed attachment', ja: '名前の分からない添付ファイル', 'zh-Hans': '名称未知的附件', vi: 'Tệp đính kèm không rõ tên' }
} as const satisfies TextTable
