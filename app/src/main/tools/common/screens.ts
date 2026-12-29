/** 모니터와 창을 찾고 화면을 읽는다. 여러 도구가 함께 쓴다. 캡처 방지로 가려진 것은 가려진 채로 받으며, 피하려고 하지 않는다 */
import { release } from 'node:os'
import { desktopCapturer, type Rectangle, screen, shell, type Streams, systemPreferences } from 'electron'
import { tr } from '../../../shared/i18n'
import type { RawPicture } from '../../../shared/tools/raw'
import { since } from './timing'

export interface Monitor {
  id: string
  /** 운영체제의 좌표(배율을 나눈 값) */
  bounds: Rectangle
  workArea: Rectangle
  /** 실제 점의 수 */
  width: number
  height: number
}
/** 커서가 있는 모니터와, 그 모니터 그림에서의 점 */
export interface CursorAt {
  monitor: string
  x: number
  y: number
}
/** 화면을 그림으로 읽는 도구가 함께 쓰는 것 */
export interface ScreenReader {
  /** 화면을 읽을 권한. 맥만 묻는다 */
  granted(): boolean
  /** 운영체제의 권한 창을 띄운다. 켠 뒤에 앱을 다시 켜야 할 수 있어, 지금 되는지를 돌려준다 */
  ask(): Promise<boolean>
  openSettings(): Promise<void>
  monitors(): Monitor[]
  cursor(): CursorAt
  /** 모니터마다 한 장. 한 장을 읽을 때마다 바로 준다 */
  grab(monitors: readonly Monitor[], got: (id: string, picture: RawPicture) => void): Promise<void>
}

const { platform } = process
const isMac = platform === 'darwin'
const version = release().split('.').map(Number)
export const atLeast = (major: number, minor: number, build = 0): boolean =>
  version[0]! > major || (version[0] === major && (version[1]! > minor || (version[1] === minor && (version[2] ?? 0) >= build)))
/** 숨기기로 한 창이 찍은 것에서 정말 빠지는지. 윈도우는 10 2004(19041)부터 뺀다. 그 앞은 검게 나온다. 맥은 요즘 방식의 읽기에서 빠진다는 보장이 없다 */
export const UNSEEN = platform === 'win32' && atLeast(10, 0, 19041)

export const granted = (): boolean => !isMac || systemPreferences.getMediaAccessStatus('screen') === 'granted'
export async function ask(): Promise<boolean> {
  // 화면을 한 번 읽으려고 해야 맥이 권한 창을 띄우고 설정의 목록에 앱을 올린다
  await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 1, height: 1 } }).catch(() => [])
  return granted()
}
export function monitors(): Monitor[] {
  return screen.getAllDisplays().map((d) => {
    // 윈도우의 125% 같은 배율에서는 곱하면 한 점씩 어긋난다. 운영체제가 아는 값을 쓴다
    const real = process.platform === 'win32' ? screen.dipToScreenRect(null, d.bounds) : null
    const size = (n: number): number => Math.round(n * d.scaleFactor)
    return {
      id: String(d.id), bounds: d.bounds, workArea: d.workArea,
      width: real?.width ?? size(d.bounds.width), height: real?.height ?? size(d.bounds.height)
    }
  })
}
const TINY = { width: 0, height: 0 }
/** 도구 창이 getDisplayMedia로 읽을 창이나 모니터 */
export async function sourceOf(target: { type: 'window' | 'monitor'; id: string }, count: number): Promise<Streams['video'] | null> {
  const screens = target.type === 'monitor'
  const list = await desktopCapturer.getSources({ types: [screens ? 'screen' : 'window'], thumbnailSize: TINY })
  // 모니터가 하나면 운영체제가 번호를 주지 않을 때가 있다
  const s = list.find((x) => (screens ? x.display_id : x.id) === target.id) ?? (screens && count === 1 && list.length === 1 ? list[0] : undefined)
  return s ? { id: s.id, name: s.name } : null
}
export const reader: ScreenReader = {
  granted,
  ask,
  openSettings: () => shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture'),
  monitors,
  cursor() {
    const p = screen.getCursorScreenPoint()
    const id = String(screen.getDisplayNearestPoint(p).id)
    const m = monitors().find((x) => x.id === id)!
    return { monitor: id, x: Math.round(((p.x - m.bounds.x) * m.width) / m.bounds.width), y: Math.round(((p.y - m.bounds.y) * m.height) / m.bounds.height) }
  },
  async grab(list, got) {
    // 작은 모니터를 큰 크기로 받으면 늘어나 흐려진다. 크기가 같은 것끼리 묶어 읽는다
    for (const [, same] of Map.groupBy(list, (m) => `${m.width}x${m.height}`)) {
      const { width, height } = same[0]!
      const asked = performance.now()
      const sources = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width, height } })
      since('grab.sources', asked)
      for (const m of same) {
        const s = sources.find((x) => x.display_id === m.id) ?? (list.length === 1 && sources.length === 1 ? sources[0] : undefined)
        if (!s || s.thumbnail.isEmpty()) throw new Error(tr('화면을 읽지 못했습니다.'))
        const size = s.thumbnail.getSize()
        const copying = performance.now()
        const data = new Uint8Array(s.thumbnail.toBitmap())
        since('grab.copy', copying)
        got(m.id, { data, ...size })
      }
    }
  }
}
