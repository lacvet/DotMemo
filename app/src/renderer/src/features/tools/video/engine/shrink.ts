/**
 * 영상 장을 푼 모양(YUV) 그대로 작게 줄인다. 캔버스를 거치면 색을 두 번 바꾸고 큰 그림을 옮겨 담느라 세 배쯤 느리다.
 * 줄일 때 겹치는 점을 모두 평균 낸다. 몇 점만 골라 읽으면 작은 글자의 획이 빠진다
 */
export interface Plane {
  at: number
  stride: number
  /** 다음 점까지의 거리. 두 색이 번갈아 있으면 2 */
  step: number
  w: number
  h: number
}
/** 절반으로 줄일 때. 1080p의 밝기 면이 여기에 온다 */
function half(src: Uint8Array, { at, stride }: Plane, out: Uint8Array, to: number, w: number, h: number): void {
  for (let y = 0; y < h; y++) {
    let i = at + y * 2 * stride
    for (let x = 0; x < w; x++, i += 2) out[to++] = (src[i]! + src[i + 1]! + src[i + stride]! + src[i + stride + 1]! + 2) >> 2
  }
}
export function shrinkPlane(src: Uint8Array, p: Plane, out: Uint8Array, to: number, w: number, h: number): void {
  if (p.step === 1 && p.w === w * 2 && p.h === h * 2) {
    half(src, p, out, to, w, h)
    return
  }
  const [sums, from, end] = [new Int32Array(p.w), new Int32Array(w), new Int32Array(w)]
  let widest = 1
  for (let x = 0; x < w; x++) {
    from[x] = Math.min(p.w - 1, Math.floor((x * p.w) / w))
    end[x] = Math.max(from[x]! + 1, Math.min(p.w, Math.ceil(((x + 1) * p.w) / w)))
    widest = Math.max(widest, end[x]! - from[x]!)
  }
  /** 나누는 대신 곱할 수 */
  const by = new Int32Array(widest + 1)
  let tall = 0
  for (let y = 0; y < h; y++, to += w) {
    const a = Math.min(p.h - 1, Math.floor((y * p.h) / h))
    const b = Math.max(a + 1, Math.min(p.h, Math.ceil(((y + 1) * p.h) / h)))
    if (b - a !== tall) {
      tall = b - a
      for (let n = 1; n <= widest; n++) by[n] = Math.round(65_536 / (n * tall))
    }
    sums.fill(0)
    for (let j = a; j < b; j++) for (let x = 0, i = p.at + j * p.stride; x < p.w; x++, i += p.step) sums[x]! += src[i]!
    for (let x = 0; x < w; x++) {
      let sum = 0
      for (let i = from[x]!; i < end[x]!; i++) sum += sums[i]!
      out[to + x] = Math.min(255, (sum * by[end[x]! - from[x]!]! + 32_768) / 65_536)
    }
  }
}
/** 버퍼를 돌려 쓴다. 장마다 새로 만들면 치울 것이 쌓인다 */
export class Shrinker {
  private src = new Uint8Array(0)
  private readonly out: Uint8Array<ArrayBuffer>

  /** w와 h는 짝수 */
  constructor(private w: number, private h: number) {
    this.out = new Uint8Array(w * h * 1.5)
  }
  /** 다룰 수 없는 모양이면 null. 그때는 캔버스로 줄인다 */
  async shrink(f: VideoFrame): Promise<VideoFrame | null> {
    if ((f.format !== 'I420' && f.format !== 'NV12') || !f.visibleRect) return null
    const { width, height } = f.visibleRect
    const size = f.allocationSize()
    if (this.src.length < size) this.src = new Uint8Array(size)
    const spots = await f.copyTo(this.src)
    const plane = (n: number, w: number, h: number, step = 1, skip = 0): Plane => ({ at: spots[n]!.offset + skip, stride: spots[n]!.stride, step, w, h })
    const [cw, ch, w, h] = [Math.ceil(width / 2), Math.ceil(height / 2), this.w / 2, this.h / 2]
    const all = this.w * this.h
    shrinkPlane(this.src, plane(0, width, height), this.out, 0, this.w, this.h)
    const [u, v] = f.format === 'I420' ? [plane(1, cw, ch), plane(2, cw, ch)] : [plane(1, cw, ch, 2), plane(1, cw, ch, 2, 1)]
    shrinkPlane(this.src, u, this.out, all, w, h)
    shrinkPlane(this.src, v, this.out, all + w * h, w, h)
    return new VideoFrame(this.out, {
      format: 'I420', codedWidth: this.w, codedHeight: this.h, timestamp: f.timestamp, colorSpace: f.colorSpace
    })
  }
}
