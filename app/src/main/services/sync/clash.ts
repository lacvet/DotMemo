/** 두 컴퓨터가 같은 첨부를 다르게 고쳤을 때 둘 다 남긴다 */
import { rm } from 'node:fs/promises'
import { basename } from 'node:path'
import type { Attachment } from '../../../shared/types'
import type { Core } from '../../core'
import { assertClosed, FileLocked, isLocked } from '../../locked'
import type { Accept } from './accept'
import type { Arrivals } from './arrivals'
import type { Delayed } from './delayed'
import type { Disk } from './disk'
import { copyId, isWhole, outranks, stampAt, statOf } from './edited'
import type { Exchange } from './exchange'
import { fetchFile, type SyncFolder, type Wire } from './folder'
import type { Form } from './form'
import type { Items } from './items'
import { compare, join } from './merge'
import type { OpenedFiles } from './opened'
import type { Peers } from './peers'
import { arrived } from './port'
import type { Report } from './report'
import type { Resaved } from './resaved'
import type { Rows } from './rows'
import type { SyncStore } from './store'
import type { Versions } from './versions'

export interface ClashPort {
  core: Core
  store: SyncStore
  folder: Pick<SyncFolder, 'findFile'>
  items: Pick<Items, 'shas' | 'shaOf'>
  disk: Pick<Disk, 'fileOf' | 'locate' | 'folderOf' | 'isSwapping' | 'sharing' | 'copyPath' | 'place'>
  form: Pick<Form, 'noteForm' | 'formOf'>
  opened: Pick<OpenedFiles, 'isStale' | 'follow'>
  rows: Pick<Rows, 'relatives' | 'insert' | 'copyRow' | 'dropRow' | 'write'>
  versions: Pick<Versions, 'commitOne' | 'next'>
  resaved: Pick<Resaved, 'look' | 'adopt' | 'isCrowded'>
  accept: Pick<Accept, 'applyOne'>
  exchange: Pick<Exchange, 'put' | 'together'>
  arrivals: Pick<Arrivals, 'from' | 'isGone'>
  delayed: Pick<Delayed, 'note'>
  report: Pick<Report, 'tellCopy' | 'copyTitle'>
  peers: Pick<Peers, 'older' | 'partial'>
  me: string
}
export class Clash {
  constructor(private readonly port: ClashPort) {}

  /**
   * 두 컴퓨터가 같은 첨부를 다르게 고쳤으면 하나는 '이름 (충돌 사본)'으로 두어 둘 다 남긴다. 어느 것을 사본으로 둘지는 고친 횟수와 요약값으로 정한다. 어느 컴퓨터에서나 같아야 한다.
   * 부딪히지 않았으면 null, 아직 할 수 없으면 false
   */
  async settle(w: Wire): Promise<boolean | null> {
    const { core, store, folder, items, disk, form, rows, versions, resaved, accept, arrivals, report, peers, me } = this.port
    const { attachments } = core
    const sha = w.fields!['sha']
    if (typeof sha !== 'string' || arrivals.isGone(w)) return null
    const here = attachments.get(w.id)
    const st = here && store.get('attachment', w.id)
    // 다시 이었는데 같은 첨부의 파일이 서로 다르다. 어느 쪽이 나중인지 몰라 이 컴퓨터의 것을 사본으로 둔다
    const again = !!here && !st
    // 서로를 보지 못한 채 따로 이은 컴퓨터들이 같은 첨부를 다른 내용으로 알렸다. older: 그것을 본 다른 컴퓨터가 이미 골랐다
    const order = st && items.shaOf(w.id) !== sha ? compare(st.version, w.version) : null
    const twice = order === 'apart'
    const chosen = order === 'older'
    const [near] = here ? [] : rows.relatives(w.id, String(w.fields!['entry']))
    const mine = again || twice || chosen ? here : near ? attachments.get(near) : null
    const there = mine && disk.locate(mine)
    const own = mine && items.shaOf(mine.id)
    if (mine && !there && disk.isSwapping(disk.folderOf(mine.id))) return false
    if (!mine || !there || !own) return null
    if (!again) {
      const x = await resaved.look(mine.id)
      if (x === 'busy') return false
      if (typeof x !== 'string') return (await resaved.adopt(mine.id, x)) ? this.settle(w) : false
      // 아직 버전을 모르는 컴퓨터만 있으면 기다린다. 따로 두면 나중에 하나를 치울 때 본문의 링크가 끊어진다
      if (peers.older.length) return peers.older.every((x) => x === null) ? false : null
      if (own === sha) return this.unite(w, mine, there)
    }
    if (own === sha) return null
    // 덜 도착한 묶음에 예전 첨부를 지웠다는 말이 있을 수 있다
    if (peers.partial) return false
    // 새로 잇기 전에 맞춘 내용 그대로면 이 컴퓨터가 그것을 고친 것이다. 사본으로 남길 것이 없다
    const past = store.meta(`was/${w.id}`) === sha
    if (again && past && peers.older.length && (await this.hold(w, there, own))) return null
    const source = await folder.findFile(sha, Number(w.fields!['size']))
    if (!source) return false
    if (again && (await form.formOf(mine, there, stampAt(there), sha, Number(w.fields!['size']))) === 'odd') return false
    if (again || chosen || outranks(w.id, sha, mine.id, own)) return this.yieldTo(w, mine, there, own)
    if (!past && !attachments.get(copyId(w.id, sha)) && resaved.isCrowded(mine.entryId)) return false
    const file = past ? null : await disk.place(source, disk.copyPath(there, sha, true), sha)
    if (!past && !file) return false
    rows.write(() => {
      arrived(this.port, w)
      const id = copyId(w.id, sha)
      if (file && !attachments.get(id)) {
        rows.insert({ ...w, id }, file)
        versions.commitOne('attachment', id)
        report.tellCopy(mine.entryId, basename(file))
      }
      if (st && twice) {
        store.put('attachment', w.id, { ...st, version: versions.next(join(st.version, w.version)), shared: false, source: me, batch: 0 })
        return
      }
      // 받은 첨부는 사본으로 옮겼으니 지운 것으로 알린다
      accept.applyOne(w, arrivals.from.get(w)!, false)
      store.mark('attachment', w.id)
      versions.commitOne('attachment', w.id)
    })
    if (file) await form.noteForm(copyId(w.id, sha), file)
    return true
  }
  /** 새로 잇기 전에 고친 파일인데 예전 버전의 컴퓨터가 있어 보낼 수 없다. 받은 예전 내용을 맞춘 것으로 적고, 고친 파일은 그 자리에 둔 채 미룬다 */
  private async hold(w: Wire, there: string, own: string): Promise<boolean> {
    const { store, items, opened, delayed } = this.port
    if (!statOf(there)?.size || opened.isStale(there, w.id) || !(await isWhole(there).catch(() => false))) return false
    const stamp = stampAt(there)
    items.shas.set(w.id, String(w.fields!['sha']))
    store.setFileMark(w.id, store.fileMark(w.id)?.split(' ')[0] === stamp ? `${stamp} ${own}` : null)
    delayed.note('older', there)
    return true
  }
  /** 두 컴퓨터가 고친 횟수는 다르지만 같은 내용이 되었다. 첨부 하나로 만든다 */
  private unite(w: Wire, mine: Attachment, there: string): boolean {
    const { store, opened, rows, versions, accept, arrivals } = this.port
    const sha = String(w.fields!['sha'])
    const theirs = outranks(w.id, sha, mine.id, sha)
    rows.write(() => {
      arrived(this.port, w)
      if (theirs) {
        const raw = store.isRaw(mine.id)
        rows.dropRow(mine.id)
        rows.insert(w, there)
        store.setRaw(w.id, raw)
      }
      accept.applyOne(w, arrivals.from.get(w)!, false)
      if (!theirs) {
        store.mark('attachment', w.id)
        versions.commitOne('attachment', w.id)
      }
    })
    if (theirs) opened.follow(there, mine.id, w.id)
    return true
  }
  /** 이 컴퓨터의 파일을 충돌 사본으로 남기고 받은 파일을 그 자리에 놓는다. 사본을 먼저 적어, 도중에 꺼져도 어느 쪽도 사라지지 않게 한다 */
  async yieldTo(w: Wire, mine: Attachment, there: string, own: string): Promise<boolean> {
    const { core, store, folder, items, disk, opened, resaved, accept, exchange, arrivals, report } = this.port
    const { db } = core
    assertClosed(there)
    const before = stampAt(there)
    // 비어 버린 파일이면 원래 내용을 폴더에서 받는다
    const source = statOf(there)?.size ? there : await folder.findFile(own, mine.fileSize)
    const copy = disk.copyPath(there, own)
    // 같은 파일을 쓰는 다른 기록에도 남긴다. 그 기록의 첨부는 받은 파일을 가리키게 된다
    const others = disk.sharing(mine, there)
    const tellKey = `tell/${mine.entryId}/${report.copyTitle(mine.entryId, basename(copy))}`
    const rows = [mine, ...(exchange.together(others, String(w.fields!['sha'])) ? others.filter((a) => items.shaOf(a.id) === own) : [])]
      .map((a) => ({ a, id: copyId(a.id, own) }))
      .filter((x) => !disk.fileOf(x.id))
      .map((x) => ({ ...x, had: store.get('attachment', x.id) }))
    if (rows.length && source) {
      if (resaved.isCrowded(mine.entryId)) return false
      try {
        // 그사이 또 저장했으면 요약값이 다르다. 다음에 고친 것으로 찾는다
        if (!(await fetchFile(source, copy, own))) return false
      } catch (e) {
        if (isLocked(e)) throw new FileLocked(there, e)
        throw e
      }
      if (stampAt(there) !== before) {
        await rm(copy, { force: true })
        return false
      }
      db.tx(() => {
        rows.forEach(({ a, id }) => this.port.rows.copyRow(a, id, own, copy, true))
        // 받은 파일을 놓고 적기 전에 꺼지면 다음에 알린다
        store.setMeta(tellKey, '')
      })
    }
    const kept = disk.fileOf(copyId(mine.id, own))
    let done = false
    let intact = true
    try {
      done = await exchange.put(w, mine, kept, (file) => {
        arrived(this.port, w)
        this.port.rows.dropRow(mine.id)
        this.port.rows.insert(w, file)
        accept.applyOne(w, arrivals.from.get(w)!, false)
        if (kept) report.tellCopy(mine.entryId, basename(kept))
      })
      // 다시 이어 같은 첨부의 내용만 바뀌었다. 열어 둔 프로그램은 모른다
      if (done) opened.follow(there, mine.id)
    } catch (e) {
      // 그 자리가 이미 바뀌었으면 사본이 하나뿐인 내용이다
      intact = stampAt(there) === before
      throw e
    } finally {
      // 아직 바꾸지 못했으면 사본도 다음에 만든다. 그동안 이 컴퓨터의 파일을 더 고칠 수 있다
      if (!done && intact && rows.length && source) {
        db.tx(() => {
          for (const { id, had } of rows) {
            db.run('DELETE FROM attachments WHERE id = ?', [id])
            if (had) store.put('attachment', id, had)
            else db.run("DELETE FROM sync_state WHERE kind = 'attachment' AND id = ?", [id])
            store.clean('attachment', id)
            store.setFileMark(id, null)
          }
          db.run('DELETE FROM sync_meta WHERE key = ?', [tellKey])
        })
        await rm(copy, { force: true })
      }
    }
    return done
  }
}
