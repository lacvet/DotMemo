/** 다른 컴퓨터가 지우라는 첨부의 자리를 비운다 */
import type { Core } from '../../core'
import type { Accept } from './accept'
import type { Arrivals } from './arrivals'
import type { Clash } from './clash'
import type { Disk } from './disk'
import { copyId, editedId, heirOf, isEdited, stampAt, statOf } from './edited'
import type { Exchange } from './exchange'
import type { SyncFolder, Wire } from './folder'
import type { Form } from './form'
import { DELETED, type Items } from './items'
import { compare, join } from './merge'
import type { Peers } from './peers'
import { arrived } from './port'
import type { Report } from './report'
import type { Resaved } from './resaved'
import type { Rows } from './rows'
import { isReplaced } from './slot'
import type { SyncStore } from './store'

export interface GiveWayPort {
  core: Core
  store: SyncStore
  folder: Pick<SyncFolder, 'findFile'>
  items: Pick<Items, 'shaOf'>
  disk: Pick<Disk, 'locate' | 'fileOf'>
  form: Pick<Form, 'formOf'>
  rows: Pick<Rows, 'insert'>
  resaved: Pick<Resaved, 'look' | 'adopt'>
  accept: Pick<Accept, 'applyOne'>
  exchange: Pick<Exchange, 'put'>
  clash: Pick<Clash, 'yieldTo'>
  arrivals: Pick<Arrivals, 'files' | 'from' | 'follows' | 'isGone' | 'successor'>
  report: Pick<Report, 'tellCopy'>
  peers: Pick<Peers, 'whole'>
  me: string
}
export class GiveWay {
  constructor(private readonly port: GiveWayPort) {}

  /**
   * 지우라는 첨부를 지워도 되게 한다. 이 컴퓨터에서 고친 파일이면 새 첨부로 바꾸어 남기고, 다른 컴퓨터에서 고친 것이면 새 파일을 그 자리에 놓는다.
   * 아직 할 수 없으면 false. 고친 첨부의 앞부분만 왔을 수 있으면 하지 않는다. 지우면 고친 것이 올 때까지, 끝내 오지 않으면 영영 첨부가 없다
   */
  async make(w: Wire): Promise<boolean> {
    const { core, store, folder, items, disk, form, rows, resaved, accept, exchange, clash, arrivals, report, peers, me } = this.port
    const mine = core.attachments.get(w.id)
    const st = store.get('attachment', w.id)
    if (st && compare(st.version, w.version) !== 'older') return true
    // 가진 적 없는 첨부여도 미룬다. 받아 두면 그 컴퓨터가 빠진 뒤에 이 컴퓨터가 대신 알려, 다른 컴퓨터의 첨부까지 지운다
    const isHeir = heirOf(w.id)
    if (!mine) {
      return peers.whole.has(arrivals.from.get(w)!)
        && !arrivals.files.some((x) => x.fields && isHeir(x.id) && !arrivals.isGone(x) && !core.attachments.get(x.id))
    }
    const sha = items.shaOf(w.id)
    // 이 컴퓨터가 고친 파일을 다른 컴퓨터가 충돌 사본으로 옮겼다
    const copy = sha && arrivals.files.find((x) => x.fields && x.id === copyId(w.id, sha))
    const next = arrivals.successor(mine)
    if (!peers.whole.has(arrivals.from.get(w)!) && !isReplaced(this.port, w.id, sha, arrivals.files)) return false
    if (next) arrivals.follows.set(next.id, w.id)
    const there = disk.locate(mine)
    // 백업을 되살린 뒤 고치고 다시 이었다. 보낸 적이 없는 내용이므로 받은 파일에 밀려나지 않게 한다
    const fresh = !st && !!sha && !!there && !!statOf(there)?.size && !(await this.wasShared(w, sha))
    const x = st ? await resaved.look(w.id) : fresh ? { file: there, sha, size: statOf(there)!.size, stamp: stampAt(there)! } : 'same'
    if (x === 'busy' || (fresh && next && !(await folder.findFile(String(next.fields!['sha']), Number(next.fields!['size']))))) return false
    if (typeof x !== 'string') {
      if (!(fresh && next
        ? (await form.formOf(mine, x.file, x.stamp, String(next.fields!['sha']), Number(next.fields!['size']))) !== 'odd'
          && (await clash.yieldTo(next, mine, x.file, x.sha))
        : await resaved.adopt(w.id, x))) return false
    } else if (next && !(await exchange.put(next, mine, null, (file) => {
      arrived(this.port, w)
      arrived(this.port, next)
      core.db.run('DELETE FROM attachments WHERE id = ?', [w.id])
      store.put('attachment', w.id, {
        version: join(st?.version ?? {}, w.version), hash: DELETED, wire: DELETED, fields: null, at: w.at,
        shared: true, source: arrivals.from.get(w)!, batch: null, base: null
      })
      store.clean('attachment', w.id)
      store.setFileMark(w.id, null)
      rows.insert(next, file)
      accept.applyOne(next, arrivals.from.get(next)!, false)
    }))) return false
    if (next) arrivals.follows.delete(next.id)
    if (copy && st?.source === me) report.tellCopy(mine.entryId, String(copy.fields!['name']))
    return true
  }
  /** 지우라는 첨부의 이 내용이 다른 컴퓨터도 아는 것인지 */
  private async wasShared(w: Wire, sha: string): Promise<boolean> {
    const { store, folder, disk } = this.port
    return store.meta(`met/${w.id}`) === sha || w.base?.fields?.['sha'] === sha
      || (isEdited(w.id) && w.id.endsWith(editedId(w.id, sha).slice(19)))
      || !!(await folder.findFile(sha, statOf(disk.fileOf(w.id)!)?.size ?? 0))
  }
}
