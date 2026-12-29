/**
 * 미리 보기에만 쓰는 540p 파일을 만든다. 장마다의 시각을 원본 그대로 적어, 자른 자리가 원본과 한 장도 어긋나지 않는다.
 * 소리는 넣지 않는다. 미리 볼 때도 소리는 원본에서 듣는다
 */
import type { Bytes } from '../../common/media/port'
import { makeMovie } from '../../common/media/writer'
import type { Shot } from '../../common/media/reader'
import { type Pad, type Pen, penOf, pour } from './draw/pad'
import type { Library } from './library'
import type { Lit } from './protocol'
import { Shrinker } from './shrink'
import { tr } from '../../../../../../shared/i18n'

/** 짧은 쪽의 점 수 */
export const LIGHT_LINES = 540
/** 화면의 글자가 읽히는 데서 정했다. 1분에 19MB */
const BITS = 2_500_000
/** 자리를 옮기면 가까운 데서부터 풀게 촘촘히 둔다 (초) */
const KEY = 0.5
/** 진행을 알리는 간격 */
const EACH = 15

export interface LightTools {
  write(at: number, bytes: Bytes): Promise<void>
  /** 지금까지 만든 길이(초) */
  progress(done: number, all: number): void
  /** 쉬라고 하면 이어 가라고 할 때까지 기다린다 */
  rest(): Promise<void> | null
  signal: AbortSignal
}
export function lightSize(w: number, h: number): { w: number; h: number } {
  const k = Math.min(1, LIGHT_LINES / Math.min(w, h))
  const even = (n: number): number => Math.max(2, Math.round((n * k) / 2) * 2)
  return { w: even(w), h: even(h) }
}
export async function lighten(lib: Library, source: string, soft: boolean, tools: LightTools): Promise<Lit> {
  const file = await lib.file(source)
  const { w, h } = lightSize(file.width, file.height)
  const shrinker = new Shrinker(w, h)
  let [pen, pad]: [Pen | undefined, Pad | undefined] = [undefined, undefined]
  /** 돌려 찍었거나 드문 색 모양이면 캔버스로 줄인다 */
  const drawn = async (image: VideoFrame | OffscreenCanvas): Promise<OffscreenCanvas> => {
    if (!pen) {
      pen = penOf(new OffscreenCanvas(w, h), { alpha: false, willReadFrequently: true })
      pen.imageSmoothingQuality = 'medium'
    }
    if (image instanceof VideoFrame) pad = await pour(image, pad)
    pen.drawImage(image instanceof VideoFrame ? pad!.canvas : image, 0, 0, w, h)
    return pen.canvas
  }
  const small = async (s: Shot): Promise<VideoFrame | OffscreenCanvas> => {
    const image = s.frame()
    try {
      return (image instanceof VideoFrame && (await shrinker.shrink(image))) || (await drawn(image))
    } finally {
      if (image instanceof VideoFrame) image.close()
    }
  }
  const movie = await makeMovie({ bits: BITS, key: KEY, sound: false, soft, write: tools.write })
  let [n, last] = [0, 0]
  try {
    for await (const s of file.shots(0)) {
      try {
        tools.signal.throwIfAborted()
        await tools.rest()
        // 0초보다 앞에서 시작하는 영상이 있다. 보이는 것은 0초부터다
        const from = Math.max(0, s.time)
        last = Math.max(from, s.time + s.long)
        await movie.shot(await small(s), from, last - from)
        if (n++ % EACH === 0) tools.progress(last, file.duration)
      } finally {
        s.close()
      }
    }
    if (!n) throw new Error(tr('원본에서 장면을 읽지 못했습니다.'))
    return { bytes: await movie.finish(), last }
  } catch (e) {
    await movie.cancel().catch(() => {})
    throw e
  }
}
