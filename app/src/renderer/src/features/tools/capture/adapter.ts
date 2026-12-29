/** 고른 창을 한 장 읽는다. 어느 창을 읽을지는 주 프로세스가 정해 두었고, 이 창에서만 한 번 된다 */
import type { Pixels } from '../common/picture'
import { tr } from '../../../../../shared/i18n'

const WAIT = 5000
/** 크기를 적지 않으면 Chromium이 2880×1800 안으로 줄여 보낸다 */
const FULL = { max: 16_384 }
export async function grabWindow(cursor: boolean): Promise<Pixels> {
  const stream = await navigator.mediaDevices.getDisplayMedia({
    video: { cursor: cursor ? 'always' : 'never', width: FULL, height: FULL } as MediaTrackConstraints, audio: false
  })
  try {
    const video = document.createElement('video')
    video.muted = true
    video.srcObject = stream
    const first = new Promise((r) => video.requestVideoFrameCallback(r))
    const late = new Promise<never>((_, no) => setTimeout(() => no(new Error(tr('창을 읽지 못했습니다. 최소화했는지 확인하세요.'))), WAIT))
    await Promise.race([video.play().then(() => first), late])
    const { videoWidth: width, videoHeight: height } = video
    const c = new OffscreenCanvas(width, height).getContext('2d', { willReadFrequently: true })!
    c.drawImage(video, 0, 0)
    return { data: c.getImageData(0, 0, width, height).data as Uint8ClampedArray<ArrayBuffer>, width, height }
  } finally {
    for (const t of stream.getTracks()) t.stop()
  }
}
