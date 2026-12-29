import { clipboard, ClipboardItem, nativeImage } from 'electron'
import type { Attachment } from '../../shared/types'
import type { Core } from '../core'
import { stamp } from './data/files'

/** 서식 있는 형식과 글자를 한 번에 쓴다. 붙여 넣는 쪽이 알맞은 것을 고른다. */
export async function writeClipboard({ text, html }: { text?: string; html?: string }): Promise<void> {
  if (html === undefined) return clipboard.writeText(text ?? '')
  await clipboard.write([new ClipboardItem({ 'text/html': html, ...(text !== undefined && { 'text/plain': text }) })])
}

/** 클립보드 이미지를 PNG 첨부로 저장한다. 이미지가 없으면 null */
export async function pasteImage(core: Core, entryId: string): Promise<Attachment | null> {
  core.entries.require(entryId)
  for (const item of await clipboard.read()) {
    const type = item.types.includes('image/png') ? 'image/png' : item.types.find((t) => /^image\/(jpeg|bmp|webp|gif|tiff)$/.test(t))
    if (!type) continue
    const bytes = Buffer.from(await ((await item.getType(type)) as Blob).arrayBuffer())
    const png = type === 'image/png' ? bytes : nativeImage.createFromBuffer(bytes).toPNG()
    if (png.length) return core.attachments.addBytes(entryId, png, `paste_${stamp()}.png`, 'image/png')
  }
  return null
}
