/** 운영체제가 준 화면을 그림으로 바꾸고, 캡처를 막은 화면을 알아챈다 */
import type { RawPicture } from '../../../../../shared/tools/raw'
import type { Pixels } from './picture'

/** 운영체제가 주는 차례(파랑, 초록, 빨강)를 화면이 쓰는 차례로 바꾼다. 받은 자료를 그대로 고쳐 쓴다. clear면 비치는 곳을 그대로 둔다 */
export function toPixels(p: RawPicture, clear = false): Pixels {
  const data = new Uint8ClampedArray(p.data.buffer, p.data.byteOffset, p.data.byteLength)
  for (let i = 0; i < data.length; i += 4) {
    const b = data[i]!
    data[i] = data[i + 2]!
    data[i + 2] = b
    // 창의 둥근 모서리처럼 비치는 곳이 저장한 그림에서 검게 보이지 않게 한다
    if (!clear) data[i + 3] = 255
  }
  return { data, width: p.width, height: p.height }
}
/** 완전한 검정인 점의 비율. 캡처를 막은 앱은 이렇게 나온다. 어두운 화면은 완전한 검정이 드물다. 비치는 점은 세지 않는다 */
export function blackShare({ data }: Pick<Pixels, 'data'>): number {
  const all = data.length / 4
  if (!all) return 0
  // 큰 그림은 골라서 센다. 비율을 보는 데는 충분하다
  const gap = Math.max(1, Math.floor(all / 200_000))
  let black = 0
  let seen = 0
  for (let i = 0; i < all; i += gap) {
    if (!data[i * 4 + 3]) continue
    seen++
    if (!data[i * 4] && !data[i * 4 + 1] && !data[i * 4 + 2]) black++
  }
  return seen ? black / seen : 0
}
/** blocked면 멈추고 까닭을 알린다. partly면 붙이기 전에 살펴보라고 한다 */
export function darkness(p: Pick<Pixels, 'data'>): 'blocked' | 'partly' | null {
  const n = blackShare(p)
  return n > 0.999 ? 'blocked' : n > 0.5 ? 'partly' : null
}
