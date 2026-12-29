import type { TextTable } from '.'

/** 5.32.0의 서식 막대와 본문 확대 */
export default {
  '여러 종류': { en: 'Mixed', ja: '複数の種類', 'zh-Hans': '多种类型', vi: 'Nhiều loại' },
  '본문 {n}%': { en: 'Text {n}%', ja: '本文 {n}%', 'zh-Hans': '正文 {n}%', vi: 'Nội dung {n}%' },
  '원래 크기로': { en: 'Reset size', ja: '元のサイズに戻す', 'zh-Hans': '恢复原大小', vi: 'Về cỡ ban đầu' },
  '본문 확대': { en: 'Text zoom', ja: '本文の拡大', 'zh-Hans': '正文缩放', vi: 'Phóng to nội dung' },
  '본문에서 {key}을 누른 채 휠을 굴려도 바뀝니다.': { en: 'You can also hold {key} and scroll over the text.', ja: '本文で {key} を押しながらホイールを回しても変わります。', 'zh-Hans': '也可以在正文中按住 {key} 并滚动滚轮来更改。', vi: 'Bạn cũng có thể giữ {key} và lăn con lăn trên nội dung.' },
  '마우스가 있던 자리 보기': { en: 'Show where the cursor was', ja: 'カーソルのあった場所を表示', 'zh-Hans': '显示光标所在位置', vi: 'Hiện vị trí con trỏ' },
  '배율 줌 축소 휠': { en: 'zoom scale shrink wheel', ja: '倍率 ズーム 縮小 ホイール', 'zh-Hans': '缩放 比例 缩小 滚轮', vi: 'thu phóng tỉ lệ thu nhỏ con lăn' }
} satisfies TextTable
