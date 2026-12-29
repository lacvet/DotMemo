/** 녹화가 쓰는 운영체제 쪽. 캡처 방지로 가려진 것은 가려진 채로 받으며, 피하려고 하지 않는다 */
import { desktopCapturer, type Point, screen, shell, type Streams, systemPreferences } from 'electron'
import type { Target, WindowChoice } from '../../../shared/tools/record'
import { ask, atLeast, granted, type Monitor, monitors, sourceOf, UNSEEN } from '../common/screens'

export interface RecordAdapter {
  /** 화면을 읽을 권한. 맥만 묻는다 */
  granted(): boolean
  askScreen(): Promise<boolean>
  /** 마이크를 쓸 권한. 맥은 처음에 운영체제가 묻는다 */
  askMic(): Promise<boolean>
  openSettings(what: 'screen' | 'mic'): Promise<void>
  monitors(): Monitor[]
  cursor(): Point
  /** skip은 목록에서 뺄 이 앱의 도구 창 */
  windows(skip: readonly string[]): Promise<WindowChoice[]>
  source(target: Target): Promise<Streams['video'] | null>
  /** 컴퓨터 소리를 담을 수 있는지 */
  soundOk: boolean
  /** 막대가 영상에서 빠지는지 */
  unseen: boolean
}

const { platform } = process
const isMac = platform === 'darwin'
const PANE = 'x-apple.systempreferences:com.apple.preference.security?Privacy_'
const THUMB = { width: 320, height: 200 }

export const real: RecordAdapter = {
  granted,
  askScreen: ask,
  askMic: async () => !isMac || systemPreferences.askForMediaAccess('microphone'),
  openSettings: (what) => shell.openExternal(isMac ? `${PANE}${what === 'mic' ? 'Microphone' : 'ScreenCapture'}` : 'ms-settings:privacy-microphone'),
  monitors,
  cursor: () => screen.getCursorScreenPoint(),
  async windows(skip) {
    const list = await desktopCapturer.getSources({ types: ['window'], thumbnailSize: THUMB, fetchWindowIcons: true })
    return list
      // 이름이 없는 창은 메뉴 막대나 배경처럼 고를 일이 없는 것이다
      .filter((s) => s.name.trim() && !skip.includes(s.id) && !s.thumbnail.isEmpty())
      .map((s) => ({ id: s.id, name: s.name, picture: s.thumbnail.toDataURL(), icon: s.appIcon && !s.appIcon.isEmpty() ? s.appIcon.toDataURL() : null }))
  },
  source: (target) => sourceOf(target, monitors().length),
  // 맥은 14.2(Darwin 23.2)부터 앱이 컴퓨터 소리를 받을 수 있다
  soundOk: platform === 'win32' || (isMac && atLeast(23, 2)),
  unseen: UNSEEN
}
