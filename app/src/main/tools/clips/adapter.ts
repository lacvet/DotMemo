/**
 * 진짜 클립보드 읽기와 운영체제의 암호. 시험(SNOTION_E2E)에서는 부를 수 없다. 읽기와 알림만은 SNOTION_REAL_CLIPS=1로 연다.
 * 읽기는 형식 목록부터 받고, 그때 받은 것에서 부른 것만 읽는다
 */
import { ClipboardItem, clipboard, nativeImage, safeStorage } from 'electron'
import { type ClipOut, type ClipSource, CLIP_LIMITS, type Picture } from '../../../shared/tools/clips'
import { isE2E } from '../../platform/os'
import type { KeyGuard } from './vault'

/** 시험 모드에서 읽기와 알림만 진짜 클립보드로 확인한다. 복사해 둔 것이 있으면 읽히므로 사람이 비었을 때에만 켠다 */
export const realReads = (): boolean => isE2E && process.env['SNOTION_REAL_CLIPS'] === '1'
const refuse = (reading = false): void => {
  if (isE2E && !(reading && realReads())) throw new Error('The real clipboard and key store are not used in tests')
}

/** PNG의 머리에 적힌 크기. 풀지 않고 안다 */
export function pngSize(png: Uint8Array): { width: number; height: number } | null {
  if (png.length < 24 || png[0] !== 0x89 || png[1] !== 0x50 || png[2] !== 0x4e || png[3] !== 0x47) return null
  const view = new DataView(png.buffer, png.byteOffset, png.byteLength)
  return { width: view.getUint32(16), height: view.getUint32(20) }
}

function picture(png: Uint8Array): Picture | undefined {
  const size = pngSize(png)
  if (!size) return undefined
  // 한도를 넘는 것은 풀지 않는다. 크기만 알리면 sort가 넘긴다
  if (png.length > CLIP_LIMITS.image || size.width * size.height > CLIP_LIMITS.pixels) return { png, thumb: new Uint8Array(), ...size }
  const thumb = nativeImage.createFromBuffer(Buffer.from(png)).resize({ height: Math.min(84, size.height), quality: 'good' }).toPNG()
  return { png, thumb: new Uint8Array(thumb), ...size }
}

/** 알림 하나에 하나씩 만든다. formats를 먼저 부른다 */
export function systemClipboard(): ClipSource {
  refuse(true)
  let items: Electron.ClipboardItem[] = []
  const blob = async (type: string): Promise<Blob> => {
    const item = items.find((i) => i.types.includes(type))
    if (!item) throw new Error('Not on the clipboard')
    return (await item.getType(type)) as Blob
  }
  const bytes = async (type: string): Promise<Uint8Array> => new Uint8Array(await (await blob(type)).arrayBuffer())
  return {
    async formats() {
      items = await clipboard.read()
      return items.flatMap((i) => i.types)
    },
    uris: async () => (await blob('text/uri-list')).text(),
    flag: bytes,
    text: async () => (await blob('text/plain')).text(),
    html: async () => (await blob('text/html')).text(),
    image: async () => picture(await bytes('image/png'))
  }
}

/** 글이 있는지만 묻는다. 맥의 알림을 다시 듣게 하려는 것이다(watch.ts) */
export function systemPeek(): Promise<boolean> {
  refuse(true)
  return clipboard.has('text/plain')
}

/** 다시 넣기. 한 번에 모두 적는다 */
export async function systemWrite(out: ClipOut): Promise<void> {
  refuse()
  const data: Record<string, string | Blob> = {}
  if (out.text !== undefined) data['text/plain'] = out.text
  if (out.html !== undefined) data['text/html'] = out.html
  if (out.png) data['image/png'] = new Blob([new Uint8Array(out.png)], { type: 'image/png' })
  await clipboard.write([new ClipboardItem(data)])
}

export function systemGuard(): KeyGuard {
  return {
    async available() {
      refuse()
      return safeStorage.isAsyncEncryptionAvailable()
    },
    async wrap(plain) {
      refuse()
      return safeStorage.encryptStringAsync(plain)
    },
    async unwrap(data) {
      refuse()
      const r = await safeStorage.decryptStringAsync(data)
      return { value: r.result, rewrap: r.shouldReEncrypt }
    }
  }
}
