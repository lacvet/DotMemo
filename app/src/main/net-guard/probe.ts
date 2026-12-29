/** 막는 장치가 살아 있는지 실제로 보내 본다. 주 프로세스와 작업 스레드에서 같은 코드를 쓴다 */
import dgram from 'node:dgram'
import dns from 'node:dns'
import net from 'node:net'
import { PROBE_IP, PROBE_NAME } from '../../shared/net-guard'
import { BLOCKED } from './sockets'

const TIMEOUT = 1500
/** 막는 장치가 거절했을 때만 true. 네트워크가 없어서 실패한 것은 막은 것이 아니다 */
function refused(run: (done: (e: unknown) => void) => () => void): Promise<boolean> {
  return new Promise((resolve) => {
    let stop = (): void => {}
    const finish = (e: unknown): void => {
      clearTimeout(timer)
      resolve((e as NodeJS.ErrnoException | null)?.code === BLOCKED)
      stop()
    }
    const timer = setTimeout(finish, TIMEOUT, null)
    stop = run(finish)
  })
}
export interface NodeProbe { tcp: boolean; udp: boolean; dns: boolean }
export async function probeNode(): Promise<NodeProbe> {
  const [tcp, udp, name] = await Promise.all([
    refused((done) => {
      const s = net.connect(443, PROBE_IP, () => done(null))
      s.on('error', done)
      return () => s.destroy()
    }),
    refused((done) => {
      const s = dgram.createSocket('udp4')
      s.on('error', done)
      s.send('snotion', 9, PROBE_IP, (e) => done(e))
      return () => s.close()
    }),
    refused((done) => {
      dns.lookup(PROBE_NAME, (e) => done(e))
      return () => {}
    })
  ])
  return { tcp, udp, dns: name }
}
