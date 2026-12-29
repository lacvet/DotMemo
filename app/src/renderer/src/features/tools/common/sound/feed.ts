/** 트랙을 읽어 찍힌 때 그대로 넣는다. 시각은 timeline.ts가 정한다 */
import { AudioSample, type AudioSampleSource } from 'mediabunny'
import { Clock, Joiner, Timeline } from './timeline'

declare const MediaStreamTrackProcessor: new <T>(o: { track: MediaStreamTrack; maxBufferSize: number }) => { readable: ReadableStream<T> }

/** 이 창이 잠깐 멈춰도 밀린 소리를 잃지 않게 받아 둔다. 10ms 조각이라 2초까지 쥔다 */
const HOLD = 200

export class Feed {
  protected readonly line = new Timeline()
  private readonly joiner = new Joiner()
  private readonly readers: ReadableStreamDefaultReader<unknown>[] = []
  private readonly adding = new Set<Promise<void>>()
  protected closed = false

  constructor(private broken: (e: unknown) => void) {}

  /** late: 소리가 밀려 자리를 바로잡은 때 */
  sound(track: MediaStreamTrack, to: AudioSampleSource, late: () => void): void {
    const clock = new Clock()
    this.read<AudioData>(track, HOLD, (data) => {
      const t = this.line.at(clock.read(data.timestamp / 1000, performance.now()))
      const before = this.joiner.mended
      const at = t === null || t < 0 ? null : this.joiner.next(t, data.numberOfFrames / data.sampleRate)
      if (this.joiner.mended > before) late()
      const sample = new AudioSample(data)
      if (at === null) return sample.close()
      sample.setTimestamp(at)
      this.add(to.add(sample), sample)
    })
  }
  protected add(done: Promise<void>, sample: { close(): void }): void {
    const one: Promise<void> = done.catch((e: unknown) => this.fail(e)).finally(() => {
      sample.close()
      this.adding.delete(one)
    })
    this.adding.add(one)
  }
  private fail(e: unknown): void {
    if (this.closed) return
    this.halt()
    this.broken(e)
  }
  protected read<T>(track: MediaStreamTrack, maxBufferSize: number, take: (x: T) => void): void {
    const reader = new MediaStreamTrackProcessor<T>({ track, maxBufferSize }).readable.getReader()
    this.readers.push(reader)
    void (async () => {
      for (;;) {
        const { value, done } = await reader.read()
        if (done) return
        if (this.closed) (value as { close(): void }).close()
        else take(value)
      }
    })().catch((e: unknown) => this.fail(e))
  }
  /** 지금까지 담은 길이(초) */
  elapsed = (): number => this.line.elapsed(performance.now())
  pause(): void {
    this.line.pause(performance.now())
  }
  resume(): void {
    this.line.resume(performance.now())
  }
  protected halt(): void {
    this.closed = true
    for (const r of this.readers) void r.cancel().catch(() => {})
  }
  /** 더 받지 않고, 넣던 것이 다 들어가기를 기다린다 */
  async stop(): Promise<void> {
    this.halt()
    await Promise.all(this.adding)
  }
}
