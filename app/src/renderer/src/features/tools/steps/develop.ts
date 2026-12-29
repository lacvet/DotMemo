/** 주 프로세스가 읽은 화면을 PNG와 작은 그림으로 만들어 넘긴다. 막대 창이 켜져 있는 동안 한 벌만 돈다 */
import { api } from '../../../lib/api'
import { toCanvas, toBytes } from '../common/picture'
import { blackShare, toPixels } from '../common/raw'

/** 목록(96×60)과 막대(76×48)에 두 배로 보일 만큼 */
const SMALL = 240
/** 이만큼 검으면 캡처를 막은 화면으로 본다. 정말 어두운 화면은 완전한 검정이 이렇게 많지 않다 */
const BLACK = 0.98

async function develop(): Promise<boolean> {
  const got = await api.steps.raw()
  if (!got) return false
  try {
    const pixels = toPixels(got.picture)
    const full = toCanvas(pixels)
    const small = document.createElement('canvas')
    small.width = Math.min(SMALL, full.width)
    small.height = Math.max(1, Math.round((full.height * small.width) / full.width))
    const g = small.getContext('2d')!
    g.imageSmoothingQuality = 'high'
    g.drawImage(full, 0, 0, small.width, small.height)
    await api.steps.put(got.id, await toBytes(full, 'image/png'), await toBytes(small, 'image/webp'), blackShare(pixels) >= BLACK)
    full.width = full.height = 0
  } catch (e) {
    await api.steps.lost(got.id, e instanceof Error ? e.message : String(e))
  }
  return true
}

let running = false
let again = false
/** 할 일이 있다고 알려지면 부른다. 도는 중에 또 부르면 끝난 뒤에 한 번 더 살핀다 */
export async function kick(): Promise<void> {
  if (running) {
    again = true
    return
  }
  running = true
  try {
    do {
      again = false
      while (await develop());
    } while (again)
  } catch (e) {
    console.error('찍은 화면을 그림으로 만들지 못했습니다', e)
  } finally {
    running = false
  }
}
