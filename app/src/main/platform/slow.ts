/**
 * 주 프로세스가 오래 멈춘 때를 <userData>/logs/slow.log에 남긴다. 개발용 컴퓨터에서는 빠른 일이 어느 PC에서 느린지 알아보는 데 쓴다.
 * 무엇을 하다 얼마나 멈췄는지만 적고, 기록의 제목과 내용은 적지 않는다. 밖으로 보내지 않는다.
 */
import { appendFile, rename, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { monitorEventLoopDelay } from 'node:perf_hooks'

/** 이보다 오래 멈춘 일만 적는다(ms) */
export const SLOW = 100
const EVERY = 60_000
const MAX = 500_000

export class SlowLog {
  private readonly calls = new Map<string, { n: number; max: number; sum: number }>()
  private readonly delay = monitorEventLoopDelay({ resolution: 20 })
  private timer: ReturnType<typeof setInterval> | undefined

  constructor(private readonly dir: () => string, private readonly now: () => Date = () => new Date()) {}

  start(about: string): void {
    void this.write([`시작 ${about}`])
    this.delay.enable()
    this.timer = setInterval(() => void this.flush(), EVERY)
    this.timer.unref()
  }
  stop(): void {
    clearInterval(this.timer)
    this.delay.disable()
  }
  /** 화면이 부른 일 하나가 주 스레드를 붙든 시간 */
  note(key: string, ms: number): void {
    if (ms < SLOW) return
    const c = this.calls.get(key) ?? { n: 0, max: 0, sum: 0 }
    this.calls.set(key, { n: c.n + 1, max: Math.max(c.max, ms), sum: c.sum + ms })
  }
  /** 지난 1분을 한 줄로 */
  async flush(): Promise<void> {
    const worst = Math.round(this.delay.max / 1e6)
    this.delay.reset()
    const list = [...this.calls].sort((a, b) => b[1].sum - a[1].sum).map(([k, c]) => `${k} ${c.n}번 가장 길게 ${Math.round(c.max)}ms`)
    this.calls.clear()
    if (worst >= SLOW || list.length) await this.write([`가장 긴 멈춤 ${worst}ms`, ...list])
  }
  private async write(parts: string[]): Promise<void> {
    try {
      const file = join(this.dir(), 'slow.log')
      if (((await stat(file).catch(() => null))?.size ?? 0) > MAX) await rename(file, `${file}.1`)
      await appendFile(file, `${this.now().toISOString()} ${parts.join(' | ')}\n`)
    } catch {
      // 남기지 못해도 앱은 계속 동작한다
    }
  }
}
