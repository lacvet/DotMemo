/** 화면의 트랙을 읽어 찍힌 때 그대로 넣는다. 소리와 시각을 함께 쓴다 */
import { VideoSample, type VideoSampleSource } from 'mediabunny'
import { Clock, Feed } from '../common/sound'
import { Pacer } from './pacer'

/** 이 창이 잠깐 멈춰도 밀린 장을 잃지 않게 받아 둔다. 장은 화면을 읽는 쪽의 버퍼라 많이 쥐지 않는다 */
const HOLD = 8
/** 넣고 있는 장이 이만큼 밀리면 새 장을 버린다. 멈췄다 깨어나 한꺼번에 받는 수보다 크게 둔다 */
const CROWDED = 12
/** 새 장이 끊겼는지 살피는 간격(ms) */
const LOOK = 16

export class Pump extends Feed {
  private readonly pacer: Pacer
  /** 넣고 있는 장 */
  private busy = 0
  private last: VideoFrame | null = null
  private timer: ReturnType<typeof setInterval> | undefined

  constructor(private video: VideoSampleSource, private period: number, broken: (e: unknown) => void) {
    super(broken)
    this.pacer = new Pacer(this.line, period)
  }
  screen(track: MediaStreamTrack): void {
    const clock = new Clock()
    this.read<VideoFrame>(track, HOLD, (frame) => {
      const at = this.pacer.fresh(clock.read(frame.timestamp / 1000, performance.now()))
      this.last?.close()
      this.last = frame
      if (at !== null) this.put(at)
    })
    if (!this.closed) this.timer = setInterval(() => {
      const at = this.last && this.pacer.again(performance.now())
      if (at !== null) this.put(at)
    }, LOOK)
  }
  private put(at: number): void {
    if (this.busy >= CROWDED) return
    const sample = new VideoSample(this.last!.clone(), { timestamp: at, duration: this.period })
    this.busy++
    this.add(this.video.add(sample).finally(() => { this.busy-- }), sample)
  }
  protected override halt(): void {
    super.halt()
    clearInterval(this.timer)
    this.last?.close()
    this.last = null
  }
}
