/** AI가 쓴 문장이 원래 글에 있는 것인지 본다. 초안과 보고서의 요약이 함께 쓴다 */

const numbers = (text: string): string[] => (text.replace(/(?<=\d),(?=\d{3})/g, '').match(/\d+(?:\.\d+)*/g) ?? []).map((x) => x.replace(/^0+(?=\d)/, ''))
/** 원래 글에 없는 숫자를 적었거나 훨씬 길어졌으면 지어낸 것이 섞였다고 본다. known은 앱이 아는 숫자다 */
export const faithful = (from: string, to: string, known: readonly number[] = []): boolean => {
  const have = new Set([...numbers(from), ...known.map(String)])
  return numbers(to).every((x) => have.has(x)) && to.length <= from.length * 3 + 60
}

const HANGUL = /\p{Script=Hangul}/u
const KANA_HAN = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u
const pairs = (word: string): string[] => Array.from({ length: word.length - 1 }, (_, i) => word.slice(i, i + 2))
/**
 * 낱말의 조각. 일본어와 중국어는 띄어 쓰지 않아 두 글자씩, 한글과 다른 글자는 낱말의 앞만 본다.
 * 조사와 어미는 낱말의 뒤에 붙으므로 ‘받아야 한다’처럼 말끝이 길어도 견주는 데 끼지 않는다. whole은 합친 말 속의 낱말까지 찾게 한글도 두 글자씩 모두 본다
 */
function bits(text: string, whole: boolean): Set<string> {
  const out = new Set<string>()
  // 숫자에 붙은 말(14일까지, 3건을)은 숫자와 함께 faithful이 본다
  for (const [word] of text.normalize('NFC').toLowerCase().replace(/\d[\d.,]*\p{Script=Hangul}*/gu, ' ').matchAll(/\p{Script=Hangul}+|[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー]+|\p{L}+/gu)) {
    if (KANA_HAN.test(word) || (whole && HANGUL.test(word))) for (const p of pairs(word)) out.add(p)
    else if (word.length > (HANGUL.test(word) ? 1 : 2)) out.add(word.slice(0, HANGUL.test(word) ? 2 : 5))
  }
  return out
}
/** 요약의 낱말 가운데 근거에도 있는 것의 비율 */
export function shared(from: string, to: string): number {
  const [have, mine] = [bits(from, true), bits(to, false)]
  if (!mine.size) return 0
  let n = 0
  for (const b of mine) if (have.has(b)) n++
  return n / mine.size
}
