/** 시험용 화면에 창 고르기와 클립보드를 더한다. SNOTION_E2E=1일 때만 쓴다 */
import { type BrowserWindow, nativeImage, type WebContents } from 'electron'
import { type FakeMonitors, fakeReader, pattern, screenState } from '../common/fake-screen'
import type { CaptureAdapter } from './adapter'

interface Extra {
  copied: Uint8Array[]
  texts: string[]
  windows: { id: string; name: string }[]
  /** 창 캡처와 스크롤 캡처가 대신 읽을 화면. 앱의 창이라 권한이 필요 없다 */
  stand: (() => BrowserWindow | null) | null
}
export type FakeScreen = FakeMonitors & Extra

export function fake(): CaptureAdapter {
  const s = screenState<Extra>({ copied: [], texts: [], stand: null, windows: [{ id: 'window:1:0', name: '주간 보고.xlsx' }, { id: 'window:2:0', name: '사내 게시판' }] })
  return {
    ...fakeReader(s),
    async windows() {
      const p = pattern(160, 100, 1)
      const picture = nativeImage.createFromBitmap(Buffer.from(p.data), { width: p.width, height: p.height }).toDataURL()
      return s.windows.map((w) => ({ ...w, picture, icon: null }))
    },
    async source(id) {
      if (!s.windows.some((w) => w.id === id)) return null
      const wc: WebContents | undefined = s.stand?.()?.webContents
      return wc?.mainFrame ?? null
    },
    async screen() {
      return s.stand?.()?.webContents.mainFrame ?? null
    },
    async copy(png) { s.copied.push(png) },
    copyText(text) { s.texts.push(text) }
  }
}
