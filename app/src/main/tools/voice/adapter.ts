/** 녹음이 쓰는 운영체제 쪽: 마이크 권한, 잠들기, 어느 창이 앞에 있는지 */
import { app, BrowserWindow, dialog, type OpenDialogOptions, powerMonitor, powerSaveBlocker, type Rectangle, screen, shell, systemPreferences, type WebContents } from 'electron'
import { tr } from '../../../shared/i18n'

export interface VoiceAdapter {
  /** 마이크를 쓸 권한. 맥은 처음에 운영체제가 묻는다 */
  askMic(): Promise<boolean>
  openSettings(): Promise<void>
  /** 이 앱의 창이 앞에 있다. 떠 있는 막대는 세지 않는다 */
  front(dock: WebContents | null): boolean
  /** 앞에 있는 창이 바뀔 때마다 */
  onFront(fn: () => void): void
  onSleep(fn: () => void): void
  onWake(fn: () => void): void
  /** 녹음하는 동안 저절로 잠들지 않게 한다 */
  keepAwake(on: boolean): void
  /** 막대를 둘 화면 */
  area(): Rectangle
  /** 받아쓰기 파일을 고르게 한다. 고르지 않으면 null */
  pickModel(owner: BrowserWindow | null): Promise<string | null>
}
const isMac = process.platform === 'darwin'
let blocker: number | null = null

export const real: VoiceAdapter = {
  askMic: async () => !isMac || systemPreferences.askForMediaAccess('microphone'),
  openSettings: () => shell.openExternal(isMac ? 'x-apple.systempreferences:com.apple.preference.security?Privacy_Microphone' : 'ms-settings:privacy-microphone'),
  front(dock) {
    const w = BrowserWindow.getFocusedWindow()
    return !!w && w.isVisible() && w.webContents !== dock
  },
  onFront(fn) {
    app.on('browser-window-focus', fn)
    app.on('browser-window-blur', fn)
  },
  onSleep: (fn) => void powerMonitor.on('suspend', fn),
  onWake: (fn) => void powerMonitor.on('resume', fn),
  keepAwake(on) {
    if (on === (blocker !== null)) return
    if (on) blocker = powerSaveBlocker.start('prevent-app-suspension')
    else {
      powerSaveBlocker.stop(blocker!)
      blocker = null
    }
  },
  area: () => screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea,
  async pickModel(owner) {
    // 윈도우의 최근 항목에 이름을 남기지 않는다
    const o: OpenDialogOptions = { title: tr('받아쓰기 파일 고르기'), properties: ['openFile', 'dontAddToRecent'], filters: [{ name: tr('받아쓰기 파일'), extensions: ['gguf'] }] }
    return (await (owner ? dialog.showOpenDialog(owner, o) : dialog.showOpenDialog(o))).filePaths[0] ?? null
  }
}
