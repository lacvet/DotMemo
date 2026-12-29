/** 폴더에 있는 다른 컴퓨터의 목록을 읽는다 */
import type { Core } from '../../core'
import type { Peer, SyncFolder } from './folder'
import { grown, KNOWS, SWAPS } from './items'
import type { Waiting } from './port'
import type { SyncStore } from './store'
import { tr } from '../../../shared/i18n'

export class Peers {
  /** 폴더에 자리가 있는 다른 컴퓨터의 수 */
  others = 0
  /** 고친 첨부를 받을 줄 모르는 예전 버전의 컴퓨터와 그 이름. 하나라도 있으면 고친 첨부를 보내지 않는다. 그 컴퓨터에서 고친 파일이 알림 없이 휴지통으로 가기 때문이다 */
  olds = new Map<string, string | null>()
  /** 아직 도착하지 않은 묶음이 있는지와, 목록에 있는 것을 모두 읽은 컴퓨터 */
  partial = false
  whole = new Set<string>()

  constructor(private core: Core, private store: SyncStore, private folder: SyncFolder) {}

  start(): void {
    this.partial = false
  }
  /** 목록이 있는 컴퓨터(list)와 자리가 있는 컴퓨터(present), 자리는 있지만 목록이 없는 컴퓨터(unnamed) */
  async look(): Promise<{ list: Peer[]; present: Set<string>; unnamed: string[] }> {
    const { list, present } = await this.folder.peers()
    const others = [...present].filter((d) => d !== this.folder.device)
    this.others = others.length
    this.olds = new Map(others.flatMap((d) => {
      const h = list.find((p) => p.device === d)?.head
      return h && h.knows >= SWAPS ? [] : [[d, h ? h.name || tr('다른 컴퓨터') : null] as const]
    }))
    return { list, present, unnamed: others.filter((d) => !list.some((p) => p.device === d)) }
  }
  /** 아직 읽지 않은 묶음을 차례로 읽는다. cursors: 컴퓨터마다 몇 번까지 읽었는지 */
  async read(list: Peer[]): Promise<{ fresh: Waiting[]; cursors: [string, number][] }> {
    const fresh: Waiting[] = []
    const cursors: [string, number][] = []
    for (const p of list) {
      let cursor = this.core.db.get<{ cursor: number }>('SELECT cursor FROM sync_peers WHERE device = ?', [p.device])?.cursor ?? 0
      for (const seq of p.head.live.filter((n) => n > cursor).sort((a, b) => a - b)) {
        const batch = await this.folder.readBatch(p.device, seq)
        if (!batch) {
          this.partial = true
          break
        }
        for (const w of batch) fresh.push({ w, device: p.device })
        cursor = seq
      }
      if (p.head.live.every((n) => n <= cursor)) this.whole.add(p.device)
      cursors.push([p.device, cursor])
    }
    return { fresh, cursors }
  }
  /** 읽은 데까지 적는다. 돌려주는 값: 앱을 올려 전에 모르던 값을 알게 된 컴퓨터와 그 세대 */
  remember(list: Peer[], cursors: [string, number][]): Map<string, number> {
    const { store, core } = this
    const behind = new Map<string, number>()
    core.db.tx(() => {
      for (const [device, cursor] of cursors) {
        const h = list.find((p) => p.device === device)!.head
        const met = store.meta(`knows:${device}`)
        const old = !!core.db.get('SELECT 1 AS x FROM sync_peers WHERE device = ?', [device])
        // 처음 보는 컴퓨터는 어차피 모두 받는다
        if (met === null && !old) store.setMeta(`knows:${device}`, String(h.knows))
        else if (Number(met) < Math.min(h.knows, KNOWS)) {
          if (grown(Number(met), Math.min(h.knows, KNOWS))) behind.set(device, Math.min(h.knows, KNOWS))
          else store.setMeta(`knows:${device}`, String(Math.min(h.knows, KNOWS)))
        }
        core.db.run('INSERT OR REPLACE INTO sync_peers (device,name,platform,cursor,at) VALUES (?,?,?,?,?)', [device, h.name, h.platform, cursor, h.at])
      }
    })
    return behind
  }
  get older(): (string | null)[] { return [...this.olds.values()] }
}
