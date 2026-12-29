/**
 * 클립보드가 바뀌었다는 알림. 알아채는 방법을 바꿀 때는 이 파일만 바꾼다(Notices).
 * 숨은 창의 clipboardchange를 듣는다. 초점이 있는 창에만 오므로 초점을 흉내 낸다. 진짜 초점은 가져가지 않는다.
 * 이 창은 preload가 없고, 자기 세션에서 제 화면 파일 말고는 아무것도 읽지 못하며, 클립보드 읽기 권한만 있다.
 * 맥에서 Chromium은 이 프로세스가 클립보드의 형식을 한 번 들여다본 뒤에 바뀐 것을 한 번만 알린다
 * (base/mac/pasteboard_changed_observation.mm). 그래서 듣기 시작할 때와 알림마다 다시 들여다본다
 */
import { BrowserWindow, powerMonitor, type Session, session } from 'electron'
import { guardSession } from '../../net-guard/session'

/** 바뀌었다는 것만 알린다. 무엇으로 바뀌었는지는 알리지 않는다 */
export interface Notices {
  /** gone: 더는 알릴 수 없다. 다시 start하면 새로 시작한다. 시작하지 못하면 던진다 */
  start(changed: () => void, gone: (why: string) => void): Promise<void>
  stop(): void
  /** 알림이 말없이 끊겼을 수 있을 때(창을 열 때) 다시 듣게 한다. 듣지 않는 동안에는 아무것도 하지 않는다 */
  again(): void
}

export interface WatchPage {
  /** clips-watch.html의 주소 */
  url: string
  /** 시험: 진짜 클립보드의 알림을 듣지 않는다 */
  test: boolean
  /** 맥만: 클립보드에 글이 있는지 묻는다. 내용은 읽지 않는다. 윈도우에는 주지 않는다 */
  peek?: (() => unknown) | undefined
}

/**
 * 알림 뒤에 다시 들여다보는 때(ms). 복사하는 앱은 클립보드를 비우고 나서 채운다. 알림은 비울 때 와서, 그때만 들여다보면
 * 채우면서 다시 끊긴다. 늦게 채우는 앱(큰 표)도 있어 두 번 더 본다
 */
const AFTER = [0, 300, 1500]
/** 그래도 말없이 끊겼을 때를 위해 가끔 들여다본다(ms) */
const EVERY = 10_000

let made: Session | null = null
function watchSession(page: WatchPage): Session {
  if (made) return made
  const s = session.fromPartition('snotion-clips', { cache: false })
  const own = page.url.replace(/html$/, '')
  guardSession(s, (url) => url.startsWith(own))
  s.setPermissionRequestHandler((_w, permission, done) => done(permission === 'clipboard-read'))
  s.setPermissionCheckHandler((_w, permission) => permission === 'clipboard-read')
  s.on('will-download', (e) => e.preventDefault())
  return (made = s)
}

export function hiddenWindow(page: WatchPage): Notices {
  let win: BrowserWindow | null = null
  const again = (): void => {
    // 묻다가 던져도 알림은 잇는다. 부른 자리에서 바로 묻는다
    if (win) void new Promise((done) => done(page.peek?.())).catch((e: unknown) => console.warn(`[clips] peek: ${(e as Error).name}`))
  }
  let later: NodeJS.Timeout[] = []
  let beat: NodeJS.Timeout | undefined
  /** 바뀐 뒤 여러 번. 잇달아 바뀌면 마지막 것부터 다시 센다 */
  const soon = (): void => {
    for (const t of later) clearTimeout(t)
    later = page.peek ? AFTER.map((ms) => setTimeout(again, ms)) : []
  }
  const stop = (): void => {
    powerMonitor.off('resume', again)
    for (const t of later) clearTimeout(t)
    clearInterval(beat)
    const was = win
    win = null
    if (was && !was.isDestroyed()) was.destroy()
  }
  return {
    stop,
    again,
    async start(changed, gone) {
      stop()
      const w = new BrowserWindow({
        show: false, focusable: false, skipTaskbar: true,
        webPreferences: {
          session: watchSession(page), sandbox: true, contextIsolation: true, nodeIntegration: false,
          webgl: false, spellcheck: false, backgroundThrottling: false, disableDialogs: true
        }
      })
      win = w
      w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
      w.webContents.on('will-navigate', (e) => e.preventDefault())
      w.webContents.on('console-message', (e) => {
        if (win !== w || e.message !== 'changed') return
        // 읽든 말든 다음 것을 들으려면 다시 들여다봐야 한다
        soon()
        changed()
      })
      const lost = (why: string): void => {
        if (win !== w) return
        stop()
        gone(why)
      }
      w.webContents.on('render-process-gone', (_e, d) => lost(d.reason))
      w.on('closed', () => lost('closed'))
      try {
        await w.loadURL(page.test ? `${page.url}#test` : page.url)
        // 초점이 있는 창으로 여기게 한다
        w.webContents.debugger.attach('1.3')
        await w.webContents.debugger.sendCommand('Emulation.setFocusEmulationEnabled', { enabled: true })
        if (win !== w) return
        // 잠자는 동안 끊겼을 수 있다
        powerMonitor.on('resume', again)
        again()
        if (page.peek) beat = setInterval(again, EVERY)
      } catch (e) {
        if (win === w) stop()
        throw e
      }
    }
  }
}
