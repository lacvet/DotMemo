/**
 * 받아쓰기 엔진의 약속 셋(open, listen, close). 나머지 코드는 어느 엔진인지 모른다.
 * 진짜 것은 엔진 프로세스를 켜서 말을 주고받고, 화면 시험은 가짜를 쓴다. 닫으면 바로 끝낸다.
 */
import type { Attempt } from '../../../../shared/net-guard'
import type { SpeechLang, Word } from '../../../../shared/tools/speech'
import { type AudioPort, feed } from '../../../speech/feed'
import type { EngineFail, Reply, Request } from '../../../speech/protocol'

export type HearEvent =
  | { type: 'start'; from: number; to: number }
  /** words의 시각은 조각의 처음부터다. took: 걸린 시간(초) */
  | { type: 'piece'; from: number; to: number; words: Word[]; quiet: boolean; took: number }
  | { type: 'end' }
  /** 엔진이 죽었거나 조각을 받아쓰지 못했거나 소리를 풀지 못했다 */
  | { type: 'broke'; detail: string }

export interface SpeechEngine {
  /** language: 먼저 해 볼 말 */
  open(model: string, threads: number, language: SpeechLang): Promise<void>
  /** 통로로 오는 조각을 받아쓴다. 통로의 다른 끝은 소리를 푸는 창이 쥔다 */
  listen(port: AudioPort, on: (event: HearEvent) => void): void
  /** 바로 끝낸다. 엔진 프로세스가 다 끝나면(파일을 놓으면) 이루어진다 */
  close(): Promise<void>
}

export class SpeechError extends Error {
  constructor(readonly reason: EngineFail, message: string) {
    super(message)
  }
}

/** 엔진 프로세스에서 쓰는 만큼. utilityProcess가 이 모양이다 */
export interface EngineChild {
  postMessage(request: Request, ports?: unknown[]): void
  on(event: 'message', listener: (reply: Reply) => void): void
  on(event: 'exit', listener: (code: number) => void): void
  kill(): boolean
}

/** 엔진의 말을 화면 쪽 말로. 조각이 아닌 것은 null */
function eventOf(reply: Reply): HearEvent | null {
  if (reply.type === 'start' || reply.type === 'end') return reply
  if (reply.type === 'words') return { ...reply, type: 'piece' }
  return reply.type === 'failed' ? { type: 'broke', detail: reply.detail } : null
}

export function processEngine(fork: () => EngineChild, report: (a: Attempt) => void): SpeechEngine {
  interface Running {
    child: EngineChild
    ended: Promise<void>
    opening: { resolve(): void; reject(e: SpeechError): void } | null
    heard: ((event: HearEvent) => void) | null
  }
  let running: Running | null = null
  /** 끝내라고 한 것이 다 끝났다 */
  let last = Promise.resolve()

  const close = (): Promise<void> => {
    const at = running
    if (!at) return last
    running = null
    at.opening?.reject(new SpeechError('engine', 'the engine was closed'))
    at.child.kill()
    return (last = at.ended)
  }
  const start = (): Running => {
    const child = fork()
    const { promise, resolve } = Promise.withResolvers<void>()
    const at: Running = { child, ended: promise, opening: null, heard: null }
    child.on('message', (reply) => {
      if (reply.type === 'blocked') return report(reply.attempt)
      if (running !== at) return
      if (reply.type === 'opened') at.opening?.resolve()
      else if (at.opening && reply.type === 'failed') at.opening.reject(new SpeechError(reply.reason, reply.detail))
      else {
        const event = eventOf(reply)
        if (event) at.heard?.(event)
      }
    })
    child.on('exit', (code) => {
      resolve()
      if (running !== at) return
      running = null
      const detail = `the engine process ended (${code})`
      at.opening?.reject(new SpeechError('engine', detail))
      at.heard?.({ type: 'broke', detail })
    })
    return at
  }

  return {
    async open(model, threads, language) {
      void close()
      const at = (running = start())
      const { promise, resolve, reject } = Promise.withResolvers<void>()
      at.opening = { resolve, reject }
      at.child.postMessage({ type: 'open', model, threads, language })
      try {
        await promise
        at.opening = null
      } catch (e) {
        if (running === at) void close()
        throw e
      }
    },
    listen(port, on) {
      if (!running) return on({ type: 'broke', detail: 'the engine is not open' })
      running.heard = on
      running.child.postMessage({ type: 'listen' }, [port])
    },
    close
  }
}

/** 화면 시험의 가짜 엔진. 조각마다 words가 주는 낱말을 돌려준다. ready가 거절하면 열지 못한 것이다 */
export function fakeEngine(words: (pcm: Float32Array, at: number) => Word[] | Promise<Word[]>, ready: () => Promise<void> = async () => {}): SpeechEngine {
  let open = false
  let at = 0
  return {
    async open() {
      await ready()
      open = true
    },
    listen(port, on) {
      feed(port, (pcm) => words(pcm, at++), (reply) => {
        const event = open ? eventOf(reply) : null
        if (event) on(event)
      })
    },
    close: async () => void (open = false)
  }
}
