/** 파일의 바이트와 그림 사이를 오간다. 새로 만든 파일에는 촬영 정보나 미리 보기 같은 덧붙은 자료가 없다 */
import { tr } from '../../../../../shared/i18n'
export interface Pixels {
  /** 점마다 빨강, 초록, 파랑, 불투명도 */
  data: Uint8ClampedArray<ArrayBuffer>
  width: number
  height: number
}

/** 한 번에 다룰 수 있는 점의 수. 4K 화면 여섯 장쯤. 길게 이어 붙인 그림(1200 × 30000)도 들어간다 */
const MAX = 50_000_000

export async function readBitmap(bytes: Uint8Array<ArrayBuffer>): Promise<ImageBitmap> {
  const image = await createImageBitmap(new Blob([bytes])).catch(() => {
    throw new Error(tr('그림을 읽지 못했습니다. 파일이 깨졌거나 이 앱이 모르는 형식입니다.'))
  })
  if (image.width * image.height > MAX) {
    image.close()
    throw new Error(tr('그림이 너무 커서 주석을 달 수 없습니다.'))
  }
  return image
}
export async function pictureCanvas(bytes: Uint8Array<ArrayBuffer>): Promise<HTMLCanvasElement> {
  const image = await readBitmap(bytes)
  const c = document.createElement('canvas')
  c.width = image.width
  c.height = image.height
  c.getContext('2d')!.drawImage(image, 0, 0)
  image.close()
  return c
}
export function toCanvas(p: Pixels): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = p.width
  c.height = p.height
  c.getContext('2d')!.putImageData(new ImageData(p.data, p.width, p.height), 0, 0)
  return c
}
export type Format = 'image/png' | 'image/jpeg' | 'image/webp'
export async function toBytes(canvas: HTMLCanvasElement, format: Format): Promise<Uint8Array<ArrayBuffer>> {
  // canvas.toBlob은 화면이 한가할 때만 조금씩 만들어, 긴 그림이면 몇 초씩 걸린다
  const copy = new OffscreenCanvas(canvas.width, canvas.height)
  copy.getContext('2d')!.drawImage(canvas, 0, 0)
  const blob = await copy.convertToBlob({ type: format, quality: 0.92 })
  // 만들지 못하는 형식이면 브라우저가 말없이 PNG를 준다
  if (blob.type !== format) throw new Error(tr('그림을 만들지 못했습니다.'))
  return new Uint8Array(await blob.arrayBuffer())
}
/** 주석을 달고 같은 형식으로 다시 저장할 수 있는 파일 */
export function formatOf(name: string): Format | null {
  const ext = /\.(png|jpe?g|webp)$/i.exec(name)?.[1]?.toLowerCase()
  return ext === 'png' || ext === 'webp' ? `image/${ext}` : ext ? 'image/jpeg' : null
}
