/** 도구의 창. 화면 파일(tool.html)과 부를 수 있는 이름이 주 창과 다르고, 화면을 읽는 권한은 찍는 동안에만 준다 */
import { tr } from '../../shared/i18n'
import { BrowserWindow, session, type BrowserWindowConstructorOptions, type Streams, type WebContents } from 'electron'
import { join } from 'node:path'
import type { ToolDef } from '../../shared/tools/registry'
import { loadTool } from '../index'
export { pageUrl } from '../index'
import { logError } from './log'
import { taskbarOf } from './taskbar'

/** own: 도구의 본 창. 작업 표시줄에서 도구마다 따로 묶는다 */
export function openToolWindow(tool: Pick<ToolDef, 'id' | 'name'>, page: string, o: BrowserWindowConstructorOptions, own = false): BrowserWindow {
  const win = new BrowserWindow({
    show: false,
    ...(own && { title: tr(tool.name) }),
    ...o,
    webPreferences: {
      preload: join(import.meta.dirname, '../preload/index.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, webviewTag: false,
      spellcheck: false, backgroundThrottling: false
    }
  })
  // 화면 파일의 <title>이 창의 이름을 바꾸지 않게 한다
  if (own) win.on('page-title-updated', (e) => e.preventDefault())
  if (own && process.platform === 'win32') win.setAppDetails(taskbarOf(tool))
  // 화면이 죽은 창은 할 수 있는 것이 없다. 도구가 따로 하는 일이 있으면 그것부터 한다
  win.webContents.on('render-process-gone', (_e, d) => {
    if (d.reason === 'clean-exit') return
    logError('tool-gone', `${tool.id}/${page}: ${d.reason}`)
    setImmediate(() => { if (!win.isDestroyed()) win.destroy() })
  })
  void loadTool(win, `${tool.id}/${page}`).catch((e) => logError('loadTool', e))
  return win
}

let viewer: WebContents | null = null
let listener: WebContents | null = null
let expiry: ReturnType<typeof setTimeout> | undefined
let hush: ReturnType<typeof setTimeout> | undefined
/** 도구가 읽지 않고 그만두어도 권한이 남지 않게 한다 */
const LEASE = 10_000
/** 지금 화면을 읽어도 되는 창인지. 권한 처리기가 묻는다 */
export const mayCapture = (wc: WebContents | null): boolean => !!wc && wc === viewer

/** 지금 마이크를 열어도 되는 창인지. 한 번 연 뒤에는 그 창이 닫을 때까지 이어진다 */
export const mayListen = (wc: WebContents | null): boolean => !!wc && wc === listener
const readers = new WeakSet<WebContents>()
/** 이 PC의 글꼴 이름을 읽어도 되는 창인지 */
export const mayReadFonts = (wc: WebContents | null): boolean => !!wc && readers.has(wc)
export const allowFonts = (win: BrowserWindow): void => void readers.add(win.webContents)
export function allowMic(win: BrowserWindow): void {
  listener = win.webContents
  clearTimeout(hush)
  hush = setTimeout(() => { listener = null }, LEASE)
}

/** video가 null이면 도로 막는다 */
export function allowCapture(win: BrowserWindow, video: Streams['video'] | null, sound = false): void {
  const wc = video && !win.isDestroyed() ? win.webContents : null
  viewer = wc
  clearTimeout(expiry)
  if (wc) expiry = setTimeout(() => allowCapture(win, null), LEASE)
  session.defaultSession.setDisplayMediaRequestHandler(wc && video
    ? (request, reply) => {
      // 한 번만 준다. 다른 창이 끼어들면 거절한다
      const own = request.frame === wc.mainFrame
      if (own) allowCapture(win, null)
      reply(own ? { video, ...(sound && request.audioRequested && { audio: 'loopback' as const }) } : null)
    }
    : null)
}
