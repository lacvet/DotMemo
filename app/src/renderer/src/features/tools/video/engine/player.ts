/**
 * 재생의 시계. 소리 장치가 있으면 소리의 시계를 따르고 화면이 거기에 맞춘다. 소리는 끊기면 바로 들리지만 그림은 한 장 늦어도 보이지 않는다.
 * 소리 장치가 없거나 멈춰 있으면 컴퓨터의 시계로 센다.
 */
import { SECOND } from '../project/time'
import type { Engine } from './client'
import { RATE, sampleOf } from './mix'
import type { FromWorker } from './protocol'

/** 첫 소리를 이만큼 뒤에 낸다(초). 준비하는 사이에 지나가지 않게 한다 */
const LEAD = 0.06
/** 두 시계가 조금씩 벌어지므로 이만큼마다 다시 맞춘다(밀리초) */
const AGAIN = 1000
/** 멈춘 뒤 이만큼 조용하면 소리 장치를 쉬게 한다. 켜 두면 아무 소리가 없어도 전기를 쓴다 */
const REST = 3000

export class Player {
  private audio: AudioContext | null = null
  private cue = 0
  private on: { t: number; at: number; sound: boolean } | null = null
  private waiting: Extract<FromWorker, { type: 'sound' }>[] = []
  private nodes = new Set<AudioBufferSourceNode>()
  private timer: ReturnType<typeof setInterval> | undefined
  private gain: GainNode | null = null
  private resting: ReturnType<typeof setTimeout> | undefined
  private loud = 1

  constructor(private engine: () => Engine) {}

  get playing(): boolean {
    return this.on !== null
  }
  /** 지금 보이는 시각. 멈춰 있으면 null */
  now(): number | null {
    if (!this.on) return null
    return this.on.t + Math.max(0, this.clock() - this.on.at) * SECOND
  }
  private clock(): number {
    const { audio } = this
    return this.on?.sound && audio ? audio.currentTime - (audio.outputLatency || 0) : performance.now() / 1000
  }
  volume(v: number): void {
    this.loud = v
    if (this.gain) this.gain.gain.value = v
  }
  /** 소리 장치를 미리 연다. 처음 여는 데 0.2초쯤 걸리고 그동안 창이 멈춘다. 누르기 전에 해 두면 바로 튼다 */
  warm(): void {
    if (this.audio) return
    try {
      this.open()
      this.rest(0)
    } catch {
      // 소리 장치가 없다. 틀 때 컴퓨터의 시계로 센다
    }
  }
  private open(): AudioContext {
    if (this.audio) return this.audio
    this.audio = new AudioContext({ sampleRate: RATE, latencyHint: 'interactive' })
    this.gain = this.audio.createGain()
    this.gain.gain.value = this.loud
    this.gain.connect(this.audio.destination)
    return this.audio
  }
  private rest(after = REST): void {
    clearTimeout(this.resting)
    this.resting = setTimeout(() => { if (!this.on) void this.audio?.suspend().catch(() => {}) }, after)
  }
  /** 소리 장치가 0.3초 안에 돌기 시작하는지 */
  private async ready(): Promise<boolean> {
    clearTimeout(this.resting)
    try {
      const audio = this.open()
      await Promise.race([audio.resume(), new Promise((r) => setTimeout(r, 300))])
      return audio.state === 'running'
    } catch {
      return false
    }
  }
  /** t부터 튼다. 준비하는 사이에 멈추면 false */
  async play(t: number): Promise<boolean> {
    this.halt()
    const mine = ++this.cue
    this.waiting = []
    const [sound] = await Promise.all([this.ready(), this.engine().ask('cue', mine, t)])
    if (mine !== this.cue) return false
    this.on = { t, at: 0, sound }
    this.on.at = (sound ? this.audio!.currentTime : performance.now() / 1000) + LEAD
    for (const s of this.waiting.splice(0)) this.schedule(s)
    this.sync()
    this.timer = setInterval(() => this.sync(), AGAIN)
    return true
  }
  private sync(): void {
    if (!this.on) return
    const late = (this.on.at - this.clock()) * 1000
    this.engine().tell({ type: 'go', t: this.on.t, when: performance.timeOrigin + performance.now() + late })
  }
  /** 작업자가 섞은 소리 */
  heard(s: Extract<FromWorker, { type: 'sound' }>): void {
    // 앞서 부탁한 재생의 소리가 늦게 왔다
    if (s.cue !== this.cue) return
    if (this.on) this.schedule(s)
    else this.waiting.push(s)
  }
  private schedule(s: Extract<FromWorker, { type: 'sound' }>): void {
    if (!this.on?.sound || !this.audio || !this.gain) return
    const at = this.on.at + (s.at - sampleOf(this.on.t)) / RATE
    const late = this.audio.currentTime - at
    if (late >= s.left.length / RATE) return
    const b = this.audio.createBuffer(2, s.left.length, RATE)
    b.copyToChannel(s.left, 0)
    b.copyToChannel(s.right, 1)
    const n = this.audio.createBufferSource()
    n.buffer = b
    n.connect(this.gain)
    n.onended = () => {
      n.disconnect()
      this.nodes.delete(n)
    }
    this.nodes.add(n)
    n.start(Math.max(at, 0), Math.max(0, late))
  }
  /** 멈추고 그때의 시각을 준다 */
  halt(): number | null {
    const t = this.now()
    this.cue++
    clearInterval(this.timer)
    for (const n of this.nodes) n.stop()
    this.nodes.clear()
    this.waiting = []
    if (this.on) this.engine().tell({ type: 'halt' })
    this.on = null
    this.rest()
    return t
  }
  close(): void {
    this.halt()
    clearTimeout(this.resting)
    void this.audio?.close().catch(() => {})
    this.audio = null
    this.gain = null
  }
}
