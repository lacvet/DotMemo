/**
 * 받아쓴 글의 글자를 보고 무슨 말이었는지 안다. 모델은 어느 언어를 넘겨도 거의 같은 글을 적지만,
 * 띄어 쓰는 말과 안 쓰는 말을 바꿔 넘기면 낱말을 잘못 나눈다. 일본어 30초가 한 낱말이 되거나 영어 낱말이 조각난다(잰 값: Docs/20261229_v1.1.0_Languages.md)
 */
import type { SpeechLang } from '../../shared/tools/speech'

const count = (text: string, re: RegExp): number => text.match(re)?.length ?? 0
/** 띄어 쓰지 않는 말 */
const TIGHT: readonly SpeechLang[] = ['ja', 'zh']
/** 베트남어에만 있는 글자 */
const VIET = /[ăđơưĂĐƠƯ\u1ea0-\u1ef9]/

/** now로 받아쓴 글에 맞는 말. 바꿀 까닭이 없으면 now 그대로다 */
export function heardIn(text: string, now: SpeechLang): SpeechLang {
  const kana = count(text, /[\p{Script=Hiragana}\p{Script=Katakana}]/gu)
  const tight = kana + count(text, /\p{Script=Han}/gu)
  const hangul = count(text, /\p{Script=Hangul}/gu)
  // 로마자는 같은 말에 글자가 더 많이 든다
  const latin = count(text, /\p{Script=Latin}/gu) * 0.4
  if (tight + hangul + latin < 4) return now
  if (tight > hangul + latin) return kana > tight / 10 ? 'ja' : 'zh'
  if (!TIGHT.includes(now)) return now
  return hangul > latin ? 'ko' : VIET.test(text) ? 'vi' : 'en'
}
