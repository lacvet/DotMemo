/** 주 프로세스의 말에 답한다. Electron을 몰라 시험에서 가짜 통로로 부른다 */
import type { SpeechLang } from '../../shared/tools/speech'
import { type Engine, EngineError } from './engine'
import { type AudioPort, failed, feed } from './feed'
import type { Reply, Request } from './protocol'

export interface Port {
  on(event: 'message', listener: (e: { data: Request; ports: AudioPort[] }) => void): unknown
  postMessage(reply: Reply): void
}

export function serve(port: Port, open: (model: string, threads: number, language: SpeechLang) => Promise<Engine>): void {
  let engine: Engine | null = null
  const say = (reply: Reply): void => port.postMessage(reply)
  port.on('message', ({ data, ports }) => {
    if (data.type === 'open') {
      void open(data.model, data.threads, data.language).then((opened) => {
        engine = opened
        say({ type: 'opened' })
      }, (e: unknown) => say(failed(e)))
    } else if (engine && ports[0]) {
      const at = engine
      feed(ports[0], (pcm) => at.transcribe(pcm), say)
    } else say(failed(new EngineError('engine', 'the engine is not open')))
  })
}
