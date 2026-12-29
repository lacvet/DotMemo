/** 창·메뉴·트레이·전역 단축키·알림 등 OS 통합 조립 지점 */
import type { Tool } from '../../shared/company'
import { app, BrowserWindow, dialog, nativeTheme, powerMonitor, session, shell, type IpcMainInvokeEvent, type MenuItemConstructorOptions } from 'electron'
import { join } from 'node:path'
import { existsSync, statSync } from 'node:fs'
import { arch, release } from 'node:os'
import { version } from '../../../package.json'
import type { DataScope } from '../../shared/api'
import { lang, sentences, tr, trLater } from '../../shared/i18n'
import { DEFAULT_SETTINGS, resolveTheme, type SettingKey } from '../../shared/settings'
import { showTitle } from '../../shared/day-title'
import { openArg, type Spot } from '../../shared/spot'
import { soonLabel } from '../../shared/task-time'
import { globalKeysOf, type ToolDef, TOOL_TABLE, toolCallOf, TOOLS } from '../../shared/tools/registry'
import { titleOf, type ToolFrom } from '../../shared/tools/alone'
import type { PlanAlert, Reminder } from '../../shared/types'
import { Company, companyApi } from '../company'
import { policyPaths } from '../company/policy-file'
import type { Core } from '../core'
import { room } from '../services/file-search/pictures'
import { broadcast } from '../index'
import { registerApi, registerTools } from '../ipc'
import { aiApi } from '../services/ai/api'
import { aiOff } from '../services/ai/skip'
import { googleApi } from '../services/google/api'
import type { Services } from '../services'
import { FileLinks } from '../services/file-link'
import { changeDataDir } from './data-dir'
import { GlobalKeys } from './global-keys'
import type { DataDirMode, PlatformInfo } from './info'
import { argsOf, byTool, type Launch, launchOf } from './launch'
import { logDir, logError, recentErrors } from './log'
import { settingLang } from './lang'
import { destroyTray, installHiddenMenu, installMacMenu, installTray } from './menu'
import { earlyFiles, launch, onFiles, receiveFiles, takeFiles, waitingDocuments } from './open-files'
import { Quitting } from './quitting'
import { versionNotice } from './running'
import { APP_ID, HIDDEN_ARG, install, isE2E, makesAhead, leftIn, os, previewDir, TOAST } from './os'
import { Scheduler, SNOOZE_MINUTES } from './scheduler'
import { installSecurity, openExternal } from './security'
import { sharedFolder } from './shared-folder'
import { Notifier } from './status'
import { THEME_BG, themeSource } from './theme'
import { setJumpList } from './taskbar'
import { flushTools, ToolDesk } from './tool-desk'
import { hearing } from '../tools/common/busy'
import type { Locking, Rest } from '../tools/common/host'
import { makeHost, saveDir } from './tool-host'
import { FLUSH_TIMEOUT, Windows } from './windows'
import { Works } from './works'
import { worksApi } from './works-api'
import { atTime } from '../../shared/i18n/dates'

const isMac = process.platform === 'darwin'
/** 맥만 본다. 윈도우용 파일은 한 가지뿐이라 안내할 것이 없다 */
const translated = isMac && app.runningUnderARM64Translation
/** Windows 11도 자신을 10.0이라고 하므로 빌드 번호로 나눈다 */
const osName = (): string => {
  const v = process.getSystemVersion()
  return `${isMac ? 'macOS' : process.platform === 'win32' ? `Windows ${Number(release().split('.')[2]) >= 22000 ? 11 : 10}` : process.platform} ${v} (${arch()}${app.runningUnderARM64Translation ? tr(', 변환 실행') : ''})`
}
/** 자동 테스트에서는 꼭 필요한 시험만 알림·반복·자동 안내를 켠다 */
const background = !isE2E || process.env['SNOTION_BACKGROUND'] === '1'

// 숨긴 창에서도 집중 타이머가 제때 끝나도록 분 단위 타이머 제한을 끈다 (앱이 준비되기 전에 설정해야 한다)
app.commandLine.appendSwitch('disable-features', 'IntensiveWakeUpThrottling')
// 암호화해 둘 값이 없으므로 macOS 키체인에 접근하지 않는다
if (isMac) app.commandLine.appendSwitch('use-mock-keychain')

/** 기록 창에서 바로 처리할 수 있는 명령. 나머지는 주 창으로 보낸다 */
const IN_ENTRY_WINDOW = new Set(['save', 'find', 'replace', 'export', 'print', 'snapshots', 'reading_mode', 'source_mode', 'settings', 'shortcut_guide', 'cheatsheet', 'whats_new', 'lock'])

/** first: 화면이 준비되면 바로 실행할 명령 */
/** 나누어 불러오는 파일은 다른 폴더에 있으므로 여기서 정해 건넨다 */
const rendererDir = join(import.meta.dirname, '../renderer')
/** 보안 요약에 적을, 데이터 폴더 말고 앱이 쓰는 폴더 */
const BACKUP_DIRS = [['auto_backup_path', trLater('자동 백업')], ['v5_backup_second_dir', trLater('백업 한 곳 더')], ['backup_default_path', trLater('직접 백업')]] as const

/** 잠그기 전에 도구가 하던 것을 적을 시간 (ms). 넘으면 그냥 잠근다 */
const LOCK_LIMIT = 2000
/** 뒤에서 하던 일을 잇기까지(ms). 시험은 줄인다 */
const LATER = process.env['SNOTION_E2E'] ? Number(process.env['SNOTION_E2E_LATER'] ?? 30_000) : 30_000
/** 켠 뒤 미리 해 둘 일을 시작하기까지. 첫 화면과 겹치지 않게 한다 */
const READY = 8000

export function installPlatform(core: Core, services: Services, first?: string): void {
  const settings = (): Record<string, string> => {
    try {
      return { ...DEFAULT_SETTINGS, ...core.settings.all() }
    } catch {
      return { ...DEFAULT_SETTINGS } // 복원·교체로 DB가 잠시 닫혀 있을 때
    }
  }
  const setting = (k: SettingKey): string => settings()[k]!
  const notifier = new Notifier(os, logError)
  const keepRunning = (): boolean => setting('minimize_to_tray') === 'true'
  let begun = false
  const windows = new Windows({
    settings, notify: (n) => notifier.show(n), keepRunning, isLocked: () => services.isLocked(), hasTools: () => desk.hasWindows, closing: () => desk.forget(),
    opened: () => {
      // 도구만 켠 동안에는 반복 기록을 만들거나 알림을 울리지 않는다
      if (background && !begun) {
        setImmediate(() => scheduler.start())
        services.watchFiles()
      }
      begun = true
    }
  })

  services.beforeSync(() => windows.flushAll({ blur: false }))
  // 개발 실행에서 아직 빌드하지 않았으면 그림을 읽을 화면이 없다
  const ocrDir = existsSync(join(rendererDir, 'ocr.html')) ? rendererDir : null
  if (!ocrDir) console.warn('[file-search] out/renderer/ocr.html이 없어 그림 속 글자를 읽지 않습니다')
  services.filesHost({
    busy: () => desk.hasWindows, onBattery: () => powerMonitor.isOnBatteryPower(), idleSeconds: () => powerMonitor.getSystemIdleTime(),
    room: () => room(process.getSystemMemoryInfo(), process.platform), hearing: () => hearing.on, ocrDir
  })

  // ── 명령 (메뉴·트레이·전역 단축키·알림) ──
  /** 어떤 기록을 보려고 새로 만든 기록 창. 시작 안내와 바뀐 내용으로 그 기록을 덮지 않고 다음에 열 때 보인다 */
  let quietWindow: number | null = null
  /** from: 도구의 명령을 기록 창 밖에서 불렀다 */
  const run = (id: string, arg?: string, from?: ToolFrom): void => {
    // 끝나는 앱에 새로 만든 창은 하던 것과 함께 사라진다
    if (quitting.on) return
    if (id === 'quick_capture') {
      windows.openCapture()
      return
    }
    const call = toolCallOf(id)
    // 도구의 화면('page')은 주 창이 연다
    if (call && call.method !== 'page') {
      desk.run(id, from)
      return
    }
    // 맥의 ⌘W는 메뉴가 받는다. 도구 창에서 눌렀으면 그 창을 닫고, 기록 창을 새로 만들지 않는다
    if (id === 'close_tab' && (desk.closeFocused() || !(windows.main || windows.anyOpen))) return
    const focused = IN_ENTRY_WINDOW.has(id) ? windows.entryWindowFocused() : null
    const had = windows.main
    const win = focused ?? windows.showMain()
    if (!had && win === windows.main && id === 'open_entry') quietWindow = win.id
    void windows.send(win, id, arg)
  }

  // ── 사내 모드 ──
  const company = new Company({
    // 시험용 자리도 조이기만 하므로 정책을 푸는 데 쓸 수 없다
    paths: policyPaths({
      platform: process.platform, execPath: process.execPath, portableDir: process.env['PORTABLE_EXECUTABLE_DIR'], extra: process.env['SNOTION_POLICY']
    }),
    setting, rendererDir,
    changed: () => {
      applyKeys()
      applyMenus()
      settingsChanged()
      broadcast('company:changed', null)
      google.rulesChanged()
    },
    facts: () => ({
      ai: () => ai.address(), google: () => google.on(), version, install, os: osName(), dataDir: core.paths.dataDir,
      folders: [
        ...BACKUP_DIRS.flatMap(([key, label]) => (settings()[key] ? [{ label: tr(label), path: settings()[key]! }] : [])),
        ...TOOLS.filter((t) => t.alone?.saves && !parts.isOff(t)).map((t) => ({ label: tr('{name}: 파일로 저장할 때', { name: tr(t.name) }), path: saveDir(t, settings()) })),
        ...(parts.isOff(TOOL_TABLE.video) ? [] : [{ label: tr('{name}: 미리 보기 파일', { name: tr(TOOL_TABLE.video.name) }), path: previewDir() }])
      ]
    })
  })
  const readPolicy = (): Promise<void> => company.reload().catch((e: unknown) => logError('policy', e))
  const policyRead = readPolicy()
  app.on('browser-window-focus', () => void readPolicy())

  // ── 도구 ──
  const onLock: Locking[] = []
  const onQuit: Rest[] = []
  const onUnlock: (() => void)[] = []
  const onSettings: (() => void)[] = []
  const settingsChanged = (): void => {
    for (const fn of onSettings) fn()
    if (readied) getReady()
  }
  /** 데이터 폴더를 옮기는 중이다 */
  let moving = false
  /** 도구는 켤 때 제 할 일을 더하므로 부를 때 읽는다 */
  const restTools = (why: Parameters<Rest>[0]): (() => Promise<string | null>)[] => onQuit.map((fn) => () => fn(why))
  const works = new Works(join(app.getPath('userData'), 'tool-works.json'), {
    now: () => new Date(), changed: () => broadcast('works:changed', null), onError: (e) => logError('works', e)
  })
  /** 도구가 트레이에 내는 줄 */
  const trayLines = new Map<string, () => MenuItemConstructorOptions[] | null>()
  const parts = {
    core, pictures: services.pictures, readPicture: services.readPicture, aiReady: () => ai.api.ai.ready(), windows, works, desk: () => desk, settings, isLocked: () => services.isLocked(),
    isOff: (t: ToolDef) => company.toolBlocked(t) !== null, policyOff: (what: Tool) => company.rules.off.includes(what), policy: company.ruleFor, policyRead: () => policyRead,
    onLock: (fn: Locking) => void onLock.push(fn), onUnlock: (fn: () => void) => void onUnlock.push(fn),
    onSettings: (fn: () => void) => void onSettings.push(fn),
    onQuit: (fn: Rest) => void onQuit.push(fn), isMoving: () => moving, run, announce: broadcast,
    holdKey: (setting: string, fn: () => void) => keys.hold(setting, settings()[setting] ?? '', fn), letKey: (setting: string) => keys.release(setting),
    tray: (id: string, lines: () => MenuItemConstructorOptions[] | null) => {
      trayLines.set(id, lines)
      return () => applyMenus()
    }
  }
  const desk: ToolDesk = new ToolDesk({
    isLocked: parts.isLocked, blocked: company.toolBlocked, makeHost: (tool) => makeHost(parts, tool), showLock: () => windows.showLock(),
    // 기록 창이 없고 닫으면 끝나는 설정이면, 도구를 다 닫은 때 앱도 끝난다
    stays: () => !!windows.main || windows.anyOpen || keepRunning() || quitting.on,
    tell(tool, why) {
      // 도구만 켠 때는 알림을 띄우고 바로 끝나 버리므로 창으로 알린다
      if (windows.main || desk.hasWindows || keepRunning() || isE2E) notifier.show({ title: tr(tool.name), body: why, onClick: () => windows.showMain() })
      else void desk.during(dialog.showMessageBox({ type: 'info', message: titleOf(tool), detail: why, buttons: [tr('확인')] }))
    }
  })
  app.on('browser-window-created', (_e, w) => {
    w.on('closed', () => desk.settle())
    w.on('hide', () => desk.settle())
  })
  services.beforeLock((locking) => {
    // DB 점검은 저장만 시킨다. 도구 창을 숨기면 다시 보일 때가 없다
    if (!locking) return windows.flushAll()
    desk.locking = true
    // 잠긴 뒤에는 도구 창이 아무것도 적을 수 없다. 끝낼 때의 일(onQuit)은 부르지 않는다: 잠근다고 하던 일까지 끝나면 안 된다
    const rest = flushTools(onLock.map((fn) => async () => (await fn(false)) || null), LOCK_LIMIT)
    return Promise.all([windows.flushAll(), rest]).finally(() => {
      desk.locking = false
      for (const fn of onLock) void (async () => fn(true))().catch((e: unknown) => logError('tool-lock', e))
    })
  })
  services.onUnlock(() => {
    windows.unlocked(desk.wanted)
    desk.unlocked()
    for (const fn of onUnlock) fn()
    if (readied) getReady()
  })

  // ── 전역 단축키 ──
  const keys = new GlobalKeys(os, [
    { setting: 'v5_global_capture_shortcut', name: tr('빠른 메모'), run: () => run('quick_capture') },
    ...globalKeysOf(TOOLS).map((k) => ({ setting: k.setting, name: tr(k.name), ...(!k.held && { run: () => run(k.command, undefined, 'key') }) }))
  ])
  /** 정책이 끈 도구의 단축키는 듣지 않는다 */
  const keyOff = (setting: string): boolean => TOOLS.some((t) => t.globalKeys.some((k) => k.setting === setting) && company.toolBlocked(t) !== null)
  const applyKeys = (): void => keys.apply(settings(), keyOff)

  // ── 설정 반영 ──
  const applySettings = (): void => {
    const s = settings()
    nativeTheme.themeSource = themeSource(s['theme']!)
    windows.setBackground(THEME_BG[resolveTheme(s, nativeTheme.shouldUseDarkColors)] ?? '#ffffff')
    session.defaultSession.setSpellCheckerEnabled(isMac && s['v5_spellcheck'] === 'true')
    applyMenus()
    applyKeys()
    settingsChanged()
    // 글을 읽어야 해서 조금 늦다. 메뉴와 창은 그때 한 번 더 고친다
    void settingLang(s).then((changed) => {
      if (!changed) return
      core.entries.forget()
      applyMenus()
      broadcast('language', lang())
    }).catch((e: unknown) => logError('language', e))
  }
  let shownTools = ''
  /** 켠 뒤 한가해졌다 */
  let readied = false
  /** 미리 해 둘 것이 있는 도구를 부른다. 설정이 비었거나 막혔으면 부르지 않아 그 도구의 코드도 읽지 않는다 */
  const getReady = (): void => {
    if (services.isLocked() || quitting.on) return
    for (const t of TOOLS) if (t.ready && settings()[t.ready.setting] && !parts.isOff(t)) callTool(t, t.ready.call)
  }
  const callTool = (t: ToolDef, name: string): void => void desk.api[t.id]![name]!.apply(undefined, []).catch((e: unknown) => logError(t.id, e))
  /** 정책이 끈 도구는 메뉴에서도 뺀다 */
  const applyMenus = (): void => {
    const tools = TOOLS.filter((t) => !parts.isOff(t))
    const s = settings()
    if (isMac) installMacMenu(run, s, tools)
    const own = tools.filter((t) => t.tray).flatMap((t) => trayLines.get(t.id)?.() ?? [{ label: tr(t.name), click: () => callTool(t, t.commands[0]!.call[0]!) }])
    // 설정은 자주 바뀐다. 열어 둔 목록이 닫히지 않게 달라졌을 때만 다시 만든다
    const now = `${lang()} ${tools.map((t) => t.id)} ${s['v5_menubar']} ${JSON.stringify(own)}`
    if (now === shownTools) return
    shownTools = now
    // 시험이 사용자의 메뉴 막대에 아이콘을 띄우지 않게 한다
    if (!isMac || (s['v5_menubar'] === 'true' && !isE2E)) installTray(run, () => windows.showMain(), tools, own)
    else destroyTray()
    setJumpList(tools.filter((t) => t.alone))
  }
  if (!isMac) installHiddenMenu()
  nativeTheme.on('updated', () => windows.setBackground(THEME_BG[resolveTheme(settings(), nativeTheme.shouldUseDarkColors)] ?? '#ffffff'))
  /** 등록에 실패하면 저장하지 않고 이유를 화면에 돌려준다 */
  const saveSettings = (values: Record<string, string>): void => {
    company.checkSettings(values)
    for (const [key, value] of Object.entries(values)) {
      const error = keys.handles(key) && !keyOff(key) ? keys.set(key, value) : null
      if (error) throw new Error(error)
    }
    const login = values['v5_launch_at_login']
    if (login !== undefined) {
      os.setLoginItem(login === 'true')
      if (os.loginItem() !== (login === 'true'))
        throw new Error(isMac ? tr('로그인 항목을 바꾸지 못했습니다. 시스템 설정 > 일반 > 로그인 항목에서 바꾸세요.') : tr('시작 프로그램을 바꾸지 못했습니다. 작업 관리자의 시작 앱에서 바꾸세요.'))
    }
    core.settings.setMany(values)
  }

  // ── 백그라운드 작업 ──
  const scheduler = new Scheduler(core, {
    now: () => new Date(),
    trashDays: () => Number(setting('v5_trash_days')) || 0,
    planMinutes: () => {
      const v = setting('v5_plan_alert_minutes')
      return v === 'off' ? null : Number(v) || 0
    },
    onError: logError,
    notifyPlans: (items) => {
      notifyPlans(items)
      if (!services.isLocked()) broadcast('plan:due', items)
    },
    notify: (items, late) => {
      notifyReminders(items, late)
      if (!services.isLocked()) for (const r of items) broadcast('reminder:due', r)
    }
  })
  const guard = (fn: () => void) => (): void => {
    try {
      fn()
    } catch (e) {
      logError('reminder', e)
    }
  }
  /** 잠긴 동안에는 제목을 보이지 않는다 */
  const notifyLocked = (n: number): void => notifier.show({ title: tr('DotMemo 알림'), body: tr('알림 {n}건이 있습니다. 잠금을 해제하면 내용을 볼 수 있습니다.', { n }), onClick: () => windows.showMain() })
  const notifyPlans = (items: PlanAlert[]): void => {
    if (services.isLocked()) {
      notifyLocked(items.length)
      return
    }
    if (items.length > 3) {
      notifier.show({ title: tr('곧 시작합니다'), body: tr('{names} 외 {n}건', { names: showTitle(items[0]!.title), n: items.length - 1 }), onClick: () => run('go_home') })
      return
    }
    for (const x of items)
      notifier.show({ title: showTitle(x.title), body: [soonLabel(x.start), x.entryTitle !== null && showTitle(x.entryTitle)].filter(Boolean).join('\n'), onClick: () => openEntryInMain(x.entryId, x.task ? { kind: 'task', ...x.task } : undefined) })
  }
  const notifyReminders = (items: Reminder[], late: boolean): void => {
    if (services.isLocked()) {
      notifyLocked(items.length)
      return
    }
    if (items.length > 3) {
      notifier.show({ title: late ? tr('지난 알림이 있습니다') : tr('알림'), body: tr('{names} 외 {n}건', { names: items[0]!.title, n: items.length - 1 }), onClick: () => run('reminders') })
      return
    }
    for (const r of items)
      notifier.show({
        title: r.title,
        body: [late && `${tr('지난 알림')} · ${atTime(new Date(r.remindAt), { month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' })}`, r.entryTitle].filter(Boolean).join('\n') || tr('DotMemo 알림'),
        actions: [{ label: tr('완료'), run: guard(() => scheduler.complete(r.id)) }, { label: tr('{n}분 뒤 다시', { n: SNOOZE_MINUTES }), run: guard(() => scheduler.snooze(r.id)) }],
        onClick: () => (r.entryId ? openEntryInMain(r.entryId) : run('reminders'))
      })
  }
  const openEntryInMain = (id: string, spot?: Spot): void => run('open_entry', openArg(id, spot))

  // 저장소가 알리는 변경을 메인에서도 받는다 (Core에 구독 지점이 없어 인스턴스 메서드를 감싼다)
  const changed = core.changed.bind(core)
  let queued = new Set<DataScope>()
  core.changed = (scope, ids) => {
    changed(scope, ids)
    // 트랜잭션 도중에 불릴 수 있으므로 끝난 뒤에 처리한다
    if (!queued.size) setImmediate(() => {
      const scopes = queued
      queued = new Set()
      const has = (...x: DataScope[]): boolean => scopes.has('all') || x.some((v) => scopes.has(v))
      if (has('settings')) { applySettings(); google.rulesChanged() }
      if (has('recurring')) scheduler.recurringChanged()
      else if (has('reminders')) scheduler.poke()
      if (has('entries', 'content', 'tasks', 'settings')) scheduler.plansChanged()
    })
    queued.add(scope)
  }

  // ── 자동 잠금 ──
  const autoLock = (idleSeconds: number): void => {
    const minutes = Number(setting('v5_lock_minutes')) || 0
    if (!minutes || idleSeconds < minutes * 60 || services.isLocked()) return
    if (!windows.main) {
      // 기록 창이 없어도 잠근다. 트레이에만 남은 앱을 열면 기록이 보인다. 도구 창은 숨으므로 풀 창을 보인다
      void services.lockNow().then(() => { if (services.isLocked() && desk.hasWindows) windows.showLock() })
      return
    }
    void windows.flushAll().then(() => windows.main && windows.send(windows.main, 'lock', 'auto'))
  }

  // ── 종료 ──
  const quitting = new Quitting<Launch>({
    save: () => windows.flushAllOrAsk(() => desk.flush(() => restTools('quit'), FLUSH_TIMEOUT)),
    async finish() {
      windows.quitting = true
      scheduler.stop()
      destroyTray()
      windows.persist()
      await services.shutdown().catch((e: unknown) => logError('shutdown', e))
    },
    quit: () => app.quit(),
    late: (x, over) => (over ? os.relaunch(argsOf(x)) : arrive(x)),
    stayed: () => desk.stayed(),
    failed: (e) => logError('quit', e)
  })
  app.on('before-quit', (e) => { if (!quitting.begin()) e.preventDefault() })
  app.on('will-quit', () => core.close())

  // ── API ──
  // 데이터 폴더는 다시 시작해야 바뀌므로 한 번만 알아본다
  const shared = sharedFolder(core.paths.dataDir).catch(() => null)
  const windowOf = (e: IpcMainInvokeEvent): BrowserWindow | null => BrowserWindow.fromWebContents(e.sender)
  const pick = async (e: IpcMainInvokeEvent, o: Electron.OpenDialogOptions): Promise<string[]> => {
    const w = windowOf(e)
    const r = w ? await dialog.showOpenDialog(w, o) : await dialog.showOpenDialog(o)
    return r.canceled ? [] : r.filePaths
  }
  const moveData = async (picked: string, mode?: DataDirMode, allowShared = false): Promise<void> => {
    if (mode !== undefined && mode !== 'use' && mode !== 'replace') throw new Error(tr('데이터 폴더 처리 방법이 올바르지 않습니다.'))
    if (moving) throw new Error(tr('데이터 폴더를 이미 옮기고 있습니다.'))
    const flush = async (): Promise<void> => {
      const error = await windows.flushAll()
      if (error) throw new Error(sentences(tr('편집 중인 내용을 저장하지 못해 멈췄습니다.'), String(error)))
      const why = await desk.flush(() => restTools('move'), FLUSH_TIMEOUT)
      if (why) throw new Error(sentences(tr('데이터 폴더를 옮기지 않았습니다.'), why))
    }
    // 큰 폴더를 다 복사한 뒤에야 녹화 중이라고 알리지 않게 먼저 묻는다
    await flush()
    moving = true
    try {
      await changeDataDir({
        paths: core.paths, picked, mode, allowShared: allowShared === true,
        withClosedDb: (fn) => core.withClosedDb(fn), flush,
        progress: (percent, message) => broadcast('progress', { task: 'data-dir', percent, message })
      })
    } catch (e) {
      moving = false
      throw e
    }
    os.relaunch()
    // 전환이 끝났으므로 더 저장하지 않는다. 저장하면 원래 폴더에 들어간다
    setTimeout(() => void quitting.finish(), 300)
  }

  const links = new FileLinks(() => os.files, { read: () => setting('v5_link_servers'), write: (v) => core.settings.setMany({ v5_link_servers: v }) }, undefined, (name) => join(core.paths.media, name))
  services.aiRule(() => aiOff(company.rules))
  const ai = aiApi({ core, rules: () => company.rules, announce: broadcast, onLock: parts.onLock, readPicture: services.readPicture })
  const google = googleApi({ rules: () => company.rules, announce: broadcast, onLock: parts.onLock })
  registerApi({
    ...ai.api,
    ...google.api,
    app: {
      info: async (): Promise<PlatformInfo> => ({
        version, platform: process.platform as PlatformInfo['platform'], dataDir: core.paths.dataDir, defaultDataDir: core.paths.defaultDir,
        isCustomDataDir: core.paths.isCustom, dbPath: core.paths.db, dbSize: statSync(core.paths.db, { throwIfNoEntry: false })?.size ?? 0, isPackaged: app.isPackaged, userName: core.userName,
        globalKeys: keys.state(), launchAtLogin: os.loginItem(), pendingReminders: [...scheduler.pending], pendingPlans: services.isLocked() ? [] : scheduler.pendingPlans(), autoDialogs: background && (quietWindow === null || quietWindow !== windows.main?.id), translated, sharedFolder: await shared
      }),
      status: () => ({
        version, install, os: osName(), translated, startupMs: windows.startupMs, shortcuts: keys.state(),
        notification: notifier.last, startMenu: os.startMenu(), errors: recentErrors()
      }),
      testNotification: () => notifier.show({ title: tr('DotMemo 알림 시험'), body: tr('이 알림이 보이면 정한 시각에도 알림이 뜹니다.'), onClick: () => windows.showMain() }),
      makeStartMenu: () => os.makeStartMenu(),
      async openLogs() {
        const dir = logDir()
        const error = isE2E ? '' : await shell.openPath(dir)
        if (error) throw new Error(tr('로그 폴더를 열지 못했습니다.'))
      },
      async openMovingGuide() { await (await import('./moving-guide')).openMovingGuide(rendererDir) },
      async saveMovingGuide() {
        const owner = windowOf(this.event)
        return (await import('./moving-guide')).saveMovingGuide(owner, rendererDir)
      },
      openExternal(url) { return openExternal(url, this.event.sender) },
      openFileLink: (ref, o) => links.open(ref, o),
      showInFolder: (path) => {
        if (!existsSync(path)) throw new Error(tr('파일이나 폴더를 찾을 수 없습니다.'))
        if (!isE2E) shell.showItemInFolder(path)
      },
      relaunch: () => { os.relaunch(); app.quit() },
      quit: () => app.quit(),
      async pickDirectory(title) { return (await pick(this.event, { title, message: title, properties: ['openDirectory', 'createDirectory'] }))[0] ?? null },
      takeOpenedFiles: () => takeFiles(),
      pickFile(o = {}) {
        return pick(this.event, { title: o.title, message: o.title, properties: o.multiple ? ['openFile', 'multiSelections'] : ['openFile'], filters: o.extensions?.length ? [{ name: o.extensions.join(', '), extensions: o.extensions }] : undefined })
      },
      changeDataDir: (path: string, mode?: DataDirMode, allowShared?: boolean) => moveData(path, mode, allowShared),
      resetDataDir: (mode?: DataDirMode) => moveData(core.paths.defaultDir, mode)
    },
    window: {
      minimize() { windowOf(this.event)?.minimize() },
      toggleMaximize() {
        const w = windowOf(this.event)
        if (w?.isMaximized()) w.unmaximize()
        else w?.maximize()
      },
      close() { windowOf(this.event)?.close() },
      setFullScreen(on) { windowOf(this.event)?.setFullScreen(on) },
      openEntry: (id) => windows.openEntry(core.entries.require(id).id),
      openQuickCapture: () => windows.openCapture(),
      closeQuickCapture: () => windows.closeCapture(),
      async saveAll() {
        const error = await windows.flushAll({ blur: false })
        if (error) throw new Error(sentences(tr('편집 중인 내용을 저장하지 못해 멈췄습니다.'), String(error)))
      },
      async print() {
        const w = windowOf(this.event)
        if (w) await os.print(w)
      }
    },
    settings: {
      set: (k, v) => saveSettings({ [k]: v }),
      setMany: saveSettings,
      async toured(id) {
        // 도구 창이 부르므로 정해진 자리에 정해진 이름만 적는다
        if (!TOOLS.some((t) => t.id === id)) throw new Error(tr('모르는 도구입니다.'))
        const done = (settings()['v5_tours_done'] ?? '').split(',').filter(Boolean)
        if (!done.includes(id)) await saveSettings({ v5_tours_done: [...done, id].join(',') })
      }
    },
    works: worksApi({
      works, core, settings, isOff: parts.isOff, open: (tool, given) => desk.open(tool, given.files ? 'file' : 'work', given),
      async ask({ name, extensions }) {
        const o: Electron.OpenDialogOptions = { properties: ['openFile', 'dontAddToRecent'], filters: [{ name, extensions: [...extensions] }] }
        const w = BrowserWindow.getFocusedWindow()
        return (w ? await dialog.showOpenDialog(w, o) : await dialog.showOpenDialog(o)).filePaths[0] ?? null
      },
      edit: (ref, entryId) => desk.api['paint']!['edit']!.call(undefined, ref, entryId, 0)
    }),
    ...companyApi(company)
  })
  registerTools(desk.api)

  // ── 시작 ──
  if (process.platform === 'win32') {
    app.setAppUserModelId(APP_ID)
    app.setToastActivatorCLSID(TOAST)
  }
  installSecurity(company.linkRule)
  applySettings()
  const atLogin = process.argv.includes(HIDDEN_ARG) || (isMac && app.isPackaged && app.getLoginItemSettings().wasOpenedAtLogin)
  if (launch.unknown) logError('launch', `모르는 도구: ${launch.unknown}`)
  /** 켜져 있는 앱에 온 것. 도구나 도구의 파일이면 그 도구만 뜨고 기록 창은 앞으로 나오지 않는다 */
  const arrive = (x: Launch): void => {
    if (quitting.hold(x)) return
    if (x.tool) {
      desk.open(x.tool, x.files.length ? 'file' : 'alone', { files: x.files })
      return
    }
    const kinds = byTool(x.files)
    if (!kinds.size || kinds.has(null)) windows.showMain()
    receiveFiles(x.files)
  }
  onFiles(
    () => (quitting.on ? arrive({ tool: null, unknown: null, files: takeFiles() }) : run('open_file', 'waiting')),
    (tool, files) => arrive({ tool, unknown: null, files })
  )
  // 도구만 켰으면 기록 창을 만들지 않는다. 문서도 함께 왔으면 기록 창도 필요하다
  const early = earlyFiles()
  const alone = !first && !atLogin && !waitingDocuments() && (launch.tool || early.length > 0)
  if (!alone) windows.createMain(!atLogin)
  // 정책을 읽기 전에 열면 회사가 끈 도구가 열린다
  void desk.during(policyRead.then(() => {
    // 도구만 켠 때는 화면이 없어 이어서 하라고 부를 곳이 없다
    if (alone) for (const t of TOOLS) if (t.resume?.always && settings()[t.resume.setting]) callTool(t, t.resume.call)
    // 뒤에서 하던 일은 켜는 일이 다 끝난 뒤에 잇는다
    for (const t of TOOLS) if (t.later) setTimeout(() => void (leftIn(t.later!.folder) && callTool(t, t.later!.call)), LATER).unref()
    if (launch.tool) desk.open(launch.tool, launch.files.length ? 'file' : 'alone', { files: launch.files })
    for (const [tool, files] of byTool(early)) if (tool) desk.open(tool, 'file', { files })
  }))

  if (makesAhead) setTimeout(() => void policyRead.then(() => { readied = true; getReady() }), READY).unref()

  if (first) {
    // 앱 잠금이 켜져 있으면 비밀번호를 넣은 뒤에 연다
    const wait = setInterval(() => {
      if (services.isLocked()) return
      clearInterval(wait)
      run(first)
    }, 300)
  }

  // 맥의 Dock을 눌렀다. 도구만 떠 있으면 기록 창을 만들지 않는다
  app.on('activate', () => {
    if (quitting.on) return
    // 잠금만 풀 창을 기록 창으로 바꾸지 않는다
    if (services.isLocked()) windows.showLock()
    else if (windows.main || !BrowserWindow.getAllWindows().some((w) => w.isVisible())) windows.showMain()
  })
  app.on('second-instance', (_e, argv, cwd, data) => {
    // 크로미움이 argv의 차례를 바꾸거나 제 것을 더할 수 있어, 새로 켠 쪽이 적어 보낸 것을 먼저 쓴다
    const sent = data as { version?: unknown; argv?: unknown } | null | undefined
    const next = launchOf(Array.isArray(sent?.argv) ? sent.argv.map(String) : argv, cwd)
    if (next.unknown) logError('launch', `모르는 도구: ${next.unknown}`)
    arrive(next)
    const started = sent?.version
    if (typeof started !== 'string' || started === app.getVersion() || argv.includes(HIDDEN_ARG)) return
    const q = versionNotice(app.getVersion(), started)
    console.warn(`[start] ${q.message}. ${q.detail}`)
    const o: Electron.MessageBoxOptions = { type: 'info', message: q.message, detail: q.detail, buttons: [tr('확인')] }
    if (!isE2E) void (windows.main ? dialog.showMessageBox(windows.main, o) : dialog.showMessageBox(o))
  })
  app.on('window-all-closed', () => {}) // 끝낼지는 desk.settle과 before-quit에서만 정한다
  powerMonitor.on('resume', () => scheduler.poke())
  powerMonitor.on('unlock-screen', () => scheduler.poke())
  powerMonitor.on('lock-screen', () => autoLock(Number.POSITIVE_INFINITY))
  // macOS 로그아웃·종료: 저장할 시간을 받은 뒤 끝낸다 (타입 정의에는 이벤트 인자가 빠져 있다)
  powerMonitor.on('shutdown', ((e?: Electron.Event) => { e?.preventDefault(); app.quit() }) as () => void)
  if (!isE2E) setInterval(() => autoLock(powerMonitor.getSystemIdleTime()), 20_000)
  process.on('uncaughtException', (e) => logError('uncaughtException', e))
  process.on('unhandledRejection', (e) => logError('unhandledRejection', e))
  // Windows의 로그오프·종료에서도 저장한다. 끝날 때까지 종료를 미루지는 않는다: 잘못되면 컴퓨터가 꺼지지 않는다.
  // 시작 메뉴에서 종료를 누르면 창이 먼저 초점을 잃으면서 저장되므로, 잃는다면 원격으로 강제 종료할 때의 마지막 2초(초안 간격)다
  if (process.platform === 'win32') {
    const save = (): void => void Promise.all([windows.flushAll(), flushTools(restTools('quit'), FLUSH_TIMEOUT)])
    const listen = (w: BrowserWindow): void => void w.on('query-session-end', save)
    for (const w of BrowserWindow.getAllWindows()) listen(w)
    app.on('browser-window-created', (_e, w) => listen(w))
  }
}
