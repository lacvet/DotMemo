/** 마이크를 받아 조각 M4A로 바로 디스크에 쓴다. 다 녹음하기 전에 꺼져도 앞의 조각은 열린다 */
import { tr, trLater } from '../../../../../shared/i18n'
import { AudioSampleSource, Mp4OutputFormat, Output } from 'mediabunny'
import type { Mic } from '../../../../../shared/tools/voice'
import { type MediaPort, targetOf } from '../common/media'
import { Feed, Mixer } from '../common/sound'

/** RFC 7587이 전대역 말소리에 권하는 28~40kbps 안. 1시간이 15MB쯤이다 */
const BITS = 32_000
const text = (e: unknown): string => (e instanceof Error ? e.message : String(e))
const DENIED = trLater('마이크를 쓸 수 없습니다. 시스템 설정에서 DotMemo에 마이크를 허락한 뒤 다시 하세요.')
const NONE = trLater('연결된 마이크가 없습니다. 마이크를 꽂은 뒤 다시 하세요.')

export interface TapeHost {
  /** 마이크를 열어도 되는지. 물은 뒤 잠시만 열 수 있다 */
  askMic(): Promise<boolean>
  /** 쓰던 마이크가 빠졌다 */
  lost(name: string): void
  broken(why: string): void
}
/** 크로미움이 기본 장치 앞에 붙이는 말을 뗀다 */
const plain = (label: string): string => label.replace(/^(?:Default|기본값|기본|Communications|통신) - /, '').trim()

export class Tape {
  mics: Mic[] = []
  mic: Mic | null = null
  private track: MediaStreamTrack | null = null
  private mixer: Mixer | null = null
  private feed: Feed | null = null
  private output: Output | null = null
  private closed = false

  constructor(private host: TapeHost) {}

  /** want: 지난번에 고른 마이크의 이름. 없으면 운영체제가 정한 것 */
  async open(want: string): Promise<void> {
    await this.take(null)
    const again = want && this.mic?.name !== want ? this.mics.find((m) => m.name === want) : undefined
    if (again) await this.take(again.id).catch(() => {})
  }
  /** 다른 마이크로 바꾼다. 쓰던 파일은 이어진다 */
  async take(id: string | null): Promise<void> {
    if (!(await this.host.askMic())) throw new Error(tr(DENIED))
    // 울림 없애기를 켜면 운영체제가 다른 소리까지 줄이는 컴퓨터가 있다
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { ...(id && { deviceId: { exact: id } }), echoCancellation: false, noiseSuppression: true, autoGainControl: true }
    }).catch((e: unknown) => { throw new Error(e instanceof DOMException && ['NotFoundError', 'OverconstrainedError'].includes(e.name) ? tr(NONE) : tr(DENIED)) })
    const track = stream.getAudioTracks()[0]!
    // 이름은 마이크를 연 뒤에만 읽을 수 있다
    const all = await navigator.mediaDevices.enumerateDevices().catch(() => [])
    if (this.closed) return track.stop()
    this.mics = all.filter((d) => d.kind === 'audioinput' && !['default', 'communications', ''].includes(d.deviceId)).map((d) => ({ id: d.deviceId, name: plain(d.label) || tr('마이크') }))
    const used = track.getSettings().deviceId
    const name = plain(track.label)
    this.mic = this.mics.find((m) => m.id === used) ?? this.mics.find((m) => m.name === name) ?? { id: used ?? '', name: name || tr('마이크') }
    // 목록에 없는 이름으로 열렸어도 무엇으로 녹음하는지는 보인다
    if (!this.mics.includes(this.mic)) this.mics.unshift(this.mic)
    this.mixer ??= new Mixer(true)
    if (this.track) this.mixer.swapMic(track)
    else this.mixer.addMic(track)
    this.track?.stop()
    this.track = track
    const { mic } = this
    track.addEventListener('ended', () => { if (!this.closed && this.track === track) this.host.lost(mic.name) })
  }
  /** 0에서 1 */
  level = (): number => this.mixer?.level() ?? 0
  /** 담은 길이(ms) */
  elapsed = (): number => (this.feed?.elapsed() ?? 0) * 1000

  async start(port: MediaPort, file: number): Promise<void> {
    const { mixer } = this
    if (!mixer) throw new Error(tr(NONE))
    const track = await mixer.start()
    const audio = new AudioSampleSource({ codec: 'opus', bitrate: BITS })
    const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'fragmented', minimumFragmentDuration: 1 }), target: targetOf(port, file, false) })
    output.addAudioTrack(audio)
    this.output = output
    await output.start()
    this.feed = new Feed((e) => this.host.broken(tr('소리를 쓰지 못해 여기까지 저장했습니다. ({why})', { why: text(e) })))
    this.feed.sound(track, audio, () => mixer.catchUp())
  }
  pause(): void {
    this.feed?.pause()
  }
  resume(): void {
    this.feed?.resume()
  }
  /** 마지막 조각까지 쓴다. 쓰지 못해도 앞의 조각은 디스크에 있다 */
  async stop(): Promise<void> {
    const { output } = this
    this.output = null
    try {
      await this.feed?.stop()
      if (output?.state === 'started') await output.finalize()
    } finally {
      this.close()
    }
  }
  close(): void {
    if (this.closed) return
    this.closed = true
    void this.feed?.stop()
    this.track?.stop()
    this.mixer?.close()
  }
}
