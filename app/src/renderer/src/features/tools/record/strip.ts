/** 영상의 장면을 캔버스에 띠로 그린다. 보이지 않는 영상 하나가 차례로 찾아가므로 보고 있는 영상은 건드리지 않는다 */
import { tr } from '../../../../../shared/i18n'

/** 한 장면을 이보다 오래 기다리지 않는다(ms) */
const PATIENCE = 4000

/** 띠의 폭에 맞는 장면의 수와, 저마다의 시각. 칸의 가운데를 보인다 */
export function shotsOf(width: number, height: number, ratio: number, seconds: number): number[] {
  if (!(width > 0 && height > 0 && ratio > 0 && seconds > 0)) return []
  const n = Math.max(1, Math.round(width / (height * ratio)))
  return Array.from({ length: n }, (_, i) => ((i + 0.5) / n) * seconds)
}
/** 칸을 빈틈없이 채우도록 영상에서 잘라 쓸 자리 */
export function coverOf(from: { width: number; height: number }, to: { width: number; height: number }): [x: number, y: number, w: number, h: number] {
  const scale = Math.max(to.width / from.width, to.height / from.height)
  const [w, h] = [to.width / scale, to.height / scale]
  return [(from.width - w) / 2, (from.height - h) / 2, w, h]
}

const once = (v: HTMLVideoElement, name: string, signal: AbortSignal): Promise<void> => new Promise((done, fail) => {
  const all = AbortSignal.any([signal, AbortSignal.timeout(PATIENCE)])
  v.addEventListener(name, () => done(), { once: true, signal: all })
  v.addEventListener('error', () => fail(new Error(tr('영상을 읽지 못했습니다.'))), { once: true, signal: all })
  all.addEventListener('abort', () => fail(all.reason as Error), { once: true })
})

/** 길이(초)를 돌려준다. 그리지 못한 장면은 비워 둔다. one이면 첫 장면 하나만 그린다 */
export async function drawStrip(canvas: HTMLCanvasElement, url: string, signal: AbortSignal, one = false): Promise<number> {
  const box = canvas.getBoundingClientRect()
  canvas.width = Math.round(box.width * devicePixelRatio)
  canvas.height = Math.round(box.height * devicePixelRatio)
  const c = canvas.getContext('2d')
  const v = document.createElement('video')
  v.muted = true
  v.preload = 'auto'
  try {
    const ready = once(v, 'loadeddata', signal)
    v.src = url
    await ready
    const from = { width: v.videoWidth, height: v.videoHeight }
    const long = Number.isFinite(v.duration) ? v.duration : 0
    const times = one ? [Math.min(0.5, long / 2)] : shotsOf(canvas.width, canvas.height, from.width / from.height, long)
    for (const [i, t] of times.entries()) {
      const found = once(v, 'seeked', signal)
      v.currentTime = t
      await found
      const left = Math.round((i / times.length) * canvas.width)
      const width = Math.round(((i + 1) / times.length) * canvas.width) - left
      c?.drawImage(v, ...coverOf(from, { width, height: canvas.height }), left, 0, width, canvas.height)
    }
    return long
  } finally {
    // 파일을 놓는다. 쥐고 있으면 윈도우에서 옮기거나 지우지 못한다
    v.removeAttribute('src')
    v.load()
  }
}
