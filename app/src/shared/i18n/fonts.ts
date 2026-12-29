/** 언어마다 앞에 두는 운영체제 글꼴. 한국어 글꼴에도 한자와 가나가 있어, 그 나라 글꼴을 먼저 적어야 한자가 제 나라 모양으로 나온다. 화면은 base.css가 같은 순서로 적는다 */
import { lang } from '.'
import type { Lang } from './langs'

const SANS: Readonly<Partial<Record<Lang, string>>> = {
  ja: "'Hiragino Sans', 'Yu Gothic UI', Meiryo, 'Noto Sans JP'",
  'zh-Hans': "'PingFang SC', 'Microsoft YaHei UI', 'Microsoft YaHei', 'Noto Sans SC'"
}
/** 내보내는 문서의 스타일을 지금 언어에 맞춘다. 일본어와 중국어는 띄어 쓰지 않아 낱말로 줄을 나눌 수 없다 */
export function localCss(css: string): string {
  const own = SANS[lang()]
  return own ? css.replace(/(['"])Malgun Gothic\1/g, `${own}, $&`).replaceAll('word-break: keep-all', 'word-break: normal') : css
}
