/**
 * 앱에 든 글꼴을 설정을 읽기 전에 미리 읽는다. 글꼴 네 개를 푸는 데 0.1초쯤 걸려,
 * 화면을 그릴 때 읽기 시작하면 그만큼 첫 화면이 늦는다.
 */
import { lang } from '../../../shared/i18n'
import type { Lang } from '../../../shared/i18n/langs'
import { api } from './api'

const KEY = 'ui-font'
export const APP_FONT = 'IBM Plex Sans KR'
/** 앱에 든 글꼴에는 가나, 한자, 베트남어 글자가 없다. 그 언어에서는 글자가 섞이지 않게 운영체제 글꼴을 쓴다 */
const fits = (l: Lang): boolean => l === 'ko' || l === 'en'
/** 설정한 글꼴 가운데 화면에 쓸 것. 빈 글이면 운영체제 글꼴이다 */
export const shownFont = (font = ''): string => (font === APP_FONT && !fits(lang()) ? '' : font.replace(/['"\\;]/g, ''))

export function loadAppFont(): void {
  // 지난번에 다른 글꼴을 썼으면 읽지 않는다. 처음 켰으면 기본 글꼴이다
  // 글을 읽기 전이라 lang()은 아직 한국어다
  if (!fits(api.lang) || (localStorage.getItem(KEY) ?? APP_FONT) !== APP_FONT) return
  for (const weight of [400, 500, 600, 700]) document.fonts.load(`${weight} 14px '${APP_FONT}'`, '가').catch(() => {})
}
export const rememberFont = (name: string): void => localStorage.setItem(KEY, name)
