/** 작업자 하나를 부르는 쪽. 작업자가 파일을 부탁하면 주 프로세스에서 받아 넘긴다 */
import type { Bytes } from '../../common/media/port'
import type { Asks, FromWorker, Tells, ToWorker } from './protocol'
import { tr } from '../../../../../../shared/i18n'
import { shareTexts } from '../../../../../../shared/i18n/relay'

export interface Port {
  read(source: string, from: number, to: number): Promise<Bytes>
  write?(at: number, bytes: Bytes): Promise<void>
}
type Told = Extract<FromWorker, { type: string }>

export class Engine {
  private readonly worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
  private readonly quiet = shareTexts(this.worker)
  private readonly asked = new Map<number, PromiseWithResolvers<unknown>>()
  private seq = 0
  private dead = false

  constructor(private port: Port, private told: (m: Told) => void = () => {}) {
    this.worker.onmessage = ({ data }: MessageEvent<FromWorker>) => this.got(data)
    this.worker.onerror = (e) => this.fail(new Error(e.message || tr('영상 작업자가 멈췄습니다.')))
  }
  private got(m: FromWorker): void {
    if ('want' in m) {
      void this.serve(m)
      return
    }
    if ('type' in m) {
      this.told(m)
      return
    }
    const p = this.asked.get(m.id)
    this.asked.delete(m.id)
    if (m.error === undefined) p?.resolve(m.value)
    else p?.reject(new Error(m.error))
  }
  private async serve(m: Extract<FromWorker, { want: number }>): Promise<void> {
    let answer: ToWorker
    const move: Transferable[] = []
    try {
      if ('read' in m) {
        const value = await this.port.read(m.read.source, m.read.from, m.read.to)
        move.push(value.buffer)
        answer = { reply: m.want, value }
      } else {
        await this.port.write?.(m.write.at, m.write.bytes)
        answer = { reply: m.want }
      }
    } catch (e) {
      answer = { reply: m.want, error: e instanceof Error ? e.message : String(e) }
    }
    if (!this.dead) this.worker.postMessage(answer, move)
  }
  ask<A extends keyof Asks>(ask: A, ...args: Parameters<Asks[A]>): Promise<ReturnType<Asks[A]>> {
    if (this.dead) return Promise.reject(new Error(tr('닫혔습니다.')))
    const id = ++this.seq
    const p = Promise.withResolvers<unknown>()
    this.asked.set(id, p)
    const move = args.filter((x): x is OffscreenCanvas => x instanceof OffscreenCanvas)
    this.worker.postMessage({ id, ask, args } satisfies ToWorker, move)
    return p.promise as Promise<ReturnType<Asks[A]>>
  }
  tell(m: Tells): void {
    if (!this.dead) this.worker.postMessage(m)
  }
  private fail(e: Error): void {
    for (const p of this.asked.values()) p.reject(e)
    this.asked.clear()
  }
  close(): void {
    this.dead = true
    this.quiet()
    this.worker.terminate()
    this.fail(new Error(tr('닫혔습니다.')))
  }
}
