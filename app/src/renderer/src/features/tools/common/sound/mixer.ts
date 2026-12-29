/**
 * 마이크와 컴퓨터 소리를 섞어 트랙 하나로 만든다. 하나가 끊겨도 섞은 트랙은 이어진다.
 * 트랙을 그대로 넣으면 소리가 끊긴 때 영상까지 잘린다. 이 창에서는 아무 소리도 내보내지 않는다.
 */
const RATE = 48_000

export class Mixer {
  private readonly ac = new AudioContext({ sampleRate: RATE, sinkId: { type: 'none' } } as AudioContextOptions)
  private readonly out = this.ac.createMediaStreamDestination()
  private readonly meter = this.ac.createAnalyser()
  private readonly wave: Float32Array<ArrayBuffer>
  private mic: GainNode | null = null
  private readonly plugs: { track: MediaStreamTrack; gain: GainNode; node: AudioNode }[] = []

  /** mono: 말소리만 담을 때. 왼쪽과 오른쪽을 하나로 합쳐 크기가 반이 된다 */
  constructor(mono = false) {
    if (mono) {
      this.out.channelCount = 1
      this.out.channelCountMode = 'explicit'
    }
    // 85ms 분량. 막대가 80ms마다 보므로 짧은 소리도 빠지지 않는다
    this.meter.fftSize = 4096
    this.wave = new Float32Array(this.meter.fftSize)
    this.meter.connect(this.out)
  }
  private plug(track: MediaStreamTrack): GainNode {
    const gain = this.ac.createGain()
    gain.connect(this.meter)
    this.plugs.push({ track, gain, node: this.open(track, gain) })
    return gain
  }
  private open(track: MediaStreamTrack, to: GainNode): AudioNode {
    const node = this.ac.createMediaStreamSource(new MediaStream([track]))
    node.connect(to)
    return node
  }
  /** 섞는 시계가 밀리면 그동안 온 소리가 쌓여, 그 뒤로 늘 그만큼 늦게 나온다. 다시 꽂아 쌓인 것을 비운다 */
  catchUp(): void {
    for (const p of this.plugs) {
      if (p.track.readyState !== 'live') continue
      p.node.disconnect()
      p.node = this.open(p.track, p.gain)
    }
  }
  addMic(track: MediaStreamTrack): void {
    this.mic = this.plug(track)
  }
  addSound(track: MediaStreamTrack): void {
    this.plug(track)
  }
  /** 쓰던 마이크를 다른 것으로 바꾼다. 섞은 트랙은 이어진다 */
  swapMic(track: MediaStreamTrack): void {
    const old = this.plugs.findIndex((p) => p.gain === this.mic)
    if (old >= 0) {
      const [p] = this.plugs.splice(old, 1)
      p!.node.disconnect()
      p!.gain.disconnect()
    }
    this.addMic(track)
  }
  /** 찍는 중에 마이크를 잠시 끈다. 뚝 소리가 나지 않게 짧게 줄인다 */
  mute(on: boolean): void {
    this.mic?.gain.setTargetAtTime(on ? 0 : 1, this.ac.currentTime, 0.015)
  }
  /** 지금 소리의 크기. 0에서 1 */
  level(): number {
    this.meter.getFloatTimeDomainData(this.wave)
    let sum = 0
    for (const v of this.wave) sum += v * v
    // 말소리의 크기(-60dB~0dB)를 고르게 편다
    return Math.max(0, Math.min(1, 1 + Math.log10(Math.sqrt(sum / this.wave.length) + 1e-6) / 3))
  }
  async start(): Promise<MediaStreamAudioTrack> {
    await this.ac.resume()
    return this.out.stream.getAudioTracks()[0] as MediaStreamAudioTrack
  }
  close(): void {
    void this.ac.close()
  }
}
