/**
 * 그림을 읽는 숨은 창. preload가 없고, 이 창의 세션에만 등록한 주소로 화면과 모델과 그림 하나를 받는다.
 * 그 밖의 요청은 모두 막혀 네트워크, 파일, 앱 데이터에 닿지 않는다. 응답의 두 머리글로 이 창만 교차 출처 격리가 된다.
 */
import { readFile } from 'node:fs/promises'
import { constants, setPriority } from 'node:os'
import { extname, join } from 'node:path'
import { BrowserWindow, type Session, session } from 'electron'
import { type OcrBegin, OCR_SCHEME, type OcrStep } from '../../../shared/ocr'
import { guardSession } from '../../net-guard/session'
import type { OcrPage } from './ocr'

const ROOT = `${OCR_SCHEME}://app/`
const TYPES: Readonly<Record<string, string>> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.wasm': 'application/wasm', '.onnx': 'application/octet-stream', '.txt': 'text/plain; charset=utf-8'
}
const HEADERS = { 'cross-origin-opener-policy': 'same-origin', 'cross-origin-embedder-policy': 'require-corp', 'x-content-type-options': 'nosniff' }
/** 창을 띄우고 모델을 읽는 시간의 한도 */
const LOAD_LIMIT = 30_000

let made: Session | null = null
/** 지금 읽는 그림. 파일의 자리이거나 PNG 자체다. 창은 '/picture'로만 받는다 */
let picture: string | Uint8Array | null = null

function ocrSession(dir: string): Session {
  if (made) return made
  const s = session.fromPartition('snotion-ocr', { cache: false })
  guardSession(s, (url) => url.startsWith(ROOT))
  s.setPermissionRequestHandler((_w, _p, done) => done(false))
  s.on('will-download', (e) => e.preventDefault())
  s.protocol.handle(OCR_SCHEME, async (req) => {
    const url = new URL(req.url)
    const asset = /^\/assets\/([\w.-]+)$/.exec(url.pathname)?.[1]
    const file = url.host !== 'app' ? null : url.pathname === '/picture' ? picture : url.pathname === '/ocr.html' ? join(dir, 'ocr.html') : asset ? join(dir, 'assets', asset) : null
    const body = typeof file === 'string' ? await readFile(file).catch(() => null) : file
    if (!body) return new Response(null, { status: 404, headers: HEADERS })
    return new Response(new Uint8Array(body), { headers: { ...HEADERS, 'content-type': (typeof file === 'string' && TYPES[extname(file)]) || 'application/octet-stream' } })
  })
  return (made = s)
}

function limit<R>(p: Promise<R>): Promise<R> {
  let timer: NodeJS.Timeout
  return Promise.race([p, new Promise<never>((_, reject) => (timer = setTimeout(() => reject(new Error('The reading window did not load')), LOAD_LIMIT)))]).finally(() => clearTimeout(timer))
}

/** dir: 빌드한 화면이 있는 폴더 */
export async function openOcrPage(dir: string): Promise<OcrPage> {
  const win = new BrowserWindow({
    show: false, focusable: false, skipTaskbar: true,
    webPreferences: { session: ocrSession(dir), sandbox: true, contextIsolation: true, nodeIntegration: false, webgl: false, spellcheck: false, backgroundThrottling: false, disableDialogs: true }
  })
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.on('will-navigate', (e) => e.preventDefault())
  // 창의 프로세스가 죽으면 executeJavaScript는 답하지 않을 수 있다
  const gone = new Promise<never>((_, reject) => win.webContents.once('render-process-gone', (_e, d) => reject(new Error(`The reading window stopped: ${d.reason}`))))
  gone.catch(() => {})
  const call = <T>(code: string): Promise<T> => Promise.race([win.webContents.executeJavaScript(code) as Promise<T>, gone])
  const destroy = (): void => {
    if (!win.isDestroyed()) win.destroy()
  }
  try {
    await limit(win.loadURL(`${ROOT}ocr.html`))
    // 다른 프로그램이 먼저 돌게 한다
    try {
      setPriority(win.webContents.getOSProcessId(), constants.priority.PRIORITY_LOW)
    } catch (e) {
      console.warn('[file-search] 읽기 창의 차례를 낮추지 못했습니다', e)
    }
    await limit(call('window.ocr.load()'))
  } catch (e) {
    destroy()
    throw e
  }
  return {
    show: (next) => {
      picture = next
    },
    begin: () => call<OcrBegin>('window.ocr.begin()'),
    step: (ms) => call<OcrStep>(`window.ocr.step(${Math.trunc(ms)})`),
    destroy: () => {
      picture = null
      destroy()
    }
  }
}
