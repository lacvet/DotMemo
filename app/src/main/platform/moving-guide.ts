/** 움직이는 설명서: 따로 여는 창과 파일로 저장. 이 코드도 설명서 파일도 부를 때만 읽는다. renderer는 앱의 화면 파일이 있는 폴더 */
import { app, BrowserWindow, dialog, nativeTheme, type SaveDialogOptions } from 'electron'
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { logError } from './log'
import { isE2E } from './os'
import { tr } from '../../shared/i18n'

const NAME = 'moving-guide.html'
/** 개발 서버로 켰을 때는 묶기 전의 파일을 쓴다. 만드는 법은 src/guide에 있다 */
const fileIn = (renderer: string): string => (process.env['ELECTRON_RENDERER_URL'] ? join(app.getAppPath(), 'src/renderer/public', NAME) : join(renderer, NAME))

let win: BrowserWindow | null = null

export async function openMovingGuide(renderer: string): Promise<void> {
  if (win) {
    if (win.isMinimized()) win.restore()
    return isE2E ? win.showInactive() : win.show()
  }
  // 기록에 닿을 일이 없으므로 preload를 넣지 않는다
  const w = new BrowserWindow({
    width: 1180, height: 820, minWidth: 400, minHeight: 360, show: false, title: tr('움직이는 설명서'), autoHideMenuBar: true,
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#14161c' : '#f3f4f7',
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, webviewTag: false, spellcheck: false }
  })
  win = w
  w.on('closed', () => { win = null })
  try {
    await w.loadFile(fileIn(renderer))
  } catch (e) {
    logError('moving-guide', e)
    if (!w.isDestroyed()) w.destroy()
    throw new Error(tr('움직이는 설명서를 열지 못했습니다. 앱을 다시 설치해 보세요.'))
  }
  if (isE2E) w.showInactive()
  else w.show()
}

/** 동료에게 보낼 수 있게 파일 하나로 저장한다. 취소하면 null */
export async function saveMovingGuide(owner: BrowserWindow | null, renderer: string): Promise<string | null> {
  const o: SaveDialogOptions = {
    title: tr('움직이는 설명서 저장'), defaultPath: join(app.getPath('documents'), tr('DotMemo 움직이는 설명서.html')),
    filters: [{ name: 'HTML', extensions: ['html'] }]
  }
  const r = owner ? await dialog.showSaveDialog(owner, o) : await dialog.showSaveDialog(o)
  if (r.canceled || !r.filePath) return null
  // 앱 안의 파일은 asar에 묶여 있어 복사하지 않고 읽어서 쓴다
  const target = /\.html?$/i.test(r.filePath) ? r.filePath : `${r.filePath}.html`
  await writeFile(target, await readFile(fileIn(renderer)))
  return target
}
