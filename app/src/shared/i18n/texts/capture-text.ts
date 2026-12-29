import type { TextTable } from '.'

/** 화면 글자 복사 */
export default {
  '글자 복사': { en: 'Copy text', ja: '文字をコピー', 'zh-Hans': '复制文字', vi: 'Sao chép chữ' },
  '화면 글자 복사': { en: 'Copy text from screen', ja: '画面の文字をコピー', 'zh-Hans': '复制屏幕文字', vi: 'Sao chép chữ trên màn hình' },
  '다른 앱을 쓰는 중에도 고른 자리의 글자를 읽어 복사합니다.': { en: 'Reads the text in the area you select and copies it, even while you use another app.', ja: 'ほかのアプリを使っているときも、選んだ範囲の文字を読み取ってコピーします。', 'zh-Hans': '使用其他应用时，也能读取所选区域的文字并复制。', vi: 'Đọc và sao chép chữ trong vùng bạn chọn, kể cả khi đang dùng ứng dụng khác.' },
  '이 버전에는 그림의 글자를 읽는 기능이 없습니다.': { en: 'This version can’t read text in pictures.', ja: 'このバージョンでは画像の文字を読み取れません。', 'zh-Hans': '此版本无法读取图片中的文字。', vi: 'Phiên bản này không đọc được chữ trong hình.' },
  '글자가 작으면 화면을 확대하고 다시 찍어 보세요.': { en: 'If the text is small, zoom in and capture it again.', ja: '文字が小さい場合は、画面を拡大してもう一度撮ってください。', 'zh-Hans': '如果文字太小，请放大画面后重新截取。', vi: 'Nếu chữ nhỏ, hãy phóng to màn hình rồi chụp lại.' },
  '그림이 너무 큽니다. 글자가 있는 곳만 골라 다시 찍으세요.': { en: 'The picture is too large. Select only the part with text and capture it again.', ja: '画像が大きすぎます。文字のある部分だけを選んで、もう一度撮ってください。', 'zh-Hans': '图片太大。请只选择有文字的部分重新截取。', vi: 'Hình quá lớn. Hãy chọn riêng phần có chữ rồi chụp lại.' },
  '컴퓨터가 바쁘거나 메모리가 모자랄 수 있습니다. 잠시 뒤에 다시 찍으세요.': { en: 'The computer may be busy or low on memory. Try again in a moment.', ja: 'パソコンが忙しいか、メモリが足りない可能性があります。少し待ってからもう一度撮ってください。', 'zh-Hans': '电脑可能正忙或内存不足。请稍后重新截取。', vi: 'Máy có thể đang bận hoặc thiếu bộ nhớ. Hãy chụp lại sau giây lát.' },
  '글자를 읽는 중': { en: 'Reading text', ja: '文字を読み取り中', 'zh-Hans': '正在读取文字', vi: 'Đang đọc chữ' },
  '고른 곳이 넓고 글자가 많으면 30초쯤 걸립니다.': { en: 'A large area with a lot of text takes about 30 seconds.', ja: '範囲が広く文字が多いと、30秒ほどかかります。', 'zh-Hans': '区域较大且文字较多时，大约需要 30 秒。', vi: 'Vùng rộng và nhiều chữ mất khoảng 30 giây.' },
  '글자를 찾지 못했습니다': { en: 'No text found', ja: '文字が見つかりませんでした', 'zh-Hans': '未找到文字', vi: 'Không tìm thấy chữ' },
  '글자를 읽지 못했습니다': { en: 'Couldn’t read the text', ja: '文字を読み取れませんでした', 'zh-Hans': '无法读取文字', vi: 'Không đọc được chữ' },
  '그림 보기': { en: 'View picture', ja: '画像を見る', 'zh-Hans': '查看图片', vi: 'Xem hình' },
  '글자를 복사했습니다': { en: 'Text copied', ja: '文字をコピーしました', 'zh-Hans': '文字已复制', vi: 'Đã sao chép chữ' },
  '오래 걸려 일부만 읽었습니다. 글자가 있는 곳만 골라 다시 찍으세요.': { en: 'Only part was read because it took too long. Select only the part with text and capture it again.', ja: '時間がかかりすぎたため、一部だけを読み取りました。文字のある部分だけを選んで、もう一度撮ってください。', 'zh-Hans': '耗时过长，只读取了一部分。请只选择有文字的部分重新截取。', vi: 'Mất quá nhiều thời gian nên chỉ đọc được một phần. Hãy chọn riêng phần có chữ rồi chụp lại.' },
  '틀린 글자가 있을 수 있습니다. 숫자와 이름은 확인하세요.': { en: 'Some characters may be wrong. Check numbers and names.', ja: '間違った文字が含まれることがあります。数字と名前は確認してください。', 'zh-Hans': '可能有误读的字符。请核对数字和姓名。', vi: 'Có thể có ký tự sai. Hãy kiểm tra số và tên.' },
  '고친 글 복사': { en: 'Copy edited text', ja: '直した文字をコピー', 'zh-Hans': '复制修改后的文字', vi: 'Sao chép chữ đã sửa' }
} satisfies TextTable
