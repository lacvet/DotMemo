/** 설명서를 찍을 앱을 켠다. 늘 임시 폴더를 쓰고, 윈도우 모양과 고정한 날짜로 보인다 */
import { homedir, hostname, userInfo } from 'node:os'
import { join } from 'node:path'
import { _electron, type ElectronApplication, type Page } from '@playwright/test'
import { NOW, SHOWN } from '../data/work'
import { APP, BUILD } from './places'

export const SIZE = [1200, 750] as const
export const SCALE = 2

export interface Pc {
  app: ElectronApplication
  page: Page
}
/** 화면에 나오면 안 되는 말: 이 컴퓨터의 이름, 사용자, 실제 경로, 찍은 날 */
export function secrets(dirs: readonly string[]): string[] {
  const d = new Date()
  const today = `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일`
  const computer = hostname().replace(/\.(local|lan|home)$/i, '')
  return [...dirs, homedir(), userInfo().username, computer, today].filter((s) => s.length > 2)
}

export async function openPc(o: { data: string; shared: string; backup: string; computer: string; first?: boolean }): Promise<Pc> {
  const look = {
    now: NOW, computer: o.computer,
    // 크로미움이 지어내는 마이크도 있을 법한 이름으로 보인다
    dirs: [[o.data, SHOWN.data], [o.shared, SHOWN.shared], [o.backup, SHOWN.backup], ['Fake Default Audio Input', '회의실 마이크'], ['Fake Audio Input 1', '노트북 마이크'], ['Fake Audio Input 2', '헤드셋']],
    status: { os: 'Windows 11 10.0.26100 (x64)', install: 'portable', startMenu: 'made', translated: false, errors: [], startupMs: 900 }
  }
  const app = await _electron.launch({
    args: [
      ...(process.env['SNOTION_TEST_SCREEN'] ? ['-r', join(APP, 'tests/e2e/screen.cjs')] : []),
      '-r', join(APP, 'src/guide/capture/disguise.cjs'), join(BUILD, 'main/index.js'),
      '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--force-color-profile=srgb',
      // 어느 모니터에 띄워도 같게 찍는다. 아래에서 정하는 배율은 Playwright가 화면을 한 번 찍으면 모니터의 것으로 돌아간다
      `--force-device-scale-factor=${SCALE}`, '--mute-audio',
      // 회의 녹음 장도 진짜 마이크를 켜지 않는다. 크로미움이 만든 '삐' 소리를 받는다
      '--use-fake-device-for-media-stream'
    ],
    env: {
      ...process.env, SNOTION_DATA_DIR: o.data, SNOTION_E2E: '1', SNOTION_STILL: '1', GUIDE_LOOK: JSON.stringify(look),
      // 설명서의 화면은 한국어다. 찍는 컴퓨터의 언어를 따르지 않는다
      SNOTION_SYSTEM_LANG: 'ko',
      // 설정의 AI 쪽에 찍는 컴퓨터의 집 폴더가 보이지 않게, 자료 폴더 안을 집으로 삼는다
      SNOTION_AGENT_HOME: join(o.data, 'home'),
      ...(o.first && { SNOTION_BACKGROUND: '1' })
    } as Record<string, string>
  })
  // 실제 마우스가 시험 창 위를 지나가도 찍는 화면이 흔들리지 않는다
  await app.evaluate(({ app: a, BrowserWindow }) => {
    for (const w of BrowserWindow.getAllWindows()) w.setIgnoreMouseEvents(true)
    a.on('browser-window-created', (_e, w) => w.setIgnoreMouseEvents(true))
  })
  const page = await app.firstWindow()
  await page.addInitScript(prepare, NOW)
  const cdp = await app.context().newCDPSession(page)
  await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] })
  await page.reload()
  await fix(app, page, SIZE)
  await page.waitForFunction(() => (window as { __snotionReady?: boolean }).__snotionReady)
  await page.waitForFunction((w) => innerWidth === w, SIZE[0])
  await page.evaluate(() => document.fonts.ready.then(() => undefined))
  return { app, page }
}

/** 화면의 크기와 배율을 정한다. 창을 숨겼다가 다시 보이면 풀리므로 다시 부른다 */
export async function fix(app: ElectronApplication, page: Page, [width, height]: readonly [number, number]): Promise<void> {
  const cdp = await app.context().newCDPSession(page)
  await cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: SCALE, mobile: false })
}

/** 앱이 띄운 다른 창. 크기와 배율을 앱의 창과 같은 방법으로 정한다. drawn이면 그림이 그려질 자리가 생길 때까지 기다린다 */
export async function openedBy(app: ElectronApplication, name: string, [width, height]: readonly [number, number], drawn = false): Promise<Page> {
  const find = (): Page | undefined => app.windows().find((w) => w.url().endsWith(`#${name}`))
  for (let i = 0; !find() && i < 100; i++) await new Promise((r) => setTimeout(r, 50))
  const page = find()
  if (!page) throw new Error(`창이 뜨지 않았습니다: ${name}`)
  await page.waitForLoadState('load')
  await page.evaluate(prepare, NOW)
  await fix(app, page, [width, height])
  await page.waitForFunction(([w, wants]) => innerWidth === w && (!wants || !!document.querySelector('canvas')), [width, drawn] as const)
  await page.evaluate(() => document.fonts.ready.then(() => undefined))
  return page
}

/** 화면이 열릴 때마다 먼저 돈다 */
function prepare(now: string): void {
  // 작은 창처럼 이름을 바꿔 다시 여는 창은 이미 준비했다
  const mark = globalThis as { __guideReady?: true }
  if (mark.__guideReady) return
  mark.__guideReady = true
  const Real = Date
  const from = Real.now()
  const start = new Real(now).getTime()
  const at = (): number => start + Math.floor((Real.now() - from) / 50)
  class Fixed extends Real {
    constructor(...a: unknown[]) {
      if (a.length) super(...(a as [number]))
      else super(at())
    }
    static override now(): number { return at() }
  }
  globalThis.Date = Fixed as DateConstructor
  Object.defineProperty(navigator, 'platform', { get: () => 'Win32' })
  // 영상의 장면을 그림으로 옮겨 담으려면 주소를 넣기 전에 정해 두어야 한다(tape.ts)
  const make = document.createElement.bind(document)
  document.createElement = ((tag: string, o?: ElementCreationOptions) => {
    const made = make(tag, o)
    if (made instanceof HTMLVideoElement) made.crossOrigin = 'anonymous'
    return made
  }) as typeof document.createElement
  // 깜박이는 커서는 찍는 때마다 다르다
  const still = (): void => {
    const style = document.createElement('style')
    style.textContent = '* { caret-animation: manual !important }'
    document.head.append(style)
  }
  if (document.head) still()
  else document.addEventListener('DOMContentLoaded', still)
  // 녹화를 되살릴 때는 초점이 없다. 어디에 초점이 있는지 표시를 붙여 두면 함께 녹화된다(wash.ts)
  const focus = (): void => {
    const now = document.activeElement === document.body ? null : document.activeElement
    for (const x of document.querySelectorAll('[data-guide-focus]')) if (x !== now) x.removeAttribute('data-guide-focus')
    const how = now?.matches(':focus-visible') ? 'visible' : 'plain'
    if (now && now.getAttribute('data-guide-focus') !== how) now.setAttribute('data-guide-focus', how)
  }
  // 앱이 띄운 창은 열린 뒤에 여기로 오므로, 이미 초점이 와 있을 수 있다
  focus()
  document.addEventListener('focusin', focus, true)
  document.addEventListener('focusout', () => setTimeout(focus), true)
}
