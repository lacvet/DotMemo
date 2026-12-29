/// <reference types="electron-vite/node" />
/** 숨은 창에서 PDF·PNG·Mermaid를 만든다. 전용 세션이라 네트워크, 파일, 앱 데이터에 닿지 않는다. */
import { type DrawKind, type Drawn, drawCode } from '../../../shared/draw-code'
import { readFile } from 'node:fs/promises'
import { BrowserWindow, type Session, session } from 'electron'
import { guardSession } from '../../net-guard/session'
import mermaidFile from 'mermaid/dist/mermaid.min.js?asset'
import type { Raster } from './docx'
import type { ExportHost } from './entry-files'
import type { ImageFile } from './markdown'
import { tr } from '../../../shared/i18n'

const SCHEME = 'snotion-export'
/** 이보다 긴 그림은 GPU 한계를 넘는다 (실제 픽셀) */
const MAX_PX = 16000
const PNG_WIDTH = 800
const TIMEOUT = 60_000

const TOOL_PAGE = `<!DOCTYPE html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src ${SCHEME}:; style-src 'unsafe-inline'; img-src data:"></head><body><script src="${SCHEME}://app/mermaid.js"></script></body></html>`
/** 숨은 창 안에서 실행할 함수. 값은 JSON으로만 넘긴다. */
const MERMAID = `async (code, id) => {
  if (!window.ready) { mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', theme: 'default', htmlLabels: false, flowchart: { htmlLabels: false }, fontFamily: "'Malgun Gothic', 'Apple SD Gothic Neo', sans-serif" }); window.ready = true }
  try {
    await mermaid.parse(code)
    const { svg } = await mermaid.render(id, code)
    const el = new DOMParser().parseFromString(svg, 'text/html').querySelector('svg')
    const box = el.viewBox.baseVal
    el.setAttribute('width', box.width); el.setAttribute('height', box.height); el.style.maxWidth = ''
    return { svg: new XMLSerializer().serializeToString(el), width: box.width, height: box.height }
  } catch { return null } finally { document.getElementById(id)?.remove(); document.getElementById('d' + id)?.remove() }
}`
const RASTER = `async (src, vector) => {
  const img = new Image(); img.src = src
  try { await img.decode() } catch { return null }
  const w = img.naturalWidth || 300, h = img.naturalHeight || 150
  const k = Math.min(vector ? 2 : 1, 6000 / Math.max(w, h))
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k))
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
  return { data: c.toDataURL('image/png').split(',')[1], width: w, height: h }
}`

export class ExportWindows implements ExportHost {
  private ses: Session | null = null
  private pages = new Map<string, string>()
  private live = new Set<BrowserWindow>()
  private tool: Promise<BrowserWindow> | null = null
  private idle: NodeJS.Timeout | undefined
  private seq = 0

  private getSession(): Session {
    if (this.ses) return this.ses
    const s = session.fromPartition('snotion-export')
    const own = new RegExp(`^(${SCHEME}:|data:|blob:|devtools:)`)
    guardSession(s, (url) => own.test(url))
    s.setPermissionRequestHandler((_w, _p, done) => done(false))
    s.on('will-download', (e) => e.preventDefault())
    s.protocol.handle(SCHEME, async (req) => {
      const path = new URL(req.url).pathname
      if (path === '/mermaid.js') return new Response(new Uint8Array(await readFile(mermaidFile)), { headers: { 'content-type': 'text/javascript' } })
      const html = this.pages.get(path)
      return html === undefined ? new Response(null, { status: 404 }) : new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8' } })
    })
    return (this.ses = s)
  }

  private async open(html: string, javascript: boolean, width = PNG_WIDTH): Promise<BrowserWindow> {
    const path = `/${++this.seq}`
    this.pages.set(path, html)
    const win = new BrowserWindow({
      show: false, width, height: 1000, useContentSize: true, frame: false, skipTaskbar: true, focusable: false,
      webPreferences: { session: this.getSession(), sandbox: true, contextIsolation: true, nodeIntegration: false, javascript, webgl: false, spellcheck: false, backgroundThrottling: false, disableDialogs: true }
    })
    this.live.add(win)
    win.on('closed', () => this.live.delete(win))
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
    win.webContents.on('will-navigate', (e) => e.preventDefault())
    try {
      await limit(win.loadURL(`${SCHEME}://app${path}`), tr('문서를 여는 데 시간이 너무 오래 걸립니다.'))
      return win
    } catch (e) {
      win.destroy()
      throw e
    } finally {
      this.pages.delete(path)
    }
  }
  private async withDoc<R>(html: string, fn: (w: BrowserWindow) => Promise<R>): Promise<R> {
    const win = await this.open(html, false)
    try {
      return await fn(win)
    } finally {
      if (!win.isDestroyed()) win.destroy()
    }
  }

  pdf(html: string): Promise<Buffer> {
    const cm = (n: number): number => n / 2.54
    return this.withDoc(html, (w) => w.webContents.printToPDF({
      pageSize: 'A4', printBackground: true, margins: { top: cm(2.5), bottom: cm(2.5), left: cm(3), right: cm(3) }, generateTaggedPDF: true, generateDocumentOutline: true,
      displayHeaderFooter: true, headerTemplate: '<span></span>', footerTemplate: '<div style="width:100%;text-align:center;font-size:8px;color:#888"><span class="pageNumber"></span> / <span class="totalPages"></span></div>'
    }))
  }

  png(html: string): Promise<Buffer[]> {
    return this.withDoc(html, async (w) => {
      const dbg = w.webContents.debugger
      dbg.attach('1.3')
      const metrics = (height: number, deviceScaleFactor: number): Promise<unknown> => dbg.sendCommand('Emulation.setDeviceMetricsOverride', { width: PNG_WIDTH, height, deviceScaleFactor, mobile: false })
      await metrics(1000, 1)
      const { cssContentSize } = (await dbg.sendCommand('Page.getLayoutMetrics')) as { cssContentSize: { height: number } }
      const height = Math.ceil(cssContentSize.height)
      const scale = height * 2 <= MAX_PX ? 2 : 1
      const step = MAX_PX / scale
      const out: Buffer[] = []
      for (let y = 0; y < height; y += step) {
        const h = Math.min(step, height - y)
        await metrics(h, scale)
        const shot = (await limit(dbg.sendCommand('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y, width: PNG_WIDTH, height: h, scale: 1 } }), tr('이미지를 만들지 못했습니다.'))) as { data: string }
        out.push(Buffer.from(shot.data, 'base64'))
      }
      return out
    })
  }

  /** Mermaid와 이미지 변환에 쓰는 창. 한동안 쓰지 않으면 닫아 메모리를 돌려준다. */
  private async call<R>(fn: string, ...args: unknown[]): Promise<R> {
    clearTimeout(this.idle)
    this.tool ??= this.open(TOOL_PAGE, true, 1200).catch((e: unknown) => {
      this.tool = null
      throw e
    })
    const win = await this.tool
    try {
      return await limit(win.webContents.executeJavaScript(`(${fn})(${args.map((a) => JSON.stringify(a)).join(',')})`) as Promise<R>, tr('그림을 만드는 데 시간이 너무 오래 걸립니다.'), 20_000)
    } catch (e) {
      this.closeTool()
      throw e
    } finally {
      clearTimeout(this.idle)
      this.idle = setTimeout(() => this.closeTool(), 30_000)
      this.idle.unref()
    }
  }
  private closeTool(): void {
    const t = this.tool
    this.tool = null
    void t?.then((w) => !w.isDestroyed() && w.destroy(), () => {})
  }
  async mermaid(code: string): Promise<ImageFile | null> {
    const r = await this.call<{ svg: string; width: number; height: number } | null>(MERMAID, code, `m${++this.seq}`)
    return r && { mime: 'image/svg+xml', data: Buffer.from(r.svg), width: r.width, height: r.height }
  }
  async draw(kind: DrawKind, code: string): Promise<ImageFile | null> {
    const r = await this.call<Drawn | null>(drawCode.toString(), kind, code, PNG_WIDTH)
    return r && { mime: 'image/svg+xml', data: Buffer.from(r.svg), width: r.width, height: r.height }
  }
  toPng = async (mime: string, data: Buffer): Promise<Raster | null> => {
    const r = await this.call<{ data: string; width: number; height: number } | null>(RASTER, `data:${mime};base64,${data.toString('base64')}`, mime === 'image/svg+xml').catch(() => null)
    return r && { data: Buffer.from(r.data, 'base64'), width: r.width, height: r.height }
  }
  close(): void {
    clearTimeout(this.idle)
    for (const w of this.live) if (!w.isDestroyed()) w.destroy()
  }
}

function limit<R>(p: Promise<R>, message: string, ms = TIMEOUT): Promise<R> {
  let t: NodeJS.Timeout
  return Promise.race([p, new Promise<never>((_, reject) => (t = setTimeout(() => reject(new Error(message)), ms)))]).finally(() => clearTimeout(t))
}
