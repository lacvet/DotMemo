/** 내보내기. 1초에 30장을 고른 간격으로 그려 새 영상으로 만든다. 원본의 장 간격이 고르지 않아도 소리와 어긋나지 않는다 */
import { canMakeSound, makeMovie } from '../../common/media/writer'
import type { Bytes } from '../../common/media/port'
import { FRAME, longOf, type Project } from '../project/model'
import { seconds } from '../project/time'
import type { ArtBox } from './draw/art'
import { drawScene, type Painter } from './draw/painter'
import { Walk } from './frames'
import type { Library } from './library'
import { Mixer, RATE, sampleOf } from './mix'
import type { ExportOrder } from './protocol'
import { sceneAt, takesOf } from './scene'
import { sizeOf } from './size'
import { voicesOf } from './sounds'
import { tr } from '../../../../../../shared/i18n'

const BLOCK = RATE / 2
/** 진행을 알리는 간격 */
const EACH = 5
/** 만드는 장면을 보이는 간격(밀리초)과 폭 */
const GLIMPSE = 700
const GLIMPSE_W = 480

export interface ExportTools {
  lib: Library
  /** 이 크기의 캔버스에 그릴 합성기 */
  painter(w: number, h: number): Painter
  art(p: Project): ArtBox
  write(at: number, bytes: Bytes): Promise<void>
  progress(done: number, all: number): void
  glimpse(image: ImageBitmap): void
  signal: AbortSignal
}
/** soft: 소프트웨어 인코더로 만든다. 만든 파일의 크기를 준다 */
export async function exportMovie(o: ExportOrder, tools: ExportTools, soft: boolean): Promise<number> {
  const { project: p } = o
  const { signal } = tools
  const all = Math.round(longOf(p) / FRAME)
  if (!all) throw new Error(tr('내보낼 영상이 없습니다.'))
  const voices = voicesOf(p)
  const { w, h } = sizeOf(p, o.lines)
  const g = tools.painter(w, h)
  const art = tools.art(p)
  const sound = o.sound && voices.length > 0
  // 말없이 빼지 않는다. 뺄지는 창이 먼저 묻는다
  if (sound && !(await canMakeSound())) throw new Error(tr('이 컴퓨터에서는 영상에 소리를 넣을 수 없습니다.'))
  const movie = await makeMovie({ rate: 30, bits: o.bits, sound, soft, write: tools.write })
  const walk = new Walk(tools.lib)
  const mixer = new Mixer(voices, tools.lib.hear, 0)
  try {
    const drawing = async (): Promise<void> => {
      let seen = 0
      for (let i = 0; i < all; i++) {
        signal.throwIfAborted()
        const scene = sceneAt(p, i * FRAME)
        const got = await walk.load(takesOf(scene))
        try {
          await g.load(got.pictures)
          drawScene(g, art, p, scene, got.find)
        } finally {
          got.close()
        }
        if (performance.now() - seen > GLIMPSE) {
          seen = performance.now()
          tools.glimpse(await createImageBitmap(g.canvas, { resizeWidth: Math.min(GLIMPSE_W, w), resizeQuality: 'low' }))
        }
        await movie.shot(g.canvas, seconds(i * FRAME), seconds(FRAME))
        if (i % EACH === 0) tools.progress(i, all)
      }
    }
    const mixing = async (): Promise<void> => {
      const end = sampleOf(all * FRAME)
      while (sound && mixer.at < end) {
        signal.throwIfAborted()
        const at = mixer.at
        const { left, right } = await mixer.next(Math.min(BLOCK, end - at))
        await movie.sound(at / RATE, left, right)
      }
    }
    // 하나가 실패하면 다른 하나를 기다리지 않는다. 다른 쪽의 실패는 취소가 거둔다
    const jobs = [drawing(), mixing()]
    for (const j of jobs) j.catch(() => {})
    await Promise.all(jobs)
    signal.throwIfAborted()
    const size = await movie.finish()
    tools.progress(all, all)
    return size
  } catch (e) {
    await movie.cancel().catch(() => {})
    throw e
  } finally {
    mixer.stop()
    await walk.close()
    g.close()
  }
}
