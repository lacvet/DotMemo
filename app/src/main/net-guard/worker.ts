/** 작업 스레드의 첫 줄에서 부른다. 막은 것은 주 프로세스에 알려 함께 센다 */
import { parentPort } from 'node:worker_threads'
import type { Attempt } from '../../shared/net-guard'
import { guardSockets } from './sockets'

export interface BlockedMessage { type: 'blocked'; attempt: Attempt }
guardSockets({ report: (a) => parentPort?.postMessage({ type: 'blocked', attempt: { ...a, worker: true } } satisfies BlockedMessage) })
