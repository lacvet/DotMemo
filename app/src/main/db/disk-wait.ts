/**
 * 저장한 것이 디스크에 다 쓰일 때까지 주 스레드 밖에서 기다린다.
 * SQLite에 맡기면(synchronous = FULL) 저장할 때마다 주 프로세스가 디스크를 기다리며 멈춘다. 윈도우에서는 글자 입력도 주 프로세스를 거치므로,
 * 디스크가 느리거나 백신이 살펴보는 PC에서는 그동안 친 글자가 늦게 나온다.
 */
import { open } from 'node:fs/promises'

/** 다른 손잡이로 열어 부르더라도 운영체제는 그 파일에 밀린 것을 모두 쓴다. 윈도우는 쓰기로 연 손잡이만 받는다 */
export async function flushFile(file: string): Promise<void> {
  const h = await open(file, 'r+')
  try {
    await h.sync()
  } finally {
    await h.close()
  }
}

export class DiskWait {
  /** 디스크를 기다리지 않고 끝낸 저장의 수 */
  private wrote = 0
  /** 그 가운데 디스크에 다 쓰인 것 */
  private kept = 0
  private running: Promise<void> | null = null

  /** flush: 디스크에 쓴다. last: 그것이 안 될 때 주 스레드에서 기다리며 쓴다. 이것도 안 되면 던진다 */
  constructor(private readonly flush: () => Promise<void>, private readonly last: () => void) {}

  note(): void {
    this.wrote++
  }
  /** 부르기 전에 저장한 것이 모두 디스크에 쓰이면 끝난다. 여러 곳에서 함께 기다려도 한 번만 쓴다 */
  async settle(): Promise<void> {
    const want = this.wrote
    while (this.kept < want) {
      this.running ??= this.once().finally(() => { this.running = null })
      await this.running
    }
  }
  private async once(): Promise<void> {
    const upTo = this.wrote
    try {
      await this.flush()
    } catch {
      this.last()
    }
    this.kept = Math.max(this.kept, upTo)
  }
}
