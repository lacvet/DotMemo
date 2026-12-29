/** 막은 연결의 기록. 켜져 있는 동안만 기억하고 파일에 적지 않는다 */
import { type Attempt, type BlockedEntry, PROBE_IP, PROBE_NAME } from '../../shared/net-guard'

const KEEP = 200
const MAX_HOST = 253

export class Journal {
  /** 켠 뒤로 막은 횟수. 점검하면서 막은 것은 세지 않는다 */
  count = 0
  private entries: BlockedEntry[] = []

  constructor(private now: () => Date = () => new Date()) {}

  add = ({ way, host, port, worker }: Attempt): void => {
    if (host === PROBE_IP || host === PROBE_NAME) return
    this.count++
    this.entries.push({ at: this.now().toISOString(), way, host: host.slice(0, MAX_HOST), port, ...(worker && { worker }) })
    if (this.entries.length > KEEP) this.entries.shift()
  }
  /** 최근 것부터 */
  recent(): BlockedEntry[] {
    return this.entries.toReversed()
  }
}
export const journal = new Journal()
