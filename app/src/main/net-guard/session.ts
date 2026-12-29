/** Chromium이 밖으로 잇는 길을 막는다: 웹 요청, 이름 찾기, WebRTC */
import { app, session, type Session, type WebContents } from 'electron'
import { journal } from './journal'

/** 개발 서버로 켰을 때만 쓰는 주소. 설치본에는 없다 */
const devHost = !app.isPackaged && process.env['ELECTRON_RENDERER_URL'] ? new URL(process.env['ELECTRON_RENDERER_URL']).host : null
const REMOTE = ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*', 'ftp://*/*']
const isRemote = (url: string): boolean => /^(https?|wss?|ftp):/i.test(url)
export const RTC_POLICY = 'disable_non_proxied_udp'

/**
 * 밖으로 가는 웹 요청을 모두 끊는다. 앱의 파일을 읽을 때는 거치지 않게 바깥 주소만 고른다.
 * 세션 하나에 이 자리는 하나뿐이다. 더 좁게 막을 세션은 allow를 건네 다시 부른다.
 */
export function guardSession(s: Session, allow?: (url: string) => boolean): void {
  s.webRequest.onBeforeRequest({ urls: allow ? ['<all_urls>'] : REMOTE }, (d, done) => {
    if (allow?.(d.url)) return done({})
    const u = URL.canParse(d.url) ? new URL(d.url) : null
    if (devHost && u?.host === devHost) return done({})
    if (isRemote(d.url)) journal.add({ way: 'web', host: u?.hostname.replace(/^\[|\]$/g, '') ?? '', port: Number(u?.port) || null })
    done({ cancel: true })
  })
}

/** 앱이 준비되기 전에 부른다. 기본 세션과 나중에 만드는 세션에 모두 걸린다 */
export function guardChromium(): void {
  // 웹 요청으로 지나가지 않는 Chromium의 연결도 이름을 찾지 못하게 한다
  app.commandLine.appendSwitch('host-resolver-rules', `MAP * ~NOTFOUND${devHost ? ', EXCLUDE localhost, EXCLUDE 127.0.0.1' : ''}`)
  app.on('session-created', (s) => guardSession(s))
  void app.whenReady().then(() => guardSession(session.defaultSession))
  app.on('web-contents-created', (_e, wc) => guardContents(wc))
}
/** WebRTC는 웹 요청도 CSP도 지나지 않는다. 프록시를 거치지 않는 UDP를 끄면 상대에게 보낼 길이 없다 */
function guardContents(wc: WebContents): void {
  wc.setWebRTCIPHandlingPolicy(RTC_POLICY)
}
