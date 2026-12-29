import { THEMES } from '../../shared/settings'

/** 창이 그려지기 전에 보이는 바탕색. styles/themes.css의 --bg와 같아야 한다 (단위 테스트로 확인) */
export const THEME_BG: Record<string, string> = {
  'diamond-light': '#fefeff',
  'diamond-dark': '#19191f',
  light: '#ffffff',
  dark: '#1a1a2e',
  'notion-white': '#ffffff',
  colorful: '#13111c',
  dracula: '#282a36',
  github: '#ffffff',
  nord: '#2e3440',
  'solarized-dark': '#002b36'
}
/** 설정값에 맞는 nativeTheme.themeSource. 대화상자·메뉴·잠금 화면의 밝기를 앱 테마와 맞춘다 */
export function themeSource(theme: string): 'system' | 'light' | 'dark' {
  const t = THEMES.find((x) => x.value === theme)
  return t ? (t.dark ? 'dark' : 'light') : 'system'
}
