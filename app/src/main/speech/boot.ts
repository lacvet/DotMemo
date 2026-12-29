/** 엔진이 띄우는 스레드 작업자(pthread)의 첫 파일. 막기를 건 뒤에 원본 js를 읽는다. 스레드마다 따로 막아야 한다 */
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { BroadcastChannel, parentPort, workerData } from 'node:worker_threads'
import type { Attempt } from '../../shared/net-guard'
import { guardSockets } from '../net-guard/sockets'
import { CHANNEL, installGuard, probe } from './guard'

// 엔진의 js가 부모와 주고받는 말에 섞이지 않게 다른 통로로 알린다
const channel = new BroadcastChannel(CHANNEL)
channel.unref()
const blocked = (attempt: Attempt): void => channel.postMessage({ ...attempt, worker: true })
guardSockets({ report: blocked })
const glue = join(import.meta.dirname, 'libwhisper.cjs')
installGuard({ glue, boot: join(import.meta.dirname, 'boot.js'), report: (what) => blocked({ way: 'engine', host: what, port: null }) })

// 엔진의 js는 이 값으로 자기가 pthread 작업자인지 안다
Object.assign(globalThis, { name: workerData })
if (workerData === 'speech-probe') parentPort?.postMessage(await probe())
else createRequire(import.meta.url)(glue)
