/** 이 컴퓨터의 변경을 묶음으로 폴더에 올린다 */
import { open } from 'node:fs/promises'
import type { Core } from '../../core'
import { FileLocked, isLocked } from '../../locked'
import type { Commits } from './commit'
import type { Delayed } from './delayed'
import type { Disk } from './disk'
import { GONE, sameFamily, stampAt } from './edited'
import type { SyncFolder, Wire } from './folder'
import type { Form } from './form'
import { hashOf, type Items, KNOWS, trim } from './items'
import { compare, type Fields } from './merge'
import type { Peers } from './peers'
import type { Report } from './report'
import type { Kind, State, SyncStore } from './store'
import { isSafe, refill } from './tidy'
import { takeTurn } from './turn'
import type { Versions } from './versions'

const BATCH_ITEMS = 500
const BATCH_CHARS = 4_000_000
/** 살아 있는 묶음이 이보다 많으면 작은 것부터 다시 묶는다 */
const MAX_BATCHES = 40

export interface PublisherPort {
  core: Core
  store: SyncStore
  folder: SyncFolder
  items: Pick<Items, 'shas' | 'read' | 'current' | 'unhashed'>
  disk: Pick<Disk, 'fileOf' | 'folderOf' | 'isSwapping'>
  form: Pick<Form, 'noteForm'>
  versions: Pick<Versions, 'commitOne' | 'next' | 'isNew' | 'keep'>
  commits: Pick<Commits, 'hashFiles'>
  delayed: Pick<Delayed, 'held' | 'later' | 'isHeld'>
  report: Pick<Report, 'result' | 'touch' | 'announce'>
  peers: Pick<Peers, 'older'>
  /** 첨부의 파일이 이 컴퓨터에 있는 자리 */
  locate(id: string): string | null
  options: {
    name: string
    platform: string
    /** 묶음을 쓰기 직전. 이미 쓴 번호면 막는다 */
    beforeWrite?(seq: number): void
  }
  me: string
  now(): string
  breathe(): Promise<void>
}
export class Publisher {
  constructor(private readonly port: PublisherPort) {}

  async publish(): Promise<void> {
    const { core, store, folder, commits, delayed, report, options, now, breathe } = this.port
    const { db } = core
    const files = await folder.ownBatches()
    const lost = db.all<{ batch: number }>('SELECT DISTINCT batch FROM sync_state WHERE batch > 0').filter((r) => !files.has(r.batch))
    for (const { batch } of lost) store.resend('batch = ?', batch)
    // 다른 컴퓨터에서 이 컴퓨터를 뺐으면 파일도 함께 없어졌다
    if (lost.length) await refill(this.port)
    if (db.get('SELECT 1 AS x FROM sync_state WHERE batch = 0 LIMIT 1')) store.regroup(MAX_BATCHES)
    for (;;) {
      await commits.hashFiles()
      const batch = await this.takeBatch()
      if (!batch) break
      for (const w of batch.items) {
        if (w.kind !== 'attachment') continue
        try {
          if (!(await this.sendFile(w))) delayed.later.add(w.id)
        } catch (e) {
          if (!(e instanceof FileLocked)) throw e
          delayed.held.set(w.id, e)
        }
        // 고친 파일을 올리지 못했으면 예전 첨부를 지웠다는 말도 미룬다. 그러지 않으면 그동안 다른 컴퓨터에는 첨부가 없다
        if (delayed.isHeld(w)) {
          for (const x of batch.items) if (x === w || (x.kind === 'attachment' && !x.fields && sameFamily(x.id, w.id))) delayed.later.add(x.id)
        }
        await breathe()
      }
      for (const w of batch.items) if (delayed.isHeld(w)) db.run('UPDATE sync_state SET batch = 0 WHERE kind = ? AND id = ?', [w.kind, w.id])
      const items = batch.items.filter((w) => !delayed.isHeld(w))
      // 쓰지 않은 번호는 되돌린다. 번호가 비면 오지 않은 묶음처럼 보인다
      if (!items.length) store.setMeta('seq', String(batch.seq - 1))
      else options.beforeWrite?.(batch.seq)
      if (items.length) await folder.writeBatch(batch.seq, items)
      report.result.sent += items.length
      await breathe()
    }
    store.expirePast(now())
    const live = db.all<{ batch: number }>('SELECT DISTINCT batch FROM sync_state WHERE batch > 0 ORDER BY batch').map((r) => r.batch)
    const head = await folder.head()
    if (!head || head.live.join() !== live.join() || head.name !== options.name || head.knows !== KNOWS) {
      await folder.writeHead({ name: options.name, platform: options.platform, live, at: now(), knows: KNOWS })
    }
    const keep = new Set(live)
    for (const seq of await folder.ownBatches()) if (!keep.has(seq)) await folder.dropBatch(seq)
  }
  /** 한 묶음에 담을 것을 고른다. 고르는 동안은 차례를 넘기고, 담았다고 적는 것은 한 번에 한다. 도중에 꺼져도 반만 담은 묶음이 없다 */
  private async takeBatch(): Promise<{ seq: number; items: Wire[] } | null> {
    const { core, store, items, versions, delayed, me, breathe } = this.port
    const out: { w: Wire; st: State; wire: string }[] = []
    let chars = 0
    // 고친 첨부가 있으면 예전 첨부를 지웠다는 말을 먼저 싣는다. 받는 쪽이 둘을 함께 알아야 같은 자리에 놓는다
    const swaps = core.db.get("SELECT 1 AS x FROM sync_state WHERE batch = 0 AND kind = 'attachment' AND id LIKE '________-____-8%'")
    const order = swaps ? "ORDER BY kind = 'attachment' AND hash = 'deleted' DESC " : ''
    const list = core.db.all<{ kind: Kind; id: string }>(
      `SELECT kind, id FROM sync_state WHERE batch = 0 ${order}LIMIT ?`, [BATCH_ITEMS + delayed.held.size + delayed.later.size]
    ).filter((x) => !delayed.isHeld(x))
    const pick = (r: { kind: Kind; id: string }): void => {
      // 고르는 사이에 되돌린 첨부는 요약값을 잰 뒤에 올린다. 그러지 않으면 파일이 없다고 알린다
      if (chars > BATCH_CHARS || (r.kind === 'attachment' && items.unhashed(r.id))) return
      if (store.isDirty(r.kind, r.id)) versions.commitOne(r.kind, r.id)
      const st = store.get(r.kind, r.id)!
      const cur = items.current(r.kind, r.id, st.fields, r.kind === 'attachment' && !versions.isNew(r.id, st))
      const wire = hashOf(cur)
      const base = st.base && { ...st.base, ...(r.kind === 'entry' && { content: store.baseContent(r.id) ?? undefined }) }
      const w: Wire = {
        kind: r.kind, id: r.id, version: st.version, fields: cur?.fields ?? null, content: cur?.content, at: st.at,
        created: cur?.created, updated: cur?.updated, ...(base && { base })
      }
      out.push({ w, st, wire })
      // 올리기 전에 꺼져도 괜찮다. 아무도 받지 않은 판은 합칠 기준으로 뽑히지 않는다
      if (r.kind === 'entry' && st.base) versions.keep(r.id, st.version, st.at, cur)
      chars += (w.content?.length ?? 0) + (base?.content?.length ?? 0) + 500
    }
    for (let i = 0; i < list.length;) {
      i += core.db.tx(() => takeTurn(list.slice(i), pick))
      await breathe()
    }
    if (!out.length) return null
    // 고르는 사이에 기록을 영구 삭제하면, 함께 지운 것을 고를 때 기록에도 새 버전을 매긴다. 앞서 고른 예전 판으로 덮지 않는다
    const ready = out.filter(({ w, st }) => compare(store.get(w.kind, w.id)!.version, st.version) === 'same')
    if (!ready.length) return this.takeBatch()
    const seq = Number(store.meta('seq')) + 1
    core.db.tx(() => {
      for (const { w, st, wire } of ready) store.put(w.kind, w.id, { ...st, hash: wire, wire, source: me, batch: seq })
      store.setMeta('seq', String(seq))
    })
    return { seq, items: ready.map((x) => x.w) }
  }
  /** 올리려던 첨부의 내용이 달라졌다 */
  private restate(w: Wire, fields: Fields): void {
    const { store, versions } = this.port
    const st = store.get('attachment', w.id)!
    const hash = hashOf({ fields })
    w.version = versions.next(st.version)
    w.fields = fields
    store.put('attachment', w.id, { ...st, version: w.version, hash, wire: hash, fields })
  }
  /** 파일이 바뀌거나 잠깐 없어서 다음에 올려야 하면 false */
  private async sendFile(w: Wire): Promise<boolean> {
    const { core, store, folder, items, disk, form, versions, report, peers } = this.port
    const sha = w.fields?.['sha']
    if (typeof sha !== 'string') return true
    store.dropMeta(`gone/${sha}`)
    // 방금 붙이거나 고친 첨부의 파일이 없으면 다른 프로그램이 바꿔치기하는 도중이다. 오래 없으면 예전처럼 파일 없이 알린다
    const recent = Date.parse(this.port.now()) - Date.parse(w.at) < GONE
    if (recent && w.fields!['path'] === null) return false
    // 고친 파일을 예전 id로 알리면 이미 그 첨부를 가진 컴퓨터는 받지 않는다. 새 첨부로 바꾼 뒤에 올린다
    // 예전 버전의 컴퓨터가 있으면 새 첨부로 바꾸지 못하므로 전처럼 알린다. 버전을 아직 모르면 알 때까지 기다린다
    const swaps = peers.older.every((n) => n === null)
    if (swaps && store.fileMark(w.id)?.endsWith(` ${sha}`)) return false
    const found = await folder.findFile(sha, Number(w.fields!['size']))
    if (found && isSafe(this.port, found, sha, w.id)) return true
    const file = disk.fileOf(w.id)
    if (!file) {
      const swapping = recent || disk.isSwapping(disk.folderOf(w.id))
      // 파일이 폴더에도 없으면 파일이 없다고 알린다. 그러지 않으면 받는 쪽이 끝없이 기다린다. 파일을 가진 컴퓨터가 있으면 그 컴퓨터가 다시 올린다
      if (!found && !swapping && w.fields!['path'] !== null) this.restate(w, { ...w.fields, path: null })
      return !!found || !swapping
    }
    try {
      await (await open(file, 'r')).close()
    } catch (e) {
      throw isLocked(e) ? new FileLocked(file, e) : e
    }
    const before = stampAt(file)
    const now = await folder.putFile(sha, file)
    const mark = stampAt(file) === before ? before : null
    if (now.sha === sha && now.size === w.fields!['size']) return true
    const cur = store.get('attachment', w.id)
    // 다른 컴퓨터가 이미 아는 첨부의 파일을 바꾸어 올리면 받지 않는다. 다음에 고친 것으로 찾는다
    if (cur && now.sha !== sha && swaps && !versions.isNew(w.id, cur)) return false
    // 붙인 뒤 첫 맞추기 전에, 또는 요약값을 잰 뒤에 고쳐 저장했다. 예전 값으로 알리면 받는 쪽은 그 파일을 끝없이 기다린다
    core.db.tx(() => {
      const st = store.get('attachment', w.id)
      if (!st || !core.attachments.get(w.id)) return
      items.shas.set(w.id, now.sha)
      core.db.run('UPDATE attachments SET file_size = ? WHERE id = ?', [now.size, w.id])
      this.restate(w, trim(items.read('attachment', w.id), st.fields)!.fields)
      store.clean('attachment', w.id)
      store.setFileMark(w.id, mark)
      report.touch('attachment', String(w.fields!['entry']))
    })
    await form.noteForm(w.id, file)
    report.announce()
    return true
  }
}
