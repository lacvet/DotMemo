/**
 * 화면의 글. 키는 한국어 원문이고, 한국어에서는 글 묶음을 읽지 않는다.
 *
 *   tr('기록 {n}개', { n })          지금 언어의 글
 *   trLater('화면 캡처')             표에 적어 두는 글. 보일 때 tr로 읽는다
 *   tr('보기@@메뉴')                 같은 글이 자리에 따라 뜻이 다를 때. @@ 뒤는 화면에 나오지 않는다
 *
 * 저장하거나 견주는 글에는 쓰지 않는다. 언어에 따라 달라지면 두 컴퓨터의 기록이 갈라진다.
 */
import { type Lang, localeOf } from './langs'
import { fill, type Part, parse, type Value } from './message'
import type { TextKey } from './texts'

export type { Lang } from './langs'
export type { TextKey } from './texts'

type Names<K extends string> = K extends `${string}{${infer N}}${infer Rest}` ? N | Names<Rest> : never
/** 키에 적은 {값}을 빠짐없이 받는다 */
export type Args<K extends string> = [Names<K>] extends [never] ? [] : [{ readonly [N in Names<K>]: Value }]

declare const waiting: unique symbol
/** 아직 옮기지 않은 글. 글자가 아닌 형식이라 tr을 빠뜨리고 화면에 넣으면 tsc가 막는다 */
export interface Msg { readonly [waiting]: true }

export type Texts = Readonly<Record<string, string>>

let now: Lang = 'ko'
let texts: Texts = {}
let rules = new Intl.PluralRules('ko')
const parsed = new Map<string, Part[]>()

export const lang = (): Lang => now
/** Intl에 넘기는 이름 */
export const locale = (): string => localeOf(now)
/** 언어와 그 글을 함께 바꾼다. 같은 언어면 글을 더한다(도구나 설명서를 열 때) */
export function setTexts(next: Lang, more: Texts = {}): void {
  texts = next === now ? { ...texts, ...more } : more
  if (next !== now) parsed.clear()
  now = next
  rules = new Intl.PluralRules(localeOf(next))
  for (const cb of heard) cb()
}
const heard = new Set<() => void>()
/** 읽은 글이 바뀐 것을 듣는다. 화면은 lib/lang.ts의 onLang을 쓴다 */
export const onTexts = (cb: () => void): (() => void) => { heard.add(cb); return () => heard.delete(cb) }
/** 작업자에게 건넬 글 */
export const textsNow = (): { lang: Lang; texts: Texts } => ({ lang: now, texts })

/** 옮긴 글. 없으면 한국어 원문이다. 형식 검사와 시험을 지나면 없는 글이 없다 */
export function raw(key: string): string {
  const own = texts[key]
  if (own !== undefined) return own
  const at = key.indexOf('@@')
  return at < 0 ? key : key.slice(0, at)
}
function read(key: string, values?: Readonly<Record<string, Value>>): string {
  if (!values) return raw(key)
  let parts = parsed.get(key)
  if (!parts) parsed.set(key, (parts = parse(raw(key))))
  return fill(parts, values, rules)
}
export function tr<K extends TextKey>(key: K, ...args: Args<K>): string
export function tr(msg: Msg): string
export function tr(key: string | Msg, values?: Readonly<Record<string, Value>>): string {
  return read(key as string, values)
}
export const trLater = <K extends TextKey>(key: K): [Names<K>] extends [never] ? Msg : never => key as never
/** Msg가 든 표를 글자로 적는 모양 */
type Plain<T> = T extends Msg ? string : T extends string ? T : T extends object ? { readonly [K in keyof T]: Plain<T[K]> } : T
/** 설명서처럼 긴 글이 든 표. 안에 적은 한글을 모두 옮길 글로 본다. 값은 끼우지 못하고, 빠진 번역은 tsc가 아니라 시험이 찾는다 */
export const trAll = <T>(table: Plain<T>): T => table as never
/** 표에 적은 한국어. 다른 언어의 화면에서도 한국어 이름으로 찾게 할 때 */
export const original = (msg: Msg): string => (msg as unknown as string).split('@@')[0]!
/** 어느 언어에서나 같은 이름을 옮길 글과 한 표에 둘 때 */
export const same = (name: string): Msg => name as never
/** 표의 이름을 지금 언어로 읽은 목록. 고르기와 메뉴에 넘길 때 */
export const named = <T extends { readonly label: Msg }>(list: readonly T[]): (Omit<T, 'label'> & { label: string })[] => list.map((x) => ({ ...x, label: tr(x.label) }))
/** 일본어와 중국어는 띄어 쓰지 않는다 */
const spaced = (): boolean => now !== 'ja' && now !== 'zh-Hans'
/** 문장이나 '1시간 5분' 같은 조각을 차례로 잇는다 */
export const sentences = (...parts: (string | false | null | undefined | 0)[]): string => parts.filter(Boolean).join(spaced() ? ' ' : '')
/** 이름을 늘어놓는다 */
export const listed = (names: readonly string[]): string => names.join(spaced() ? ', ' : '、')
