/** 데이터 작업용 worker 진입점. 작업 하나를 실행하고 끝난다. */
import '../net-guard/worker'
import { parentPort, workerData } from 'node:worker_threads'
import { readEnvLang } from '../platform/lang-env'
import { type JobName, jobs } from './jobs'

const { name, args } = workerData as { name: JobName; args: unknown }
const run = jobs[name] as (a: unknown, p: (percent: number, message: string) => void) => unknown
void (async () => {
  try {
    // 진행과 오류의 글도 화면의 언어로 보낸다
    await readEnvLang()
    parentPort!.postMessage({ type: 'done', value: await run(args, (percent, message) => parentPort!.postMessage({ type: 'progress', percent, message })) })
  } catch (e) {
    parentPort!.postMessage({ type: 'error', message: e instanceof Error ? e.message : String(e), stack: e instanceof Error ? e.stack : undefined })
  }
})()
