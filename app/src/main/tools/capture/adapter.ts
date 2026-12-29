/** 화면과 창을 읽는 운영체제 쪽. 캡처 방지로 가려진 것은 가려진 채로 받으며, 피하려고 하지 않는다 */
import { clipboard, ClipboardItem, desktopCapturer, type Streams } from 'electron'
import type { WindowItem } from '../../../shared/tools/capture'
import { type Monitor, reader, type ScreenReader } from '../common/screens'

export type { CursorAt, Monitor } from '../common/screens'

export interface CaptureAdapter extends ScreenReader {
  /** 고를 수 있는 창. skip은 목록에서 뺄 이 앱의 도구 창 */
  windows(skip: readonly string[]): Promise<WindowItem[]>
  /** 도구 창이 getDisplayMedia로 읽을 창 */
  source(id: string): Promise<Streams['video'] | null>
  /** 도구 창이 getDisplayMedia로 읽을 모니터 */
  screen(m: Monitor): Promise<Streams['video'] | null>
  copy(png: Uint8Array<ArrayBuffer>): Promise<void>
  copyText(text: string): void
}

const THUMB = { width: 320, height: 200 }

export const real: CaptureAdapter = {
  ...reader,
  async windows(skip) {
    const list = await desktopCapturer.getSources({ types: ['window'], thumbnailSize: THUMB, fetchWindowIcons: true })
    return list
      // 이름이 없는 창은 메뉴 막대나 배경처럼 고를 일이 없는 것이다
      .filter((s) => s.name.trim() && !skip.includes(s.id) && !s.thumbnail.isEmpty())
      .map((s) => ({ id: s.id, name: s.name, picture: s.thumbnail.toDataURL(), icon: s.appIcon && !s.appIcon.isEmpty() ? s.appIcon.toDataURL() : null }))
  },
  async source(id) {
    const list = await desktopCapturer.getSources({ types: ['window'], thumbnailSize: { width: 0, height: 0 } })
    const s = list.find((x) => x.id === id)
    return s ? { id: s.id, name: s.name } : null
  },
  async screen(m) {
    const list = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 0, height: 0 } })
    const s = list.find((x) => x.display_id === m.id) ?? (list.length === 1 ? list[0] : undefined)
    return s ? { id: s.id, name: s.name } : null
  },
  copy: (png) => clipboard.write([new ClipboardItem({ 'image/png': new Blob([png], { type: 'image/png' }) })]),
  copyText: (text) => clipboard.writeText(text)
}
