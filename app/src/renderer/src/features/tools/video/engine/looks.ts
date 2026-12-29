/** 시간 줄에 보일 작은 그림과 파형 */
import type { Bytes } from '../../common/media/port'
import { type Pad, pour } from './draw/pad'
import type { Library } from './library'

/** 1초에 이만큼의 점으로 줄인다 */
export const WAVE_RATE = 50

/** times(초)마다 한 장씩, 가로로 이어 붙인다. 화면에 넘치는 쪽을 잘라 칸을 채운다 */
export async function filmOf(lib: Library, source: string, times: readonly number[], w: number, h: number): Promise<ImageBitmap> {
  const c = new OffscreenCanvas(w * times.length, h)
  const g = c.getContext('2d', { alpha: false })!
  g.imageSmoothingQuality = 'medium'
  const put = (image: CanvasImageSource, iw: number, ih: number, i: number): void => {
    const k = Math.max(w / iw, h / ih)
    const [sw, sh] = [w / k, h / k]
    g.drawImage(image, (iw - sw) / 2, (ih - sh) / 2, sw, sh, i * w, 0, w, h)
  }
  if (lib.kindOf(source) === 'image') {
    const i = await lib.image(source)
    for (const n of times.keys()) put(i, i.width, i.height, n)
    return c.transferToImageBitmap()
  }
  const file = await lib.view(source)
  let n = 0
  let pad: Pad | undefined
  for await (const s of file.shotsAt(times)) {
    if (s) {
      const f = s.frame()
      if (f instanceof VideoFrame) {
        // 바로 그리면 그래픽 카드가 없는 컴퓨터에서 장마다 8MB가 남고, 작업자를 닫아도 돌아오지 않는다
        pad = await pour(f, pad).finally(() => f.close())
        put(pad.canvas, file.width, file.height, n)
      } else put(f, file.width, file.height, n)
      s.close()
    }
    n++
  }
  return c.transferToImageBitmap()
}
export async function waveOf(lib: Library, source: string): Promise<Bytes> {
  const file = await lib.file(source)
  const peaks = new Uint8Array(Math.max(1, Math.ceil(file.duration * WAVE_RATE)))
  if (!file.sound) return peaks
  for await (const { time, rate, channels } of file.sounds(0, file.duration + 1)) {
    const all = channels[0]!
    for (let i = 0; i < all.length; i++) {
      const at = Math.floor((time + i / rate) * WAVE_RATE)
      const v = Math.min(255, Math.abs(all[i]!) * 255)
      if (at >= 0 && at < peaks.length && v > peaks[at]!) peaks[at] = v
    }
  }
  return peaks
}
