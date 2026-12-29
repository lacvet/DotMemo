import type { TextTable } from '.'

/** 캡처 속도 재기 */
export default {
  '캡처 속도 재기': { en: 'Measure capture speed', ja: 'キャプチャの速度を測る', 'zh-Hans': '测量截图速度', vi: 'Đo tốc độ chụp màn hình' },
  '화면을 몇 번 읽어 걸린 시간을 잽니다. 그림은 저장하거나 보이지 않고 버립니다.': { en: 'Reads the screen a few times and times it. The pictures are discarded without being saved or shown.', ja: '画面を数回読み取って、かかった時間を測ります。画像は保存も表示もせずに破棄します。', 'zh-Hans': '读取几次屏幕并记录耗时。图片不保存、不显示，直接丢弃。', vi: 'Đọc màn hình vài lần và đo thời gian. Hình được bỏ đi, không lưu và không hiển thị.' },
  '느림 지연 성능 측정 진단': { en: 'slow delay lag performance timing diagnostics', ja: '遅い 遅延 性能 計測 診断', 'zh-Hans': '慢 延迟 性能 测量 诊断', vi: 'chậm trễ hiệu năng đo chẩn đoán' },
  '모니터': { en: 'Displays', ja: 'モニター', 'zh-Hans': '显示器', vi: 'Màn hình' },
  '화면 읽기': { en: 'Reading the screen', ja: '画面の読み取り', 'zh-Hans': '读取屏幕', vi: 'Đọc màn hình' },
  '읽은 그림 옮기기': { en: 'Moving the picture', ja: '読み取った画像の受け渡し', 'zh-Hans': '传递读取的图片', vi: 'Chuyển hình đã đọc' },
  '덮는 창 만들기': { en: 'Creating the selection window', ja: '選択ウィンドウの作成', 'zh-Hans': '创建选择窗口', vi: 'Tạo cửa sổ chọn vùng' },
  '누르고 뜨기까지, 새 창': { en: 'Press to ready, new window', ja: '押してから表示まで（新しいウィンドウ）', 'zh-Hans': '从按下到显示（新窗口）', vi: 'Từ lúc bấm đến khi hiện, cửa sổ mới' },
  '누르고 뜨기까지, 미리 만든 창': { en: 'Press to ready, window made ahead', ja: '押してから表示まで（事前に作ったウィンドウ）', 'zh-Hans': '从按下到显示（预先创建的窗口）', vi: 'Từ lúc bấm đến khi hiện, cửa sổ tạo sẵn' },
  '절차 기록 한 장 적기': { en: 'Saving one step', ja: '手順1件の記録', 'zh-Hans': '记录一个步骤', vi: 'Ghi một bước' },
  '최근 사용: {name}': { en: 'Recent use: {name}', ja: '最近の利用: {name}', 'zh-Hans': '最近使用: {name}', vi: 'Dùng gần đây: {name}' },
  '처음 {first} ms, 가운데 {middle} ms ({n}번)': { en: 'first {first} ms, median {middle} ms ({n} readings)', ja: '初回 {first} ms、中央値 {middle} ms（{n}回）', 'zh-Hans': '首次 {first} ms，中位数 {middle} ms（{n} 次）', vi: 'lần đầu {first} ms, trung vị {middle} ms ({n} lần)' },
  '잰 값을 복사했습니다.': { en: 'Copied the measurements.', ja: '測定値をコピーしました。', 'zh-Hans': '已复制测量值。', vi: 'Đã sao chép kết quả đo.' },
  '캡처 속도': { en: 'Capture speed', ja: 'キャプチャの速度', 'zh-Hans': '截图速度', vi: 'Tốc độ chụp màn hình' },
  '속도를 재는 중…': { en: 'Measuring…', ja: '測定中…', 'zh-Hans': '正在测量…', vi: 'Đang đo…' },
  '속도 재기': { en: 'Measure', ja: '速度を測る', 'zh-Hans': '测量速度', vi: 'Đo tốc độ' },
  '속도 재기를 중간에 그만두었습니다.': { en: 'The measurement was stopped before it finished.', ja: '速度の測定を途中で中止しました。', 'zh-Hans': '速度测量已中途停止。', vi: 'Đã dừng đo giữa chừng.' },
  '찍는 중에는 속도를 재지 못합니다.': { en: 'Speed can’t be measured while a capture is in progress.', ja: 'キャプチャ中は速度を測れません。', 'zh-Hans': '截图进行中无法测量速度。', vi: 'Không thể đo tốc độ khi đang chụp.' }
} satisfies TextTable
