/**
 * WAL에 쌓인 것을 본 파일로 옮기는 일을 작업자에서 한다. SQLite에 맡기면 저장 몇십 번에 한 번씩 주 프로세스가 수천 쪽을 옮기며 멈춘다.
 * 옮기지 못해도 자료는 WAL에 있어 안전하다. 너무 커지면 SQLite가 저장하면서 직접 옮긴다(AUTO_PAGES).
 */
import { stat } from 'node:fs/promises'

/** 이보다 커지면 옮긴다 */
const BIG = 4 * 1024 * 1024
/** 저장이 이만큼 멈춘 뒤에 옮긴다 */
const QUIET = 5000

export interface CheckpointPort {
  /** 지금의 WAL 파일 */
  file(): string
  /** DB가 열려 있는가. 파일을 바꾸는 동안에는 손대지 않는다 */
  open(): boolean
  run(): Promise<unknown>
  onError(e: unknown): void
}
export class Checkpoint {
  private timer: ReturnType<typeof setTimeout> | undefined
  private running: Promise<void> | null = null
  private stopped = false

  constructor(private readonly port: CheckpointPort, private readonly quiet = QUIET, private readonly big = BIG) {}

  /** 자료가 바뀌었다 */
  poke(): void {
    if (this.stopped) return
    clearTimeout(this.timer)
    this.timer = setTimeout(() => { this.running ??= this.once().finally(() => { this.running = null }) }, this.quiet)
    this.timer.unref()
  }
  private async once(): Promise<void> {
    try {
      const { size } = await stat(this.port.file())
      if (size > this.big && !this.stopped && this.port.open()) await this.port.run()
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'ENOENT') this.port.onError(e)
    }
  }
  /** 파일을 바꾸기 전에 부른다. 옮기던 것이 끝나야 파일을 놓는다 */
  async halt(): Promise<void> {
    this.stopped = true
    clearTimeout(this.timer)
    await this.running
    this.stopped = false
  }
}
