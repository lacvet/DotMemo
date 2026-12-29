/// <reference types="electron-vite/node" />
import type { ResourceLimits, Worker } from 'node:worker_threads'
import { journal } from '../net-guard/journal'
import type { BlockedMessage } from '../net-guard/worker'
import type { ProgressFn } from './data/files'
import type { JobArgs, JobName, JobResult, Runner } from './jobs'
import createWorker from './worker?nodeWorker'
import { tr } from '../../shared/i18n'

type Message = { type: 'progress'; percent: number; message: string } | { type: 'done'; value: unknown } | { type: 'error'; message: string; stack?: string } | BlockedMessage

/** 작업마다 worker를 하나 띄운다. 끝나면 사라지므로 메모리와 DB 연결이 남지 않는다. */
export class WorkerRunner implements Runner {
  private live = new Set<Worker>()

  /** resourceLimits: 작업자가 쓸 수 있는 메모리. 넘으면 그 작업자만 끝난다 */
  constructor(private resourceLimits?: ResourceLimits) {}

  run<N extends JobName>(name: N, args: JobArgs<N>, progress: ProgressFn = () => {}): Promise<JobResult<N>> {
    return new Promise((resolve, reject) => {
      const w = createWorker({ workerData: { name, args }, resourceLimits: this.resourceLimits })
      this.live.add(w)
      w.on('message', (m: Message) => {
        if (m.type === 'blocked') return journal.add(m.attempt)
        if (m.type === 'progress') return progress(m.percent, m.message)
        if (m.type === 'done') resolve(m.value as JobResult<N>)
        else reject(Object.assign(new Error(m.message), { cause: m.stack }))
      })
      w.on('error', reject)
      w.on('exit', () => {
        this.live.delete(w)
        reject(new Error(tr('작업이 중단되었습니다.'))) // 이미 끝난 작업에는 영향이 없다
      })
    })
  }
  async stop(): Promise<void> {
    await Promise.all([...this.live].map((w) => w.terminate()))
  }
}
