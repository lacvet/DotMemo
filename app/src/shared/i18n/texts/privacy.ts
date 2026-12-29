import type { TextTable } from '.'

export default {
  '그대로 내보내기': { en: 'Export as is', ja: 'そのままエクスポート', 'zh-Hans': '直接导出', vi: 'Xuất nguyên trạng' },
  '그대로 복사': { en: 'Copy as is', ja: 'そのままコピー', 'zh-Hans': '直接复制', vi: 'Sao chép nguyên trạng' },
  '그대로 인쇄': { en: 'Print as is', ja: 'そのまま印刷', 'zh-Hans': '直接打印', vi: 'In nguyên trạng' },
  '{n}개 가리고 내보내기': { en: 'Redact {n} and export', ja: '{n}件を隠してエクスポート', 'zh-Hans': '遮盖 {n} 处并导出', vi: 'Che {n} mục rồi xuất' },
  '{n}개 가리고 복사': { en: 'Redact {n} and copy', ja: '{n}件を隠してコピー', 'zh-Hans': '遮盖 {n} 处并复制', vi: 'Che {n} mục rồi sao chép' },
  '{n}개 가리고 인쇄': { en: 'Redact {n} and print', ja: '{n}件を隠して印刷', 'zh-Hans': '遮盖 {n} 处并打印', vi: 'Che {n} mục rồi in' },
  '개인정보로 보이는 번호가 있습니다': { en: 'Some numbers look like personal information', ja: '個人情報と思われる番号があります', 'zh-Hans': '发现疑似个人信息的号码', vi: 'Có số trông giống thông tin cá nhân' },
  '기록 {total}개 가운데 {n}개에서 찾았습니다.': { en: 'Found in {n} of {total} notes.', ja: 'ノート{total}件のうち{n}件で見つかりました。', 'zh-Hans': '在 {total} 条笔记中的 {n} 条里发现。', vi: 'Tìm thấy trong {n} trên {total} ghi chú.' },
  '내보낼 글에서 찾았습니다.': { en: 'Found in the text you’re sending out.', ja: 'エクスポートする文章で見つかりました。', 'zh-Hans': '在要导出的文字中发现。', vi: 'Tìm thấy trong nội dung sắp gửi ra ngoài.' },
  '고른 것은 내보내는 글에서만 가리고, 원래 기록은 그대로 둡니다.': {
    en: 'Checked items are redacted only in the text you send out. The original notes stay as they are.',
    ja: '選んだものはエクスポートする文章でだけ隠し、元のノートはそのまま残します。',
    'zh-Hans': '所选内容仅在导出的文字中遮盖，原笔记保持不变。',
    vi: 'Mục đã chọn chỉ bị che trong nội dung gửi ra ngoài. Ghi chú gốc giữ nguyên.'
  },
  '{name} 찾은 곳 {n}개': { en: '{name}: found in {n, plural, one {# place} other {# places}}', ja: '{name}: {n}か所で検出', 'zh-Hans': '{name}：发现 {n} 处', vi: '{name}: tìm thấy {n} chỗ' },
  '그 밖에 {n}곳': { en: '{n, plural, one {# more place} other {# more places}}', ja: 'ほか{n}か所', 'zh-Hans': '另有 {n} 处', vi: 'Còn {n} chỗ khác' },
  '<b>링크 주소에 든 {n}개는 가리지 못합니다.</b> 가리면 링크가 끊기기 때문입니다.': {
    en: '<b>{n, plural, one {# number in a link address} other {# numbers in link addresses}} can’t be redacted.</b> Redacting would break the link.',
    ja: '<b>リンク先のアドレスに含まれる{n}件は隠せません。</b>隠すとリンクが切れるためです。',
    'zh-Hans': '<b>链接地址中的 {n} 处无法遮盖。</b>遮盖会使链接失效。',
    vi: '<b>Không che được {n} số nằm trong địa chỉ liên kết.</b> Che đi sẽ làm hỏng liên kết.'
  },
  '번호의 모양과 앞뒤 글, 표의 열 이름으로 찾습니다. 놓치거나 잘못 찾은 것이 있을 수 있습니다.': {
    en: 'Numbers are found by their shape, the text around them, and table column names. Some may be missed or matched by mistake.',
    ja: '番号の形、前後の文、表の列名をもとに探します。見落としや誤検出がある場合があります。',
    'zh-Hans': '根据号码的格式、前后文字和表格列名查找。可能会有遗漏或误判。',
    vi: 'Tìm theo dạng của số, chữ xung quanh và tên cột trong bảng. Có thể bỏ sót hoặc nhận nhầm.'
  },
  '첨부 파일과 그림 속은 보지 않습니다. 알릴 번호는 설정의 보안에서 바꿉니다.': {
    en: 'Attachments and the insides of images aren’t checked. Choose which numbers to flag under Security in Settings.',
    ja: '添付ファイルと画像の中は確認しません。知らせる番号は設定の「セキュリティ」で変更します。',
    'zh-Hans': '不检查附件和图片中的内容。可在设置的“安全”中更改要提示的号码。',
    vi: 'Không kiểm tra tệp đính kèm và nội dung trong ảnh. Đổi loại số cần báo ở mục “Bảo mật” trong Cài đặt.'
  },
  '주민등록번호': { en: 'Resident registration number (Korea)', ja: '住民登録番号(韓国)', 'zh-Hans': '居民登记号码（韩国）', vi: 'Số đăng ký cư trú (Hàn Quốc)' },
  '외국인등록번호': { en: 'Foreigner registration number (Korea)', ja: '外国人登録番号(韓国)', 'zh-Hans': '外国人登录号（韩国）', vi: 'Số đăng ký người nước ngoài (Hàn Quốc)' },
  '여권번호': { en: 'Passport number', ja: 'パスポート番号', 'zh-Hans': '护照号码', vi: 'Số hộ chiếu' },
  '운전면허번호': { en: 'Driver’s license number', ja: '運転免許証番号', 'zh-Hans': '驾驶证号码', vi: 'Số giấy phép lái xe' },
  '카드번호': { en: 'Card number', ja: 'カード番号', 'zh-Hans': '银行卡号', vi: 'Số thẻ' },
  '계좌번호': { en: 'Bank account number', ja: '口座番号', 'zh-Hans': '银行账号', vi: 'Số tài khoản ngân hàng' },
  '휴대전화 번호': { en: 'Mobile phone number', ja: '携帯電話番号', 'zh-Hans': '手机号码', vi: 'Số điện thoại di động' }
} as const satisfies TextTable
