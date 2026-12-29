/** '지금 점검': 여러 길로 비워 둔 주소에 보내 보고 막히는지 본다. 앱이 막은 것만 막힌 것으로 친다 */
import { session } from 'electron'
import type { CheckId } from '../../shared/company'
import { PROBE_IP } from '../../shared/net-guard'
import { probeNode } from '../net-guard/probe'
import { WorkerRunner } from '../services/runner'

const webRefused = (): Promise<boolean> =>
  session.defaultSession.fetch(`http://${PROBE_IP}/`, { signal: AbortSignal.timeout(3000) }).then(
    () => false,
    (e: unknown) => String(e).includes('ERR_BLOCKED_BY_CLIENT')
  )

export async function checkConnections(): Promise<Record<Exclude<CheckId, 'rtc'>, boolean>> {
  const [web, node, worker] = await Promise.all([webRefused(), probeNode(), new WorkerRunner().run('probeNet', null).catch(() => null)])
  return {
    web,
    ...node,
    worker: !!worker && worker.tcp && worker.udp && worker.dns
  }
}
