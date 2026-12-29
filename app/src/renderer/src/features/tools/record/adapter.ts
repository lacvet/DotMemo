/**
 * 화면과 소리를 받아 조각 MP4로 바로 디스크에 쓴다. 다 찍기 전에 꺼져도 앞의 조각은 열린다.
 * 캡처를 막은 창은 검게 들어온 그대로 찍는다. 피하려고 하지 않는다.
 */
import { tr, trLater } from '../../../../../shared/i18n'
import { AudioSampleSource, canEncodeAudio, canEncodeVideo, Mp4OutputFormat, Output, VideoSampleSource } from 'mediabunny'
import type { Aimed, RecordPlan } from '../../../../../shared/tools/record'
import { type MediaPort, targetOf } from '../common/media'
import { Mixer } from '../common/sound'
import { type Dot, painter } from './frames'
import { FPS, KEY_EVERY, type Shape, shapeOf } from './geometry'
import { Pump } from './pump'

export interface Ears {
  /** 화면을 더 읽을 수 없다 */
  source(why: string): void
  sound(why: string): void
  broken(why: string): void
}
export interface RecorderHost {
  /** 마이크를 열어도 되는지. 맥은 처음에 운영체제가 묻는다 */
  askMic(): Promise<boolean>
  /** 지금 커서의 자리 */
  cursor(): Dot | null
}
const NO_MIC = trLater('마이크를 쓸 수 없습니다. 시스템 설정에서 DotMemo에 마이크를 허락하거나, 마이크를 끄고 다시 시작하세요.')
const NO_SOUND = trLater('컴퓨터 소리를 받지 못했습니다. 컴퓨터 소리를 끄고 다시 시작하세요.')
const text = (e: unknown): string => (e instanceof Error ? e.message : String(e))

export class Recorder {
  private readonly tracks: MediaStreamTrack[] = []
  private mixer: Mixer | null = null
  private output: Output | null = null
  private pump: Pump | null = null
  private screen!: MediaStreamVideoTrack
  private closed = false
  shape!: Shape
  /** 하드웨어 인코더를 쓴다 */
  hard = true
  /** 쓰고 있는 마이크의 이름 */
  micName: string | null = null

  constructor(private host: RecorderHost, private ears: Ears) {}

  private hold(track: MediaStreamTrack, ended: () => void): void {
    this.tracks.push(track)
    track.addEventListener('ended', () => { if (!this.closed) ended() })
  }
  /** 화면과 소리를 연다. 아직 아무것도 쓰지 않는다. 곧바로 부르지 않으면 화면을 읽을 권한이 사라진다 */
  async open(aimed: Aimed, plan: RecordPlan, sound: boolean): Promise<void> {
    const stream = await navigator.mediaDevices.getDisplayMedia({
      video: { frameRate: { ideal: FPS, max: FPS }, cursor: 'always' } as MediaTrackConstraints,
      audio: sound && { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
    })
    this.screen = stream.getVideoTracks()[0] as MediaStreamVideoTrack
    this.hold(this.screen, () => this.ears.source(tr('찍던 화면이 사라져 여기까지 저장했습니다. 창을 닫았거나 모니터를 뺐을 수 있습니다.')))
    const [system] = stream.getAudioTracks()
    if (sound && !system) throw new Error(tr(NO_SOUND))
    if (system) {
      this.mix.addSound(system)
      this.hold(system, () => this.ears.sound(tr('컴퓨터 소리가 끊겨 그 뒤로는 담기지 않습니다.')))
    }
    if (plan.mic) await this.openMic()
    await this.measure(aimed.box)
  }
  private get mix(): Mixer {
    this.mixer ??= new Mixer()
    return this.mixer
  }
  private async openMic(): Promise<void> {
    if (!(await this.host.askMic())) throw new Error(tr(NO_MIC))
    // 울림 없애기를 켜면 운영체제가 다른 소리까지 줄이는 컴퓨터가 있다
    const mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true } })
      .catch((e: unknown) => { throw new Error(e instanceof DOMException && e.name === 'NotFoundError' ? tr('연결된 마이크가 없습니다.') : tr(NO_MIC)) })
    const [track] = mic.getAudioTracks()
    this.micName = track!.label || tr('마이크')
    this.mix.addMic(track!)
    this.hold(track!, () => this.ears.sound(tr('마이크가 끊겨 그 뒤로는 말소리가 담기지 않습니다.')))
  }
  /** 첫 장을 보고 영상의 크기를 정한다. 설정에 적힌 크기는 배율 때문에 다를 때가 있다 */
  private async measure(box: Aimed['box']): Promise<void> {
    const look = this.screen.clone()
    const reader = new MediaStreamTrackProcessor({ track: look }).readable.getReader()
    const late = new Promise<never>((_, no) => setTimeout(() => no(new Error(tr('화면에서 그림이 오지 않습니다. 창이 최소화되어 있으면 펼친 뒤 다시 하세요.'))), 5000))
    try {
      const { value: frame } = await Promise.race([reader.read(), late])
      if (!frame) throw new Error(tr('화면을 읽지 못했습니다.'))
      const size = { width: frame.displayWidth, height: frame.displayHeight }
      frame.close()
      this.shape = shapeOf(size, box, true)
      this.hard = await canEncodeVideo('avc', { ...this.encoding(), hardwareAcceleration: 'prefer-hardware' })
      if (!this.hard) this.shape = shapeOf(size, box, false)
      if (!this.hard && !(await canEncodeVideo('avc', this.encoding()))) throw new Error(tr('이 컴퓨터에서는 영상을 만들 수 없습니다(H.264 인코더 없음).'))
    } finally {
      void reader.cancel().catch(() => {})
      look.stop()
    }
  }
  private encoding(): { width: number; height: number; bitrate: number } {
    const { width, height, bitrate } = this.shape
    return { width, height, bitrate }
  }

  /** 쓰기 시작한다 */
  async start(port: MediaPort, file: number, plan: RecordPlan, cursorKnown: boolean): Promise<void> {
    const { shape } = this
    const { frame } = shape
    const glow = plan.cursor && cursorKnown
    const plain = !glow && shape.width === frame.width && shape.height === frame.height
    const video = new VideoSampleSource({
      codec: 'avc', bitrate: shape.bitrate, keyFrameInterval: KEY_EVERY, contentHint: 'detail', latencyMode: 'realtime',
      hardwareAcceleration: this.hard ? 'prefer-hardware' : 'no-preference',
      ...(plain ? { sizeChangeBehavior: 'contain' as const } : { transform: { process: painter(shape, glow ? () => this.host.cursor() : null) } })
    })
    const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'fragmented', minimumFragmentDuration: 1 }), target: targetOf(port, file, false) })
    // 장마다 찍힌 때를 그대로 적는다. 빠르기를 적으면 시각을 그 칸에 맞춰 옮긴다
    output.addVideoTrack(video)
    const pump = new Pump(video, 1 / FPS, (e) => this.ears.broken(tr('영상을 쓰지 못해 여기까지 저장했습니다. ({why})', { why: text(e) })))
    let listen = (): void => {}
    const { mixer } = this
    if (mixer) {
      const track = await mixer.start()
      // 윈도우 N판에는 AAC 인코더가 없을 수 있다. 소리를 버리지 않고 Opus로 담는다
      const codec = (await canEncodeAudio('aac', { numberOfChannels: 2, sampleRate: 48_000, bitrate: 128_000 })) ? 'aac' : 'opus'
      const audio = new AudioSampleSource({ codec, bitrate: 128_000 })
      output.addAudioTrack(audio)
      listen = () => pump.sound(track, audio, () => mixer.catchUp())
    }
    this.output = output
    this.pump = pump
    await output.start()
    listen()
    pump.screen(this.screen)
  }
  pause(): void {
    this.pump?.pause()
  }
  resume(): void {
    this.pump?.resume()
  }
  mute(on: boolean): void {
    this.mixer?.mute(on)
  }
  level = (): number => this.mixer?.level() ?? 0
  get hasSound(): boolean {
    return !!this.mixer
  }
  /** 마지막 조각까지 쓴다. 쓰지 못해도 앞의 조각은 디스크에 있다 */
  async stop(): Promise<void> {
    const { output } = this
    this.output = null
    try {
      await this.pump?.stop()
      if (output?.state === 'started') await output.finalize()
    } finally {
      this.close()
    }
  }
  close(): void {
    if (this.closed) return
    this.closed = true
    void this.pump?.stop()
    for (const t of this.tracks) t.stop()
    this.mixer?.close()
  }
}
