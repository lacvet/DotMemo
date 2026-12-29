/** 창의 겉모습. 앱의 창과 도구의 창이 같은 테마와 글꼴을 쓴다 */
import { useEffect, useSyncExternalStore } from 'react'
import { resolveTheme } from '../../../shared/settings'
import { api } from './api'
import { rememberFont, shownFont } from './app-font'
import { useLang } from './lang'
import { byHand, crossFade, motionOf } from './motion'
import { watchPointer } from './pointer'
import { useSettings } from './queries'

const watch = (query: string): (() => boolean) => {
  const media = window.matchMedia(query)
  const on = (cb: () => void): (() => void) => { media.addEventListener('change', cb); return () => media.removeEventListener('change', cb) }
  return () => useSyncExternalStore(on, () => media.matches)
}
const useSystemDark = watch('(prefers-color-scheme: dark)')
const useReduced = watch('(prefers-reduced-motion: reduce)')

/** 테마, 움직임, 운영체제, 글자 크기를 화면에 적는다 */
export function useLook(): void {
  const settings = useSettings()
  const theme = resolveTheme(settings, useSystemDark())
  // 시험과 설명서는 설정과 상관없이 움직임 없이 돈다
  const reduced = useReduced()
  const level = api.still ? 'off' : motionOf(settings['v5_motion'], reduced)
  useEffect(() => { document.documentElement.dataset['motion'] = level }, [level])
  useEffect(() => {
    const root = document.documentElement
    const apply = (): void => { root.dataset['theme'] = theme }
    // 켤 때 설정을 읽어 바뀌는 것은 넘기지 않는다
    if (byHand() && root.dataset['theme'] !== theme) crossFade(apply)
    else apply()
  }, [theme])
  useEffect(() => { document.documentElement.dataset['platform'] = api.platform }, [])
  useEffect(() => { document.documentElement.style.setProperty('--ui-size', `${settings['font_size']}px`) }, [settings])
  useEffect(watchPointer, [])
}
/** 설정한 화면 글꼴을 적용한다. 창마다 한 번 부른다 */
export function useUiFont(): void {
  const font = useSettings()['v5_ui_font']
  const lang = useLang()
  // biome-ignore lint/correctness/useExhaustiveDependencies: 언어가 바뀌면 글꼴의 순서도 바뀐다
  useEffect(() => {
    const el = document.documentElement.style
    rememberFont(font ?? '')
    el.removeProperty('--font-ui')
    const own = shownFont(font)
    if (own) el.setProperty('--font-ui', `'${own}', ${getComputedStyle(document.documentElement).getPropertyValue('--font-ui')}`)
  }, [font, lang])
}
