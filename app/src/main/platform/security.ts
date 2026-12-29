/** 외부 링크·권한 제한. 연결은 net-guard가 막는다 */
import { app, Menu, session, shell, type WebContents } from 'electron'
import type { LinkRule } from '../../shared/company'
import { mayFrameGo } from './frames'
import { logError } from './log'
import { mayCapture, mayListen, mayReadFonts } from './tool-windows'
import { tr } from '../../shared/i18n'

const EXTERNAL = /^(https?|mailto):/i
type Blocked = Exclude<LinkRule, 'open'>
/** 사내 모드가 주소를 막는 규칙. installSecurity가 정한다 */
let ruleOf: (url: URL) => LinkRule = () => 'open'
/** http(s)·mailto만 기본 브라우저/메일 앱으로 연다. 막힌 주소는 누른 창에 보여 준다 */
export async function openExternal(url: string, from: WebContents): Promise<void> {
  let u: URL
  try {
    u = new URL(url)
  } catch {
    throw new Error(tr('주소 형식이 올바르지 않습니다.'))
  }
  if (!EXTERNAL.test(u.protocol)) throw new Error(tr('웹 주소(http, https)와 메일 주소만 열 수 있습니다.'))
  const rule = ruleOf(u)
  if (rule !== 'open') return from.send('snotion:event', 'link:blocked', { url: u.href, why: rule satisfies Blocked })
  if (process.env['SNOTION_E2E']) return
  await shell.openExternal(u.href)
}

const ALLOWED = new Set(['clipboard-sanitized-write', 'fullscreen', 'notifications'])
/** 화면과 마이크는 찍고 있는 도구 창에만, 깔린 글꼴의 이름은 동영상 편집에만 준다. 카메라는 아무 데도 주지 않는다 */
const allowed = (wc: WebContents | null, permission: string, media: readonly (string | undefined)[] = []): boolean =>
  ALLOWED.has(permission)
  || (permission === 'display-capture' && mayCapture(wc))
  || (permission === 'local-fonts' && mayReadFonts(wc))
  || (permission === 'media' && media.length > 0 && media.every((m) => m === 'audio') && mayListen(wc))

export function installSecurity(rule: (url: URL) => LinkRule): void {
  ruleOf = rule
  const s = session.defaultSession
  s.setPermissionRequestHandler((wc, permission, cb, details) => cb(details.isMainFrame && allowed(wc, permission, 'mediaTypes' in details ? details.mediaTypes : [])))
  s.setPermissionCheckHandler((wc, permission, _origin, details) => allowed(wc, permission, [details.mediaType]))
  s.setDevicePermissionHandler(() => false)
  // Windows의 맞춤법 검사기는 사전을 인터넷에서 받는다. 받을 곳을 없앤다
  if (process.platform !== 'darwin') s.setSpellCheckerDictionaryDownloadURL('file:///')
  app.on('web-contents-created', (_e, wc) => harden(wc))
}

function harden(wc: WebContents): void {
  wc.setWindowOpenHandler(({ url }) => {
    if (EXTERNAL.test(url)) void openExternal(url, wc).catch((e) => logError('openExternal', e))
    return { action: 'deny' }
  })
  wc.on('will-navigate', (e) => { if (e.url !== wc.getURL()) e.preventDefault() })
  wc.on('will-frame-navigate', (e) => { if (!e.isMainFrame && !mayFrameGo(e.url, e.frame?.parent?.url)) e.preventDefault() })
  wc.on('will-attach-webview', (e) => e.preventDefault())
  // 화면이 자체 메뉴를 띄우지 않은 입력란과 선택 영역의 기본 메뉴
  wc.on('context-menu', (_e, p) => {
    if (!p.isEditable && !p.selectionText.trim()) return
    const f = p.editFlags
    const items: Electron.MenuItemConstructorOptions[] = p.dictionarySuggestions.slice(0, 5).map((w) => ({ label: w, click: () => wc.replaceMisspelling(w) }))
    if (items.length) items.push({ type: 'separator' })
    if (p.isEditable) items.push({ role: 'cut', label: tr('잘라내기'), enabled: f.canCut })
    items.push({ role: 'copy', label: tr('복사'), enabled: f.canCopy })
    if (p.isEditable) items.push({ role: 'paste', label: tr('붙여넣기'), enabled: f.canPaste }, { type: 'separator' }, { role: 'selectAll', label: tr('모두 선택'), enabled: f.canSelectAll })
    Menu.buildFromTemplate(items).popup()
  })
}
