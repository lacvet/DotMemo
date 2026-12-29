/** 이 컴퓨터 안의 주소인지. 밖으로 나가지 않으므로 막지 않는다 */
import { BlockList, isIP } from 'node:net'

const loopback = new BlockList()
loopback.addSubnet('127.0.0.0', 8, 'ipv4')
loopback.addAddress('::1', 'ipv6')
// 받는 곳으로 쓰면 이 컴퓨터를 뜻한다
loopback.addAddress('0.0.0.0', 'ipv4')
loopback.addAddress('::', 'ipv6')

/** host가 비어 있으면 Node는 이 컴퓨터로 잇는다 */
export function isLoopback(host: string | null | undefined): boolean {
  if (!host) return true
  const h = host.toLowerCase().replace(/^\[|\]$/g, '')
  if (h === 'localhost') return true
  const kind = isIP(h)
  return kind !== 0 && loopback.check(h, kind === 6 ? 'ipv6' : 'ipv4')
}
/** 윈도우의 이름 있는 파이프는 `\\서버\pipe\이름`이면 다른 컴퓨터로 간다 */
export const isLocalPipe = (path: string): boolean => !/^[\\/]{2}(?![.?][\\/])/.test(path)
