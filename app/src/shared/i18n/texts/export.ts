import type { TextTable } from '.'

export default {
  'Word 문서': { en: 'Word document', ja: 'Word文書', 'zh-Hans': 'Word 文档', vi: 'Tài liệu Word' },
  'PNG 이미지': { en: 'PNG image', ja: 'PNG画像', 'zh-Hans': 'PNG 图片', vi: 'Ảnh PNG' },
  'ZIP 압축 파일': { en: 'ZIP archive', ja: 'ZIPファイル', 'zh-Hans': 'ZIP 压缩文件', vi: 'Tệp nén ZIP' },
  '주@@각주': { en: 'Note', ja: '注', 'zh-Hans': '注', vi: 'Ghi chú' },
  'Excel로 저장': { en: 'Save as Excel', ja: 'Excelとして保存', 'zh-Hans': '保存为 Excel', vi: 'Lưu thành Excel' },
  '한 칸에 32,767자까지만 담겨 {n}칸을 잘라 넣었습니다.': { en: 'A cell holds up to 32,767 characters, so {n, plural, one {# cell was} other {# cells were}} cut short.', ja: '1つのセルには32,767文字までしか入らないため、{n}個のセルを途中で切りました。', 'zh-Hans': '每个单元格最多 32,767 个字符，因此有 {n} 个单元格被截断。', vi: 'Mỗi ô chứa tối đa 32.767 ký tự nên {n} ô đã bị cắt bớt.' },
  '표를 Excel 파일로 저장했습니다.': { en: 'The table was saved as an Excel file.', ja: '表をExcelファイルに保存しました。', 'zh-Hans': '表格已保存为 Excel 文件。', vi: 'Đã lưu bảng thành tệp Excel.' },
  'Excel 통합 문서': { en: 'Excel workbook', ja: 'Excelブック', 'zh-Hans': 'Excel 工作簿', vi: 'Sổ làm việc Excel' },
  '표가 너무 커서 저장하지 않았습니다. Excel은 1,048,576줄, 16,384열까지 담습니다.': { en: 'The table is too large to save. Excel holds up to 1,048,576 rows and 16,384 columns.', ja: '表が大きすぎるため保存しませんでした。Excelには1,048,576行、16,384列まで入ります。', 'zh-Hans': '表格过大，未保存。Excel 最多容纳 1,048,576 行、16,384 列。', vi: 'Bảng quá lớn nên chưa lưu. Excel chứa tối đa 1.048.576 hàng và 16.384 cột.' },
  '지원하지 않는 형식입니다.': { en: 'This format isn’t supported.', ja: '対応していない形式です。', 'zh-Hans': '不支持此格式。', vi: 'Định dạng này không được hỗ trợ.' },
  '내보낼 기록을 고르세요.': { en: 'Select notes to export.', ja: 'エクスポートするノートを選んでください。', 'zh-Hans': '请选择要导出的笔记。', vi: 'Hãy chọn ghi chú cần xuất.' },
  'ZIP 만드는 중': { en: 'Creating ZIP', ja: 'ZIPを作成中', 'zh-Hans': '正在创建 ZIP', vi: 'Đang tạo ZIP' },
  '내보내기 완료': { en: 'Export finished', ja: 'エクスポート完了', 'zh-Hans': '导出完成', vi: 'Đã xuất xong' },
  '기록 {n}건': { en: '{n, plural, one {# note} other {# notes}}', ja: 'ノート{n}件', 'zh-Hans': '{n} 条笔记', vi: '{n} ghi chú' },
  '내보낼 폴더 선택': { en: 'Choose export folder', ja: 'エクスポート先のフォルダーを選択', 'zh-Hans': '选择导出文件夹', vi: 'Chọn thư mục xuất' },
  '파일을 저장할 수 없습니다. 다른 프로그램에서 열려 있거나 쓰기 권한이 없습니다.': {
    en: 'Couldn’t save the file. It’s open in another program, or you don’t have permission to write to it.',
    ja: 'ファイルを保存できません。ほかのプログラムで開かれているか、書き込み権限がありません。',
    'zh-Hans': '无法保存文件。文件可能已在其他程序中打开，或没有写入权限。',
    vi: 'Không lưu được tệp. Tệp đang mở trong chương trình khác hoặc bạn không có quyền ghi.'
  },
  '[이미지: {properties}]': { en: '[Image: {properties}]', ja: '[画像: {properties}]', 'zh-Hans': '[图片：{properties}]', vi: '[Ảnh: {properties}]' },
  '문서 만드는 중': { en: 'Creating document', ja: '文書を作成中', 'zh-Hans': '正在创建文档', vi: 'Đang tạo tài liệu' },
  '내보내는 중 {at}/{n}': { en: 'Exporting {at}/{n}', ja: 'エクスポート中 {at}/{n}', 'zh-Hans': '正在导出 {at}/{n}', vi: 'Đang xuất {at}/{n}' },
  '[이미지를 찾을 수 없음: {alt}]': { en: '[Image not found: {alt}]', ja: '[画像が見つかりません: {alt}]', 'zh-Hans': '[找不到图片：{alt}]', vi: '[Không tìm thấy ảnh: {alt}]' },
  '끝냄 {on}': { en: 'Done {on}', ja: '完了 {on}', 'zh-Hans': '完成 {on}', vi: 'Xong {on}' },
  '본문으로': { en: 'Back to text', ja: '本文に戻る', 'zh-Hans': '返回正文', vi: 'Quay lại nội dung' },
  '기본 (라이트)': { en: 'Default (Light)', ja: '標準 (ライト)', 'zh-Hans': '默认 (浅色)', vi: 'Mặc định (Sáng)' },
  '다크 모드': { en: 'Dark mode', ja: 'ダークモード', 'zh-Hans': '深色模式', vi: 'Chế độ tối' },
  '[이미지{x}]': { en: '[Image{x}]', ja: '[画像{x}]', 'zh-Hans': '[图片{x}]', vi: '[Ảnh{x}]' },
  '문서를 여는 데 시간이 너무 오래 걸립니다.': { en: 'Opening the document is taking too long.', ja: '文書を開くのに時間がかかりすぎています。', 'zh-Hans': '打开文档耗时过长。', vi: 'Mở tài liệu mất quá nhiều thời gian.' },
  '이미지를 만들지 못했습니다.': { en: 'Couldn’t create the image.', ja: '画像を作成できませんでした。', 'zh-Hans': '无法创建图片。', vi: 'Không tạo được ảnh.' },
  '그림을 만드는 데 시간이 너무 오래 걸립니다.': { en: 'Creating the image is taking too long.', ja: '画像の作成に時間がかかりすぎています。', 'zh-Hans': '创建图片耗时过长。', vi: 'Tạo ảnh mất quá nhiều thời gian.' },
  '그림 파일을 찾지 못했습니다.': { en: 'The image file wasn’t found.', ja: '画像ファイルが見つかりません。', 'zh-Hans': '找不到图片文件。', vi: 'Không tìm thấy tệp ảnh.' },
  '움직이는 그림은 고칠 수 없습니다. 첫 장만 남기 때문입니다.': {
    en: 'Animated images can’t be edited, because only the first frame would be kept.',
    ja: '動く画像は編集できません。最初の1枚しか残らないためです。',
    'zh-Hans': '无法修改动态图片，因为只会保留第一帧。',
    vi: 'Không sửa được ảnh động vì chỉ giữ lại khung hình đầu tiên.'
  },
  '이 형식의 그림은 바꿔 저장할 수 없습니다.': { en: 'Images in this format can’t be replaced.', ja: 'この形式の画像は置き換えて保存できません。', 'zh-Hans': '无法替换保存此格式的图片。', vi: 'Không thay được ảnh có định dạng này.' },
  '그사이 그림 파일이 바뀌었습니다. 닫고 다시 여세요.': {
    en: 'The image file changed in the meantime. Close it and open it again.',
    ja: 'その間に画像ファイルが変わりました。閉じてから開き直してください。',
    'zh-Hans': '图片文件在此期间已更改。请关闭后重新打开。',
    vi: 'Tệp ảnh đã thay đổi trong lúc đó. Hãy đóng rồi mở lại.'
  },
  '그림은 바꿨지만 다시 고치는 자료를 치우지 못했습니다. 앱을 다시 켜고 조금 기다리면 치웁니다.': {
    en: 'The image was replaced, but the data for editing it again couldn’t be cleared. It will be cleared shortly after you restart the app.',
    ja: '画像は置き換えましたが、編集し直すためのデータを片付けられませんでした。アプリを開き直して少し待つと片付きます。',
    'zh-Hans': '图片已替换，但无法清理用于再次修改的数据。重新打开应用并稍等片刻后会自动清理。',
    vi: 'Đã thay ảnh nhưng chưa dọn được dữ liệu dùng để sửa lại. Hãy mở lại ứng dụng và đợi một chút, dữ liệu đó sẽ được dọn.'
  }
} as const satisfies TextTable
