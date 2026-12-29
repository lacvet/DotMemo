/**
 * 이 컴퓨터의 상태를 실제로 바꾸는 OS 호출 모음.
 * SNOTION_E2E=1이면 아무것도 등록하지 않고 globalThis.__snotionOs에 기록만 한다.
 */
import { existsSync, readdirSync, rmSync } from 'node:fs'
import { realpath, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { app, globalShortcut, Notification, shell, type BrowserWindow } from 'electron'
import type { AppStatus } from '../../shared/types'
import type { FileHost } from '../services/file-link'
import { baseArgs } from './launch'
import { installKind } from './status'
import { APP_NAME, OLD_NAME } from '../../shared/app-name'
import { tr } from '../../shared/i18n'

export interface Note {
  title: string
  body: string
  actions?: { label: string; run: () => void }[]
  onClick: () => void
}
export interface Os {
  registerShortcut(accelerator: string, fn: () => void): boolean
  unregisterShortcut(accelerator: string): void
  setLoginItem(on: boolean): void
  loginItem(): boolean
  /** done: 띄웠으면 null, 띄우지 못했으면 이유. 운영체제가 답하지 않으면 부르지 않는다 */
  notify(n: Note, done: (error: string | null) => void): void
  startMenu(): AppStatus['startMenu']
  makeStartMenu(): void
  /** more: 다시 켤 때 더할 인자 */
  relaunch(more?: readonly string[]): void
  print(win: BrowserWindow): Promise<void>
  files: FileHost
}

/** 로그인할 때 시작된 경우를 알아보기 위한 인자 (Windows) */
export const HIDDEN_ARG = '--hidden'

/** 무설치 실행 파일은 임시 폴더에 풀려 실행되고 끝나면 지워진다. 다시 켤 때는 원래 파일을 가리켜야 한다 */
const portable = process.env['PORTABLE_EXECUTABLE_FILE']
const login = { args: [HIDDEN_ARG], ...(portable && { path: portable }) }

export const install = installKind({ platform: process.platform, packaged: app.isPackaged, portable, execPath: process.execPath, exists: existsSync })
/**
 * 윈도우는 앱 ID가 적힌 시작 메뉴 바로가기가 있어야 알림을 띄운다. 설치 프로그램은 만들지만 무설치와 zip은 만들지 않는다.
 * TOAST는 알림을 눌렀을 때 이 앱을 찾는 식별자다. 정하지 않으면 켤 때마다 바뀐다. 한 번 정한 값을 바꾸지 않는다.
 */
export const APP_ID = 'io.github.lacvet.dotmemo'
export const TOAST = '{7E0C3B52-9A41-4D0F-8C66-5B2F1D9E4A73}'
/**
 * 언제든 다시 만들 수 있는 큰 파일을 두는 폴더. 회사 PC의 Roaming 폴더는 로그아웃할 때 서버로 올라갈 수 있어 이 컴퓨터에만 두는 폴더를 쓴다.
 * 시험할 때는 시험 폴더에 둔다. 앱을 지울 때 build/installer.nsh가 지운다
 */
export function previewDir(): string {
  return localDir('VideoPreview')
}
/** 이 컴퓨터에만 두는 폴더. 백업, 맞추기, 데이터 폴더 옮기기에 들지 않는다 */
export function localDir(name: string): string {
  const local = process.platform === 'win32' && !process.env['SNOTION_DATA_DIR'] ? process.env['LOCALAPPDATA'] : undefined
  return join(local ? join(local, 'SNotion-Desktop') : app.getPath('userData'), name)
}
/** localDir(name)에 남은 것이 있는지. 이름만 본다 */
export function leftIn(name: string): boolean {
  try {
    return readdirSync(localDir(name)).length > 0
  } catch {
    return false
  }
}
/** 이 앱을 다시 켤 때 부를 파일 */
export const target = portable ?? process.execPath
/** 시작 메뉴 바로가기의 이름에 붙이는 말. 언어를 바꾸어도 전에 만든 것을 이어 써서, 언어마다 하나씩 늘어나지 않게 한다 */
export const LINK_WORDS = ['무설치', 'portable', 'ポータブル版', '便携版', 'không cần cài']
const linkOf = (word: string, name = APP_NAME): string => join(app.getPath('appData'), `Microsoft/Windows/Start Menu/Programs/${name} (${word}).lnk`)
const link = (): string => LINK_WORDS.map((w) => linkOf(w)).find((x) => existsSync(x)) ?? linkOf(tr('무설치@@바로가기'))

/** 표시 중인 알림. 참조를 잃으면 클릭 이벤트가 오지 않는다 */
const shown = new Set<Notification>()

const real: Os = {
  registerShortcut: (a, fn) => globalShortcut.register(a, fn),
  unregisterShortcut: (a) => globalShortcut.unregister(a),
  setLoginItem(on) {
    // 개발 실행에서는 Electron 자체가 등록되므로 설치본에서만 바꾼다
    if (!app.isPackaged) throw new Error(tr('개발 실행에서는 로그인 항목을 바꿀 수 없습니다.'))
    app.setLoginItemSettings({ openAtLogin: on, ...login })
  },
  loginItem: () => app.isPackaged && app.getLoginItemSettings(login).openAtLogin,
  notify(n, report) {
    if (!Notification.isSupported()) return report(tr('이 컴퓨터에서는 알림을 쓸 수 없습니다.'))
    const x = new Notification({ title: n.title, body: n.body, timeoutType: 'never', actions: n.actions?.map((a) => ({ type: 'button', text: a.label })) })
    shown.add(x)
    if (shown.size > 20) shown.delete(shown.values().next().value!)
    const done = (): void => void shown.delete(x)
    x.on('click', () => { done(); n.onClick() })
    x.on('action', (e) => { done(); n.actions?.[e.actionIndex]?.run() })
    x.on('show', () => report(null))
    x.on('failed', (_e, error) => { done(); report(error || tr('알 수 없는 이유')) })
    x.show()
  },
  startMenu() {
    if (install !== 'portable' && install !== 'zip') return 'none'
    try {
      const x = shell.readShortcutLink(link())
      if (x.target.toLowerCase() !== target.toLowerCase()) return 'missing'
      // 1.0.0에서 앱 ID를 바꾸었다. 전에 만든 바로가기는 ID만 고친다
      return x.appUserModelId === APP_ID || shell.writeShortcutLink(link(), 'update', { ...x, appUserModelId: APP_ID, toastActivatorClsid: TOAST }) ? 'made' : 'missing'
    } catch {
      return 'missing' // 없거나 읽지 못했다
    }
  },
  makeStartMenu() {
    if (install !== 'portable' && install !== 'zip') throw new Error(tr('이 컴퓨터에서는 바로가기를 만들 필요가 없습니다.'))
    // 예전 이름으로 만든 것은 없는 파일을 가리킬 수 있어 새것으로 바꾼다
    for (const word of LINK_WORDS) rmSync(linkOf(word, `${OLD_NAME} 5`), { force: true })
    if (!shell.writeShortcutLink(link(), 'create', { target, description: 'DotMemo', appUserModelId: APP_ID, toastActivatorClsid: TOAST })) throw new Error(tr('시작 메뉴에 바로가기를 만들지 못했습니다.'))
  },
  // 로그인할 때 숨어서 켜졌어도 다시 시작하면 창을 보인다
  relaunch: (more = []) => app.relaunch({ args: [...baseArgs(process.argv.slice(1).filter((a) => a !== HIDDEN_ARG), more.length > 0), ...more], ...(portable && { execPath: portable }) }),
  print: (win) =>
    new Promise((resolve, reject) => {
      win.webContents.print({ printBackground: true }, (ok, reason) => (ok || /cancel/i.test(reason) ? resolve() : reject(new Error(tr('인쇄하지 못했습니다: {reason}', { reason })))))
    }),
  files: { win: process.platform === 'win32', stat, realpath, open: (p) => shell.openPath(p), show: (p) => shell.showItemInFolder(p) }
}

export interface FakeOs {
  shortcuts: Record<string, () => void>
  /** 다른 프로그램이 쓰는 것으로 흉내 낼 조합 */
  busy: string[]
  login: boolean
  notes: Note[]
  /** 알림이 실패한 것으로 흉내 낼 이유 */
  noteError: string | null
  startMenu: AppStatus['startMenu']
  relaunched: number
  /** 마지막으로 다시 켤 때 더한 인자 */
  relaunchArgs: readonly string[]
  printed: number
  /** 파일 링크가 확인하고, 열고, 폴더에서 보인 경로 */
  files: { win: boolean; looked: string[]; opened: string[]; shown: string[] }
}
function fake(): Os {
  const s: FakeOs = { shortcuts: {}, busy: [], login: false, notes: [], noteError: null, startMenu: 'none', relaunched: 0, relaunchArgs: [], printed: 0, files: { win: process.platform === 'win32', looked: [], opened: [], shown: [] } }
  ;(globalThis as { __snotionOs?: FakeOs }).__snotionOs = s
  return {
    registerShortcut(a, fn) {
      if (s.busy.includes(a)) return false
      s.shortcuts[a] = fn
      return true
    },
    unregisterShortcut: (a) => void delete s.shortcuts[a],
    setLoginItem: (on) => void (s.login = on),
    loginItem: () => s.login,
    notify(n, report) {
      s.notes.push(n)
      report(s.noteError)
    },
    startMenu: () => s.startMenu,
    makeStartMenu: () => void (s.startMenu = 'made'),
    relaunch: (more = []) => {
      s.relaunched++
      s.relaunchArgs = more
    },
    print: async () => void s.printed++,
    files: {
      get win() { return s.files.win },
      stat(p) {
        s.files.looked.push(p)
        return stat(p)
      },
      realpath,
      async open(p) {
        s.files.opened.push(p)
        return ''
      },
      show: (p) => void s.files.shown.push(p)
    }
  }
}
export const isE2E = !!process.env['SNOTION_E2E']
/** 쓰기 전에 창을 미리 만든다. 화면 시험은 창의 수를 세므로 따로 켠 시험에서만 만든다 */
export const makesAhead = !isE2E || !!process.env['SNOTION_E2E_AHEAD']
export const os: Os = isE2E ? fake() : real
