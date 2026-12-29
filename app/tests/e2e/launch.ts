import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { _electron, type ElectronApplication, type Page } from '@playwright/test'
import type { SNotionBridge } from '../../src/shared/api'

declare global {
  interface Window {
    snotion: SNotionBridge
  }
}
const root = resolve(import.meta.dirname, '../..')

/**
 * 화면의 점을 그림의 점과 견주는 시험은 배율을 2배로 정해 둔다. 1배인 모니터에서는 그림이 줄어들어 보여, 칸의 가장자리에 점 여럿이 섞인다
 */
export const SHARP = '--force-device-scale-factor=2'

/** 없는 빌드를 켜면 Electron이 시험마다 오류 창을 띄운다. 켜기 전에 멈춘다 */
function built(out: string): string {
  const main = resolve(root, out, 'main/index.js')
  if (!existsSync(main)) throw new Error(`SNOTION_OUT의 빌드가 없습니다: ${main}. 결과 폴더만 나누려면 --output을 씁니다.`)
  return main
}

/** Electron에 넘기는 인자. 앱을 하나 더 켜 보는 시험도 같은 것을 쓴다. 파일로 켜면 앱의 버전이 Electron의 버전으로 보인다 */
export const launchArgs = (args: readonly string[] = [], out = process.env['SNOTION_OUT']): string[] => [
  // 쓰는 사람의 클립보드 대신 메모리의 것을 쓴다
  '-r', resolve(import.meta.dirname, 'clipboard.cjs'),
  ...(process.env['SNOTION_TEST_SCREEN'] ? ['-r', resolve(import.meta.dirname, 'screen.cjs')] : []),
  out ? built(out) : root,
  ...args
]

/**
 * 붙여 넣기. 키나 webContents.paste()는 진짜 클립보드를 붙이므로, 메모리 클립보드의 글을 담은 paste 사건을 초점이 있는 곳에 보낸다
 */
export async function paste(app: ElectronApplication, page: Page): Promise<void> {
  const held = await app.evaluate(async ({ clipboard }) => {
    const item = (await clipboard.read())[0]
    return Promise.all((item?.types ?? []).filter((t) => t.startsWith('text/')).map(async (t) => [t, await ((await item!.getType(t)) as Blob).text()] as const))
  })
  await page.evaluate((list) => {
    const data = new DataTransfer()
    for (const [type, text] of list) data.setData(type, text)
    document.activeElement!.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }))
  }, held)
}

/**
 * 빌드 결과(SNOTION_OUT, 기본 out/)를 별도 데이터 폴더로 실행한다. 사용자 데이터에는 접근하지 않는다.
 * 움직임은 끈다(SNOTION_STILL). 움직임을 보는 시험(motion.spec.ts)만 켠다.
 */
export async function launchApp(dataDir: string, args: string[] = [], out = process.env['SNOTION_OUT']): Promise<{ app: ElectronApplication; page: Page; errors: string[] }> {
  const app = await _electron.launch({ args: launchArgs(args, out), env: { SNOTION_STILL: '1', ...process.env, SNOTION_DATA_DIR: dataDir, SNOTION_E2E: '1' } as Record<string, string> })
  // 저장과 DB 닫기는 바로 끝나지만, 빈 Electron 앱도 프로세스가 사라지는 데 10초 넘게 걸리는 환경이 있다. 정상 종료를 요청한 뒤 3초만 기다린다
  const quit = app.close.bind(app)
  app.close = async () => {
    const timer = setTimeout(() => app.process().kill('SIGKILL'), 3000)
    await quit().finally(() => clearTimeout(timer))
  }
  // 화면에 뜬 테스트 창 위로 실제 마우스가 지나가면 그 이동이 테스트의 누르기와 끌기 사이에 끼어들어 끌기가 끊긴다. 테스트의 입력은 그대로 들어간다
  await app.evaluate(({ app: a, BrowserWindow }) => {
    for (const w of BrowserWindow.getAllWindows()) w.setIgnoreMouseEvents(true)
    a.on('browser-window-created', (_e, w) => w.setIgnoreMouseEvents(true))
  })
  if (!(await app.evaluate(() => (globalThis as { __testClipboard?: boolean }).__testClipboard))) {
    await app.close()
    throw new Error('시험용 클립보드가 끼워지지 않아 멈춥니다. 진짜 클립보드가 바뀔 수 있습니다.')
  }
  const page = await app.firstWindow()
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  await page.waitForLoadState('domcontentloaded')
  return { app, page, errors }
}
