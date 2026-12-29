/** 보조 작업자. 받은 조각에 효과를 주거나, 점을 바꾸지 않고 줄여서 돌려준다 */
import '../../../../../../shared/i18n/worker-texts'
import { kernelOf, type Setting } from '../kernels'
import { type Place, Sheet } from '../kernels/sheet'
import { type Ctx, make } from './tiles'

interface Effect {
  id: number
  image: ImageBitmap
  kernel: string
  setting: Setting
  at: Place
}
export type Job = Effect | { id: number; image: ImageBitmap }
export type Done = { id: number; value: ImageBitmap | Blob } | { id: number; error: string }

function affect(g: Ctx, { kernel, setting, at }: Effect): ImageBitmap {
  const s = new Sheet(g, at)
  const out = kernelOf(kernel).run(s, setting).transferToImageBitmap()
  s.free()
  return out
}
async function work(job: Job): Promise<void> {
  const g = make(job.image.width, job.image.height)
  g.drawImage(job.image, 0, 0)
  job.image.close()
  // quality가 1인 WebP는 무손실이다
  const value = 'kernel' in job ? affect(g, job) : await g.canvas.convertToBlob({ type: 'image/webp', quality: 1 })
  self.postMessage({ id: job.id, value } satisfies Done, { transfer: value instanceof ImageBitmap ? [value] : [] })
}
self.onmessage = ({ data }: MessageEvent<Job>) => {
  work(data).catch((e: unknown) => self.postMessage({ id: data.id, error: String(e) } satisfies Done))
}
