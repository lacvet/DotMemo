import type { TextTable } from '.'

export default {
  '점검하는 중…': { en: 'Checking…', ja: '確認中…', 'zh-Hans': '正在检查…', vi: 'Đang kiểm tra…' },
  '점검하기': { en: 'Check', ja: '確認する', 'zh-Hans': '检查', vi: 'Kiểm tra' },
  '점검하는 중': { en: 'Checking', ja: '確認中', 'zh-Hans': '正在检查', vi: 'Đang kiểm tra' },
  '금방 끝납니다. 끝날 때까지 기록을 고칠 수 없습니다.': {
    en: 'This won’t take long. You can’t edit notes until it finishes.',
    ja: 'すぐに終わります。終わるまでノートは編集できません。',
    'zh-Hans': '很快就会完成。完成之前无法修改笔记。',
    vi: 'Sẽ xong ngay. Bạn chưa thể sửa ghi chú cho đến khi kiểm tra xong.'
  },
  '지금 기록 {entries}, 백업 {entries2}': {
    en: 'Notes: {entries} now, {entries2} in the backup',
    ja: 'ノート: 現在 {entries}、バックアップ {entries2}',
    'zh-Hans': '笔记：当前 {entries}，备份 {entries2}',
    vi: 'Ghi chú: hiện có {entries}, bản sao lưu có {entries2}'
  },
  '기록: 지금 {entries} → 백업 {entries2} (휴지통 포함)': {
    en: 'Notes: {entries} now → {entries2} in the backup (including Trash)',
    ja: 'ノート: 現在 {entries} → バックアップ {entries2} (ゴミ箱を含む)',
    'zh-Hans': '笔记：当前 {entries} → 备份 {entries2}（包括回收站）',
    vi: 'Ghi chú: hiện có {entries} → bản sao lưu có {entries2} (gồm cả Thùng rác)'
  },
  '첨부: 백업 {attachments}': { en: 'Attachments: {attachments} in the backup', ja: '添付ファイル: バックアップ {attachments}', 'zh-Hans': '附件：备份 {attachments}', vi: 'Tệp đính kèm: bản sao lưu có {attachments}' },
  '첨부: 지금 {attachments} → 백업 {attachments2}': {
    en: 'Attachments: {attachments} now → {attachments2} in the backup',
    ja: '添付ファイル: 現在 {attachments} → バックアップ {attachments2}',
    'zh-Hans': '附件：当前 {attachments} → 备份 {attachments2}',
    vi: 'Tệp đính kèm: hiện có {attachments} → bản sao lưu có {attachments2}'
  },
  '첨부: 백업에 없어 지금 것을 그대로 둡니다': {
    en: 'Attachments: none in the backup, so the current ones stay as they are',
    ja: '添付ファイル: バックアップにないため、今あるものをそのまま残します',
    'zh-Hans': '附件：备份中没有附件，因此保留当前的附件',
    vi: 'Tệp đính kèm: bản sao lưu không có, nên các tệp hiện tại được giữ nguyên'
  },
  '동영상 프로젝트: 백업 {videos}를 더합니다. 지금 있는 것은 지우거나 바꾸지 않습니다': {
    en: 'Video projects: {videos} added from the backup. Existing ones aren’t deleted or changed',
    ja: '動画プロジェクト: バックアップの{videos}を追加します。今あるものは削除も変更もしません',
    'zh-Hans': '视频项目：添加备份中的 {videos}。现有的不会被删除或更改',
    vi: 'Dự án video: thêm {videos} từ bản sao lưu. Những dự án hiện có không bị xóa hay thay đổi'
  },
  '그림 주석: 합친 그림만 백업에 있어, 다시 고치지 못하는 주석이 생길 수 있습니다': {
    en: 'Image annotations: the backup has only the merged images, so some annotations may no longer be editable',
    ja: '画像の注釈: バックアップには結合済みの画像しかないため、編集し直せない注釈が出ることがあります',
    'zh-Hans': '图片批注：备份中只有合并后的图片，部分批注可能无法再修改',
    vi: 'Chú thích trên ảnh: bản sao lưu chỉ có ảnh đã gộp, nên một số chú thích có thể không sửa lại được'
  },
  '백업의 기록이 지금보다 훨씬 적습니다. 맞는 백업인지 확인하세요.\n\n': {
    en: 'The backup has far fewer notes than you have now. Check that it’s the right one.\n\n',
    ja: 'バックアップのノートが現在よりかなり少なくなっています。正しいバックアップか確認してください。\n\n',
    'zh-Hans': '备份中的笔记比当前少很多。请确认这是正确的备份。\n\n',
    vi: 'Bản sao lưu có ít ghi chú hơn hẳn so với hiện tại. Hãy kiểm tra xem có đúng bản cần dùng không.\n\n'
  },
  '구버전 백업입니다. 지금 기록은 그대로 두고 없는 기록만 추가합니다.': {
    en: 'This backup is from an older version. Your current notes stay as they are, and only missing notes are added.',
    ja: '旧バージョンのバックアップです。現在のノートはそのまま残し、ないノートだけを追加します。',
    'zh-Hans': '这是旧版本的备份。当前笔记保持不变，只添加缺少的笔记。',
    vi: 'Đây là bản sao lưu từ phiên bản cũ. Ghi chú hiện tại được giữ nguyên, chỉ thêm những ghi chú còn thiếu.'
  },
  '지금 기록이 백업의 내용으로 모두 바뀝니다. 복원하기 전에 지금 상태를 안전 백업으로 남깁니다.': {
    en: 'All your current notes will be replaced with the contents of the backup. Before restoring, the current state is saved as a safety backup.',
    ja: '現在のノートはすべてバックアップの内容に置き換わります。復元する前に、今の状態を安全バックアップとして残します。',
    'zh-Hans': '当前笔记将全部替换为备份中的内容。恢复之前，会将当前状态保存为安全备份。',
    vi: 'Toàn bộ ghi chú hiện tại sẽ được thay bằng nội dung trong bản sao lưu. Trước khi khôi phục, trạng thái hiện tại được lưu thành bản sao lưu an toàn.'
  },
  '암호를 걸어 백업했습니다: {fileName}': { en: 'Backed up with a password: {fileName}', ja: 'パスワードを付けてバックアップしました: {fileName}', 'zh-Hans': '已设置密码并备份：{fileName}', vi: 'Đã sao lưu có mật khẩu: {fileName}' },
  '백업했습니다: {fileName}': { en: 'Backed up: {fileName}', ja: 'バックアップしました: {fileName}', 'zh-Hans': '已备份：{fileName}', vi: 'Đã sao lưu: {fileName}' },
  '동영상 프로젝트 {missedVideos}개는 읽지 못해 백업에 넣지 못했습니다.': {
    en: '{missedVideos, plural, one {# video project was} other {# video projects were}} left out of the backup because of a read error.',
    ja: '動画プロジェクト{missedVideos}件は読み取れなかったため、バックアップに含まれていません。',
    'zh-Hans': '有 {missedVideos} 个视频项目无法读取，未包含在备份中。',
    vi: '{missedVideos} dự án video không đọc được nên không có trong bản sao lưu.'
  },
  '백업하는 중': { en: 'Backing up', ja: 'バックアップ中', 'zh-Hans': '正在备份', vi: 'Đang sao lưu' },
  '지금 백업…': { en: 'Back up now…', ja: '今すぐバックアップ…', 'zh-Hans': '立即备份…', vi: 'Sao lưu ngay…' },
  '백업 목록과 복원…': { en: 'Backups and restore…', ja: 'バックアップ一覧と復元…', 'zh-Hans': '备份列表与恢复…', vi: 'Danh sách sao lưu và khôi phục…' },
  '이 백업으로 복원할까요?': { en: 'Restore from this backup?', ja: 'このバックアップから復元しますか?', 'zh-Hans': '要从此备份恢复吗？', vi: 'Khôi phục từ bản sao lưu này?' },
  '복원할 백업 파일을 고르세요': { en: 'Choose a backup file to restore', ja: '復元するバックアップファイルを選択', 'zh-Hans': '选择要恢复的备份文件', vi: 'Chọn tệp sao lưu để khôi phục' },
  '이 백업을 지울까요?': { en: 'Delete this backup?', ja: 'このバックアップを削除しますか?', 'zh-Hans': '要删除此备份吗？', vi: 'Xóa bản sao lưu này?' },
  '두 곳에 저장한 파일을 모두 지웁니다. 지운 백업은 되돌릴 수 없습니다.': {
    en: 'The files saved in both places will be deleted. A deleted backup can’t be recovered.',
    ja: '2か所に保存したファイルを両方とも削除します。削除したバックアップは元に戻せません。',
    'zh-Hans': '将删除保存在两处的文件。删除的备份无法恢复。',
    vi: 'Tệp lưu ở cả hai nơi sẽ bị xóa. Không thể lấy lại bản sao lưu đã xóa.'
  },
  '지운 백업은 되돌릴 수 없습니다.': { en: 'A deleted backup can’t be recovered.', ja: '削除したバックアップは元に戻せません。', 'zh-Hans': '删除的备份无法恢复。', vi: 'Không thể lấy lại bản sao lưu đã xóa.' },
  '이상이 없습니다: {fileName}': { en: 'No problems found: {fileName}', ja: '問題はありません: {fileName}', 'zh-Hans': '未发现问题：{fileName}', vi: 'Không có vấn đề gì: {fileName}' },
  '복원했습니다': { en: 'Restored', ja: '復元しました', 'zh-Hans': '已恢复', vi: 'Đã khôi phục' },
  '자동 백업 설정': { en: 'Automatic backup settings', ja: '自動バックアップの設定', 'zh-Hans': '自动备份设置', vi: 'Cài đặt sao lưu tự động' },
  '파일에서 복원…': { en: 'Restore from file…', ja: 'ファイルから復元…', 'zh-Hans': '从文件恢复…', vi: 'Khôi phục từ tệp…' },
  '암호 걸고 백업…': { en: 'Back up with password…', ja: 'パスワードを付けてバックアップ…', 'zh-Hans': '设置密码并备份…', vi: 'Sao lưu có mật khẩu…' },
  '처리하는 중': { en: 'Working', ja: '処理中', 'zh-Hans': '正在处理', vi: 'Đang xử lý' },
  '백업이 없습니다': { en: 'No backups', ja: 'バックアップはありません', 'zh-Hans': '没有备份', vi: 'Chưa có bản sao lưu nào' },
  '‘지금 백업’을 누르면 기록, 첨부, 설정을 파일 하나로 저장합니다.': {
    en: 'Choose “Back up now” to save your notes, attachments and settings in a single file.',
    ja: '「今すぐバックアップ」を押すと、ノート、添付ファイル、設定を1つのファイルに保存します。',
    'zh-Hans': '点按“立即备份”，可将笔记、附件和设置保存为一个文件。',
    vi: 'Chọn “Sao lưu ngay” để lưu ghi chú, tệp đính kèm và cài đặt vào một tệp duy nhất.'
  },
  '읽을 수 없음 ·': { en: 'Unreadable ·', ja: '読み取り不可 ·', 'zh-Hans': '无法读取 ·', vi: 'Không đọc được ·' },
  '두 번째 위치 · ': { en: 'Second location · ', ja: '2つ目の場所 · ', 'zh-Hans': '第二位置 · ', vi: 'Vị trí thứ hai · ' },
  '{computer}의 {kind}': { en: '{kind} from {computer}', ja: '{computer}の{kind}', 'zh-Hans': '{computer} 的{kind}', vi: '{kind} của {computer}' },
  ' · 암호 걸림': { en: ' · password-protected', ja: ' · パスワード付き', 'zh-Hans': ' · 已设密码', vi: ' · có mật khẩu' },
  ' · 두 곳에 저장됨': { en: ' · saved in two places', ja: ' · 2か所に保存済み', 'zh-Hans': ' · 已保存到两处', vi: ' · đã lưu ở hai nơi' },
  ' · 구버전 형식': { en: ' · old format', ja: ' · 旧形式', 'zh-Hans': ' · 旧版格式', vi: ' · định dạng cũ' },
  '검사하기': { en: 'Check', ja: '確認する', 'zh-Hans': '检查', vi: 'Kiểm tra' },
  '직접 만든 백업': { en: 'Manual backup', ja: '手動バックアップ', 'zh-Hans': '手动备份', vi: 'Sao lưu thủ công' },
  '안전 백업': { en: 'Safety backup', ja: '安全バックアップ', 'zh-Hans': '安全备份', vi: 'Sao lưu an toàn' },
  '변환 전 원본': { en: 'Original before conversion', ja: '変換前の元データ', 'zh-Hans': '转换前的原始数据', vi: 'Bản gốc trước khi chuyển đổi' },
  '데이터베이스가 손상되었습니다. 최근 백업으로 복원하세요.': {
    en: 'The database is damaged. Restore from a recent backup.',
    ja: 'データベースが破損しています。最近のバックアップから復元してください。',
    'zh-Hans': '数据库已损坏。请从最近的备份恢复。',
    vi: 'Cơ sở dữ liệu bị hỏng. Hãy khôi phục từ bản sao lưu gần đây.'
  },
  '백업이 이어서 실패하고 있습니다. {reason}': { en: 'Backups keep failing. {reason}', ja: 'バックアップの失敗が続いています。{reason}', 'zh-Hans': '备份连续失败。{reason}', vi: 'Sao lưu liên tục thất bại. {reason}' },
  '두 번째 위치에 사흘 넘게 저장하지 못했습니다. {reason}': {
    en: 'Backups haven’t been saved to the second location for more than 3 days. {reason}',
    ja: '2つ目の場所に3日以上保存できていません。{reason}',
    'zh-Hans': '已超过三天未能保存到第二位置。{reason}',
    vi: 'Đã hơn 3 ngày không lưu được vào vị trí thứ hai. {reason}'
  },
  '동영상 프로젝트 {missedVideos}개를 읽지 못해 사흘 넘게 백업에 넣지 못했습니다. ‘동영상 편집’에서 열리는지 확인하세요.': {
    en: '{missedVideos, plural, one {# video project has} other {# video projects have}} been missing from backups for more than 3 days because of a read error. Check that everything opens in “Video editor”.',
    ja: '動画プロジェクト{missedVideos}件を読み取れず、3日以上バックアップに含められていません。「動画編集」で開けるか確認してください。',
    'zh-Hans': '有 {missedVideos} 个视频项目无法读取，已超过三天未包含在备份中。请在“视频编辑”中检查能否打开。',
    vi: '{missedVideos} dự án video không đọc được nên đã hơn 3 ngày không có trong bản sao lưu. Hãy kiểm tra xem có mở được trong “Dựng video” không.'
  },
  '첨부 파일은 저절로 백업되지 않습니다. 자동 백업을 켜면 첨부까지 정한 때마다 저장합니다.': {
    en: 'Attachments aren’t backed up on their own. Turn on automatic backup to save them on schedule along with your notes.',
    ja: '添付ファイルは自動ではバックアップされません。自動バックアップをオンにすると、決めた間隔で添付ファイルも保存します。',
    'zh-Hans': '附件不会自动备份。开启自动备份后，会按设定的时间连同附件一起保存。',
    vi: 'Tệp đính kèm không tự được sao lưu. Bật sao lưu tự động để lưu cả tệp đính kèm theo lịch đã đặt.'
  },
  '자동 백업 켜기': { en: 'Turn on automatic backup', ja: '自動バックアップをオンにする', 'zh-Hans': '开启自动备份', vi: 'Bật sao lưu tự động' },
  '백업 열기': { en: 'Open backups', ja: 'バックアップを開く', 'zh-Hans': '打开备份', vi: 'Mở phần sao lưu' },
  '자동 백업을 켰습니다. 잠시 뒤 첫 백업을 만듭니다.': {
    en: 'Automatic backup is on. The first backup will be made shortly.',
    ja: '自動バックアップをオンにしました。まもなく最初のバックアップを作成します。',
    'zh-Hans': '已开启自动备份。稍后将创建第一个备份。',
    vi: 'Đã bật sao lưu tự động. Bản sao lưu đầu tiên sẽ được tạo sau ít phút.'
  },
  '마지막 백업: {friendlyTime}{x}': { en: 'Last backup: {friendlyTime}{x}', ja: '最後のバックアップ: {friendlyTime}{x}', 'zh-Hans': '最近一次备份：{friendlyTime}{x}', vi: 'Lần sao lưu gần nhất: {friendlyTime}{x}' },
  '쓸 수 있는 백업이 없습니다.': { en: 'There are no usable backups.', ja: '使えるバックアップがありません。', 'zh-Hans': '没有可用的备份。', vi: 'Không có bản sao lưu nào dùng được.' },
  '아직 만든 백업이 없습니다.': { en: 'No backups have been made yet.', ja: 'まだバックアップを作成していません。', 'zh-Hans': '尚未创建备份。', vi: 'Chưa tạo bản sao lưu nào.' },
  '{friendlyTime}에 실패: ': { en: 'Failed ({friendlyTime}): ', ja: '失敗 ({friendlyTime}): ', 'zh-Hans': '失败（{friendlyTime}）：', vi: 'Thất bại ({friendlyTime}): ' },
  '자동 백업 폴더를 쓸 수 없어 데이터 폴더에 저장했습니다. 폴더가 연결되어 있는지 확인하세요.': {
    en: 'The automatic backup folder couldn’t be used, so the backup was saved in the data folder. Check that the folder is connected.',
    ja: '自動バックアップ用のフォルダーが使えないため、データフォルダーに保存しました。フォルダーがつながっているか確認してください。',
    'zh-Hans': '自动备份文件夹无法使用，已改为保存到数据文件夹。请检查该文件夹是否已连接。',
    vi: 'Không dùng được thư mục sao lưu tự động nên bản sao lưu đã được lưu vào thư mục dữ liệu. Hãy kiểm tra xem thư mục đã được kết nối chưa.'
  },
  '동영상 프로젝트 {missedVideos}개는 읽지 못해 마지막 백업에 넣지 못했습니다.': {
    en: '{missedVideos, plural, one {# video project was} other {# video projects were}} left out of the last backup because of a read error.',
    ja: '動画プロジェクト{missedVideos}件は読み取れなかったため、最後のバックアップに含まれていません。',
    'zh-Hans': '有 {missedVideos} 个视频项目无法读取，未包含在最近一次备份中。',
    vi: '{missedVideos} dự án video không đọc được nên không có trong lần sao lưu gần nhất.'
  },
  '첨부는 자동으로 백업되지 않습니다. 자동 백업을 켜면 첨부까지 저장합니다.': {
    en: 'Attachments aren’t backed up automatically. Turn on automatic backup to include them.',
    ja: '添付ファイルは自動ではバックアップされません。自動バックアップをオンにすると、添付ファイルも保存します。',
    'zh-Hans': '附件不会自动备份。开启自动备份后，附件也会一起保存。',
    vi: 'Tệp đính kèm không được tự động sao lưu. Bật sao lưu tự động để lưu cả tệp đính kèm.'
  },
  '녹화 파일 {n}개, {fileSize}는 백업에 들어 있지 않습니다. 남길 것은 \'녹화한 파일\'에서 파일로 저장하세요.': {
    en: 'Backups don’t include {n, plural, one {# recording} other {# recordings}} ({fileSize}). To keep any of them, save them as files from “Recorded files”.',
    ja: '録画ファイル{n}件 ({fileSize}) はバックアップに含まれていません。残したいものは「録画したファイル」からファイルに保存してください。',
    'zh-Hans': '有 {n} 个录制文件（{fileSize}）不在备份中。需要保留的，请在“录制的文件”中保存为文件。',
    vi: '{n} tệp đã quay ({fileSize}) không có trong bản sao lưu. Những gì cần giữ, hãy lưu thành tệp trong “Tệp đã quay”.'
  },
  '동영상 프로젝트 {videos}개는 백업에 들어가지만, 프로젝트가 쓰는 원본 영상은 들어가지 않습니다. 원본은 따로 보관하세요.': {
    en: 'Backups include {videos, plural, one {# video project} other {# video projects}}, but not the source videos they use. Keep the source videos separately.',
    ja: '動画プロジェクト{videos}件はバックアップに含まれますが、プロジェクトで使っている元の動画は含まれません。元の動画は別に保管してください。',
    'zh-Hans': '备份包含 {videos} 个视频项目，但不包含项目使用的源视频。请另行保管源视频。',
    vi: 'Bản sao lưu có {videos} dự án video nhưng không có video gốc mà dự án sử dụng. Hãy cất giữ video gốc riêng.'
  },
  '백업을 한 곳 더 저장할 폴더를 고르세요': { en: 'Choose a second folder to save backups in', ja: 'バックアップをもう1か所に保存するフォルダーを選択', 'zh-Hans': '选择再存一份备份的文件夹', vi: 'Chọn thêm một thư mục để lưu bản sao lưu' },
  '디스크가 고장 나도 남도록 외장 디스크나 NAS를 고르세요.': {
    en: 'Choose an external drive or NAS so your backups survive a disk failure.',
    ja: 'ディスクが故障しても残るように、外付けディスクかNASを選んでください。',
    'zh-Hans': '请选择外接硬盘或 NAS，这样即使磁盘损坏，备份仍会保留。',
    vi: 'Hãy chọn ổ đĩa ngoài hoặc NAS để bản sao lưu vẫn còn khi ổ đĩa hỏng.'
  },
  '두 번째 위치에 저장하지 못했습니다. {reason}': {
    en: 'Couldn’t save to the second location. {reason}',
    ja: '2つ目の場所に保存できませんでした。{reason}',
    'zh-Hans': '无法保存到第二位置。{reason}',
    vi: 'Không lưu được vào vị trí thứ hai. {reason}'
  },
  '마지막 저장: {friendlyTime}': { en: 'Last saved: {friendlyTime}', ja: '最後の保存: {friendlyTime}', 'zh-Hans': '最近一次保存：{friendlyTime}', vi: 'Lần lưu gần nhất: {friendlyTime}' },
  '복사하는 중입니다.': { en: 'Copying now.', ja: 'コピーしています。', 'zh-Hans': '正在复制。', vi: 'Đang sao chép.' },
  '바꾸기…': { en: 'Change…', ja: '変更…', 'zh-Hans': '更改…', vi: 'Đổi…' },
  '백업 암호 입력': { en: 'Enter backup password', ja: 'バックアップのパスワードを入力', 'zh-Hans': '输入备份密码', vi: 'Nhập mật khẩu sao lưu' },
  '백업 암호': { en: 'Backup password', ja: 'バックアップのパスワード', 'zh-Hans': '备份密码', vi: 'Mật khẩu sao lưu' },
  '암호가 맞지 않습니다. 한/영 키와 Caps Lock을 확인하고 다시 입력하세요.\n\n{name}': {
    en: 'The password is wrong. Check your input language and Caps Lock, then enter it again.\n\n{name}',
    ja: 'パスワードが違います。入力モードとCaps Lockを確認して、もう一度入力してください。\n\n{name}',
    'zh-Hans': '密码不正确。请检查输入法和 Caps Lock，然后重新输入。\n\n{name}',
    vi: 'Mật khẩu không đúng. Hãy kiểm tra bộ gõ và Caps Lock rồi nhập lại.\n\n{name}'
  },
  '암호가 걸린 백업입니다. 백업을 만들 때 정한 암호를 입력하세요.\n\n{name}': {
    en: 'This backup has a password. Enter the one you set when you made it.\n\n{name}',
    ja: 'パスワード付きのバックアップです。作成したときに決めたパスワードを入力してください。\n\n{name}',
    'zh-Hans': '此备份设有密码。请输入创建备份时设定的密码。\n\n{name}',
    vi: 'Bản sao lưu này có mật khẩu. Hãy nhập mật khẩu đã đặt khi tạo bản sao lưu.\n\n{name}'
  },
  '암호는 {MIN_BACKUP_PAS}자 이상으로 정하세요.': {
    en: 'Use a password of at least {MIN_BACKUP_PAS, plural, one {# character} other {# characters}}.',
    ja: 'パスワードは{MIN_BACKUP_PAS}文字以上にしてください。',
    'zh-Hans': '密码至少需要 {MIN_BACKUP_PAS} 个字符。',
    vi: 'Mật khẩu phải có ít nhất {MIN_BACKUP_PAS} ký tự.'
  },
  '두 암호가 서로 다릅니다.': { en: 'The two passwords don’t match.', ja: '2つのパスワードが一致しません。', 'zh-Hans': '两次输入的密码不一致。', vi: 'Hai mật khẩu không khớp nhau.' },
  '암호 걸고 백업': { en: 'Back up with password', ja: 'パスワードを付けてバックアップ', 'zh-Hans': '设置密码并备份', vi: 'Sao lưu có mật khẩu' },
  '백업 목록으로': { en: 'Back to backups', ja: 'バックアップ一覧に戻る', 'zh-Hans': '返回备份列表', vi: 'Về danh sách sao lưu' },
  '저장할 곳 고르기…': { en: 'Choose where to save…', ja: '保存先を選択…', 'zh-Hans': '选择保存位置…', vi: 'Chọn nơi lưu…' },
  '백업 파일을 암호로 잠급니다. 다른 사람이 파일을 가져가도 암호 없이는 내용을 볼 수 없습니다.': {
    en: 'Locks the backup file with a password. Even if someone takes the file, they can’t see what’s inside without the password.',
    ja: 'バックアップファイルをパスワードでロックします。ファイルが他人の手に渡っても、パスワードがなければ中身は見られません。',
    'zh-Hans': '用密码锁定备份文件。即使他人拿到文件，没有密码也无法查看内容。',
    vi: 'Khóa tệp sao lưu bằng mật khẩu. Dù người khác lấy được tệp, họ cũng không xem được nội dung nếu không có mật khẩu.'
  },
  '암호를 잃으면 이 백업을 열 수 없습니다.': {
    en: 'If you lose the password, this backup can’t be opened.',
    ja: 'パスワードをなくすと、このバックアップは開けません。',
    'zh-Hans': '如果丢失密码，将无法打开此备份。',
    vi: 'Nếu mất mật khẩu, bạn sẽ không mở được bản sao lưu này.'
  },
  '암호는 어디에도 저장하지 않으며, 다시 찾거나 바꿀 방법이 없습니다. 백업 파일과 다른 곳에 적어 두세요.': {
    en: 'The password isn’t stored anywhere, and there’s no way to recover or change it. Write it down and keep it apart from the backup file.',
    ja: 'パスワードはどこにも保存しません。後から調べたり変更したりする方法もありません。バックアップファイルとは別の場所に書き留めておいてください。',
    'zh-Hans': '密码不会保存在任何地方，也无法找回或更改。请记下来，并与备份文件分开存放。',
    vi: 'Mật khẩu không được lưu ở bất cứ đâu, cũng không có cách nào tìm lại hay thay đổi. Hãy ghi lại và cất ở nơi khác với tệp sao lưu.'
  },
  '백업 암호 ({MIN_BACKUP_PAS}자 이상)': {
    en: 'Backup password (at least {MIN_BACKUP_PAS, plural, one {# character} other {# characters}})',
    ja: 'バックアップのパスワード ({MIN_BACKUP_PAS}文字以上)',
    'zh-Hans': '备份密码（至少 {MIN_BACKUP_PAS} 个字符）',
    vi: 'Mật khẩu sao lưu (ít nhất {MIN_BACKUP_PAS} ký tự)'
  },
  '백업 암호 확인': { en: 'Confirm backup password', ja: 'バックアップのパスワード (確認)', 'zh-Hans': '确认备份密码', vi: 'Xác nhận mật khẩu sao lưu' },
  '자동 백업과 안전 백업에는 암호를 걸지 않습니다. 문제가 생기면 앱이 바로 되살려야 하기 때문입니다.': {
    en: 'Automatic and safety backups don’t use a password, because the app must be able to restore them right away if something goes wrong.',
    ja: '自動バックアップと安全バックアップにはパスワードを付けません。問題が起きたとき、アプリがすぐに復元できるようにするためです。',
    'zh-Hans': '自动备份和安全备份不设密码，因为出现问题时应用需要能立即恢复。',
    vi: 'Sao lưu tự động và sao lưu an toàn không dùng mật khẩu, vì khi có sự cố ứng dụng phải khôi phục được ngay.'
  },
  '회사에서 정했습니다. 문의: {contact}': { en: 'Set by your company. Contact: {contact}', ja: '会社が設定しています。問い合わせ先: {contact}', 'zh-Hans': '由公司设定。联系人：{contact}', vi: 'Do công ty thiết lập. Liên hệ: {contact}' },
  '회사에서 정했습니다': { en: 'Set by your company', ja: '会社が設定しています', 'zh-Hans': '由公司设定', vi: 'Do công ty thiết lập' },
  '주소를 하나도 열지 않습니다.': { en: 'No addresses can be opened.', ja: 'アドレスは一切開きません。', 'zh-Hans': '不打开任何地址。', vi: 'Không mở bất kỳ địa chỉ nào.' },
  'corp.example처럼 점이 있는 도메인을 적으세요.': {
    en: 'Enter a domain that contains a dot, such as corp.example.',
    ja: 'corp.exampleのように、ドットを含むドメインを入力してください。',
    'zh-Hans': '请输入带点的域名，例如 corp.example。',
    vi: 'Hãy nhập tên miền có dấu chấm, chẳng hạn corp.example.'
  },
  '{h} 빼기': { en: 'Remove {h}', ja: '{h}を外す', 'zh-Hans': '移除 {h}', vi: 'Gỡ bỏ {h}' },
  '더할 사내 도메인': { en: 'Company domain to add', ja: '追加する社内ドメイン', 'zh-Hans': '要添加的公司内部域名', vi: 'Tên miền công ty cần thêm' },
  '이번에 켠 뒤 막은 연결 <b>{blocked}건</b>': {
    en: 'Connections blocked since the app started: <b>{blocked}</b>',
    ja: '今回の起動後にブロックした接続: <b>{blocked}件</b>',
    'zh-Hans': '本次启动后阻止的连接：<b>{blocked} 个</b>',
    vi: 'Kết nối đã chặn từ khi mở ứng dụng: <b>{blocked}</b>'
  },
  '지금 점검': { en: 'Check now', ja: '今すぐ確認する', 'zh-Hans': '立即检查', vi: 'Kiểm tra ngay' },
  '막은 연결 보기': { en: 'Show blocked connections', ja: 'ブロックした接続を表示', 'zh-Hans': '显示已阻止的连接', vi: 'Xem kết nối đã chặn' },
  '막히지 않은 길이 {open}가지 있습니다. ‘상태 확인’의 결과와 함께 알려 주세요.': {
    en: '{open, plural, one {# route isn’t} other {# routes aren’t}} blocked. Report this together with the results of “Check status”.',
    ja: 'ブロックされていない経路が{open}件あります。「状態の確認」の結果と一緒にお知らせください。',
    'zh-Hans': '有 {open} 条途径未被阻止。请连同“检查状态”的结果一起反馈。',
    vi: 'Có {open} đường chưa bị chặn. Hãy báo lại kèm kết quả của “Kiểm tra trạng thái”.'
  },
  '{n}가지 길로 보내 봤고 모두 막혔습니다.': {
    en: 'Tried {n, plural, one {# route} other {# routes}}, and all were blocked.',
    ja: '{n}件の経路で送信を試し、すべてブロックされました。',
    'zh-Hans': '已尝试 {n} 条途径，全部被阻止。',
    vi: 'Đã thử gửi qua {n} đường và tất cả đều bị chặn.'
  },
  '막은 연결이 없습니다. 있으면 시각, 호스트, 포트만 적고 주소의 나머지는 남기지 않습니다.': {
    en: 'No connections have been blocked. When one is, only the time, host and port are recorded, never the rest of the address.',
    ja: 'ブロックした接続はありません。ブロックした場合は、時刻、ホスト、ポートだけを記録し、アドレスの残りの部分は残しません。',
    'zh-Hans': '没有已阻止的连接。如有阻止，只记录时间、主机和端口，不保留地址的其余部分。',
    vi: 'Chưa chặn kết nối nào. Khi có, ứng dụng chỉ ghi thời gian, máy chủ và cổng, không giữ phần còn lại của địa chỉ.'
  },
  '읽지 못했습니다. {error}. 무엇을 막으려는 정책인지 알 수 없어 사내 모드를 켜 두었습니다.': {
    en: 'Couldn’t read the file. {error}. Company mode stays on, because there’s no way to know what the policy was meant to block.',
    ja: '読み取れませんでした。{error}。何を禁止するポリシーか分からないため、社内モードをオンにしてあります。',
    'zh-Hans': '无法读取。{error}。由于无法得知该策略要阻止什么，已保持公司模式开启。',
    vi: 'Không đọc được. {error}. Vì không biết chính sách định chặn những gì nên chế độ công ty vẫn được bật.'
  },
  '이 버전이 모르는 항목: {unknown}': {
    en: 'Items this version doesn’t recognize: {unknown}',
    ja: 'このバージョンが認識できない項目: {unknown}',
    'zh-Hans': '此版本无法识别的条目：{unknown}',
    vi: 'Mục mà phiên bản này không nhận ra: {unknown}'
  },
  '보안 요약을 저장했습니다.': { en: 'Security summary saved.', ja: 'セキュリティの概要を保存しました。', 'zh-Hans': '已保存安全摘要。', vi: 'Đã lưu bản tóm tắt bảo mật.' },
  '보안 요약': { en: 'Security summary', ja: 'セキュリティの概要', 'zh-Hans': '安全摘要', vi: 'Tóm tắt bảo mật' },
  '폴더 경로가 들어 있습니다.': { en: 'It includes folder paths.', ja: 'フォルダーのパスが含まれています。', 'zh-Hans': '其中包含文件夹路径。', vi: 'Có chứa đường dẫn thư mục.' },
  'HTML로 저장…': { en: 'Save as HTML…', ja: 'HTMLとして保存…', 'zh-Hans': '保存为 HTML…', vi: 'Lưu thành HTML…' },
  '요약을 만들지 못했습니다. {message}': { en: 'Couldn’t create the summary. {message}', ja: '概要を作成できませんでした。{message}', 'zh-Hans': '无法创建摘要。{message}', vi: 'Không tạo được bản tóm tắt. {message}' },
  '점검하고 요약을 만드는 중…': { en: 'Checking and creating the summary…', ja: '確認して概要を作成中…', 'zh-Hans': '正在检查并创建摘要…', vi: 'Đang kiểm tra và tạo bản tóm tắt…' },
  '기록을 보관할 폴더를 고르세요': { en: 'Choose a folder to keep your notes in', ja: 'ノートを保管するフォルダーを選択', 'zh-Hans': '选择存放笔记的文件夹', vi: 'Chọn thư mục để lưu ghi chú' },
  '폴더 바꾸기…': { en: 'Change folder…', ja: 'フォルダーを変更…', 'zh-Hans': '更改文件夹…', vi: 'Đổi thư mục…' },
  '기본 위치로 되돌리기': { en: 'Reset to default location', ja: '標準の場所に戻す', 'zh-Hans': '恢复默认位置', vi: 'Đưa về vị trí mặc định' },
  '데이터베이스 {fileSize}': { en: 'Database {fileSize}', ja: 'データベース {fileSize}', 'zh-Hans': '数据库 {fileSize}', vi: 'Cơ sở dữ liệu {fileSize}' },
  '데이터 폴더가 {sharedFolder} 안에 있습니다. 두 컴퓨터에서 함께 열거나 앱을 켜 둔 채 동기화하면 기록이 사라질 수 있습니다. 기본 위치로 되돌리고 아래 ‘두 컴퓨터 맞추기’를 쓰세요.': {
    en: 'The data folder is inside {sharedFolder}. If you open it on two computers at once, or sync it while the app is open, notes can be lost. Reset it to the default location and use “Sync two computers” below.',
    ja: 'データフォルダーが{sharedFolder}の中にあります。2台のパソコンで同時に開いたり、アプリを開いたまま同期したりすると、ノートが失われることがあります。標準の場所に戻して、下の「2台のパソコンを同期」を使ってください。',
    'zh-Hans': '数据文件夹位于 {sharedFolder} 中。如果在两台电脑上同时打开，或在应用运行时同步，笔记可能会丢失。请恢复默认位置，并使用下方的“同步两台电脑”。',
    vi: 'Thư mục dữ liệu nằm trong {sharedFolder}. Nếu mở cùng lúc trên hai máy tính hoặc đồng bộ khi ứng dụng đang chạy, ghi chú có thể bị mất. Hãy đưa về vị trí mặc định và dùng “Đồng bộ hai máy tính” bên dưới.'
  },
  '여러 컴퓨터가 함께 쓰는 폴더입니다': { en: 'This folder is shared by several computers', ja: '複数のパソコンで共有しているフォルダーです', 'zh-Hans': '这是多台电脑共用的文件夹', vi: 'Đây là thư mục dùng chung cho nhiều máy tính' },
  '그래도 옮기기': { en: 'Move anyway', ja: 'このまま移動', 'zh-Hans': '仍然移动', vi: 'Vẫn di chuyển' },
  '다른 폴더 고르기': { en: 'Choose another folder', ja: '別のフォルダーを選択', 'zh-Hans': '选择其他文件夹', vi: 'Chọn thư mục khác' },
  '{service} 안에 있는 폴더입니다. 앱을 켜 둔 채 파일이 동기화되면 기록이 사라질 수 있습니다.': {
    en: 'This folder is inside {service}. If files sync while the app is open, notes can be lost.',
    ja: '{service}の中にあるフォルダーです。アプリを開いたままファイルが同期されると、ノートが失われることがあります。',
    'zh-Hans': '此文件夹位于 {service} 中。如果在应用运行时同步文件，笔记可能会丢失。',
    vi: 'Thư mục này nằm trong {service}. Nếu tệp được đồng bộ khi ứng dụng đang chạy, ghi chú có thể bị mất.'
  },
  '두 컴퓨터에서 같은 기록을 보려면 데이터 폴더는 그대로 두고 아래 ‘두 컴퓨터 맞추기’를 켜세요.': {
    en: 'To see the same notes on two computers, leave the data folder where it is and turn on “Sync two computers” below.',
    ja: '2台のパソコンで同じノートを見るには、データフォルダーはそのままにして、下の「2台のパソコンを同期」をオンにしてください。',
    'zh-Hans': '如需在两台电脑上查看相同的笔记，请保持数据文件夹不变，并开启下方的“同步两台电脑”。',
    vi: 'Để xem cùng ghi chú trên hai máy tính, hãy giữ nguyên thư mục dữ liệu và bật “Đồng bộ hai máy tính” bên dưới.'
  },
  '이 폴더에 이미 기록이 있습니다': { en: 'This folder already has notes', ja: 'このフォルダーにはすでにノートがあります', 'zh-Hans': '此文件夹中已有笔记', vi: 'Thư mục này đã có ghi chú' },
  '지금 기록으로 바꾸기': { en: 'Replace with current notes', ja: '現在のノートで置き換える', 'zh-Hans': '用当前笔记替换', vi: 'Thay bằng ghi chú hiện tại' },
  '이 폴더의 기록 쓰기': { en: 'Use this folder’s notes', ja: 'このフォルダーのノートを使う', 'zh-Hans': '使用此文件夹的笔记', vi: 'Dùng ghi chú của thư mục này' },
  '기록 {entries}개': { en: '{entries, plural, one {# note} other {# notes}}', ja: 'ノート{entries}件', 'zh-Hans': '{entries} 条笔记', vi: '{entries} ghi chú' },
  ', 마지막 수정 {friendlyTime}': { en: ', last edited: {friendlyTime}', ja: '、最終更新: {friendlyTime}', 'zh-Hans': '，最近修改：{friendlyTime}', vi: ', sửa gần nhất: {friendlyTime}' },
  '‘지금 기록으로 바꾸기’를 고르면 이 폴더에 있던 것은 지우지 않고 ‘Replaced_날짜’ 폴더로 옮겨 둡니다.': {
    en: 'If you choose “Replace with current notes”, what was in this folder isn’t deleted. It’s moved to a “Replaced_date” folder.',
    ja: '「現在のノートで置き換える」を選ぶと、このフォルダーにあったものは削除せず、「Replaced_日付」フォルダーに移します。',
    'zh-Hans': '选择“用当前笔记替换”后，此文件夹中原有的内容不会被删除，而是移到“Replaced_日期”文件夹。',
    vi: 'Nếu chọn “Thay bằng ghi chú hiện tại”, những gì có trong thư mục này không bị xóa mà được chuyển sang thư mục “Replaced_ngày”.'
  },
  '데이터를 옮기는 중': { en: 'Moving data', ja: 'データを移動中', 'zh-Hans': '正在移动数据', vi: 'Đang di chuyển dữ liệu' },
  '다시 시작하는 중': { en: 'Restarting', ja: '再起動中', 'zh-Hans': '正在重新启动', vi: 'Đang khởi động lại' },
  '새 폴더로 다시 시작합니다.': { en: 'The app will restart with the new folder.', ja: '新しいフォルダーで再起動します。', 'zh-Hans': '将使用新文件夹重新启动。', vi: 'Ứng dụng sẽ khởi động lại với thư mục mới.' },
  '끝날 때까지 앱을 끄지 마세요. 원래 폴더의 파일은 지우지 않습니다.': {
    en: 'Don’t quit the app until this finishes. Files in the original folder aren’t deleted.',
    ja: '終わるまでアプリを終了しないでください。元のフォルダーのファイルは削除しません。',
    'zh-Hans': '完成之前请勿退出应用。原文件夹中的文件不会被删除。',
    vi: 'Đừng thoát ứng dụng cho đến khi hoàn tất. Tệp trong thư mục cũ không bị xóa.'
  },
  '텍스트@@형식': { en: 'Text', ja: 'テキスト', 'zh-Hans': '纯文本', vi: 'Văn bản' },
  '기록 {n}개를 내보냈습니다.': { en: 'Exported {n, plural, one {# note} other {# notes}}.', ja: 'ノート{n}件をエクスポートしました。', 'zh-Hans': '已导出 {n} 条笔记。', vi: 'Đã xuất {n} ghi chú.' },
  '내보냈습니다.': { en: 'Exported.', ja: 'エクスポートしました。', 'zh-Hans': '已导出。', vi: 'Đã xuất.' },
  '내보낼 기록이 없습니다': { en: 'No notes to export', ja: 'エクスポートするノートがありません', 'zh-Hans': '没有要导出的笔记', vi: 'Không có ghi chú để xuất' },
  '내보내는 중…': { en: 'Exporting…', ja: 'エクスポート中…', 'zh-Hans': '正在导出…', vi: 'Đang xuất…' },
  '대상': { en: 'Notes', ja: '対象', 'zh-Hans': '范围', vi: 'Phạm vi' },
  '내보낼 대상': { en: 'Notes to export', ja: 'エクスポートの対象', 'zh-Hans': '导出范围', vi: 'Phạm vi xuất' },
  '고른 기록 {n}개': { en: '{n, plural, one {# selected note} other {# selected notes}}', ja: '選択したノート{n}件', 'zh-Hans': '已选 {n} 条笔记', vi: '{n} ghi chú đã chọn' },
  '지금 기록': { en: 'This note', ja: '現在のノート', 'zh-Hans': '当前笔记', vi: 'Ghi chú này' },
  '형식': { en: 'Format', ja: '形式', 'zh-Hans': '格式', vi: 'Định dạng' },
  '문서 모양': { en: 'Document style', ja: '文書のスタイル', 'zh-Hans': '文档样式', vi: 'Kiểu tài liệu' },
  '첨부 파일 포함': { en: 'Include attachments', ja: '添付ファイルを含める', 'zh-Hans': '包含附件', vi: 'Kèm tệp đính kèm' },
  '회의 녹음 넣기': { en: 'Include meeting recordings', ja: '会議の録音を含める', 'zh-Hans': '包含会议录音', vi: 'Kèm bản ghi âm cuộc họp' },
  '녹음 {n}개({size})를 녹음한 그대로 넣습니다. 받는 사람이 대화를 모두 들을 수 있습니다.': {
    en: 'Includes {n, plural, one {# recording} other {# recordings}} ({size}) as recorded. Whoever gets the file can hear the whole conversation.',
    ja: '録音{n}件({size})を録音したまま含めます。受け取った人は会話をすべて聞けます。',
    'zh-Hans': '包含 {n} 段录音（{size}），保持原样。收到文件的人可以听到全部对话。',
    vi: 'Kèm {n} bản ghi âm ({size}) nguyên trạng. Người nhận nghe được toàn bộ cuộc trò chuyện.'
  },
  '녹음 {n}개({size})를 넣지 않습니다. 대화가 든 파일이라 따로 고릅니다.': {
    en: 'Leaves out {n, plural, one {# recording} other {# recordings}} ({size}). They hold conversations, so you choose them separately.',
    ja: '録音{n}件({size})は含めません。会話が入ったファイルなので、別に選びます。',
    'zh-Hans': '不包含 {n} 段录音（{size}）。录音中有对话，因此需要单独选择。',
    vi: 'Không kèm {n} bản ghi âm ({size}). Vì tệp chứa cuộc trò chuyện nên cần chọn riêng.'
  },
  '속성 넣기': { en: 'Include properties', ja: 'プロパティを含める', 'zh-Hans': '包含属性', vi: 'Kèm thuộc tính' },
  '날짜, 프로젝트, 태그, 상태를 파일 맨 위에 YAML로 적습니다.': {
    en: 'Writes the date, project, tags, and status as YAML at the top of the file.',
    ja: '日付、プロジェクト、タグ、状態をファイルの先頭にYAMLで書きます。',
    'zh-Hans': '在文件开头以 YAML 写入日期、项目、标签和状态。',
    vi: 'Ghi ngày, dự án, thẻ và trạng thái dưới dạng YAML ở đầu tệp.'
  },
  '파일 하나로 합치기': { en: 'Merge into one file', ja: '1つのファイルにまとめる', 'zh-Hans': '合并为一个文件', vi: 'Gộp thành một tệp' },
  '프로젝트별 폴더로 나누기': { en: 'Separate folders by project', ja: 'プロジェクトごとにフォルダーを分ける', 'zh-Hans': '按项目分文件夹', vi: 'Chia thư mục theo dự án' },
  '내보내는 중': { en: 'Exporting', ja: 'エクスポート中', 'zh-Hans': '正在导出', vi: 'Đang xuất' },
  'DotMemo 데이터 폴더': { en: 'DotMemo data folder', ja: 'DotMemoのデータフォルダー', 'zh-Hans': 'DotMemo 数据文件夹', vi: 'Thư mục dữ liệu DotMemo' },
  '백업 파일': { en: 'Backup file', ja: 'バックアップファイル', 'zh-Hans': '备份文件', vi: 'Tệp sao lưu' },
  '데이터베이스 파일': { en: 'Database file', ja: 'データベースファイル', 'zh-Hans': '数据库文件', vi: 'Tệp cơ sở dữ liệu' },
  '프로젝트 {n}개': { en: '{n, plural, one {# project} other {# projects}}', ja: 'プロジェクト{n}件', 'zh-Hans': '{n} 个项目', vi: '{n} dự án' },
  '첨부 {n}개': { en: '{n, plural, one {# attachment} other {# attachments}}', ja: '添付ファイル{n}件', 'zh-Hans': '{n} 个附件', vi: '{n} tệp đính kèm' },
  '마지막 수정 {friendlyTime}': { en: 'Last edited: {friendlyTime}', ja: '最終更新: {friendlyTime}', 'zh-Hans': '最近修改：{friendlyTime}', vi: 'Sửa gần nhất: {friendlyTime}' },
  'DotMemo 데이터를 찾지 못했습니다. snotion.db가 있는 폴더나 백업 ZIP 파일을 고르세요.': {
    en: 'No DotMemo data was found. Choose a folder that contains snotion.db, or a backup ZIP file.',
    ja: 'DotMemoのデータが見つかりません。snotion.dbがあるフォルダーか、バックアップのZIPファイルを選んでください。',
    'zh-Hans': '找不到 DotMemo 数据。请选择包含 snotion.db 的文件夹，或备份 ZIP 文件。',
    vi: 'Không tìm thấy dữ liệu DotMemo. Hãy chọn thư mục có snotion.db hoặc tệp ZIP sao lưu.'
  },
  '지금 기록을 모두 바꿀까요?': { en: 'Replace all your current notes?', ja: '現在のノートをすべて置き換えますか?', 'zh-Hans': '要替换当前的全部笔记吗？', vi: 'Thay toàn bộ ghi chú hiện tại?' },
  '이 앱의 기록이 가져온 데이터로 모두 바뀝니다. 바꾸기 전에 지금 상태를 안전 백업으로 남깁니다.': {
    en: 'All notes in this app will be replaced with the imported data. Before that, the current state is saved as a safety backup.',
    ja: 'このアプリのノートはすべて、インポートするデータに置き換わります。置き換える前に、今の状態を安全バックアップとして残します。',
    'zh-Hans': '此应用中的笔记将全部替换为导入的数据。替换之前，会将当前状态保存为安全备份。',
    vi: 'Toàn bộ ghi chú trong ứng dụng này sẽ được thay bằng dữ liệu nhập vào. Trước khi thay, trạng thái hiện tại được lưu thành bản sao lưu an toàn.'
  },
  '이 컴퓨터에서 기존 데이터를 찾는 중…': { en: 'Looking for existing data on this computer…', ja: 'このパソコンにある既存のデータを検索中…', 'zh-Hans': '正在查找这台电脑上的现有数据…', vi: 'Đang tìm dữ liệu có sẵn trên máy tính này…' },
  'snotion.db가 있는 폴더를 고르세요': { en: 'Choose the folder that contains snotion.db', ja: 'snotion.dbがあるフォルダーを選択', 'zh-Hans': '选择包含 snotion.db 的文件夹', vi: 'Chọn thư mục có snotion.db' },
  '폴더에서 고르기<small>Windows에서는 보통 %AppData%\\SNotion입니다. 다른 컴퓨터에서 복사한 폴더도 됩니다.</small>': {
    en: 'Choose from folders<small>On Windows it’s usually %AppData%\\SNotion. A folder copied from another computer works too.</small>',
    ja: 'フォルダーから選択<small>Windowsでは通常 %AppData%\\SNotion です。別のパソコンからコピーしたフォルダーも使えます。</small>',
    'zh-Hans': '从文件夹选择<small>在 Windows 上通常是 %AppData%\\SNotion。也可以使用从其他电脑复制来的文件夹。</small>',
    vi: 'Chọn từ thư mục<small>Trên Windows thường là %AppData%\\SNotion. Thư mục sao chép từ máy tính khác cũng dùng được.</small>'
  },
  '백업 파일이나 snotion.db를 고르세요': { en: 'Choose a backup file or snotion.db', ja: 'バックアップファイルかsnotion.dbを選択', 'zh-Hans': '选择备份文件或 snotion.db', vi: 'Chọn tệp sao lưu hoặc snotion.db' },
  '파일에서 고르기<small>백업 파일 또는 snotion.db</small>': {
    en: 'Choose from files<small>A backup file or snotion.db</small>',
    ja: 'ファイルから選択<small>バックアップファイルまたはsnotion.db</small>',
    'zh-Hans': '从文件选择<small>备份文件或 snotion.db</small>',
    vi: 'Chọn từ tệp<small>Tệp sao lưu hoặc snotion.db</small>'
  },
  '가져오는 방법': { en: 'How to import', ja: 'インポートの方法', 'zh-Hans': '导入方式', vi: 'Cách nhập' },
  '지금 기록은 그대로 두고 없는 기록만 추가합니다.': {
    en: 'Keep current notes and add only the missing ones.',
    ja: '現在のノートはそのまま残し、ないノートだけを追加します。',
    'zh-Hans': '当前笔记保持不变，只添加缺少的笔记。',
    vi: 'Giữ nguyên ghi chú hiện tại, chỉ thêm những ghi chú còn thiếu.'
  },
  '지금 기록을 가져온 데이터로 바꿉니다. 바꾸기 전에 안전 백업을 만듭니다.': {
    en: 'Replace current notes with the imported data. A safety backup is made first.',
    ja: '現在のノートをインポートするデータに置き換えます。置き換える前に安全バックアップを作成します。',
    'zh-Hans': '用导入的数据替换当前笔记。替换之前会创建安全备份。',
    vi: 'Thay ghi chú hiện tại bằng dữ liệu nhập vào. Bản sao lưu an toàn được tạo trước khi thay.'
  },
  '이 데이터에는 앱 잠금이 설정되어 있습니다. 모두 바꾸면 기존 비밀번호로 잠금을 풀어야 합니다.': {
    en: 'This data has an app lock. If you replace everything, you’ll need its password to unlock the app.',
    ja: 'このデータにはアプリロックが設定されています。すべて置き換えると、元のパスワードでロックを解除する必要があります。',
    'zh-Hans': '此数据设有应用锁。全部替换后，需要用原来的密码解锁。',
    vi: 'Dữ liệu này có khóa ứng dụng. Nếu thay tất cả, bạn sẽ phải mở khóa bằng mật khẩu cũ.'
  },
  '원본 파일은 바꾸지 않습니다.': { en: 'The original files aren’t changed.', ja: '元のファイルは変更しません。', 'zh-Hans': '不会更改源文件。', vi: 'Tệp gốc không bị thay đổi.' },
  '가져오는 중': { en: 'Importing', ja: 'インポート中', 'zh-Hans': '正在导入', vi: 'Đang nhập' },
  '가져올 파일을 고르세요': { en: 'Choose files to import', ja: 'インポートするファイルを選択', 'zh-Hans': '选择要导入的文件', vi: 'Chọn tệp để nhập' },
  '파일 {n}개를 골랐습니다': { en: '{n, plural, one {# file} other {# files}} selected', ja: 'ファイル{n}件を選択しました', 'zh-Hans': '已选择 {n} 个文件', vi: 'Đã chọn {n} tệp' },
  '가져올 수 없는 파일 {skipped}개는 뺐습니다.': {
    en: 'Left out {skipped, plural, one {# file} other {# files}} that can’t be imported.',
    ja: 'インポートできないファイル{skipped}件は除きました。',
    'zh-Hans': '已排除 {skipped} 个无法导入的文件。',
    vi: 'Đã bỏ ra {skipped} tệp không nhập được.'
  },
  '넣을 프로젝트': { en: 'Add to project', ja: '追加先のプロジェクト', 'zh-Hans': '放入项目', vi: 'Đưa vào dự án' },
  '가져왔습니다': { en: 'Imported', ja: 'インポートしました', 'zh-Hans': '已导入', vi: 'Đã nhập' },
  '가져올 종류': { en: 'What to import', ja: 'インポートの種類', 'zh-Hans': '导入类型', vi: 'Loại dữ liệu cần nhập' },
  'DotMemo 데이터': { en: 'DotMemo data', ja: 'DotMemoのデータ', 'zh-Hans': 'DotMemo 数据', vi: 'Dữ liệu DotMemo' },
  '문서 파일': { en: 'Document files', ja: '文書ファイル', 'zh-Hans': '文档文件', vi: 'Tệp tài liệu' },
  '파일이나 폴더를 이 창에 끌어 놓아도 됩니다.': {
    en: 'You can also drag files or folders onto this window.',
    ja: 'ファイルやフォルダーをこのウィンドウにドラッグすることもできます。',
    'zh-Hans': '也可以将文件或文件夹拖到此窗口。',
    vi: 'Bạn cũng có thể kéo tệp hoặc thư mục vào cửa sổ này.'
  },
  'DotMemo 시작하기': { en: 'Get started with DotMemo', ja: 'DotMemoを始める', 'zh-Hans': '开始使用 DotMemo', vi: 'Bắt đầu với DotMemo' },
  '기록은 이 컴퓨터에만 저장되고 인터넷으로 나가지 않습니다.': {
    en: 'Your notes are saved only on this computer and never go out to the internet.',
    ja: 'ノートはこのパソコンにだけ保存され、インターネットには送信されません。',
    'zh-Hans': '笔记只保存在这台电脑上，不会发送到互联网。',
    vi: 'Ghi chú chỉ được lưu trên máy tính này và không gửi ra internet.'
  },
  '새로 시작<small>빈 수첩에서 시작합니다.</small>': {
    en: 'Start fresh<small>Begin with an empty notebook.</small>',
    ja: '新しく始める<small>白紙の手帳から始めます。</small>',
    'zh-Hans': '全新开始<small>从空白笔记本开始。</small>',
    vi: 'Bắt đầu mới<small>Bắt đầu với một cuốn sổ trống.</small>'
  },
  '기존 데이터 가져오기<small>S-Notion(예전 이름)의 폴더나 백업 파일이 있으면 고르세요.</small>': {
    en: 'Import existing data<small>Choose this if you have a folder or backup file from S-Notion (the old name).</small>',
    ja: '既存のデータをインポート<small>S-Notion（以前の名前）のフォルダーやバックアップファイルがあれば選んでください。</small>',
    'zh-Hans': '导入现有数据<small>如果有 S-Notion（旧名称）的文件夹或备份文件，请选择此项。</small>',
    vi: 'Nhập dữ liệu có sẵn<small>Chọn mục này nếu bạn có thư mục hoặc tệp sao lưu của S-Notion (tên cũ).</small>'
  },
  '새 기록을 만듭니다': { en: 'Create a new note', ja: '新しいノートを作成します', 'zh-Hans': '新建笔记', vi: 'Tạo ghi chú mới' },
  '제목이나 본문에 있는 말로 찾습니다': { en: 'Search by words in the title or body', ja: 'タイトルや本文の言葉で検索します', 'zh-Hans': '按标题或正文中的文字查找', vi: 'Tìm theo từ trong tiêu đề hoặc nội dung' },
  '일지에 ‘[] 내일 14시 업체 전화 >’라고 적고 Enter를 누르면 할 일 화면과 달력에 모입니다. 줄에 ‘#프로젝트 이름’을 적으면 그 프로젝트에도 모입니다': {
    en: 'Type “[] 12/28 14:00 Call the supplier >” in your journal and press Enter to add it to the Tasks page and the calendar. Write “#project name” on the line and it also gathers under that project',
    ja: '日誌に「[] 12/28 14:00 取引先に電話 >」と書いてEnterを押すと、タスク画面とカレンダーに表示されます。行に「#プロジェクト名」を書くと、そのプロジェクトにも集まります',
    'zh-Hans': '在日志中输入“[] 12/28 14:00 给供应商打电话 >”并按 Enter，就会汇总到待办页面和日历中。在行中写“#项目名称”，还会归入该项目',
    vi: 'Viết “[] 2027-01-15 14:00 Gọi nhà cung cấp >” trong nhật ký rồi nhấn Enter, việc đó sẽ có trong trang Việc cần làm và lịch. Ghi “#tên dự án” trên dòng thì việc cũng được gom vào dự án đó'
  },
  '한 주가 끝나면 끝낸 일과 정한 것을 모은 보고서 초안이 만들어져 있습니다': {
    en: 'At the end of each week, a draft report of your finished tasks and decisions is ready for you',
    ja: '1週間が終わると、完了したタスクと決定事項をまとめたレポートの下書きができています',
    'zh-Hans': '每周结束时，汇总已完成待办和决定事项的报告草稿就已备好',
    vi: 'Cuối mỗi tuần, bản nháp báo cáo tổng hợp việc đã xong và các quyết định đã có sẵn'
  },
  '준비되었습니다': { en: 'You’re all set', ja: '準備ができました', 'zh-Hans': '准备就绪', vi: 'Đã sẵn sàng' },
  '자동 백업<small>하루에 한 번 기록과 첨부를 데이터 폴더에 저장합니다. 최근 7개를 남기며, 설정의 ‘백업’에서 바꿀 수 있습니다.</small>': {
    en: 'Automatic backup<small>Saves notes and attachments in the data folder once a day. The latest 7 are kept, and you can change this under “Backup” in Settings.</small>',
    ja: '自動バックアップ<small>1日1回、ノートと添付ファイルをデータフォルダーに保存します。最新の7件を残し、設定の「バックアップ」で変更できます。</small>',
    'zh-Hans': '自动备份<small>每天一次将笔记和附件保存到数据文件夹。保留最近 7 份，可在设置的“备份”中更改。</small>',
    vi: 'Sao lưu tự động<small>Mỗi ngày một lần, lưu ghi chú và tệp đính kèm vào thư mục dữ liệu. Giữ 7 bản gần nhất, có thể thay đổi trong mục “Sao lưu” của Cài đặt.</small>'
  },
  '라이선스 전문을 저장했습니다.': { en: 'Full license texts saved.', ja: 'ライセンスの全文を保存しました。', 'zh-Hans': '已保存许可证全文。', vi: 'Đã lưu toàn văn giấy phép.' },
  '글 파일로 저장…': { en: 'Save as text file…', ja: 'テキストファイルに保存…', 'zh-Hans': '保存为文本文件…', vi: 'Lưu thành tệp văn bản…' },
  '이름이나 라이선스로 찾기': { en: 'Search by name or license', ja: '名前やライセンスで検索', 'zh-Hans': '按名称或许可证查找', vi: 'Tìm theo tên hoặc giấy phép' },
  '오픈소스 찾기': { en: 'Search open source', ja: 'オープンソースを検索', 'zh-Hans': '查找开源软件', vi: 'Tìm mã nguồn mở' },
  '‘{q}’에 맞는 것이 없습니다.': { en: 'Nothing matches “{q}”.', ja: '「{q}」に一致するものはありません。', 'zh-Hans': '没有与“{q}”匹配的内容。', vi: 'Không có gì khớp với “{q}”.' },
  ' · {inside}에 들어 있음': { en: ' · in {inside}', ja: ' · {inside}に同梱', 'zh-Hans': ' · 包含在 {inside} 中', vi: ' · nằm trong {inside}' },
  '{name} 라이선스': { en: '{name} license', ja: '{name}のライセンス', 'zh-Hans': '{name} 许可证', vi: 'Giấy phép của {name}' },
  '{inside}에 들어 있음': { en: 'In {inside}', ja: '{inside}に同梱', 'zh-Hans': '包含在 {inside} 中', vi: 'Nằm trong {inside}' },
  '브라우저로 전문 열기': { en: 'Open full text in browser', ja: 'ブラウザーで全文を開く', 'zh-Hans': '在浏览器中打开全文', vi: 'Mở toàn văn trong trình duyệt' },
  '지금 없음': { en: 'Missing now', ja: '現在はなし', 'zh-Hans': '当前没有', vi: 'Hiện không có' },
  '휴지통에 있음': { en: 'In Trash', ja: 'ゴミ箱にあり', 'zh-Hans': '在回收站中', vi: 'Trong Thùng rác' },
  '내용이 다름': { en: 'Different contents', ja: '内容が異なる', 'zh-Hans': '内容不同', vi: 'Nội dung khác' },
  '같음': { en: 'Same', ja: '同じ', 'zh-Hans': '相同', vi: 'Giống nhau' },
  '아이콘': { en: 'Icon', ja: 'アイコン', 'zh-Hans': '图标', vi: 'Biểu tượng' },
  '{names} 외 {rest}개가 다름': { en: 'Different: {names} and {rest} more', ja: '{names} ほか{rest}件が異なる', 'zh-Hans': '{names} 及另外 {rest} 项不同', vi: 'Khác: {names} và {rest} mục khác' },
  '{names}{이} 다름': { en: 'Different: {names}', ja: '{names}が異なる', 'zh-Hans': '{names}不同', vi: 'Khác: {names}' },
  '기록 {n}개를 되살렸습니다.': { en: 'Restored {n, plural, one {# note} other {# notes}}.', ja: 'ノート{n}件を復元しました。', 'zh-Hans': '已恢复 {n} 条笔记。', vi: 'Đã khôi phục {n} ghi chú.' },
  '첨부 {lostFiles}개는 파일이 없어 빠졌습니다.': {
    en: '{lostFiles, plural, one {# attachment was} other {# attachments were}} left out because of missing files.',
    ja: '添付ファイル{lostFiles}件は、ファイルがないため含まれていません。',
    'zh-Hans': '有 {lostFiles} 个附件因文件缺失而未能恢复。',
    vi: '{lostFiles} tệp đính kèm bị bỏ qua vì không còn tệp.'
  },
  '지금 없는 속성의 값 {lostValues}개는 빠졌습니다.': {
    en: '{lostValues, plural, one {# value was} other {# values were}} left out because the property no longer exists.',
    ja: '今はないプロパティの値{lostValues}件は含まれていません。',
    'zh-Hans': '有 {lostValues} 个值因属性已不存在而未能恢复。',
    vi: '{lostValues} giá trị bị bỏ qua vì thuộc tính không còn nữa.'
  },
  '되살린 기록을 휴지통으로 옮겼습니다.': { en: 'The restored notes were moved to Trash.', ja: '復元したノートをゴミ箱に移動しました。', 'zh-Hans': '已将恢复的笔记移到回收站。', vi: 'Đã chuyển ghi chú vừa khôi phục vào Thùng rác.' },
  '되살릴 기록을 고르세요': { en: 'Choose notes to restore', ja: '復元するノートを選んでください', 'zh-Hans': '请选择要恢复的笔记', vi: 'Chọn ghi chú cần khôi phục' },
  '되살리기': { en: 'Restore', ja: '復元', 'zh-Hans': '恢复', vi: 'Khôi phục' },
  '{friendlyTime} 백업입니다. 지금 있는 기록은 바뀌지 않습니다. 휴지통에 있거나 지금과 다른 기록은 백업 때의 내용, 태그, 속성으로 사본을 만듭니다.': {
    en: 'Backup time: {friendlyTime}. Your current notes won’t change. If a note is in Trash or differs from the current one, a copy is made with the contents, tags and properties from the backup.',
    ja: 'バックアップの日時: {friendlyTime}。今あるノートは変わりません。ゴミ箱にあるノートや現在と異なるノートは、バックアップ時の内容、タグ、プロパティでコピーを作成します。',
    'zh-Hans': '备份时间：{friendlyTime}。当前的笔记不会改变。对于在回收站中或与当前不同的笔记，会按备份时的内容、标签和属性创建副本。',
    vi: 'Thời điểm sao lưu: {friendlyTime}. Ghi chú hiện có không thay đổi. Với ghi chú nằm trong Thùng rác hoặc khác với hiện tại, một bản sao được tạo theo nội dung, thẻ và thuộc tính lúc sao lưu.'
  },
  '제목으로 찾기': { en: 'Search by title', ja: 'タイトルで検索', 'zh-Hans': '按标题查找', vi: 'Tìm theo tiêu đề' },
  '지금과 같은 기록도 보기': { en: 'Also show notes that match your current ones', ja: '現在と同じノートも表示', 'zh-Hans': '同时显示与当前相同的笔记', vi: 'Hiện cả ghi chú giống hiện tại' },
  '되살리는 중': { en: 'Restoring', ja: '復元中', 'zh-Hans': '正在恢复', vi: 'Đang khôi phục' },
  '백업을 읽는 중': { en: 'Reading the backup', ja: 'バックアップを読み込み中', 'zh-Hans': '正在读取备份', vi: 'Đang đọc bản sao lưu' },
  '찾는 제목이 없습니다': { en: 'No titles match', ja: '一致するタイトルがありません', 'zh-Hans': '没有匹配的标题', vi: 'Không có tiêu đề phù hợp' },
  '지금 기록과 다른 것이 없습니다': { en: 'Nothing differs from your current notes', ja: '現在のノートと異なるものはありません', 'zh-Hans': '没有与当前笔记不同的内容', vi: 'Không có gì khác với ghi chú hiện tại' },
  '백업에 기록이 없습니다': { en: 'The backup has no notes', ja: 'バックアップにノートがありません', 'zh-Hans': '备份中没有笔记', vi: 'Bản sao lưu không có ghi chú nào' },
  '찾은 기록 {n}개': { en: 'Found {n, plural, one {# note} other {# notes}}', ja: '見つかったノート{n}件', 'zh-Hans': '找到 {n} 条笔记', vi: 'Tìm thấy {n} ghi chú' },
  ' · 되살릴 수 있는 것 {n}개': { en: ' · {n} can be restored', ja: ' · 復元できるもの{n}件', 'zh-Hans': ' · 可恢复 {n} 条', vi: ' · khôi phục được {n}' },
  '{nameOf} 고르기': { en: 'Select {nameOf}', ja: '{nameOf}を選択', 'zh-Hans': '选择{nameOf}', vi: 'Chọn {nameOf}' },
  ' · 백업할 때 휴지통에 있었음': { en: ' · was in Trash when backed up', ja: ' · バックアップ時はゴミ箱の中', 'zh-Hans': ' · 备份时在回收站中', vi: ' · nằm trong Thùng rác khi sao lưu' },
  '내용 미리 보기': { en: 'Preview contents', ja: '内容のプレビュー', 'zh-Hans': '内容预览', vi: 'Xem trước nội dung' },
  '제목을 누르면 백업에 든 내용을 볼 수 있습니다.': {
    en: 'Click a title to see what’s in the backup.',
    ja: 'タイトルをクリックすると、バックアップに入っている内容を確認できます。',
    'zh-Hans': '点按标题可查看备份中的内容。',
    vi: 'Nhấn vào tiêu đề để xem nội dung trong bản sao lưu.'
  },
  '잠금 켜기': { en: 'Turn on lock', ja: 'ロックをオンにする', 'zh-Hans': '开启锁定', vi: 'Bật khóa' },
  '앱 잠금을 켰습니다. 앱을 시작할 때 비밀번호를 묻습니다.': {
    en: 'App lock is on. You’ll be asked for the password when the app starts.',
    ja: 'アプリロックをオンにしました。アプリの起動時にパスワードを確認します。',
    'zh-Hans': '已开启应用锁。启动应用时会要求输入密码。',
    vi: 'Đã bật khóa ứng dụng. Ứng dụng sẽ hỏi mật khẩu khi khởi động.'
  },
  '비밀번호 바꾸기': { en: 'Change password', ja: 'パスワードを変更', 'zh-Hans': '更改密码', vi: 'Đổi mật khẩu' },
  '비밀번호를 바꿨습니다.': { en: 'Password changed.', ja: 'パスワードを変更しました。', 'zh-Hans': '已更改密码。', vi: 'Đã đổi mật khẩu.' },
  '잠금 끄기': { en: 'Turn off lock', ja: 'ロックをオフにする', 'zh-Hans': '关闭锁定', vi: 'Tắt khóa' },
  '앱 잠금을 껐습니다.': { en: 'App lock is off.', ja: 'アプリロックをオフにしました。', 'zh-Hans': '已关闭应用锁。', vi: 'Đã tắt khóa ứng dụng.' },
  '비밀번호는 {MIN_PASSWORD}자 이상으로 입력하세요.': {
    en: 'Enter a password of at least {MIN_PASSWORD, plural, one {# character} other {# characters}}.',
    ja: 'パスワードは{MIN_PASSWORD}文字以上で入力してください。',
    'zh-Hans': '请输入至少 {MIN_PASSWORD} 个字符的密码。',
    vi: 'Hãy nhập mật khẩu có ít nhất {MIN_PASSWORD} ký tự.'
  },
  '새 비밀번호가 서로 다릅니다.': { en: 'The new passwords don’t match.', ja: '新しいパスワードが一致しません。', 'zh-Hans': '两次输入的新密码不一致。', vi: 'Hai mật khẩu mới không khớp nhau.' },
  '지금 비밀번호가 맞지 않습니다.': { en: 'The current password is wrong.', ja: '現在のパスワードが違います。', 'zh-Hans': '当前密码不正确。', vi: 'Mật khẩu hiện tại không đúng.' },
  '지금 비밀번호': { en: 'Current password', ja: '現在のパスワード', 'zh-Hans': '当前密码', vi: 'Mật khẩu hiện tại' },
  '새 비밀번호': { en: 'New password', ja: '新しいパスワード', 'zh-Hans': '新密码', vi: 'Mật khẩu mới' },
  '새 비밀번호 확인': { en: 'Confirm new password', ja: '新しいパスワード (確認)', 'zh-Hans': '确认新密码', vi: 'Xác nhận mật khẩu mới' },
  '‘{name}’ 서버의 허용을 취소했습니다.': { en: 'The server “{name}” is no longer allowed.', ja: 'サーバー「{name}」の許可を取り消しました。', 'zh-Hans': '已取消允许服务器“{name}”。', vi: 'Đã hủy cho phép máy chủ “{name}”.' },
  '허용한 서버가 없습니다.': { en: 'No servers are allowed.', ja: '許可したサーバーはありません。', 'zh-Hans': '没有已允许的服务器。', vi: 'Chưa cho phép máy chủ nào.' },
  '{name} 허용 취소': { en: 'Stop allowing {name}', ja: '{name}の許可を取り消す', 'zh-Hans': '取消允许 {name}', vi: 'Hủy cho phép {name}' },
  '허용 취소': { en: 'Stop allowing', ja: '許可を取り消す', 'zh-Hans': '取消允许', vi: 'Hủy cho phép' },
  '같은 내용 {n}줄': { en: '{n, plural, one {# identical line} other {# identical lines}}', ja: '同じ内容 {n}行', 'zh-Hans': '{n} 行相同内容', vi: '{n} dòng giống nhau' },
  '되돌렸습니다. 되돌리기 전 내용도 버전 기록에 남아 있습니다.': {
    en: 'You’ve gone back to that version. The contents from before are kept in the version history too.',
    ja: '元に戻しました。戻す前の内容も版の履歴に残っています。',
    'zh-Hans': '已恢复到该版本。恢复前的内容也保留在版本历史中。',
    vi: 'Đã quay về phiên bản đó. Nội dung trước khi quay về cũng còn trong lịch sử phiên bản.'
  },
  '버전 기록 — {title}': { en: 'Version history — {title}', ja: '版の履歴 — {title}', 'zh-Hans': '版本历史 — {title}', vi: 'Lịch sử phiên bản — {title}' },
  '남은 버전이 없습니다': { en: 'No saved versions', ja: '残っている版はありません', 'zh-Hans': '没有保存的版本', vi: 'Chưa có phiên bản nào' },
  '기록을 고치면 이전 내용이 자동으로 남습니다.': {
    en: 'When you edit a note, its earlier contents are saved automatically.',
    ja: 'ノートを編集すると、前の内容が自動で残ります。',
    'zh-Hans': '修改笔记后，之前的内容会自动保存。',
    vi: 'Khi bạn sửa ghi chú, nội dung trước đó được lưu tự động.'
  },
  '지금과 비교': { en: 'Compare with current', ja: '現在と比較', 'zh-Hans': '与当前比较', vi: 'So với hiện tại' },
  '이 버전 보기': { en: 'View this version', ja: 'この版を表示', 'zh-Hans': '查看此版本', vi: 'Xem phiên bản này' },
  '이 버전 뒤에 추가한 줄은 초록색, 지운 줄은 빨간색입니다.': {
    en: 'Lines added after this version are green, and deleted lines are red.',
    ja: 'この版より後に追加した行は緑、削除した行は赤です。',
    'zh-Hans': '此版本之后添加的行为绿色，删除的行为红色。',
    vi: 'Dòng thêm sau phiên bản này có màu xanh lá, dòng đã xóa có màu đỏ.'
  },
  '지금 내용과 같습니다.': { en: 'Same as the current contents.', ja: '現在の内容と同じです。', 'zh-Hans': '与当前内容相同。', vi: 'Giống với nội dung hiện tại.' },
  '알림을 띄우지 못했습니다.': { en: 'Couldn’t show the notification.', ja: '通知を表示できませんでした。', 'zh-Hans': '无法显示通知。', vi: 'Không hiện được thông báo.' },
  '시험 알림을 보냈습니다. 보이지 않으면 시스템 설정의 알림에서 DotMemo를 허용하세요.': {
    en: 'A test notification was sent. If you don’t see it, allow DotMemo under notifications in your system settings.',
    ja: 'テスト通知を送りました。表示されない場合は、システム設定の通知でDotMemoを許可してください。',
    'zh-Hans': '已发送测试通知。如果没有看到，请在系统设置的通知中允许 DotMemo。',
    vi: 'Đã gửi thông báo thử. Nếu không thấy, hãy cho phép DotMemo trong phần thông báo của cài đặt hệ thống.'
  },
  '시작 메뉴에 바로가기를 만들었습니다. 앱을 다시 켠 뒤 알림을 시험하세요.': {
    en: 'A shortcut was added to the Start menu. Restart the app, then test the notification.',
    ja: 'スタートメニューにショートカットを作成しました。アプリを開き直してから、通知をテストしてください。',
    'zh-Hans': '已在“开始”菜单中创建快捷方式。请重新打开应用，然后测试通知。',
    vi: 'Đã tạo lối tắt trong menu Start. Hãy mở lại ứng dụng rồi thử thông báo.'
  },
  '최근 오류': { en: 'Recent errors', ja: '最近のエラー', 'zh-Hans': '最近的错误', vi: 'Lỗi gần đây' },
  '상태를 복사했습니다.': { en: 'Status copied.', ja: '状態をコピーしました。', 'zh-Hans': '已复制状态。', vi: 'Đã sao chép trạng thái.' },
  '결과 복사': { en: 'Copy results', ja: '結果をコピー', 'zh-Hans': '复制结果', vi: 'Sao chép kết quả' },
  '알림 시험': { en: 'Test notification', ja: '通知をテスト', 'zh-Hans': '测试通知', vi: 'Thử thông báo' },
  '시작 메뉴에 바로가기 만들기': { en: 'Add shortcut to Start menu', ja: 'スタートメニューにショートカットを作成', 'zh-Hans': '在“开始”菜单中创建快捷方式', vi: 'Tạo lối tắt trong menu Start' },
  '로그 폴더 열기': { en: 'Open log folder', ja: 'ログフォルダーを開く', 'zh-Hans': '打开运行日志文件夹', vi: 'Mở thư mục log' },
  '두 컴퓨터에서 다르게 고친 것 {n}개를 사본으로 남겼습니다.': {
    en: '{n, plural, one {# note was} other {# notes were}} edited differently on two computers and kept as conflict copies.',
    ja: '2台のパソコンで別々に編集されたノート{n}件を、競合コピーとして残しました。',
    'zh-Hans': '有 {n} 条笔记在两台电脑上的修改不同，已保留为冲突副本。',
    vi: '{n} ghi chú được sửa khác nhau trên hai máy tính đã được giữ thành bản sao xung đột.'
  },
  '두 컴퓨터에서 다르게 고쳤습니다: {title}': {
    en: 'Edited differently on two computers: {title}',
    ja: '2台のパソコンで別々に編集されました: {title}',
    'zh-Hans': '在两台电脑上的修改不同：{title}',
    vi: 'Được sửa khác nhau trên hai máy tính: {title}'
  },
  '기록 {entries}개를 받았습니다.': { en: 'Received {entries, plural, one {# note} other {# notes}}.', ja: 'ノート{entries}件を受け取りました。', 'zh-Hans': '已接收 {entries} 条笔记。', vi: 'Đã nhận {entries} ghi chú.' },
  '{n}개는 양쪽 내용이 달라 나중에 고친 쪽을 쓰고, 다른 쪽은 버전 기록에 남겼습니다.': {
    en: '{n} differed between the two computers. The later edit is used, and the other one is kept in the version history.',
    ja: 'うち{n}件は2台で内容が異なるため、後で編集したほうを使い、もう一方は版の履歴に残しました。',
    'zh-Hans': '其中 {n} 条两边内容不同，已采用较晚修改的一方，另一方保留在版本历史中。',
    vi: 'Trong đó {n} ghi chú có nội dung khác nhau ở hai bên, nên bản sửa sau được dùng và bản còn lại được giữ trong lịch sử phiên bản.'
  },
  '기록 {n}개는 양쪽 내용이 달라 나중에 고친 쪽을 쓰고, 다른 쪽은 버전 기록에 남겼습니다.': {
    en: '{n, plural, one {# note} other {# notes}} differed between the two computers. The later edit is used, and the other one is kept in the version history.',
    ja: 'ノート{n}件は2台で内容が異なるため、後で編集したほうを使い、もう一方は版の履歴に残しました。',
    'zh-Hans': '有 {n} 条笔记两边内容不同，已采用较晚修改的一方，另一方保留在版本历史中。',
    vi: '{n} ghi chú có nội dung khác nhau ở hai bên, nên bản sửa sau được dùng và bản còn lại được giữ trong lịch sử phiên bản.'
  },
  '두 컴퓨터 맞추기가 멈췄습니다. {message}': {
    en: 'Sync between the two computers has stopped. {message}',
    ja: '2台のパソコンの同期が止まりました。{message}',
    'zh-Hans': '两台电脑的同步已停止。{message}',
    vi: 'Đồng bộ hai máy tính đã dừng. {message}'
  },
  ' 올리지 못한 변경이 {pending}개 있습니다.': {
    en: ' {pending, plural, one {# change hasn’t} other {# changes haven’t}} been uploaded.',
    ja: 'アップロードできていない変更が{pending}件あります。',
    'zh-Hans': '有 {pending} 个更改未能上传。',
    vi: ' Còn {pending} thay đổi chưa tải lên được.'
  },
  ' 마지막으로 맞춘 때: {dayTime}': { en: ' Last synced: {dayTime}', ja: '最後の同期: {dayTime}', 'zh-Hans': '最近一次同步：{dayTime}', vi: ' Lần đồng bộ gần nhất: {dayTime}' },
  '설정 열기': { en: 'Open settings', ja: '設定を開く', 'zh-Hans': '打开设置', vi: 'Mở cài đặt' },
  '맞추는 중입니다.': { en: 'Syncing now.', ja: '同期しています。', 'zh-Hans': '正在同步。', vi: 'Đang đồng bộ.' },
  '다른 컴퓨터의 파일이 아직 다 도착하지 않았습니다. 도착하면 이어서 맞춥니다.': {
    en: 'Not all files from the other computer have arrived yet. Syncing continues when they do.',
    ja: '別のパソコンのファイルがまだすべて届いていません。届いたら続けて同期します。',
    'zh-Hans': '其他电脑的文件尚未全部送达。送达后将继续同步。',
    vi: 'Tệp từ máy tính khác chưa đến đủ. Khi tệp đến, việc đồng bộ sẽ tiếp tục.'
  },
  '{friendlyTime}에 맞췄습니다.': { en: 'Last synced: {friendlyTime}.', ja: '最後の同期: {friendlyTime}。', 'zh-Hans': '最近一次同步：{friendlyTime}。', vi: 'Lần đồng bộ gần nhất: {friendlyTime}.' },
  '곧 맞춥니다.': { en: 'Syncing will start soon.', ja: 'まもなく同期します。', 'zh-Hans': '即将同步。', vi: 'Sắp đồng bộ.' },
  '이름을 모르는 컴퓨터': { en: 'Unnamed computer', ja: '名前の分からないパソコン', 'zh-Hans': '名称未知的电脑', vi: 'Máy tính không rõ tên' },
  '{title} {n}개': { en: '{title} ({n})', ja: '{title} ({n}件)', 'zh-Hans': '{title}（{n} 个）', vi: '{title} ({n})' },
  '그 컴퓨터가 올리던 것 가운데 폴더에 오지 않은 것이 있습니다. 동기화가 늦는 것이면 기다리고, 켤 수 있으면 켜서 맞춘 뒤에 빼세요.': {
    en: 'Some of what that computer was uploading hasn’t reached the folder. If syncing is just slow, wait for it. If you can still turn that computer on, let it finish syncing before you remove it.',
    ja: 'そのパソコンがアップロードしていたもののうち、フォルダーに届いていないものがあります。同期が遅れているだけなら待ってください。電源を入れられるなら、起動して同期を終えてから外してください。',
    'zh-Hans': '那台电脑正在上传的内容中，有一部分尚未到达文件夹。如果只是同步较慢，请等待；如果还能开机，请先开机完成同步，再移除它。',
    vi: 'Một số thứ máy tính đó đang tải lên chưa đến được thư mục. Nếu chỉ do đồng bộ chậm, hãy đợi. Nếu còn bật được máy đó, hãy bật lên và đồng bộ xong rồi mới gỡ bỏ.'
  },
  '파일이 오지 않은 첨부': { en: 'Attachments whose files haven’t arrived', ja: 'ファイルが届いていない添付ファイル', 'zh-Hans': '文件尚未送达的附件', vi: 'Tệp đính kèm chưa đến nơi' },
  '저장된 자리가 올바르지 않아 받을 수 없는 첨부': {
    en: 'Attachments that can’t be received because their saved location isn’t valid',
    ja: '保存場所が正しくないため受け取れない添付ファイル',
    'zh-Hans': '因保存位置不正确而无法接收的附件',
    vi: 'Tệp đính kèm không nhận được vì vị trí lưu không hợp lệ'
  },
  '읽을 수 없는 변경 묶음 {batches}개. 무엇이 들어 있는지는 알 수 없습니다.': {
    en: '{batches, plural, one {# batch} other {# batches}} of changes can’t be read. There’s no way to tell what’s in them.',
    ja: '読み取れない変更のまとまりが{batches}件あります。何が入っているかは分かりません。',
    'zh-Hans': '有 {batches} 批更改无法读取，无法得知其中的内容。',
    vi: 'Có {batches} gói thay đổi không đọc được. Không thể biết trong đó có gì.'
  },
  '오지 않은 변경이 더 있었을 수 있습니다.': { en: 'There may be more changes that never arrived.', ja: '届いていない変更がほかにもあった可能性があります。', 'zh-Hans': '可能还有其他未送达的更改。', vi: 'Có thể còn những thay đổi khác chưa đến.' },
  '오지 않은 변경이 있었을 수 있습니다. 무엇인지는 알 수 없습니다.': {
    en: 'Some changes may never have arrived. There’s no way to tell what they were.',
    ja: '届いていない変更があった可能性があります。それが何かは分かりません。',
    'zh-Hans': '可能有未送达的更改，但无法得知是什么。',
    vi: 'Có thể có những thay đổi chưa đến. Không thể biết đó là gì.'
  },
  '켤 수 없으면 이것만 버리고 뺍니다. 폴더에 있는 것은 이 컴퓨터가 넘겨받습니다. 고친 첨부가 오지 않았으면, 고치기 전 파일이 있을 때 그것을 남깁니다.': {
    en: 'If you can’t turn it on, only these are discarded when you remove it. This computer takes over what’s already in the folder. If an edited attachment didn’t arrive, the file from before the edit is kept when there is one.',
    ja: '電源を入れられない場合は、これらだけを破棄して外します。フォルダーにあるものは、このパソコンが引き継ぎます。編集した添付ファイルが届いていないときは、編集前のファイルがあればそれを残します。',
    'zh-Hans': '如果无法开机，将只放弃这些内容并移除那台电脑。文件夹中已有的内容由这台电脑接管。如果修改后的附件未送达，且有修改前的文件，则保留修改前的文件。',
    vi: 'Nếu không bật được máy, chỉ những thứ này bị bỏ khi gỡ máy ra. Những gì đã có trong thư mục sẽ do máy tính này tiếp quản. Nếu tệp đính kèm đã sửa chưa đến, tệp trước khi sửa được giữ lại nếu còn.'
  },
  '나중에 그 컴퓨터에서 다시 맞추면 버린 것도 돌아옵니다.': {
    en: 'If that computer syncs again later, what was discarded comes back too.',
    ja: '後でそのパソコンがもう一度同期すると、破棄したものも戻ります。',
    'zh-Hans': '那台电脑以后再次同步时，放弃的内容也会恢复。',
    vi: 'Nếu sau này máy tính đó đồng bộ lại, những thứ đã bỏ cũng sẽ quay về.'
  },
  ' 받을 수 없는 첨부는 돌아오지 않으니, 그 컴퓨터에서 파일을 따로 옮기세요.': {
    en: ' Attachments that can’t be received won’t come back, so move those files from that computer yourself.',
    ja: '受け取れない添付ファイルは戻らないので、そのパソコンからファイルを別に移してください。',
    'zh-Hans': '无法接收的附件不会恢复，请从那台电脑上另行转移文件。',
    vi: ' Tệp đính kèm không nhận được sẽ không quay về, vì vậy hãy tự chuyển các tệp đó từ máy kia.'
  },
  ' 그 컴퓨터가 올리다 멈춘 뒤라, 그 컴퓨터에만 남은 기록이 있을 수 있습니다.': {
    en: ' That computer stopped partway through uploading, so it may have notes that exist only there.',
    ja: 'そのパソコンはアップロードの途中で止まったため、そこにだけ残っているノートがあるかもしれません。',
    'zh-Hans': '那台电脑在上传途中停止，可能有只保留在那台电脑上的笔记。',
    vi: ' Máy tính đó đã dừng khi đang tải lên dở, nên có thể có ghi chú chỉ còn trên máy đó.'
  },
  '{peerName}: 맞추는 컴퓨터에서 뺐습니다.{more}': {
    en: '{peerName}: removed from the synced computers.{more}',
    ja: '{peerName}: 同期するパソコンから外しました。{more}',
    'zh-Hans': '{peerName}：已从同步的电脑中移除。{more}',
    vi: '{peerName}: đã gỡ khỏi các máy tính đồng bộ.{more}'
  },
  '이 컴퓨터를 뺄까요?': { en: 'Remove this computer?', ja: 'このパソコンを外しますか?', 'zh-Hans': '要移除该电脑吗？', vi: 'Gỡ bỏ máy tính này?' },
  '빼는 중…': { en: 'Removing…', ja: '外しています…', 'zh-Hans': '正在移除…', vi: 'Đang gỡ bỏ…' },
  '버리고 빼기': { en: 'Discard and remove', ja: '破棄して外す', 'zh-Hans': '放弃并移除', vi: 'Bỏ và gỡ máy' },
  '빼기': { en: 'Remove', ja: '外す', 'zh-Hans': '移除', vi: 'Gỡ bỏ' },
  '마지막 변경: {dayTime}': { en: 'Last change: {dayTime}', ja: '最後の変更: {dayTime}', 'zh-Hans': '最近一次更改：{dayTime}', vi: 'Thay đổi gần nhất: {dayTime}' },
  '아직 맞추기를 끝내지 않았거나, 빼다가 만 컴퓨터입니다.': {
    en: 'This computer hasn’t finished syncing yet, or its removal was interrupted.',
    ja: 'まだ同期を終えていないか、外す途中で止まったパソコンです。',
    'zh-Hans': '该电脑尚未完成同步，或移除过程中断。',
    vi: 'Máy tính này chưa đồng bộ xong, hoặc việc gỡ bỏ bị dừng giữa chừng.'
  },
  '함께 보는 폴더에서 그 컴퓨터의 자리만 지웁니다. 그 컴퓨터에서 받은 기록과 첨부는 이 컴퓨터에 그대로 있고, 폴더에도 이 컴퓨터가 대신 올립니다.': {
    en: 'This deletes only that computer’s place in the shared folder. Notes and attachments received from it stay on this computer, and this computer uploads them to the folder instead.',
    ja: '共有フォルダーから、そのパソコンの場所だけを削除します。そのパソコンから受け取ったノートと添付ファイルはこのパソコンにそのまま残り、フォルダーにはこのパソコンが代わりにアップロードします。',
    'zh-Hans': '只删除共用文件夹中属于那台电脑的位置。从那台电脑接收的笔记和附件仍保留在这台电脑上，并由这台电脑代为上传到文件夹。',
    vi: 'Chỉ xóa chỗ của máy tính đó trong thư mục chung. Ghi chú và tệp đính kèm đã nhận từ máy đó vẫn còn trên máy tính này, và máy tính này sẽ tải chúng lên thư mục thay cho máy kia.'
  },
  '그 컴퓨터 안의 기록은 지우지 않습니다. 그 컴퓨터에서 다시 맞추면 목록에 다시 나타나고, 그동안 고친 것도 합칩니다.': {
    en: 'Notes on that computer aren’t deleted. If it syncs again, it reappears in the list and anything edited in the meantime is merged.',
    ja: 'そのパソコンの中のノートは削除しません。そのパソコンでもう一度同期すると一覧に再び表示され、その間に編集した内容も統合します。',
    'zh-Hans': '不会删除那台电脑中的笔记。如果那台电脑再次同步，它会重新出现在列表中，期间的修改也会合并。',
    vi: 'Ghi chú trong máy tính đó không bị xóa. Nếu máy đó đồng bộ lại, nó sẽ xuất hiện lại trong danh sách và những gì đã sửa trong thời gian đó cũng được gộp vào.'
  },
  '더는 쓰지 않는 컴퓨터만 빼세요. 켜져 있으면 그 컴퓨터에서 ‘지금 맞추기’를 누르고, 끝나면 맞추기를 끄세요.': {
    en: 'Remove only computers you no longer use. If it’s turned on, choose “Sync now” on that computer, and turn off sync when it finishes.',
    ja: 'もう使わないパソコンだけを外してください。起動している場合は、そのパソコンで「今すぐ同期」を押し、終わったら同期をオフにしてください。',
    'zh-Hans': '请只移除不再使用的电脑。如果那台电脑开着，请在上面点按“立即同步”，完成后关闭同步。',
    vi: 'Chỉ gỡ bỏ máy tính không còn dùng nữa. Nếu máy đó đang bật, hãy chọn “Đồng bộ ngay” trên máy đó, xong thì tắt đồng bộ.'
  },
  '나중에 다시 쓰려면 먼저 DotMemo를 업데이트하세요. 5.12.3까지의 버전은 그사이 지운 기록을 되살릴 수 있습니다.': {
    en: 'To use it again later, update DotMemo on it first. Versions up to 5.12.3 can bring back notes that were deleted in the meantime.',
    ja: '後でまた使う場合は、先にDotMemoを更新してください。5.12.3までのバージョンでは、その間に削除したノートが復活することがあります。',
    'zh-Hans': '以后如需重新使用，请先更新 DotMemo。5.12.3 及更早版本可能会让期间删除的笔记重新出现。',
    vi: 'Nếu sau này muốn dùng lại, hãy cập nhật DotMemo trước. Các phiên bản đến 5.12.3 có thể làm ghi chú đã xóa trong thời gian đó xuất hiện lại.'
  },
  '두 컴퓨터가 함께 보는 폴더를 고르세요': { en: 'Choose a folder that both computers can see', ja: '2台のパソコンで共有するフォルダーを選択', 'zh-Hans': '选择两台电脑共用的文件夹', vi: 'Chọn thư mục mà cả hai máy tính cùng thấy' },
  '두 컴퓨터 맞추기를 켰습니다.': { en: 'Sync between two computers is on.', ja: '2台のパソコンの同期をオンにしました。', 'zh-Hans': '已开启两台电脑的同步。', vi: 'Đã bật đồng bộ hai máy tính.' },
  '두 컴퓨터 맞추기를 다시 켰습니다.': { en: 'Sync between two computers is back on.', ja: '2台のパソコンの同期をもう一度オンにしました。', 'zh-Hans': '已重新开启两台电脑的同步。', vi: 'Đã bật lại đồng bộ hai máy tính.' },
  '꺼져 있습니다. 다시 켜면 그동안 바뀐 것부터 이어서 맞춥니다.': {
    en: 'Sync is off. When you turn it on again, it picks up from what changed in the meantime.',
    ja: 'オフになっています。もう一度オンにすると、その間に変わったところから同期を続けます。',
    'zh-Hans': '同步已关闭。重新开启后，会从期间的更改开始继续同步。',
    vi: 'Đang tắt. Khi bật lại, việc đồng bộ sẽ tiếp tục từ những thay đổi trong thời gian đó.'
  },
  '다시 켜기': { en: 'Turn on again', ja: 'もう一度オンにする', 'zh-Hans': '重新开启', vi: 'Bật lại' },
  '다른 폴더 고르기…': { en: 'Choose another folder…', ja: '別のフォルダーを選択…', 'zh-Hans': '选择其他文件夹…', vi: 'Chọn thư mục khác…' },
  '함께 볼 폴더 고르기…': { en: 'Choose shared folder…', ja: '共有フォルダーを選択…', 'zh-Hans': '选择共用文件夹…', vi: 'Chọn thư mục chung…' },
  ' 올릴 변경 {pending}건': { en: ' {pending, plural, one {# change} other {# changes}} to upload', ja: 'アップロードする変更{pending}件', 'zh-Hans': '待上传的更改 {pending} 个', vi: ' {pending} thay đổi cần tải lên' },
  '함께 쓰는 컴퓨터': { en: 'Synced computers', ja: '同期するパソコン', 'zh-Hans': '同步的电脑', vi: 'Các máy tính đồng bộ' },
  '마지막 변경 {friendlyTime}': { en: 'Last change: {friendlyTime}', ja: '最後の変更: {friendlyTime}', 'zh-Hans': '最近一次更改：{friendlyTime}', vi: 'Thay đổi gần nhất: {friendlyTime}' },
  '처음 맞추는 중': { en: 'Syncing for the first time', ja: '初回の同期中', 'zh-Hans': '正在进行首次同步', vi: 'Đang đồng bộ lần đầu' },
  '빼기: {peerName}': { en: 'Remove {peerName}', ja: '{peerName}を外す', 'zh-Hans': '移除 {peerName}', vi: 'Gỡ bỏ {peerName}' },
  '아직 이 컴퓨터뿐입니다. 다른 컴퓨터의 DotMemo에서도 같은 폴더를 고르세요.': {
    en: 'Only this computer so far. Choose the same folder in DotMemo on your other computer too.',
    ja: 'まだこのパソコンだけです。別のパソコンのDotMemoでも同じフォルダーを選んでください。',
    'zh-Hans': '目前只有这台电脑。请在另一台电脑的 DotMemo 中也选择同一文件夹。',
    vi: 'Hiện chỉ có máy tính này. Hãy chọn cùng thư mục trong DotMemo trên máy tính kia.'
  },
  '다르게 고쳐 사본으로 남긴 것': { en: 'Edited differently and kept as conflict copies', ja: '別々に編集されたため競合コピーとして残したもの', 'zh-Hans': '因修改不同而保留的冲突副本', vi: 'Được sửa khác nhau nên giữ thành bản sao xung đột' },
  '다시 잇기…': { en: 'Reconnect…', ja: '再接続…', 'zh-Hans': '重新连接…', vi: 'Kết nối lại…' },
  '지금 맞추기': { en: 'Sync now', ja: '今すぐ同期', 'zh-Hans': '立即同步', vi: 'Đồng bộ ngay' },
  '이어서 맞추기': { en: 'Resume sync', ja: '同期を再開', 'zh-Hans': '继续同步', vi: 'Tiếp tục đồng bộ' },
  '이 폴더의 기록과 맞추기': { en: 'Sync with the notes in this folder', ja: 'このフォルダーのノートと同期', 'zh-Hans': '与此文件夹中的笔记同步', vi: 'Đồng bộ với ghi chú trong thư mục này' },
  '이 폴더로 맞추기': { en: 'Sync using this folder', ja: 'このフォルダーで同期', 'zh-Hans': '使用此文件夹同步', vi: 'Đồng bộ bằng thư mục này' },
  '맞추는 중…': { en: 'Syncing…', ja: '同期中…', 'zh-Hans': '正在同步…', vi: 'Đang đồng bộ…' },
  '맞추기': { en: 'Sync', ja: '同期', 'zh-Hans': '同步', vi: 'Đồng bộ' },
  '끄기 전에 맞추던 폴더입니다. 그동안 바뀐 것부터 이어서 맞춥니다.': {
    en: 'This is the folder you synced with before turning sync off. It picks up from what changed in the meantime.',
    ja: 'オフにする前に同期していたフォルダーです。その間に変わったところから同期を続けます。',
    'zh-Hans': '这是关闭同步前使用的文件夹。将从期间的更改开始继续同步。',
    vi: 'Đây là thư mục đã dùng để đồng bộ trước khi tắt. Việc đồng bộ sẽ tiếp tục từ những thay đổi trong thời gian đó.'
  },
  '{map}의 기록과 이 컴퓨터의 기록을 합칩니다. 같은 기록의 내용이 다르면 나중에 고친 쪽을 쓰고 다른 쪽은 버전 기록에 남깁니다.': {
    en: 'Notes from {map} and this computer will be merged. If the same note differs, the later edit is used and the other one is kept in the version history.',
    ja: '{map}のノートとこのパソコンのノートを統合します。同じノートの内容が異なる場合は、後で編集したほうを使い、もう一方は版の履歴に残します。',
    'zh-Hans': '将合并 {map} 的笔记与这台电脑的笔记。如果同一条笔记内容不同，采用较晚修改的一方，另一方保留在版本历史中。',
    vi: 'Ghi chú của {map} và của máy tính này sẽ được gộp lại. Nếu cùng một ghi chú có nội dung khác nhau, bản sửa sau được dùng và bản còn lại được giữ trong lịch sử phiên bản.'
  },
  '한쪽에서만 지운 기록은 다시 생길 수 있습니다. 따로 만든 같은 이름의 프로젝트는 합쳐지지 않습니다.': {
    en: 'Notes deleted on only one side may come back. Projects with the same name that were created separately aren’t merged.',
    ja: '片方だけで削除したノートは、再び現れることがあります。別々に作成した同じ名前のプロジェクトは統合されません。',
    'zh-Hans': '只在一边删除的笔记可能会重新出现。分别创建的同名项目不会合并。',
    vi: 'Ghi chú chỉ bị xóa ở một bên có thể xuất hiện lại. Các dự án trùng tên nhưng được tạo riêng sẽ không được gộp.'
  },
  '이 컴퓨터의 기록을 폴더에 올립니다. 그다음 다른 컴퓨터에서도 같은 폴더를 고르세요.': {
    en: 'This computer’s notes will be uploaded to the folder. After that, choose the same folder on your other computer.',
    ja: 'このパソコンのノートをフォルダーにアップロードします。そのあと、別のパソコンでも同じフォルダーを選んでください。',
    'zh-Hans': '将把这台电脑的笔记上传到文件夹。之后请在另一台电脑上也选择同一文件夹。',
    vi: 'Ghi chú của máy tính này sẽ được tải lên thư mục. Sau đó, hãy chọn cùng thư mục trên máy tính kia.'
  },
  '동기화 프로그램이나 네트워크 폴더로 보이지 않습니다. 다른 컴퓨터에서도 이 폴더가 보이는지 확인하세요.': {
    en: 'This doesn’t look like a sync program’s folder or a network folder. Check that your other computer can see it too.',
    ja: '同期プログラムやネットワークのフォルダーではないようです。別のパソコンからもこのフォルダーが見えるか確認してください。',
    'zh-Hans': '这似乎不是同步程序的文件夹或网络文件夹。请检查另一台电脑是否也能看到此文件夹。',
    vi: 'Đây có vẻ không phải thư mục của chương trình đồng bộ hay thư mục mạng. Hãy kiểm tra xem máy tính kia có thấy thư mục này không.'
  },
  '시작하기 전에 지금 데이터를 백업합니다. 폴더에 올리는 파일은 암호화하지 않으므로, 폴더를 볼 수 있는 사람은 기록도 볼 수 있습니다.': {
    en: 'Your current data is backed up before syncing starts. Files uploaded to the folder aren’t encrypted, so anyone who can see the folder can also see your notes.',
    ja: '始める前に、現在のデータをバックアップします。フォルダーにアップロードするファイルは暗号化しないため、フォルダーを見られる人はノートも見られます。',
    'zh-Hans': '开始之前会备份当前数据。上传到文件夹的文件不加密，能查看该文件夹的人也能看到笔记。',
    vi: 'Dữ liệu hiện tại được sao lưu trước khi bắt đầu. Tệp tải lên thư mục không được mã hóa, nên ai xem được thư mục cũng xem được ghi chú.'
  },
  '두 컴퓨터 맞추기를 끌까요?': { en: 'Turn off sync between two computers?', ja: '2台のパソコンの同期をオフにしますか?', 'zh-Hans': '要关闭两台电脑的同步吗？', vi: 'Tắt đồng bộ hai máy tính?' },
  '이 컴퓨터의 기록과 폴더에 올린 파일은 그대로 남습니다. 다시 켜면 그동안 바뀐 것부터 이어서 맞춥니다.': {
    en: 'Notes on this computer and files uploaded to the folder stay as they are. When you turn sync on again, it picks up from what changed in the meantime.',
    ja: 'このパソコンのノートと、フォルダーにアップロードしたファイルはそのまま残ります。もう一度オンにすると、その間に変わったところから同期を続けます。',
    'zh-Hans': '这台电脑的笔记和已上传到文件夹的文件保持不变。重新开启后，会从期间的更改开始继续同步。',
    vi: 'Ghi chú trên máy tính này và tệp đã tải lên thư mục vẫn giữ nguyên. Khi bật lại, việc đồng bộ sẽ tiếp tục từ những thay đổi trong thời gian đó.'
  }
} as const satisfies TextTable
