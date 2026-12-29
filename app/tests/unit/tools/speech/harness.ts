/**
 * 막기 시험이 따로 띄우는 Node 프로세스. 엔진 프로세스가 하는 것과 같은 차례로 막기를 걸고 모델 없이 엔진을 연다.
 * 인자: probe(막은 길을 불러 본다) · open(모델이 아닌 파일을 연다) · memory(2GB를 거절하고 연다) · changed · missing(해시가 다르거나 없는 파일)
 */
import { createHash } from 'node:crypto'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { BroadcastChannel, Worker } from 'node:worker_threads'
import { guardSockets } from '../../../../src/main/net-guard/sockets'
import { loadWhisper, openEngine } from '../../../../src/main/speech/engine'
import { CHANNEL, installGuard, probe } from '../../../../src/main/speech/guard'
import type { Reply, Request } from '../../../../src/main/speech/protocol'
import { serve } from '../../../../src/main/speech/serve'
import type { Attempt } from '../../../../src/shared/net-guard'

const mode = process.argv[2]
const dir = import.meta.dirname
const blocked: string[] = []
const line = (a: Attempt): string => `${a.worker ? 'thread ' : ''}${a.way} ${a.host}`
new BroadcastChannel(CHANNEL).onmessage = (e) => blocked.push(line((e as { data: Attempt }).data))
guardSockets({ report: (a) => blocked.push(line(a)) })
const glue = join(dir, 'libwhisper.cjs')
const boot = join(dir, 'boot.js')
const guard = installGuard({ glue, boot, report: (what) => blocked.push(`engine ${what}`) })
const done = (result: object): void => {
  process.stdout.write(`${JSON.stringify(result)}\n`, () => process.exit(0))
}

if (mode === 'probe') {
  await loadWhisper(guard, glue, () => {})
  const through = await probe()
  const worker = new Worker(boot, { workerData: 'speech-probe' })
  const workerThrough = await new Promise((resolve, reject) => {
    worker.once('message', resolve)
    worker.once('error', reject)
  })
  // 작업자가 알린 것이 닿기를 기다린다
  await new Promise((resolve) => setTimeout(resolve, 200))
  done({ ready: guard.ready(), through, workerThrough, blocked })
} else {
  if (mode === 'memory') {
    const Real = WebAssembly.Memory
    Object.assign(WebAssembly, {
      Memory: function (d: WebAssembly.MemoryDescriptor) {
        if (d.initial > 16_384) throw new RangeError('WebAssembly.Memory(): could not allocate memory')
        return new Real(d)
      }
    })
  }
  let listen: (e: { data: Request; ports: never[] }) => void = () => {}
  const bytes = 'not a model'
  const model = join(dir, `${mode}.gguf`)
  if (mode !== 'missing') writeFileSync(model, bytes)
  const sha256 = createHash('sha256').update(mode === 'changed' ? 'what it was' : bytes).digest('hex')
  serve({ on: (_event, listener) => (listen = listener), postMessage: (reply: Reply) => done({ reply, blocked }) }, (file, threads, language) =>
    openEngine({ guard, glue, model: file, sha256, threads, language }))
  listen({ data: { type: 'open', model, threads: 2, language: 'ko' }, ports: [] })
}
