import type { TextTable } from '.'

export default {
  '앱을 종료하는 중입니다.': { en: 'The app is quitting.', ja: 'アプリを終了しています。', 'zh-Hans': '正在退出应用。', vi: 'Ứng dụng đang thoát.' },
  '데이터베이스가 손상되었습니다.': { en: 'The database is damaged.', ja: 'データベースが破損しています。', 'zh-Hans': '数据库已损坏。', vi: 'Cơ sở dữ liệu bị hỏng.' },
  '동영상 프로젝트 {missedVideos}개를 읽지 못해 백업에 넣지 못했습니다.': {
    en: '{missedVideos, plural, one {# video project was} other {# video projects were}} left out of the backup because of a read error.',
    ja: '動画プロジェクト{missedVideos}件は読み取れなかったため、バックアップに含まれていません。',
    'zh-Hans': '有 {missedVideos} 个视频项目无法读取，未包含在备份中。',
    vi: '{missedVideos} dự án video không đọc được nên không có trong bản sao lưu.'
  },
  '저장할 위치가 올바르지 않습니다.': { en: 'The location to save to isn’t valid.', ja: '保存する場所が正しくありません。', 'zh-Hans': '保存位置不正确。', vi: 'Vị trí lưu không hợp lệ.' },
  '폴더를 다시 고르세요.': { en: 'Choose the folder again.', ja: 'フォルダーを選び直してください。', 'zh-Hans': '请重新选择文件夹。', vi: 'Hãy chọn lại thư mục.' },
  '폴더가 연결되어 있지 않습니다.': { en: 'The folder isn’t connected.', ja: 'フォルダーがつながっていません。', 'zh-Hans': '文件夹未连接。', vi: 'Thư mục chưa được kết nối.' },
  '기록을 보관하는 폴더 안입니다. 다른 디스크의 폴더를 고르세요.': {
    en: 'This is inside the folder that holds your notes. Choose a folder on a different disk.',
    ja: 'ノートを保管しているフォルダーの中です。別のディスクのフォルダーを選んでください。',
    'zh-Hans': '此位置在存放笔记的文件夹中。请选择其他磁盘上的文件夹。',
    vi: 'Chỗ này nằm trong thư mục lưu ghi chú. Hãy chọn thư mục trên ổ đĩa khác.'
  },
  '자동 백업 폴더와 같은 곳입니다. 다른 디스크의 폴더를 고르세요.': {
    en: 'This is the same place as the automatic backup folder. Choose a folder on a different disk.',
    ja: '自動バックアップ用のフォルダーと同じ場所です。別のディスクのフォルダーを選んでください。',
    'zh-Hans': '此位置与自动备份文件夹相同。请选择其他磁盘上的文件夹。',
    vi: 'Chỗ này trùng với thư mục sao lưu tự động. Hãy chọn thư mục trên ổ đĩa khác.'
  },
  '목록에 있는 백업만 지울 수 있습니다.': { en: 'Only backups in the list can be deleted.', ja: '削除できるのは一覧にあるバックアップだけです。', 'zh-Hans': '只能删除列表中的备份。', vi: 'Chỉ xóa được bản sao lưu có trong danh sách.' },
  '지금 데이터를 보관하는 동안 기록이 계속 바뀌어 멈췄습니다. 데이터는 그대로입니다. 잠시 뒤 다시 시도하세요.': {
    en: 'Stopped because notes kept changing while your current data was being set aside. Your data hasn’t changed. Try again in a moment.',
    ja: '現在のデータを保管している間にノートが変わり続けたため、中止しました。データはそのままです。しばらくしてからもう一度お試しください。',
    'zh-Hans': '保存当前数据期间笔记不断变化，因此已停止。数据没有改变。请稍后重试。',
    vi: 'Đã dừng vì ghi chú liên tục thay đổi trong lúc cất giữ dữ liệu hiện tại. Dữ liệu vẫn giữ nguyên. Hãy thử lại sau ít phút.'
  },
  '첨부 {count}개는 파일이 없어 열 수 없습니다. 첨부가 든 백업이 있으면 ‘가져오기’에서 합치세요: {names}': {
    en: '{count, plural, one {# attachment} other {# attachments}} can’t be opened because of missing files. If you have a backup that includes attachments, merge it with “Import”. Affected notes: {names}',
    ja: '添付ファイル{count}件は、ファイルがないため開けません。添付ファイルを含むバックアップがあれば、「インポート」で統合してください。対象のノート: {names}',
    'zh-Hans': '有 {count} 个附件因缺少文件而无法打开。如果有包含附件的备份，请通过“导入”合并。涉及的笔记：{names}',
    vi: 'Không mở được {count} tệp đính kèm vì thiếu tệp. Nếu có bản sao lưu chứa tệp đính kèm, hãy gộp bằng “Nhập”. Ghi chú liên quan: {names}'
  },
  '동영상 프로젝트를 되살리지 못했습니다.': { en: 'Couldn’t restore the video projects.', ja: '動画プロジェクトを復元できませんでした。', 'zh-Hans': '无法恢复视频项目。', vi: 'Không khôi phục được các dự án video.' },
  '구버전 백업은 현재 데이터에 합치는 방식으로 복원했습니다. 현재 기록은 지우지 않았습니다.': {
    en: 'This backup is from an older version, so it was restored by merging it into your current data. None of your current notes were deleted.',
    ja: '旧バージョンのバックアップのため、現在のデータに統合する方法で復元しました。現在のノートは削除していません。',
    'zh-Hans': '这是旧版本的备份，因此以合并到当前数据的方式恢复。当前笔记没有被删除。',
    vi: 'Đây là bản sao lưu từ phiên bản cũ nên đã được khôi phục bằng cách gộp vào dữ liệu hiện tại. Ghi chú hiện tại không bị xóa.'
  },
  '데이터베이스만 들어 있는 백업이라 첨부 파일과 스니펫은 현재 것을 그대로 두었습니다.': {
    en: 'This backup contains only the database, so your current attachments and snippets were left as they are.',
    ja: 'データベースだけのバックアップのため、添付ファイルとスニペットは現在のものをそのまま残しました。',
    'zh-Hans': '此备份只包含数据库，因此附件和片段保持当前内容不变。',
    vi: 'Bản sao lưu này chỉ có cơ sở dữ liệu nên tệp đính kèm và đoạn mẫu hiện tại được giữ nguyên.'
  },
  '첨부 파일이 들어 있지 않은 백업이라 첨부는 현재 것을 그대로 두었습니다.': {
    en: 'This backup has no attachments, so your current ones were left as they are.',
    ja: '添付ファイルを含まないバックアップのため、添付ファイルは現在のものをそのまま残しました。',
    'zh-Hans': '此备份不包含附件，因此保留当前的附件。',
    vi: 'Bản sao lưu này không có tệp đính kèm nên các tệp hiện tại được giữ nguyên.'
  },
  '백업 당시의 잠금 비밀번호도 함께 복원했습니다. 다음에 앱을 열 때 그 비밀번호를 입력해야 합니다.': {
    en: 'The lock password from the time of the backup was restored too. You’ll need to enter it the next time you open the app.',
    ja: 'バックアップ時のロック用パスワードも一緒に復元しました。次にアプリを開くときに、そのパスワードを入力する必要があります。',
    'zh-Hans': '备份时的锁定密码也已一并恢复。下次打开应用时需要输入该密码。',
    vi: 'Mật khẩu khóa tại thời điểm sao lưu cũng đã được khôi phục. Lần sau mở ứng dụng, bạn cần nhập mật khẩu đó.'
  },
  '복원 완료': { en: 'Restore finished', ja: '復元完了', 'zh-Hans': '恢复完成', vi: 'Đã khôi phục xong' },
  '복원 전 데이터는 {basename}에 보관했습니다.': {
    en: 'The data from before the restore is kept in {basename}.',
    ja: '復元前のデータは{basename}に保管しました。',
    'zh-Hans': '恢复前的数据已保存在 {basename} 中。',
    vi: 'Dữ liệu trước khi khôi phục được cất giữ trong {basename}.'
  },
  '백업 파일을 찾을 수 없습니다.': { en: 'The backup file wasn’t found.', ja: 'バックアップファイルが見つかりません。', 'zh-Hans': '找不到备份文件。', vi: 'Không tìm thấy tệp sao lưu.' },
  '백업을 닫았습니다. 다시 열어 주세요.': { en: 'The backup was closed. Open it again.', ja: 'バックアップを閉じました。もう一度開いてください。', 'zh-Hans': '备份已关闭。请重新打开。', vi: 'Bản sao lưu đã đóng. Hãy mở lại.' },
  '가져올 위치가 올바르지 않습니다.': { en: 'The location to import from isn’t valid.', ja: 'インポート元の場所が正しくありません。', 'zh-Hans': '导入位置不正确。', vi: 'Vị trí cần nhập không hợp lệ.' },
  '지금 사용 중인 데이터입니다. 다른 폴더나 파일을 고르세요.': {
    en: 'This is the data you’re using now. Choose a different folder or file.',
    ja: '現在使用中のデータです。別のフォルダーかファイルを選んでください。',
    'zh-Hans': '这是当前正在使用的数据。请选择其他文件夹或文件。',
    vi: 'Đây là dữ liệu đang dùng. Hãy chọn thư mục hoặc tệp khác.'
  },
  'DotMemo 데이터를 찾지 못했습니다. snotion.db가 있는 폴더나 백업 ZIP을 고르세요.': {
    en: 'No DotMemo data was found. Choose a folder that has snotion.db in it, or a backup ZIP.',
    ja: 'DotMemoのデータが見つかりません。snotion.dbのあるフォルダーか、バックアップのZIPを選んでください。',
    'zh-Hans': '找不到 DotMemo 数据。请选择包含 snotion.db 的文件夹或备份 ZIP。',
    vi: 'Không tìm thấy dữ liệu DotMemo. Hãy chọn thư mục có snotion.db hoặc tệp ZIP sao lưu.'
  },
  '교체 전 데이터는 {basename}에 보관했습니다.': {
    en: 'The data from before the replacement is kept in {basename}.',
    ja: '置き換え前のデータは{basename}に保管しました。',
    'zh-Hans': '替换前的数据已保存在 {basename} 中。',
    vi: 'Dữ liệu trước khi thay thế được cất giữ trong {basename}.'
  },
  '디스크에 남은 공간이 없습니다.': { en: 'There’s no free space left on the disk.', ja: 'ディスクに空き容量がありません。', 'zh-Hans': '磁盘没有剩余空间。', vi: 'Ổ đĩa không còn dung lượng trống.' },
  '폴더에 쓸 수 없습니다. 권한을 확인하세요.': {
    en: 'Couldn’t write to the folder. Check its permissions.',
    ja: 'フォルダーに書き込めません。権限を確認してください。',
    'zh-Hans': '无法写入文件夹。请检查权限。',
    vi: 'Không ghi được vào thư mục. Hãy kiểm tra quyền.'
  },
  '폴더나 파일을 읽을 수 없습니다. 디스크가 연결되어 있는지 확인하세요.': {
    en: 'Couldn’t read the folder or file. Check that the disk is connected.',
    ja: 'フォルダーまたはファイルを読み取れません。ディスクがつながっているか確認してください。',
    'zh-Hans': '无法读取文件夹或文件。请检查磁盘是否已连接。',
    vi: 'Không đọc được thư mục hoặc tệp. Hãy kiểm tra xem ổ đĩa đã được kết nối chưa.'
  },
  '다른 프로그램이 데이터베이스를 쓰고 있습니다.': { en: 'Another program is using the database.', ja: '別のプログラムがデータベースを使用しています。', 'zh-Hans': '其他程序正在使用数据库。', vi: 'Chương trình khác đang dùng cơ sở dữ liệu.' },
  '데이터베이스 복사 중': { en: 'Copying the database', ja: 'データベースをコピー中', 'zh-Hans': '正在复制数据库', vi: 'Đang sao chép cơ sở dữ liệu' },
  '데이터베이스에서 손상이 발견되어 백업을 만들지 않았습니다. 이전 백업은 그대로 있습니다. ({detail})': {
    en: 'No backup was made because the database is damaged. Earlier backups are still there. ({detail})',
    ja: 'データベースに破損が見つかったため、バックアップを作成しませんでした。以前のバックアップはそのまま残っています。({detail})',
    'zh-Hans': '发现数据库已损坏，因此没有创建备份。以前的备份仍然保留。（{detail}）',
    vi: 'Phát hiện cơ sở dữ liệu bị hỏng nên không tạo bản sao lưu. Các bản sao lưu trước vẫn còn nguyên. ({detail})'
  },
  '백업 파일 쓰는 중': { en: 'Writing the backup file', ja: 'バックアップファイルを書き込み中', 'zh-Hans': '正在写入备份文件', vi: 'Đang ghi tệp sao lưu' },
  '백업 파일 검사 중': { en: 'Checking the backup file', ja: 'バックアップファイルを確認中', 'zh-Hans': '正在检查备份文件', vi: 'Đang kiểm tra tệp sao lưu' },
  '백업 완료 ({formatSize})': { en: 'Backup finished ({formatSize})', ja: 'バックアップ完了 ({formatSize})', 'zh-Hans': '备份完成 ({formatSize})', vi: 'Đã sao lưu xong ({formatSize})' },
  'DotMemo 백업 파일이 아닙니다.': { en: 'This isn’t a DotMemo backup file.', ja: 'DotMemoのバックアップファイルではありません。', 'zh-Hans': '这不是 DotMemo 备份文件。', vi: 'Đây không phải tệp sao lưu của DotMemo.' },
  '백업 목록을 읽을 수 없습니다. 파일이 손상되었습니다.': {
    en: 'Couldn’t read the list of files in the backup. The file is damaged.',
    ja: 'バックアップの内容一覧を読み取れません。ファイルが破損しています。',
    'zh-Hans': '无法读取备份的内容列表。文件已损坏。',
    vi: 'Không đọc được danh sách nội dung của bản sao lưu. Tệp bị hỏng.'
  },
  '백업 목록의 형식이 올바르지 않습니다.': {
    en: 'The list of files in the backup isn’t in the right format.',
    ja: 'バックアップの内容一覧の形式が正しくありません。',
    'zh-Hans': '备份的内容列表格式不正确。',
    vi: 'Danh sách nội dung của bản sao lưu không đúng định dạng.'
  },
  '더 새로운 버전의 DotMemo에서 만든 백업입니다. 앱을 업데이트한 뒤 다시 시도하세요.': {
    en: 'This backup was made by a newer version of DotMemo. Update the app and try again.',
    ja: 'より新しいバージョンのDotMemoで作成されたバックアップです。アプリを更新してからもう一度お試しください。',
    'zh-Hans': '此备份由更新版本的 DotMemo 创建。请更新应用后重试。',
    vi: 'Bản sao lưu này được tạo bằng phiên bản DotMemo mới hơn. Hãy cập nhật ứng dụng rồi thử lại.'
  },
  '백업 파일에 데이터베이스가 없습니다.': { en: 'The backup file has no database.', ja: 'バックアップファイルにデータベースがありません。', 'zh-Hans': '备份文件中没有数据库。', vi: 'Tệp sao lưu không có cơ sở dữ liệu.' },
  '백업 파일에 이름이 같은 항목이 있어 열지 않았습니다.': {
    en: 'The backup file has items with the same name, so it wasn’t opened.',
    ja: 'バックアップファイルに同じ名前の項目があるため、開きませんでした。',
    'zh-Hans': '备份文件中有同名条目，因此没有打开。',
    vi: 'Tệp sao lưu có các mục trùng tên nên không được mở.'
  },
  '백업이 손상되었습니다. 빠진 파일: {path}': {
    en: 'The backup is damaged. Missing file: {path}',
    ja: 'バックアップが破損しています。足りないファイル: {path}',
    'zh-Hans': '备份已损坏。缺少的文件：{path}',
    vi: 'Bản sao lưu bị hỏng. Tệp bị thiếu: {path}'
  },
  '백업이 손상되었습니다. 내용이 다른 파일: {path}': {
    en: 'The backup is damaged. This file’s contents don’t match: {path}',
    ja: 'バックアップが破損しています。内容が異なるファイル: {path}',
    'zh-Hans': '备份已损坏。内容不一致的文件：{path}',
    vi: 'Bản sao lưu bị hỏng. Tệp có nội dung không khớp: {path}'
  },
  '백업 파일 검사 완료': { en: 'Backup file checked', ja: 'バックアップファイルの確認完了', 'zh-Hans': '备份文件检查完成', vi: 'Đã kiểm tra xong tệp sao lưu' },
  '데이터베이스 파일을 열 수 없습니다. 손상되었거나 DotMemo 데이터가 아닙니다.': {
    en: 'Couldn’t open the database file. It’s damaged or isn’t DotMemo data.',
    ja: 'データベースファイルを開けません。破損しているか、DotMemoのデータではありません。',
    'zh-Hans': '无法打开数据库文件。文件已损坏，或不是 DotMemo 数据。',
    vi: 'Không mở được tệp cơ sở dữ liệu. Tệp bị hỏng hoặc không phải dữ liệu DotMemo.'
  },
  'DotMemo 데이터베이스가 아닙니다.': { en: 'This isn’t a DotMemo database.', ja: 'DotMemoのデータベースではありません。', 'zh-Hans': '这不是 DotMemo 数据库。', vi: 'Đây không phải cơ sở dữ liệu của DotMemo.' },
  '더 새로운 버전의 DotMemo에서 만든 데이터입니다. 앱을 업데이트한 뒤 다시 시도하세요.': {
    en: 'This data was made by a newer version of DotMemo. Update the app and try again.',
    ja: 'より新しいバージョンのDotMemoで作成されたデータです。アプリを更新してからもう一度お試しください。',
    'zh-Hans': '此数据由更新版本的 DotMemo 创建。请更新应用后重试。',
    vi: 'Dữ liệu này được tạo bằng phiên bản DotMemo mới hơn. Hãy cập nhật ứng dụng rồi thử lại.'
  },
  '데이터베이스가 손상되어 있습니다. ({data})': { en: 'The database is damaged. ({data})', ja: 'データベースが破損しています。({data})', 'zh-Hans': '数据库已损坏。（{data}）', vi: 'Cơ sở dữ liệu bị hỏng. ({data})' },
  '디스크 공간이 부족합니다. {formatSize} 이상이 필요하지만 {formatSize2}만 남아 있습니다.': {
    en: 'There isn’t enough disk space. At least {formatSize} is needed, but only {formatSize2} is left.',
    ja: 'ディスクの容量が足りません。{formatSize}以上必要ですが、残りは{formatSize2}です。',
    'zh-Hans': '磁盘空间不足。至少需要 {formatSize}，但只剩 {formatSize2}。',
    vi: 'Ổ đĩa không đủ dung lượng. Cần ít nhất {formatSize} nhưng chỉ còn {formatSize2}.'
  },
  'ZIP 안에 id가 같은 기록이 {dup}건 있어 첫 번째 것만 가져왔습니다.': {
    en: 'The ZIP has {dup, plural, one {# note} other {# notes}} with a repeated ID, so only the first one with each ID was imported.',
    ja: 'ZIPにIDが同じノートが{dup}件あるため、最初のものだけをインポートしました。',
    'zh-Hans': 'ZIP 中有 {dup} 条 ID 重复的笔记，因此只导入了第一条。',
    vi: 'Trong ZIP có {dup} ghi chú trùng ID nên chỉ nhập ghi chú đầu tiên.'
  },
  '구버전 ZIP 백업에는 상태·우선순위·고정·즐겨찾기·버전 기록·알림이 들어 있지 않습니다. 원래 데이터 폴더가 있으면 그 폴더를 가져오는 편이 완전합니다.': {
    en: 'ZIP backups from older versions don’t include statuses, priorities, pins, favorites, version history or reminders. If you still have the original data folder, import that instead to get everything.',
    ja: '旧バージョンのZIPバックアップには、状態、優先度、ピン留め、お気に入り、版の履歴、リマインダーが含まれていません。元のデータフォルダーがあれば、そのフォルダーをインポートするほうが確実です。',
    'zh-Hans': '旧版本的 ZIP 备份不包含状态、优先级、置顶、收藏、版本历史和提醒。如果还有原来的数据文件夹，导入该文件夹会更完整。',
    vi: 'Bản sao lưu ZIP từ phiên bản cũ không có trạng thái, mức ưu tiên, ghim, yêu thích, lịch sử phiên bản và lời nhắc. Nếu còn thư mục dữ liệu gốc, hãy nhập thư mục đó để có đầy đủ hơn.'
  },
  '데이터베이스 무결성 검사': { en: 'Database integrity check', ja: 'データベースの整合性の確認', 'zh-Hans': '数据库完整性检查', vi: 'Kiểm tra tính toàn vẹn của cơ sở dữ liệu' },
  '손상이 발견되었습니다. 최근 백업에서 복원하는 것을 권합니다. ({data})': {
    en: 'Damage was found. Restoring from a recent backup is recommended. ({data})',
    ja: '破損が見つかりました。最近のバックアップから復元することをおすすめします。({data})',
    'zh-Hans': '发现损坏。建议从最近的备份恢复。（{data}）',
    vi: 'Phát hiện hư hỏng. Nên khôi phục từ bản sao lưu gần đây. ({data})'
  },
  '이상이 없습니다.': { en: 'No problems found.', ja: '問題ありません。', 'zh-Hans': '没有问题。', vi: 'Không có vấn đề gì.' },
  '연결 정보 검사': { en: 'Linked data check', ja: '関連付けの確認', 'zh-Hans': '关联信息检查', vi: 'Kiểm tra thông tin liên kết' },
  '대상이 없는 연결이 {n}건 있습니다. 기록 내용에는 영향이 없습니다.': {
    en: '{n, plural, one {# link points} other {# links point}} to something that no longer exists. The contents of your notes aren’t affected.',
    ja: '対象のない関連付けが{n}件あります。ノートの内容に影響はありません。',
    'zh-Hans': '有 {n} 个关联找不到对象。笔记内容不受影响。',
    vi: 'Có {n} liên kết không còn đối tượng. Nội dung ghi chú không bị ảnh hưởng.'
  },
  '첨부 파일 확인': { en: 'Attachment check', ja: '添付ファイルの確認', 'zh-Hans': '附件检查', vi: 'Kiểm tra tệp đính kèm' },
  '저장 공간 최적화': { en: 'Storage optimization', ja: '保存容量の最適化', 'zh-Hans': '存储空间优化', vi: 'Tối ưu dung lượng lưu trữ' },
  '데이터 손상이 있어 건너뛰었습니다.': { en: 'Skipped because the data is damaged.', ja: 'データが破損しているため、スキップしました。', 'zh-Hans': '数据已损坏，因此已跳过。', vi: 'Đã bỏ qua vì dữ liệu bị hỏng.' },
  '검색 색인 다시 만들기': { en: 'Search index rebuild', ja: '検索用の索引の再作成', 'zh-Hans': '重建搜索索引', vi: 'Tạo lại chỉ mục tìm kiếm' },
  '기록 {n}건을 다시 색인했습니다.': { en: 'Indexed {n, plural, one {# note} other {# notes}} again.', ja: 'ノート{n}件の索引を作り直しました。', 'zh-Hans': '已重新索引 {n} 条笔记。', vi: 'Đã lập lại chỉ mục cho {n} ghi chú.' },
  '파일 {n}개, 목록 {n2}건.': {
    en: '{n, plural, one {# file} other {# files}}, {n2, plural, one {# entry} other {# entries}} in the list.',
    ja: 'ファイル{n}件、一覧{n2}件。',
    'zh-Hans': '文件 {n} 个，列表 {n2} 条。',
    vi: '{n} tệp, {n2} mục trong danh sách.'
  },
  '파일을 찾을 수 없는 첨부가 {missing}건 있습니다.': {
    en: 'Files are missing for {missing, plural, one {# attachment} other {# attachments}}.',
    ja: '添付ファイル{missing}件は、ファイルが見つかりません。',
    'zh-Hans': '有 {missing} 个附件找不到文件。',
    vi: 'Không tìm thấy tệp của {missing} mục đính kèm.'
  },
  '기록이 없는 첨부 폴더가 {n}개({formatSize}) 있습니다. 자동으로 지우지 않았습니다.': {
    en: '{n, plural, one {# attachment folder has} other {# attachment folders have}} no note ({formatSize}). Nothing was deleted automatically.',
    ja: 'ノートのない添付ファイル用フォルダーが{n}個 ({formatSize}) あります。自動では削除していません。',
    'zh-Hans': '有 {n} 个附件文件夹（{formatSize}）没有对应的笔记。没有自动删除。',
    vi: 'Có {n} thư mục tệp đính kèm ({formatSize}) không thuộc ghi chú nào. Các thư mục này không bị xóa tự động.'
  },
  '첨부 파일 복사 중': { en: 'Copying attachments', ja: '添付ファイルをコピー中', 'zh-Hans': '正在复制附件', vi: 'Đang sao chép tệp đính kèm' },
  '기록 추가 중': { en: 'Adding notes', ja: 'ノートを追加中', 'zh-Hans': '正在添加笔记', vi: 'Đang thêm ghi chú' },
  '원본에 잠금 비밀번호가 설정되어 있지만 가져오지 않았습니다. 필요하면 설정에서 새로 지정하세요.': {
    en: 'The source has a lock password, but it wasn’t imported. Set a new one in Settings if you need it.',
    ja: '元データにはロックのパスワードが設定されていますが、インポートしていません。必要なら設定で新しく決めてください。',
    'zh-Hans': '来源设有锁定密码，但未导入。如有需要，请在设置中重新设定。',
    vi: 'Nguồn có đặt mật khẩu khóa nhưng không được nhập. Nếu cần, hãy đặt mới trong Cài đặt.'
  },
  '이미 있는 기록 {n}건은 내용이 달라 현재 내용을 지켰습니다. 가져온 내용은 각 기록의 버전 기록에 추가했습니다: {names}': {
    en: '{n, plural, one {# existing note} other {# existing notes}} had different text, so the current text was kept. The imported text was added to each note’s version history: {names}',
    ja: '既存のノート{n}件は内容が異なるため、現在の内容を残しました。インポートした内容は各ノートの版の履歴に追加しました: {names}',
    'zh-Hans': '{n} 条已有笔记的内容不同，保留了当前内容。导入的内容已添加到各笔记的版本历史中：{names}',
    vi: '{n} ghi chú đã có khác nội dung nên giữ nội dung hiện tại. Nội dung nhập vào được thêm vào lịch sử phiên bản của từng ghi chú: {names}'
  },
  '이미 있는 기록 {n}건은 제목이 달라 현재 제목을 지켰습니다: {names}': {
    en: '{n, plural, one {# existing note} other {# existing notes}} had a different title, so the current title was kept: {names}',
    ja: '既存のノート{n}件はタイトルが異なるため、現在のタイトルを残しました: {names}',
    'zh-Hans': '{n} 条已有笔记的标题不同，保留了当前标题：{names}',
    vi: '{n} ghi chú đã có khác tiêu đề nên giữ tiêu đề hiện tại: {names}'
  },
  '\'{now}\' (원본: \'{was}\')': { en: '“{now}” (source: “{was}”)', ja: '「{now}」(元: 「{was}」)', 'zh-Hans': '“{now}”（来源：“{was}”）', vi: '“{now}” (nguồn: “{was}”)' },
  '이미 있는 기록 {n}건은 날짜·상태·고정 같은 속성이 달라 현재 값을 지켰습니다: {names}': {
    en: '{n, plural, one {# existing note} other {# existing notes}} had different properties such as date, status or pin, so the current values were kept: {names}',
    ja: '既存のノート{n}件は日付、状態、ピン留めなどのプロパティが異なるため、現在の値を残しました: {names}',
    'zh-Hans': '{n} 条已有笔记的日期、状态、置顶等属性不同，保留了当前值：{names}',
    vi: '{n} ghi chú đã có khác thuộc tính như ngày, trạng thái hay ghim nên giữ giá trị hiện tại: {names}'
  },
  '원본에 있는 기록 {n}건은 현재 휴지통에 있어 그대로 두었습니다: {names}': {
    en: '{n, plural, one {# note from the source is in the Trash here, so it was} other {# notes from the source are in the Trash here, so they were}} left there: {names}',
    ja: '元データのノート{n}件は現在ゴミ箱にあるため、そのままにしました: {names}',
    'zh-Hans': '来源中的 {n} 条笔记当前在回收站中，已保持不变：{names}',
    vi: '{n} ghi chú trong nguồn hiện nằm trong Thùng rác nên được giữ nguyên: {names}'
  },
  '어느 기록에도 속하지 않는 첨부 파일 {n}개는 가져오지 않았습니다.': {
    en: '{n, plural, one {# attachment that didn’t belong to any note wasn’t} other {# attachments that didn’t belong to any note weren’t}} imported.',
    ja: 'どのノートにも属さない添付ファイル{n}件はインポートしませんでした。',
    'zh-Hans': '{n} 个不属于任何笔记的附件未导入。',
    vi: '{n} tệp đính kèm không thuộc ghi chú nào nên không được nhập.'
  },
  '첨부 파일이 덜 복사되었습니다: {name}': {
    en: 'This attachment wasn’t fully copied: {name}',
    ja: '添付ファイルが最後までコピーされていません: {name}',
    'zh-Hans': '附件没有复制完整：{name}',
    vi: 'Tệp đính kèm chưa được sao chép hết: {name}'
  },
  '이름이 같지만 내용이 다른 첨부 파일 {n}개는 이름 뒤에 번호를 붙여 추가했습니다.': {
    en: '{n, plural, one {# attachment with the same name but different contents was} other {# attachments with the same name but different contents were}} added with a number after the name.',
    ja: '名前が同じで内容の異なる添付ファイル{n}件は、名前の後に番号を付けて追加しました。',
    'zh-Hans': '{n} 个同名但内容不同的附件已在名称后加编号添加。',
    vi: '{n} tệp đính kèm trùng tên nhưng khác nội dung đã được thêm kèm số sau tên.'
  },
  '첨부 {n}개는 원본에서 파일을 찾을 수 없어 목록만 가져왔습니다.': {
    en: 'The files of {n, plural, one {# attachment} other {# attachments}} weren’t found in the source, so only their entries were imported.',
    ja: '添付ファイル{n}件は元データにファイルが見つからなかったため、一覧だけをインポートしました。',
    'zh-Hans': '{n} 个附件在来源中找不到文件，只导入了条目。',
    vi: 'Không tìm thấy tệp của {n} tệp đính kèm trong nguồn nên chỉ nhập danh sách.'
  },
  '{name} (가져옴)': { en: '{name} (imported)', ja: '{name} (インポート)', 'zh-Hans': '{name}（导入）', vi: '{name} (đã nhập)' },
  '이 컴퓨터에 없는 경로라 가져오지 않은 설정이 있습니다: {names}': {
    en: 'Some settings weren’t imported because their paths don’t exist on this computer: {names}',
    ja: 'このパソコンにないパスのため、インポートしなかった設定があります: {names}',
    'zh-Hans': '有些设置的路径在此电脑上不存在，因此未导入：{names}',
    vi: 'Một số cài đặt không được nhập vì đường dẫn không có trên máy tính này: {names}'
  },
  '단축어가 같은 스니펫 {n}개는 현재 내용을 지켰습니다: {names}': {
    en: 'The current text was kept for {n, plural, one {# snippet} other {# snippets}} with the same shortcut word: {names}',
    ja: '短縮語が同じスニペット{n}件は現在の内容を残しました: {names}',
    'zh-Hans': '{n} 个缩写相同的片段保留了当前内容：{names}',
    vi: '{n} đoạn mẫu trùng từ viết tắt được giữ nội dung hiện tại: {names}'
  },
  '스니펫 파일을 읽거나 쓸 수 없어 가져오지 않았습니다. 현재 스니펫은 그대로입니다.': {
    en: 'Snippets weren’t imported because the snippet file couldn’t be read or written. Your current snippets are unchanged.',
    ja: 'スニペットのファイルを読み書きできないため、インポートしませんでした。現在のスニペットはそのままです。',
    'zh-Hans': '无法读取或写入片段文件，因此未导入。当前片段保持不变。',
    vi: 'Đoạn mẫu không được nhập vì không đọc hoặc ghi được tệp đoạn mẫu. Các đoạn mẫu hiện tại vẫn giữ nguyên.'
  },
  '파일이 덜 복사되었습니다: {basename}': {
    en: 'This file wasn’t fully copied: {basename}',
    ja: 'ファイルが最後までコピーされていません: {basename}',
    'zh-Hans': '文件没有复制完整：{basename}',
    vi: 'Tệp chưa được sao chép hết: {basename}'
  },
  '데이터베이스가 손상된 상태를 그대로 보관한 백업이라 열 수 없습니다.': {
    en: 'This backup keeps the database as it was when it was damaged, so it can’t be opened.',
    ja: '破損したデータベースをそのまま保管したバックアップのため、開けません。',
    'zh-Hans': '此备份保存的是已损坏的数据库，因此无法打开。',
    vi: 'Bản sao lưu này giữ nguyên cơ sở dữ liệu lúc bị hỏng nên không mở được.'
  },
  '날짜 형식이 올바르지 않습니다: {date}': { en: 'The date isn’t valid: {date}', ja: '日付の形式が正しくありません: {date}', 'zh-Hans': '日期格式不正确：{date}', vi: 'Ngày không đúng định dạng: {date}' },
  '되살릴 기록이 없습니다. 지금 있는 기록과 같습니다.': {
    en: 'There’s nothing to restore. The notes are the same as the ones you have now.',
    ja: '復元するノートがありません。今あるノートと同じです。',
    'zh-Hans': '没有需要恢复的笔记。与当前的笔记相同。',
    vi: 'Không có ghi chú nào để khôi phục. Các ghi chú giống với hiện tại.'
  },
  '되살리기 완료': { en: 'Restore finished', ja: '復元完了', 'zh-Hans': '恢复完成', vi: 'Đã khôi phục xong' },
  '백업 {date}': { en: 'backup {date}', ja: 'バックアップ {date}', 'zh-Hans': '备份 {date}', vi: 'bản sao lưu {date}' },
  '데이터베이스가 손상된 상태를 그대로 보관한 백업이라 복원할 수 없습니다.': {
    en: 'This backup keeps the database as it was when it was damaged, so it can’t be restored.',
    ja: '破損したデータベースをそのまま保管したバックアップのため、復元できません。',
    'zh-Hans': '此备份保存的是已损坏的数据库，因此无法恢复。',
    vi: 'Bản sao lưu này giữ nguyên cơ sở dữ liệu lúc bị hỏng nên không khôi phục được.'
  },
  '손상된 상태를 보관한 백업입니다.': { en: 'This backup keeps data that was already damaged.', ja: '破損した状態を保管したバックアップです。', 'zh-Hans': '此备份保存的是已损坏的数据。', vi: 'Bản sao lưu này giữ dữ liệu ở trạng thái bị hỏng.' },
  '원본에 첨부 폴더가 없어 현재 첨부 파일을 그대로 두었습니다.': {
    en: 'The source has no attachments folder, so your current attachments were left as they are.',
    ja: '元のデータに添付ファイル用フォルダーがないため、現在の添付ファイルをそのまま残しました。',
    'zh-Hans': '源数据中没有附件文件夹，因此保留当前的附件。',
    vi: 'Dữ liệu nguồn không có thư mục tệp đính kèm nên các tệp đính kèm hiện tại được giữ nguyên.'
  },
  '원본의 잠금 비밀번호도 함께 적용했습니다. 다음에 앱을 열 때 그 비밀번호를 입력해야 합니다.': {
    en: 'The lock password from the source was applied too. You’ll need to enter it the next time you open the app.',
    ja: '元のデータのロック用パスワードも一緒に適用しました。次にアプリを開くときに、そのパスワードを入力する必要があります。',
    'zh-Hans': '源数据的锁定密码也已一并应用。下次打开应用时需要输入该密码。',
    vi: 'Mật khẩu khóa của dữ liệu nguồn cũng đã được áp dụng. Lần sau mở ứng dụng, bạn cần nhập mật khẩu đó.'
  },
  '백업 파일이 손상되었습니다. 끝까지 복사되지 않았거나 내용이 바뀌었습니다.': {
    en: 'The backup file is damaged. It wasn’t fully copied, or its contents have changed.',
    ja: 'バックアップファイルが破損しています。コピーが途中で終わったか、内容が変わっています。',
    'zh-Hans': '备份文件已损坏。可能没有复制完整，或内容已被更改。',
    vi: 'Tệp sao lưu bị hỏng. Tệp chưa được sao chép hết hoặc nội dung đã bị thay đổi.'
  },
  '백업 암호는 {MIN_BACKUP_PAS}자 이상으로 정하세요.': {
    en: 'Set a backup password of at least {MIN_BACKUP_PAS, plural, one {# character} other {# characters}}.',
    ja: 'バックアップのパスワードは{MIN_BACKUP_PAS}文字以上にしてください。',
    'zh-Hans': '备份密码至少需要 {MIN_BACKUP_PAS} 个字符。',
    vi: 'Hãy đặt mật khẩu sao lưu có ít nhất {MIN_BACKUP_PAS} ký tự.'
  },
  '원본 데이터가 계속 바뀌고 있습니다. S-Notion(예전 이름)을 완전히 종료한 뒤 다시 시도하세요.': {
    en: 'The source data keeps changing. Quit S-Notion (the old name) completely, then try again.',
    ja: '元のデータが変わり続けています。S-Notion（以前の名前）を完全に終了してから、もう一度お試しください。',
    'zh-Hans': '源数据仍在不断变化。请完全退出 S-Notion（旧名称）后重试。',
    vi: 'Dữ liệu nguồn vẫn đang thay đổi. Hãy thoát hẳn S-Notion (tên cũ) rồi thử lại.'
  },
  '원본 데이터베이스 복사 중': { en: 'Copying the source database', ja: '元のデータベースをコピー中', 'zh-Hans': '正在复制源数据库', vi: 'Đang sao chép cơ sở dữ liệu nguồn' },
  '이 폴더에는 데이터 위치가 다른 곳({configured})으로 지정되어 있습니다. 그곳의 데이터가 더 최신일 수 있으니 확인하세요.': {
    en: 'This folder is set to keep its data somewhere else ({configured}). The data there may be newer, so check it.',
    ja: 'このフォルダーでは、データの場所が別のところ ({configured}) に指定されています。そちらのデータのほうが新しいことがあるので、確認してください。',
    'zh-Hans': '此文件夹的数据位置指定在其他地方（{configured}）。那里的数据可能更新，请确认。',
    vi: 'Thư mục này được đặt để lưu dữ liệu ở nơi khác ({configured}). Dữ liệu ở đó có thể mới hơn, hãy kiểm tra.'
  },
  '이 백업에는 첨부 파일이 들어 있지 않습니다.': { en: 'This backup has no attachments.', ja: 'このバックアップには添付ファイルが含まれていません。', 'zh-Hans': '此备份不包含附件。', vi: 'Bản sao lưu này không có tệp đính kèm.' },
  'ZIP 푸는 중': { en: 'Extracting the ZIP', ja: 'ZIPを展開中', 'zh-Hans': '正在解压 ZIP', vi: 'Đang giải nén ZIP' },
  '기록 읽는 중 {i}/{n}': { en: 'Reading notes {i}/{n}', ja: 'ノートを読み込み中 {i}/{n}', 'zh-Hans': '正在读取笔记 {i}/{n}', vi: 'Đang đọc ghi chú {i}/{n}' },
  '첨부 푸는 중': { en: 'Extracting attachments', ja: '添付ファイルを展開中', 'zh-Hans': '正在解压附件', vi: 'Đang giải nén tệp đính kèm' },
  '본문 색인 중': { en: 'Indexing the notes', ja: '本文の索引を作成中', 'zh-Hans': '正在为正文建立索引', vi: 'Đang lập chỉ mục nội dung' },
  '데이터베이스를 읽을 수 없습니다. 파일이 손상되었을 수 있습니다.': {
    en: 'Couldn’t read the database. The file may be damaged.',
    ja: 'データベースを読み取れません。ファイルが破損している可能性があります。',
    'zh-Hans': '无法读取数据库。文件可能已损坏。',
    vi: 'Không đọc được cơ sở dữ liệu. Tệp có thể bị hỏng.'
  },
  '분할 백업의 조각 파일(.part001 …)을 찾을 수 없습니다.': {
    en: 'The part files of the split backup (.part001 …) weren’t found.',
    ja: '分割バックアップの分割ファイル (.part001 …) が見つかりません。',
    'zh-Hans': '找不到分卷备份的分卷文件（.part001 …）。',
    vi: 'Không tìm thấy các tệp phần của bản sao lưu chia nhỏ (.part001 …).'
  },
  '분할 백업의 {missing}번째 조각이 없습니다. 모든 조각을 같은 폴더에 두고 다시 시도하세요.': {
    en: 'Part {missing} of the split backup is missing. Put all the parts in the same folder and try again.',
    ja: '分割バックアップの{missing}番目のファイルがありません。すべての分割ファイルを同じフォルダーに置いて、もう一度お試しください。',
    'zh-Hans': '缺少分卷备份的第 {missing} 个分卷。请将所有分卷放在同一文件夹中，然后重试。',
    vi: 'Thiếu phần thứ {missing} của bản sao lưu chia nhỏ. Hãy đặt tất cả các phần vào cùng một thư mục rồi thử lại.'
  },
  '분할 백업의 크기가 목록과 다릅니다. 조각 파일이 덜 복사되었는지 확인하세요.': {
    en: 'The size of the split backup doesn’t match its list. Check that every part was fully copied.',
    ja: '分割バックアップのサイズが一覧と異なります。分割ファイルが最後までコピーされているか確認してください。',
    'zh-Hans': '分卷备份的大小与列表不一致。请检查各分卷是否复制完整。',
    vi: 'Kích thước bản sao lưu chia nhỏ không khớp với danh sách. Hãy kiểm tra xem các phần đã được sao chép hết chưa.'
  },
  '조각 합치는 중 {n}/{n2}': { en: 'Joining parts {n}/{n2}', ja: '分割ファイルを結合中 {n}/{n2}', 'zh-Hans': '正在合并分卷 {n}/{n2}', vi: 'Đang ghép các phần {n}/{n2}' },
  '이전 복원 작업이 끝나지 않았습니다. 앱을 다시 시작한 뒤 시도하세요.': {
    en: 'The previous restore didn’t finish. Restart the app and try again.',
    ja: '前回の復元が終わっていません。アプリを再起動してからお試しください。',
    'zh-Hans': '上一次恢复尚未完成。请重新启动应用后重试。',
    vi: 'Lần khôi phục trước chưa hoàn tất. Hãy khởi động lại ứng dụng rồi thử lại.'
  },
  '데이터를 교체하지 못해 원래 상태로 되돌렸습니다. {why}': {
    en: 'Couldn’t replace the data, so everything was put back as it was. {why}',
    ja: 'データを置き換えられなかったため、元の状態に戻しました。{why}',
    'zh-Hans': '无法替换数据，已恢复到原来的状态。{why}',
    vi: 'Không thay được dữ liệu nên đã đưa về trạng thái ban đầu. {why}'
  },
  '가져옴': { en: 'imported', ja: 'インポート', 'zh-Hans': '导入', vi: 'đã nhập' },
  '\'{name}\'': { en: '“{name}”', ja: '「{name}」', 'zh-Hans': '“{name}”', vi: '“{name}”' },
  '동영상 프로젝트 {added}개를 더했습니다.': {
    en: 'Added {added, plural, one {# video project} other {# video projects}}.',
    ja: '動画プロジェクト{added}件を追加しました。',
    'zh-Hans': '已添加 {added} 个视频项目。',
    vi: 'Đã thêm {added} dự án video.'
  },
  '동영상 프로젝트 {n}개는 지금 있는 것과 내용이 달라, 이름 뒤에 \'{mark}\'을 붙여 따로 더했습니다: {names}': {
    en: '{n, plural, one {# video project differs from the one you have now, so it was} other {# video projects differ from the ones you have now, so they were}} added separately with “{mark}” after the name: {names}',
    ja: '動画プロジェクト{n}件は今あるものと内容が異なるため、名前の後ろに「{mark}」を付けて別に追加しました: {names}',
    'zh-Hans': '有 {n} 个视频项目与现有的内容不同，已在名称后加上“{mark}”并另行添加：{names}',
    vi: '{n} dự án video có nội dung khác với bản hiện có nên đã được thêm riêng, với “{mark}” sau tên: {names}'
  },
  '원본 영상은 함께 오지 않습니다. 원본을 찾지 못하면 \'동영상 편집\'에서 그 프로젝트를 열고 \'다시 잇기\'를 누르세요.': {
    en: 'Source videos aren’t included. If a source can’t be found, open the project in “Video editor” and choose “Relink”.',
    ja: '元の動画は含まれません。元のファイルが見つからない場合は、「動画編集」でそのプロジェクトを開き、「再リンク」を押してください。',
    'zh-Hans': '不包含源视频。如果找不到源文件，请在“视频编辑”中打开该项目，然后点按“重新链接”。',
    vi: 'Video gốc không được đưa sang cùng. Nếu không tìm thấy tệp gốc, hãy mở dự án đó trong “Dựng video” rồi nhấn “Liên kết lại”.'
  },
  '동영상 프로젝트 {failed}개는 읽거나 쓰지 못해 더하지 못했습니다.': {
    en: '{failed, plural, one {# video project wasn’t} other {# video projects weren’t}} added because of a read or write error.',
    ja: '動画プロジェクト{failed}件は、読み取りまたは書き込みができなかったため追加できませんでした。',
    'zh-Hans': '有 {failed} 个视频项目因无法读取或写入而未能添加。',
    vi: '{failed} dự án video không thêm được vì không đọc hoặc ghi được.'
  },
  'ZIP 파일이 손상되었거나 ZIP 형식이 아닙니다.': {
    en: 'The ZIP file is damaged or isn’t in ZIP format.',
    ja: 'ZIPファイルが破損しているか、ZIP形式ではありません。',
    'zh-Hans': 'ZIP 文件已损坏，或不是 ZIP 格式。',
    vi: 'Tệp ZIP bị hỏng hoặc không đúng định dạng ZIP.'
  },
  'ZIP 안의 파일이 비정상적으로 많아 열지 않았습니다.': {
    en: 'The ZIP has an unusually large number of files, so it wasn’t opened.',
    ja: 'ZIP内のファイルが異常に多いため、開きませんでした。',
    'zh-Hans': 'ZIP 中的文件数量异常多，因此没有打开。',
    vi: 'ZIP có số lượng tệp nhiều bất thường nên không được mở.'
  },
  'ZIP 파일이 손상되었습니다.': { en: 'The ZIP file is damaged.', ja: 'ZIPファイルが破損しています。', 'zh-Hans': 'ZIP 文件已损坏。', vi: 'Tệp ZIP bị hỏng.' },
  '안전하지 않은 경로가 들어 있는 ZIP이라 열지 않았습니다: {name}': {
    en: 'The ZIP contains an unsafe path, so it wasn’t opened: {name}',
    ja: '安全でないパスを含むZIPのため、開きませんでした: {name}',
    'zh-Hans': 'ZIP 中包含不安全的路径，因此没有打开：{name}',
    vi: 'ZIP có đường dẫn không an toàn nên không được mở: {name}'
  },
  '암호가 걸린 ZIP은 지원하지 않습니다.': { en: 'ZIP files with a password aren’t supported.', ja: 'パスワード付きのZIPには対応していません。', 'zh-Hans': '不支持设有密码的 ZIP。', vi: 'Không hỗ trợ tệp ZIP có mật khẩu.' },
  '비정상적으로 큰 파일이 들어 있는 ZIP이라 열지 않았습니다: {name}': {
    en: 'The ZIP contains an unusually large file, so it wasn’t opened: {name}',
    ja: '異常に大きいファイルを含むZIPのため、開きませんでした: {name}',
    'zh-Hans': 'ZIP 中包含异常大的文件，因此没有打开：{name}',
    vi: 'ZIP có tệp lớn bất thường nên không được mở: {name}'
  },
  '본문 파일이 비정상적으로 큽니다: {name}': { en: 'The note’s text file is unusually large: {name}', ja: '本文のファイルが異常に大きくなっています: {name}', 'zh-Hans': '正文文件异常大：{name}', vi: 'Tệp nội dung lớn bất thường: {name}' },
  'ZIP 안의 파일이 손상되었습니다: {name}': { en: 'A file in the ZIP is damaged: {name}', ja: 'ZIP内のファイルが破損しています: {name}', 'zh-Hans': 'ZIP 中的文件已损坏：{name}', vi: 'Tệp trong ZIP bị hỏng: {name}' },
  '안전하지 않은 경로입니다: {rel}': { en: 'This path isn’t safe: {rel}', ja: '安全でないパスです: {rel}', 'zh-Hans': '路径不安全：{rel}', vi: 'Đường dẫn không an toàn: {rel}' },
  '이 백업으로 복원': { en: 'Restore from this backup', ja: 'このバックアップから復元', 'zh-Hans': '从此备份恢复', vi: 'Khôi phục từ bản sao lưu này' },
  '빈 수첩으로 시작': { en: 'Start with an empty notebook', ja: '白紙の手帳から始める', 'zh-Hans': '从空白笔记本开始', vi: 'Bắt đầu với sổ trống' },
  '빈 수첩으로 시작하고 백업 고르기': { en: 'Start empty and choose a backup', ja: '白紙の手帳から始めてバックアップを選ぶ', 'zh-Hans': '从空白笔记本开始并选择备份', vi: 'Bắt đầu với sổ trống và chọn bản sao lưu' },
  '백업 폴더 열기': { en: 'Open backup folder', ja: 'バックアップフォルダーを開く', 'zh-Hans': '打开备份文件夹', vi: 'Mở thư mục sao lưu' },
  '기록이 든 파일을 찾을 수 없습니다': { en: 'The file that holds your notes wasn’t found', ja: 'ノートの入ったファイルが見つかりません', 'zh-Hans': '找不到存放笔记的文件', vi: 'Không tìm thấy tệp chứa ghi chú' },
  '기록이 든 파일이 손상되어 열 수 없습니다': {
    en: 'The file that holds your notes is damaged and can’t be opened',
    ja: 'ノートの入ったファイルが破損しているため、開けません',
    'zh-Hans': '存放笔记的文件已损坏，无法打开',
    vi: 'Tệp chứa ghi chú bị hỏng nên không mở được'
  },
  '쓸 수 있는 가장 최근 백업: {whenOf}, 기록 {entries}개\n그 뒤에 쓴 글은 이 백업에 없습니다.': {
    en: 'Most recent usable backup: {whenOf}, {entries, plural, one {# note} other {# notes}}\nAnything you wrote after that isn’t in this backup.',
    ja: '使える最新のバックアップ: {whenOf}、ノート{entries}件\nその後に書いた内容は、このバックアップにはありません。',
    'zh-Hans': '最近的可用备份：{whenOf}，{entries} 条笔记\n此后写的内容不在此备份中。',
    vi: 'Bản sao lưu dùng được gần nhất: {whenOf}, {entries} ghi chú\nNhững gì viết sau đó không có trong bản sao lưu này.'
  },
  '저절로 만든 백업 가운데 쓸 수 있는 것이 없습니다.': {
    en: 'None of the automatic backups can be used.',
    ja: '自動で作成したバックアップの中に、使えるものがありません。',
    'zh-Hans': '自动创建的备份中没有可用的。',
    vi: 'Không có bản sao lưu tự động nào dùng được.'
  },
  '쓸 수 있는 백업을 찾지 못했습니다. 다른 곳에 둔 백업 파일이 있으면 ‘{pick}’를 눌러 고르세요.': {
    en: 'No usable backup was found. If you have a backup file somewhere else, choose “{pick}” to select it.',
    ja: '使えるバックアップが見つかりません。別の場所に置いたバックアップファイルがあれば、「{pick}」を押して選んでください。',
    'zh-Hans': '找不到可用的备份。如果在其他位置存有备份文件，请点按“{pick}”进行选择。',
    vi: 'Không tìm thấy bản sao lưu nào dùng được. Nếu có tệp sao lưu ở nơi khác, hãy nhấn “{pick}” để chọn.'
  },
  '쓸 수 있는 백업을 찾지 못했습니다. 다른 곳에 둔 백업 파일이 있으면 백업 폴더에 넣고 앱을 다시 여세요.': {
    en: 'No usable backup was found. If you have a backup file somewhere else, put it in the backup folder and open the app again.',
    ja: '使えるバックアップが見つかりません。別の場所に置いたバックアップファイルがあれば、バックアップフォルダーに入れてからアプリを開き直してください。',
    'zh-Hans': '找不到可用的备份。如果在其他位置存有备份文件，请将其放入备份文件夹，然后重新打开应用。',
    vi: 'Không tìm thấy bản sao lưu nào dùng được. Nếu có tệp sao lưu ở nơi khác, hãy đặt vào thư mục sao lưu rồi mở lại ứng dụng.'
  },
  '암호를 건 더 최근 백업이 있습니다: {whenOf}\n{path}\n이 백업을 쓰려면 ‘{pick}’를 누르고 암호를 입력하세요.': {
    en: 'There’s a more recent backup with a password: {whenOf}\n{path}\nTo use it, choose “{pick}” and enter the password.',
    ja: 'パスワード付きの、より新しいバックアップがあります: {whenOf}\n{path}\nこのバックアップを使うには、「{pick}」を押してパスワードを入力してください。',
    'zh-Hans': '有一个更新的备份设有密码：{whenOf}\n{path}\n如需使用此备份，请点按“{pick}”并输入密码。',
    vi: 'Có bản sao lưu mới hơn được đặt mật khẩu: {whenOf}\n{path}\nĐể dùng bản sao lưu này, hãy nhấn “{pick}” rồi nhập mật khẩu.'
  },
  '암호를 건 백업이 있습니다: {whenOf}\n{path}\n이 백업을 쓰려면 ‘{pick}’를 누르고 암호를 입력하세요.': {
    en: 'There’s a backup with a password: {whenOf}\n{path}\nTo use it, choose “{pick}” and enter the password.',
    ja: 'パスワード付きのバックアップがあります: {whenOf}\n{path}\nこのバックアップを使うには、「{pick}」を押してパスワードを入力してください。',
    'zh-Hans': '有一个设有密码的备份：{whenOf}\n{path}\n如需使用此备份，请点按“{pick}”并输入密码。',
    vi: 'Có bản sao lưu được đặt mật khẩu: {whenOf}\n{path}\nĐể dùng bản sao lưu này, hãy nhấn “{pick}” rồi nhập mật khẩu.'
  },
  '손상된 파일은 지우지 않고 AutoBackups 폴더에 옮겨 둡니다.': {
    en: 'The damaged file isn’t deleted. It’s moved to the AutoBackups folder.',
    ja: '破損したファイルは削除せず、AutoBackupsフォルダーに移しておきます。',
    'zh-Hans': '已损坏的文件不会被删除，而是移到 AutoBackups 文件夹中。',
    vi: 'Tệp bị hỏng không bị xóa mà được chuyển vào thư mục AutoBackups.'
  },
  '첨부 파일과 백업은 그대로 있습니다.': { en: 'Your attachments and backups are still there.', ja: '添付ファイルとバックアップはそのまま残っています。', 'zh-Hans': '附件和备份仍然保留。', vi: 'Tệp đính kèm và bản sao lưu vẫn còn nguyên.' },
  '기록을 보관하는 폴더를 찾을 수 없습니다': { en: 'The folder that holds your notes wasn’t found', ja: 'ノートを保管しているフォルダーが見つかりません', 'zh-Hans': '找不到存放笔记的文件夹', vi: 'Không tìm thấy thư mục lưu ghi chú' },
  '{missing}\n\n외장 디스크나 네트워크 폴더라면 연결한 뒤 ‘다시 확인’을 누르세요.\n\n기본 폴더에는 옮기기 전의 예전 기록이 있을 수 있습니다. 거기에 쓴 글은 원래 폴더로 합쳐지지 않습니다.': {
    en: '{missing}\n\nIf it’s on an external disk or in a network folder, connect it and choose “Check again”.\n\nThe default folder may have older notes from before you moved the folder. Anything you write there won’t be merged into the original folder.',
    ja: '{missing}\n\n外付けディスクやネットワークのフォルダーの場合は、接続してから「もう一度確認」を押してください。\n\n標準のフォルダーには、移動する前の古いノートが残っていることがあります。そこに書いた内容は、元のフォルダーには統合されません。',
    'zh-Hans': '{missing}\n\n如果是外接磁盘或网络文件夹，请连接后点按“重新检查”。\n\n默认文件夹中可能有移动之前的旧笔记。在那里写的内容不会合并到原来的文件夹。',
    vi: '{missing}\n\nNếu là ổ đĩa ngoài hoặc thư mục mạng, hãy kết nối rồi nhấn “Kiểm tra lại”.\n\nThư mục mặc định có thể còn ghi chú cũ từ trước khi chuyển. Những gì viết ở đó sẽ không được gộp vào thư mục ban đầu.'
  },
  '다시 확인': { en: 'Check again', ja: 'もう一度確認', 'zh-Hans': '重新检查', vi: 'Kiểm tra lại' },
  '기본 폴더로 열기': { en: 'Open with the default folder', ja: '標準のフォルダーで開く', 'zh-Hans': '用默认文件夹打开', vi: 'Mở bằng thư mục mặc định' },
  '끝내기@@앱': { en: 'Quit', ja: '終了', 'zh-Hans': '退出', vi: 'Thoát' },
  '이 백업으로 복원하지 못했습니다': { en: 'Couldn’t restore from this backup', ja: 'このバックアップから復元できませんでした', 'zh-Hans': '无法从此备份恢复', vi: 'Không khôi phục được từ bản sao lưu này' },
  '{reasonOf}\n\n지금 있는 파일은 바뀌지 않았습니다.': {
    en: '{reasonOf}\n\nYour current files haven’t changed.',
    ja: '{reasonOf}\n\n今あるファイルは変わっていません。',
    'zh-Hans': '{reasonOf}\n\n当前的文件没有改变。',
    vi: '{reasonOf}\n\nCác tệp hiện tại không bị thay đổi.'
  },
  '다른 백업 찾기': { en: 'Find another backup', ja: '別のバックアップを探す', 'zh-Hans': '查找其他备份', vi: 'Tìm bản sao lưu khác' }
} as const satisfies TextTable
