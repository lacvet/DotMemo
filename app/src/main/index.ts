import { tr } from '../shared/i18n'
import './net-guard/install'
import { app, BrowserWindow, dialog, protocol, shell, type IpcMainInvokeEvent } from 'electron'
import { existsSync } from 'node:fs'
import { userInfo } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { DataScope, SNotionEvents } from '../shared/api'
import { registerCoreApi } from './api-core'
import { Core } from './core'
import { DataPaths } from './db/paths'
import { type Caller, installIpc, missingApi } from './ipc'
import { guardChromium } from './net-guard/session'
import { isOwnPage } from './own-page'
import { mediaFile } from './platform/media-url'
import { FILE_SCHEME } from './repos/attachments'
import { OCR_SCHEME } from '../shared/ocr'
import { installPlatform } from './platform'
import { settingLang, speakChromium, startLang } from './platform/lang'
import { InUse, thisComputer, type OtherComputer } from './platform/in-use'
import { HIDDEN_ARG } from './platform/os'
import { noteRunning, runningVersion, versionNotice } from './platform/running'
import { logDir } from './platform/log'
import { keychainName } from './platform/old-name'
import { APP_NAME } from '../shared/app-name'
import { aboutPc, calmIfSoft, rememberRendering } from './platform/rendering'
import { serve } from './platform/serve'
import { SlowLog } from './platform/slow'
import { installServices, type Services } from './services'
import { RECENT_KEY } from './services/backup-service'
import { knownBackupDirs, STATUS_FILE } from './services/backup-status'
import { WorkerRunner } from './services/runner'
import { chooseFolder, openData, type Question } from './services/startup'

// Chromium 프로필은 기록 데이터 폴더(<appData>/SNotion)와 분리한다.
// SNOTION_DATA_DIR: 개발/테스트용 데이터 폴더. 실제 사용자 데이터를 건드리지 않는다.
const devDir = process.env['SNOTION_DATA_DIR']
app.setPath('userData', devDir ? join(devDir, '.profile') : join(app.getPath('appData'), 'SNotion-Desktop'))
if (process.platform === 'darwin' && !devDir) {
  // 열쇠고리의 이름은 준비되기 전에 정해지므로, 준비된 뒤에 보이는 이름으로 바꾼다
  app.setName(keychainName(app.getPath('userData')))
  void app.whenReady().then(() => app.setName(APP_NAME))
} else app.setName(APP_NAME)
guardChromium()
speakChromium()
if (!process.env['SNOTION_E2E']) calmIfSoft()

// 한 번만 부를 수 있다. 두 번째 것은 그림을 읽는 창의 주소고, 그 창의 세션에서만 처리한다
protocol.registerSchemesAsPrivileged([
  { scheme: FILE_SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } },
  { scheme: OCR_SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true } }
])

export function broadcast<K extends keyof SNotionEvents>(event: K, payload: SNotionEvents[K]): void {
  for (const w of BrowserWindow.getAllWindows()) if (!w.isDestroyed()) w.webContents.send('snotion:event', event, payload)
}

const rendererUrl = process.env['ELECTRON_RENDERER_URL']
const rendererFile = join(import.meta.dirname, '../renderer/index.html')
const toolFile = join(import.meta.dirname, '../renderer/tool.html')
/** 창 종류는 URL 해시로 구분: '' | 'entry/<id>' | 'capture' */
export function loadRenderer(win: BrowserWindow, hash = ''): Promise<void> {
  return rendererUrl ? win.loadURL(`${rendererUrl}#${hash}`) : win.loadFile(rendererFile, { hash })
}
/** 빌드한 화면 파일의 주소. 도구가 따로 만드는 숨은 창이 쓴다 */
export const pageUrl = (file: string): string => (rendererUrl ? `${rendererUrl}/${file}` : pathToFileURL(join(import.meta.dirname, '../renderer', file)).href)
/** 도구의 창. 해시는 '<도구>/<화면>' */
export function loadTool(win: BrowserWindow, hash: string): Promise<void> {
  return rendererUrl ? win.loadURL(`${rendererUrl}/tool.html#${hash}`) : win.loadFile(toolFile, { hash })
}
function callerOf(e: IpcMainInvokeEvent): Caller {
  const url = e.senderFrame?.url ?? ''
  if (e.senderFrame !== e.sender.mainFrame) return null
  // 개발 실행에서는 서버의 주소, 설치본에서는 파일로 본다
  const tool = rendererUrl ? url.split('#')[0] === `${rendererUrl}/tool.html` : isOwnPage(url, toolFile)
  if (tool) return { type: 'tool', id: new URL(url).hash.slice(1).split('/')[0]! }
  return (rendererUrl ? url.startsWith(rendererUrl) : isOwnPage(url, rendererFile)) ? { type: 'app' } : null
}

/** 같은 데이터 폴더를 두 컴퓨터가 함께 열면 나중에 저장한 파일이 앞의 기록을 덮는다. 계속하겠다면 true */
async function openAnyway(o: OtherComputer, leave: string): Promise<boolean> {
  const { response } = await dialog.showMessageBox({
    type: 'warning', message: tr('‘{name}’에서 이 데이터 폴더를 쓰고 있습니다', { name: o.name }), buttons: [leave, tr('그래도 열어 두기')], defaultId: 0, cancelId: 0,
    detail: tr('두 컴퓨터에서 함께 열면 한쪽에서 쓴 기록이 사라질 수 있습니다. 다른 컴퓨터의 DotMemo를 끝내고 동기화가 끝난 뒤 여세요.\n\n두 컴퓨터를 함께 쓰려면 설정의 ‘두 컴퓨터 맞추기’를 켜세요.')
  })
  return response === 1
}

/** 자동 테스트가 미리 정한 답(단추 번호를 쉼표로 이음). 없으면 끝내기로 본다 */
const answers = process.env['SNOTION_E2E'] ? (process.env['SNOTION_E2E_ANSWERS'] ?? '').split(',').filter(Boolean).map(Number) : null
async function ask(q: Question): Promise<number> {
  const last = q.buttons.length - 1
  if (answers) return answers.shift() ?? last
  return (await dialog.showMessageBox({ type: 'warning', message: q.message, detail: q.detail, buttons: q.buttons, defaultId: 0, cancelId: last, noLink: true })).response
}

/** 이미 켜져 있으면 그 창이 앞에 나온다. 버전을 견주지 못하는 예전 앱이면 여기서 이유를 알리고 끝낸다 */
function leaveToRunning(): void {
  if (!process.argv.includes(HIDDEN_ARG) && !runningVersion(app.getPath('userData'))) {
    const q = versionNotice(null, app.getVersion())
    console.warn(`[start] ${q.message}. ${q.detail}`)
    // 잠금을 얻지 못한 앱은 ready까지 가지 않는다. 그 전에도 뜨는 것은 이 창뿐이다
    if (!process.env['SNOTION_E2E']) dialog.showErrorBox(q.message, q.detail)
  }
  app.exit(0)
}

if (!app.requestSingleInstanceLock({ version: app.getVersion(), argv: process.argv })) leaveToRunning()
else {
  noteRunning(app.getPath('userData'), app.getVersion())
  app
    .whenReady()
    .then(async () => {
      const paths = new DataPaths(app.getPath('appData'), devDir)
      await startLang(existsSync(paths.db))
      if (!(await chooseFolder(paths, { ask }))) return app.exit(0)
      const inUse = new InUse(paths.dataDir, thisComputer(app.getPath('userData')))
      const other = inUse.other()
      if (other && !process.env['SNOTION_E2E'] && !(await openAnyway(other, tr('종료')))) return app.exit(0)
      let services: Services | null = null
      const notify = (scope: DataScope, ids?: string[]): void => {
        broadcast('data:changed', { scope, ids })
        services?.dataChanged(scope)
      }
      const backupDirs = knownBackupDirs(join(app.getPath('userData'), STATUS_FILE), paths.dataDir)
      const found: { backups?: string[] } = {}
      const core = await openData(paths, () => Core.open(paths, { userName: userInfo().username, notify }), { ask, openFolder: (p) => shell.openPath(p), runner: new WorkerRunner(), backupDirs, pickBackup: (files) => { found.backups = files } })
      if (!core) return app.exit(0)
      await settingLang(core.settings.all())
      // 백업 창의 목록에 찾아 둔 백업을 보이고, 첫 실행 안내가 가리지 않게 한다
      if (found.backups) core.settings.setMany({ [RECENT_KEY]: JSON.stringify(found.backups), onboarding_completed: 'true', last_seen_version: app.getVersion() })
      protocol.handle(FILE_SCHEME, (req) => {
        const file = core.attachments.fromUrl(req.url) ?? mediaFile(core.paths.media, req.url)
        return file ? serve(file, req.headers) : new Response(null, { status: 404 })
      })
      registerCoreApi(core, (p) => broadcast('progress', p))
      services = installServices(core, { broadcast })
      const { isLocked, syncing } = services
      const slow = new SlowLog(logDir)
      // 맞추는 동안에는 올린 것이 이 컴퓨터의 디스크에도 있어야 하므로 전처럼 저장할 때마다 기다린다
      installIpc({ isLocked, callerOf, db: () => (syncing() ? null : core.db), took: (key, ms) => slow.note(key, ms) })
      // 그리는 방법은 창이 뜬 뒤에 정해진다
      if (!process.env['SNOTION_E2E']) setTimeout(() => { rememberRendering(); slow.start(aboutPc()) }, 5000).unref()
      installPlatform(core, services, found.backups ? 'backup' : undefined)
      // 기본 폴더는 이 컴퓨터만 쓴다. 따로 고른 폴더만 표시를 남긴다
      if (paths.isCustom) {
        inUse.start((o) => void openAnyway(o, tr('앱 끝내기')).then((stay) => stay || app.quit()))
        app.on('will-quit', () => inUse.stop())
      }
      if (!app.isPackaged && missingApi().length) console.warn('[ipc] 미구현 API:', missingApi().join(', '))
    })
    .catch((e: unknown) => {
      console.error(e)
      dialog.showErrorBox(tr('DotMemo를 시작할 수 없습니다'), `${tr('데이터는 변경되지 않았습니다.')}\n\n${e instanceof Error ? e.message : String(e)}`)
      app.exit(1)
    })
}
