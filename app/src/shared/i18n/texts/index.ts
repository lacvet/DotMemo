/** 글 묶음의 표. 실행할 때는 읽지 않는다: 빌드(build/texts)가 창과 언어마다 쓰는 글만 뽑는다 */
import type { OtherLang } from '../langs'

export type Entry = Readonly<Record<OtherLang, string>>
/** 한국어 원문 → 네 언어의 글 */
export type TextTable = Readonly<Record<string, Entry>>

type Tables = typeof import('./all')
export type TextKey = { [F in keyof Tables]: keyof Tables[F] }[keyof Tables] & string
