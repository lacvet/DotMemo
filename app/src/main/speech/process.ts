/** 받아쓰기 엔진 프로세스(utilityProcess)의 첫 파일. 막기를 모두 건 뒤에 말을 받는다 */
import { join } from 'node:path'
import { BroadcastChannel } from 'node:worker_threads'
import type { Attempt } from '../../shared/net-guard'
import { SPEECH_MODEL } from '../../shared/tools/speech'
import { guardSockets } from '../net-guard/sockets'
import { openEngine } from './engine'
import { CHANNEL, installGuard } from './guard'
import type { Reply } from './protocol'
import { type Port, serve } from './serve'

const port = (process as unknown as { parentPort: Port }).parentPort
const send = (reply: Reply): void => port.postMessage(reply)
const blocked = (attempt: Attempt): void => send({ type: 'blocked', attempt })
/** 스레드 작업자에서 막은 것 */
new BroadcastChannel(CHANNEL).onmessage = (e) => blocked((e as { data: Attempt }).data)
guardSockets({ report: blocked })
const glue = join(import.meta.dirname, 'libwhisper.cjs')
const guard = installGuard({ glue, boot: join(import.meta.dirname, 'boot.js'), report: (what) => blocked({ way: 'engine', host: what, port: null }) })
serve(port, (model, threads, language) => openEngine({ guard, glue, model, sha256: SPEECH_MODEL.sha256, threads, language }))
