/** 지금 언어를 환경 값으로 넘긴다. 화면의 preload는 창을 띄우거나 다시 읽을 때, 작업 스레드는 시작할 때 받는다. Electron을 모른다 */
import { loadPack } from 'virtual:texts'
import { setTexts, type Texts } from '../../shared/i18n'
import { isLang, type Lang } from '../../shared/i18n/langs'

export const ENV = 'SNOTION_LANG'
export const readTexts = async (lang: Lang): Promise<Texts> => (lang === 'ko' ? {} : loadPack('main', lang))
/** 작업 스레드가 시작할 때 부른다 */
export async function readEnvLang(): Promise<void> {
  const lang = process.env[ENV]
  if (isLang(lang) && lang !== 'ko') setTexts(lang, await readTexts(lang))
}
