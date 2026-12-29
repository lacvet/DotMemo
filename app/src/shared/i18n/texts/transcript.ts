/** 녹음에서 말 찾기의 화면 글. 설계(design-5.27/글.json)의 것이다 */
import type { TextTable } from '.'

export default {
  '받아쓰기를 마쳤습니다.': {
    en: 'Transcription finished.',
    ja: '文字起こしが終わりました。',
    'zh-Hans': '转写完成。',
    vi: 'Đã chép lời xong.'
  },
  '회의 녹음 받아쓰기 음성 인식 모델 파일 말 찾기': {
    en: 'meeting recording transcription speech recognition model file find words',
    ja: '会議の録音 文字起こし 音声認識 モデル ファイル 言葉を探す',
    'zh-Hans': '会议录音 转写 语音识别 模型 文件 查找词语',
    vi: 'ghi âm cuộc họp chép lời nhận dạng giọng nói mô hình tệp tìm lời nói'
  },
  '고른 파일을 읽지 못했습니다. 다시 고르세요.': {
    en: 'Couldn’t read the file you chose. Choose it again.',
    ja: '選んだファイルを読み込めませんでした。もう一度選んでください。',
    'zh-Hans': '无法读取所选文件。请重新选择。',
    vi: 'Không đọc được tệp đã chọn. Hãy chọn lại.'
  },
  '파일을 이 컴퓨터에 두지 못했습니다. 다시 고르세요.': {
    en: 'Couldn’t save the file on this computer. Choose it again.',
    ja: 'ファイルをこのパソコンに保存できませんでした。もう一度選んでください。',
    'zh-Hans': '无法将文件保存到此电脑。请重新选择。',
    vi: 'Không lưu được tệp vào máy tính này. Hãy chọn lại.'
  },
  '받아쓰기@@단추': {
    en: 'Transcribe',
    ja: '文字起こし',
    'zh-Hans': '转写',
    vi: 'Chép lời'
  },
  '말 찾기': {
    en: 'Find words',
    ja: '言葉を探す',
    'zh-Hans': '查找词语',
    vi: 'Tìm lời nói'
  },
  '녹음에서 말 찾기': {
    en: 'Find words in recordings',
    ja: '録音の言葉を探す',
    'zh-Hans': '在录音中查找词语',
    vi: 'Tìm lời nói trong bản ghi âm'
  },
  '받아쓴 글': {
    en: 'Transcript',
    ja: '文字起こし',
    'zh-Hans': '转写文字',
    vi: 'Bản chép lời'
  },
  '받아쓴 글 메뉴': {
    en: 'Transcript menu',
    ja: '文字起こしのメニュー',
    'zh-Hans': '转写文字菜单',
    vi: 'Menu bản chép lời'
  },
  '컴퓨터가 받아쓴 글이라 틀린 곳이 있습니다. 숫자, 날짜, 이름은 줄을 눌러 다시 들어 확인하세요.': {
    en: 'A computer wrote this, so parts of it are wrong. For numbers, dates, and names, click the line and listen again.',
    ja: 'コンピューターが文字に起こしたもので、間違いがあります。数字、日付、名前は行を押して聞き直してください。',
    'zh-Hans': '这是电脑转写的文字，其中有错误。数字、日期和姓名请点击该行重新收听确认。',
    vi: 'Máy tính chép lời nên có chỗ sai. Với số, ngày tháng và tên, hãy nhấn vào dòng để nghe lại.'
  },
  '컴퓨터가 받아쓴 글이라 틀린 곳이 있습니다. 소리가 없어 확인할 수 없습니다.': {
    en: 'A computer wrote this, so parts of it are wrong. There’s no audio left to check it against.',
    ja: 'コンピューターが文字に起こしたもので、間違いがあります。音声がないため確認できません。',
    'zh-Hans': '这是电脑转写的文字，其中有错误。没有声音，无法核对。',
    vi: 'Máy tính chép lời nên có chỗ sai. Không còn âm thanh để kiểm tra lại.'
  },
  '컴퓨터가 받아쓴 글': {
    en: 'Written by a computer',
    ja: 'コンピューターの文字起こし',
    'zh-Hans': '电脑转写',
    vi: 'Do máy tính chép'
  },
  '듣는 곳으로': {
    en: 'Go to what’s playing',
    ja: '再生中の行へ',
    'zh-Hans': '回到正在播放处',
    vi: 'Tới chỗ đang nghe'
  },
  '조용한 구간 {length}': {
    en: 'Quiet for {length}',
    ja: '静かな区間 {length}',
    'zh-Hans': '安静 {length}',
    vi: 'Im lặng {length}'
  },
  '{from}~{to} 구간은 받아쓰지 못했습니다': {
    en: 'Couldn’t transcribe {from}–{to}',
    ja: '{from}~{to}は文字に起こせませんでした',
    'zh-Hans': '{from}–{to} 未能转写',
    vi: 'Không chép được đoạn {from}–{to}'
  },
  '눌러서 직접 들어 보세요': {
    en: 'Click to listen to it yourself',
    ja: '押して直接聞いてください',
    'zh-Hans': '点击直接收听',
    vi: 'Nhấn để tự nghe'
  },
  '받아쓴 글의 끝': {
    en: 'End of transcript',
    ja: '文字起こしの終わり',
    'zh-Hans': '转写文字结束',
    vi: 'Hết bản chép lời'
  },
  '녹음에서 찾을 말': {
    en: 'Words to find in the recording',
    ja: '録音で探す言葉',
    'zh-Hans': '要在录音中查找的词语',
    vi: 'Từ cần tìm trong bản ghi âm'
  },
  '{all}개 가운데 {n}번째': {
    en: '{n} of {all}',
    ja: '{all}件中{n}件目',
    'zh-Hans': '第 {n} 个，共 {all} 个',
    vi: '{n} trong {all}'
  },
  '찾을 말 지우기': {
    en: 'Clear search',
    ja: '検索語を消す',
    'zh-Hans': '清除查找内容',
    vi: 'Xóa từ cần tìm'
  },
  '그대로 맞은 줄': {
    en: 'Exact matches',
    ja: 'そのまま一致した行',
    'zh-Hans': '完全匹配',
    vi: 'Khớp đúng'
  },
  '비슷한 말': {
    en: 'Similar words',
    ja: '似た言葉',
    'zh-Hans': '相似的词语',
    vi: 'Từ gần giống'
  },
  '틀리게 받아쓴 것일 수 있습니다': {
    en: 'Could be the same word, written wrong',
    ja: '間違って書き起こした可能性があります',
    'zh-Hans': '可能是转写错误',
    vi: 'Có thể là từ đó nhưng bị chép sai'
  },
  '이 자리의 앞뒤 보기': {
    en: 'See what’s around it',
    ja: '前後を見る',
    'zh-Hans': '查看前后内容',
    vi: 'Xem phần trước và sau'
  },
  '받아쓴 글에는 없습니다': {
    en: 'Not in the transcript',
    ja: '文字起こしにはありません',
    'zh-Hans': '转写文字中没有',
    vi: 'Không có trong bản chép lời'
  },
  '틀리게 받아썼을 수 있으니 다른 낱말로도 찾아보세요.': {
    en: 'It may have been written wrong, so try other words too.',
    ja: '間違って書き起こした可能性があるので、別の言葉でも探してください。',
    'zh-Hans': '可能转写有误，请换个词再查找。',
    vi: 'Có thể đã bị chép sai, hãy thử tìm bằng từ khác.'
  },
  '두 글자까지는 적은 그대로만 찾습니다. 세 글자부터 비슷한 말도 찾습니다.': {
    en: 'Words of one or two letters are matched exactly. From three letters, similar words are found too.',
    ja: '2文字までは入力どおりにだけ探します。3文字からは似た言葉も探します。',
    'zh-Hans': '两个字以内只查找完全相同的内容。三个字起也会查找相似的词语。',
    vi: 'Từ có một hoặc hai chữ chỉ tìm đúng như đã nhập. Từ ba chữ trở lên sẽ tìm cả từ gần giống.'
  },
  '받아쓰지 못한 구간 {n}곳에는 있을 수 있습니다.': {
    en: 'It could be in the {n, plural, one {part} other {# parts}} that couldn’t be transcribed.',
    ja: '文字に起こせなかった{n}か所にある可能性があります。',
    'zh-Hans': '可能在未能转写的 {n} 处。',
    vi: 'Có thể nằm trong {n} đoạn không chép được.'
  },
  '아직 {time}까지만 받아썼습니다. 나머지에서 더 나올 수 있습니다.': {
    en: 'Only transcribed up to {time} so far. More may turn up in the rest.',
    ja: 'まだ{time}までしか文字に起こしていません。残りからさらに見つかることがあります。',
    'zh-Hans': '目前只转写到 {time}，其余部分可能还会有结果。',
    vi: 'Mới chép đến {time}. Phần còn lại có thể có thêm kết quả.'
  },
  '받아쓰는 중': {
    en: 'Transcribing',
    ja: '文字起こし中',
    'zh-Hans': '正在转写',
    vi: 'Đang chép lời'
  },
  '빠르게 받아쓰는 중': {
    en: 'Transcribing quickly',
    ja: '高速で文字起こし中',
    'zh-Hans': '正在快速转写',
    vi: 'Đang chép lời nhanh'
  },
  '받아쓰기 파일을 확인하는 중': {
    en: 'Checking the transcription file',
    ja: '文字起こしファイルを確認中',
    'zh-Hans': '正在检查转写文件',
    vi: 'Đang kiểm tra tệp chép lời'
  },
  '차례를 기다리는 중': {
    en: 'Waiting its turn',
    ja: '順番待ち',
    'zh-Hans': '排队中',
    vi: 'Đang chờ đến lượt'
  },
  '기다리는 중': {
    en: 'Waiting',
    ja: '待機中',
    'zh-Hans': '等待中',
    vi: 'Đang chờ'
  },
  '멈춤@@받아쓰기': {
    en: 'Paused',
    ja: '一時停止中',
    'zh-Hans': '已暂停',
    vi: 'Đã tạm dừng'
  },
  '약 {time} 남음': {
    en: 'About {time} left',
    ja: '残り約{time}',
    'zh-Hans': '大约还需 {time}',
    vi: 'Còn khoảng {time}'
  },
  '남은 시간은 조금 더 해 봐야 압니다': {
    en: 'Time left will show after a bit more',
    ja: '残り時間はもう少し進むと分かります',
    'zh-Hans': '再转写一会儿才能估算剩余时间',
    vi: 'Cần chép thêm một chút mới biết còn bao lâu'
  },
  '{all} 가운데 {now}까지': {
    en: 'Up to {now} of {all}',
    ja: '{all}のうち{now}まで',
    'zh-Hans': '已到 {now}，共 {all}',
    vi: 'Đến {now} trong {all}'
  },
  '앱이나 컴퓨터를 꺼도 됩니다. 다시 켜면 이어서 합니다.': {
    en: 'You can quit the app or shut down. It continues when you’re back.',
    ja: 'アプリやパソコンを終了しても大丈夫です。次に起動すると続きから始めます。',
    'zh-Hans': '可以退出应用或关机，下次打开后会继续。',
    vi: 'Bạn có thể tắt ứng dụng hoặc máy tính. Lần sau mở lại sẽ chép tiếp.'
  },
  '컴퓨터를 쓰는 동안에는 천천히, 자리를 비우면 빨리 합니다.': {
    en: 'Goes slowly while you use the computer and faster when you’re away.',
    ja: 'パソコンを使っている間はゆっくり、席を外すと速く進めます。',
    'zh-Hans': '使用电脑时放慢，离开时加快。',
    vi: 'Chép chậm khi bạn dùng máy và nhanh hơn khi bạn rời máy.'
  },
  '다른 프로그램이 느려질 수 있습니다.': {
    en: 'Other programs may slow down.',
    ja: 'ほかのプログラムが遅くなることがあります。',
    'zh-Hans': '其他程序可能会变慢。',
    vi: 'Các chương trình khác có thể chậm đi.'
  },
  '배터리로 쓰는 중이라 기다립니다. 전원을 꽂으면 저절로 이어서 합니다.': {
    en: 'Waiting because you’re on battery. It continues by itself when you plug in.',
    ja: 'バッテリーで使用中のため待っています。電源につなぐと自動で続けます。',
    'zh-Hans': '正在使用电池，因此等待。接通电源后会自动继续。',
    vi: 'Đang chờ vì máy dùng pin. Cắm sạc là tự chép tiếp.'
  },
  '메모리를 기다리는 중입니다. 다른 프로그램을 닫으면 시작합니다.': {
    en: 'Waiting for memory. It starts when you close other programs.',
    ja: 'メモリの空きを待っています。ほかのプログラムを閉じると始まります。',
    'zh-Hans': '正在等待内存。关闭其他程序后开始。',
    vi: 'Đang chờ bộ nhớ. Đóng bớt chương trình khác là bắt đầu.'
  },
  '녹음하는 동안 기다립니다. 녹음이 끝나면 저절로 이어서 합니다.': {
    en: 'Waiting while you record. It continues by itself when you finish.',
    ja: '録音中は待っています。終わると自動で続けます。',
    'zh-Hans': '录音期间等待，结束后会自动继续。',
    vi: 'Đang chờ trong lúc ghi âm. Ghi xong là tự chép tiếp.'
  },
  '화면을 녹화하는 동안 기다립니다. 녹화가 끝나면 저절로 이어서 합니다.': {
    en: 'Waiting while the screen is recorded. It continues by itself afterward.',
    ja: '画面録画中は待っています。終わると自動で続けます。',
    'zh-Hans': '录屏期间等待，结束后会自动继续。',
    vi: 'Đang chờ trong lúc quay màn hình. Quay xong là tự chép tiếp.'
  },
  '동영상을 만드는 동안 기다립니다. 다 만들면 저절로 이어서 합니다.': {
    en: 'Waiting while a video is exported. It continues by itself afterward.',
    ja: '動画の書き出し中は待っています。終わると自動で続けます。',
    'zh-Hans': '导出视频期间等待，结束后会自动继续。',
    vi: 'Đang chờ trong lúc xuất video. Xuất xong là tự chép tiếp.'
  },
  '‘{title}’의 녹음을 먼저 받아쓰고 있습니다. 끝나면 저절로 시작합니다.': {
    en: 'The recording in “{title}” is being transcribed first. This one starts by itself after that.',
    ja: '先に「{title}」の録音を文字に起こしています。終わると自動で始まります。',
    'zh-Hans': '正在先转写“{title}”中的录音，结束后会自动开始。',
    vi: 'Đang chép bản ghi âm trong “{title}” trước. Xong là tự bắt đầu.'
  },
  '{time}까지 한 글은 그대로 있습니다. 이어서 하면 그다음부터 합니다.': {
    en: 'What’s done up to {time} is kept. Continue to pick up from there.',
    ja: '{time}までの文字起こしは残っています。再開するとその続きから始めます。',
    'zh-Hans': '到 {time} 为止的文字已保留，继续后从那里接着转写。',
    vi: 'Phần đã chép đến {time} vẫn còn. Chép tiếp sẽ bắt đầu từ đó.'
  },
  '지금 빨리': {
    en: 'Speed up now',
    ja: '今すぐ速く',
    'zh-Hans': '立即加快',
    vi: 'Chép nhanh ngay'
  },
  '천천히': {
    en: 'Slow down',
    ja: 'ゆっくり',
    'zh-Hans': '放慢',
    vi: 'Chép chậm lại'
  },
  '기다리지 않고 하기': {
    en: 'Don’t wait',
    ja: '待たずに始める',
    'zh-Hans': '不等待，直接转写',
    vi: 'Chép luôn, không chờ'
  },
  '여기까지 받아썼습니다. 이어서 채워집니다.': {
    en: 'Transcribed up to here. More will appear.',
    ja: 'ここまで文字に起こしました。続きが順に入ります。',
    'zh-Hans': '已转写到此处，后面会陆续补充。',
    vi: 'Đã chép đến đây. Phần sau sẽ hiện dần.'
  },
  '첫 줄은 몇 분 안에 나옵니다. 그동안 다른 일을 하세요.': {
    en: 'The first lines appear in a few minutes. Feel free to do something else.',
    ja: '最初の行は数分で出ます。その間、ほかの作業をしていてください。',
    'zh-Hans': '几分钟内会出现第一行。这段时间可以先做别的事。',
    vi: 'Vài phút nữa sẽ có những dòng đầu. Bạn cứ làm việc khác.'
  },
  '받아쓰기를 그만둘까요?': {
    en: 'Stop transcribing?',
    ja: '文字起こしを中止しますか?',
    'zh-Hans': '要停止转写吗？',
    vi: 'Dừng chép lời?'
  },
  '여기까지 받아쓴 글({percent}%)을 지웁니다. 되돌릴 수 없습니다. 녹음은 그대로 있습니다.': {
    en: 'Deletes what’s been transcribed so far ({percent}%). This can’t be undone. The recording stays.',
    ja: 'ここまでの文字起こし({percent}%)を削除します。元に戻せません。録音はそのまま残ります。',
    'zh-Hans': '将删除已转写的文字（{percent}%），无法撤销。录音会保留。',
    vi: 'Xóa phần đã chép ({percent}%). Không thể hoàn tác. Bản ghi âm vẫn còn.'
  },
  '그만두고 지우기': {
    en: 'Stop and delete',
    ja: '中止して削除',
    'zh-Hans': '停止并删除',
    vi: 'Dừng và xóa'
  },
  '받아쓰기를 마쳤습니다: {title}': {
    en: 'Transcription finished: {title}',
    ja: '文字起こしが終わりました: {title}',
    'zh-Hans': '转写完成：{title}',
    vi: 'Đã chép lời xong: {title}'
  },
  '오래 걸립니다': {
    en: 'It takes a while',
    ja: '時間がかかります',
    'zh-Hans': '需要较长时间',
    vi: 'Mất khá nhiều thời gian'
  },
  '컴퓨터에 따라 녹음 길이의 1~4배입니다. 이 녹음({length})이면 {from}에서 {to}쯤 걸립니다. 그동안 다른 일을 하거나 앱을 꺼도 됩니다. 다시 켜면 이어서 합니다.': {
    en: 'Depending on your computer, 1 to 4 times the length of the recording. This one ({length}) takes about {from} to {to}. You can do other work or quit the app. It continues when you open it again.',
    ja: 'パソコンによって録音の長さの1~4倍かかります。この録音({length})なら{from}から{to}ほどです。その間、ほかの作業をしたりアプリを終了したりしても大丈夫です。次に起動すると続きから始めます。',
    'zh-Hans': '视电脑而定，需要录音时长的 1 到 4 倍。这段录音（{length}）大约需要 {from}到 {to}。期间可以做别的事，也可以退出应用，下次打开后会继续。',
    vi: 'Tùy máy tính, mất gấp 1 đến 4 lần độ dài bản ghi âm. Bản này ({length}) mất khoảng {from} đến {to}. Trong lúc đó bạn có thể làm việc khác hoặc tắt ứng dụng. Mở lại sẽ chép tiếp.'
  },
  '컴퓨터에 따라 녹음 길이의 1~4배입니다. 이 녹음({length})이면 {to}쯤 걸립니다. 그동안 다른 일을 하거나 앱을 꺼도 됩니다. 다시 켜면 이어서 합니다.': {
    en: 'Depending on your computer, 1 to 4 times the length of the recording. This one ({length}) takes about {to}. You can do other work or quit the app. It continues when you open it again.',
    ja: 'パソコンによって録音の長さの1~4倍かかります。この録音({length})なら{to}ほどです。その間、ほかの作業をしたりアプリを終了したりしても大丈夫です。次に起動すると続きから始めます。',
    'zh-Hans': '视电脑而定，需要录音时长的 1 到 4 倍。这段录音（{length}）大约需要 {to}。期间可以做别的事，也可以退出应用，下次打开后会继续。',
    vi: 'Tùy máy tính, mất gấp 1 đến 4 lần độ dài bản ghi âm. Bản này ({length}) mất khoảng {to}. Trong lúc đó bạn có thể làm việc khác hoặc tắt ứng dụng. Mở lại sẽ chép tiếp.'
  },
  '틀린 글이 멀쩡하게 읽힙니다': {
    en: 'Mistakes can look right',
    ja: '間違いが正しく見えます',
    'zh-Hans': '错误的文字看起来很正常',
    vi: 'Chỗ sai đọc vẫn thấy bình thường'
  },
  '회의록으로 쓰지 말고, 그 말을 언제 했는지 찾아 다시 듣는 데 쓰세요.': {
    en: 'Don’t use it as minutes. Use it to find when something was said, then listen.',
    ja: '議事録としては使わず、その言葉をいつ言ったかを探して聞き直すために使ってください。',
    'zh-Hans': '请不要当作会议记录，用它查找某句话是何时说的，再重新收听。',
    vi: 'Đừng dùng làm biên bản. Hãy dùng để tìm lúc điều đó được nói rồi nghe lại.'
  },
  '한 말': {
    en: 'Spoken',
    ja: '話した言葉',
    'zh-Hans': '原话',
    vi: 'Lời nói'
  },
  '글도 이 기록에 첨부 파일로 남습니다': {
    en: 'The text is kept in this note as an attachment',
    ja: '文章もこのノートに添付ファイルとして残ります',
    'zh-Hans': '文字也会作为附件保留在此笔记中',
    vi: 'Văn bản cũng được lưu thành tệp đính kèm trong ghi chú này'
  },
  '인터넷으로 보내지 않습니다. 녹음처럼 백업에 들어가고, 맞추기를 켜면 맞추기 폴더에도 들어갑니다. 그 폴더를 함께 보는 사람도 읽을 수 있습니다.': {
    en: 'It’s never sent over the internet. Like the recording, it’s included in backups, and in the sync folder if sync is on. Anyone who shares that folder can read it.',
    ja: 'インターネットには送りません。録音と同じようにバックアップに入り、同期をオンにすると同期フォルダーにも入ります。そのフォルダーを共有している人も読めます。',
    'zh-Hans': '不会发送到互联网。与录音一样包含在备份中；开启同步后也会放入同步文件夹，共用该文件夹的人也能阅读。',
    vi: 'Không gửi qua internet. Giống bản ghi âm, văn bản có trong bản sao lưu và cả thư mục đồng bộ nếu bật đồng bộ. Người dùng chung thư mục đó cũng đọc được.'
  },
  '받아쓰기 시작': {
    en: 'Start transcribing',
    ja: '文字起こしを開始',
    'zh-Hans': '开始转写',
    vi: 'Bắt đầu chép lời'
  },
  '소리 없이 글만 있습니다': {
    en: 'Text only, no audio',
    ja: '音声はなく、文章だけです',
    'zh-Hans': '没有声音，只有文字',
    vi: 'Chỉ có văn bản, không có âm thanh'
  },
  '소리만 지우기…': {
    en: 'Delete audio only…',
    ja: '音声だけを削除…',
    'zh-Hans': '仅删除声音…',
    vi: 'Chỉ xóa âm thanh…'
  },
  '소리와 글 지우기': {
    en: 'Delete audio and transcript',
    ja: '音声と文字起こしを削除',
    'zh-Hans': '删除声音和转写文字',
    vi: 'Xóa âm thanh và bản chép lời'
  },
  '받아쓴 글만 지우기': {
    en: 'Delete transcript only',
    ja: '文字起こしだけを削除',
    'zh-Hans': '仅删除转写文字',
    vi: 'Chỉ xóa bản chép lời'
  },
  '다시 받아쓰기…': {
    en: 'Transcribe again…',
    ja: 'もう一度文字に起こす…',
    'zh-Hans': '重新转写…',
    vi: 'Chép lời lại…'
  },
  '다시 받아쓸까요?': {
    en: 'Transcribe again?',
    ja: 'もう一度文字に起こしますか?',
    'zh-Hans': '要重新转写吗？',
    vi: 'Chép lời lại?'
  },
  '지금 있는 글은 첨부 휴지통에 30일 동안 둡니다. 같은 녹음이라 글이 거의 달라지지 않을 수 있습니다.': {
    en: 'The current text stays in the attachment Trash for 30 days. It’s the same recording, so the text may hardly change.',
    ja: '今の文章は添付ファイルのゴミ箱に30日間残ります。同じ録音なので、ほとんど変わらないことがあります。',
    'zh-Hans': '现有文字会在附件回收站中保留 30 天。由于是同一段录音，文字可能几乎没有变化。',
    vi: 'Văn bản hiện tại được giữ trong Thùng rác tệp đính kèm 30 ngày. Vì cùng một bản ghi âm nên văn bản có thể gần như không đổi.'
  },
  '다시 받아쓰기': {
    en: 'Transcribe again',
    ja: 'もう一度文字に起こす',
    'zh-Hans': '重新转写',
    vi: 'Chép lời lại'
  },
  '소리만 지울까요?': {
    en: 'Delete only the audio?',
    ja: '音声だけを削除しますか?',
    'zh-Hans': '仅删除声音吗？',
    vi: 'Chỉ xóa âm thanh?'
  },
  '소리를 지우면 틀린 글을 다시 들어 확인할 수 없습니다. 소리는 첨부 휴지통에 30일 동안 남습니다.': {
    en: 'Without the audio, you can’t listen again to check for mistakes. The audio stays in the attachment Trash for 30 days.',
    ja: '音声を削除すると、間違いを聞き直して確認できなくなります。音声は添付ファイルのゴミ箱に30日間残ります。',
    'zh-Hans': '删除声音后，就无法重新收听来核对错误。声音会在附件回收站中保留 30 天。',
    vi: 'Xóa âm thanh rồi thì không thể nghe lại để kiểm tra chỗ sai. Âm thanh được giữ trong Thùng rác tệp đính kèm 30 ngày.'
  },
  '소리만 지우기': {
    en: 'Delete audio only',
    ja: '音声だけを削除',
    'zh-Hans': '仅删除声音',
    vi: 'Chỉ xóa âm thanh'
  },
  '{length}짜리 소리를 지웠습니다. 받아쓴 글은 남아 있습니다.': {
    en: 'Deleted the audio ({length}). The transcript is still here.',
    ja: '{length}の音声を削除しました。文字起こしは残っています。',
    'zh-Hans': '已删除时长 {length} 的声音。转写文字仍然保留。',
    vi: 'Đã xóa âm thanh dài {length}. Bản chép lời vẫn còn.'
  },
  '{length}짜리 녹음과 받아쓴 글을 지웠습니다. 적은 글은 그대로입니다.': {
    en: 'Deleted the recording ({length}) and its transcript. Your text hasn’t changed.',
    ja: '{length}の録音と文字起こしを削除しました。書いた文章はそのままです。',
    'zh-Hans': '已删除时长 {length} 的录音和转写文字。写下的内容保持不变。',
    vi: 'Đã xóa bản ghi âm dài {length} và bản chép lời. Nội dung đã viết vẫn giữ nguyên.'
  },
  '받아쓴 글을 지웠습니다. 녹음은 그대로입니다.': {
    en: 'Deleted the transcript. The recording hasn’t changed.',
    ja: '文字起こしを削除しました。録音はそのままです。',
    'zh-Hans': '已删除转写文字。录音保持不变。',
    vi: 'Đã xóa bản chép lời. Bản ghi âm vẫn giữ nguyên.'
  },
  '받아쓰지 못함': {
    en: 'Not transcribed',
    ja: '文字起こし失敗',
    'zh-Hans': '转写失败',
    vi: 'Chưa chép được'
  },
  '메모리가 모자라 시작하지 못했습니다': {
    en: 'Not enough memory to start',
    ja: 'メモリが足りず始められませんでした',
    'zh-Hans': '内存不足，无法开始',
    vi: 'Không đủ bộ nhớ để bắt đầu'
  },
  '2GB가 필요합니다. 다른 프로그램을 닫고 다시 하세요. 녹음은 그대로 있습니다.': {
    en: 'It needs 2 GB. Close other programs and try again. The recording is still here.',
    ja: '2GBが必要です。ほかのプログラムを閉じてもう一度お試しください。録音はそのまま残っています。',
    'zh-Hans': '需要 2 GB。请关闭其他程序后重试。录音仍然保留。',
    vi: 'Cần 2 GB. Hãy đóng bớt chương trình khác rồi thử lại. Bản ghi âm vẫn còn.'
  },
  '컴퓨터를 다시 켠 뒤에도 메모리 2GB를 얻지 못했습니다. 녹음과 듣기는 그대로 쓸 수 있습니다.': {
    en: 'Even after a restart, 2 GB of memory wasn’t available. Recording and listening still work.',
    ja: 'パソコンを再起動しても、2GBのメモリを確保できませんでした。録音と再生はそのまま使えます。',
    'zh-Hans': '重启电脑后仍无法获得 2 GB 内存。录音和收听仍可正常使用。',
    vi: 'Đã khởi động lại máy mà vẫn không đủ 2 GB bộ nhớ. Vẫn ghi âm và nghe lại bình thường.'
  },
  '받아쓰기를 시작하지 못했습니다': {
    en: 'Couldn’t start transcribing',
    ja: '文字起こしを始められませんでした',
    'zh-Hans': '无法开始转写',
    vi: 'Không bắt đầu chép lời được'
  },
  '회사 보안 프로그램이 막았을 수 있습니다. 내용을 복사해 담당자에게 물어보세요. 녹음과 듣기는 그대로 쓸 수 있습니다.': {
    en: 'Your company’s security software may have blocked it. Copy the details and ask the person in charge. Recording and listening still work.',
    ja: '会社のセキュリティソフトが止めた可能性があります。内容をコピーして担当者に確認してください。録音と再生はそのまま使えます。',
    'zh-Hans': '可能被公司的安全软件阻止了。请复制详细内容并咨询负责人。录音和收听仍可正常使用。',
    vi: 'Có thể phần mềm bảo mật của công ty đã chặn. Hãy sao chép nội dung và hỏi người phụ trách. Vẫn ghi âm và nghe lại bình thường.'
  },
  '내용 복사': {
    en: 'Copy details',
    ja: '内容をコピー',
    'zh-Hans': '复制详细内容',
    vi: 'Sao chép nội dung'
  },
  '설정에서 파일을 다시 고르면 이어서 합니다. 여기까지 받아쓴 글은 그대로 있습니다.': {
    en: 'Choose the file again in Settings to continue. What’s been transcribed so far is kept.',
    ja: '設定でファイルを選び直すと続きから始めます。ここまでの文字起こしは残っています。',
    'zh-Hans': '在设置中重新选择文件后会继续。已转写的文字仍然保留。',
    vi: 'Chọn lại tệp trong Cài đặt là chép tiếp. Phần đã chép vẫn còn.'
  },
  '여러 곳을 잇달아 받아쓰지 못해 멈췄습니다': {
    en: 'Stopped after several parts in a row failed',
    ja: '続けて何か所も文字に起こせず、止まりました',
    'zh-Hans': '连续多处未能转写，已停止',
    vi: 'Đã dừng vì không chép được nhiều đoạn liên tiếp'
  },
  '이 파일을 넣으면 녹음을 글로 받아써, 그 말을 언제 했는지 찾아 다시 들을 수 있습니다. DotMemo는 인터넷을 쓰지 않으므로 인터넷이 되는 컴퓨터에서 받아 옮겨야 합니다.': {
    en: 'With this file, recordings are transcribed so you can find when something was said and listen again. DotMemo doesn’t use the internet, so download it on a computer that does and copy it here.',
    ja: 'このファイルを入れると録音を文字に起こし、その言葉をいつ言ったかを探して聞き直せます。DotMemoはインターネットを使わないため、つながるパソコンでダウンロードして移してください。',
    'zh-Hans': '放入此文件后，可将录音转写成文字，查找某句话是何时说的并重新收听。DotMemo 不使用互联网，请在能上网的电脑上下载后再复制过来。',
    vi: 'Khi có tệp này, bản ghi âm được chép thành văn bản để bạn tìm lúc điều đó được nói và nghe lại. DotMemo không dùng internet, nên hãy tải tệp trên máy có mạng rồi chép sang.'
  },
  '파일 이름': {
    en: 'File name',
    ja: 'ファイル名',
    'zh-Hans': '文件名',
    vi: 'Tên tệp'
  },
  '받는 곳': {
    en: 'Download from',
    ja: 'ダウンロード元',
    'zh-Hans': '下载地址',
    vi: 'Nơi tải'
  },
  '다시 고르기…': {
    en: 'Choose again…',
    ja: '選び直す…',
    'zh-Hans': '重新选择…',
    vi: 'Chọn lại…'
  },
  '파일을 복사하며 맞는지 확인하는 중입니다 · {percent}%': {
    en: 'Copying and checking the file · {percent}%',
    ja: 'ファイルをコピーしながら確認しています · {percent}%',
    'zh-Hans': '正在复制并检查文件 · {percent}%',
    vi: 'Đang sao chép và kiểm tra tệp · {percent}%'
  },
  '다른 파일입니다. {want}여야 하는데 고른 파일은 {got}입니다.': {
    en: 'That’s a different file. It should be {want}, but the one you chose is {got}.',
    ja: '別のファイルです。{want}のはずですが、選んだファイルは{got}です。',
    'zh-Hans': '这是另一个文件。应为 {want}，但所选文件为 {got}。',
    vi: 'Đây là tệp khác. Tệp đúng có kích thước {want}, còn tệp đã chọn là {got}.'
  },
  '크기는 맞지만 내용이 다릅니다. 받거나 옮기다가 깨졌을 수 있으니 다시 받으세요.': {
    en: 'The size is right but the contents differ. It may have been damaged in transfer, so download it again.',
    ja: 'サイズは合っていますが内容が違います。ダウンロードや移動の途中で壊れた可能性があるので、もう一度ダウンロードしてください。',
    'zh-Hans': '大小正确，但内容不同。可能在下载或复制时损坏，请重新下载。',
    vi: 'Kích thước đúng nhưng nội dung khác. Có thể tệp bị hỏng khi tải hoặc chép, hãy tải lại.'
  },
  '디스크에 자리가 모자랍니다. {want}가 필요한데 {got}만 남았습니다.': {
    en: 'Not enough disk space. It needs {want}, but only {got} is free.',
    ja: 'ディスクの空きが足りません。{want}必要ですが、{got}しか残っていません。',
    'zh-Hans': '磁盘空间不足。需要 {want}，但只剩 {got}。',
    vi: 'Không đủ chỗ trên ổ đĩa. Cần {want} nhưng chỉ còn {got}.'
  },
  '{size}를 쓰고 있습니다. 이 컴퓨터에만 두고 백업과 맞추기에는 넣지 않습니다.': {
    en: 'Uses {size}. It’s kept only on this computer and isn’t backed up or synced.',
    ja: '{size}を使っています。このパソコンにだけ置き、バックアップと同期には含めません。',
    'zh-Hans': '占用 {size}。只保存在此电脑上，不包含在备份和同步中。',
    vi: 'Đang dùng {size}. Chỉ lưu trên máy tính này, không sao lưu và không đồng bộ.'
  },
  '파일 지우기…': {
    en: 'Delete file…',
    ja: 'ファイルを削除…',
    'zh-Hans': '删除文件…',
    vi: 'Xóa tệp…'
  },
  '받아쓰기 파일을 지울까요?': {
    en: 'Delete the transcription file?',
    ja: '文字起こしファイルを削除しますか?',
    'zh-Hans': '要删除转写文件吗？',
    vi: 'Xóa tệp chép lời?'
  },
  '새로 받아쓸 수 없습니다. 이미 받아쓴 글은 남아 있고 찾을 수 있습니다. 다시 쓰려면 파일을 다시 골라야 합니다.': {
    en: 'You won’t be able to transcribe anything new. Existing transcripts stay and can still be searched. To use it again, you’ll need to choose the file again.',
    ja: '新しく文字に起こせなくなります。すでにある文字起こしは残り、探せます。もう一度使うにはファイルを選び直す必要があります。',
    'zh-Hans': '将无法转写新内容。已有的转写文字会保留并可查找。要再次使用，需要重新选择文件。',
    vi: 'Bạn sẽ không chép lời mới được nữa. Các bản đã chép vẫn còn và vẫn tìm được. Muốn dùng lại thì phải chọn lại tệp.'
  },
  '파일 지우기': {
    en: 'Delete file',
    ja: 'ファイルを削除',
    'zh-Hans': '删除文件',
    vi: 'Xóa tệp'
  },
  '메모리가 모자라 이 컴퓨터에서는 쓸 수 없습니다.': {
    en: 'This computer doesn’t have enough memory for it.',
    ja: 'メモリが足りないため、このパソコンでは使えません。',
    'zh-Hans': '内存不足，无法在此电脑上使用。',
    vi: 'Máy tính này không đủ bộ nhớ để dùng.'
  },
  '회사 정책이 받아쓰기를 껐습니다. 이미 받아쓴 글은 볼 수 있습니다.': {
    en: 'Company policy has turned off transcription. You can still see existing transcripts.',
    ja: '会社のポリシーで文字起こしがオフです。すでにある文字起こしは見られます。',
    'zh-Hans': '公司策略已关闭转写。仍可查看已有的转写文字。',
    vi: 'Chính sách công ty đã tắt tính năng chép lời. Vẫn xem được các bản đã chép.'
  },
  '회의 녹음과 받아쓴 글 넣기': {
    en: 'Include meeting recordings and transcripts',
    ja: '会議の録音と文字起こしを含める',
    'zh-Hans': '包含会议录音和转写文字',
    vi: 'Kèm bản ghi âm cuộc họp và bản chép lời'
  },
  '녹음 {n}개와 받아쓴 글 {t}개({size})를 넣지 않습니다. 대화가 든 파일이라 따로 고릅니다.': {
    en: 'Leaves out {n, plural, one {# recording} other {# recordings}} and {t, plural, one {# transcript} other {# transcripts}} ({size}). They hold conversations, so you choose them separately.',
    ja: '録音{n}件と文字起こし{t}件({size})は含めません。会話が入ったファイルなので、別に選びます。',
    'zh-Hans': '不包含 {n} 段录音和 {t} 份转写文字（{size}）。其中有对话，因此需要单独选择。',
    vi: 'Không kèm {n} bản ghi âm và {t} bản chép lời ({size}). Tệp có nội dung trò chuyện nên cần chọn riêng.'
  },
  '녹음 {n}개와 받아쓴 글 {t}개({size})를 그대로 넣습니다. 받는 사람이 대화를 모두 듣고 읽을 수 있습니다.': {
    en: 'Includes {n, plural, one {# recording} other {# recordings}} and {t, plural, one {# transcript} other {# transcripts}} ({size}) as they are. Whoever gets the file can hear and read the whole conversation.',
    ja: '録音{n}件と文字起こし{t}件({size})をそのまま含めます。受け取った人は会話をすべて聞いて読めます。',
    'zh-Hans': '原样包含 {n} 段录音和 {t} 份转写文字（{size}）。收到文件的人可以听到并读到全部对话。',
    vi: 'Kèm nguyên {n} bản ghi âm và {t} bản chép lời ({size}). Người nhận có thể nghe và đọc toàn bộ cuộc trò chuyện.'
  },
  '녹음 {time}': {
    en: 'Recording {time}',
    ja: '録音 {time}',
    'zh-Hans': '录音 {time}',
    vi: 'Ghi âm {time}'
  },
  '회의 녹음 {when}': {
    en: 'Meeting recording {when}',
    ja: '会議の録音 {when}',
    'zh-Hans': '会议录音 {when}',
    vi: 'Ghi âm cuộc họp {when}'
  },
  '녹음에서 비슷한 말 찾기': {
    en: 'Find similar words in recordings',
    ja: '録音から似た言葉を探す',
    'zh-Hans': '在录音中查找相似的词语',
    vi: 'Tìm từ gần giống trong bản ghi âm'
  },
  '틀리게 받아쓴 말까지 찾습니다': {
    en: 'Also finds words that were written wrong',
    ja: '間違って書き起こした言葉も探します',
    'zh-Hans': '也会查找转写错误的词语',
    vi: 'Tìm cả từ bị chép sai'
  },
  '이 자리로 이동': {
    en: 'Go to this spot',
    ja: 'この位置に移動',
    'zh-Hans': '前往此处',
    vi: 'Đi tới chỗ này'
  },
  '사용자가 기록의 녹음에서 받아쓰기를 누를 때만 합니다. 사용자가 옮겨 와 고른 받아쓰기 파일(모델)을 이 사용자의 앱 폴더 아래 Speech에 베껴 두고 이 컴퓨터에서만 받아씁니다. 앱은 그 파일을 내려받지 않고, 소리와 글을 밖으로 보내지 않습니다. 하던 받아쓰기의 글 조각은 Speech의 jobs에 암호화하지 않고 두었다가 끝나거나 녹음을 지우면 지우며, 백업과 맞추기에 넣지 않습니다. 받아쓴 글은 그 기록의 첨부로 남아 다른 첨부처럼 백업에 넣고, 맞추기를 켰으면 맞추기 폴더에도 넣습니다. 틀린 곳이 있어 회의록을 대신하지 않습니다. 정책 파일에 transcribe를 off로 적으면 쓰지 않습니다': {
    en: 'Runs only when the user chooses to transcribe a recording in a note. The transcription file (model) that the user brought over and chose is copied into Speech under this user’s app folder, and transcription happens on this computer only. The app does not download that file and sends neither sound nor text out. Text pieces of a transcription in progress are kept unencrypted in Speech/jobs and deleted when it finishes or the recording is removed; they are not included in backups or sync. The transcript stays as an attachment of that note, is backed up like other attachments, and also goes to the sync folder if sync is on. It contains mistakes and doesn’t replace meeting minutes. Set transcribe to off in the policy file to disable it',
    ja: 'ユーザーがノートの録音で文字起こしを選んだときだけ行います。ユーザーが持ち込んで選んだ文字起こしファイル(モデル)を、このユーザーのアプリフォルダー内の Speech にコピーし、このパソコンの中だけで文字起こしします。アプリはそのファイルをダウンロードせず、音声も文字も外部に送りません。文字起こし中の文字の断片は Speech の jobs に暗号化せずに置き、終わるか録音を削除すると消します。バックアップと同期には含めません。文字起こしはそのノートの添付ファイルとして残り、ほかの添付ファイルと同じようにバックアップに含め、同期をオンにした場合は同期フォルダーにも入れます。間違いがあるため、議事録の代わりにはなりません。ポリシーファイルに transcribe を off と書くと使いません',
    'zh-Hans': '仅当用户对笔记中的录音选择转写时才会进行。用户带来并选择的转写文件(模型)会复制到此用户应用文件夹下的 Speech 中，只在此电脑上转写。应用不会下载该文件，也不向外发送声音和文字。正在进行的转写的文字片段以未加密形式放在 Speech 的 jobs 中，完成或删除录音后即删除，不包含在备份和同步中。转写文字作为该笔记的附件保留，与其他附件一样包含在备份中；开启同步后也会放入同步文件夹。其中有错误，不能代替会议记录。在策略文件中将 transcribe 设为 off 即不使用',
    vi: 'Chỉ chạy khi người dùng chọn chép lời một bản ghi âm trong ghi chú. Tệp chép lời (mô hình) do người dùng mang đến và chọn được sao vào thư mục Speech trong thư mục ứng dụng của người dùng này, và việc chép lời chỉ diễn ra trên máy tính này. Ứng dụng không tải tệp đó về và không gửi âm thanh hay văn bản ra ngoài. Các đoạn văn bản đang chép dở được giữ không mã hoá trong Speech/jobs và bị xoá khi xong hoặc khi xoá bản ghi âm; chúng không vào bản sao lưu hay đồng bộ. Bản chép lời được giữ làm tệp đính kèm của ghi chú, được sao lưu như các tệp đính kèm khác và cũng vào thư mục đồng bộ nếu bật đồng bộ. Bản này có chỗ sai và không thay cho biên bản họp. Ghi transcribe là off trong tệp chính sách để tắt'
  },
  '다른 녹음을 먼저 받아쓰고 있습니다. 끝나면 저절로 시작합니다.': {
    en: 'Another recording is being transcribed first. This one starts by itself after that.',
    ja: '先にほかの録音を文字に起こしています。終わると自動で始まります。',
    'zh-Hans': '正在先转写另一段录音，结束后会自动开始。',
    vi: 'Đang chép một bản ghi âm khác trước. Xong là tự bắt đầu.'
  },
  '받아쓴 글을 지웠습니다.': {
    en: 'Deleted the transcript.',
    ja: '文字起こしを削除しました。',
    'zh-Hans': '已删除转写文字。',
    vi: 'Đã xóa bản chép lời.'
  }
} as const satisfies TextTable
