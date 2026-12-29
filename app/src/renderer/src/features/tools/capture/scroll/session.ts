/** 스크롤 캡처 한 번. 화면을 읽어 작업자에게 넘기고, 끝내면 이은 그림을 받는다 */
import type { Roll } from '../../../../../../shared/tools/capture'
import { join } from './join'
import type { FromWorker, Look, Progress, ToWorker } from './port'
// 설치본의 화면은 파일로 열려 모듈 작업자를 읽지 못한다. 이렇게 부르면 묶을 때 보통 작업자가 된다
import Hand from './worker?worker'
import { tr } from '../../../../../../shared/i18n'
import { shareTexts } from '../../../../../../shared/i18n/relay'

/** 크로미움에만 있어 타입이 없다. 가장 새로운 장만 두어, 작업자가 느리면 사이의 장은 버린다 */
declare const MediaStreamTrackProcessor: new (o: { track: MediaStreamTrack; maxBufferSize: number }) => { readable: ReadableStream<VideoFrame> }
/** 스크롤을 따라가기에 넉넉하고, 사내 PC에서도 견디는 만큼 */
const FPS = 15
const WAIT = 5000
/** 끝내기를 누른 뒤 마지막 장이 더 있는지 기다리는 시간 */
const LINGER = 80
const wait = (ms: number): Promise<null> => new Promise((r) => setTimeout(() => r(null), ms))

export class Session {
  /** 마지막으로 받은 형편. 처음 한 장을 읽기 전에는 null */
  seen: Progress | null = null
  canceled = false
  /** 미리 보기의 크기. 화면이 정한다 */
  look: Look = { width: 0, height: 0, accent: '', warning: '' }
  onChange: ((seen: Progress, view: ImageBitmap | null) => void) | null = null
  /** 미리 보기가 준비됐다. 먼저 읽으면 처음 한 장이 보이지 않는다 */
  ready!: () => void
  private readonly shown = new Promise<null>((r) => { this.ready = () => r(null) })
  private readonly worker = new Hand()
  private readonly quiet = shareTexts(this.worker)
  private readonly over = Promise.withResolvers<null>()
  private isOver = false
  /** 더 읽지 않는다. 받아 둔 장도 버린다 */
  private isHalted = false
  private answer = Promise.withResolvers<FromWorker>()
  /** 작업자가 뜨지도 못했다. 묻기 전에 알 수도 있다 */
  private broken: Extract<FromWorker, { type: 'failed' }> | null = null

  constructor(private readonly roll: Roll) {
    this.worker.onmessage = ({ data }: MessageEvent<FromWorker>) => this.answer.resolve(data)
    this.worker.onerror = (e) => {
      this.broken = { type: 'failed', message: e.message || tr('이어 붙이지 못했습니다.') }
      this.answer.resolve(this.broken)
    }
    this.post({ type: 'open', roll })
  }
  private post(m: ToWorker, transfer: Transferable[] = []): void {
    this.worker.postMessage(m, transfer)
  }
  private async ask<K extends FromWorker['type']>(m: ToWorker, type: K, transfer: Transferable[] = []): Promise<Extract<FromWorker, { type: K }>> {
    this.answer = Promise.withResolvers()
    this.post(m, transfer)
    const got = this.broken ?? (await this.answer.promise)
    if (got.type === 'failed') throw new Error(got.message)
    if (got.type !== type) throw new Error(tr('이어 붙이지 못했습니다.'))
    return got as Extract<FromWorker, { type: K }>
  }

  /** 끝내거나 버리거나 더 받을 수 없을 때까지 읽는다 */
  async read(): Promise<void> {
    const { width, height } = this.roll
    await Promise.race([this.shown, wait(1000)])
    const stream = await navigator.mediaDevices.getDisplayMedia({
      video: { cursor: 'never', width: { ideal: width, max: width }, height: { ideal: height, max: height }, frameRate: { max: FPS } } as MediaTrackConstraints, audio: false
    })
    const [track] = stream.getVideoTracks()
    // 모니터를 빼거나 창이 닫히면 거기까지로 끝낸다
    track!.addEventListener('ended', () => this.finish())
    const reader = new MediaStreamTrackProcessor({ track: track!, maxBufferSize: 1 }).readable.getReader()
    /** 끝내기를 누른 뒤에 받는 마지막 장인지 */
    let isLast = false
    try {
      const first = wait(WAIT)
      while (!this.isHalted && !this.seen?.stop) {
        const next = reader.read().then(({ value, done }) => {
          if (done) this.finish()
          return value ?? null
        })
        let frame = await Promise.race([next, this.over.promise, ...(this.seen ? [] : [first])])
        if (!frame && this.isOver) frame = await Promise.race([next, wait(LINGER)])
        if (!frame || this.isHalted) {
          frame?.close()
          void next.then((late) => late?.close(), () => {})
          if (this.isOver) break
          throw new Error(tr('화면을 읽지 못했습니다. 다시 찍어 주세요.'))
        }
        await this.show(frame)
        if (isLast) break
        isLast = this.isOver
      }
    } finally {
      track!.stop()
      void reader.cancel().catch(() => {})
    }
  }
  private async show(frame: VideoFrame): Promise<void> {
    const { seen, view } = await this.ask({ type: 'frame', frame, look: this.look }, 'seen', [frame])
    this.seen = seen
    if (this.onChange) this.onChange(seen, view)
    else view?.close()
  }
  finish(): void {
    this.isOver = true
    this.over.resolve(null)
  }
  /** 마지막 장도 기다리지 않고 거기까지로 끝낸다 */
  halt(): void {
    this.isHalted = true
    this.finish()
  }
  cancel(): void {
    this.canceled = true
    this.halt()
  }
  /** 이은 그림 한 장 */
  async make(): Promise<HTMLCanvasElement> {
    const { pieces, seen } = await this.ask({ type: 'end' }, 'done')
    if (!seen) throw new Error(tr('이어 붙이지 못했습니다.'))
    this.seen = seen
    return join(pieces, seen.width, this.roll.scale)
  }
  close(): void {
    this.quiet()
    this.worker.terminate()
  }
}
