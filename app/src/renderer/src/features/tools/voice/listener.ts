/** 녹음을 듣는다. 창에서 소리를 내는 것은 하나뿐이다 */
import { tr } from '../../../../../shared/i18n'
import type { Voice } from '../../../../../shared/tools/voice'

let loud: Listener | null = null
/** 앱을 끌 때까지만 기억한다 */
let speed = 1
const places = new Map<string, number>()

export class Listener {
  private readonly audio = new Audio()
  voice: Voice | null = null
  /** 듣거나 자리를 옮긴 적이 있다. 그 전에는 듣는 줄을 칠하지 않는다 */
  touched = false
  onChange: () => void = () => {}
  onFail: (e: unknown) => void = () => {}
  /** 옮기는 중인 자리. 소리가 따라오기 전에도 손을 따라간다 */
  private aim: number | null = null

  constructor() {
    const { audio } = this
    audio.preload = 'metadata'
    const tell = (): void => this.onChange()
    for (const e of ['play', 'pause', 'ended', 'ratechange', 'durationchange']) audio.addEventListener(e, tell)
    audio.addEventListener('seeked', () => {
      this.aim = null
      tell()
    })
    audio.addEventListener('error', () => { if (this.voice) this.onFail(new Error(tr('소리 파일을 읽지 못했습니다. 파일이 없어졌거나 다른 프로그램이 쓰고 있을 수 있습니다.'))) })
  }
  get playing(): boolean {
    return !this.audio.paused && !this.audio.ended
  }
  get speed(): number {
    return speed
  }
  /** ms */
  get long(): number {
    return this.voice?.duration || (Number.isFinite(this.audio.duration) ? this.audio.duration * 1000 : 0)
  }
  get now(): number {
    return this.aim ?? Math.min(this.long, this.audio.currentTime * 1000)
  }
  use(v: Voice | null): void {
    if (v?.id === this.voice?.id && v?.url === this.voice?.url) {
      this.voice = v
      return
    }
    this.keep()
    this.voice = v
    this.aim = null
    this.touched = false
    if (!v?.url) {
      this.audio.pause()
      this.audio.removeAttribute('src')
      this.audio.load()
    } else {
      this.audio.src = v.url
      this.audio.defaultPlaybackRate = this.audio.playbackRate = speed
      const at = places.get(v.id)
      if (at) this.go(at)
    }
    this.onChange()
  }
  /** 다시 열면 듣던 자리부터 */
  private keep(): void {
    if (this.voice && this.touched) places.set(this.voice.id, this.now >= this.long - 500 ? 0 : this.now)
  }
  private go(ms: number): void {
    const to = Math.max(0, Math.min(this.long || ms, ms))
    this.aim = to
    // 길이를 아직 모르면 읽은 뒤에 간다
    this.audio.currentTime = to / 1000
  }
  seek(ms: number): void {
    this.touched = true
    this.go(ms)
    this.onChange()
  }
  play(from?: number): void {
    if (!this.voice?.url) return
    if (loud !== this) loud?.pause()
    loud = this
    this.touched = true
    if (from !== undefined) this.go(from)
    else if (this.now >= this.long - 50) this.go(0)
    // 바로 이어 멈추면 거절된다. 잘못된 것이 아니다
    void this.audio.play().catch((e: unknown) => { if (!(e instanceof DOMException && e.name === 'AbortError')) this.onFail(e) })
  }
  pause(): void {
    this.audio.pause()
  }
  toggle(): void {
    if (this.playing) this.pause()
    else this.play()
  }
  set(rate: number): void {
    speed = rate
    this.audio.defaultPlaybackRate = this.audio.playbackRate = rate
  }
  close(): void {
    this.onChange = this.onFail = () => {}
    this.pause()
    this.use(null)
    if (loud === this) loud = null
  }
}
