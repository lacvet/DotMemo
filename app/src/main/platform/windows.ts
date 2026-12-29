/** 주 창, 기록 창, 빠른 메모 창 */
import { app, BrowserWindow, dialog, nativeTheme, screen, type BrowserWindowConstructorOptions } from 'electron'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { resolveTheme } from '../../shared/settings'
import { loadRenderer } from '../index'
import { centered, fitBounds, placed, type Rect } from './bounds'
import { logError } from './log'
import { isE2E, type Note } from './os'
import { THEME_BG } from './theme'
import { tr } from '../../shared/i18n'

const isMac = process.platform === 'darwin'
export const FLUSH_TIMEOUT = 5000
const MAIN = { width: 1280, height: 820 }
const MAIN_MIN = { width: 720, height: 480 }
const ENTRY = { width: 800, height: 640 }
const ENTRY_MIN = { width: 480, height: 360 }
const CAPTURE = { width: 480, height: 280 }

/** 이 컴퓨터에만 해당하므로 데이터 폴더가 아니라 userData에 둔다 */
interface WindowState {
  main?: Rect & { maximized?: boolean }
  entry?: { width: number; height: number }
  /** 도구의 본 창. '<도구>/<화면>'마다 하나 */
  tools?: Record<string, Rect & { maximized?: boolean }>
  trayHintShown?: boolean
}

export interface WindowHost {
  settings(): Record<string, string>
  /** 주 창을 닫아도 앱을 계속 실행할지 */
  keepRunning(): boolean
  isLocked(): boolean
  notify(n: Note): void
  /** 도구 창이 떠 있다. 기록 창만 닫고 앱은 남는다 */
  hasTools(): boolean
  /** 기록을 쓰기 시작한다. 도구만 켠 동안에는 부르지 않는다 */
  opened(): void
  /** 기록 창을 닫으려고 한다 */
  closing(): void
}

export class Windows {
  main: BrowserWindow | null = null
  /** 종료가 확정되어 닫기를 막지 않는다 */
  quitting = false
  /** 도구를 켜려고 잠금만 풀 창이다. 풀면 기록을 읽기 전에 닫는다 */
  private forLock = false
  /** 앱을 켠 때부터 주 창의 첫 화면이 그려질 때까지 걸린 시간 */
  startupMs: number | null = null
  private readonly file = join(app.getPath('userData'), 'window-state.json')
  private state: WindowState = {}
  private saveTimer: ReturnType<typeof setTimeout> | undefined
  private entries = new Map<string, BrowserWindow>()
  private capture: BrowserWindow | null = null
  private closing = new WeakSet<BrowserWindow>()

  constructor(private host: WindowHost) {
    try {
      this.state = JSON.parse(readFileSync(this.file, 'utf8')) as WindowState
    } catch {
      // 첫 실행이거나 파일이 깨졌으면 기본 위치를 쓴다
    }
  }

  // ── 공통 ──
  private create(o: BrowserWindowConstructorOptions, hash: string, show: boolean): BrowserWindow {
    const win = new BrowserWindow({
      show: false,
      backgroundColor: THEME_BG[resolveTheme(this.host.settings(), nativeTheme.shouldUseDarkColors)],
      titleBarStyle: 'hidden',
      trafficLightPosition: { x: 14, y: 13 },
      ...o,
      webPreferences: { preload: join(import.meta.dirname, '../preload/index.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, webviewTag: false, spellcheck: true, plugins: true }
    })
    if (show) {
      // 한 번 띄운 뒤에는 타이머를 끈다. 켜자마자 숨긴 창이 녹화하는 중에 다시 나오면 안 된다
      const reveal = (): void => {
        clearTimeout(late)
        if (!win.isDestroyed() && !win.isVisible()) this.reveal(win)
      }
      const late = setTimeout(reveal, 4000)
      win.once('ready-to-show', reveal)
    }
    this.watch(win)
    void loadRenderer(win, hash).catch((e) => logError('loadRenderer', e))
    return win
  }

  private reveal(win: BrowserWindow): void {
    // 자동 테스트가 사용 중인 화면의 포커스를 뺏지 않게 한다
    if (isE2E) win.showInactive()
    else win.show()
  }

  private watch(win: BrowserWindow): void {
    const send = (): void => {
      if (!win.isDestroyed()) win.webContents.send('snotion:event', 'window:state', { maximized: win.isMaximized(), fullScreen: win.isFullScreen(), focused: win.isFocused() })
    }
    win.on('maximize', send)
    win.on('unmaximize', send)
    win.on('enter-full-screen', send)
    win.on('leave-full-screen', send)
    win.on('focus', send)
    win.on('blur', send)
    // 화면이 구독을 시작하는 시점을 알 수 없어 몇 번 되풀이해 보낸다
    win.webContents.on('did-finish-load', () => { for (const ms of [0, 200, 1000]) setTimeout(send, ms) })
    // 종료할 때는 이미 저장을 마쳤으므로 beforeunload가 창을 붙잡지 못하게 한다
    win.webContents.on('will-prevent-unload', (e) => { if (this.quitting) e.preventDefault() })
    let lastCrash = 0
    win.webContents.on('render-process-gone', (_e, d) => {
      if (d.reason === 'clean-exit' || this.quitting) return
      logError('render-process-gone', d.reason)
      if (Date.now() - lastCrash > 10_000 && !win.isDestroyed()) win.webContents.reload()
      lastCrash = Date.now()
    })
  }

  private save(patch: Partial<WindowState>): void {
    Object.assign(this.state, patch)
    clearTimeout(this.saveTimer)
    this.saveTimer = setTimeout(() => this.persist(), 400)
  }
  persist(): void {
    clearTimeout(this.saveTimer)
    try {
      writeFileSync(this.file, JSON.stringify(this.state))
    } catch (e) {
      logError('window-state', e)
    }
  }

  // ── 자리 기억 ──
  private place(saved: Rect | undefined, size: { width: number; height: number }, least: { width: number; height: number }, near: Rect | null = null): Rect {
    return placed(saved, [screen.getPrimaryDisplay(), ...screen.getAllDisplays()].map((d) => d.workArea), near, size, least)
  }
  private track(win: BrowserWindow, saved: { maximized?: boolean } | undefined, keep: (r: Rect & { maximized: boolean }) => void): void {
    if (saved?.maximized) win.once('show', () => win.maximize())
    const remember = (): void => {
      if (win.isDestroyed() || win.isMinimized() || win.isFullScreen()) return
      keep({ ...win.getNormalBounds(), maximized: win.isMaximized() })
    }
    win.on('resize', remember)
    win.on('move', remember)
    win.on('maximize', remember)
    win.on('unmaximize', remember)
  }
  /** 도구의 본 창이 앉을 자리. 처음이면 도구가 정한 크기로, 떠 있는 기록 창의 모니터 가운데에 둔다 */
  placeFor(key: string, o: BrowserWindowConstructorOptions): Rect {
    const main = this.main && !this.main.isDestroyed() && this.main.isVisible() && !this.main.isMinimized() ? this.main.getBounds() : null
    return this.place(this.state.tools?.[key], { width: o.width ?? 1200, height: o.height ?? 800 }, { width: o.minWidth ?? 480, height: o.minHeight ?? 360 }, main)
  }
  follow(key: string, win: BrowserWindow): void {
    this.track(win, this.state.tools?.[key], (r) => this.save({ tools: { ...this.state.tools, [key]: r } }))
  }

  // ── 주 창 ──
  /** 잠금을 풀 창을 보인다. 주 창이 없으면 잠금만 풀 창으로 만든다 */
  showLock(): void {
    if (this.main) this.showMain(this.forLock)
    else {
      this.forLock = true
      this.createMain()
    }
  }
  /** 잠금을 풀었다. 잠금만 풀 창이었으면 기록을 읽기 전에 닫는다. tools: 이어서 보일 도구가 있다 */
  unlocked(tools: boolean): void {
    if (!this.forLock) return
    this.forLock = false
    if (tools) this.main?.destroy()
    else this.host.opened()
  }
  createMain(show = true): BrowserWindow {
    const win = this.create({ ...this.place(this.state.main, MAIN, MAIN_MIN), minWidth: MAIN_MIN.width, minHeight: MAIN_MIN.height }, '', show)
    this.main = win
    if (!this.forLock) this.host.opened()
    win.once('ready-to-show', () => {
      const born = process.getCreationTime()
      if (born !== null) this.startupMs ??= Date.now() - born
    })
    this.track(win, this.state.main, (main) => this.save({ main }))
    win.on('close', (e) => {
      if (this.quitting) return
      e.preventDefault()
      void this.closeMain(win)
    })
    win.on('closed', () => { this.main = null })
    return win
  }

  private async closeMain(win: BrowserWindow): Promise<void> {
    this.host.closing()
    if (!this.host.keepRunning()) {
      // 잠금 화면을 닫았으면 가려 둔 도구를 다시 볼 길이 없다. 앱을 끝낸다
      if (!this.host.hasTools() || this.host.isLocked()) return app.quit()
      if (this.closing.has(win)) return
      this.closing.add(win)
      // 도구에서 하던 일은 남긴다
      if (await this.flushOrAsk(win)) win.destroy()
      else this.closing.delete(win)
      return
    }
    await this.flush(win)
    if (win.isDestroyed()) return
    if (win.isFullScreen()) {
      // 전체 화면인 채로 숨기면 macOS에 검은 화면이 남는다
      win.once('leave-full-screen', () => win.hide())
      win.setFullScreen(false)
    } else win.hide()
    if (process.platform === 'win32' && !this.state.trayHintShown) {
      this.save({ trayHintShown: true })
      this.host.notify({ title: tr('DotMemo가 계속 실행 중입니다'), body: tr('작업 표시줄의 트레이 아이콘에서 다시 열 수 있습니다. 설정에서 닫으면 끝나게 바꿀 수 있습니다.'), onClick: () => this.showMain() })
    }
  }

  showMain(forLock = false): BrowserWindow {
    if (this.forLock && !forLock) {
      // 잠금을 푼 뒤에 기록도 보려고 한다
      this.forLock = false
      this.host.opened()
    }
    const win = this.main ?? this.createMain()
    if (win.isMinimized()) win.restore()
    if (win.webContents.isLoading() && !win.isVisible()) return win
    this.reveal(win)
    if (!isE2E) {
      if (isMac) app.focus({ steal: true })
      win.focus()
    }
    return win
  }

  /** 보이는 창을 모두 숨긴다. 되돌리는 함수는 초점을 가져가지 않고 다시 보인다 */
  hideAll(): (() => void) | null {
    // 전체 화면인 창을 숨기면 macOS에 검은 화면이 남는다
    const shown = [this.main, this.capture, ...this.entries.values()].filter((w): w is BrowserWindow => !!w?.isVisible() && !w.isMinimized() && !w.isFullScreen())
    if (!shown.length) return null
    for (const w of shown) w.hide()
    return () => { for (const w of shown) if (!w.isDestroyed()) w.showInactive() }
  }

  // ── 기록 창 ──
  openEntry(id: string): void {
    const open = this.entries.get(id)
    if (open) {
      if (open.isMinimized()) open.restore()
      this.reveal(open)
      if (!isE2E) open.focus()
      return
    }
    const from = BrowserWindow.getFocusedWindow() ?? this.main
    const area = (from ? screen.getDisplayMatching(from.getBounds()) : screen.getPrimaryDisplay()).workArea
    const size = this.state.entry ?? ENTRY
    const base = centered(size, area)
    const shift = (this.entries.size % 6) * 28
    const win = this.create({ ...fitBounds({ ...base, x: base.x + shift, y: base.y + shift }, [area], ENTRY, ENTRY_MIN), minWidth: ENTRY_MIN.width, minHeight: ENTRY_MIN.height }, `entry/${id}`, true)
    this.entries.set(id, win)
    win.on('resize', () => { if (!win.isMaximized() && !win.isFullScreen()) { const { width, height } = win.getBounds(); this.save({ entry: { width, height } }) } })
    win.on('close', (e) => {
      if (this.quitting) return
      e.preventDefault()
      void this.closeEntry(win)
    })
    win.on('closed', () => this.entries.delete(id))
  }
  private async closeEntry(win: BrowserWindow): Promise<void> {
    if (this.closing.has(win)) return
    this.closing.add(win)
    if (await this.flushOrAsk(win)) win.destroy()
    else this.closing.delete(win)
  }

  // ── 빠른 메모 창 ──
  openCapture(): void {
    // 오늘 일지를 편집 중이었다면 먼저 저장해 두어야 덧붙일 때 충돌하지 않는다
    void this.flushAll({ blur: false })
    if (!this.capture) {
      const win = this.create({
        ...CAPTURE, minWidth: 360, minHeight: 200, frame: false, titleBarStyle: 'default', alwaysOnTop: true, skipTaskbar: true, minimizable: false, maximizable: false, fullscreenable: false,
        // macOS: 다른 앱의 전체 화면 위에도 뜨고, 닫으면 쓰던 앱으로 돌아간다
        ...(isMac ? { type: 'panel' } : {})
      }, 'capture', false)
      if (isMac) win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true })
      win.on('close', (e) => { if (!this.quitting) { e.preventDefault(); win.hide() } })
      win.on('closed', () => { this.capture = null })
      win.once('ready-to-show', () => this.placeCapture(win))
      this.capture = win
    } else this.placeCapture(this.capture)
  }
  private placeCapture(win: BrowserWindow): void {
    const { workArea } = screen.getDisplayNearestPoint(screen.getCursorScreenPoint())
    const { width, height } = win.getBounds()
    win.setBounds({ width, height, x: Math.round(workArea.x + (workArea.width - width) / 2), y: Math.round(workArea.y + (workArea.height - height) * 0.3) })
    this.reveal(win)
    if (!isE2E) win.focus()
  }
  closeCapture(): void {
    this.capture?.hide()
  }

  // ── 명령 ──
  /** 화면이 명령을 받을 준비가 될 때까지 기다렸다가 보낸다. 잠금 화면에서는 보내지 않는다 */
  async send(win: BrowserWindow, id: string, arg?: string): Promise<void> {
    for (let i = 0; i < 100; i++) {
      if (win.isDestroyed()) return
      if (this.host.isLocked()) return
      if (!win.webContents.isLoadingMainFrame() && (await win.webContents.executeJavaScript('!!window.__snotionReady').catch(() => false))) {
        win.webContents.send('snotion:event', 'command', { id, arg })
        return
      }
      await new Promise((r) => setTimeout(r, 50))
    }
    logError('command', `화면이 응답하지 않아 명령을 보내지 못했습니다: ${id}`)
  }
  entryWindowFocused(): BrowserWindow | null {
    const f = BrowserWindow.getFocusedWindow()
    return f && [...this.entries.values()].includes(f) ? f : null
  }

  // ── 저장 ──
  /** 화면의 편집 내용을 저장시킨다. 성공하면 null, 실패하면 이유 */
  private async flush(win: BrowserWindow, blur = true): Promise<string | null> {
    const wc = win.webContents
    if (win.isDestroyed() || wc.isCrashed() || wc.isLoadingMainFrame()) return null
    const code = `(async()=>{${blur ? 'document.activeElement?.blur?.();' : ''}await window.__snotionFlush?.()})()`
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      return await Promise.race([
        wc.executeJavaScript(code).then(() => null),
        new Promise<string>((r) => { timer = setTimeout(() => r(tr('저장이 5초 안에 끝나지 않았습니다.')), FLUSH_TIMEOUT) })
      ])
    } catch (e) {
      return e instanceof Error ? e.message : String(e)
    } finally {
      clearTimeout(timer)
    }
  }
  private editing(): BrowserWindow[] {
    return [this.main, ...this.entries.values()].filter((w): w is BrowserWindow => !!w && !w.isDestroyed())
  }
  async flushAll(o: { blur?: boolean } = {}): Promise<string | null> {
    const r = await Promise.all(this.editing().map((w) => this.flush(w, o.blur)))
    return r.find((x) => x !== null) ?? null
  }
  private async flushOrAsk(win: BrowserWindow): Promise<boolean> {
    return this.ask(await this.flush(win), win)
  }
  /** 모든 창과 도구를 저장하고, 실패했으면 계속할지 묻는다 */
  async flushAllOrAsk(tools: () => Promise<string | null>): Promise<boolean> {
    const [notes, rest] = await Promise.all([this.flushAll(), tools()])
    return this.ask(notes ?? rest, this.main)
  }
  /** 기록 창이나 보이는 빠른 메모가 있는지 */
  get anyOpen(): boolean {
    return this.entries.size > 0 || !!this.capture?.isVisible()
  }
  private async ask(error: string | null, win: BrowserWindow | null): Promise<boolean> {
    if (error === null) return true
    logError('flush', error)
    if (isE2E && !process.env['SNOTION_E2E_ASK']) return true
    const o = { type: 'warning' as const, message: tr('저장하지 못한 내용이 있습니다'), detail: tr('{error}\n\n지금 닫으면 마지막으로 저장한 뒤의 변경이 사라질 수 있습니다.', { error }), buttons: [tr('돌아가기'), tr('저장하지 않고 닫기')], defaultId: 0, cancelId: 0 }
    if (win && !win.isDestroyed() && !win.isVisible()) this.showMain()
    const { response } = win && !win.isDestroyed() ? await dialog.showMessageBox(win, o) : await dialog.showMessageBox(o)
    return response === 1
  }

  setBackground(color: string): void {
    for (const w of BrowserWindow.getAllWindows()) w.setBackgroundColor(color)
  }
}
