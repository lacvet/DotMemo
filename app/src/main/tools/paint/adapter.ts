/** 운영체제에 닿는 것. 시험에서는 가짜로 바꾼다 */
import { type BrowserWindow, clipboard, ClipboardItem, dialog, nativeImage, type OpenDialogOptions } from 'electron'
import type { Bytes } from '../../../shared/tools/paint'
import { tr } from '../../../shared/i18n'

export interface PaintAdapter {
  paste(): Promise<Bytes | null>
  copy(png: Bytes): Promise<void>
  /** 그림 파일의 작은 그림. data: 주소 */
  small(path: string): Promise<string | null>
  /** 열 파일을 고르게 한다. 고르지 않으면 비어 있다 */
  pick(owner: BrowserWindow, extensions: readonly string[]): Promise<string[]>
}
export const real: PaintAdapter = {
  async paste() {
    for (const item of await clipboard.read()) {
      const type = item.types.find((t) => t.startsWith('image/'))
      const got = type && (await item.getType(type))
      if (got instanceof Blob) return new Uint8Array(await got.arrayBuffer())
    }
    return null
  },
  copy: (png) => clipboard.write([new ClipboardItem({ 'image/png': new Blob([png], { type: 'image/png' }) })]),
  async small(path) {
    const image = await nativeImage.createThumbnailFromPath(path, { width: 480, height: 300 }).catch(() => null)
    return image && !image.isEmpty() ? image.toDataURL() : null
  },
  async pick(owner, extensions) {
    // 윈도우의 최근 항목에 이름을 남기지 않는다. 앱이 잠긴 동안에도 거기서는 보인다
    const o: OpenDialogOptions = { title: tr('그림 열기'), properties: ['openFile', 'multiSelections', 'dontAddToRecent'], filters: [{ name: tr('그림'), extensions: [...extensions] }] }
    return (await dialog.showOpenDialog(owner, o)).filePaths
  }
}
