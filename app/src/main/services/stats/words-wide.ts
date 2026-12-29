/** 한국어가 아닌 화면에서 세는 낱말. 띄어 쓰지 않는 일본어와 중국어는 ICU의 사전으로 나누고, 베트남어는 띄어 쓴 마디마다 센다 */
import { lang, locale } from '../../../shared/i18n'

const PLAIN = /[가-힣]+|[A-Za-z][A-Za-z0-9+#]*/g
const WIDE = /[가-힣]+|[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー々]+|\p{Script=Latin}[\p{Script=Latin}\p{M}0-9+#]*/gu
const JOINED = /^[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー々]/u
/** 뜻이 없어 세지 않는 낱말 */
export const STOP_WIDE = `こと もの これ それ あれ ため よう です ます する した して いる ある なる から まで など また および ください さん
  我们 你们 他们 这个 那个 这些 那些 一个 可以 没有 以及 因为 所以 但是 如果 就是 还是 进行 需要 已经 或者 并且 其他
  và của là có cho với các một những được trong không này đã để khi về từ đến như thì cũng sẽ đang bị bởi trên dưới tại hoặc nhưng nếu`.split(/\s+/)

let cut: { of: string; by: Intl.Segmenter } | null = null
function cutter(): Intl.Segmenter {
  if (cut?.of !== locale()) cut = { of: locale(), by: new Intl.Segmenter(locale(), { granularity: 'word' }) }
  return cut.by
}
export function wordsIn(text: string): string[] {
  const t = text.normalize('NFC')
  if (lang() === 'ko') return t.match(PLAIN) ?? []
  return [...t.matchAll(WIDE)].flatMap(([w]) => (JOINED.test(w) ? [...cutter().segment(w)].map((s) => s.segment) : [w]))
}
