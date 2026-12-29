/** 화면의 언어. 하나를 더하려면 여기에 한 줄을 적고 texts의 글마다 그 언어를 채운다. 빠진 글은 tsc가 알려 준다 */
export const LANGS = [
  { id: 'ko', name: '한국어', locale: 'ko-KR' },
  { id: 'en', name: 'English', locale: 'en-US' },
  { id: 'ja', name: '日本語', locale: 'ja-JP' },
  // html의 lang에도 이 값을 쓴다. 번체를 더할 때는 zh-Hant로 한다
  { id: 'zh-Hans', name: '简体中文', locale: 'zh-CN' },
  { id: 'vi', name: 'Tiếng Việt', locale: 'vi-VN' }
] as const
export type Lang = (typeof LANGS)[number]['id']
/** 글 묶음에 적는 언어. 한국어는 글 자체가 키다 */
export type OtherLang = Exclude<Lang, 'ko'>
export const OTHER_LANGS = LANGS.map((l) => l.id).filter((id): id is OtherLang => id !== 'ko')

export const LANG_KEY = 'v5_language'
export const isLang = (x: unknown): x is Lang => LANGS.some((l) => l.id === x)
export const localeOf = (lang: Lang): string => LANGS.find((l) => l.id === lang)!.locale

/**
 * 시스템의 언어 목록(좋아하는 차례)에서 처음 맞는 언어. 없으면 영어다.
 * 중국어는 간체뿐이므로 번체를 쓰는 컴퓨터에서도 간체를 보인다
 */
export function fromSystem(tags: readonly string[]): Lang {
  for (const tag of tags) {
    const head = tag.toLowerCase().split(/[-_]/)[0]!
    const lang = LANGS.find((l) => l.id.split('-')[0] === head)
    if (lang) return lang.id
  }
  return 'en'
}
/** 설정값을 읽는다. 적혀 있지 않으면 다국어가 나오기 전부터 쓰던 자료이므로 한국어다 */
export const readLang = (value: string | undefined, system: readonly string[]): Lang =>
  isLang(value) ? value : value === 'system' ? fromSystem(system) : 'ko'
