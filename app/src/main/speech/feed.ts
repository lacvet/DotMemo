/** 통로로 오는 조각을 차례로 받아쓰고 주 프로세스에 알린다. 엔진 프로세스와 화면 시험의 가짜 엔진이 함께 쓴다 */
import type { Word } from '../../shared/tools/speech'
import { EngineError } from './engine'
import type { Fed, Feed, Reply } from './protocol'

/** Electron의 MessagePortMain이 이 모양이다 */
export interface AudioPort {
  on(event: 'message', listener: (e: { data: Feed }) => void): unknown
  postMessage(message: Fed): void
  start(): void
}

export function failed(e: unknown): Reply {
  const reason = e instanceof EngineError ? e.reason : 'engine'
  return { type: 'failed', reason, detail: String((e as Error).message).slice(0, 500) }
}

export function feed(port: AudioPort, transcribe: (pcm: Float32Array) => Word[] | Promise<Word[]>, say: (reply: Reply) => void): void {
  let last = Promise.resolve()
  let broken = false
  const handle = async (data: Feed): Promise<void> => {
    if (data.type === 'end') return say({ type: 'end' })
    const { from, to, pcm } = data
    say({ type: 'start', from, to })
    port.postMessage({ type: 'next' })
    // 이 조각에서 죽어도 어느 조각인지 먼저 나가게 한다
    await new Promise((resolve) => setImmediate(resolve))
    const began = performance.now()
    const words = pcm ? await transcribe(pcm) : []
    say({ type: 'words', from, to, words, quiet: !pcm, took: (performance.now() - began) / 1000 })
  }
  port.on('message', ({ data }) => {
    last = last.then(async () => {
      if (broken) return
      await handle(data).catch((e: unknown) => {
        broken = true
        say(failed(e))
      })
    })
  })
  port.start()
}
